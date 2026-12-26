import React, { useCallback, useEffect, useState } from 'react';
import {
  TIER_CAPABILITIES,
  type FollowUpProbe,
  type InterviewSession,
  type PlanTier,
  type ProbeOutcome,
  type ScenarioDescriptor,
  type SimulationScenarioId,
  type ThreatAssessment,
} from '@integrity/engine';
import { api, subscribeSessionSocket, type SessionListItem } from './api/client.js';
import { Badge } from './components/Badge.js';
import { BaselineCalibrationCard } from './components/BaselineCalibrationCard.js';
import { Button } from './components/Button.js';
import { Card } from './components/Card.js';
import { EvidenceFeed } from './components/EvidenceFeed.js';
import { ForensicTimeline } from './components/ForensicTimeline.js';
import { LiveCollectorPanel } from './components/LiveCollectorPanel.js';
import { LiveProbingSidekick } from './components/LiveProbingSidekick.js';
import { ModalityLedger } from './components/ModalityLedger.js';
import { NewSessionModal } from './components/NewSessionModal.js';
import { SessionSidebar } from './components/SessionSidebar.js';
import { ThreatGauge } from './components/ThreatGauge.js';
import { TierComparisonStrip } from './components/TierComparisonStrip.js';
import { TierSwitcher } from './components/TierSwitcher.js';
import { VectorBreakdown } from './components/VectorBreakdown.js';
import { downloadJson, formatOffsetMs } from './utils/format.js';

export const App: React.FC = () => {
  const [tier, setTier] = useState<PlanTier>('pro');
  const [scenarios, setScenarios] = useState<ScenarioDescriptor[]>([]);
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [session, setSession] = useState<InterviewSession | null>(null);
  const [allTiers, setAllTiers] = useState<Record<PlanTier, ThreatAssessment> | null>(null);
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState<number | null>(null);
  const [showLivePanel, setShowLivePanel] = useState(false);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [loadingSim, setLoadingSim] = useState<SimulationScenarioId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshList = useCallback(async (activeTier: PlanTier) => {
    const res = await api.listSessions(activeTier);
    setSessions(res.sessions);
    return res.sessions;
  }, []);

  const loadDetail = useCallback(async (id: string, activeTier: PlanTier) => {
    const res = await api.getSession(id, activeTier);
    setSession(res.session);
    setAllTiers(res.allTiers);
    setShowLivePanel(res.session.source === 'live');
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [meta, listRes] = await Promise.all([api.getMeta(), api.listSessions(tier)]);
        if (!mounted) return;
        setScenarios(meta.scenarios);
        setSessions(listRes.sessions);
        const preferred =
          listRes.sessions.find((s) => s.scenarioId === 'parakeet-stealth-overlay') ??
          listRes.sessions[0];
        if (preferred) {
          setSelectedId(preferred.id);
        }
      } catch (err) {
        if (mounted) setError(err instanceof Error ? err.message : 'Failed to load server');
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void refreshList(tier);
  }, [tier, refreshList]);

  useEffect(() => {
    if (!selectedId) return;
    setSelectedQuestionIndex(null);
    void loadDetail(selectedId, tier);

    const unsubscribe = subscribeSessionSocket(selectedId, (update) => {
      setSession(update.session);
      setAllTiers(update.allTiers);
      void refreshList(tier);
    });
    return unsubscribe;
  }, [selectedId, tier, loadDetail, refreshList]);

  const handleLaunchSimulation = async (scenarioId: SimulationScenarioId) => {
    setLoadingSim(scenarioId);
    try {
      const created = await api.createSimulation(scenarioId);
      await refreshList(tier);
      setSelectedId(created.session.id);
      setSession(created.session);
      setAllTiers(created.allTiers);
    } finally {
      setLoadingSim(null);
    }
  };

  const handleCreateLiveSession = async (input: {
    title: string;
    candidateName: string;
    role: string;
    platform: InterviewSession['platform'];
  }) => {
    const created = await api.createSession(input);
    await refreshList(tier);
    setSelectedId(created.session.id);
    setSession(created.session);
    setAllTiers(created.allTiers);
    setShowLivePanel(true);
  };

  const handleRecordProbeOutcome = async (probe: FollowUpProbe, outcome: ProbeOutcome) => {
    if (!session) return;
    const res = await api.recordProbeOutcome(session.id, {
      probeId: probe.id,
      strategy: probe.strategy,
      prompt: probe.interviewerPrompt,
      outcome,
    });
    setSession(res.session);
    setAllTiers(res.allTiers);
    await refreshList(tier);
  };

  const activeAssessment = allTiers ? allTiers[tier] : null;
  const activeTierCap = TIER_CAPABILITIES[tier];

  return (
    <div className="app-shell">
      <SessionSidebar
        sessions={sessions}
        selectedSessionId={selectedId}
        scenarios={scenarios}
        onSelectSession={setSelectedId}
        onNewLiveSession={() => setNewModalOpen(true)}
        onLaunchSimulation={handleLaunchSimulation}
        loadingSim={loadingSim}
      />

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-title-group">
            <h1>{session ? session.title : 'VeriCall Interview Integrity'}</h1>
            {session && (
              <div className="topbar-meta">
                <span>{session.candidateName}</span>
                <span>·</span>
                <Badge tone="neutral">{session.platform}</Badge>
                <Badge tone="clear">Zero Candidate Install</Badge>
                <Badge tone={session.source === 'live' ? 'pro' : 'accent'}>
                  {session.source === 'live' ? 'Live Stream' : 'Simulated Replay'}
                </Badge>
                <span>Duration {formatOffsetMs(session.durationMs)}</span>
              </div>
            )}
          </div>

          <div className="topbar-controls">
            <TierSwitcher value={tier} onChange={setTier} />
            <Button
              variant={showLivePanel ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setShowLivePanel((v) => !v)}
            >
              {showLivePanel ? 'Hide Stream Collector' : 'Live Stream Simulator'}
            </Button>
            {session && activeAssessment && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  downloadJson(`evidence-bundle-${session.id}-${tier}.json`, {
                    exportedAt: new Date().toISOString(),
                    candidateInstallRequired: false,
                    planTier: tier,
                    session,
                    assessment: activeAssessment,
                  })
                }
              >
                Export Audit JSON
              </Button>
            )}
          </div>
        </header>

        <div className="content-scroll">
          {error && (
            <Card title="Connection Error">
              <div style={{ color: '#fca5a5', fontSize: 13 }}>{error}</div>
            </Card>
          )}

          {session && showLivePanel && (
            <LiveCollectorPanel
              session={session}
              onSessionMutated={() => {
                void loadDetail(session.id, tier);
                void refreshList(tier);
              }}
            />
          )}

          {session && activeAssessment && allTiers && (
            <>
              <TierComparisonStrip
                activeTier={tier}
                allTiers={allTiers}
                onSelectTier={setTier}
              />

              <div className="overview-grid">
                <ThreatGauge assessment={activeAssessment} />

                <Card
                  title="Forensic Summary & Recommended Action"
                  subtitle={`${activeTierCap.name} (${activeTierCap.priceHint}) — ${activeTierCap.tagline}`}
                  headerRight={
                    <Badge tone={tier === 'free' ? 'accent' : tier === 'pro' ? 'pro' : 'enterprise'}>
                      {activeTierCap.name}
                    </Badge>
                  }
                >
                  <div className="narrative-box">
                    <div>{activeAssessment.summaryNarrative}</div>
                    <div className="narrative-action">
                      <strong>Recommended Action:</strong> {activeAssessment.recommendedAction}
                    </div>
                  </div>

                  <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {activeTierCap.highlights.map((h) => (
                      <Badge key={h} tone="neutral">
                        {h}
                      </Badge>
                    ))}
                  </div>
                </Card>
              </div>

              <div className="two-col-grid">
                <BaselineCalibrationCard
                  baseline={activeAssessment.baseline}
                  activeTier={tier}
                />
                <LiveProbingSidekick
                  activeTier={tier}
                  probes={activeAssessment.suggestedProbes}
                  onRecordOutcome={handleRecordProbeOutcome}
                  onUpgradeToPro={() => setTier('pro')}
                />
              </div>

              <div className="two-col-grid">
                <VectorBreakdown
                  vectorScores={activeAssessment.vectorScores}
                  primaryVector={activeAssessment.primaryVector}
                />
                <ModalityLedger contributions={activeAssessment.modalityContributions} />
              </div>

              <ForensicTimeline
                durationMs={session.durationMs}
                questions={session.questions}
                clusters={activeAssessment.correlatedClusters}
                evidence={activeAssessment.evidence}
                selectedQuestionIndex={selectedQuestionIndex}
                onSelectQuestion={setSelectedQuestionIndex}
              />

              <EvidenceFeed
                evidence={activeAssessment.evidence}
                selectedQuestionIndex={selectedQuestionIndex}
              />
            </>
          )}
        </div>
      </main>

      <NewSessionModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onCreate={handleCreateLiveSession}
      />
    </div>
  );
};
