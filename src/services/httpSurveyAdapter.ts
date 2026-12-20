import type { GameSession, ResponseRecord } from '../game/types';
import type { SurveyAdapter, SurveyAdapterKind } from './surveyAdapter';
import { LocalSurveyAdapter } from './localSurveyAdapter';
import { DATA_CHANGE_EVENT } from './storageKeys';

/**
 * 本地优先 + 远端镜像适配器：
 * - 所有数据先写入 LocalStorage，断网也能完整演示；
 * - 若设置 VITE_SURVEY_API_URL，则写操作会异步推送到远端后端；
 * - 管理页读取时优先请求远端合并后的数据，失败时回退本地数据。
 * REST 约定见 README.md「后端数据接口」。
 */
export class HttpSurveyAdapter implements SurveyAdapter {
  readonly kind: SurveyAdapterKind = 'local+http';
  private readonly local = new LocalSurveyAdapter();
  private readonly baseUrl: string;
  private warned = false;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T | null> {
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...(init?.headers ?? {}),
        },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as T;
    } catch (error) {
      if (!this.warned) {
        this.warned = true;
        console.warn('[CELL-01] 远端数据接口暂不可用，已安全回退到本地存储。', error);
      }
      return null;
    }
  }

  private push(path: string, body: unknown): void {
    void this.request(path, { method: 'POST', body: JSON.stringify(body), keepalive: true });
  }

  async saveSession(session: GameSession): Promise<void> {
    await this.local.saveSession(session);
    this.push('/sessions', session);
  }

  async getSession(sessionId: string): Promise<GameSession | null> {
    return this.local.getSession(sessionId);
  }

  async listSessions(): Promise<GameSession[]> {
    const remote = await this.request<{ sessions: GameSession[] }>('/sessions', { method: 'GET' });
    if (remote && Array.isArray(remote.sessions)) {
      return remote.sessions.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }
    return this.local.listSessions();
  }

  async saveResponse(response: ResponseRecord): Promise<void> {
    await this.local.saveResponse(response);
    this.push('/responses', response);
  }

  async listResponses(): Promise<ResponseRecord[]> {
    const remote = await this.request<{ responses: ResponseRecord[] }>('/responses', { method: 'GET' });
    if (remote && Array.isArray(remote.responses)) {
      return remote.responses.sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
    }
    return this.local.listResponses();
  }

  async clearAll(): Promise<void> {
    await this.local.clearAll();
    await this.request('/admin/sessions', { method: 'DELETE' });
    window.dispatchEvent(new CustomEvent(DATA_CHANGE_EVENT));
  }

  async clearDemo(): Promise<void> {
    await this.local.clearDemo();
    await this.request('/admin/sessions?demo=1', { method: 'DELETE' });
    window.dispatchEvent(new CustomEvent(DATA_CHANGE_EVENT));
  }
}
