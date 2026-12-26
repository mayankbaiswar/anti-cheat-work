import type { PlanTier, SignalType, ThreatVector, TierCapability } from './types.js';

export const TIER_ORDER: Record<PlanTier, number> = {
  free: 0,
  pro: 1,
  enterprise: 2,
};

export const TIER_CAPABILITIES: Record<PlanTier, TierCapability> = {
  free: {
    tier: 'free',
    name: 'Free Starter',
    tagline: 'Zero candidate install · Post-call gaze & basic latency review',
    priceHint: '$0 / mo (up to 10 calls)',
    estimatedCogsPerInterview: '<$0.01',
    candidateInstallRequired: false,
    allowedModalities: ['vision', 'audio'],
    supportsTemporalCorrelation: false,
    supportsLiveProbing: false,
    supportsScreenShareForensics: false,
    maxConfidenceCap: 64,
    highlights: [
      'Zero candidate install (Zoom / Meet recording or post-call)',
      'Webcam iris reading-saccade & off-axis gaze telemetry',
      'Basic post-question response latency check',
    ],
  },
  pro: {
    tier: 'pro',
    name: 'Pro Live Sidekick',
    tagline: 'Zero candidate install · Self-calibrated correlation + Live Probing Sidekick',
    priceHint: '$129 / mo + $0.45 / interview',
    estimatedCogsPerInterview: '~$0.05',
    candidateInstallRequired: false,
    allowedModalities: ['vision', 'audio', 'correlation', 'probing'],
    supportsTemporalCorrelation: true,
    supportsLiveProbing: true,
    supportsScreenShareForensics: false,
    maxConfidenceCap: 92,
    highlights: [
      'Warmup-vs-Technical candidate self-calibration (slashes false positives)',
      'Dual-channel prosody, filler-bridge & LLM-structure shift analysis',
      'Real-time interviewer-only adversarial follow-up probes',
    ],
  },
  enterprise: {
    tier: 'enterprise',
    name: 'Enterprise Pipeline',
    tagline: 'Zero candidate install · Shared-screen IDE OCR + Cross-round verification',
    priceHint: 'Custom ($399+ / mo)',
    estimatedCogsPerInterview: '~$0.08',
    candidateInstallRequired: false,
    allowedModalities: ['vision', 'audio', 'correlation', 'probing', 'screenshare', 'identity'],
    supportsTemporalCorrelation: true,
    supportsLiveProbing: true,
    supportsScreenShareForensics: true,
    maxConfidenceCap: 98,
    highlights: [
      'Meeting screen-share frame-diff & linear code-transcription forensics',
      'Cross-round voice/face proxy-candidate consistency checks',
      'ATS sync (Greenhouse/Ashby/Lever) + exportable legal audit bundles',
    ],
  },
};

export interface SignalDefinition {
  type: SignalType;
  title: string;
  minTier: PlanTier;
  /**
   * Positive likelihood ratio at intensity=1, sensorConfidence=1.
   * Values < 1.0 represent exonerating evidence that lowers threat probability.
   */
  maxLikelihoodRatio: number;
  exonerating?: boolean;
  /** Relative attribution across threat vectors */
  vectorWeights: Partial<Record<ThreatVector, number>>;
}

export const SIGNAL_CATALOG: Record<SignalType, SignalDefinition> = {
  // Meeting Webcam Vision (Free+)
  vision_reading_saccade: {
    type: 'vision_reading_saccade',
    title: 'Horizontal Reading Saccades & Line Returns',
    minTier: 'free',
    maxLikelihoodRatio: 2.35,
    vectorWeights: {
      local_stealth_overlay: 0.45,
      second_device_assistance: 0.35,
      browser_or_extension_aid: 0.2,
    },
  },
  vision_off_axis_gaze: {
    type: 'vision_off_axis_gaze',
    title: 'Sustained Off-Axis Gaze Fixation',
    minTier: 'free',
    maxLikelihoodRatio: 2.2,
    vectorWeights: { second_device_assistance: 0.85, local_stealth_overlay: 0.15 },
  },
  vision_fixed_overlay_gaze: {
    type: 'vision_fixed_overlay_gaze',
    title: 'Repeated Gaze Lock on Fixed Upper-Screen Zone',
    minTier: 'free',
    maxLikelihoodRatio: 2.45,
    vectorWeights: { local_stealth_overlay: 0.8, browser_or_extension_aid: 0.2 },
  },
  vision_gaze_heatmap_shift: {
    type: 'vision_gaze_heatmap_shift',
    title: 'Gaze Heatmap Shift vs. Warmup Baseline',
    minTier: 'pro',
    maxLikelihoodRatio: 2.9,
    vectorWeights: {
      local_stealth_overlay: 0.55,
      second_device_assistance: 0.35,
      browser_or_extension_aid: 0.1,
    },
  },

  // Dual-Channel Meeting Audio (Free basic + Pro deep speech)
  audio_response_stall: {
    type: 'audio_response_stall',
    title: 'Post-Question STT/LLM Latency Stall (1.8–4.8s)',
    minTier: 'free',
    maxLikelihoodRatio: 2.15,
    vectorWeights: {
      local_stealth_overlay: 0.4,
      second_device_assistance: 0.35,
      speech_or_code_copilot: 0.25,
    },
  },
  audio_filler_bridge: {
    type: 'audio_filler_bridge',
    title: 'Repeated Filler-Phrase Bridge Before Fluent Answer',
    minTier: 'pro',
    maxLikelihoodRatio: 2.2,
    vectorWeights: {
      speech_or_code_copilot: 0.45,
      local_stealth_overlay: 0.35,
      second_device_assistance: 0.2,
    },
  },
  audio_prosody_shift: {
    type: 'audio_prosody_shift',
    title: 'Spontaneous-to-Scripted Prosody & Reading Cadence Shift',
    minTier: 'pro',
    maxLikelihoodRatio: 3.1,
    vectorWeights: {
      speech_or_code_copilot: 0.5,
      local_stealth_overlay: 0.3,
      second_device_assistance: 0.2,
    },
  },
  audio_llm_structure_match: {
    type: 'audio_llm_structure_match',
    title: 'High Structural Similarity to Live LLM Enumerated Output',
    minTier: 'pro',
    maxLikelihoodRatio: 3.3,
    vectorWeights: {
      speech_or_code_copilot: 0.55,
      local_stealth_overlay: 0.3,
      second_device_assistance: 0.15,
    },
  },
  audio_dual_voice_whisper: {
    type: 'audio_dual_voice_whisper',
    title: 'Secondary Background Prompting / Whisper Audio',
    minTier: 'pro',
    maxLikelihoodRatio: 4.8,
    vectorWeights: { second_device_assistance: 0.85, speech_or_code_copilot: 0.15 },
  },

  // Shared-Screen Meeting Stream Forensics (Enterprise — zero candidate install)
  screen_partial_window_share: {
    type: 'screen_partial_window_share',
    title: 'Single-Window Screen Share (Hiding Adjacent Desktop Regions)',
    minTier: 'enterprise',
    maxLikelihoodRatio: 2.1,
    vectorWeights: { browser_or_extension_aid: 0.65, local_stealth_overlay: 0.35 },
  },
  screen_instant_code_injection: {
    type: 'screen_instant_code_injection',
    title: 'Instant Multi-Line Code Block Injection on Shared IDE Stream',
    minTier: 'enterprise',
    maxLikelihoodRatio: 11.0,
    vectorWeights: { browser_or_extension_aid: 0.9, speech_or_code_copilot: 0.1 },
  },
  screen_linear_code_transcription: {
    type: 'screen_linear_code_transcription',
    title: 'Zero-Backtrack Linear Code Transcription (Shared IDE Frame-Diff)',
    minTier: 'enterprise',
    maxLikelihoodRatio: 6.2,
    vectorWeights: {
      local_stealth_overlay: 0.45,
      speech_or_code_copilot: 0.35,
      browser_or_extension_aid: 0.2,
    },
  },

  // Active Interviewer Probing Sidekick (Pro+ — zero candidate install!)
  probe_followup_breakdown: {
    type: 'probe_followup_breakdown',
    title: 'Live Verification Probe Breakdown (Freeze / Contradiction)',
    minTier: 'pro',
    maxLikelihoodRatio: 14.0,
    vectorWeights: {
      local_stealth_overlay: 0.35,
      second_device_assistance: 0.35,
      speech_or_code_copilot: 0.3,
    },
  },
  probe_followup_struggled: {
    type: 'probe_followup_struggled',
    title: 'Live Verification Probe Hesitation / Gaze Search',
    minTier: 'pro',
    maxLikelihoodRatio: 3.6,
    vectorWeights: {
      local_stealth_overlay: 0.35,
      second_device_assistance: 0.35,
      speech_or_code_copilot: 0.3,
    },
  },
  probe_followup_passed: {
    type: 'probe_followup_passed',
    title: 'Live Verification Probe Passed Smoothly (Exonerating)',
    minTier: 'pro',
    maxLikelihoodRatio: 0.24,
    exonerating: true,
    vectorWeights: {},
  },

  // Cross-Round Identity / Proxy Verification (Enterprise)
  identity_cross_round_mismatch: {
    type: 'identity_cross_round_mismatch',
    title: 'Cross-Round Voiceprint / Facial Geometry Inconsistency',
    minTier: 'enterprise',
    maxLikelihoodRatio: 18.0,
    vectorWeights: { second_device_assistance: 0.5, speech_or_code_copilot: 0.5 },
  },

  // Derived Self-Calibrated Temporal Correlation Signals (Pro+)
  corr_question_stall_and_reading: {
    type: 'corr_question_stall_and_reading',
    title: 'Correlated Question -> Baseline Latency Jump -> Reading Saccades',
    minTier: 'pro',
    maxLikelihoodRatio: 7.8,
    vectorWeights: {
      local_stealth_overlay: 0.48,
      speech_or_code_copilot: 0.27,
      browser_or_extension_aid: 0.15,
      second_device_assistance: 0.1,
    },
  },
  corr_question_second_device_lock: {
    type: 'corr_question_second_device_lock',
    title: 'Correlated Question -> Off-Axis Gaze -> Scripted Delivery',
    minTier: 'pro',
    maxLikelihoodRatio: 8.8,
    vectorWeights: {
      second_device_assistance: 0.85,
      speech_or_code_copilot: 0.15,
    },
  },
  corr_baseline_divergence: {
    type: 'corr_baseline_divergence',
    title: 'Warmup-vs-Technical Self-Calibration Divergence (>2.2x Latency + Gaze Shift)',
    minTier: 'pro',
    maxLikelihoodRatio: 9.5,
    vectorWeights: {
      local_stealth_overlay: 0.35,
      second_device_assistance: 0.25,
      browser_or_extension_aid: 0.2,
      speech_or_code_copilot: 0.2,
    },
  },
};

export const VECTOR_LABELS: Record<ThreatVector, string> = {
  local_stealth_overlay: 'Stealth Screen Overlay (ParakeetAI / Cluely)',
  second_device_assistance: 'Second-Device Copilot (Phone / Tablet)',
  browser_or_extension_aid: 'Adjacent Window / Paste / Browser Aid',
  speech_or_code_copilot: 'Live Speech / Code Transcription Copilot',
};

export function isSignalAllowedInTier(type: SignalType, tier: PlanTier): boolean {
  const def = SIGNAL_CATALOG[type];
  return TIER_ORDER[tier] >= TIER_ORDER[def.minTier];
}
