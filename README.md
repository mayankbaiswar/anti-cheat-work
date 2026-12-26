# VeriCall Integrity (`anti-cheat-work`)

A **zero-candidate-install** live-interview integrity add-on prototype for **Zoom, Google Meet, and Microsoft Teams**, designed to detect real-time AI interview copilots (e.g., ParakeetAI, Final Round AI, LockedIn AI, Cluely, second-device phone setups, and shared-screen code pasting) with calibrated **threat probabilities**, **measurement confidence**, and **auditable evidence bundles**.

Nothing is installed on the candidate's machine — all signals are derived purely from the meeting's audio, webcam video, and shared-screen stream plus interviewer-only live verification probes.

---

## Architecture

```text
anti-cheat-work/
├── packages/
│   └── engine/          # Shared TypeScript threat-modeling & scoring core
│       └── src/
│           ├── types.ts        # SignalEvent, QuestionAnchor, EvidenceItem, ThreatAssessment
│           ├── tiers.ts        # Free / Pro / Enterprise capability matrix & signal catalog
│           ├── baseline.ts     # Warmup-vs-Technical candidate self-calibration
│           ├── correlator.ts   # Temporal multi-modal correlation & baseline divergence
│           ├── probing.ts      # Live interviewer-only adversarial follow-up probe generator
│           ├── scorer.ts       # Calibrated Bayesian log-odds engine w/ per-modality caps
│           ├── simulator.ts    # 4 realistic interview scenarios (control + 3 attack vectors)
│           └── engine.test.ts  # Calibration & false-positive unit tests
├── apps/
│   ├── server/          # Fastify REST + WebSocket API & JSON session store (:4000)
│   └── web/             # React + Vite forensic dashboard & live stream simulator (:5173)
└── package.json         # npm workspaces monorepo
```

---

## How Threat Modeling Works

1. **Conservative Prior & Bayesian Log-Odds Fusion**
   - Starts at a conservative `4%` base rate (`PRIOR_PROBABILITY = 0.04`) so honest candidates remain `Clear` unless corroborated evidence accumulates.
   - Repeated occurrences of the same signal type decay exponentially (`0.58^n`) so noisy bursts cannot dominate the posterior.
   - **Per-Modality Log-Odds Caps** (`vision: 1.9`, `audio: 2.25`, `correlation: 3.6`, `probing: 3.4`, `screenshare: 3.2`, `identity: 3.5`) prevent any single sensor from triggering a high/critical alert alone.

2. **Warmup Self-Calibration (`packages/engine/src/baseline.ts`)**
   - Measures each candidate's own casual warmup median latency and gaze stability before scoring technical questions.
   - **Protects naturally deliberate speakers**: if a candidate pauses ~1.7s during warmup and ~1.95s on technical questions (`1.15x` ratio), raw latency stalls are discounted so honest candidates aren't falsely flagged.
   - **Flags sharp divergence**: if latency jumps `>= 2.2x` (`>= +1.4s`) alongside rising reading/off-axis gaze alerts during technical Q&A, `corr_baseline_divergence` fires.

3. **Interviewer-Only Live Verification Probes (`packages/engine/src/probing.ts`)**
   - Surfaces tailored 1-sentence follow-up probes (`Visual Deictic Probe`, `Mid-Sentence Constraint Flip`, `Meta-Reasoning Check`) to the interviewer when anomalies appear.
   - **Bidirectional scoring**:
     - Passing a probe smoothly emits `probe_followup_passed` (`LR < 1.0`, negative log-odds) to actively **exonerate** borderline honest candidates.
     - Freezing or contradicting emits `probe_followup_breakdown` (`LR = 14x`), driving posterior confidence into the high 90s without installing anything on the candidate's device.

4. **Threat Vector Attribution**
   - Separately scores four vectors:
     - `local_stealth_overlay` — Stealth Screen Overlay (ParakeetAI / Cluely)
     - `second_device_assistance` — Second-Device Copilot (Phone / Tablet)
     - `browser_or_extension_aid` — Adjacent Window / Paste / Browser Aid
     - `speech_or_code_copilot` — Live Speech / Code Transcription Copilot

---

## Zero-Install SaaS Pricing Tiers

| Tier | Est. COGS / Call | Candidate Install | Capabilities |
| :--- | :--- | :--- | :--- |
| **Free Starter** | `<$0.01` | None | Post-call webcam reading-saccade / off-axis gaze telemetry + basic latency review |
| **Pro Live Sidekick** | `~$0.05` | None | Warmup self-calibration, dual-channel prosody & LLM-structure correlation, real-time interviewer verification probes |
| **Enterprise Pipeline** | `~$0.08` | None | Pro + shared-screen IDE frame-diff / instant code-injection & linear transcription forensics + cross-round identity checks |

Use the **Tier Switcher** in the dashboard top bar (or the **SaaS Tier Comparison** strip) to evaluate the exact same interview under Free, Pro, and Enterprise signal budgets side-by-side.

---

## Getting Started

### Prerequisites
- Node.js `>= 20` (tested on Node `v26.13.1` / npm `11.20.0`)

### Install & Run

```bash
npm install
npm run dev
```

This starts:
- **Dashboard (`@integrity/web`)**: `http://localhost:5173`
- **API & WebSocket Server (`@integrity/server`)**: `http://localhost:4000`

### Build & Test

```bash
npm run build   # compiles @integrity/engine, @integrity/server, and @integrity/web
npm test        # runs @integrity/engine calibration & attribution unit tests
```

---

## Exploring the Prototype

### 1. Pre-Seeded Attack & Control Scenarios
On first launch, the backend seeds 4 realistic sessions:
- **Priya Nair (`honest-baseline`)**: Deliberate speaker (`1.70s` warmup → `1.95s` technical, `1.15x`) who passes a live probe → **2% Clear**.
- **Alex Mercer (`parakeet-stealth-overlay`)**: `3.29x` warmup latency jump (`1.05s` → `3.45s`), upper-center reading saccades, zero-backtrack LRU code transcription, and deictic probe breakdown → **44% Free → 99% Pro / Enterprise (`local_stealth_overlay`)**.
- **Jordan Lee (`second-device-phone`)**: `3.95x` latency jump + sustained downward-right off-axis gaze + constraint-flip hesitation → **99% Pro / Enterprise (`second_device_assistance`)**.
- **Samira Chen (`shared-screen-paste-copilot`)**: Single-window screen share + 27-line instant code injection caught via shared-IDE frame diff → **84% Pro → 98% Enterprise (`browser_or_extension_aid`)**.

### 2. Live Meeting-Stream Simulator
Click **+ New Live Interview** (or **Live Stream Simulator** on any session):
1. Click **Start Meeting Audio + Video Stream** to attach your webcam and microphone.
2. Select **Warmup (Calibrate Baseline)**, click **Anchor Question End**, and speak after ~1s to calibrate your personal baseline.
3. Switch to **System Design** or **Coding**, click **Anchor Question End**, pause ~3s while scanning eyes left-to-right, and watch the self-calibration divergence, correlated clusters, and live probes update in real time.
4. Optionally click **Attach Screen-Share Frame-Diff (Enterprise)** to detect sudden multi-line paste jumps on a shared window.
5. Click **Passed Smoothly (Exonerate -)** or **Freeze / Contradiction (+)** in the **Interviewer-Only Live Verification Probes** panel to see bidirectional Bayesian updating live.

---

## API Overview

- `GET /api/health` — Server health check
- `GET /api/meta` — SaaS tier definitions & simulation scenario descriptors
- `GET /api/sessions?tier=free|pro|enterprise` — List sessions with tier-evaluated summaries
- `POST /api/sessions` — Create a new live interview session
- `GET /api/sessions/:id?tier=free|pro|enterprise` — Full session + `assessment` + `allTiers` comparison
- `POST /api/sessions/:id/signals` — Ingest live `SignalEvent` batch & sensor state
- `POST /api/sessions/:id/questions` — Record or update a `QuestionAnchor`
- `POST /api/sessions/:id/probe-outcome` — Record an interviewer probe result (`passed` | `struggled` | `breakdown`)
- `POST /api/simulations` — Spawn a fresh simulated session
- `WS /ws/sessions/:id` — Real-time assessment updates pushed to the interviewer dashboard
