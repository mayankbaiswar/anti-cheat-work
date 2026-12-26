import type { RiskLevel, SignalModality } from '@integrity/engine';

export function formatOffsetMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatLatencyMs(ms: number | null): string {
  if (ms === null) return '—';
  return `${(ms / 1000).toFixed(2)}s`;
}

export function riskLabel(level: RiskLevel): string {
  switch (level) {
    case 'clear':
      return 'Clear';
    case 'low':
      return 'Low Risk';
    case 'elevated':
      return 'Elevated';
    case 'high':
      return 'High Risk';
    case 'critical':
      return 'Critical';
  }
}

export function riskColorHex(level: RiskLevel): string {
  switch (level) {
    case 'clear':
      return '#10b981';
    case 'low':
      return '#34d399';
    case 'elevated':
      return '#f59e0b';
    case 'high':
      return '#f97316';
    case 'critical':
      return '#ef4444';
  }
}

export function modalityLabel(modality: SignalModality): string {
  switch (modality) {
    case 'vision':
      return 'Meeting Webcam';
    case 'audio':
      return 'Audio & Prosody';
    case 'correlation':
      return 'Self-Calibrated Corr.';
    case 'probing':
      return 'Live Probes';
    case 'screenshare':
      return 'Screen-Share OCR';
    case 'identity':
      return 'Cross-Round ID';
  }
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
