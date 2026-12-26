import { computeCandidateBaseline } from './baseline.js';
import { detectCorrelatedClusters } from './correlator.js';
import { generateFollowUpProbes } from './probing.js';
import {
  isSignalAllowedInTier,
  SIGNAL_CATALOG,
  TIER_CAPABILITIES,
  VECTOR_LABELS,
} from './tiers.js';
import type {
  CandidateBaseline,
  ConfidenceBand,
  EvidenceItem,
  InterviewSession,
  ModalityContribution,
  PlanTier,
  RiskLevel,
  SignalModality,
  SignalType,
  ThreatAssessment,
  ThreatVector,
  VectorScore,
} from './types.js';

/** Conservative 4% base rate keeps false positives very low for honest candidates */
const PRIOR_PROBABILITY = 0.04;
const PRIOR_LOG_ODDS = Math.log(PRIOR_PROBABILITY / (1 - PRIOR_PROBABILITY));

/**
 * Per-modality log-odds ceilings ensure no single noisy stream (e.g., webcam alone)
 * can produce a high/critical alert without cross-modal corroboration or live probing.
 */
const MODALITY_CAPS: Record<SignalModality, number> = {
  vision: 1.9,
  audio: 2.25,
  correlation: 3.6,
  screenshare: 3.2,
  probing: 3.4,
  identity: 3.5,
};

const PROBING_EXONERATING_FLOOR = -2.4;

const ALL_MODALITIES: SignalModality[] = [
  'vision',
  'audio',
  'correlation',
  'probing',
  'screenshare',
  'identity',
];

const ALL_VECTORS: ThreatVector[] = [
  'local_stealth_overlay',
  'second_device_assistance',
  'browser_or_extension_aid',
  'speech_or_code_copilot',
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function sigmoid(logOdds: number): number {
  return 1 / (1 + Math.exp(-logOdds));
}

function classifyRiskLevel(probability: number): RiskLevel {
  if (probability < 15) return 'clear';
  if (probability < 35) return 'low';
  if (probability < 60) return 'elevated';
  if (probability < 82) return 'high';
  return 'critical';
}

function classifyConfidenceBand(confidence: number): ConfidenceBand {
  if (confidence < 50) return 'low';
  if (confidence < 78) return 'medium';
  return 'high';
}

function computeConfidence(
  session: InterviewSession,
  tier: PlanTier,
  baseline: CandidateBaseline,
  hasProbeEvidence: boolean
): number {
  const cap = TIER_CAPABILITIES[tier];
  let score = 20;

  if (session.activeSensors.meetingVideo) score += 20;
  if (session.activeSensors.meetingAudio) score += 20;
  if (cap.supportsTemporalCorrelation && baseline.calibrated) {
    score += 14;
  } else if (cap.supportsTemporalCorrelation && session.questions.length >= 1) {
    score += 6;
  }
  if (cap.supportsLiveProbing && hasProbeEvidence) {
    score += 12;
  }
  if (cap.supportsScreenShareForensics && session.activeSensors.screenShareStream) {
    score += 8;
  }
  if (cap.allowedModalities.includes('identity') && session.activeSensors.crossRoundProfile) {
    score += 6;
  }

  if (session.durationMs < 30_000 && session.signals.length < 3) {
    score -= 10;
  }

  return Math.round(clamp(score, 15, cap.maxConfidenceCap));
}

function buildNarrative(
  probability: number,
  riskLevel: RiskLevel,
  confidenceBand: ConfidenceBand,
  tier: PlanTier,
  primaryVector: ThreatVector | null,
  clusterCount: number,
  gatedCount: number
): { summaryNarrative: string; recommendedAction: string } {
  const vectorText = primaryVector ? VECTOR_LABELS[primaryVector] : 'no dominant threat vector';

  if (riskLevel === 'clear' || riskLevel === 'low') {
    const gatedHint =
      gatedCount > 0
        ? ` Note: ${gatedCount} higher-tier meeting-stream signal(s) are gated under ${TIER_CAPABILITIES[tier].name}.`
        : '';
    return {
      summaryNarrative: `Session evaluated at ${probability}% threat probability (${confidenceBand} confidence) under ${TIER_CAPABILITIES[tier].name} with zero candidate install. Observed behavior stays consistent with normal human interview variance.${gatedHint}`,
      recommendedAction:
        gatedCount > 0
          ? 'Proceed normally — or switch to Pro/Enterprise to unlock warmup self-calibration, live interviewer probes, and shared-screen IDE forensics.'
          : 'No integrity escalation needed. Proceed with standard hiring evaluation.',
    };
  }

  if (riskLevel === 'elevated') {
    return {
      summaryNarrative: `Moderate integrity anomalies detected (${probability}% probability, ${confidenceBand} confidence) purely from the meeting stream. Leading indicator points toward ${vectorText}${clusterCount > 0 ? ` across ${clusterCount} correlated cluster(s)` : ''}.`,
      recommendedAction:
        'Use one of the suggested Live Verification Probes below right now — passing smoothly will exonerate the candidate, while a freeze/contradiction confirms assistance.',
    };
  }

  return {
    summaryNarrative: `High-confidence unauthorized assistance pattern detected (${probability}% probability, ${confidenceBand} confidence) with zero software installed on the candidate's device. Primary vector: ${vectorText}${clusterCount > 0 ? `, backed by ${clusterCount} self-calibrated multi-modal cluster(s)` : ''}.`,
    recommendedAction:
      'Deliver a rapid deictic or constraint-flip verification probe to lock in audit certainty, then export the forensic evidence bundle for hiring manager review.',
  };
}

/**
 * Evaluates an InterviewSession under a specific zero-install SaaS PlanTier using
 * warmup self-calibration, calibrated log-odds fusion, and exonerating live-probe evidence.
 */
export function evaluateSession(session: InterviewSession, tier: PlanTier): ThreatAssessment {
  const capability = TIER_CAPABILITIES[tier];
  const baseline = computeCandidateBaseline(session);
  const clusters = detectCorrelatedClusters(session, tier, baseline);

  const typeRepeatCount = new Map<SignalType, number>();
  const modalityRawLogOdds: Record<SignalModality, number> = {
    vision: 0,
    audio: 0,
    correlation: 0,
    screenshare: 0,
    probing: 0,
    identity: 0,
  };
  const modalitySignalCount: Record<SignalModality, number> = {
    vision: 0,
    audio: 0,
    correlation: 0,
    screenshare: 0,
    probing: 0,
    identity: 0,
  };
  const vectorLogOdds: Record<ThreatVector, number> = {
    local_stealth_overlay: PRIOR_LOG_ODDS,
    second_device_assistance: PRIOR_LOG_ODDS,
    browser_or_extension_aid: PRIOR_LOG_ODDS,
    speech_or_code_copilot: PRIOR_LOG_ODDS,
  };
  const vectorCounts: Record<ThreatVector, number> = {
    local_stealth_overlay: 0,
    second_device_assistance: 0,
    browser_or_extension_aid: 0,
    speech_or_code_copilot: 0,
  };

  const evidence: EvidenceItem[] = [];
  let gatedSignalCount = 0;

  const signalToQuestion = new Map<string, number>();
  for (const c of clusters) {
    if (c.questionIndex !== undefined) {
      for (const sid of c.signalIds) {
        signalToQuestion.set(sid, c.questionIndex);
      }
    }
  }

  // Self-calibration attenuation: if candidate is naturally slow/deliberate (multiplier < 1.5),
  // attenuate raw audio_response_stall signals in Pro+ so we don't falsely flag deliberate speakers.
  const deliberateSpeakerDiscount =
    capability.supportsTemporalCorrelation &&
    baseline.calibrated &&
    baseline.latencyMultiplier !== null &&
    baseline.latencyMultiplier < 1.5
      ? 0.35
      : 1.0;

  // 1. Score atomic signals
  const sortedSignals = [...session.signals].sort((a, b) => a.offsetMs - b.offsetMs);
  for (const sig of sortedSignals) {
    const def = SIGNAL_CATALOG[sig.type];
    const allowed = isSignalAllowedInTier(sig.type, tier);
    const intensity = clamp(sig.intensity, 0.05, 1);
    const sensorConfidence = clamp(sig.sensorConfidence, 0.2, 1);

    let effectiveLR: number;
    if (def.exonerating) {
      effectiveLR = 1 - (1 - def.maxLikelihoodRatio) * intensity * sensorConfidence;
    } else {
      const scaledIntensity =
        sig.type === 'audio_response_stall' ? intensity * deliberateSpeakerDiscount : intensity;
      effectiveLR = 1 + (def.maxLikelihoodRatio - 1) * scaledIntensity * sensorConfidence;
    }

    if (!allowed) {
      gatedSignalCount += 1;
      evidence.push({
        id: sig.id,
        offsetMs: sig.offsetMs,
        timestamp: sig.timestamp,
        modality: sig.modality,
        type: sig.type,
        title: def.title,
        summary: sig.summary,
        logOddsDelta: 0,
        likelihoodRatio: Number(effectiveLR.toFixed(2)),
        includedInTier: false,
        requiredTier: def.minTier,
        exonerating: def.exonerating,
        metadata: sig.metadata,
      });
      continue;
    }

    const repeatIdx = typeRepeatCount.get(sig.type) ?? 0;
    typeRepeatCount.set(sig.type, repeatIdx + 1);
    const decay = Math.pow(0.58, repeatIdx);
    const delta = Math.log(effectiveLR) * decay;

    modalityRawLogOdds[sig.modality] += delta;
    modalitySignalCount[sig.modality] += 1;

    if (def.exonerating) {
      for (const vec of ALL_VECTORS) {
        vectorLogOdds[vec] += delta * 0.65;
      }
    } else {
      for (const [vec, weight] of Object.entries(def.vectorWeights) as [ThreatVector, number][]) {
        vectorLogOdds[vec] += delta * weight * 1.45;
        vectorCounts[vec] += 1;
      }
    }

    evidence.push({
      id: sig.id,
      offsetMs: sig.offsetMs,
      timestamp: sig.timestamp,
      modality: sig.modality,
      type: sig.type,
      title: def.title,
      summary: sig.summary,
      logOddsDelta: Number(delta.toFixed(3)),
      likelihoodRatio: Number(effectiveLR.toFixed(2)),
      includedInTier: true,
      requiredTier: def.minTier,
      exonerating: def.exonerating,
      correlatedQuestionIndex: signalToQuestion.get(sig.id),
      metadata: sig.metadata,
    });
  }

  // 2. Score derived temporal-correlation & baseline-divergence clusters
  for (const cluster of clusters) {
    const def = SIGNAL_CATALOG[cluster.derivedSignalType];
    const repeatIdx = typeRepeatCount.get(cluster.derivedSignalType) ?? 0;
    typeRepeatCount.set(cluster.derivedSignalType, repeatIdx + 1);
    const decay = Math.pow(0.62, repeatIdx);
    const delta = Math.log(cluster.likelihoodRatio) * decay;

    modalityRawLogOdds.correlation += delta;
    modalitySignalCount.correlation += 1;

    for (const [vec, weight] of Object.entries(def.vectorWeights) as [ThreatVector, number][]) {
      vectorLogOdds[vec] += delta * weight * 1.35;
      vectorCounts[vec] += 1;
    }

    const startTime = new Date(
      new Date(session.startedAt).getTime() + cluster.windowStartMs
    ).toISOString();
    evidence.push({
      id: cluster.id,
      offsetMs: cluster.windowStartMs,
      timestamp: startTime,
      modality: 'correlation',
      type: cluster.derivedSignalType,
      title: def.title,
      summary: cluster.summary,
      logOddsDelta: Number(delta.toFixed(3)),
      likelihoodRatio: cluster.likelihoodRatio,
      includedInTier: true,
      requiredTier: def.minTier,
      correlatedQuestionIndex: cluster.questionIndex,
      relatedSignalIds: cluster.signalIds,
      metadata: {
        windowStartMs: cluster.windowStartMs,
        windowEndMs: cluster.windowEndMs,
        modalities: cluster.modalities,
        signalCount: cluster.signalIds.length,
      },
    });
  }

  // 3. Apply per-modality caps (and floor for exonerating probing evidence)
  const modalityContributions: ModalityContribution[] = ALL_MODALITIES.map((modality) => {
    const raw = modalityRawLogOdds[modality];
    const cap = MODALITY_CAPS[modality];
    const capped =
      modality === 'probing'
        ? clamp(raw, PROBING_EXONERATING_FLOOR, cap)
        : Math.min(raw, cap);
    const active =
      capability.allowedModalities.includes(modality) &&
      (modality === 'vision'
        ? session.activeSensors.meetingVideo
        : modality === 'audio'
          ? session.activeSensors.meetingAudio
          : modality === 'screenshare'
            ? session.activeSensors.screenShareStream
            : modality === 'identity'
              ? session.activeSensors.crossRoundProfile
              : modality === 'probing'
                ? capability.supportsLiveProbing
                : capability.supportsTemporalCorrelation);

    return {
      modality,
      rawLogOdds: Number(raw.toFixed(3)),
      cappedLogOdds: Number(capped.toFixed(3)),
      cap,
      signalCount: modalitySignalCount[modality],
      active,
    };
  });

  const totalLogOdds =
    PRIOR_LOG_ODDS + modalityContributions.reduce((acc, m) => acc + m.cappedLogOdds, 0);
  const probability = Math.round(clamp(sigmoid(totalLogOdds) * 100, 1, 99));

  const vectorScores: VectorScore[] = ALL_VECTORS.map((vector) => ({
    vector,
    label: VECTOR_LABELS[vector],
    probability: Math.round(clamp(sigmoid(vectorLogOdds[vector]) * 100, 1, 99)),
    contributingSignals: vectorCounts[vector],
  })).sort((a, b) => b.probability - a.probability);

  const riskLevel = classifyRiskLevel(probability);
  const primaryVector =
    vectorScores[0] &&
    vectorScores[0].contributingSignals > 0 &&
    (vectorScores[0].probability >= 22 || (probability >= 35 && vectorScores[0].probability >= 15))
      ? vectorScores[0].vector
      : null;

  const hasProbeEvidence = modalitySignalCount.probing > 0;
  const confidence = computeConfidence(session, tier, baseline, hasProbeEvidence);
  const confidenceBand = classifyConfidenceBand(confidence);
  const suggestedProbes = generateFollowUpProbes(
    session,
    tier,
    probability,
    primaryVector,
    baseline,
    clusters
  );

  const { summaryNarrative, recommendedAction } = buildNarrative(
    probability,
    riskLevel,
    confidenceBand,
    tier,
    primaryVector,
    clusters.length,
    gatedSignalCount
  );

  evidence.sort((a, b) => a.offsetMs - b.offsetMs);

  return {
    sessionId: session.id,
    evaluatedTier: tier,
    evaluatedAt: new Date().toISOString(),
    probability,
    confidence,
    confidenceBand,
    riskLevel,
    primaryVector,
    baseline,
    suggestedProbes,
    vectorScores,
    modalityContributions,
    correlatedClusters: clusters,
    evidence,
    gatedSignalCount,
    summaryNarrative,
    recommendedAction,
  };
}

/**
 * Evaluates a session across all three zero-install SaaS tiers for side-by-side comparison.
 */
export function evaluateAllTiers(
  session: InterviewSession
): Record<PlanTier, ThreatAssessment> {
  return {
    free: evaluateSession(session, 'free'),
    pro: evaluateSession(session, 'pro'),
    enterprise: evaluateSession(session, 'enterprise'),
  };
}
