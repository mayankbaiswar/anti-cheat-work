import React, { useState } from 'react';
import type { EvidenceItem } from '@integrity/engine';
import { formatOffsetMs, modalityLabel } from '../utils/format.js';
import { Badge, type BadgeTone } from './Badge.js';
import { Button } from './Button.js';

export interface EvidenceCardProps {
  item: EvidenceItem;
}

function modalityTone(item: EvidenceItem): BadgeTone {
  if (item.exonerating) return 'clear';
  switch (item.modality) {
    case 'screenshare':
    case 'identity':
      return 'enterprise';
    case 'correlation':
      return 'critical';
    case 'probing':
      return 'high';
    case 'audio':
      return 'pro';
    case 'vision':
      return 'accent';
  }
}

export const EvidenceCard: React.FC<EvidenceCardProps> = ({ item }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className={`evidence-card ${item.includedInTier ? '' : 'gated'}`}>
      <div className="evidence-top">
        <div className="evidence-title-row">
          <span className="evidence-time">{formatOffsetMs(item.offsetMs)}</span>
          <Badge tone={modalityTone(item)}>{modalityLabel(item.modality)}</Badge>
          <strong style={{ fontSize: 13 }}>{item.title}</strong>
          {item.exonerating && <Badge tone="clear">Exonerating</Badge>}
          {item.correlatedQuestionIndex !== undefined && (
            <Badge tone="neutral">Q{item.correlatedQuestionIndex}</Badge>
          )}
          {!item.includedInTier && (
            <Badge tone={item.requiredTier === 'enterprise' ? 'enterprise' : 'pro'}>
              Locked ({item.requiredTier.toUpperCase()})
            </Badge>
          )}
        </div>

        <div className="evidence-stats">
          <span>LR {item.likelihoodRatio.toFixed(2)}x</span>
          {item.includedInTier && (
            <span style={{ color: item.logOddsDelta < 0 ? '#6ee7b7' : undefined }}>
              Δ {item.logOddsDelta >= 0 ? `+${item.logOddsDelta.toFixed(2)}` : item.logOddsDelta.toFixed(2)}
            </span>
          )}
          <Button variant="ghost" size="sm" onClick={() => setExpanded((v) => !v)}>
            {expanded ? 'Hide Artifact' : 'Raw JSON'}
          </Button>
        </div>
      </div>

      <div className="evidence-summary">{item.summary}</div>

      {expanded && (
        <pre className="evidence-json">
          {JSON.stringify(
            {
              id: item.id,
              type: item.type,
              timestamp: item.timestamp,
              offsetMs: item.offsetMs,
              likelihoodRatio: item.likelihoodRatio,
              logOddsDelta: item.logOddsDelta,
              exonerating: item.exonerating ?? false,
              relatedSignalIds: item.relatedSignalIds,
              metadata: item.metadata,
            },
            null,
            2
          )}
        </pre>
      )}
    </article>
  );
};
