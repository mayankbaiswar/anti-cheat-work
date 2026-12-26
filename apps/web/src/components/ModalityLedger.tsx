import React from 'react';
import type { ModalityContribution } from '@integrity/engine';
import { modalityLabel } from '../utils/format.js';
import { Badge } from './Badge.js';
import { Card } from './Card.js';

export interface ModalityLedgerProps {
  contributions: ModalityContribution[];
}

export const ModalityLedger: React.FC<ModalityLedgerProps> = ({ contributions }) => {
  return (
    <Card
      title="Per-Modality Log-Odds Caps"
      subtitle="Capping individual streams prevents false positives; passed probes subtract negative log-odds"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        {contributions.map((m) => {
          const isNegative = m.cappedLogOdds < 0;
          const pct = Math.min(100, Math.round((Math.abs(m.cappedLogOdds) / m.cap) * 100));
          const capped = m.rawLogOdds > m.cap;
          const formattedDelta =
            m.cappedLogOdds >= 0
              ? `+${m.cappedLogOdds.toFixed(2)}`
              : m.cappedLogOdds.toFixed(2);

          return (
            <div key={m.modality} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ fontWeight: 550 }}>{modalityLabel(m.modality)}</span>
                  <Badge tone={m.active ? 'clear' : 'neutral'}>{m.active ? 'Active' : 'Off / Gated'}</Badge>
                  {capped && <Badge tone="elevated">Cap Hit</Badge>}
                  {isNegative && <Badge tone="clear">Exonerating</Badge>}
                </div>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: isNegative ? '#6ee7b7' : 'var(--text-secondary)' }}>
                  {formattedDelta} / {m.cap.toFixed(1)} ({m.signalCount})
                </span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${pct}%`,
                    background: isNegative
                      ? 'var(--clear)'
                      : m.modality === 'screenshare' || m.modality === 'identity'
                        ? 'var(--enterprise)'
                        : m.modality === 'correlation' || m.modality === 'probing'
                          ? 'var(--pro)'
                          : 'var(--accent)',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};
