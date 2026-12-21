import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Analysis } from '../demo/Analysis';
import { createSample, type Workspace } from '../demo/data';
import { distribution, matrix, pointSummary, presets, recoveryType, trustSummary, variables } from '../demo/metrics';
import { TRUST_STAGES } from '../data/questions';

function sample(id = 1) {
  return createSample('2026-04-01T12:00:00.000Z', id);
}

const workspace: Workspace = {
  anchor: '2026-04-01', records: { 'NEW-0001': { folderId: 'school' } },
  folders: [{ id: 'school', name: '校园科学节', paused: false, createdAt: '2026-03-01' }],
};

const variable = (key: string) => variables.find(v => v.id === key)!;

describe('研究视图统计口径', () => {
  it('仅使用传入的会话，四点投入支持并列和完整的零点分布', () => {
    const s = sample();
    s.answers.Q02!.answerData.allocation = { efficiency: 2, improvement: 2 };
    const data = pointSummary([s]);
    expect(data.n).toBe(1);
    expect(data.items[0]).toMatchObject({ top: 1, sum: 2, mean: 2, share: 0.5 });
    expect(data.items[1].counts).toEqual([1, 0, 0, 0, 0]);
    expect(data.items.map(a => a.top)).toEqual([1, 0, 0, 0, 1]);
    expect(variable('Q02').values(s)).toEqual(['efficiency', 'improvement']);
    expect(variable('improvement').values(s)).toEqual(['2']);
  });

  it('多选共现以配对会话为分母，每个选项在一份作答中只计算一次', () => {
    const [a, b] = [sample(1), sample(2)];
    a.answers.Q04!.optionIds = ['A', 'C'];
    a.answers.Q08!.optionIds = ['B', 'D'];
    b.answers.Q04!.optionIds = ['G'];
    b.answers.Q08!.optionIds = ['A', 'B'];
    const pairs = matrix([a, b], variable('Q04'), variable('Q08'));
    expect(pairs.n).toBe(2);
    expect(pairs.columns[1].count).toBe(2);
    expect(pairs.counts.flat().reduce((sum, x) => sum + x, 0)).toBe(6);
    expect(pairs.counts[6]).toEqual([1, 1, 0, 0, 0, 0, 0]);
    expect(distribution([a, b], 'Q04').items[6].count).toBe(1);
    delete b.answers.Q04;
    expect(matrix([a, b], variable('Q04'), variable('Q08')).n).toBe(1);
  });

  it('恢复率仅统计第二轮下降且三轮有效者，两轮比较独立排除无法判断', () => {
    const rows = [[4,2,4], [4,2,5], [4,2,3], [4,2,2], [4,2,1], [4,4,5], [4,6,5], [4,2,6]];
    const sessions = rows.map((scores, i) => {
      const session = sample(i + 1);
      TRUST_STAGES.forEach((stage, j) => {
        const a = session.answers[stage.questionId]!;
        a.optionIds = ['T' + scores[j]];
        a.answerData.trustScore = scores[j] === 6 ? null : scores[j];
      });
      return session;
    });
    expect(sessions.map(recoveryType)).toEqual(['full', 'above', 'partial', 'flat', 'lower', 'other', 'unknown', 'unknown']);
    const stats = trustSummary(sessions);
    expect(stats).toMatchObject({ valid: 6, dropped: 5, recovered: 2 });
    expect(stats.pairs.map(p => p.n)).toEqual([7, 6, 7]);
    expect(stats.pairs[1]).toMatchObject({ up: 4, same: 1, down: 1 });
    expect(stats.stages[1]).toMatchObject({ n: 8, valid: 7, unknown: 1 });
    expect(stats.stages[1].mean).toBeCloseTo(16 / 7);
    expect(variables.find(v => v.id === 'rebound')!.values(sessions[6])).toEqual(['unknown']);
  });

  it('所有预设都使用有效的成对分组，三轮无法判断单列', () => {
    const sessions = Array.from({ length: 10 }, (_, index) => sample(index + 1));
    expect(presets).toHaveLength(12);
    for (const [, row, column] of presets) {
      expect(matrix(sessions, variable(row), variable(column)).n).toBe(sessions.length);
    }
  });

  it('空范围、无可比较评分和无下降时图表不捏造零分', () => {
    const row = sample();
    for (const t of TRUST_STAGES) row.answers[t.questionId]!.optionIds = ['T6'];
    expect(trustSummary([row]).stages.every(s => s.mean === null)).toBe(true);
    for (const page of ['expectation', 'concern', 'trust', 'cross'] as const) {
      const render = (sessions: typeof row[]) => renderToStaticMarkup(createElement(Analysis, { page, sessions, workspace }));
      expect(render([])).toContain('没有可分析');
      const html = render([row]);
      expect(html).not.toMatch(/NaN|Infinity/);
      if (page === 'trust') expect(html).not.toContain('class="ax-marker"');
    }
  });

  it('可切换预设、统计方式、活动分组和交叉表方向', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.createElement('div');
    const root = createRoot(host);
    try {
      await act(async () => root.render(createElement(Analysis, { page: 'cross', sessions: [sample(), sample(2)], workspace })));
      const click = async (label: string) => act(async () => {
        Array.from(host.querySelectorAll('button')).find(b => b.textContent?.trim() === label || b.getAttribute('aria-label') === label)!.click();
      });
      await click('顾虑与保障');
      await click('行占比');
      expect(host.querySelector('table')!.querySelector('td button')!.textContent).toMatch(/%|—/);
      const row = host.querySelector<HTMLSelectElement>('.ax-axes select')!;
      await act(async () => {
        row.value = 'activity';
        row.dispatchEvent(new Event('change', { bubbles: true }));
      });
      expect(host.querySelector('tbody')!.textContent).toContain('校园科学节');
      await click('交换行列');
      expect(host.querySelector('thead')!.textContent).toContain('未分类');
      expect(host.querySelector('thead')!.textContent).toContain('校园科学节');
    } finally {
      await act(async () => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
