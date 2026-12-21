import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAIN_QUESTIONS, TRUST_STAGES, getTrustOption } from '../data/questions';
import { completedQuestions, getStoryNode } from '../data/story';
import { getUnlockedCardIds } from '../data/knowledge';
import { periodSeries, scopeByTime, summarize, valid } from '../demo/model';
import {
  createSample, folderOf, loadDemo, reviewOf, saveWorkspace, seedDemo, type Workspace,
} from '../demo/data';

const anchor = '2026-03-12';
const { sessions, workspace } = seedDemo(anchor);
const completed = sessions.filter(s => s.status === 'completed');
const dates = new Map<string, number>();
for (const s of sessions) {
  const localDay = new Date(s.createdAt).toDateString();
  dates.set(localDay, (dates.get(localDay) ?? 0) + 1);
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});

describe('Synthetic workspace dataset', () => {
  it('reproduces two complete local-calendar periods across a month boundary', () => {
    expect(dates.size).toBe(60);
    expect([...dates.keys()].at(-1)).toBe(new Date(anchor + 'T12:00:00').toDateString());
    const counts = [...dates.values()];
    const sum = (items: number[]) => items.reduce((total, count) => total + count, 0);
    expect(sum(counts.slice(0, 30))).toBe(972);
    expect(sum(counts.slice(30))).toBe(1286);
    const weekends: number[] = [], weekdays: number[] = [];
    for (const [day, count] of dates) {
      ([0, 6].includes(new Date(day).getDay()) ? weekends : weekdays).push(count);
    }
    expect(sum(weekends) / weekends.length).toBeGreaterThan(sum(weekdays) / weekdays.length);
    expect(new Set(counts).size).toBeGreaterThan(20);
    const fresh = seedDemo(anchor);
    expect(fresh.workspace).toEqual(workspace);
    for (const i of [0, 51, 972, 1741, sessions.length - 1]) expect(fresh.sessions[i]).toEqual(sessions[i]);
    expect(() => seedDemo('2026-02-31')).toThrow();
  });

  it('keeps every mock session separate and respects consent, interruption and completion semantics', () => {
    expect(new Set(sessions.map(s => s.id)).size).toBe(sessions.length);
    expect(new Set(sessions.map(s => s.participantId)).size).toBe(sessions.length);
    expect(sessions.every(s => s.isDemo && s.schemaVersion === 2)).toBe(true);
    expect(sessions.every(s => s.createdAt <= s.updatedAt && getStoryNode(s.currentNodeId))).toBe(true);
    const declined = sessions.filter(s => s.status === 'declined');
    const partial = sessions.filter(s => s.status === 'in_progress');
    expect(declined.length).toBeGreaterThan(0);
    expect(declined.every(s => !s.consent && !s.startedAt && !s.completedAt && !Object.keys(s.answers).length)).toBe(true);
    expect(partial.length).toBeGreaterThan(0);
    expect(partial.every(s => s.consent && s.startedAt && !s.completedAt && completedQuestions(s.answers) < 8)).toBe(true);
    expect(partial.every(s => Boolean(s.answers['Q03-1']) === Boolean(s.answers['Q03-2']))).toBe(true);
    expect(completed.length).toBeGreaterThan(1500);
    expect(completed.every(s => s.consent && s.startedAt && s.completedAt &&
      s.startedAt < s.completedAt && s.completedAt <= s.updatedAt && completedQuestions(s.answers) === 8)).toBe(true);
    expect(sessions.every(s => s.cardsOpened?.every(id => getUnlockedCardIds(s.answers).includes(id)))).toBe(true);
  });

  it('uses the v2 answer format, shared agreement timestamp, real order rules and five-level confidence scores', () => {
    expect(completed.every(s => MAIN_QUESTIONS.every(q => s.answers[q.id]))).toBe(true);
    expect(completed.every(s => s.answers['Q03-1']?.answeredAt === s.answers['Q03-2']?.answeredAt &&
      s.branch.initialProtocol === s.answers['Q03-2']?.optionIds[0] &&
      s.branch.idealProtocol === s.answers['Q03-1']?.optionIds[0] &&
      s.branch.reauthChoice === s.answers.Q07?.optionIds[0])).toBe(true);
    expect(completed.every(s => s.answers.Q02!.answerData.totalPoints === 4 &&
      s.optionOrders?.Q04?.at(-1) === 'G' && new Set(s.answers.Q08?.optionIds).size === 2)).toBe(true);
    expect(completed.every(s => {
      const concerns = s.answers.Q04!.optionIds;
      const order = s.answers.Q05!.answerData.presentationOrder as string[];
      return concerns.length <= 2 && (!concerns.includes('G') || concerns.length === 1) &&
        order[0] === s.answers.Q05!.optionIds[0] && [...order].sort().join('') === 'ABCD';
    })).toBe(true);
    for (const { questionId } of TRUST_STAGES) {
      const answers = completed.map(s => s.answers[questionId]!);
      expect(new Set(answers.map(a => a.answerData.trustScore))).toEqual(new Set([1, 2, 3, 4, 5, null]));
      expect(answers.every(a => a.answerData.trustScore === getTrustOption(a.optionIds[0])!.score)).toBe(true);
    }
    expect(new Set(completed.map(s => Math.sign(s.branch.reauthChoice!.localeCompare(s.branch.initialProtocol!)))))
      .toEqual(new Set([-1, 0, 1]));
  });

  it('includes independent optional responses, different messages and a small review queue', () => {
    const letters = completed.map(s => s.answers.Q09?.answerText).filter(Boolean);
    const feedback = completed.map(s => s.followUp?.feedback).filter(Boolean);
    expect(completed.some(s => s.answers.Q09?.skipped)).toBe(true);
    expect(completed.some(s => !s.answers.Q09)).toBe(true);
    expect(completed.some(s => s.followUp?.willing && !s.followUp.feedback)).toBe(true);
    expect(completed.some(s => !s.followUp?.willing && s.followUp?.feedback)).toBe(true);
    for (const texts of [letters, feedback]) {
      expect(texts.length).toBeGreaterThan(150);
      expect(new Set(texts).size).toBe(texts.length);
    }
    for (const state of ['flagged', 'excluded']) {
      const group = sessions.filter(s => reviewOf(workspace, s.id) === state);
      expect(group.length).toBeGreaterThan(0);
      expect(group.length).toBeLessThan(sessions.length / 10);
      expect(group.every(s => workspace.records[s.id].reason)).toBe(true);
    }
    const folders = workspace.folders.map(f => f.id);
    expect(folders).toHaveLength(4);
    expect(folders).not.toContain('unfiled');
    expect(new Set(sessions.map(s => folderOf(workspace, s.id)))).toEqual(new Set([...folders, 'unfiled']));
    expect(folderOf(workspace, 'unknown')).toBe('unfiled');
    expect(reviewOf(workspace, 'unknown')).toBe('normal');
  });
});

describe('Overview reporting windows', () => {
  it('keeps adjacent periods separate and reconciles weekly totals with the cards', () => {
    const mixed = [...sessions, { ...sessions.at(-1)!, isDemo: false }];
    const now = scopeByTime(mixed, anchor, 30);
    const prior = scopeByTime(mixed, anchor, 30, true);
    expect(now).toHaveLength(1286);
    expect(prior).toHaveLength(972);
    expect(new Set([...now, ...prior]).size).toBe(sessions.length);
    const totals = summarize(now, workspace);
    expect(totals.count).toBe(now.filter(s => s.consent).length);
    expect(totals.eligible).toBe(now.filter(s => valid(s, workspace)).length);
    const weeks = periodSeries(now, workspace, anchor, 30, true);
    expect(weeks).toHaveLength(5);
    for (const key of ['count', 'done', 'letters', 'eligible'] as const) {
      expect(weeks.reduce((n, week) => n + week[key], 0)).toBe(totals[key]);
    }
  });
});

describe('Demo-only persistence', () => {
  it('recreates added records from compact descriptors and retains annotation changes', () => {
    const at = anchor + 'T10:35:00.000Z';
    const one = createSample(at, 1);
    const two = createSample(at, 2);
    expect(one.id).not.toBe(two.id);
    expect(one.participantId).not.toBe(two.participantId);
    expect(sessions.some(s => s.id === one.id || s.participantId === one.participantId)).toBe(false);
    expect(one).toMatchObject({ completedAt: at, updatedAt: at, status: 'completed', isDemo: true, schemaVersion: 2 });
    expect(completedQuestions(one.answers)).toBe(8);
    expect(() => createSample(at, 0)).toThrow();
    expect(() => createSample('bad-date', 1)).toThrow();
    const amended: Workspace = {
      ...workspace, samples: [{ at, serial: 1 }, { at, serial: 2 }],
      records: { ...workspace.records, [one.id]: { folderId: 'school', review: 'flagged', favorite: true, tags: ['待看'] } },
    };
    saveWorkspace(amended);
    const raw = localStorage.getItem(localStorage.key(0)!)!;
    expect(raw).not.toContain('"answers"');
    expect(raw).not.toContain('"sessions"');
    expect(raw.length).toBeLessThan(200_000);
    const restored = loadDemo();
    expect(restored.sessions.slice(-2)).toEqual([one, two]);
    expect(restored.workspace).toEqual(amended);
    expect(folderOf(restored.workspace, one.id)).toBe('school');
    expect(reviewOf(restored.workspace, one.id)).toBe('flagged');
  });

  it('uses a single dedicated key, keeps its local anchor after midnight and never fetches data', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 2, 23, 58));
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const reads = vi.spyOn(Storage.prototype, 'getItem');
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    const first = loadDemo();
    expect(first.workspace.anchor).toBe('2026-01-02');
    vi.setSystemTime(new Date(2026, 0, 3, 0, 4));
    expect(loadDemo().workspace.anchor).toBe('2026-01-02');
    const keys = [...reads.mock.calls, ...writes.mock.calls].map(([key]) => key);
    expect(new Set(keys)).toEqual(new Set(['cell01.demo.workspace.v2']));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the preview usable when storage is blocked and surfaces explicit save errors', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    expect(loadDemo().sessions).toHaveLength(sessions.length);
    expect(() => saveWorkspace(workspace)).toThrow('full');
  });
});
