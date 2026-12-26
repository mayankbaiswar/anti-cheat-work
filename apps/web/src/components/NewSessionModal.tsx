import React, { useState } from 'react';
import type { InterviewSession } from '@integrity/engine';
import { Button } from './Button.js';

export interface NewSessionModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    candidateName: string;
    role: string;
    platform: InterviewSession['platform'];
  }) => Promise<void>;
}

export const NewSessionModal: React.FC<NewSessionModalProps> = ({ open, onClose, onCreate }) => {
  const [candidateName, setCandidateName] = useState('');
  const [role, setRole] = useState('Senior Software Engineer');
  const [platform, setPlatform] = useState<InterviewSession['platform']>('Zoom');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const name = candidateName.trim() || 'Live Test Candidate';
      await onCreate({
        title: `${role.trim() || 'Software Engineer'} — ${platform} Live Session`,
        candidateName: name,
        role: role.trim() || 'Software Engineer',
        platform,
      });
      setCandidateName('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="New Live Interview">
      <form className="modal-card" onSubmit={handleSubmit}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16 }}>Start Zero-Install Interview Session</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
            Analyzes the Zoom / Meet / Teams audio, webcam & screen-share stream — nothing for the candidate to install.
          </p>
        </div>

        <label className="form-field">
          <span>Candidate Name</span>
          <input
            className="input-field"
            placeholder="e.g., Maya Patel"
            value={candidateName}
            onChange={(e) => setCandidateName(e.target.value)}
            autoFocus
          />
        </label>

        <label className="form-field">
          <span>Target Role</span>
          <input
            className="input-field"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          />
        </label>

        <label className="form-field">
          <span>Meeting Stream Source</span>
          <select
            className="input-field"
            value={platform}
            onChange={(e) => setPlatform(e.target.value as InterviewSession['platform'])}
          >
            <option value="Zoom">Zoom</option>
            <option value="Google Meet">Google Meet</option>
            <option value="Microsoft Teams">Microsoft Teams</option>
            <option value="Uploaded Recording">Uploaded Recording</option>
          </select>
        </label>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            Create Live Session
          </Button>
        </div>
      </form>
    </div>
  );
};
