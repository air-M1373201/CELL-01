import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { MAIN_QUESTIONS, TRUST_STAGES, UPGRADE_AREAS } from '../data/questions';
import { getQuestionNode } from '../data/story';
import type { GameSession } from '../game/types';
import { computeAdminStats, filterSessions } from '../services/adminStats';
import AdminPage from '../pages/AdminPage';
import { generateDemoData, loadDemoData } from '../services/demoData';
import * as csv from '../services/exportCsv';
import { STORAGE_KEYS } from '../services/storageKeys';
import { surveyService } from '../services/surveyService';

vi.mock('../components/scene/LabEnvironment', () => ({ LabEnvironment: () => null }));
vi.mock('../hooks/useSfx', () => ({ useSfx: () => () => undefined }));
vi.mock('../services/surveyService', () => ({
  adminAccessCode: 'test',
  surveyService: { kind: 'local', saveStep: vi.fn(), listSessions: vi.fn(), listResponses: vi.fn() },
}));

const now = Date.parse('2026-04-05T06:00:00.000Z');
const { sessions, responses } = generateDemoData(now);

describe('新版演示数据', () => {
  it('每次生成相同标记、编号和会话，覆盖完成、进行中和暂不参与', () => {
    expect(generateDemoData(now)).toEqual({ sessions, responses });
    expect(sessions).toHaveLength(27);
    expect(new Set(sessions.map(s => s.id)).size).toBe(27);
    expect(new Set(sessions.map(s => s.participantId)).size).toBe(27);
    expect(sessions.every(s => s.schemaVersion === 2 && s.isDemo)).toBe(true);
    expect(sessions.filter(s => s.status === 'completed')).toHaveLength(24);
    expect(sessions.filter(s => s.status === 'in_progress').map(s => s.currentNodeId))
      .toEqual([getQuestionNode('Q06-1')!.id, 'ch6_end']);
    expect(sessions[26]).toMatchObject({ status: 'declined', consent: false, answers: {} });
  });

  it('作答明细与答案一一对应，保持任务编号、选项、呈现顺序和版本一致', () => {
    expect(responses).toHaveLength(24 * 11 + 6 + 11 + 16);
    expect(new Set(responses.map(r => r.id)).size).toBe(responses.length);
    expect(sessions.reduce((n, s) => n + Object.keys(s.answers).length, 0)).toBe(responses.length);
    for (const r of responses) {
      const s = sessions.find(o => o.id === r.sessionId)!;
      const answer = s.answers[r.questionId]!;
      expect(r).toMatchObject({
        participantId: s.participantId, isDemo: true, schemaVersion: 2, optionIds: answer.optionIds,
        optionLabels: answer.optionLabels, answerData: answer.answerData, answerText: answer.answerText,
      });
    }
  });

  it('严格使用四点分配、两级协议、顾虑互斥项、首问和七选二', () => {
    expect(MAIN_QUESTIONS).toHaveLength(11);
    for (const s of sessions.filter(s => s.status === 'completed')) {
      const a = s.answers;
      expect(MAIN_QUESTIONS.every(q => a[q.id])).toBe(true);
      const points = a.Q02!.answerData.allocation as Record<string, number>;
      expect(Object.keys(points)).toEqual(UPGRADE_AREAS.map(o => o.id));
      expect(Object.values(points).reduce((x, y) => x + y, 0)).toBe(4);
      for (const id of ['Q02', 'Q04', 'Q08'] as const) {
        expect(a[id]!.answerData.presentationOrder).toEqual(s.optionOrders![id]);
      }
      expect(s.optionOrders!.Q04!.at(-1)).toBe('G');
      expect(s.branch.idealProtocol).toBe(a['Q03-1']!.optionIds[0]);
      expect(s.branch.initialProtocol).toBe(a['Q03-2']!.optionIds[0]);
      expect(s.branch.reauthChoice).toBe(a.Q07!.optionIds[0]);
      const concerns = a.Q04!.optionIds;
      expect(concerns.length).toBeGreaterThanOrEqual(1);
      expect(concerns.length).toBeLessThanOrEqual(2);
      if (concerns.includes('G')) expect(concerns).toEqual(['G']);
      const order = a.Q05!.answerData.presentationOrder as string[];
      expect(order[0]).toBe(a.Q05!.optionIds[0]);
      expect([...order].sort()).toEqual(['A', 'B', 'C', 'D']);
      expect(new Set(a.Q08!.optionIds).size).toBe(2);
      expect(a.Q08!.optionIds).toHaveLength(2);
    }
  });
});

describe('研究人员统计', () => {
  const stats = computeAdminStats(sessions, 'demo');

  it('完成率以已同意会话为基数，作答分布保留中途进度', () => {
    expect(stats.overview).toMatchObject({
      participants: 26, completed: 24, inProgress: 2, declined: 1,
      completionRate: 24 / 26, totalAnswered: 24 * 11 + 6 + 11,
    });
    expect(stats.overview.averageDurationMs).toBeGreaterThan(0);
    expect(stats.questions).toHaveLength(12);
    expect(stats.questions.map(q => q.answered)).toEqual([26, 26, 26, 26, 26, 26, 25, 25, 25, 25, 25, 16]);
    expect(stats.dimensions.flatMap(d => d.primaryQuestionIds).sort()).toEqual(MAIN_QUESTIONS.map(q => q.id).sort());
  });

  it('保留并列最高项，顾虑 G 单列，多选比例以本题会话数计算', () => {
    const allocations = stats.questions[1].averagePerOption!;
    expect(allocations).toHaveLength(5);
    expect(allocations.reduce((sum, a) => sum + a.average, 0)).toBeCloseTo(4);
    expect(allocations.reduce((sum, a) => sum + a.top, 0)).toBeGreaterThan(26);
    const concerns = stats.questions.find(q => q.questionId === 'Q04')!;
    expect(concerns.extras).toEqual([expect.objectContaining({ id: 'G', count: 4, ratio: 4 / 26 })]);
    expect(concerns.options).toHaveLength(6);
    const safeguards = stats.questions.find(q => q.questionId === 'Q08')!;
    expect(safeguards.options.reduce((n, o) => n + o.ratio, 0)).toBeCloseTo(2);
  });

  it('三轮分档，双方都有效才比较，同一会话中的 F 不影响其他两轮配对', () => {
    const sample = [['T1', 'T6', 'T4'], ['T4', 'T4', 'T2'], ['T6', 'T3', 'T6']].map((ids, i) => {
      const s = structuredClone(sessions[i]);
      TRUST_STAGES.forEach((stage, j) => {
        const a = s.answers[stage.questionId]!;
        a.optionIds = [ids[j]];
        a.answerData.trustScore = ids[j] === 'T6' ? null : Number(ids[j][1]);
      });
      return s;
    });
    const paired = computeAdminStats(sample, 'all');
    expect(paired.trustStages).toHaveLength(3);
    expect(paired.trustStages[0]).toMatchObject({ counts: [1, 0, 0, 1, 0], valid: 2, average: 2.5, unknown: 1 });
    expect(paired.trustTransitions).toMatchObject([
      { comparable: 1, up: 0, same: 1, down: 0, meanDelta: 0 },
      { comparable: 2, up: 1, same: 0, down: 1, meanDelta: 0.5 },
      { comparable: 1, up: 0, same: 0, down: 1, meanDelta: -2 },
    ]);
  });

  it('理想与初始权限交叉计数，再次授权只与本会话初始权限比较', () => {
    expect(stats.expectationByPermission.comparable).toBe(26);
    expect(stats.expectationByPermission.counts.flat().reduce((n, v) => n + v, 0)).toBe(26);
    const change = stats.permissionChanges;
    expect(change.comparable).toBe(25);
    expect(change.up + change.same + change.down).toBe(25);
    expect(change.counts[1][0]).toBe(sessions.filter(s => s.branch.initialProtocol === 'B' && s.branch.reauthChoice === 'A').length);
  });

  it('留言、跳过、未提交、访谈意愿和体验反馈分开统计', () => {
    expect(stats.questions.at(-1)!.extras.map(o => o.count)).toEqual([8, 8]);
    expect(stats.followUp).toMatchObject({ willingSubmitted: 12, feedbackSubmitted: 12 });
    const times = stats.followUp.feedbacks.map(f => f.submittedAt);
    expect(times).toEqual([...times].sort().reverse());
  });

  it('新旧题本与演示标记分别筛选，旧版同名答案不并入新版统计', () => {
    const legacy: GameSession = { ...sessions[0], id: 'legacy', schemaVersion: 1, isDemo: false };
    const pending: GameSession = { ...sessions[0], id: 'pending', consent: null, status: 'in_progress', isDemo: false };
    const all = [legacy, pending, ...sessions];
    expect(filterSessions(all, 'formal', 1)).toEqual([legacy]);
    expect(filterSessions(all, 'formal', 2)).toEqual([pending]);
    expect(computeAdminStats(all, 'all').overview.participants).toBe(26);
    expect(computeAdminStats(all, 'all', 1).questions).toEqual([]);
    expect(computeAdminStats(all, 'all', 1).trustStages).toEqual([]);
    const empty = computeAdminStats([], 'all');
    expect(empty.overview.completionRate).toBe(0);
    expect(empty.trustStages.every(t => t.average === null)).toBe(true);
    expect(empty.trustTransitions.every(t => t.comparable === 0 && t.meanDelta === null)).toBe(true);
  });
});


describe('研究人员操作', () => {
  it('读取异常时不误报为空，演示写入中断时提示重试', async () => {
    vi.mocked(surveyService.listSessions).mockRejectedValueOnce(new Error('read')).mockResolvedValueOnce([]);
    vi.mocked(surveyService.saveStep).mockRejectedValueOnce(new Error('write'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    sessionStorage.setItem(STORAGE_KEYS.adminUnlocked, '1');
    const host = document.createElement('div');
    const root = createRoot(host);
    try {
      await act(async () => root.render(createElement(MemoryRouter, {
        initialEntries: ['/research-admin'], future: { v7_startTransition: true, v7_relativeSplatPath: true },
      }, createElement(AdminPage))));
      expect(host.querySelector('[role="alert"]')?.textContent).toContain('读取调研数据失败');
      expect(host.textContent).not.toContain('当前范围内暂无数据');
      const load = Array.from(host.querySelectorAll('button')).find(b => b.textContent?.trim() === '载入演示数据')!;
      await act(async () => load.click());
      expect(host.textContent).toContain('演示数据未能全部保存');
      expect(host.textContent).not.toContain('本机已保存');
      expect(host.querySelector('[role="alert"]')).toBeNull();
    } finally {
      await act(async () => root.unmount());
      sessionStorage.removeItem(STORAGE_KEYS.adminUnlocked);
      error.mockRestore();
      vi.unstubAllGlobals();
      vi.clearAllMocks();
    }
  });

  it('演示数据按会话和关联作答一并保存，不逐条拆分写入', async () => {
    const result = await loadDemoData();
    const calls = vi.mocked(surveyService.saveStep).mock.calls;
    expect(result).toEqual({ sessions: sessions.length, responses: responses.length });
    expect(calls).toHaveLength(sessions.length);
    expect(calls.flatMap(([, records]) => records)).toHaveLength(responses.length);
    for (const [s, records] of calls) {
      expect(records).toHaveLength(Object.keys(s.answers).length);
      expect(records.every(r => r.sessionId === s.id && r.isDemo && r.schemaVersion === 2)).toBe(true);
    }
  });

  it('按题本和来源筛选后只读查看档案，返回后保留筛选并限定备份范围', async () => {
    const legacy: GameSession = {
      ...sessions[0], id: 'v1-old', participantId: 'legacy-person', isDemo: false, schemaVersion: 1,
    };
    const oldRecord = { ...responses[0], sessionId: legacy.id, isDemo: false, schemaVersion: undefined };
    vi.mocked(surveyService.listSessions).mockResolvedValue([legacy, sessions[0]]);
    vi.mocked(surveyService.listResponses).mockResolvedValue([oldRecord, responses[0]]);
    const download = vi.spyOn(csv, 'downloadJson').mockImplementation(() => {});
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    sessionStorage.setItem(STORAGE_KEYS.adminUnlocked, '1');
    const host = document.createElement('div');
    const root = createRoot(host);
    function Screen() {
      const location = useLocation();
      const navigate = useNavigate();
      if (location.pathname === '/archive') {
        return createElement('button', { onClick: () => navigate(-1) },
          '返回管理页 ' + location.search + ' ' + String(location.state?.fromAdmin));
      }
      return createElement(AdminPage);
    }
    const button = (label: string) =>
      Array.from(host.querySelectorAll('button')).find(b => b.textContent?.trim().startsWith(label))!;
    const click = async (label: string) => act(async () => button(label).click());
    try {
      await act(async () => root.render(createElement(MemoryRouter, {
        initialEntries: ['/research-admin'], future: { v7_startTransition: true, v7_relativeSplatPath: true },
      }, createElement(Screen))));
      expect(host.textContent).toContain('8 道主线大题');
      expect(host.textContent).toContain('初始权限与再次授权');
      await click('仅正式数据');
      expect(host.textContent).toContain('当前范围内暂无数据');
      await click('旧版题本');
      expect(host.textContent).toContain(legacy.participantId);
      expect(host.textContent).not.toContain('初始权限与再次授权');
      await click('查看档案');
      expect(host.textContent).toContain('?sessionId=v1-old&readonly=1 true');
      await click('返回管理页');
      expect(button('旧版题本').getAttribute('aria-pressed')).toBe('true');
      expect(button('仅正式数据').getAttribute('aria-pressed')).toBe('true');
      await click('JSON 备份');
      expect(download).toHaveBeenCalledWith(expect.stringContaining('formal-v1-'), expect.objectContaining({
        filter: 'formal', schemaVersion: 1, sessions: [legacy], responses: [{ ...oldRecord, schemaVersion: 1 }],
      }));
      await click('锁定');
      expect(sessionStorage.getItem(STORAGE_KEYS.adminUnlocked)).toBeNull();
      expect(host.querySelector('#admin-code')).not.toBeNull();
    } finally {
      await act(async () => root.unmount());
      sessionStorage.removeItem(STORAGE_KEYS.adminUnlocked);
      download.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
