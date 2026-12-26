import React, { useState } from 'react';
import type { FollowUpProbe, PlanTier, ProbeOutcome } from '@integrity/engine';
import { Badge, type BadgeTone } from './Badge.js';
import { Button } from './Button.js';
import { Card } from './Card.js';

export interface LiveProbingSidekickProps {
  activeTier: PlanTier;
  probes: FollowUpProbe[];
  onRecordOutcome: (probe: FollowUpProbe, outcome: ProbeOutcome) => Promise<void>;
  onUpgradeToPro: () => void;
}

function urgencyTone(urgency: FollowUpProbe['urgency']): BadgeTone {
  switch (urgency) {
    case 'high_priority':
      return 'critical';
    case 'recommended':
      return 'elevated';
    case 'optional':
      return 'neutral';
  }
}

export const LiveProbingSidekick: React.FC<LiveProbingSidekickProps> = ({
  activeTier,
  probes,
  onRecordOutcome,
  onUpgradeToPro,
}) => {
  const [submittingKey, setSubmittingKey] = useState<string | null>(null);

  const handleClick = async (probe: FollowUpProbe, outcome: ProbeOutcome) => {
    const key = `${probe.id}:${outcome}`;
    setSubmittingKey(key);
    try {
      await onRecordOutcome(probe, outcome);
    } finally {
      setSubmittingKey(null);
    }
  };

  return (
    <Card
      title="Interviewer-Only Live Verification Probes"
      subtitle="Zero candidate install — ask 1 unscripted follow-up on Zoom/Meet to confirm or exonerate in real time"
      headerRight={<Badge tone="pro">Zero-Install Active Verification</Badge>}
    >
      {activeTier === 'free' ? (
        <div className="narrative-box" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Live adversarial follow-up probes and exonerating verification scoring unlock on <strong>Pro Live Sidekick</strong> and <strong>Enterprise</strong>.
          </span>
          <Button variant="primary" size="sm" onClick={onUpgradeToPro}>
            Preview in Pro Tier
          </Button>
        </div>
      ) : probes.length === 0 ? (
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
          No verification probes needed yet.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {probes.map((probe) => (
            <div key={probe.id} className="evidence-card">
              <div className="evidence-top">
                <div className="evidence-title-row">
                  <Badge tone={urgencyTone(probe.urgency)}>
                    {probe.urgency === 'high_priority'
                      ? 'High Priority'
                      : probe.urgency === 'recommended'
                        ? 'Recommended'
                        : 'Optional Check'}
                  </Badge>
                  <Badge tone="accent">{probe.strategyLabel}</Badge>
                  {probe.relatedQuestionIndex !== undefined && (
                    <Badge tone="neutral">Anchored to Q{probe.relatedQuestionIndex}</Badge>
                  )}
                </div>
              </div>

              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.45 }}>
                {probe.interviewerPrompt}
              </div>

              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                <strong>Why triggered:</strong> {probe.triggerReason}
                <br />
                <strong>What to watch for:</strong> {probe.whatToWatchFor}
              </div>

              <div className="control-row" style={{ marginTop: 4 }}>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={submittingKey === `${probe.id}:passed`}
                  onClick={() => void handleClick(probe, 'passed')}
                >
                  Passed Smoothly (Exonerate -)
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  loading={submittingKey === `${probe.id}:struggled`}
                  onClick={() => void handleClick(probe, 'struggled')}
                >
                  Hesitated / Gaze Search
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  loading={submittingKey === `${probe.id}:breakdown`}
                  onClick={() => void handleClick(probe, 'breakdown')}
                >
                  Freeze / Contradiction (+)
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};
