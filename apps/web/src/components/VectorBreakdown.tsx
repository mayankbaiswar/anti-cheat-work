import React from 'react';
import type { ThreatVector, VectorScore } from '@integrity/engine';
import { Badge } from './Badge.js';
import { Card } from './Card.js';

export interface VectorBreakdownProps {
  vectorScores: VectorScore[];
  primaryVector: ThreatVector | null;
}

export const VectorBreakdown: React.FC<VectorBreakdownProps> = ({
  vectorScores,
  primaryVector,
}) => {
  return (
    <Card
      title="Threat Vector Attribution"
      subtitle="Distinguishes local stealth overlays (ParakeetAI/Cluely) from second-device & browser aids"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {vectorScores.map((item) => {
          const isPrimary = primaryVector === item.vector;
          const barColor =
            item.probability >= 75
              ? 'var(--critical)'
              : item.probability >= 45
                ? 'var(--elevated)'
                : item.probability >= 20
                  ? 'var(--accent)'
                  : 'var(--text-muted)';

          return (
            <div key={item.vector} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: isPrimary ? 650 : 500 }}>
                  <span>{item.label}</span>
                  {isPrimary && <Badge tone="critical">Primary</Badge>}
                </div>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                  {item.probability}% ({item.contributingSignals} sig)
                </span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${item.probability}%`, background: barColor }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};
