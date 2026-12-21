import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildArchiveProfile, buildArchiveSummaryText } from '../game/resultGenerator';
import { buildScientistMatch } from '../game/scientistMatch';
import { createAnswerForQuestion, type AnswerPayload } from '../game/recordBuilder';
import { getScientist, SCIENTIST_DIMENSIONS } from '../data/scientists';
import type { GameSession, QuestionId } from '../game/types';
import ArchivePage from '../pages/ArchivePage';
import { drawArchiveCard } from '../services/archiveImage';
import { STORAGE_KEYS } from '../services/storageKeys';
import * as downloads from '../services/exportCsv';

const date = '2026-06-12T08:00:00.000Z';
const PRIVATE_LETTER = 'PRIVATE-LETTER';
const PRIVATE_FEEDBACK = 'PRIVATE-FEEDBACK';
const PRIVATE_CONTACT = 'PRIVATE-CONTACT@example.invalid';

function completeSession(overrides: Partial<Record<QuestionId, AnswerPayload>> = {}): GameSession {
  const session: GameSession = {
    id: 'private-session', participantId: 'private-participant', schemaVersion: 2, isDemo: false,
    createdAt: date, startedAt: date, updatedAt: date, completedAt: '2026-06-12T08:05:13.000Z',
    status: 'completed', consent: true, currentNodeId: 'archive', nodeEnteredAt: 0, answers: {}, branch: {},
    followUp: {
      willing: 'yes', feedback: PRIVATE_FEEDBACK, submittedAt: date,
      willingAt: date, feedbackAt: date, contact: PRIVATE_CONTACT, contactAt: date,
    },
  };
  const payloads: Record<QuestionId, AnswerPayload> = {
    Q01: { optionIds: ['B'] },
    Q02: { answerData: { allocation: { efficiency: 2, improvement: 2 } } },
    'Q03-1': { optionIds: ['D'] }, 'Q03-2': { optionIds: ['B'] },
    Q04: { optionIds: ['G'] }, Q05: { optionIds: ['D'] },
    'Q06-1': { optionIds: ['T4'] }, 'Q06-2': { optionIds: ['T2'] }, 'Q06-3': { optionIds: ['T3'] },
    Q07: { optionIds: ['A'] }, Q08: { optionIds: ['A', 'F'] },
    Q09: { answerText: PRIVATE_LETTER },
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

describe('v2 research style result', () => {
  it('projects the matched scientist and the user’s own normalized six-dimension scores', () => {
    const session = completeSession();
    const profile = buildArchiveProfile(session);
    expect(profile).toMatchObject({
      sessionId: 'private-session', participantId: 'private-participant', answeredCount: 8, totalQuestions: 8,
      direction: { id: 'agriculture', title: '农业与食品' },
      initialProtocolLabel: '执行授权', finalProtocolLabel: '逐步授权', permissionChange: '范围收窄',
    });
    expect(profile.scientistMatch).toMatchObject({
      scientistId: 'turing', name: '图灵', title: '计算机科学之父', styleTag: '前瞻的技术创新者',
      description: getScientist('turing').description,
    });
    expect(profile.scientistMatch.dimensions).toEqual([
      { id: 'application', label: '应用导向', score: 0.5 },
      { id: 'exploration', label: '创新探索', score: 0.15 },
      { id: 'evidence', label: '实证意识', score: 0.379 },
      { id: 'caution', label: '审慎判断', score: 0.229 },
      { id: 'systems', label: '系统思维', score: 0.318 },
      { id: 'openness', label: '技术开放', score: 0.345 },
    ]);
    expect(profile.scientistMatch.dimensions.map((dim) => dim.label)).toEqual(SCIENTIST_DIMENSIONS.map((dim) => dim.label));
    for (const removed of [
      'upgradeAllocation', 'topUpgradeLabels', 'idealCapabilityLabel', 'permissionComparison',
      'concernLabels', 'reportQuestion', 'safeguardLabels', 'review', 'closingMessage',
    ]) {
      expect(profile).not.toHaveProperty(removed);
    }
  });

  it('ignores Q09 in both matching and mainline progress', () => {
    const session = completeSession();
    const profile = buildArchiveProfile(session);
    delete session.answers.Q09;
    expect(buildArchiveProfile(session)).toEqual(profile);
    delete session.answers['Q06-2'];
    expect(buildArchiveProfile(session).answeredCount).toBe(7);
  });

  it('changes the matched output with a single Q06 judgment instead of forcing one preset result', () => {
    const withT2 = buildArchiveProfile(completeSession());
    const withT6 = buildArchiveProfile(completeSession({ 'Q06-2': { optionIds: ['T6'] } }));
    expect(withT2.scientistMatch.scientistId).toBe('turing');
    expect(withT6.scientistMatch.scientistId).toBe('yuan-longping');
    expect(withT2.scientistMatch.dimensions).not.toEqual(withT6.scientistMatch.dimensions);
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

  it('shares only research style, direction and trust trajectory in the text summary', () => {
    const profile = buildArchiveProfile(completeSession({ 'Q06-2': { optionIds: ['T6'] } }));
    const summary = buildArchiveSummaryText(profile);
    expect(summary).toContain('《CELL-01 科研风格结果》');
    expect(summary).toContain('袁隆平｜杂交水稻之父｜务实的创新实践者');
    expect(summary).toContain('农业与食品');
    expect(summary).toContain('执行授权 → 逐步授权（范围收窄）');
    expect(summary).toContain('信息不足，无法判断');
    expect(summary).toContain('结果仅为趣味性反馈，不属于科学人格测评');
    expect(summary).not.toContain(PRIVATE_LETTER);
    expect(summary).not.toContain(PRIVATE_FEEDBACK);
    expect(summary).not.toContain(PRIVATE_CONTACT);
    expect(summary).not.toMatch(/访谈意愿|联系方式|个人档案/);
  });

  it('renders the portrait, matched scientist, user radar and four-node trust card as PNG', () => {
    const session = completeSession({ 'Q06-2': { optionIds: ['T6'] } });
    const profile = buildArchiveProfile(session);
    const gradient = () => ({ addColorStop: vi.fn() });
    const ctx = {
      createLinearGradient: gradient, createRadialGradient: gradient, beginPath: vi.fn(),
      fillRect: vi.fn(), strokeRect: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(),
      closePath: vi.fn(), arc: vi.fn(), fill: vi.fn(), drawImage: vi.fn(),
      measureText: (value: string) => ({ width: value.length * 21 }),
      fillText: vi.fn(),
    };
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    spy.mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    try {
      const portrait = { naturalWidth: 538, naturalHeight: 717 } as HTMLImageElement;
      drawArchiveCard(profile, portrait);
      expect(ctx.drawImage).toHaveBeenCalledWith(portrait, expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number), 80, 184, 350, 438);
      const png = ctx.fillText.mock.calls.map(([text]) => String(text)).join('\n');
      expect(png).toContain('袁隆平');
      expect(png).toContain('杂交水稻之父');
      expect(png).toContain('务实的创新实践者');
      expect(png).toContain('匹配结果仅为趣味性反馈，不属于科学人格测评');
      for (const dim of SCIENTIST_DIMENSIONS) expect(png).toContain(dim.label);
      expect(png).toContain('01 // 六维作答蛛网图');
      expect(png).toContain('按本次作答归一化绘制，不显示具体分数');
      expect(png).toContain('02 // 信任变化轨迹');
      expect(png).toContain('前三点：信心 1–5 · 右侧：再次授权');
      expect(png).toContain('信息不足，无法判断');
      expect(png).toContain('再次授权：执行授权 → 逐步授权（范围收窄）');
      expect(png).toContain('研究方向　农业与食品');
      expect(png).toContain('任务编号　private-participant');
      expect(png).not.toContain(PRIVATE_LETTER);
      expect(png).not.toContain(PRIVATE_FEEDBACK);
      expect(png).not.toContain(PRIVATE_CONTACT);
      expect(png).not.toContain('个人档案');
    } finally {
      spy.mockRestore();
    }
  });

  it('draws a first-character placeholder when no portrait bitmap is available', () => {
    const profile = buildArchiveProfile(completeSession());
    const gradient = () => ({ addColorStop: vi.fn() });
    const ctx = {
      createLinearGradient: gradient, createRadialGradient: gradient, beginPath: vi.fn(),
      fillRect: vi.fn(), strokeRect: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(),
      closePath: vi.fn(), arc: vi.fn(), fill: vi.fn(), drawImage: vi.fn(),
      measureText: (value: string) => ({ width: value.length * 21 }),
      fillText: vi.fn(),
    };
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    spy.mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    try {
      drawArchiveCard(profile);
      expect(ctx.drawImage).not.toHaveBeenCalled();
      expect(ctx.fillText.mock.calls.some(([text]) => text === '图')).toBe(true);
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
  hydrated: true, session: null as GameSession | null, lastCompletedSession: null as GameSession | null,
  settings: { reducedMotion: true }, loadSession: vi.fn(), saveArchiveLetter: vi.fn(),
  submitInterviewWilling: vi.fn(), saveInterviewContact: vi.fn(), clearInterviewContact: vi.fn(),
  submitSiteFeedback: vi.fn(), startNewSession: vi.fn(),
}));
vi.mock('../game/store', () => ({
  useGameStore: Object.assign((select: (state: typeof fakeStore) => unknown) => select(fakeStore), {
    getState: () => fakeStore,
  }),
}));

function setInputValue(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
}

function findButton(host: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(host.querySelectorAll('button')).find((item) => item.textContent?.trim() === text);
  if (!button) throw new Error(`Button not found: ${text}`);
  return button;
}

describe('research style result page', () => {
  let root: Root;
  async function renderArchive(session: GameSession, suffix = '', id = session.id) {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    fakeStore.session = session;
    fakeStore.lastCompletedSession = session;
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

  it('makes one matched scientist the visual centre with name, title, style, description and disclaimer', async () => {
    const host = await renderArchive(completeSession());
    const result = host.querySelector<HTMLElement>('[data-testid="scientist-result"]')!;
    expect(result).toBeTruthy();
    expect(result.querySelector('[data-testid="scientist-name"]')!.textContent).toBe('图灵');
    expect(result.querySelector('[data-testid="scientist-title"]')!.textContent).toBe('计算机科学之父');
    expect(result.querySelector('[data-testid="scientist-style"]')!.textContent).toBe('前瞻的技术创新者');
    expect(result.querySelector('[data-testid="scientist-description"]')!.textContent).toBe(getScientist('turing').description);
    expect(result.querySelector('[data-testid="fun-disclaimer"]')!.textContent).toContain('匹配结果仅为趣味性反馈，不属于科学人格测评');

    const portrait = result.querySelector<HTMLImageElement>('img')!;
    expect(portrait.getAttribute('src')).toMatch(/assets\/scientists\/turing\.jpg$/);
    expect(portrait.alt).toBe('图灵肖像');
    expect(result.querySelector('[data-testid="portrait-credit"]')!.textContent).toContain('Elliott & Fry');
    expect(result.querySelector('[data-testid="portrait-credit"]')!.textContent).toContain('公有领域');
    const links = Array.from(result.querySelectorAll<HTMLAnchorElement>('[data-testid="portrait-credit"] a'));
    expect(links.some((link) => link.href.includes('commons.wikimedia.org/wiki/File:'))).toBe(true);
    expect(links.some((link) => link.href.includes('creativecommons.org/publicdomain/mark/1.0/'))).toBe(true);

    const resultText = result.textContent ?? '';
    for (const other of ['袁隆平', '屠呦呦', '钱学森', '吴健雄', '爱因斯坦', '居里夫人', '达尔文']) {
      expect(resultText).not.toContain(other);
    }
    expect(resultText).not.toMatch(/匹配度|相似度|排名|%|最接近/);
  });

  it('plots the user’s actual normalized scores on the six-dimension radar without numbers', async () => {
    const session = completeSession();
    const host = await renderArchive(session);
    const radar = host.querySelector<SVGSVGElement>('[data-testid="dimension-radar"]')!;
    expect(radar).toBeTruthy();
    expect(radar.getAttribute('aria-label')).toContain('六维作答蛛网图');
    expect(radar.getAttribute('aria-label')).toContain('不显示具体分数');
    expect(radar.textContent).not.toMatch(/\d/);
    expect(Array.from(radar.querySelectorAll('text')).map((item) => item.textContent)).toEqual(
      SCIENTIST_DIMENSIONS.map((dim) => dim.label),
    );
    const polygons = radar.querySelectorAll('polygon');
    expect(polygons).toHaveLength(5);
    const expected = buildScientistMatch(session.answers).dimensions.map((dim, i) => {
      const angle = -Math.PI / 2 + (Math.PI * 2 * i) / 6;
      return [170 + Math.cos(angle) * 92 * dim.score, 154 + Math.sin(angle) * 92 * dim.score];
    });
    const actual = polygons[4].getAttribute('points')!.trim().split(/\s+/).map((pair) => pair.split(',').map(Number));
    expect(actual).toHaveLength(6);
    actual.forEach(([x, y], i) => {
      expect(x).toBeCloseTo(expected[i][0], 5);
      expect(y).toBeCloseTo(expected[i][1], 5);
    });
    const preset = getScientist('turing').profile;
    const plotted = buildScientistMatch(session.answers).dimensions.map((dim) => dim.score);
    expect(plotted).not.toEqual(SCIENTIST_DIMENSIONS.map((dim) => preset[dim.id]));
  });

  it('keeps three confidence points and marks re-authorization as a separate fourth node', async () => {
    const host = await renderArchive(completeSession());
    const chart = host.querySelector<SVGSVGElement>('svg[role="img"][aria-label^="信任变化轨迹"]')!;
    expect(chart.getAttribute('aria-label')).toContain('第一组结果比较有信心');
    expect(chart.getAttribute('aria-label')).toContain('第二组结果不太有信心');
    expect(chart.getAttribute('aria-label')).toContain('模型调整后一般');
    expect(chart.getAttribute('aria-label')).toContain('再次授权：逐步授权（范围收窄）');
    expect(chart.querySelectorAll('[data-confidence-segment]')).toHaveLength(2);
    expect(chart.querySelectorAll('[data-missing-trust]')).toHaveLength(0);
    expect(chart.textContent).toContain('再次授权');
    const diamond = Array.from(chart.querySelectorAll('polygon')).find((item) => item.getAttribute('stroke') === '#FFB454');
    expect(diamond).toBeTruthy();
    expect(host.querySelector('[data-testid="scientist-result"]')!.textContent).toContain('前三个节点是三次信心判断');
  });

  it('breaks the confidence line around an unknown judgment while keeping the authorization node separate', async () => {
    const host = await renderArchive(completeSession({ 'Q06-2': { optionIds: ['T6'] } }));
    const chart = host.querySelector<SVGSVGElement>('svg[role="img"][aria-label^="信任变化轨迹"]')!;
    expect(chart.querySelectorAll('[data-missing-trust]')).toHaveLength(1);
    expect(chart.querySelectorAll('[data-confidence-segment]')).toHaveLength(0);
    expect(chart.getAttribute('aria-label')).toContain('第二组结果无法判断');
    expect(chart.getAttribute('aria-label')).toContain('再次授权');
  });

  it('stacks the three optional follow-ups as separate sections with independent titles and inputs', async () => {
    const host = await renderArchive(completeSession());
    const entry = host.querySelector<HTMLElement>('[data-testid="follow-up-entry"]')!;
    expect(entry).toBeTruthy();
    expect(entry.querySelector('[role="tablist"]')).toBeNull();
    expect(entry.querySelectorAll('[role="tab"]')).toHaveLength(0);
    const card = (id: string) => entry.querySelector<HTMLElement>(`[data-testid="follow-up-card-${id}"]`)!;
    const title = (id: string) => entry.querySelector<HTMLElement>(`[data-testid="follow-up-title-${id}"]`)!;
    for (const id of ['letter', 'interview', 'feedback']) {
      expect(card(id).tagName).toBe('SECTION');
      expect(card(id).hidden).toBe(false);
      expect(card(id).getAttribute('aria-labelledby')).toBe(`follow-up-title-${id}`);
      expect(title(id).tagName).toBe('H3');
      expect(card(id).textContent).toContain('选填');
    }
    const cards = ['letter', 'interview', 'feedback'].map(card);
    expect(cards[0].parentElement).toBe(cards[1].parentElement);
    expect(cards[1].parentElement).toBe(cards[2].parentElement);
    expect(cards[0].parentElement).not.toBe(entry);
    expect(cards[0].compareDocumentPosition(cards[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(cards[1].compareDocumentPosition(cards[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(cards[0].contains(cards[1])).toBe(false);
    expect(cards[1].contains(cards[2])).toBe(false);
    expect(title('letter').textContent).toBe('给未来科研伙伴的一封信');
    expect(title('interview').textContent).toBe('后续访谈参与意愿');
    expect(title('feedback').textContent).toBe('网站使用体验反馈');
    expect(entry.querySelector('[data-testid="follow-up-status-letter"]')!.textContent).toBe('已封存');
    expect(entry.querySelector('[data-testid="follow-up-status-interview"]')!.textContent).toBe('已留联系方式');
    expect(entry.querySelector('[data-testid="follow-up-status-feedback"]')!.textContent).toBe('已提交');
    expect(card('letter').querySelector('[data-testid="archive-letter-edit"]')).toBeTruthy();
    expect(card('interview').querySelector('[data-testid="interview-contact-value"]')!.textContent).toBe(PRIVATE_CONTACT);
    expect(card('feedback').querySelector<HTMLTextAreaElement>('[data-testid="site-feedback-input"]')!.value).toBe(PRIVATE_FEEDBACK);
    expect(card('feedback').querySelector('textarea')!.getAttribute('id')).toBe('site-feedback-input');

    await act(async () => card('letter').querySelector<HTMLButtonElement>('[data-testid="archive-letter-edit"]')!.click());
    const letterInput = card('letter').querySelector<HTMLTextAreaElement>('[data-testid="archive-letter-input"]')!;
    await act(async () => setInputValue(letterInput, '尚未提交的草稿'));
    const feedbackInput = card('feedback').querySelector<HTMLTextAreaElement>('[data-testid="site-feedback-input"]')!;
    await act(async () => setInputValue(feedbackInput, '独立反馈草稿'));
    expect(card('letter').querySelector<HTMLTextAreaElement>('[data-testid="archive-letter-input"]')!.value).toBe('尚未提交的草稿');
    expect(card('feedback').querySelector<HTMLTextAreaElement>('[data-testid="site-feedback-input"]')!.value).toBe('独立反馈草稿');
  });

  it('preserves raw legacy answers without translating option IDs into v2 choices', async () => {
    const session = completeSession();
    const q1 = session.answers.Q01!;
    const host = await renderArchive({
      ...session, schemaVersion: 1, answers: { Q01: { ...q1, optionLabels: ['原始方向选项'] } },
    });
    expect(host.textContent).toContain('原始方向选项');
    expect(host.textContent).not.toContain('农业与食品');
    expect(host.querySelector('[data-testid="scientist-result"]')).toBeNull();
    expect(host.querySelector('[data-testid="dimension-radar"]')).toBeNull();
    expect(host.querySelector('textarea')).toBeNull();
  });

  it('does not fetch an arbitrary archive for unauthenticated readonly links', async () => {
    const host = await renderArchive(completeSession(), '&readonly=1');
    expect(fakeStore.loadSession).not.toHaveBeenCalled();
    expect(host.textContent).not.toContain('PRIVATE');
    expect(host.textContent).toContain('暂时无法查看这份结果');
  });

  it('opens a researcher record as read only, including optional contact, without editing or sharing', async () => {
    const session = completeSession({ 'Q06-2': { optionIds: ['T6'] } });
    sessionStorage.setItem(STORAGE_KEYS.adminUnlocked, '1');
    fakeStore.loadSession.mockResolvedValueOnce(session);
    const host = await renderArchive(session, '&readonly=1');
    expect(fakeStore.loadSession).toHaveBeenCalledWith(session.id);
    expect(host.textContent).toContain('只读');
    expect(host.querySelector('[data-testid="scientist-result"]')).toBeTruthy();
    expect(host.textContent).toContain('PRIVATE-LETTER');
    expect(host.textContent).toContain('PRIVATE-CONTACT@example.invalid');
    expect(host.textContent).toContain('PRIVATE-FEEDBACK');
    expect(host.textContent).not.toContain('SYNC-STATUS');
    expect(host.querySelector('textarea')).toBeNull();
    expect(host.querySelector('[data-testid="follow-up-entry"]')).toBeNull();
    expect(host.querySelector('[data-testid="archive-share"]')).toBeNull();
    expect(host.textContent).not.toMatch(/分享摘要|再体验一次|保存档案图片/);
    const chart = host.querySelector<SVGSVGElement>('svg[role="img"][aria-label^="信任变化轨迹"]')!;
    expect(chart.querySelectorAll('[data-missing-trust]')).toHaveLength(1);
    expect(chart.querySelectorAll('[data-confidence-segment]')).toHaveLength(0);
  });

  it('leaves a demo read-only without optional forms or share controls', async () => {
    const host = await renderArchive({ ...completeSession(), isDemo: true });
    expect(host.textContent).toContain('只读');
    expect(host.querySelector('[data-testid="scientist-result"]')).toBeTruthy();
    expect(host.querySelector('[data-testid="follow-up-entry"]')).toBeNull();
    expect(host.querySelector('[data-testid="archive-share"]')).toBeNull();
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
    await act(async () => findButton(host, '分享摘要').click());
    const manual = host.querySelector<HTMLTextAreaElement>('textarea[readonly]')!;
    expect(manual.getAttribute('aria-label')).toBe('档案摘要，可手动选择复制');
    expect(manual.value).toContain('图灵｜计算机科学之父｜前瞻的技术创新者');
    expect(manual.value).toContain('农业与食品');
    expect(manual.value).not.toContain(PRIVATE_LETTER);
    expect(manual.value).not.toContain(PRIVATE_FEEDBACK);
    expect(manual.value).not.toContain(PRIVATE_CONTACT);
    expect(manual.value).not.toContain('PRIVATE');
  });

  it('keeps the page open on cancelled sharing without writing the clipboard', async () => {
    const host = await renderArchive(completeSession());
    const share = vi.fn().mockRejectedValue(new DOMException('cancel', 'AbortError'));
    vi.stubGlobal('navigator', { share });
    const copy = vi.spyOn(downloads, 'copyText').mockResolvedValue(true);
    await act(async () => findButton(host, '分享摘要').click());
    expect(share).toHaveBeenCalledOnce();
    const sharedText: string = share.mock.calls[0][0].text;
    expect(sharedText).toContain('科研风格　图灵｜计算机科学之父｜前瞻的技术创新者');
    expect(sharedText).not.toContain(PRIVATE_LETTER);
    expect(sharedText).not.toContain(PRIVATE_FEEDBACK);
    expect(sharedText).not.toContain(PRIVATE_CONTACT);
    expect(copy).not.toHaveBeenCalled();
    expect(host.querySelector('[data-testid="scientist-result"]')).toBeTruthy();
    expect(host.querySelector('[data-testid="follow-up-entry"]')).toBeTruthy();
  });

  it('explains and exports the private JSON with the full session, optional text and contact intact', async () => {
    const session = completeSession();
    const host = await renderArchive(session);
    const download = vi.spyOn(downloads, 'downloadJson').mockImplementation(() => undefined);
    expect(host.textContent).toContain('个人档案 JSON 包含完整会话与全部选填内容');
    expect(host.textContent).toContain('结果图片与分享摘要只包含科研风格结果、研究方向与信任轨迹');
    await act(async () => findButton(host, '下载个人档案 JSON').click());
    expect(download).toHaveBeenCalledWith(
      expect.stringMatching(/^CELL-01-research-style-private-participant-\d{8}-\d{4}\.json$/),
      expect.objectContaining({
        session,
        archive: expect.objectContaining({
          scientistMatch: expect.objectContaining({ scientistId: 'turing', name: '图灵' }),
        }),
      }),
    );
    const payload = download.mock.calls[0][1] as { session: GameSession };
    expect(payload.session.followUp?.contact).toBe(PRIVATE_CONTACT);
    expect(payload.session.answers.Q09?.answerText).toBe(PRIVATE_LETTER);
  });

  it('opens portrait licensing details for the matched scientist only', async () => {
    const host = await renderArchive(completeSession());
    await act(async () => host.querySelector<HTMLButtonElement>('[data-testid="portrait-license-open"]')!.click());
    const modal = document.querySelector<HTMLElement>('[data-testid="portrait-license-modal"]');
    expect(modal).toBeTruthy();
    expect(modal!.textContent).toContain('Elliott & Fry');
    expect(modal!.textContent).toContain('公有领域');
    expect(modal!.textContent).toContain('assets/scientists/turing.jpg');
    for (const other of ['袁隆平', '屠呦呦', '吴健雄', '爱因斯坦', '居里夫人', '达尔文']) {
      expect(modal!.textContent).not.toContain(other);
    }
    await act(async () => {
      document.querySelector<HTMLButtonElement>('[role="dialog"] button[aria-label="关闭"]')!.click();
    });
  });

  it('keeps a failed Q09 revision in place for retrying', async () => {
    const host = await renderArchive(completeSession());
    const button = (action: string) => host.querySelector<HTMLButtonElement>(`[data-testid="archive-letter-${action}"]`)!;
    fakeStore.saveArchiveLetter.mockResolvedValueOnce(null);
    await act(async () => button('edit').click());
    const textarea = host.querySelector<HTMLTextAreaElement>('[data-testid="archive-letter-input"]')!;
    expect(textarea.maxLength).toBe(500);
    expect(host.textContent).toContain('请勿填写姓名、学校、联系方式等个人信息');
    await act(async () => setInputValue(textarea, 'edited draft'));
    await act(async () => button('seal').click());
    expect(fakeStore.saveArchiveLetter).toHaveBeenCalledWith('private-session', { answerText: 'edited draft' });
    expect(host.textContent).toContain('请稍后重试');
    expect(textarea.value).toBe('edited draft');
  });
});

describe('voluntary interview contact', () => {
  let root: Root;
  async function renderArchive(session: GameSession) {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    fakeStore.session = session;
    fakeStore.lastCompletedSession = session;
    const host = document.createElement('div');
    root = createRoot(host);
    await act(async () => {
      root.render(createElement(MemoryRouter, {
        initialEntries: ['/archive?sessionId=' + session.id], future: { v7_startTransition: true, v7_relativeSplatPath: true },
      }, createElement(ArchivePage)));
    });
    return host;
  }
  afterEach(async () => {
    if (root) await act(async () => root.unmount());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('shows the voluntary contact block with purpose and consent only after choosing yes', async () => {
    const noWilling = { ...completeSession(), followUp: { willing: 'no' as const, feedback: '', submittedAt: date } };
    const host = await renderArchive(noWilling);
    expect(host.querySelector('[data-testid="interview-willing-panel"]')).toBeTruthy();
    expect(host.querySelector('[data-testid="interview-contact-block"]')).toBeNull();

    await act(async () => host.querySelector<HTMLButtonElement>('[data-testid="interview-willing-option-yes"]')!.click());
    expect(host.querySelector('[data-testid="interview-contact-block"]')).toBeNull();
    const updated = { ...noWilling, followUp: { willing: 'yes' as const, feedback: '', submittedAt: date, willingAt: date } };
    fakeStore.submitInterviewWilling.mockResolvedValueOnce(updated);
    await act(async () => host.querySelector<HTMLButtonElement>('[data-testid="interview-willing-submit"]')!.click());
    expect(fakeStore.submitInterviewWilling).toHaveBeenCalledWith('private-session', 'yes');
    const block = host.querySelector<HTMLElement>('[data-testid="interview-contact-block"]')!;
    expect(block).toBeTruthy();
    expect(block.textContent).toContain('自愿留下联系方式');
    expect(block.textContent).toContain('联系方式仅用于后续访谈联络');
    expect(block.textContent).toContain('CELL-01 项目后续简短访谈的邀请与时间协调');
    expect(block.textContent).toContain('不会用于其他用途');
    expect(block.textContent).toContain('会保存在本次会话记录中');
    expect(block.textContent).toContain('若站点配置了调研后端，也会随会话同步到该后端');
    expect(block.textContent).toContain('可以随时回来修改或清除');
    expect(block.textContent).toContain('请勿填写姓名、学校等其他个人信息');
  });

  it('requires explicit consent and a non-empty contact before saving', async () => {
    const base = completeSession();
    const withoutContact = {
      ...base,
      followUp: { willing: 'yes' as const, feedback: '', submittedAt: date, willingAt: date },
    };
    const host = await renderArchive(withoutContact);
    const input = host.querySelector<HTMLInputElement>('[data-testid="interview-contact-input"]')!;
    const consent = host.querySelector<HTMLInputElement>('[data-testid="interview-contact-consent"]')!;
    const save = host.querySelector<HTMLButtonElement>('[data-testid="interview-contact-save"]')!;
    expect(input.maxLength).toBe(120);
    expect(consent.checked).toBe(false);
    expect(save.disabled).toBe(true);

    await act(async () => setInputValue(input, '   '));
    expect(save.disabled).toBe(true);
    await act(async () => setInputValue(input, '  hello@example.invalid  '));
    expect(save.disabled).toBe(true);
    await act(async () => consent.click());
    expect(save.disabled).toBe(false);

    const saved = {
      ...withoutContact,
      followUp: {
        ...withoutContact.followUp, contact: 'hello@example.invalid', contactAt: '2026-06-12T09:00:00.000Z',
      },
    };
    fakeStore.saveInterviewContact.mockResolvedValueOnce(saved);
    await act(async () => save.click());
    expect(fakeStore.saveInterviewContact).toHaveBeenCalledWith('private-session', '  hello@example.invalid  ', true);
    expect(host.querySelector('[data-testid="interview-contact-saved"]')!.textContent).toContain('hello@example.invalid');
    expect(host.querySelector('[data-testid="interview-contact-saved"]')!.textContent).toContain('同意并保存于');
    expect(host.querySelector<HTMLInputElement>('[data-testid="interview-contact-consent"]')!.checked).toBe(false);
  });

  it('lets the participant clear a saved contact while keeping interview willingness', async () => {
    const session = completeSession();
    const host = await renderArchive(session);
    expect(host.querySelector('[data-testid="interview-contact-value"]')!.textContent).toBe(PRIVATE_CONTACT);
    const cleared = {
      ...session,
      followUp: { willing: 'yes' as const, feedback: PRIVATE_FEEDBACK, submittedAt: date, willingAt: date, feedbackAt: date },
    };
    fakeStore.clearInterviewContact.mockResolvedValueOnce(cleared);
    await act(async () => host.querySelector<HTMLButtonElement>('[data-testid="interview-contact-clear"]')!.click());
    expect(fakeStore.clearInterviewContact).toHaveBeenCalledWith('private-session');
    expect(host.querySelector('[data-testid="interview-contact-saved"]')).toBeNull();
    expect(host.textContent).toContain('联系方式已清除');
    expect(host.querySelector('[data-testid="interview-contact-block"]')).toBeTruthy();
  });

  it('warns that withdrawing willingness also clears the saved contact', async () => {
    const session = completeSession();
    const host = await renderArchive(session);
    await act(async () => host.querySelector<HTMLButtonElement>('[data-testid="interview-willing-option-no"]')!.click());
    expect(host.textContent).toContain('保存后将撤回「愿意参加访谈」的意愿，并一并清除已留下的联系方式');
    const updated = {
      ...session,
      followUp: { willing: 'no' as const, feedback: PRIVATE_FEEDBACK, submittedAt: date, willingAt: date, feedbackAt: date },
    };
    fakeStore.submitInterviewWilling.mockResolvedValueOnce(updated);
    await act(async () => host.querySelector<HTMLButtonElement>('[data-testid="interview-willing-submit"]')!.click());
    expect(fakeStore.submitInterviewWilling).toHaveBeenCalledWith('private-session', 'no');
    expect(host.querySelector('[data-testid="interview-contact-block"]')).toBeNull();
    expect(host.textContent).toContain('原联系方式已一并清除');
  });
});
