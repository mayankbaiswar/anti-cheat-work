import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import crypto from 'node:crypto';
import {
  createSimulatedSession,
  evaluateAllTiers,
  evaluateSession,
  SIMULATION_SCENARIOS,
  TIER_CAPABILITIES,
  type ActiveSensors,
  type InterviewSession,
  type PlanTier,
  type ProbeOutcome,
  type ProbeStrategy,
  type QuestionAnchor,
  type SignalEvent,
  type SimulationScenarioId,
} from '@integrity/engine';
import { SessionStore } from './store.js';

interface BroadcastSocket {
  readyState: number;
  send(data: string): void;
}

const PORT = Number(process.env.PORT ?? 4000);
const store = new SessionStore();

const fastify = Fastify({ logger: false });
await fastify.register(cors, { origin: true });
await fastify.register(websocket);

const subscribers = new Map<string, Set<BroadcastSocket>>();

function parseTier(value: unknown): PlanTier {
  if (value === 'free' || value === 'pro' || value === 'enterprise') {
    return value;
  }
  return 'pro';
}

function broadcastSession(session: InterviewSession): void {
  const sockets = subscribers.get(session.id);
  if (!sockets || sockets.size === 0) return;

  const allTiers = evaluateAllTiers(session);
  const payload = JSON.stringify({
    type: 'session_updated',
    session,
    allTiers,
  });

  for (const sock of sockets) {
    if (sock.readyState === 1) {
      sock.send(payload);
    }
  }
}

fastify.get('/api/health', async () => ({
  status: 'ok',
  service: '@integrity/server',
  candidateInstallRequired: false,
  timestamp: new Date().toISOString(),
}));

fastify.get('/api/meta', async () => ({
  tiers: TIER_CAPABILITIES,
  scenarios: SIMULATION_SCENARIOS,
}));

fastify.get<{ Querystring: { tier?: string } }>('/api/sessions', async (req) => {
  const tier = parseTier(req.query.tier);
  const sessions = store.list();
  return {
    tier,
    sessions: sessions.map((session) => {
      const assessment = evaluateSession(session, tier);
      return {
        id: session.id,
        title: session.title,
        candidateName: session.candidateName,
        role: session.role,
        platform: session.platform,
        status: session.status,
        source: session.source,
        scenarioId: session.scenarioId,
        startedAt: session.startedAt,
        durationMs: session.durationMs,
        signalCount: session.signals.length,
        questionCount: session.questions.length,
        probability: assessment.probability,
        confidence: assessment.confidence,
        riskLevel: assessment.riskLevel,
        primaryVector: assessment.primaryVector,
      };
    }),
  };
});

fastify.post<{
  Body: {
    title?: string;
    candidateName?: string;
    role?: string;
    platform?: InterviewSession['platform'];
  };
}>('/api/sessions', async (req, reply) => {
  const body = req.body ?? {};
  const id = `live-${crypto.randomBytes(4).toString('hex')}`;
  const session: InterviewSession = {
    id,
    title: body.title?.trim() || 'Live Interview Integrity Session',
    candidateName: body.candidateName?.trim() || 'Live Candidate',
    role: body.role?.trim() || 'Software Engineer',
    platform: body.platform ?? 'Zoom',
    status: 'live',
    source: 'live',
    startedAt: new Date().toISOString(),
    durationMs: 0,
    activeSensors: {
      meetingVideo: false,
      meetingAudio: false,
      screenShareStream: false,
      crossRoundProfile: false,
    },
    questions: [],
    signals: [],
  };

  store.upsert(session);
  const allTiers = evaluateAllTiers(session);
  return reply.code(201).send({ session, assessment: allTiers.pro, allTiers });
});

fastify.get<{
  Params: { id: string };
  Querystring: { tier?: string };
}>('/api/sessions/:id', async (req, reply) => {
  const session = store.get(req.params.id);
  if (!session) {
    return reply.code(404).send({ error: 'Session not found' });
  }
  const tier = parseTier(req.query.tier);
  const allTiers = evaluateAllTiers(session);
  return {
    session,
    assessment: allTiers[tier],
    allTiers,
  };
});

fastify.delete<{ Params: { id: string } }>('/api/sessions/:id', async (req, reply) => {
  const removed = store.delete(req.params.id);
  if (!removed) {
    return reply.code(404).send({ error: 'Session not found' });
  }
  return { deleted: true, id: req.params.id };
});

fastify.post<{
  Params: { id: string };
  Body: {
    signals?: SignalEvent[];
    signal?: SignalEvent;
    activeSensors?: Partial<ActiveSensors>;
    durationMs?: number;
    status?: InterviewSession['status'];
  };
}>('/api/sessions/:id/signals', async (req, reply) => {
  const session = store.get(req.params.id);
  if (!session) {
    return reply.code(404).send({ error: 'Session not found' });
  }

  const incoming: SignalEvent[] = [];
  if (Array.isArray(req.body?.signals)) {
    incoming.push(...req.body.signals);
  }
  if (req.body?.signal) {
    incoming.push(req.body.signal);
  }

  const existingIds = new Set(session.signals.map((s) => s.id));
  for (const sig of incoming) {
    const id = sig.id || `sig-${crypto.randomBytes(4).toString('hex')}`;
    if (!existingIds.has(id)) {
      session.signals.push({
        ...sig,
        id,
        timestamp: sig.timestamp || new Date().toISOString(),
      });
      existingIds.add(id);
    }
  }

  if (req.body?.activeSensors) {
    session.activeSensors = {
      ...session.activeSensors,
      ...req.body.activeSensors,
    };
  }

  const maxOffset = session.signals.reduce((max, s) => Math.max(max, s.offsetMs), 0);
  session.durationMs = Math.max(session.durationMs, req.body?.durationMs ?? 0, maxOffset);
  if (req.body?.status) {
    session.status = req.body.status;
  }

  store.upsert(session);
  broadcastSession(session);
  const allTiers = evaluateAllTiers(session);
  return { session, allTiers };
});

fastify.post<{
  Params: { id: string };
  Body: {
    id?: string;
    prompt: string;
    category?: QuestionAnchor['category'];
    askedStartMs: number;
    askedEndMs: number;
    answerStartMs?: number;
    answerEndMs?: number;
  };
}>('/api/sessions/:id/questions', async (req, reply) => {
  const session = store.get(req.params.id);
  if (!session) {
    return reply.code(404).send({ error: 'Session not found' });
  }

  const body = req.body;
  const existingIdx = body.id ? session.questions.findIndex((q) => q.id === body.id) : -1;

  if (existingIdx >= 0) {
    session.questions[existingIdx] = {
      ...session.questions[existingIdx],
      ...body,
    };
  } else {
    const nextIndex = session.questions.length;
    session.questions.push({
      id: body.id || `q-${nextIndex}-${crypto.randomBytes(2).toString('hex')}`,
      index: nextIndex,
      prompt: body.prompt?.trim() || `Interview Question #${nextIndex + 1}`,
      category: body.category ?? 'system_design',
      askedStartMs: body.askedStartMs,
      askedEndMs: body.askedEndMs,
      answerStartMs: body.answerStartMs,
      answerEndMs: body.answerEndMs,
    });
  }

  session.durationMs = Math.max(
    session.durationMs,
    body.answerEndMs ?? body.askedEndMs + 5_000
  );

  store.upsert(session);
  broadcastSession(session);
  const allTiers = evaluateAllTiers(session);
  return { session, allTiers };
});

fastify.post<{
  Params: { id: string };
  Body: {
    probeId: string;
    strategy: ProbeStrategy;
    prompt: string;
    outcome: ProbeOutcome;
    notes?: string;
  };
}>('/api/sessions/:id/probe-outcome', async (req, reply) => {
  const session = store.get(req.params.id);
  if (!session) {
    return reply.code(404).send({ error: 'Session not found' });
  }

  const { probeId, strategy, prompt, outcome, notes } = req.body;
  const offsetMs = Math.max(
    session.durationMs + 4_000,
    Math.min(3_600_000, Date.now() - new Date(session.startedAt).getTime())
  );

  const signalType =
    outcome === 'passed'
      ? 'probe_followup_passed'
      : outcome === 'struggled'
        ? 'probe_followup_struggled'
        : 'probe_followup_breakdown';

  const summary =
    outcome === 'passed'
      ? `Interviewer logged PASSED on ${strategy.replace('_', ' ')} probe: candidate responded smoothly and coherently (exonerating evidence).`
      : outcome === 'struggled'
        ? `Interviewer logged HESITATION on ${strategy.replace('_', ' ')} probe: delayed response and gaze search observed.`
        : `Interviewer logged BREAKDOWN on ${strategy.replace('_', ' ')} probe: prolonged freeze / contradiction under unscripted follow-up.`;

  const sig: SignalEvent = {
    id: `probe-${crypto.randomBytes(4).toString('hex')}`,
    offsetMs,
    timestamp: new Date().toISOString(),
    modality: 'probing',
    type: signalType,
    intensity: outcome === 'breakdown' ? 0.92 : outcome === 'passed' ? 0.9 : 0.78,
    sensorConfidence: 0.95,
    summary: notes ? `${summary} Note: ${notes}` : summary,
    metadata: {
      probeId,
      strategy,
      interviewerPrompt: prompt,
      outcome,
      notes: notes ?? null,
    },
  };

  session.signals.push(sig);
  session.durationMs = Math.max(session.durationMs, offsetMs);
  store.upsert(session);
  broadcastSession(session);
  const allTiers = evaluateAllTiers(session);
  return { signal: sig, session, allTiers };
});

fastify.post<{
  Body: { scenarioId: SimulationScenarioId };
}>('/api/simulations', async (req, reply) => {
  const scenarioId = req.body?.scenarioId;
  if (!SIMULATION_SCENARIOS.some((s) => s.id === scenarioId)) {
    return reply.code(400).send({ error: 'Unknown scenarioId' });
  }
  const session = createSimulatedSession(scenarioId);
  store.upsert(session);
  const allTiers = evaluateAllTiers(session);
  return reply.code(201).send({ session, assessment: allTiers.pro, allTiers });
});

fastify.get<{ Params: { id: string } }>(
  '/ws/sessions/:id',
  { websocket: true },
  (socket, req) => {
    const sessionId = req.params.id;
    let group = subscribers.get(sessionId);
    if (!group) {
      group = new Set();
      subscribers.set(sessionId, group);
    }
    group.add(socket);

    const existing = store.get(sessionId);
    if (existing) {
      socket.send(
        JSON.stringify({
          type: 'session_snapshot',
          session: existing,
          allTiers: evaluateAllTiers(existing),
        })
      );
    }

    socket.on('close', () => {
      group?.delete(socket);
      if (group && group.size === 0) {
        subscribers.delete(sessionId);
      }
    });
  }
);

try {
  await fastify.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`[integrity-server] Zero-install API listening on http://localhost:${PORT}`);
} catch (err) {
  console.error(err);
  process.exit(1);
}
