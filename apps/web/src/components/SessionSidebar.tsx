import React from 'react';
import type { ScenarioDescriptor, SimulationScenarioId } from '@integrity/engine';
import type { SessionListItem } from '../api/client.js';
import { riskLabel } from '../utils/format.js';
import { Badge } from './Badge.js';
import { Button } from './Button.js';

export interface SessionSidebarProps {
  sessions: SessionListItem[];
  selectedSessionId: string | null;
  scenarios: ScenarioDescriptor[];
  onSelectSession: (id: string) => void;
  onNewLiveSession: () => void;
  onLaunchSimulation: (scenarioId: SimulationScenarioId) => void;
  loadingSim?: SimulationScenarioId | null;
}

export const SessionSidebar: React.FC<SessionSidebarProps> = ({
  sessions,
  selectedSessionId,
  scenarios,
  onSelectSession,
  onNewLiveSession,
  onLaunchSimulation,
  loadingSim,
}) => {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-row">
          <div className="brand-title">
            <span className="brand-dot" />
            <span>VeriCall Integrity</span>
          </div>
          <Badge tone="clear">Zero Install</Badge>
        </div>
        <div className="brand-sub">Zoom / Meet / Teams Live Add-on</div>
        <div style={{ marginTop: 12 }}>
          <Button variant="primary" size="md" style={{ width: '100%' }} onClick={onNewLiveSession}>
            + New Live Interview
          </Button>
        </div>
      </div>

      <div className="sidebar-scroll">
        <div>
          <div className="sidebar-section-label">Interview Sessions ({sessions.length})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {sessions.map((s) => {
              const active = s.id === selectedSessionId;
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`session-item ${active ? 'active' : ''}`}
                  onClick={() => onSelectSession(s.id)}
                >
                  <div className="session-item-top">
                    <span className="session-item-name">{s.candidateName}</span>
                    <Badge tone={s.riskLevel}>{s.probability}%</Badge>
                  </div>
                  <div className="session-item-meta">
                    <span>{s.platform} · {s.source === 'live' ? 'Live' : 'Sim'}</span>
                    <span>{riskLabel(s.riskLevel)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="sidebar-section-label">Spawn Attack Simulation</div>
          <div className="sim-grid">
            {scenarios.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className="sim-btn"
                disabled={loadingSim === sc.id}
                title={sc.description}
                onClick={() => onLaunchSimulation(sc.id)}
              >
                <span>{loadingSim === sc.id ? 'Creating...' : sc.shortLabel}</span>
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>+ Run</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
