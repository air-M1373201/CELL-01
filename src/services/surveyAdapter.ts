import type { GameSession, ResponseRecord } from '../game/types';

export type SurveyAdapterKind = 'local' | 'local+http';

export interface SurveyAdapter {
  readonly kind: SurveyAdapterKind;
  saveSession(session: GameSession): Promise<void>;
  getSession(sessionId: string): Promise<GameSession | null>;
  listSessions(): Promise<GameSession[]>;
  saveResponse(response: ResponseRecord): Promise<void>;
  listResponses(): Promise<ResponseRecord[]>;
  clearAll(): Promise<void>;
  clearDemo(): Promise<void>;
}
