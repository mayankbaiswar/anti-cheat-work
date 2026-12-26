import React from 'react';
import { TIER_CAPABILITIES, type PlanTier } from '@integrity/engine';

export interface TierSwitcherProps {
  value: PlanTier;
  onChange: (tier: PlanTier) => void;
}

const TIERS: PlanTier[] = ['free', 'pro', 'enterprise'];

export const TierSwitcher: React.FC<TierSwitcherProps> = ({ value, onChange }) => {
  return (
    <div className="tier-switcher" role="tablist" aria-label="SaaS Plan Tier">
      {TIERS.map((tier) => {
        const cap = TIER_CAPABILITIES[tier];
        const active = value === tier;
        return (
          <button
            key={tier}
            role="tab"
            aria-selected={active}
            title={`${cap.name} — ${cap.priceHint} (COGS ${cap.estimatedCogsPerInterview}/interview)`}
            className={`tier-tab ${active ? `active-${tier}` : ''}`}
            onClick={() => onChange(tier)}
          >
            <span>{tier === 'free' ? 'Free' : tier === 'pro' ? 'Pro' : 'Enterprise'}</span>
            <span style={{ opacity: 0.72, fontSize: 10 }}>{cap.estimatedCogsPerInterview}</span>
          </button>
        );
      })}
    </div>
  );
};
