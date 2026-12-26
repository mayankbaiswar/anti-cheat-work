import React from 'react';
import { TIER_CAPABILITIES, type PlanTier, type ThreatAssessment } from '@integrity/engine';
import { riskColorHex, riskLabel } from '../utils/format.js';
import { Badge } from './Badge.js';
import { Card } from './Card.js';

export interface TierComparisonStripProps {
  activeTier: PlanTier;
  allTiers: Record<PlanTier, ThreatAssessment>;
  onSelectTier: (tier: PlanTier) => void;
}

const TIERS: PlanTier[] = ['free', 'pro', 'enterprise'];

export const TierComparisonStrip: React.FC<TierComparisonStripProps> = ({
  activeTier,
  allTiers,
  onSelectTier,
}) => {
  return (
    <Card
      title="SaaS Tier Accuracy & Confidence Comparison"
      subtitle="Same interview evaluated under Free, Pro, and Enterprise collector budgets — click any tier to inspect"
    >
      <div className="tier-compare-grid">
        {TIERS.map((tier) => {
          const cap = TIER_CAPABILITIES[tier];
          const res = allTiers[tier];
          const selected = activeTier === tier;
          return (
            <button
              key={tier}
              className={`tier-compare-card ${selected ? 'selected' : ''}`}
              onClick={() => onSelectTier(tier)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Badge tone={tier === 'free' ? 'accent' : tier === 'pro' ? 'pro' : 'enterprise'}>
                  {cap.name}
                </Badge>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>COGS {cap.estimatedCogsPerInterview}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 24, fontWeight: 750, color: riskColorHex(res.riskLevel) }}>
                  {res.probability}%
                </span>
                <Badge tone={res.riskLevel}>{riskLabel(res.riskLevel)}</Badge>
              </div>

              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Confidence: <strong>{res.confidence}%</strong></span>
                <span>Clusters: <strong>{res.correlatedClusters.length}</strong></span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                {res.gatedSignalCount > 0
                  ? `${res.gatedSignalCount} higher-tier signal(s) excluded`
                  : 'All captured signals active'}
              </div>
            </button>
          );
        })}
      </div>
    </Card>
  );
};
