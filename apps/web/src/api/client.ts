import type {
  ActiveSensors,
  InterviewSession,
  PlanTier,
  ProbeOutcome,
  ProbeStrategy,
  QuestionAnchor,
  RiskLevel,
  ScenarioDescriptor,
  SignalEvent,
  SimulationScenarioId,
  ThreatAssessment,
  ThreatVector,
  TierCapability,
} from '@integrity/engine';

export interface SessionListItem {
  id: string;
  title: string;
  candidateName: string;
  role: string;
  platform: InterviewSession['platform'];
  status: InterviewSession['status'];
  source: InterviewSession['source'];
  scenarioId?: string;
  startedAt: string;
  durationMs: number;
  signalCount: number;
  questionCount: number;
  probability: number;
  confidence: number;
  riskLevel: RiskLevel;
  primaryVector: ThreatVector | null;
}

export interface SessionDetailResponse {
  session: InterviewSession;
  assessment: ThreatAssessment;
  allTiers: Record<PlanTier, ThreatAssessment>;
}

export interface MetaResponse {
  tiers: Record<PlanTier, TierCapability>;
  scenarios: ScenarioDescriptor[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

export const api = {
  getMeta(): Promise<MetaResponse> {
    return request<MetaResponse>('/api/meta');
  },

  listSessions(tier: PlanTier): Promise<{ tier: PlanTier; sessions: SessionListItem[] }> {
    return request(`/api/sessions?tier=${tier}`);
  },

  getSession(id: string, tier: PlanTier): Promise<SessionDetailResponse> {
    return request(`/api/sessions/${encodeURIComponent(id)}?tier=${tier}`);
  },

  createSession(body: {
    title: string;
    candidateName: string;
    role: string;
    platform: InterviewSession['platform'];
  }): Promise<SessionDetailResponse> {
    return request('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  deleteSession(id: string): Promise<{ deleted: boolean }> {
    return request(`/api/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  createSimulation(scenarioId: SimulationScenarioId): Promise<SessionDetailResponse> {
    return request('/api/simulations', {
      method: 'POST',
      body: JSON.stringify({ scenarioId }),
    });
  },

  ingestSignals(
    sessionId: string,
    payload: {
      signals: SignalEvent[];
      activeSensors?: Partial<ActiveSensors>;
      durationMs?: number;
      status?: InterviewSession['status'];
    }
  ): Promise<{ session: InterviewSession; allTiers: Record<PlanTier, ThreatAssessment> }> {
    return request(`/api/sessions/${encodeURIComponent(sessionId)}/signals`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  upsertQuestion(
    sessionId: string,
    question: Omit<QuestionAnchor, 'index'> & { index?: number }
  ): Promise<{ session: InterviewSession; allTiers: Record<PlanTier, ThreatAssessment> }> {
    return request(`/api/sessions/${encodeURIComponent(sessionId)}/questions`, {
      method: 'POST',
      body: JSON.stringify(question),
    });
  },

  recordProbeOutcome(
    sessionId: string,
    payload: {
      probeId: string;
      strategy: ProbeStrategy;
      prompt: string;
      outcome: ProbeOutcome;
      notes?: string;
    }
  ): Promise<{
    signal: SignalEvent;
    session: InterviewSession;
    allTiers: Record<PlanTier, ThreatAssessment>;
  }> {
    return request(`/api/sessions/${encodeURIComponent(sessionId)}/probe-outcome`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export function subscribeSessionSocket(
  sessionId: string,
  onUpdate: (data: { session: InterviewSession; allTiers: Record<PlanTier, ThreatAssessment> }) => void
): () => void {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws/sessions/${encodeURIComponent(sessionId)}`;
  const ws = new WebSocket(wsUrl);

  ws.onmessage = (evt) => {
    try {
      const msg = JSON.parse(evt.data);
      if ((msg.type === 'session_updated' || msg.type === 'session_snapshot') && msg.session && msg.allTiers) {
        onUpdate({ session: msg.session, allTiers: msg.allTiers });
      }
    } catch {
      // ignore malformed messages
    }
  };

  return () => {
    if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
      ws.close();
    }
  };
}
