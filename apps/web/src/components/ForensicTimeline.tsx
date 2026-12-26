import React from 'react';
import type {
  CorrelatedCluster,
  EvidenceItem,
  QuestionAnchor,
  SignalModality,
} from '@integrity/engine';
import { formatOffsetMs, modalityLabel } from '../utils/format.js';
import { Badge } from './Badge.js';
import { Button } from './Button.js';
import { Card } from './Card.js';

export interface ForensicTimelineProps {
  durationMs: number;
  questions: QuestionAnchor[];
  clusters: CorrelatedCluster[];
  evidence: EvidenceItem[];
  selectedQuestionIndex: number | null;
  onSelectQuestion: (qIndex: number | null) => void;
}

const MODALITY_TRACKS: { key: SignalModality; color: string }[] = [
  { key: 'probing', color: '#f43f5e' },
  { key: 'screenshare', color: '#f59e0b' },
  { key: 'audio', color: '#a78bfa' },
  { key: 'vision', color: '#38bdf8' },
];

export const ForensicTimeline: React.FC<ForensicTimelineProps> = ({
  durationMs,
  questions,
  clusters,
  evidence,
  selectedQuestionIndex,
  onSelectQuestion,
}) => {
  const safeDuration = Math.max(
    durationMs,
    ...evidence.map((e) => e.offsetMs + 10_000),
    ...questions.map((q) => (q.answerEndMs ?? q.askedEndMs + 25_000) + 10_000),
    60_000
  );

  const pct = (ms: number) => `${Math.max(0, Math.min(100, (ms / safeDuration) * 100))}%`;

  return (
    <Card
      title="Synchronized Meeting-Stream Timeline"
      subtitle={`Duration ${formatOffsetMs(safeDuration)} — click any interviewer question to filter correlated evidence`}
      headerRight={
        selectedQuestionIndex !== null ? (
          <Button variant="ghost" size="sm" onClick={() => onSelectQuestion(null)}>
            Clear Q{selectedQuestionIndex} Filter
          </Button>
        ) : (
          <Badge tone="neutral">{questions.length} Question Anchors</Badge>
        )
      }
    >
      <div className="timeline-container">
        {/* Question Anchors Track */}
        <div className="timeline-track">
          <div className="timeline-label">Questions</div>
          <div className="timeline-lane">
            {questions.map((q) => {
              const start = q.askedStartMs;
              const end = q.answerEndMs ?? q.askedEndMs + 25_000;
              const isSelected = selectedQuestionIndex === q.index;
              return (
                <button
                  key={q.id}
                  type="button"
                  title={`Q${q.index} (${q.category}): ${q.prompt}`}
                  onClick={() => onSelectQuestion(isSelected ? null : q.index)}
                  className="timeline-span"
                  style={{
                    left: pct(start),
                    width: `max(24px, ${((end - start) / safeDuration) * 100}%)`,
                    background: isSelected
                      ? 'rgba(56, 189, 248, 0.35)'
                      : q.category === 'warmup'
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(56, 189, 248, 0.16)',
                    borderColor: isSelected
                      ? '#38bdf8'
                      : q.category === 'warmup'
                        ? 'rgba(16, 185, 129, 0.45)'
                        : 'rgba(56, 189, 248, 0.4)',
                    color: '#e2e8f0',
                  }}
                >
                  Q{q.index} · {q.category === 'warmup' ? 'warmup baseline' : q.category.replace('_', ' ')}
                </button>
              );
            })}
          </div>
        </div>

        {/* Correlated Alert Clusters Track */}
        <div className="timeline-track">
          <div className="timeline-label">Correlated Alerts</div>
          <div className="timeline-lane">
            {clusters.map((c) => {
              const widthPct = Math.max(3, ((c.windowEndMs - c.windowStartMs) / safeDuration) * 100);
              return (
                <button
                  key={c.id}
                  type="button"
                  title={c.summary}
                  onClick={() => {
                    if (c.questionIndex !== undefined) {
                      onSelectQuestion(selectedQuestionIndex === c.questionIndex ? null : c.questionIndex);
                    }
                  }}
                  className="timeline-span"
                  style={{
                    left: pct(c.windowStartMs),
                    width: `${widthPct}%`,
                    background: 'rgba(239, 68, 68, 0.28)',
                    borderColor: 'rgba(239, 68, 68, 0.75)',
                    color: '#fecaca',
                  }}
                >
                  LR {c.likelihoodRatio}x
                </button>
              );
            })}
          </div>
        </div>

        {/* Per-Modality Signal Tracks */}
        {MODALITY_TRACKS.map((track) => {
          const items = evidence.filter((e) => e.modality === track.key);
          return (
            <div key={track.key} className="timeline-track">
              <div className="timeline-label">{modalityLabel(track.key)}</div>
              <div className="timeline-lane">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="timeline-dot"
                    title={`${formatOffsetMs(item.offsetMs)} — ${item.title}${item.includedInTier ? ` (LR ${item.likelihoodRatio}x)` : ` [Requires ${item.requiredTier}]`}`}
                    style={{
                      left: pct(item.offsetMs),
                      background: !item.includedInTier
                        ? '#475569'
                        : item.exonerating
                          ? '#10b981'
                          : track.color,
                      opacity: item.includedInTier ? 1 : 0.45,
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};
