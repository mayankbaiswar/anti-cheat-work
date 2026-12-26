import React, { useMemo, useState } from 'react';
import type { EvidenceItem, SignalModality } from '@integrity/engine';
import { modalityLabel } from '../utils/format.js';
import { Button } from './Button.js';
import { Card } from './Card.js';
import { EvidenceCard } from './EvidenceCard.js';

export interface EvidenceFeedProps {
  evidence: EvidenceItem[];
  selectedQuestionIndex: number | null;
}

const FILTER_OPTIONS: (SignalModality | 'all')[] = [
  'all',
  'correlation',
  'probing',
  'screenshare',
  'audio',
  'vision',
];

export const EvidenceFeed: React.FC<EvidenceFeedProps> = ({
  evidence,
  selectedQuestionIndex,
}) => {
  const [modalityFilter, setModalityFilter] = useState<SignalModality | 'all'>('all');
  const [showGated, setShowGated] = useState(true);

  const filtered = useMemo(() => {
    return evidence.filter((item) => {
      if (!showGated && !item.includedInTier) return false;
      if (modalityFilter !== 'all' && item.modality !== modalityFilter) return false;
      if (selectedQuestionIndex !== null && item.correlatedQuestionIndex !== selectedQuestionIndex) {
        return false;
      }
      return true;
    });
  }, [evidence, modalityFilter, showGated, selectedQuestionIndex]);

  return (
    <Card
      title="Auditable Evidence Bundle"
      subtitle={
        selectedQuestionIndex !== null
          ? `Showing evidence correlated with Question #${selectedQuestionIndex}`
          : `${filtered.length} of ${evidence.length} evidence items shown`
      }
      headerRight={
        <div className="control-row">
          {FILTER_OPTIONS.map((opt) => (
            <Button
              key={opt}
              size="sm"
              variant={modalityFilter === opt ? 'primary' : 'ghost'}
              onClick={() => setModalityFilter(opt)}
            >
              {opt === 'all' ? 'All' : modalityLabel(opt)}
            </Button>
          ))}
          <Button
            size="sm"
            variant={showGated ? 'secondary' : 'ghost'}
            onClick={() => setShowGated((v) => !v)}
          >
            {showGated ? 'Showing Locked' : 'Hiding Locked'}
          </Button>
        </div>
      }
    >
      {filtered.length === 0 ? (
        <div style={{ padding: '20px 8px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
          No evidence items match the current filter.
        </div>
      ) : (
        <div className="evidence-list">
          {filtered.map((item) => (
            <EvidenceCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </Card>
  );
};
