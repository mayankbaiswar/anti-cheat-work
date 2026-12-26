import React from 'react';
import type { ThreatAssessment } from '@integrity/engine';
import { riskColorHex, riskLabel } from '../utils/format.js';
import { Badge } from './Badge.js';
import { Card } from './Card.js';

export interface ThreatGaugeProps {
  assessment: ThreatAssessment;
}

export const ThreatGauge: React.FC<ThreatGaugeProps> = ({ assessment }) => {
  const radius = 68;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - assessment.probability / 100);
  const strokeColor = riskColorHex(assessment.riskLevel);

  return (
    <Card
      title="Threat Probability"
      subtitle="Calibrated Bayesian posterior (4% honest prior)"
      headerRight={<Badge tone={assessment.riskLevel}>{riskLabel(assessment.riskLevel)}</Badge>}
    >
      <div className="gauge-wrap">
        <svg width="168" height="168" viewBox="0 0 168 168" aria-label="Threat probability gauge">
          <circle
            cx="84"
            cy="84"
            r={radius}
            fill="none"
            stroke="#1e293b"
            strokeWidth="11"
          />
          <circle
            cx="84"
            cy="84"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="11"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 84 84)"
            style={{ transition: 'stroke-dashoffset 0.4s ease, stroke 0.3s ease' }}
          />
          <text
            x="84"
            y="80"
            textAnchor="middle"
            fill="#f8fafc"
            fontSize="32"
            fontWeight="750"
          >
            {assessment.probability}%
          </text>
          <text
            x="84"
            y="101"
            textAnchor="middle"
            fill="#94a3b8"
            fontSize="10"
            fontWeight="500"
          >
            threat posterior
          </text>
        </svg>

        <div className="gauge-metric-row">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <span style={{ color: 'var(--text-secondary)' }}>Measurement Confidence</span>
            <span style={{ fontWeight: 650 }}>
              {assessment.confidence}% ({assessment.confidenceBand.toUpperCase()})
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${assessment.confidence}%`,
                background:
                  assessment.confidenceBand === 'high'
                    ? 'var(--accent)'
                    : assessment.confidenceBand === 'medium'
                      ? 'var(--pro)'
                      : 'var(--text-muted)',
              }}
            />
          </div>
        </div>

        <div style={{ width: '100%', fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
          <span>Correlated Clusters: <strong>{assessment.correlatedClusters.length}</strong></span>
          <span>Gated Signals: <strong>{assessment.gatedSignalCount}</strong></span>
        </div>
      </div>
    </Card>
  );
};
