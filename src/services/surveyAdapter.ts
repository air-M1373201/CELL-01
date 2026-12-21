import type { GameSession, ResponseRecord } from '../game/types';

export type SurveyAdapterKind = 'local' | 'local+http';
export type SyncState = 'pending' | 'failed' | 'synced';
export const SYNC_CHANGE_EVENT = 'cell01:sync';

export interface SurveyAdapter {
  readonly kind: SurveyAdapterKind;
  saveStep(session: GameSession, responses: ResponseRecord[]): Promise<void>;
  saveSession(session: GameSession): Promise<void>;
  getSession(sessionId: string): Promise<GameSession | null>;
  listSessions(): Promise<GameSession[]>;
  saveResponse(response: ResponseRecord): Promise<void>;
  listResponses(): Promise<ResponseRecord[]>;
  clearAll(): Promise<void>;
  clearDemo(): Promise<void>;
  hasReadFallback?(source: 'sessions' | 'responses'): boolean;
  retrySync?(sessionId: string): Promise<void>;
  getSyncState?(sessionId: string): SyncState | undefined;
}
