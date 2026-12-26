import type {
  CandidateBaseline,
  CorrelatedCluster,
  FollowUpProbe,
  InterviewSession,
  PlanTier,
  ThreatVector,
} from './types.js';
import { TIER_CAPABILITIES } from './tiers.js';

/**
 * Generates real-time, interviewer-only adversarial follow-up probes designed
 * to cleanly separate honest candidates from live AI copilots (ParakeetAI,
 * Final Round AI, LockedIn AI, second-device prompts) with ZERO candidate install.
 */
export function generateFollowUpProbes(
  session: InterviewSession,
  tier: PlanTier,
  probability: number,
  primaryVector: ThreatVector | null,
  baseline: CandidateBaseline,
  clusters: CorrelatedCluster[]
): FollowUpProbe[] {
  if (!TIER_CAPABILITIES[tier].supportsLiveProbing) {
    return [];
  }

  const probes: FollowUpProbe[] = [];
  const latestCluster = clusters[clusters.length - 1];
  const latestTechQ = [...session.questions]
    .reverse()
    .find((q) => q.category !== 'warmup');

  const urgency: FollowUpProbe['urgency'] =
    probability >= 65 ? 'high_priority' : probability >= 35 ? 'recommended' : 'optional';

  // Probe 1: Deictic / Visual pointer probe (destroys audio-only & slow OCR copilots)
  if (
    primaryVector === 'local_stealth_overlay' ||
    primaryVector === 'browser_or_extension_aid' ||
    latestTechQ?.category === 'coding'
  ) {
    probes.push({
      id: 'probe-deictic-visual',
      strategy: 'deictic_visual',
      strategyLabel: 'Visual Deictic Probe',
      urgency,
      targetVector: primaryVector ?? 'local_stealth_overlay',
      relatedQuestionIndex: latestCluster?.questionIndex ?? latestTechQ?.index,
      triggerReason:
        latestCluster?.summary ??
        'Fixed-zone reading saccades or linear code transcription detected.',
      interviewerPrompt:
        'Point to a specific line or box on screen without reading it aloud and ask: "What breaks right here if we remove this line under concurrent requests?"',
      whatToWatchFor:
        'Audio-only copilots cannot see "right here" without a manual screenshot hotkey (causing a 3–5s freeze + eye dart to overlay). An honest author answers immediately.',
    });
  }

  // Probe 2: Mid-sentence constraint flip (breaks pre-generated bullet scripts)
  if (
    primaryVector === 'second_device_assistance' ||
    primaryVector === 'local_stealth_overlay' ||
    (baseline.latencyMultiplier !== null && baseline.latencyMultiplier >= 2.0)
  ) {
    probes.push({
      id: 'probe-constraint-flip',
      strategy: 'constraint_flip',
      strategyLabel: 'Mid-Sentence Constraint Flip',
      urgency,
      targetVector: primaryVector ?? 'second_device_assistance',
      relatedQuestionIndex: latestCluster?.questionIndex ?? latestTechQ?.index,
      triggerReason:
        baseline.latencyMultiplier !== null && baseline.latencyMultiplier >= 2.0
          ? `Technical response latency jumped ${baseline.latencyMultiplier}x above warmup baseline.`
          : 'Sustained off-axis gaze or structured prosody shift observed during answers.',
      interviewerPrompt:
        'Interrupt politely mid-explanation: "Hold on — flip the assumption: assume memory is capped at 10MB and network latency is 200ms. Which part of what you just proposed breaks first?"',
      whatToWatchFor:
        'Copilot users lose their place in the generated bullet script, pause >3s, or keep reciting the old architecture. Honest candidates immediately pivot.',
    });
  }

  // Probe 3: Meta-reasoning / "why did you say X" probe
  probes.push({
    id: 'probe-meta-reasoning',
    strategy: 'meta_reasoning',
    strategyLabel: 'Meta-Reasoning Check',
    urgency: probability >= 50 ? 'recommended' : 'optional',
    targetVector: primaryVector ?? 'speech_or_code_copilot',
    relatedQuestionIndex: latestTechQ?.index,
    triggerReason:
      probability >= 35
        ? 'Verify genuine mental model vs. recited LLM bullet structure.'
        : 'Optional low-friction verification check (passing smoothly actively reduces false-positive risk).',
    interviewerPrompt:
      'Pick one specific term they just used and ask immediately: "You mentioned that trade-off 20 seconds ago — tell me about a time it actually bit you or what alternative you rejected."',
    whatToWatchFor:
      'Passing smoothly with natural cadence logs exonerating evidence and lowers threat probability; generic textbook repetition or silence raises confidence of live assistance.',
  });

  return probes.slice(0, 3);
}
