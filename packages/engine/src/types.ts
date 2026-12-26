export type PlanTier = 'free' | 'pro' | 'enterprise';

export type SignalModality =
  | 'vision'
  | 'audio'
  | 'correlation'
  | 'screenshare'
  | 'probing'
  | 'identity';

export type ThreatVector =
  | 'local_stealth_overlay'
  | 'second_device_assistance'
  | 'browser_or_extension_aid'
  | 'speech_or_code_copilot';

export type RiskLevel = 'clear' | 'low' | 'elevated' | 'high' | 'critical';

export type ConfidenceBand = 'low' | 'medium' | 'high';

export type ProbeStrategy =
  | 'deictic_visual'
  | 'constraint_flip'
  | 'meta_reasoning'
  | 'rapid_edge_case';

export type ProbeOutcome = 'passed' | 'struggled' | 'breakdown';

export type SignalType =
  // Meeting Webcam Vision (Free+)
  | 'vision_reading_saccade'
  | 'vision_off_axis_gaze'
  | 'vision_fixed_overlay_gaze'
  | 'vision_gaze_heatmap_shift'
  // Dual-Channel Meeting Audio (Free basic latency + Pro deep speech)
  | 'audio_response_stall'
  | 'audio_filler_bridge'
  | 'audio_prosody_shift'
  | 'audio_llm_structure_match'
  | 'audio_dual_voice_whisper'
  // Shared-Screen Meeting Stream Forensics (Enterprise — zero candidate install)
  | 'screen_partial_window_share'
  | 'screen_instant_code_injection'
  | 'screen_linear_code_transcription'
  // Active Interviewer Probing Sidekick (Pro+ — zero candidate install)
  | 'probe_followup_breakdown'
  | 'probe_followup_struggled'
  | 'probe_followup_passed'
  // Cross-Round Identity / Proxy Verification (Enterprise — zero candidate install)
  | 'identity_cross_round_mismatch'
  // Derived Self-Calibrated Temporal Correlation Signals (Pro+)
  | 'corr_question_stall_and_reading'
  | 'corr_question_second_device_lock'
  | 'corr_baseline_divergence';

export interface SignalEvent {
  id: string;
  /** Milliseconds since session start */
  offsetMs: number;
  /** Wall-clock ISO timestamp */
  timestamp: string;
  modality: SignalModality;
  type: SignalType;
  /** Normalized severity/strength of observation in [0, 1] */
  intensity: number;
  /** Sensor reliability/quality in [0, 1] */
  sensorConfidence: number;
  /** Short human-readable summary */
  summary: string;
  /** Structured raw evidence artifact for auditability */
  metadata: Record<string, unknown>;
}

export interface QuestionAnchor {
  id: string;
  index: number;
  prompt: string;
  category: 'behavioral' | 'coding' | 'system_design' | 'warmup';
  /** Start of interviewer asking the question (ms from session start) */
  askedStartMs: number;
  /** Moment interviewer finishes asking (anchor point for latency/gaze correlation) */
  askedEndMs: number;
  /** Moment candidate starts substantive answer (optional) */
  answerStartMs?: number;
  /** Moment candidate finishes answer (optional) */
  answerEndMs?: number;
}

export interface CandidateBaseline {
  calibrated: boolean;
  warmupQuestionCount: number;
  technicalQuestionCount: number;
  warmupMedianLatencyMs: number | null;
  technicalMedianLatencyMs: number | null;
  latencyDeltaMs: number | null;
  latencyMultiplier: number | null;
  warmupVisionAlerts: number;
  technicalVisionAlerts: number;
  baselineSummary: string;
}

export interface FollowUpProbe {
  id: string;
  strategy: ProbeStrategy;
  strategyLabel: string;
  urgency: 'optional' | 'recommended' | 'high_priority';
  targetVector: ThreatVector | null;
  relatedQuestionIndex?: number;
  triggerReason: string;
  interviewerPrompt: string;
  whatToWatchFor: string;
}

export interface CorrelatedCluster {
  id: string;
  questionId?: string;
  questionIndex?: number;
  windowStartMs: number;
  windowEndMs: number;
  derivedSignalType:
    | 'corr_question_stall_and_reading'
    | 'corr_question_second_device_lock'
    | 'corr_baseline_divergence';
  signalIds: string[];
  modalities: SignalModality[];
  summary: string;
  intensity: number;
  likelihoodRatio: number;
}

export interface EvidenceItem {
  id: string;
  offsetMs: number;
  timestamp: string;
  modality: SignalModality;
  type: SignalType;
  title: string;
  summary: string;
  /** Contribution to log-odds (negative for exonerating signals like passed probes) */
  logOddsDelta: number;
  /** Effective likelihood ratio (< 1.0 for exonerating evidence, > 1.0 for risk evidence) */
  likelihoodRatio: number;
  /** Whether this item was gated out by the active plan tier */
  includedInTier: boolean;
  requiredTier: PlanTier;
  exonerating?: boolean;
  correlatedQuestionIndex?: number;
  relatedSignalIds?: string[];
  metadata: Record<string, unknown>;
}

export interface VectorScore {
  vector: ThreatVector;
  label: string;
  probability: number; // 0-100
  contributingSignals: number;
}

export interface ModalityContribution {
  modality: SignalModality;
  rawLogOdds: number;
  cappedLogOdds: number;
  cap: number;
  signalCount: number;
  active: boolean;
}

export interface ThreatAssessment {
  sessionId: string;
  evaluatedTier: PlanTier;
  evaluatedAt: string;
  /** Calibrated probability of unauthorized assistance (0-100) */
  probability: number;
  /** Measurement confidence based on stream coverage, baseline calibration & tier (0-100) */
  confidence: number;
  confidenceBand: ConfidenceBand;
  riskLevel: RiskLevel;
  primaryVector: ThreatVector | null;
  baseline: CandidateBaseline;
  suggestedProbes: FollowUpProbe[];
  vectorScores: VectorScore[];
  modalityContributions: ModalityContribution[];
  correlatedClusters: CorrelatedCluster[];
  evidence: EvidenceItem[];
  gatedSignalCount: number;
  summaryNarrative: string;
  recommendedAction: string;
}

export interface TierCapability {
  tier: PlanTier;
  name: string;
  tagline: string;
  priceHint: string;
  estimatedCogsPerInterview: string;
  candidateInstallRequired: false;
  allowedModalities: SignalModality[];
  supportsTemporalCorrelation: boolean;
  supportsLiveProbing: boolean;
  supportsScreenShareForensics: boolean;
  maxConfidenceCap: number;
  highlights: string[];
}

export interface ActiveSensors {
  meetingVideo: boolean;
  meetingAudio: boolean;
  screenShareStream: boolean;
  crossRoundProfile: boolean;
}

export interface InterviewSession {
  id: string;
  title: string;
  candidateName: string;
  role: string;
  platform: 'Zoom' | 'Google Meet' | 'Microsoft Teams' | 'Uploaded Recording';
  status: 'live' | 'completed';
  source: 'live' | 'simulation';
  scenarioId?: string;
  startedAt: string;
  durationMs: number;
  activeSensors: ActiveSensors;
  questions: QuestionAnchor[];
  signals: SignalEvent[];
}
