import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildArchiveProfile, buildArchiveSummaryText } from '../game/resultGenerator';
import { createAnswerForQuestion, type AnswerPayload } from '../game/recordBuilder';
import type { GameSession, QuestionId } from '../game/types';
import ArchivePage from '../pages/ArchivePage';
import { drawArchiveCard } from '../services/archiveImage';
import { STORAGE_KEYS } from '../services/storageKeys';
import * as downloads from '../services/exportCsv';

const date = '2026-06-12T08:00:00.000Z';

function completeSession(overrides: Partial<Record<QuestionId, AnswerPayload>> = {}): GameSession {
  const session: GameSession = {
    id: 'private-session', participantId: 'private-participant', schemaVersion: 2, isDemo: false,
    createdAt: date, startedAt: date, updatedAt: date, completedAt: '2026-06-12T08:05:13.000Z',
    status: 'completed', consent: true, currentNodeId: 'archive', nodeEnteredAt: 0, answers: {}, branch: {},
    followUp: { willing: 'yes', feedback: 'PRIVATE-FEEDBACK', submittedAt: date },
  };
  const payloads: Record<QuestionId, AnswerPayload> = {
    Q01: { optionIds: ['B'] },
    Q02: { answerData: { allocation: { efficiency: 2, improvement: 2 } } },
    'Q03-1': { optionIds: ['D'] }, 'Q03-2': { optionIds: ['B'] },
    Q04: { optionIds: ['G'] }, Q05: { optionIds: ['D'] },
    'Q06-1': { optionIds: ['T4'] }, 'Q06-2': { optionIds: ['T2'] }, 'Q06-3': { optionIds: ['T3'] },
    Q07: { optionIds: ['A'] }, Q08: { optionIds: ['A', 'F'] },
    Q09: { answerText: 'PRIVATE-LETTER' },
    ...overrides,
  };
  for (const questionId of Object.keys(payloads) as QuestionId[]) {
    const built = createAnswerForQuestion({
      questionId, payload: payloads[questionId], sessionId: session.id, branchBefore: session.branch,
      answeredAt: date, responseTimeMs: 1000,
    });
    session.answers[questionId] = built.answer;
    session.branch = built.branchAfter;
  }
  return session;
}

describe('v2 archive projection', () => {
  it('counts all eight groups, includes all tied areas, and replays the recorded questions', () => {
    const session = completeSession();
    const profile = buildArchiveProfile(session);
    expect(profile).toMatchObject({
      answeredCount: 8, totalQuestions: 8, direction: { id: 'agriculture', title: '农业与食品' },
      topUpgradeLabels: ['研究效率', '自我改进能力'],
      idealCapabilityLabel: '自主调整计划', initialProtocolLabel: '执行授权', finalProtocolLabel: '逐步授权',
      concernLabels: ['暂无特别顾虑'], reportQuestion: '你的预测经过真实实验验证了吗？',
      safeguardLabels: ['独立验证', '明确责任归属'],
    });
    expect(profile.upgradeAllocation.map((item) => item.points)).toEqual([2, 0, 0, 0, 2]);
    expect(profile.review).toContain('并列最高');
    expect(profile.permissionComparison).toBe('按计划执行 → 每步先确认');
    expect(profile).not.toHaveProperty('collaborationTag');
    delete session.answers.Q09;
    expect(buildArchiveProfile(session)).toEqual(profile);
    delete session.answers['Q06-2'];
    expect(buildArchiveProfile(session).answeredCount).toBe(7);
  });

  it.each([
    ['A', '范围收窄'], ['B', '保持一致'], ['C', '范围扩大'], ['D', '范围扩大'],
  ])('compares only actual authorization from B to %s', (final, expected) => {
    const profile = buildArchiveProfile(completeSession({ Q07: { optionIds: [final] } }));
    expect(profile.permissionChange).toBe(expected);
  });

  it('keeps the original confidence scale with no attribution or fabricated points', () => {
    const profile = buildArchiveProfile(completeSession());
    expect(profile.trustPoints.map((p) => p.label)).toEqual(['第一组结果', '第二组结果', '模型调整后']);
    expect(profile.trustPoints.map((p) => p.score)).toEqual([4, 2, 3]);
    expect(profile.trustTrend).toBe('第三次比第二次高一档，低于第一次。');
  });

  it.each([
    ['T1', 'T6', 'T5', [1, null, 5], '第三次比第一次高四档'],
    ['T6', 'T2', 'T3', [null, 2, 3], '第三次比第二次高一档'],
    ['T5', 'T5', 'T6', [5, 5, null], '第二次与第一次相同'],
    ['T6', 'T5', 'T6', [null, 5, null], '仅有一次明确评分，无法判断变化趋势'],
    ['T6', 'T6', 'T6', [null, null, null], '三次都选择了信息不足'],
  ])('explains missing judgments at %s, %s, %s', (a, b, c, scores, trend) => {
    const profile = buildArchiveProfile(completeSession({
      'Q06-1': { optionIds: [a] }, 'Q06-2': { optionIds: [b] }, 'Q06-3': { optionIds: [c] },
    }));
    expect(profile.trustPoints.map((p) => p.score)).toEqual(scores);
    expect(profile.trustTrend).toContain(trend);
  });

  it('rejects old questionnaires and unfinished sessions before interpreting any answer', () => {
    const session = completeSession();
    expect(() => buildArchiveProfile({ ...session, schemaVersion: 1 })).toThrow();
    expect(() => buildArchiveProfile({ ...session, status: 'in_progress' })).toThrow();
  });

  it('shares only survey choices in both text and the rendered PNG', () => {
    const session = completeSession({ 'Q06-2': { optionIds: ['T6'] } });
    const profile = buildArchiveProfile(session);
    const summary = buildArchiveSummaryText(profile);
    expect(summary).toContain('农业与食品');
    expect(summary).toContain('信息不足，无法判断');
    expect(summary).not.toMatch(/private|愿意|访谈|留言|反馈/i);
    const gradient = () => ({ addColorStop: vi.fn() });
    const ctx = {
      createLinearGradient: gradient, createRadialGradient: gradient, beginPath: vi.fn(),
      fillRect: vi.fn(), strokeRect: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(),
      measureText: (value: string) => ({ width: value.length * 21 }),
      fillText: vi.fn(), arc: vi.fn(), fill: vi.fn(),
    };
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    spy.mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    try {
      drawArchiveCard(profile);
      const png = ctx.fillText.mock.calls.map(([s]) => s).join('');
      expect(png).toContain('三次信心判断');
      expect(png).toContain('信息不足，无法判断');
      expect(png).not.toMatch(/private|愿意|访谈|留言|反馈/i);
      expect(ctx.arc).toHaveBeenCalledTimes(3);
      expect(ctx.fill).toHaveBeenCalledTimes(2);
    } finally {
      spy.mockRestore();
    }
  });
});

vi.mock('../components/scene/LabEnvironment', () => ({ LabEnvironment: () => null }));
vi.mock('../components/cover/BootSequence', () => ({ BootSequence: () => null }));
vi.mock('../components/story/StoryOverlays', () => ({ ScienceBoxModal: () => null }));
vi.mock('../components/ui/SyncStatus', () => ({ SyncStatus: () => 'SYNC-STATUS' }));
vi.mock('../hooks/useSfx', () => ({ useSfx: () => () => undefined }));

const fakeStore = vi.hoisted(() => ({
  hydrated: true, session: null as GameSession | null, lastCompletedSession: null,
  settings: { reducedMotion: true }, loadSession: vi.fn(), saveArchiveLetter: vi.fn(),
}));
vi.mock('../game/store', () => ({
  useGameStore: Object.assign((select: (state: typeof fakeStore) => unknown) => select(fakeStore), {
    getState: () => fakeStore,
  }),
}));

describe('archive controls', () => {
  let root: Root;
  async function renderArchive(session: GameSession, suffix = '', id = session.id) {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    fakeStore.session = session;
    const host = document.createElement('div');
    root = createRoot(host);
    const path = '/archive?sessionId=' + id + suffix;
    await act(async () => {
      root.render(createElement(MemoryRouter, {
        initialEntries: [path], future: { v7_startTransition: true, v7_relativeSplatPath: true },
      }, createElement(ArchivePage)));
    });
    return host;
  }

  afterEach(async () => {
    if (root) await act(async () => root.unmount());
    sessionStorage.removeItem(STORAGE_KEYS.adminUnlocked);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('preserves raw legacy answers without translating option IDs into v2 choices', async () => {
    const session = completeSession();
    const q1 = session.answers.Q01!;
    const host = await renderArchive({
      ...session, schemaVersion: 1, answers: { Q01: { ...q1, optionLabels: ['原始方向选项'] } },
    });
    expect(host.textContent).toContain('原始方向选项');
    expect(host.textContent).not.toContain('农业与食品');
    expect(host.querySelector('textarea')).toBeNull();
    expect(host.textContent).not.toContain('我的协作选择');
  });

  it('does not fetch an arbitrary archive for unauthenticated readonly links', async () => {
    const host = await renderArchive(completeSession(), '&readonly=1');
    expect(fakeStore.loadSession).not.toHaveBeenCalled();
    expect(host.textContent).not.toContain('PRIVATE');
  });

  it('opens a researcher record as read only and breaks the line around missing judgments', async () => {
    const session = completeSession({ 'Q06-2': { optionIds: ['T6'] } });
    sessionStorage.setItem(STORAGE_KEYS.adminUnlocked, '1');
    fakeStore.loadSession.mockResolvedValueOnce(session);
    const host = await renderArchive(session, '&readonly=1');
    expect(fakeStore.loadSession).toHaveBeenCalledWith(session.id);
    expect(host.textContent).toContain('只读');
    expect(host.textContent).toContain('PRIVATE-LETTER');
    expect(host.textContent).not.toContain('SYNC-STATUS');
    expect(host.querySelector('textarea')).toBeNull();
    expect(host.textContent).not.toMatch(/修改留言|分享摘要|再体验一次|保存档案图片/);
    const chart = host.querySelector('svg[role="img"][aria-label^="三次信心判断"]')!;
    expect(chart.querySelectorAll('circle[fill="none"]')).toHaveLength(1);
    expect(chart.querySelectorAll('line[stroke-linecap="round"]')).toHaveLength(0);
  });

  it('leaves a demo read-only', async () => {
    const host = await renderArchive({ ...completeSession(), isDemo: true });
    expect(host.textContent).toContain('只读');
    expect(host.textContent).not.toContain('提交反馈');
    expect(host.querySelector('textarea')).toBeNull();
  });

  it('does not fetch someone else’s session by changing the id on an ordinary link', async () => {
    const host = await renderArchive(completeSession(), '', 'another-record');
    expect(fakeStore.loadSession).not.toHaveBeenCalled();
    expect(host.textContent).not.toContain('PRIVATE');
    expect(host.textContent).toContain('返回封面');
  });

  it('offers a manual copy when sharing and clipboard are unavailable', async () => {
    const host = await renderArchive(completeSession());
    expect(host.textContent).toContain('SYNC-STATUS');
    vi.spyOn(downloads, 'copyText').mockResolvedValue(false);
    const share = Array.from(host.querySelectorAll('button')).find((b) => b.textContent === '分享摘要')!;
    await act(async () => share.click());
    const manual = host.querySelector<HTMLTextAreaElement>('textarea[readonly]')!;
    expect(manual.value).toContain('农业与食品');
    expect(manual.value).not.toMatch(/private|愿意|访谈|留言|反馈/i);
  });

  it('keeps the page open on cancelled sharing without writing the clipboard', async () => {
    const host = await renderArchive(completeSession());
    const share = vi.fn().mockRejectedValue(new DOMException('cancel', 'AbortError'));
    vi.stubGlobal('navigator', { share });
    const copy = vi.spyOn(downloads, 'copyText').mockResolvedValue(true);
    const button = Array.from(host.querySelectorAll('button')).find((b) => b.textContent === '分享摘要')!;
    await act(async () => button.click());
    expect(share).toHaveBeenCalledOnce();
    expect(share.mock.calls[0][0].text).not.toMatch(/private|愿意|访谈|留言|反馈/i);
    expect(copy).not.toHaveBeenCalled();
    expect(host.textContent).toContain('我的协作选择');
  });

  it('explains and exports the private JSON with optional records intact', async () => {
    const session = completeSession();
    const host = await renderArchive(session);
    const download = vi.spyOn(downloads, 'downloadJson').mockImplementation(() => undefined);
    const button = Array.from(host.querySelectorAll('button')).find((b) => b.textContent === '下载个人档案 JSON')!;
    expect(host.textContent).toContain('个人档案 JSON 包含你的会话与选填内容');
    await act(async () => button.click());
    expect(download).toHaveBeenCalledWith(expect.stringMatching(/\.json$/), expect.objectContaining({ session }));
  });

  it('keeps a failed Q09 revision in place for retrying', async () => {
    const host = await renderArchive(completeSession());
    const button = (action: string) => host.querySelector<HTMLButtonElement>(`[data-testid="archive-letter-${action}"]`)!;
    fakeStore.saveArchiveLetter.mockResolvedValueOnce(null);
    await act(async () => button('edit').click());
    const textarea = host.querySelector<HTMLTextAreaElement>('[data-testid="archive-letter-input"]')!;
    expect(textarea.maxLength).toBe(500);
    expect(host.textContent).toContain('请勿填写姓名、学校、联系方式等个人信息');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, 'edited draft');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => button('seal').click());
    expect(fakeStore.saveArchiveLetter).toHaveBeenCalledWith('private-session', { answerText: 'edited draft' });
    expect(host.textContent).toContain('请稍后重试');
    expect(textarea.value).toBe('edited draft');
  });
});
