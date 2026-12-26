import type { CandidateBaseline, InterviewSession, QuestionAnchor } from './types.js';

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : Math.round(sorted[mid]);
}

function questionLatencies(questions: QuestionAnchor[]): number[] {
  return questions
    .filter((q) => typeof q.answerStartMs === 'number' && q.answerStartMs >= q.askedEndMs)
    .map((q) => (q.answerStartMs as number) - q.askedEndMs);
}

function countVisionAlertsInQuestions(
  session: InterviewSession,
  questions: QuestionAnchor[]
): number {
  let count = 0;
  for (const q of questions) {
    const start = q.askedEndMs;
    const end = q.answerEndMs ?? q.askedEndMs + 35_000;
    count += session.signals.filter(
      (s) =>
        s.modality === 'vision' &&
        s.intensity >= 0.45 &&
        s.offsetMs >= start &&
        s.offsetMs <= end
    ).length;
  }
  return count;
}

/**
 * Self-calibrates each candidate against their own warmup / small-talk segment.
 * Prevents false positives for naturally thoughtful speakers, glasses wearers,
 * or non-native speakers whose baseline response latency is slightly higher.
 */
export function computeCandidateBaseline(session: InterviewSession): CandidateBaseline {
  const warmupQs = session.questions.filter((q) => q.category === 'warmup');
  const technicalQs = session.questions.filter((q) => q.category !== 'warmup');

  const warmupMedianLatencyMs = median(questionLatencies(warmupQs));
  const technicalMedianLatencyMs = median(questionLatencies(technicalQs));

  const warmupVisionAlerts = countVisionAlertsInQuestions(session, warmupQs);
  const technicalVisionAlerts = countVisionAlertsInQuestions(session, technicalQs);

  const calibrated =
    warmupMedianLatencyMs !== null &&
    technicalMedianLatencyMs !== null &&
    technicalQs.length >= 1;

  let latencyDeltaMs: number | null = null;
  let latencyMultiplier: number | null = null;

  if (calibrated && warmupMedianLatencyMs !== null && technicalMedianLatencyMs !== null) {
    latencyDeltaMs = technicalMedianLatencyMs - warmupMedianLatencyMs;
    latencyMultiplier = Number(
      (technicalMedianLatencyMs / Math.max(400, warmupMedianLatencyMs)).toFixed(2)
    );
  }

  let baselineSummary: string;
  if (!calibrated) {
    baselineSummary =
      warmupQs.length === 0
        ? 'No warmup anchor recorded yet. Record 1 casual intro question first to self-calibrate latency and gaze baseline.'
        : 'Warmup baseline captured. Waiting for technical question responses to compute divergence.';
  } else if (latencyMultiplier !== null && latencyMultiplier >= 2.2 && (latencyDeltaMs ?? 0) >= 1400) {
    baselineSummary = `Sharp divergence from self-baseline: technical response latency (${(
      (technicalMedianLatencyMs ?? 0) / 1000
    ).toFixed(2)}s) is ${latencyMultiplier}x candidate's own warmup baseline (${(
      (warmupMedianLatencyMs ?? 0) / 1000
    ).toFixed(2)}s), with ${technicalVisionAlerts} technical gaze alert(s) vs. ${warmupVisionAlerts} during warmup.`;
  } else {
    baselineSummary = `Consistent with candidate's own warmup baseline: technical latency (${(
      (technicalMedianLatencyMs ?? 0) / 1000
    ).toFixed(2)}s) stays close to warmup (${(
      (warmupMedianLatencyMs ?? 0) / 1000
    ).toFixed(2)}s, ${latencyMultiplier}x ratio) — protecting naturally deliberate speakers from false positives.`;
  }

  return {
    calibrated,
    warmupQuestionCount: warmupQs.length,
    technicalQuestionCount: technicalQs.length,
    warmupMedianLatencyMs,
    technicalMedianLatencyMs,
    latencyDeltaMs,
    latencyMultiplier,
    warmupVisionAlerts,
    technicalVisionAlerts,
    baselineSummary,
  };
}
