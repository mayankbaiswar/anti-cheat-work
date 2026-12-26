import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createSimulatedSession,
  SIMULATION_SCENARIOS,
  type InterviewSession,
} from '@integrity/engine';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const DATA_FILE = path.join(DATA_DIR, 'sessions.json');
const SCHEMA_VERSION = 2;

interface PersistedEnvelope {
  schemaVersion: number;
  sessions: InterviewSession[];
}

export class SessionStore {
  private sessions = new Map<string, InterviewSession>();

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as PersistedEnvelope | InterviewSession[];
        if (!Array.isArray(parsed) && parsed.schemaVersion === SCHEMA_VERSION && Array.isArray(parsed.sessions)) {
          for (const s of parsed.sessions) {
            this.sessions.set(s.id, s);
          }
        }
      }
    } catch {
      // Incompatible or corrupt file — fall through to fresh zero-install seed
    }

    if (this.sessions.size === 0) {
      for (const scenario of SIMULATION_SCENARIOS) {
        const seeded = createSimulatedSession(scenario.id, `demo-${scenario.id}`);
        this.sessions.set(seeded.id, seeded);
      }
      this.persist();
    }
  }

  private persist(): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const envelope: PersistedEnvelope = {
      schemaVersion: SCHEMA_VERSION,
      sessions: Array.from(this.sessions.values()),
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(envelope, null, 2), 'utf-8');
  }

  list(): InterviewSession[] {
    return Array.from(this.sessions.values()).sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
  }

  get(id: string): InterviewSession | undefined {
    return this.sessions.get(id);
  }

  upsert(session: InterviewSession): InterviewSession {
    this.sessions.set(session.id, session);
    this.persist();
    return session;
  }

  delete(id: string): boolean {
    const existed = this.sessions.delete(id);
    if (existed) {
      this.persist();
    }
    return existed;
  }
}
