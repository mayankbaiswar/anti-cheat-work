import { isSignalAllowedInTier, SIGNAL_CATALOG, TIER_CAPABILITIES } from './tiers.js';
import type {
  CandidateBaseline,
  CorrelatedCluster,
  InterviewSession,
  PlanTier,
  SignalEvent,
  SignalModality,
} from './types.js';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function uniqueModalities(signals: SignalEvent[]): SignalModality[] {
  return Array.from(new Set(signals.map((s) => s.modality)));
}

/**
 * Finds temporally correlated multi-modal signal clusters anchored to
 * interviewer questions and calibrated against the candidate's own warmup baseline.
 */
export function detectCorrelatedClusters(
  session: InterviewSession,
  tier: PlanTier,
  baseline: CandidateBaseline
): CorrelatedCluster[] {
  const capability = TIER_CAPABILITIES[tier];
  if (!capability.supportsTemporalCorrelation) {
    return [];
  }

  const allowedSignals = session.signals.filter((s) => isSignalAllowedInTier(s.type, tier));
  const clusters: CorrelatedCluster[] = [];

  for (const question of session.questions) {
    if (question.category === 'warmup') {
      continue;
    }

    const windowStartMs = question.askedEndMs;
    const windowEndMs = question.answerEndMs ?? question.askedEndMs + 35_000;

    const inWindow = allowedSignals.filter(
      (s) => s.offsetMs >= windowStartMs && s.offsetMs <= windowEndMs
    );

    // If self-calibration shows candidate is naturally slow (ratio < 1.5), require stronger speech/prosody shift
    const naturallyDeliberate =
      baseline.calibrated &&
      baseline.latencyMultiplier !== null &&
      baseline.latencyMultiplier < 1.5;

    const stallOrSpeech = inWindow.filter((s) => {
      if (s.type === 'audio_response_stall') {
        return !naturallyDeliberate && s.intensity >= 0.45;
      }
      return (
        s.type === 'audio_filler_bridge' ||
        s.type === 'audio_prosody_shift' ||
        s.type === 'audio_llm_structure_match' ||
        s.type === 'screen_linear_code_transcription'
      );
    });

    const overlayReading = inWindow.filter(
      (s) =>
        (s.type === 'vision_reading_saccade' ||
          s.type === 'vision_fixed_overlay_gaze' ||
          s.type === 'vision_gaze_heatmap_shift') &&
        s.intensity >= 0.45
    );

    const offAxisGaze = inWindow.filter(
      (s) => s.type === 'vision_off_axis_gaze' && s.intensity >= 0.45
    );

    // Pattern 1: Question -> Baseline Latency Jump / Prosody Shift + Reading Saccades
    if (stallOrSpeech.length > 0 && overlayReading.length > 0) {
      const matched = [...stallOrSpeech, ...overlayReading];
      const avgIntensity =
        matched.reduce((acc, s) => acc + s.intensity * s.sensorConfidence, 0) / matched.length;
      const intensity = clamp(avgIntensity * 1.15, 0.35, 1);
      const maxLR = SIGNAL_CATALOG.corr_question_stall_and_reading.maxLikelihoodRatio;
      const lr = 1 + (maxLR - 1) * intensity;

      clusters.push({
        id: `corr-q${question.index}-reading`,
        questionId: question.id,
        questionIndex: question.index,
        windowStartMs,
        windowEndMs,
        derivedSignalType: 'corr_question_stall_and_reading',
        signalIds: matched.map((s) => s.id),
        modalities: uniqueModalities(matched),
        summary: `Q${question.index} ("${question.prompt.slice(0, 48)}${question.prompt.length > 48 ? '...' : ''}"): post-question stall/scripted delivery locked onto fixed-zone reading saccades (${matched.length} correlated signals).`,
        intensity: Number(intensity.toFixed(2)),
        likelihoodRatio: Number(lr.toFixed(2)),
      });
    }

    // Pattern 2: Question -> Off-Axis Gaze + Scripted Delivery (Second Device)
    if (stallOrSpeech.length > 0 && offAxisGaze.length > 0) {
      const matched = [...stallOrSpeech, ...offAxisGaze];
      const avgIntensity =
        matched.reduce((acc, s) => acc + s.intensity * s.sensorConfidence, 0) / matched.length;
      const intensity = clamp(avgIntensity * 1.15, 0.35, 1);
      const maxLR = SIGNAL_CATALOG.corr_question_second_device_lock.maxLikelihoodRatio;
      const lr = 1 + (maxLR - 1) * intensity;

      clusters.push({
        id: `corr-q${question.index}-second-device`,
        questionId: question.id,
        questionIndex: question.index,
        windowStartMs,
        windowEndMs,
        derivedSignalType: 'corr_question_second_device_lock',
        signalIds: matched.map((s) => s.id),
        modalities: uniqueModalities(matched),
        summary: `Q${question.index}: sustained off-axis gaze shift aligned with post-question latency jump and scripted prosody (second-device copilot signature).`,
        intensity: Number(intensity.toFixed(2)),
        likelihoodRatio: Number(lr.toFixed(2)),
      });
    }
  }

  // Pattern 3: Warmup-vs-Technical Self-Calibration Divergence
  if (
    baseline.calibrated &&
    baseline.latencyMultiplier !== null &&
    baseline.latencyDeltaMs !== null &&
    baseline.latencyMultiplier >= 2.2 &&
    baseline.latencyDeltaMs >= 1400 &&
    baseline.technicalVisionAlerts > baseline.warmupVisionAlerts
  ) {
    const firstTech = session.questions.find((q) => q.category !== 'warmup');
    const lastTech = [...session.questions].reverse().find((q) => q.category !== 'warmup');
    const intensity = clamp((baseline.latencyMultiplier - 1.5) / 2.2, 0.45, 1);
    const maxLR = SIGNAL_CATALOG.corr_baseline_divergence.maxLikelihoodRatio;
    const lr = 1 + (maxLR - 1) * intensity;

    clusters.push({
      id: 'corr-warmup-baseline-divergence',
      windowStartMs: firstTech?.askedEndMs ?? 60_000,
      windowEndMs: lastTech?.answerEndMs ?? (firstTech?.askedEndMs ?? 60_000) + 30_000,
      derivedSignalType: 'corr_baseline_divergence',
      signalIds: allowedSignals
        .filter((s) => s.modality === 'audio' || s.modality === 'vision')
        .slice(0, 6)
        .map((s) => s.id),
      modalities: ['audio', 'vision'],
      summary: `Self-calibration divergence: technical response latency jumped ${baseline.latencyMultiplier}x (+${(
        baseline.latencyDeltaMs / 1000
      ).toFixed(2)}s) over candidate's own warmup baseline while gaze alerts rose from ${baseline.warmupVisionAlerts} to ${baseline.technicalVisionAlerts}.`,
      intensity: Number(intensity.toFixed(2)),
      likelihoodRatio: Number(lr.toFixed(2)),
    });
  }

  return clusters;
}
