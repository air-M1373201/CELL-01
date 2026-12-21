import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameSession, ResponseRecord } from '../game/types';
import { HttpSurveyAdapter } from '../services/httpSurveyAdapter';
import { LocalSurveyAdapter } from '../services/localSurveyAdapter';
import { DATA_CHANGE_EVENT, STORAGE_KEYS } from '../services/storageKeys';
import { SYNC_CHANGE_EVENT } from '../services/surveyAdapter';

const time = '2026-01-01T00:00:00.000Z';
const task: GameSession = {
  schemaVersion: 2, id: 'task', participantId: 'p', isDemo: false,
  createdAt: time, updatedAt: time, startedAt: time, completedAt: null,
  consent: true, status: 'in_progress', currentNodeId: 'start', nodeEnteredAt: Date.parse(time),
  answers: {}, branch: {},
};

function answer(questionId: 'Q03-1' | 'Q03-2', session: GameSession = task): ResponseRecord {
  return {
    schemaVersion: 2, id: session.id + '-' + questionId, sessionId: session.id,
    participantId: session.participantId, isDemo: session.isDemo, chapterId: 'ch2',
    chapterNumber: 2, chapterTitle: '协作协议', questionId, questionNumber: 3,
    questionTitle: questionId, dimension: 'expectation', dimensions: ['expectation'],
    optionIds: ['A'], optionLabels: ['A'], answerText: 'A', answerData: {}, trustScore: null,
    branch: '', completed: false, answeredAt: time, responseTimeMs: 1, totalElapsedMs: 1,
  };
}

const pair = [answer('Q03-1'), answer('Q03-2')];
const demo: GameSession = { ...task, id: 'demo', isDemo: true };
const noContent = () => new Response(null, { status: 204 });
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  localStorage.clear();
  fetchMock.mockReset().mockImplementation(async () => noContent());
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

function rejectResponseWrite() {
  const set = Storage.prototype.setItem;
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === STORAGE_KEYS.responses) throw new DOMException('full', 'QuotaExceededError');
    set.call(this, key, value);
  });
}

describe('local survey transactions', () => {
  it('stores both agreement responses before one change event, and reuses record IDs', async () => {
    const db = new LocalSurveyAdapter();
    const changed = vi.fn();
    window.addEventListener(DATA_CHANGE_EVENT, changed);
    try {
      await db.saveStep(task, pair);
      expect(changed).toHaveBeenCalledTimes(1);
      expect(await db.listResponses()).toEqual(pair);
      await db.saveStep(task, [{ ...pair[0], answerText: 'B' }]);
      expect((await db.listResponses()).map(item => item.answerText)).toEqual(['B', 'A']);
    } finally {
      window.removeEventListener(DATA_CHANGE_EVENT, changed);
    }
  });

  it('rolls back the session and emits nothing when writing the second collection fails', async () => {
    const db = new LocalSurveyAdapter();
    await db.saveStep(task, [pair[0]]);
    const changed = vi.fn();
    window.addEventListener(DATA_CHANGE_EVENT, changed);
    try {
      const fail = rejectResponseWrite();
      await expect(db.saveStep({ ...task, currentNodeId: 'next' }, pair)).rejects.toThrow('full');
      expect(await db.getSession(task.id)).toEqual(task);
      expect(await db.listResponses()).toEqual([pair[0]]);
      expect(changed).not.toHaveBeenCalled();
      fail.mockRestore();
      await db.saveStep({ ...task, currentNodeId: 'next' }, pair);
      expect(await db.listResponses()).toEqual(pair);
    } finally {
      window.removeEventListener(DATA_CHANGE_EVENT, changed);
    }
  });

  it.each(['clearAll', 'clearDemo'] as const)('restores both collections after a failed %s', async mode => {
    const db = new LocalSurveyAdapter();
    await db.saveStep(task, pair);
    await db.saveStep(demo, [answer('Q03-1', demo)]);
    const before = [await db.listSessions(), await db.listResponses()];
    rejectResponseWrite();
    await expect(db[mode]()).rejects.toThrow('full');
    expect([await db.listSessions(), await db.listResponses()]).toEqual(before);
  });

  it('does not silently replace corrupted storage with an empty array', async () => {
    localStorage.setItem(STORAGE_KEYS.responses, '{}');
    await expect(new LocalSurveyAdapter().saveStep(task, pair)).rejects.toThrow();
    expect(localStorage.getItem(STORAGE_KEYS.sessions)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.responses)).toBe('{}');
  });
});

describe('optional HTTP mirror', () => {
  it('keeps consent pending, declined and failed local writes off the network', async () => {
    const db = new HttpSurveyAdapter('/mock');
    await db.saveSession({ ...task, consent: null });
    await db.saveSession({ ...task, consent: false, status: 'declined' });
    rejectResponseWrite();
    await expect(db.saveStep(task, pair)).rejects.toThrow('full');
    expect((await db.getSession(task.id))?.consent).toBe(false);
    expect(db.getSyncState(task.id)).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports partial failure, restores retry status on reload and replays the same IDs on 204', async () => {
    const db = new HttpSurveyAdapter('/mock/');
    const states: string[] = [];
    const change = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail.sessionId === task.id) states.push(detail.state);
    };
    window.addEventListener(SYNC_CHANGE_EVENT, change);
    try {
      fetchMock.mockResolvedValueOnce(noContent()).mockResolvedValueOnce(new Response(null, { status: 503 }));
      await db.saveStep(task, pair);
      await vi.waitFor(() => expect(db.getSyncState(task.id)).toBe('failed'));
      const reloaded = new HttpSurveyAdapter('/mock');
      expect(reloaded.getSyncState(task.id)).toBe('failed');
      expect(await reloaded.getSession(task.id)).toEqual(task);
      await reloaded.retrySync(task.id);
      expect(reloaded.getSyncState(task.id)).toBe('synced');
      expect(states).toEqual(['pending', 'failed', 'pending', 'synced']);
      const retry = fetchMock.mock.calls.slice(2);
      expect(retry.map(([path]) => path)).toEqual(['/mock/sessions', '/mock/responses', '/mock/responses']);
      expect(retry.map(([, init]) => JSON.parse(String(init?.body)))).toEqual([task, ...pair]);
      expect(await new LocalSurveyAdapter().listResponses()).toEqual(pair);
    } finally {
      window.removeEventListener(SYNC_CHANGE_EVENT, change);
    }
  });

  it('serializes successive updates while allowing local progress during a stalled request', async () => {
    const db = new HttpSurveyAdapter('/mock');
    let release!: (response: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise(resolve => { release = resolve; }));
    await db.saveSession(task);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    await db.saveSession({ ...task, currentNodeId: 'next' });
    expect((await db.getSession(task.id))?.currentNodeId).toBe('next');
    expect(fetchMock).toHaveBeenCalledOnce();
    release(noContent());
    await vi.waitFor(() => expect(db.getSyncState(task.id)).toBe('synced'));
    expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).currentNodeId)).toEqual(['start', 'next']);
  });

  it.each(['clearAll', 'clearDemo'] as const)('preserves all local records if remote %s fails', async mode => {
    const local = new LocalSurveyAdapter();
    await local.saveStep(task, pair);
    await local.saveStep(demo, [answer('Q03-2', demo)]);
    const before = [await local.listSessions(), await local.listResponses()];
    const db = new HttpSurveyAdapter('/mock');
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(db[mode]()).rejects.toThrow('offline');
    expect([await local.listSessions(), await local.listResponses()]).toEqual(before);
    await db[mode]();
    expect(await local.listSessions()).toEqual(mode === 'clearDemo' ? [task] : []);
    expect(await local.listResponses()).toEqual(mode === 'clearDemo' ? pair : []);
    expect(fetchMock.mock.calls[1][0]).toBe('/mock/admin/sessions' + (mode === 'clearDemo' ? '?demo=1' : ''));
  });

  it('merges administrative records while preserving the latest local revision and local-only player reads', async () => {
    const db = new HttpSurveyAdapter('/mock');
    await new LocalSurveyAdapter().saveStep(task, pair);
    const stale = { ...task, currentNodeId: 'older', updatedAt: '2025-01-01T00:00:00.000Z' };
    fetchMock.mockResolvedValueOnce(Response.json({ sessions: [stale, demo] }));
    expect(await db.getSession(demo.id)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await db.listSessions()).toEqual([task, demo]);
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    expect(await db.listResponses()).toEqual(pair);
    expect(db.hasReadFallback('responses')).toBe(true);
    expect(db.hasReadFallback('sessions')).toBe(false);
    fetchMock.mockResolvedValueOnce(Response.json({ responses: [] }));
    await db.listResponses();
    expect(db.hasReadFallback('responses')).toBe(false);
  });
});
