import React from 'react';
import type { CandidateBaseline, PlanTier } from '@integrity/engine';
import { formatLatencyMs } from '../utils/format.js';
import { Badge } from './Badge.js';
import { Card } from './Card.js';

export interface BaselineCalibrationCardProps {
  baseline: CandidateBaseline;
  activeTier: PlanTier;
}

export const BaselineCalibrationCard: React.FC<BaselineCalibrationCardProps> = ({
  baseline,
  activeTier,
}) => {
  const divergent =
    baseline.calibrated &&
    baseline.latencyMultiplier !== null &&
    baseline.latencyMultiplier >= 2.2;

  const maxBarMs = Math.max(
    4000,
    baseline.warmupMedianLatencyMs ?? 0,
    baseline.technicalMedianLatencyMs ?? 0
  );

  const warmupPct =
    baseline.warmupMedianLatencyMs !== null
      ? Math.min(100, Math.round((baseline.warmupMedianLatencyMs / maxBarMs) * 100))
      : 0;
  const techPct =
    baseline.technicalMedianLatencyMs !== null
      ? Math.min(100, Math.round((baseline.technicalMedianLatencyMs / maxBarMs) * 100))
      : 0;

  return (
    <Card
      title="Warmup vs. Technical Self-Calibration"
      subtitle="Benchmarks each candidate against their own casual intro to prevent false positives on deliberate speakers"
      headerRight={
        !baseline.calibrated ? (
          <Badge tone="neutral">Uncalibrated</Badge>
        ) : activeTier === 'free' ? (
          <Badge tone="pro">Pro+ Correlation</Badge>
        ) : divergent ? (
          <Badge tone="critical">{baseline.latencyMultiplier}x Divergence</Badge>
        ) : (
          <Badge tone="clear">{baseline.latencyMultiplier}x Consistent</Badge>
        )
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <span style={{ color: 'var(--text-secondary)' }}>
              Warmup Intro Median ({baseline.warmupQuestionCount} Q · {baseline.warmupVisionAlerts} gaze alerts)
            </span>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
              {formatLatencyMs(baseline.warmupMedianLatencyMs)}
            </span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${warmupPct}%`, background: 'var(--clear)' }} />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <span style={{ color: 'var(--text-secondary)' }}>
              Technical Q&A Median ({baseline.technicalQuestionCount} Q · {baseline.technicalVisionAlerts} gaze alerts)
            </span>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
              {formatLatencyMs(baseline.technicalMedianLatencyMs)}
              {baseline.latencyDeltaMs !== null
                ? ` (${baseline.latencyDeltaMs >= 0 ? '+' : ''}${(baseline.latencyDeltaMs / 1000).toFixed(2)}s)`
                : ''}
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${techPct}%`,
                background: divergent ? 'var(--critical)' : 'var(--accent)',
              }}
            />
          </div>
        </div>

        <div className="narrative-box" style={{ fontSize: 12 }}>
          {baseline.baselineSummary}
        </div>
      </div>
    </Card>
  );
};
