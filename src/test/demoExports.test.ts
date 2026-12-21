import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { createSample, type Workspace } from '../demo/data';
import { Exports } from '../demo/Exports';
import { makeBackup, makeCsv, rowsForExport, type ExportInput } from '../demo/exportData';
import * as downloads from '../services/exportCsv';

function fixture(): ExportInput {
  const sessions = Array.from({ length: 5 }, (_, i) => createSample('2026-03-31T12:00:00Z', i + 1));
  const [first, excluded, partial, declined, live] = sessions;
  partial.status = 'in_progress';
  partial.completedAt = null;
  delete partial.answers.Q09;
  declined.consent = false;
  declined.status = 'declined';
  live.isDemo = false;
  const workspace: Workspace = {
    anchor: '2026-03-31',
    folders: [
      { id: 'campaign', name: '@活动', paused: false, createdAt: '2026-03-01' },
      { id: 'other', name: '范围外', paused: false, createdAt: '2026-03-01' },
    ],
    records: {
      [first.id]: { folderId: 'campaign', note: ' =1+1', tags: ['+标签'], review: 'flagged', favorite: true },
      [excluded.id]: { review: 'excluded', reason: '重复提交' },
      [live.id]: { folderId: 'other', note: '非模拟' },
    },
  };
  first.answers.Q09 = {
    questionId: 'Q09', optionIds: ['OPEN'], optionLabels: ['开放式回答'], skipped: false, answerData: {},
    answerText: '请解释"算法",\n谢谢', answeredAt: first.updatedAt, responseTimeMs: 15000,
  };
  excluded.answers.Q09 = { ...first.answers.Q09, answerText: '', skipped: true };
  return { sessions, workspace, scope: '2026 年 3 月 · 全部活动', mode: 'eligible' };
}

describe('模拟数据导出', () => {
  it('三种口径均拦截正式记录和未同意记录，人工排除只影响纳入分析', () => {
    const { sessions, workspace } = fixture();
    expect(rowsForExport(sessions, workspace, 'eligible')).toEqual(sessions.slice(0, 1));
    expect(rowsForExport(sessions, workspace, 'completed')).toEqual(sessions.slice(0, 2));
    expect(rowsForExport(sessions, workspace, 'consented')).toEqual(sessions.slice(0, 3));
  });

  it('逐卷明细保留各题选项与呈现顺序，保护活动、标签和备注中的公式前缀', () => {
    const input = fixture();
    const text = makeCsv('answers', input);
    for (const key of ['CELL-01 模拟数据', '题本版本', 'Q03-1 选项编号', 'Q03-2 选项编号', 'Q05 报告回答顺序',
      'Q06-3 信心评分', 'Q08 选项呈现顺序', '待复核', "'@活动", "' =1+1", "'+标签"]) {
      expect(text).toContain(key);
    }
    expect(text).not.toContain('非模拟');
    expect(text).not.toContain('重复提交');
    expect(text).toContain(input.sessions[0].answers.Q01!.optionLabels[0]);
    expect(text).toContain(input.sessions[0].optionOrders!.Q08!.join('|'));
  });

  it('公众信件仅输出已提交的文本，并能转义引号、逗号和换行', () => {
    const text = makeCsv('letters', { ...fixture(), mode: 'consented' });
    expect(text).toContain('"请解释""算法"",\n谢谢"');
    expect(text).not.toContain('重复提交');
    expect(text).not.toContain('NEW-0003');
  });

  it('统计按题目单独计算分母，无法判断不计入配对变化', () => {
    const input = fixture();
    const { sessions } = input;
    sessions[0].answers['Q06-2']!.optionIds = ['T6'];
    const text = makeCsv('statistics', input);
    expect(text).toContain('Q06-2,第二组结果,T6,信息不足，无法判断,1,1,100.00');
    expect(text).toContain('Q06-1 × Q06-2,信心变化,,上升,0,0,,');
    expect(text).toContain('Q06,信心恢复,,回到或超过初始水平,0,0,,');
    expect(text).toContain('Q03-2 × Q07,前后授权变化');
    expect(text).not.toMatch(/NaN|Infinity/);
  });

  it('JSON 仅保留当前答卷及实际关联的活动和标注', () => {
    const input = fixture();
    const backup = makeBackup(input);
    expect(backup).toMatchObject({ isDemo: true, count: 1, scope: input.scope, sessions: [input.sessions[0]] });
    expect(backup.folders).toEqual(input.workspace.folders.slice(0, 1));
    expect(Object.keys(backup.records)).toEqual([input.sessions[0].id]);
    expect(backup.records[input.sessions[0].id].note).toBe(' =1+1');
    expect(JSON.stringify(backup)).not.toContain('非模拟');
  });

  it('界面切换口径后下载匹配的文件，没有信件时相应按钮禁用', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.createElement('div');
    const root = createRoot(host);
    const save = vi.spyOn(downloads, 'downloadJson').mockImplementation(() => {});
    const input = fixture();
    try {
      await act(async () => root.render(createElement(Exports, input)));
      const click = async (button: HTMLButtonElement) => act(async () => button.click());
      await click(host.querySelectorAll<HTMLButtonElement>('.ex-options button')[1]);
      await click(host.querySelector<HTMLButtonElement>('[aria-label="下载完整答卷 JSON"]')!);
      expect(save).toHaveBeenCalledWith(expect.stringMatching(/模拟数据-完整答卷-全部同意-.*\.json/), expect.objectContaining({ count: 3 }));
      await act(async () => root.render(createElement(Exports, { ...input, sessions: input.sessions.slice(1) })));
      expect(host.querySelector<HTMLButtonElement>('[aria-label="下载公众信件 CSV"]')!.disabled).toBe(true);
    } finally {
      await act(async () => root.unmount());
      save.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
