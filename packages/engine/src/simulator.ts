import type { InterviewSession, QuestionAnchor, SignalEvent } from './types.js';

export type SimulationScenarioId =
  | 'honest-baseline'
  | 'parakeet-stealth-overlay'
  | 'second-device-phone'
  | 'shared-screen-paste-copilot';

export interface ScenarioDescriptor {
  id: SimulationScenarioId;
  name: string;
  shortLabel: string;
  description: string;
  expectedThreat: 'None (Control)' | 'Stealth Overlay' | 'Second Device' | 'Shared-Screen Paste / Aid';
}

export const SIMULATION_SCENARIOS: ScenarioDescriptor[] = [
  {
    id: 'honest-baseline',
    name: 'Honest Deliberate Speaker (Control)',
    shortLabel: 'Honest Baseline',
    description:
      'Naturally thoughtful speaker (1.7s warmup latency, 1.95s technical latency — 1.15x ratio) who smoothly passes a live meta-reasoning probe. Verifies self-calibration prevents false positives.',
    expectedThreat: 'None (Control)',
  },
  {
    id: 'parakeet-stealth-overlay',
    name: 'ParakeetAI / Cluely Stealth Overlay',
    shortLabel: 'ParakeetAI Overlay',
    description:
      'Zero candidate install. Warmup latency 1.05s jumps 3.3x to 3.45s on technical Qs + top-center reading saccades + shared-screen zero-backtrack LRU code transcription + breakdown on deictic probe.',
    expectedThreat: 'Stealth Overlay',
  },
  {
    id: 'second-device-phone',
    name: 'Second-Device Phone / Tablet Copilot',
    shortLabel: 'Second Device',
    description:
      'Zero candidate install. Warmup latency 0.95s jumps 3.9x to 3.75s + sustained 25° down-right off-axis gaze + monotone reading prosody + hesitation on mid-sentence constraint flip.',
    expectedThreat: 'Second Device',
  },
  {
    id: 'shared-screen-paste-copilot',
    name: 'Adjacent Window / Shared-Screen Paste Aid',
    shortLabel: 'Screen Paste Aid',
    description:
      'Zero candidate install. Single-window Zoom screen share hiding adjacent LLM browser + instant 27-line code block injection caught by shared-IDE frame diff.',
    expectedThreat: 'Shared-Screen Paste / Aid',
  },
];

function makeSignal(
  baseTimeMs: number,
  id: string,
  offsetMs: number,
  modality: SignalEvent['modality'],
  type: SignalEvent['type'],
  intensity: number,
  sensorConfidence: number,
  summary: string,
  metadata: Record<string, unknown>
): SignalEvent {
  return {
    id,
    offsetMs,
    timestamp: new Date(baseTimeMs + offsetMs).toISOString(),
    modality,
    type,
    intensity,
    sensorConfidence,
    summary,
    metadata,
  };
}

function buildQuestions(warmupLatencyMs: number, techLatencyMs: number): QuestionAnchor[] {
  return [
    {
      id: 'q-0',
      index: 0,
      prompt: 'Walk me through your background and the last system you owned end-to-end.',
      category: 'warmup',
      askedStartMs: 15_000,
      askedEndMs: 24_000,
      answerStartMs: 24_000 + warmupLatencyMs,
      answerEndMs: 85_000,
    },
    {
      id: 'q-1',
      index: 1,
      prompt: 'How would you design a distributed rate limiter handling 200k RPS across regions?',
      category: 'system_design',
      askedStartMs: 110_000,
      askedEndMs: 122_000,
      answerStartMs: 122_000 + techLatencyMs,
      answerEndMs: 210_000,
    },
    {
      id: 'q-2',
      index: 2,
      prompt: 'Implement an LRU cache with O(1) get/put and explain concurrency trade-offs.',
      category: 'coding',
      askedStartMs: 235_000,
      askedEndMs: 246_000,
      answerStartMs: 246_000 + techLatencyMs + 150,
      answerEndMs: 360_000,
    },
    {
      id: 'q-3',
      index: 3,
      prompt: 'Tell me about a production incident where your first root-cause hypothesis was wrong.',
      category: 'behavioral',
      askedStartMs: 385_000,
      askedEndMs: 396_000,
      answerStartMs: 396_000 + Math.max(800, techLatencyMs - 200),
      answerEndMs: 475_000,
    },
  ];
}

export function createSimulatedSession(
  scenarioId: SimulationScenarioId,
  customId?: string
): InterviewSession {
  const now = Date.now();
  const baseTimeMs = now - 540_000;
  const startedAt = new Date(baseTimeMs).toISOString();
  const id = customId ?? `sim-${scenarioId}-${Math.floor(now / 1000)}`;

  if (scenarioId === 'honest-baseline') {
    return {
      id,
      title: 'Senior Backend Engineer — Deliberate Speaker Control',
      candidateName: 'Priya Nair',
      role: 'Senior Backend Engineer',
      platform: 'Zoom',
      status: 'completed',
      source: 'simulation',
      scenarioId,
      startedAt,
      durationMs: 510_000,
      activeSensors: {
        meetingVideo: true,
        meetingAudio: true,
        screenShareStream: true,
        crossRoundProfile: true,
      },
      // Naturally thoughtful speaker: 1.7s warmup baseline, 1.95s technical (1.15x ratio!)
      questions: buildQuestions(1700, 1950),
      signals: [
        makeSignal(
          baseTimeMs,
          'sig-h-1',
          123_950,
          'audio',
          'audio_response_stall',
          0.38,
          0.88,
          '1.95s reflective pause before Q1 rate-limiter design (within 1.15x of candidate warmup baseline).',
          { latencyMs: 1950, warmupMedianMs: 1700, ratio: 1.15 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-h-2',
          144_000,
          'vision',
          'vision_off_axis_gaze',
          0.3,
          0.85,
          'Brief upward thinking glance (1.6s) while recalling Redis cluster failover topology.',
          { durationMs: 1600, pitchDeg: 14, yawDeg: -5, saccadeRateHz: 0.3 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-h-3',
          218_000,
          'probing',
          'probe_followup_passed',
          0.9,
          0.94,
          'Candidate immediately answered unscripted constraint-flip probe (0.85s latency, natural eye contact, concrete trade-off explanation).',
          { strategy: 'constraint_flip', probeLatencyMs: 850, outcome: 'passed' }
        ),
      ],
    };
  }

  if (scenarioId === 'parakeet-stealth-overlay') {
    return {
      id,
      title: 'Staff Distributed Systems — ParakeetAI Stealth Overlay',
      candidateName: 'Alex Mercer (Simulated)',
      role: 'Staff Backend Engineer',
      platform: 'Zoom',
      status: 'completed',
      source: 'simulation',
      scenarioId,
      startedAt,
      durationMs: 515_000,
      activeSensors: {
        meetingVideo: true,
        meetingAudio: true,
        screenShareStream: true,
        crossRoundProfile: true,
      },
      // Sharp 3.3x divergence: 1.05s warmup -> 3.45s technical!
      questions: buildQuestions(1050, 3450),
      signals: [
        // Q1 correlated cluster
        makeSignal(
          baseTimeMs,
          'sig-p-a1',
          125_450,
          'audio',
          'audio_response_stall',
          0.86,
          0.92,
          '3.45s delay + filler bridge ("Yeah, great question, let me break that down...") — 3.3x slower than candidate warmup baseline.',
          { latencyMs: 3450, warmupBaselineMs: 1050, fillerPhrase: 'great question, let me break that down' }
        ),
        makeSignal(
          baseTimeMs,
          'sig-p-v1',
          127_200,
          'vision',
          'vision_reading_saccade',
          0.88,
          0.91,
          'Sustained left-to-right horizontal reading saccades (3.2 sweeps/sec + 7 line returns) locked on upper-center zone below webcam.',
          { zone: 'top-center', horizontalSweepsPerSec: 3.2, lineReturnCount: 7, durationMs: 28000 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-p-a2',
          134_000,
          'audio',
          'audio_prosody_shift',
          0.84,
          0.89,
          'Abrupt shift from casual warmup speech to rigid numbered-bullet recitation ("First, token bucket... Second, sliding window...").',
          { baselineDisfluencyRate: 4.2, technicalDisfluencyRate: 0.4, numberedMarkers: 4 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-p-v-hm',
          140_000,
          'vision',
          'vision_gaze_heatmap_shift',
          0.86,
          0.9,
          'Gaze fixation heatmap shifted 78% into a tight 140px upper-center rectangle unused during warmup.',
          { klDivergence: 2.94, zone: 'top-center-overlay-band' }
        ),
        // Q2 correlated cluster + shared-screen IDE frame diff
        makeSignal(
          baseTimeMs,
          'sig-p-a3',
          249_600,
          'audio',
          'audio_response_stall',
          0.88,
          0.93,
          '3.6s post-question stall immediately before candidate begins typing LRU cache.',
          { latencyMs: 3600, warmupBaselineMs: 1050 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-p-v2',
          252_000,
          'vision',
          'vision_fixed_overlay_gaze',
          0.9,
          0.91,
          'Eyes repeatedly lock onto identical top-center coordinates (x:0.49, y:0.13) while typing doubly-linked list code.',
          { centroidX: 0.49, centroidY: 0.13, variance: 0.011, durationMs: 44000 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-p-sc1',
          278_000,
          'screenshare',
          'screen_linear_code_transcription',
          0.9,
          0.93,
          'Shared-screen IDE OCR diff: 48 lines of optimal LRU cache typed top-to-bottom at uniform 74 WPM with <1.8% edits and zero test/debug iterations.',
          { linesTyped: 48, wpm: 74, editRatio: 0.018, frameDiffSource: 'zoom-screenshare-stream' }
        ),
        // Live Interviewer Deictic Probe Breakdown!
        makeSignal(
          baseTimeMs,
          'sig-p-pr1',
          364_000,
          'probing',
          'probe_followup_breakdown',
          0.92,
          0.95,
          'Interviewer pointed silently to line 29 and asked what breaks under concurrent writes: 5.4s freeze, rapid eye dart to top-center overlay, and contradictory explanation.',
          { strategy: 'deictic_visual', freezeMs: 5400, outcome: 'breakdown' }
        ),
        // Q3 correlated cluster
        makeSignal(
          baseTimeMs,
          'sig-p-a4',
          399_250,
          'audio',
          'audio_llm_structure_match',
          0.81,
          0.88,
          '3.25s delay followed by textbook STAR-formatted incident story with unusually low lexical spontaneity.',
          { latencyMs: 3250, starStructureScore: 0.95 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-p-v3',
          401_500,
          'vision',
          'vision_reading_saccade',
          0.82,
          0.89,
          'Repeated horizontal reading sweeps on upper-center band during behavioral story.',
          { zone: 'top-center', horizontalSweepsPerSec: 2.8, lineReturnCount: 6 }
        ),
      ],
    };
  }

  if (scenarioId === 'second-device-phone') {
    return {
      id,
      title: 'Frontend Tech Lead — Second-Device Phone Copilot',
      candidateName: 'Jordan Lee (Simulated)',
      role: 'Frontend Tech Lead',
      platform: 'Google Meet',
      status: 'completed',
      source: 'simulation',
      scenarioId,
      startedAt,
      durationMs: 505_000,
      activeSensors: {
        meetingVideo: true,
        meetingAudio: true,
        screenShareStream: false,
        crossRoundProfile: true,
      },
      // 3.9x latency jump: 0.95s warmup -> 3.75s technical
      questions: buildQuestions(950, 3750),
      signals: [
        makeSignal(
          baseTimeMs,
          'sig-s-a1',
          125_750,
          'audio',
          'audio_response_stall',
          0.86,
          0.91,
          '3.75s delay after system design prompt (3.9x warmup baseline) while glancing down-right.',
          { latencyMs: 3750, warmupBaselineMs: 950 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-s-v1',
          126_400,
          'vision',
          'vision_off_axis_gaze',
          0.91,
          0.93,
          'Sustained 26° downward-right gaze lock (below monitor bezel) for 19s during technical explanation.',
          { yawDeg: 22, pitchDeg: -26, durationMs: 19000, readingOscillationDetected: true }
        ),
        makeSignal(
          baseTimeMs,
          'sig-s-a2',
          136_000,
          'audio',
          'audio_prosody_shift',
          0.84,
          0.89,
          'Monotone reading cadence with unnatural pauses aligned to narrow phone-screen line wraps.',
          { cadenceVarianceDropPct: 48, monotoneScore: 0.87 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-s-a3',
          249_900,
          'audio',
          'audio_response_stall',
          0.84,
          0.9,
          '3.9s stall after coding prompt while candidate reaches below desk toward phone.',
          { latencyMs: 3900 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-s-v2',
          251_000,
          'vision',
          'vision_off_axis_gaze',
          0.89,
          0.92,
          'Repeated 25° down-right gaze switches every 4–6 seconds while typing LRU implementation.',
          { yawDeg: 21, pitchDeg: -25, glanceCount: 9 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-s-pr1',
          365_000,
          'probing',
          'probe_followup_struggled',
          0.82,
          0.91,
          'Mid-sentence constraint-flip probe caused 4.1s hesitation and repeated glances down-right before generic answer.',
          { strategy: 'constraint_flip', hesitationMs: 4100, outcome: 'struggled' }
        ),
        makeSignal(
          baseTimeMs,
          'sig-s-a4',
          399_550,
          'audio',
          'audio_filler_bridge',
          0.8,
          0.88,
          '3.55s filler bridge before delivering structured behavioral story.',
          { latencyMs: 3550 }
        ),
        makeSignal(
          baseTimeMs,
          'sig-s-v4',
          400_400,
          'vision',
          'vision_off_axis_gaze',
          0.86,
          0.91,
          'Sustained down-right gaze fixation during behavioral story delivery.',
          { yawDeg: 23, pitchDeg: -25, durationMs: 22000 }
        ),
      ],
    };
  }

  // shared-screen-paste-copilot
  return {
    id,
    title: 'Full-Stack Engineer — Shared-Screen Paste & Adjacent Aid',
    candidateName: 'Samira Chen (Simulated)',
    role: 'Full-Stack Engineer',
    platform: 'Microsoft Teams',
    status: 'completed',
    source: 'simulation',
    scenarioId,
    startedAt,
    durationMs: 495_000,
    activeSensors: {
      meetingVideo: true,
      meetingAudio: true,
      screenShareStream: true,
      crossRoundProfile: false,
    },
    questions: buildQuestions(1000, 3100),
    signals: [
      makeSignal(
        baseTimeMs,
        'sig-b-sc0',
        18_000,
        'screenshare',
        'screen_partial_window_share',
        0.78,
        0.95,
        'Candidate shared a single cropped IDE window on Teams instead of full display surface.',
        { detectedAspectCrop: true, source: 'teams-screenshare-stream' }
      ),
      makeSignal(
        baseTimeMs,
        'sig-b-a1',
        125_100,
        'audio',
        'audio_response_stall',
        0.78,
        0.89,
        '3.1s delay after Q1 prompt while cursor freezes on shared IDE (3.1x warmup baseline).',
        { latencyMs: 3100, warmupBaselineMs: 1000 }
      ),
      makeSignal(
        baseTimeMs,
        'sig-b-v1',
        126_500,
        'vision',
        'vision_reading_saccade',
        0.8,
        0.88,
        'Horizontal reading sweeps across right-hand unshared desktop half during Q1 response.',
        { horizontalSweepsPerSec: 2.9, zone: 'right-half' }
      ),
      makeSignal(
        baseTimeMs,
        'sig-b-sc1',
        259_000,
        'screenshare',
        'screen_instant_code_injection',
        0.95,
        0.98,
        'Shared-IDE frame diff captured 27 lines (612 chars) of complete doubly-linked LRU Node class appearing in a single video frame (<100ms).',
        { injectedChars: 612, injectedLines: 27, deltaMs: 66 }
      ),
      makeSignal(
        baseTimeMs,
        'sig-b-sc2',
        270_000,
        'screenshare',
        'screen_linear_code_transcription',
        0.76,
        0.87,
        'Remaining get/put methods typed linearly at 69 WPM without syntax corrections.',
        { wpm: 69, editRatio: 0.024 }
      ),
    ],
  };
}
