import type { GameSession, ResponseRecord } from '../game/types';
import { SYNC_CHANGE_EVENT, type SurveyAdapter, type SyncState } from './surveyAdapter';
import { LocalSurveyAdapter } from './localSurveyAdapter';

function mergeLatest<T extends { id: string }>(remote: T[], local: T[], timestamp: (record: T) => string): T[] {
  const records = new Map(remote.map(item => [item.id, item]));
  for (const item of local) {
    const other = records.get(item.id);
    if (!other || timestamp(item) >= timestamp(other)) records.set(item.id, item);
  }
  return [...records.values()];
}

function canMirror(session: GameSession): boolean {
  return session.isDemo || session.consent === true;
}

export class HttpSurveyAdapter implements SurveyAdapter {
  readonly kind = 'local+http' as const;
  private readonly local = new LocalSurveyAdapter();
  private readonly baseUrl: string;
  private readonly jobs = new Map<string, Promise<void>>();
  private readonly states = new Map<string, SyncState>();
  private clearing = false;
  private readonly unavailable = new Set<'sessions' | 'responses'>();

  hasReadFallback(source: 'sessions' | 'responses'): boolean {
    return this.unavailable.has(source);
  }

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private async request(path: string, method: 'GET' | 'POST' | 'DELETE', body?: unknown): Promise<Response> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(this.baseUrl + path, {
        method,
        signal: controller.signal,
        ...(method === 'POST' ? {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          keepalive: true,
        } : {}),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response;
    } finally {
      window.clearTimeout(timer);
    }
  }

  private syncKey(id: string): string {
    return `cell01.survey.v1.sync.${id}`;
  }

  getSyncState(id: string): SyncState | undefined {
    const state = this.states.get(id);
    if (state) return state;
    try {
      const saved = window.localStorage.getItem(this.syncKey(id));
      // A saved pending marker without an active job means the page closed before acknowledgment.
      if (saved === 'pending' || saved === 'failed') return 'failed';
      if (saved === 'synced') return 'synced';
    } catch {
      // The durable survey records are independent of the optional status marker.
    }
    return undefined;
  }

  private setState(sessionId: string, state: SyncState | undefined): void {
    if (this.states.get(sessionId) === state && state !== undefined) return;
    if (state) this.states.set(sessionId, state);
    else this.states.delete(sessionId);
    try {
      if (state) window.localStorage.setItem(this.syncKey(sessionId), state);
      else window.localStorage.removeItem(this.syncKey(sessionId));
    } catch {
      // Continue reporting the in-memory status if the browser cannot store metadata.
    }
    window.dispatchEvent(new CustomEvent(SYNC_CHANGE_EVENT, { detail: { sessionId, state } }));
  }

  private ensureWritable(): void {
    if (this.clearing) throw new Error('正在清理记录，请稍后重试。');
  }

  // Only one request chain per session. Re-read the latest local revision when its turn arrives.
  // A previous failure or an explicit retry replays all records with their original upsert IDs.
  private enqueue(id: string, changed: ResponseRecord[], includeSession: boolean, replay = false): Promise<void> {
    const previous = this.jobs.get(id) ?? Promise.resolve();
    const retry = replay || this.getSyncState(id) === 'failed';
    const send = async (all: boolean) => {
      const session = await this.local.getSession(id);
      if (!session || !canMirror(session)) throw new Error('没有可同步的任务。');
      if (includeSession || all) await this.request('/sessions', 'POST', session);
      if (all || changed.length) {
        const ids = new Set(changed.map(item => item.id));
        const responses = await this.local.listResponses();
        for (const item of responses) {
          if (item.sessionId === id && (all || ids.has(item.id))) {
            await this.request('/responses', 'POST', item);
          }
        }
      }
    };
    const job = previous.then(() => send(retry), () => send(true));
    this.jobs.set(id, job);
    this.setState(id, 'pending');
    const finish = (state: SyncState) => {
      if (this.jobs.get(id) !== job) return;
      this.jobs.delete(id);
      this.setState(id, state);
    };
    void job.then(() => finish('synced'), () => finish('failed'));
    return job;
  }

  async retrySync(sessionId: string): Promise<void> {
    this.ensureWritable();
    await this.enqueue(sessionId, [], true, true);
  }

  async saveStep(session: GameSession, records: ResponseRecord[]): Promise<void> {
    this.ensureWritable();
    await this.local.saveStep(session, records);
    if (canMirror(session)) void this.enqueue(session.id, records, true);
  }

  saveSession(session: GameSession): Promise<void> {
    return this.saveStep(session, []);
  }

  async saveResponse(response: ResponseRecord): Promise<void> {
    this.ensureWritable();
    await this.local.saveResponse(response);
    void this.enqueue(response.sessionId, [response], false);
  }

  getSession(sessionId: string): Promise<GameSession | null> {
    return this.local.getSession(sessionId);
  }

  private async remoteRows<T>(name: 'sessions' | 'responses'): Promise<T[]> {
    try {
      const response = await this.request('/' + name, 'GET');
      const rows = response.status === 204 ? [] : (await response.json())?.[name];
      if (!Array.isArray(rows)) throw new Error('调研数据返回格式不正确。');
      this.unavailable.delete(name);
      return rows;
    } catch {
      this.unavailable.add(name);
      return [];
    }
  }

  async listSessions(): Promise<GameSession[]> {
    const remote = await this.remoteRows<GameSession>('sessions');
    const local = await this.local.listSessions();
    return mergeLatest(remote, local, s => s.updatedAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async listResponses(): Promise<ResponseRecord[]> {
    const remote = await this.remoteRows<ResponseRecord>('responses');
    const local = await this.local.listResponses();
    return mergeLatest(remote, local, r => r.answeredAt).sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
  }

  clearAll(): Promise<void> {
    return this.clear(false);
  }

  clearDemo(): Promise<void> {
    return this.clear(true);
  }

  private async clear(demoOnly: boolean): Promise<void> {
    this.ensureWritable();
    this.clearing = true;
    try {
      const existing = await this.local.listSessions();
      // Drain in-flight writes first so an older POST cannot recreate a deleted record.
      await Promise.allSettled(this.jobs.values());
      const confirm = async () => {
        await this.request(demoOnly ? '/admin/sessions?demo=1' : '/admin/sessions', 'DELETE');
      };
      if (demoOnly) await this.local.clearDemo(confirm);
      else await this.local.clearAll(confirm);
      for (const session of existing) {
        if (!demoOnly || session.isDemo) this.setState(session.id, undefined);
      }
    } finally {
      this.clearing = false;
    }
  }
}
