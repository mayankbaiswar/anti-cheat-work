import React, { useEffect, useRef, useState } from 'react';
import type { InterviewSession, QuestionAnchor, SignalEvent } from '@integrity/engine';
import { api } from '../api/client.js';
import { formatOffsetMs } from '../utils/format.js';
import { Badge } from './Badge.js';
import { Button } from './Button.js';
import { Card } from './Card.js';

export interface LiveCollectorPanelProps {
  session: InterviewSession;
  onSessionMutated: () => void;
}

export const LiveCollectorPanel: React.FC<LiveCollectorPanelProps> = ({
  session,
  onSessionMutated,
}) => {
  const [capturing, setCapturing] = useState(false);
  const [screenWatching, setScreenWatching] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [gazeDelta, setGazeDelta] = useState(0);
  const [statusLog, setStatusLog] = useState<string>(
    'Zero candidate install. Start Meeting Stream Capture to test live warmup self-calibration, gaze reading saccades, and response latency.'
  );
  const [questionCategory, setQuestionCategory] = useState<QuestionAnchor['category']>('warmup');
  const [questionPrompt, setQuestionPrompt] = useState(
    'Tell me about the last production project you worked on.'
  );
  const [awaitingAnswer, setAwaitingAnswer] = useState<{
    questionId: string;
    category: QuestionAnchor['category'];
    prompt: string;
    askedStartMs: number;
    askedEndMs: number;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const screenTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const prevCentroidRef = useRef<{
    x: number;
    flips: number;
    lastDir: number;
    windowStart: number;
  }>({
    x: 0.5,
    flips: 0,
    lastDir: 0,
    windowStart: Date.now(),
  });
  const lastVisionEmitRef = useRef<number>(0);
  const awaitingAnswerRef = useRef(awaitingAnswer);
  awaitingAnswerRef.current = awaitingAnswer;

  const getOffsetMs = () => Math.max(0, Date.now() - new Date(session.startedAt).getTime());

  const emitSignal = async (
    partial: Omit<SignalEvent, 'id' | 'offsetMs' | 'timestamp'>,
    sensorUpdate?: Partial<InterviewSession['activeSensors']>
  ) => {
    const offsetMs = getOffsetMs();
    const signal: SignalEvent = {
      ...partial,
      id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      offsetMs,
      timestamp: new Date().toISOString(),
    };
    await api.ingestSignals(session.id, {
      signals: [signal],
      activeSensors: sensorUpdate,
      durationMs: offsetMs,
    });
    onSessionMutated();
  };

  const stopScreenWatch = () => {
    if (screenTimerRef.current !== null) {
      window.clearInterval(screenTimerRef.current);
      screenTimerRef.current = null;
    }
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setScreenWatching(false);
  };

  const stopCapture = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    stopScreenWatch();
    setCapturing(false);
    setAudioLevel(0);
    setGazeDelta(0);
    setStatusLog('Meeting stream capture stopped.');
  };

  useEffect(() => {
    return () => stopCapture();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id]);

  const startCapture = async () => {
    try {
      setStatusLog('Attaching to webcam & mic stream (simulating Zoom/Meet bot ingestion)...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 200, facingMode: 'user' },
        audio: true,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      await api.ingestSignals(session.id, {
        signals: [],
        activeSensors: { meetingVideo: true, meetingAudio: true },
        durationMs: getOffsetMs(),
      });
      onSessionMutated();

      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const timeData = new Uint8Array(analyser.fftSize);

      setCapturing(true);
      setStatusLog(
        'Meeting stream active. Step 1: Anchor 1 Warmup question to calibrate baseline. Step 2: Anchor Technical questions.'
      );

      const tick = () => {
        analyser.getByteTimeDomainData(timeData);
        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        setAudioLevel(Math.min(100, Math.round(rms * 380)));

        const pendingQ = awaitingAnswerRef.current;
        if (pendingQ && rms > 0.045) {
          const nowOffset = getOffsetMs();
          const latencyMs = nowOffset - pendingQ.askedEndMs;
          if (latencyMs >= 350) {
            setAwaitingAnswer(null);
            void api
              .upsertQuestion(session.id, {
                id: pendingQ.questionId,
                prompt: pendingQ.prompt,
                category: pendingQ.category,
                askedStartMs: pendingQ.askedStartMs,
                askedEndMs: pendingQ.askedEndMs,
                answerStartMs: nowOffset,
                answerEndMs: nowOffset + 25_000,
              })
              .then(() => onSessionMutated());

            if (pendingQ.category !== 'warmup' && latencyMs >= 1800 && latencyMs <= 7500) {
              void emitSignal({
                modality: 'audio',
                type: 'audio_response_stall',
                intensity: Math.min(1, (latencyMs - 1400) / 2800),
                sensorConfidence: 0.89,
                summary: `Candidate began technical answer ${(latencyMs / 1000).toFixed(2)}s after question ended (within live STT+LLM TTFT band).`,
                metadata: { latencyMs, questionId: pendingQ.questionId },
              });
              setStatusLog(
                `Detected ${(latencyMs / 1000).toFixed(2)}s technical response stall (check Self-Calibration card!).`
              );
            } else {
              setStatusLog(
                `${pendingQ.category === 'warmup' ? 'Warmup baseline calibrated' : 'Technical answer started'} at ${(latencyMs / 1000).toFixed(2)}s latency.`
              );
            }
          }
        }

        // Upper-face horizontal luminance centroid heuristic for reading saccades / off-axis gaze
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState >= 2) {
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, 64, 40);
            const img = ctx.getImageData(8, 6, 48, 22).data;
            let weightedX = 0;
            let totalWeight = 0;
            for (let y = 0; y < 22; y++) {
              for (let x = 0; x < 48; x++) {
                const idx = (y * 48 + x) * 4;
                const lum = 0.299 * img[idx] + 0.587 * img[idx + 1] + 0.114 * img[idx + 2];
                const weight = Math.abs(lum - 128);
                weightedX += (x / 48) * weight;
                totalWeight += weight;
              }
            }
            if (totalWeight > 0) {
              const cx = weightedX / totalWeight;
              const prev = prevCentroidRef.current;
              const dx = cx - prev.x;
              setGazeDelta(Math.round((cx - 0.5) * 100));

              const dir = Math.abs(dx) > 0.008 ? Math.sign(dx) : 0;
              if (dir !== 0 && prev.lastDir !== 0 && dir !== prev.lastDir) {
                prev.flips += 1;
              }
              if (dir !== 0) prev.lastDir = dir;
              prev.x = cx;

              const now = Date.now();
              if (now - prev.windowStart >= 4000) {
                if (prev.flips >= 5 && now - lastVisionEmitRef.current > 8000) {
                  lastVisionEmitRef.current = now;
                  void emitSignal({
                    modality: 'vision',
                    type: 'vision_reading_saccade',
                    intensity: Math.min(1, prev.flips / 9),
                    sensorConfidence: 0.78,
                    summary: `Repeated horizontal eye/head reading oscillations (${prev.flips} direction reversals in 4s window).`,
                    metadata: { reversalsIn4s: prev.flips, horizontalCentroid: Number(cx.toFixed(3)) },
                  });
                  setStatusLog(`Detected reading saccade oscillations (${prev.flips} sweeps/4s).`);
                } else if (Math.abs(cx - 0.5) > 0.14 && now - lastVisionEmitRef.current > 8000) {
                  lastVisionEmitRef.current = now;
                  void emitSignal({
                    modality: 'vision',
                    type: 'vision_off_axis_gaze',
                    intensity: Math.min(1, Math.abs(cx - 0.5) * 4),
                    sensorConfidence: 0.76,
                    summary: `Sustained off-axis face/gaze alignment (horizontal offset ${Math.round((cx - 0.5) * 100)}%).`,
                    metadata: { horizontalOffsetPct: Math.round((cx - 0.5) * 100) },
                  });
                  setStatusLog('Detected sustained off-axis gaze alignment.');
                }
                prev.flips = 0;
                prev.windowStart = now;
              }
            }
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      setStatusLog(`Stream capture error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleToggleScreenWatch = async () => {
    if (screenWatching) {
      stopScreenWatch();
      setStatusLog('Stopped shared-screen frame-diff monitor.');
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = displayStream;
      const track = displayStream.getVideoTracks()[0];
      const settings = track.getSettings() as MediaTrackSettings & { displaySurface?: string };
      const surface = settings.displaySurface ?? 'unknown';

      await api.ingestSignals(session.id, {
        signals:
          surface !== 'monitor'
            ? [
                {
                  id: `screen-surf-${Date.now()}`,
                  offsetMs: getOffsetMs(),
                  timestamp: new Date().toISOString(),
                  modality: 'screenshare',
                  type: 'screen_partial_window_share',
                  intensity: 0.74,
                  sensorConfidence: 0.94,
                  summary: `Shared-screen stream is cropped to a single "${surface}" rather than full display.`,
                  metadata: { displaySurface: surface },
                },
              ]
            : [],
        activeSensors: { screenShareStream: true },
        durationMs: getOffsetMs(),
      });
      onSessionMutated();

      // Lightweight frame-diff watcher detecting abrupt multi-line code paste jumps in shared video
      const hiddenVideo = document.createElement('video');
      hiddenVideo.srcObject = displayStream;
      hiddenVideo.muted = true;
      await hiddenVideo.play();

      const diffCanvas = document.createElement('canvas');
      diffCanvas.width = 96;
      diffCanvas.height = 54;
      const dCtx = diffCanvas.getContext('2d', { willReadFrequently: true });
      let prevFrame: Uint8ClampedArray | null = null;
      let lastInjectEmit = 0;

      screenTimerRef.current = window.setInterval(() => {
        if (!dCtx || hiddenVideo.readyState < 2) return;
        dCtx.drawImage(hiddenVideo, 0, 0, 96, 54);
        const curr = dCtx.getImageData(0, 0, 96, 54).data;
        if (prevFrame) {
          let changedPixels = 0;
          const totalPixels = 96 * 54;
          for (let i = 0; i < curr.length; i += 4) {
            const diff =
              Math.abs(curr[i] - prevFrame[i]) +
              Math.abs(curr[i + 1] - prevFrame[i + 1]) +
              Math.abs(curr[i + 2] - prevFrame[i + 2]);
            if (diff > 65) changedPixels += 1;
          }
          const changedRatio = changedPixels / totalPixels;
          // Moderate-to-large sudden text region jump without full-screen window switch
          if (changedRatio >= 0.08 && changedRatio <= 0.45 && Date.now() - lastInjectEmit > 10_000) {
            lastInjectEmit = Date.now();
            void emitSignal({
              modality: 'screenshare',
              type: 'screen_instant_code_injection',
              intensity: Math.min(1, changedRatio * 3.2),
              sensorConfidence: 0.82,
              summary: `Abrupt shared-screen region jump (${Math.round(changedRatio * 100)}% pixel delta in <500ms — consistent with pasting a code block).`,
              metadata: { changedPixelRatio: Number(changedRatio.toFixed(3)), surface },
            });
            setStatusLog(
              `Shared-screen frame-diff flagged sudden ${Math.round(changedRatio * 100)}% region jump!`
            );
          }
        }
        prevFrame = new Uint8ClampedArray(curr);
      }, 500);

      track.onended = () => {
        stopScreenWatch();
        setStatusLog('Shared-screen stream ended.');
      };

      setScreenWatching(true);
      setStatusLog(`Monitoring shared-screen video stream (surface: "${surface}") for sudden code injections.`);
    } catch (err) {
      setStatusLog(`Shared-screen monitor cancelled: ${err instanceof Error ? err.message : 'dismissed'}`);
    }
  };

  const handleMarkQuestionEnd = async () => {
    const endMs = getOffsetMs();
    const startMs = Math.max(0, endMs - 7_000);
    const qId = `q-live-${Date.now()}`;
    await api.upsertQuestion(session.id, {
      id: qId,
      prompt: questionPrompt,
      category: questionCategory,
      askedStartMs: startMs,
      askedEndMs: endMs,
    });
    setAwaitingAnswer({
      questionId: qId,
      category: questionCategory,
      prompt: questionPrompt,
      askedStartMs: startMs,
      askedEndMs: endMs,
    });
    setStatusLog(
      `${questionCategory === 'warmup' ? 'Warmup' : 'Technical'} question anchored at ${formatOffsetMs(endMs)} — waiting for candidate speech onset...`
    );
    onSessionMutated();
  };

  return (
    <Card
      title="Zero-Install Meeting Stream Collector (Interviewer / Bot Simulator)"
      subtitle="Simulates Zoom / Meet / Teams stream ingestion — nothing installed on candidate's machine"
      headerRight={
        <div className="control-row">
          <Badge tone={capturing ? 'clear' : 'neutral'}>
            {capturing ? 'Audio/Video Stream Live' : 'Stream Idle'}
          </Badge>
          {screenWatching && <Badge tone="enterprise">Screen-Diff Active</Badge>}
        </div>
      }
    >
      <div className="live-grid">
        <div>
          <div className="webcam-box">
            <video ref={videoRef} muted playsInline style={{ display: capturing ? 'block' : 'none' }} />
            <canvas ref={canvasRef} width={64} height={40} style={{ display: 'none' }} />
            {!capturing && <span>Candidate meeting video preview</span>}
          </div>
          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Candidate Audio RMS</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>{audioLevel}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${audioLevel}%`, background: 'var(--pro)' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
              <span>Horizontal Gaze Drift</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>
                {gazeDelta >= 0 ? `+${gazeDelta}%` : `${gazeDelta}%`}
              </span>
            </div>
          </div>
        </div>

        <div className="live-controls-col">
          <div className="control-row">
            {!capturing ? (
              <Button variant="primary" size="md" onClick={startCapture}>
                Start Meeting Audio + Video Stream
              </Button>
            ) : (
              <Button variant="danger" size="md" onClick={stopCapture}>
                Stop Stream
              </Button>
            )}
            <Button
              variant={screenWatching ? 'danger' : 'secondary'}
              size="md"
              onClick={handleToggleScreenWatch}
            >
              {screenWatching ? 'Stop Screen-Share Diff' : 'Attach Screen-Share Frame-Diff (Enterprise)'}
            </Button>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              className="input-field"
              value={questionCategory}
              onChange={(e) => {
                const cat = e.target.value as QuestionAnchor['category'];
                setQuestionCategory(cat);
                if (cat === 'warmup') {
                  setQuestionPrompt('Tell me about the last production project you worked on.');
                } else if (cat === 'coding') {
                  setQuestionPrompt('Implement an O(1) LRU cache and walk through concurrency safety.');
                } else if (cat === 'system_design') {
                  setQuestionPrompt('How would you design a distributed rate limiter at 200k RPS?');
                } else {
                  setQuestionPrompt('Tell me about a production incident where your first hypothesis failed.');
                }
              }}
            >
              <option value="warmup">Warmup (Calibrate Baseline)</option>
              <option value="system_design">System Design</option>
              <option value="coding">Coding</option>
              <option value="behavioral">Behavioral</option>
            </select>
            <input
              className="input-field"
              style={{ flex: 1, minWidth: 200 }}
              value={questionPrompt}
              onChange={(e) => setQuestionPrompt(e.target.value)}
              placeholder="Interviewer question prompt..."
            />
            <Button
              variant={awaitingAnswer ? 'danger' : 'secondary'}
              size="md"
              onClick={handleMarkQuestionEnd}
            >
              {awaitingAnswer ? 'Timing Candidate Onset...' : 'Anchor Question End'}
            </Button>
          </div>

          <div className="narrative-box" style={{ fontSize: 12 }}>
            <strong>Stream Status:</strong> {statusLog}
          </div>
        </div>
      </div>
    </Card>
  );
};
