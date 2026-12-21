import { describe, expect, it } from 'vitest';
import { buildArchiveProfile, buildFinalPermissions } from '../game/resultGenerator';
import { getInitialPermissions, getQ06PresentationOrder, getReauthOption } from '../game/branching';
import { REPORT_INFO_ITEMS, TRUST_STAGES } from '../data/questions';
import { makeSession } from './helpers';
import type { BranchState, GameSession } from '../game/types';

describe('结局档案 buildArchiveProfile', () => {
  it('默认会话的档案字段完整且自洽', () => {
    const session = makeSession();
    const profile = buildArchiveProfile(session);

    expect(profile.participantId).toBe(session.participantId);
    expect(profile.sessionId).toBe(session.id);
    expect(profile.completedAt).toBe(session.completedAt);
    expect(profile.completionStatus).toBe('completed');
    expect(profile.answeredCount).toBe(12);
    expect(profile.totalQuestions).toBe(12);
    expect('styleTag' in profile).toBe(false);

    expect(profile.direction?.id).toBe('disease');
    expect(profile.directionAssignedBySystem).toBe(false);
    expect(profile.directionChoiceLabel).toBe('直接选择 → 疾病研究');
    expect(profile.collaborationModeLabel).toBe('助手模式');
    expect(profile.initialProtocolLabel).toBe('分级授权');
    expect(profile.finalPermissions).toEqual({ routine: true, hypothesis: false, plan: false });
    expect(profile.finalPermissionSummary).toBe('分级授权（常规操作自主，重要调整需确认）');
    expect(profile.permissionChanged).toBe(false);
    expect(profile.reauthChoiceLabel).toBe(getReauthOption('A')!.shortLabel);
    expect(profile.reauthChoiceLabel).not.toBe('未记录');

    expect(profile.upgradeAllocation.map((u) => u.label)).toEqual([
      '研究效率',
      '预测可靠性',
      '科学发现能力',
      '信息透明度',
      '易用性',
    ]);
    expect(profile.upgradeAllocation.reduce((s, u) => s + u.points, 0)).toBe(6);
    expect(profile.topUpgradeLabels).toEqual(['预测可靠性']);

    expect(profile.inspectedOrder).toEqual([
      { id: 'basis', label: '预测依据' },
      { id: 'limitations', label: '出错可能' },
    ]);
    expect(profile.reportFocus).toEqual([
      {
        id: 'basis',
        code: 'Q1',
        shortTitle: '预测依据',
        question: '你是根据什么得出这个结果的？',
      },
      {
        id: 'limitations',
        code: 'Q3',
        shortTitle: '出错可能',
        question: '你的预测有没有可能出错？',
      },
    ]);
    const expectedOrder = getQ06PresentationOrder(session.id).map(
      (id) => REPORT_INFO_ITEMS.find((item) => item.id === id)!.shortTitle,
    );
    expect(profile.reportPresentationOrder).toEqual(expectedOrder);
    expect(profile.reportPresentationOrder).toHaveLength(5);

    expect(profile.safeguardLabels).toHaveLength(3);
    profile.safeguardLabels.forEach((label) => expect(label.length).toBeGreaterThan(0));

    expect(profile.trustPoints).toHaveLength(4);
    expect(profile.trustPoints.map((p) => p.stageKey)).toEqual(['initial', 'validated', 'deviation', 'corrected']);
    expect(profile.trustPoints.map((p) => p.label)).toEqual(TRUST_STAGES.map((s) => s.label));
    expect(profile.trustPoints.map((p) => p.shortLabel)).toEqual(TRUST_STAGES.map((s) => s.shortLabel));
    profile.trustPoints.forEach((p) => {
      expect(p.optionId).toBe('T3');
      expect(p.score).toBe(2);
      expect(p.trustLabel).toBe('一般');
    });
    expect(profile.trustChanged).toBe(false);

    expect(profile.expectationPoints.map((p) => p.key)).toEqual(['direction', 'upgrade', 'collaboration']);
    expect(profile.expectationPoints[0].value).toContain('疾病研究');
    expect(profile.expectationPoints[1].value).toBe('预测可靠性');
    expect(profile.expectationPoints[2].value).toBe('助手模式');

    expect(profile.permissionPoints.map((p) => p.key)).toEqual(['initial', 'final', 'reauth']);
    expect(profile.permissionPoints[0].value).toBe('分级授权');
    expect(profile.permissionPoints[1].value).toBe('分级授权（常规操作自主，重要调整需确认）');
    expect(profile.permissionPoints[2].value).toBe(profile.reauthChoiceLabel);

    expect(profile.concernPoints.map((p) => p.key)).toEqual(['incident', 'publish']);
    expect(profile.concernPoints[0].value).toBe(profile.incidentChoiceLabel);
    expect(profile.concernPoints[1].value).toBe(profile.publishChoiceLabel);
    expect(profile.incidentChoiceLabel).not.toBe('未记录');
    expect(profile.publishChoiceLabel).toBe('向公众展示并说明');
    expect(profile.firstInvestigationFocus).toBe('未记录');
    expect(profile.investigationOrder).toEqual([]);

    expect(profile.letterSkipped).toBe(false);
    expect(profile.letterText).toBe('希望未来的科研伙伴始终保持诚实与谨慎。');
    expect(profile.closingMessage).toContain('探索员 P-TEST0001');
    expect(profile.closingMessage).toContain('疾病机制模拟项目');
    expect(profile.closingMessage).toContain('已经封存');
    expect(profile.closingMessage).toContain('分级授权');
    expect(profile.closingMessage).toContain('谢谢你的参与');
  });

  it('Q06 关注重点与首次呈现顺序按作答记录输出', () => {
    const session = makeSession({ q06: ['validation', 'process'] });
    const profile = buildArchiveProfile(session);
    expect(profile.inspectedOrder).toEqual([
      { id: 'validation', label: '独立验证状态' },
      { id: 'process', label: '分析过程' },
    ]);
    expect(profile.reportFocus.map((r) => r.code)).toEqual(['Q5', 'Q2']);
    expect(profile.reportFocus[0].question).toBe('这个结果在真实实验中得到证实了吗？');
    expect(profile.reportPresentationOrder).toEqual(
      getQ06PresentationOrder(session.id).map((id) => REPORT_INFO_ITEMS.find((item) => item.id === id)!.shortTitle),
    );
  });

  it('Q01 选择 E 时标记为系统随机分配', () => {
    const profile = buildArchiveProfile(makeSession({ directionOption: 'E' }));
    expect(profile.directionAssignedBySystem).toBe(true);
    expect(profile.directionChoiceLabel.startsWith('暂无明确偏好，由系统随机分配 → ')).toBe(true);
    expect(profile.directionChoiceLabel).toContain(profile.direction?.title ?? '');
  });

  it('Q01 直接选择时使用直接选择文案与对应方向', () => {
    const profile = buildArchiveProfile(makeSession({ directionOption: 'B' }));
    expect(profile.direction?.id).toBe('drug');
    expect(profile.directionAssignedBySystem).toBe(false);
    expect(profile.directionChoiceLabel).toBe('直接选择 → 药物研发');
  });

  it('信任题选择 T6 时记录为空分并保留原始标签，评分变化反映在 trustChanged', () => {
    const profile = buildArchiveProfile(makeSession({ trust: { Q11: 'T6', Q12: 'T1', Q14: 'T5' } }));
    const byKey = Object.fromEntries(profile.trustPoints.map((p) => [p.stageKey, p]));
    expect(byKey.initial).toMatchObject({ optionId: 'T3', score: 2, trustLabel: '一般' });
    expect(byKey.validated).toMatchObject({ optionId: 'T6', score: null, trustLabel: '信息不足，无法判断' });
    expect(byKey.deviation).toMatchObject({ optionId: 'T1', score: 0, trustLabel: '完全不信任' });
    expect(byKey.corrected).toMatchObject({ optionId: 'T5', score: 4, trustLabel: '非常信任' });
    expect(profile.trustChanged).toBe(true);

    const onlyUnknown = buildArchiveProfile(makeSession({ trust: { Q11: 'T6', Q12: 'T6', Q14: 'T3' } }));
    expect(onlyUnknown.trustChanged).toBe(false);
  });

  it('跳过或尚未填写 Q17 时信件为空且不出现封存文案', () => {
    const skipped = buildArchiveProfile(makeSession({ q17Text: null }));
    expect(skipped.letterSkipped).toBe(true);
    expect(skipped.letterText).toBe('');
    expect(skipped.answeredCount).toBe(12);
    expect(skipped.closingMessage).not.toContain('已经封存');

    const session = makeSession();
    delete session.answers.Q17;
    const omitted = buildArchiveProfile(session);
    expect(omitted.letterSkipped).toBe(false);
    expect(omitted.letterText).toBe('');
    expect(omitted.answeredCount).toBe(12);
    expect(omitted.closingMessage).not.toContain('已经封存');
  });

  it('默认协作方式不再受已移除题目影响，任何分支均为助手模式', () => {
    expect(buildArchiveProfile(makeSession()).collaborationModeLabel).toBe('助手模式');
    const legacy = makeSession();
    legacy.branch = { ...legacy.branch, collaborationMode: undefined };
    const profile = buildArchiveProfile(legacy);
    expect(profile.collaborationModeLabel).toBe('助手模式');
    expect(profile.expectationPoints[2].value).toBe('助手模式');
  });

  it('权限收紧/扩大反映在 permissionChanged 与摘要中', () => {
    const tightened = buildArchiveProfile(makeSession({ protocol: 'C', q15Choice: 'B' }));
    expect(tightened.permissionChanged).toBe(true);
    expect(tightened.finalPermissions).toEqual({ routine: true, hypothesis: true, plan: false });
    expect(tightened.finalPermissionSummary).toContain('已暂停方案调整');

    const unchanged = buildArchiveProfile(makeSession({ protocol: 'C', q15Choice: 'A' }));
    expect(unchanged.permissionChanged).toBe(false);
    expect(unchanged.finalPermissionSummary).toContain('范围授权');

    const manual = buildArchiveProfile(
      makeSession({ protocol: 'B', q15Choice: 'A', q15Final: { routine: false, hypothesis: false, plan: false } }),
    );
    expect(manual.permissionChanged).toBe(true);
    expect(manual.finalPermissions).toEqual({ routine: false, hypothesis: false, plan: false });
  });

  it('buildFinalPermissions 按 final → initial → protocol 顺序回退', () => {
    const final = { routine: true, hypothesis: true, plan: true };
    const initial = { routine: true, hypothesis: false, plan: false };
    const b1: BranchState = { finalPermissions: final, initialPermissions: initial, initialProtocol: 'C' };
    expect(buildFinalPermissions(b1)).toBe(final);
    const b2: BranchState = { initialPermissions: initial, initialProtocol: 'C' };
    expect(buildFinalPermissions(b2)).toBe(initial);
    const b3: BranchState = { initialProtocol: 'B' };
    expect(buildFinalPermissions(b3)).toEqual(getInitialPermissions('B'));
    expect(buildFinalPermissions({})).toBeNull();
  });

  it('空会话不抛错且字段安全回退', () => {
    const empty = {
      ...makeSession(),
      answers: {},
      branch: {},
    } as GameSession;
    const profile = buildArchiveProfile(empty);
    expect(profile.answeredCount).toBe(0);
    expect(profile.totalQuestions).toBe(12);
    expect(profile.direction).toBeNull();
    expect(profile.finalPermissions).toBeNull();
    expect(profile.finalPermissionSummary).toBe('未设置');
    expect(profile.permissionChanged).toBe(false);
    expect(profile.reauthChoiceLabel).toBe('未记录');
    expect(profile.inspectedOrder).toEqual([]);
    expect(profile.reportFocus).toEqual([]);
    expect(profile.reportPresentationOrder).toEqual([]);
    expect(profile.safeguardLabels).toEqual([]);
    expect(profile.topUpgradeLabels).toEqual([]);
    expect(profile.investigationOrder).toEqual([]);
    expect(profile.firstInvestigationFocus).toBe('未记录');
    expect(profile.incidentChoiceLabel).toBe('未记录');
    expect(profile.publishChoiceLabel).toBe('未记录');
    expect(profile.letterSkipped).toBe(false);
    expect(profile.letterText).toBe('');
    expect(profile.initialProtocolLabel).toBe('未签署');
    expect(profile.collaborationModeLabel).toBe('助手模式');
    expect(profile.trustChanged).toBe(false);
    expect(profile.trustPoints).toHaveLength(4);
    profile.trustPoints.forEach((p) => {
      expect(p.optionId).toBeNull();
      expect(p.score).toBeNull();
      expect(p.trustLabel).toBe('未记录');
      expect(p.shortLabel.length).toBeGreaterThan(0);
    });
    expect(profile.expectationPoints.map((p) => p.value)).toEqual(['未记录', '未记录', '助手模式']);
    expect(profile.permissionPoints.map((p) => p.value)).toEqual(['未签署', '未设置', '未记录']);
    profile.concernPoints.forEach((p) => expect(p.value).toBe('未记录'));
    expect(profile.closingMessage).toContain('探索员 P-TEST0001');
    expect(profile.closingMessage).toContain('谢谢你的参与');
    expect(profile.closingMessage).not.toContain('已经封存');
    expect(profile.closingMessage).not.toContain('最初选择了');
  });
});
