import type { GameSession, ResponseRecord } from '../game/types';
import type { SurveyAdapter } from './surveyAdapter';
import { DATA_CHANGE_EVENT, STORAGE_KEYS } from './storageKeys';

const { sessions, responses } = STORAGE_KEYS;

function readArray<T>(key: string): T[] {
  const raw = window.localStorage.getItem(key);
  if (raw === null) return [];
  // A failed read is not an empty collection. Never overwrite an unreadable record on the next save.
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('本机记录格式异常，已保留原数据。');
  return parsed as T[];
}

function upsert<T extends { id: string }>(key: string, items: T[]): T[] {
  const records = new Map(readArray<T>(key).map(item => [item.id, item]));
  for (const item of items) records.set(item.id, item);
  return [...records.values()];
}

// Serialize everything first. If another key fails, restore the exact bytes before notifying the UI.
function writeBatch(updates: Record<string, unknown[]>): () => void {
  const storage = window.localStorage;
  const changes = Object.entries(updates).map(([key, values]) => ({
    key, original: storage.getItem(key), next: JSON.stringify(values),
  }));
  let written = 0;
  const rollback = () => {
    while (written > 0) {
      const { key, original } = changes[--written];
      if (original === null) storage.removeItem(key);
      else storage.setItem(key, original);
    }
  };
  try {
    for (const { key, next } of changes) {
      storage.setItem(key, next);
      written++;
    }
  } catch (error) {
    rollback();
    throw error;
  }
  return rollback;
}

function emitChange(): void {
  window.dispatchEvent(new CustomEvent(DATA_CHANGE_EVENT));
}

export class LocalSurveyAdapter implements SurveyAdapter {
  readonly kind = 'local' as const;

  async saveStep(session: GameSession, records: ResponseRecord[]): Promise<void> {
    if (records.some(record => record.sessionId !== session.id)) {
      throw new Error('作答与当前任务不匹配。');
    }
    writeBatch({
      [sessions]: upsert(sessions, [session]),
      ...(records.length ? { [responses]: upsert(responses, records) } : {}),
    });
    emitChange();
  }

  saveSession(session: GameSession): Promise<void> {
    return this.saveStep(session, []);
  }

  async getSession(sessionId: string): Promise<GameSession | null> {
    return readArray<GameSession>(sessions).find(item => item.id === sessionId) ?? null;
  }

  async listSessions(): Promise<GameSession[]> {
    return readArray<GameSession>(sessions).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async saveResponse(response: ResponseRecord): Promise<void> {
    writeBatch({ [responses]: upsert(responses, [response]) });
    emitChange();
  }

  async listResponses(): Promise<ResponseRecord[]> {
    return readArray<ResponseRecord>(responses).sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
  }

  clearAll(confirm?: () => Promise<void>): Promise<void> {
    return this.clear(false, confirm);
  }

  clearDemo(confirm?: () => Promise<void>): Promise<void> {
    return this.clear(true, confirm);
  }

  private async clear(demoOnly: boolean, confirm?: () => Promise<void>): Promise<void> {
    const rollback = writeBatch({
      [sessions]: demoOnly ? readArray<GameSession>(sessions).filter(item => !item.isDemo) : [],
      [responses]: demoOnly ? readArray<ResponseRecord>(responses).filter(item => !item.isDemo) : [],
    });
    try {
      if (confirm) await confirm();
    } catch (error) {
      rollback();
      throw error;
    }
    emitChange();
  }
}
