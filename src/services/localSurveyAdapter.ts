import type { GameSession, ResponseRecord } from '../game/types';
import type { SurveyAdapter } from './surveyAdapter';
import { DATA_CHANGE_EVENT, STORAGE_KEYS } from './storageKeys';

function readArray<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch (error) {
    console.warn(`[CELL-01] 读取本地数据失败：${key}`, error);
    return [];
  }
}

function writeArray<T>(key: string, value: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`[CELL-01] 写入本地数据失败：${key}`, error);
  }
}

function emitChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DATA_CHANGE_EVENT));
  }
}

export class LocalSurveyAdapter implements SurveyAdapter {
  readonly kind = 'local' as const;

  async saveSession(session: GameSession): Promise<void> {
    const sessions = readArray<GameSession>(STORAGE_KEYS.sessions);
    const index = sessions.findIndex((s) => s.id === session.id);
    if (index >= 0) sessions[index] = session;
    else sessions.push(session);
    writeArray(STORAGE_KEYS.sessions, sessions);
    emitChange();
  }

  async getSession(sessionId: string): Promise<GameSession | null> {
    const sessions = readArray<GameSession>(STORAGE_KEYS.sessions);
    return sessions.find((s) => s.id === sessionId) ?? null;
  }

  async listSessions(): Promise<GameSession[]> {
    return readArray<GameSession>(STORAGE_KEYS.sessions).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async saveResponse(response: ResponseRecord): Promise<void> {
    const responses = readArray<ResponseRecord>(STORAGE_KEYS.responses);
    const index = responses.findIndex((r) => r.id === response.id);
    if (index >= 0) responses[index] = response;
    else responses.push(response);
    writeArray(STORAGE_KEYS.responses, responses);
    emitChange();
  }

  async listResponses(): Promise<ResponseRecord[]> {
    return readArray<ResponseRecord>(STORAGE_KEYS.responses).sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
  }

  async clearAll(): Promise<void> {
    writeArray(STORAGE_KEYS.sessions, []);
    writeArray(STORAGE_KEYS.responses, []);
    emitChange();
  }

  async clearDemo(): Promise<void> {
    const sessions = readArray<GameSession>(STORAGE_KEYS.sessions).filter((s) => !s.isDemo);
    const responses = readArray<ResponseRecord>(STORAGE_KEYS.responses).filter((r) => !r.isDemo);
    writeArray(STORAGE_KEYS.sessions, sessions);
    writeArray(STORAGE_KEYS.responses, responses);
    emitChange();
  }
}
