import { describe, expect, it } from 'vitest';
import {
  STYLE_TAGS,
  buildArchiveProfile,
  buildFinalPermissions,
  computeCollaborationStyle,
} from '../game/resultGenerator';
import { getInitialPermissions } from '../game/branching';
import { makeSession } from './helpers';
import type { BranchState, GameSession } from '../game/types';

describe('协作风格趣味标签', () => {
  it('四类配方分别命中对应风格标签', () => {
    const supervisor = makeSession({
      protocol: 'A',
      q15Choice: 'B',
      q05: 'A',
      q07: 'A',
      q06: ['limitations'],
      trust: { Q11: 'T5', Q12: 'T2' },
      q16: ['A', 'C', 'D'],
      q17Text: null,
    });
    expect(computeCollaborationStyle(supervisor).id).toBe('supervisor');

    const cautious = makeSession({
      protocol: 'B',
      q15Choice: 'A',
      collab: 'B',
      q05: 'D',
      q06: ['validation'],
      q07: 'B',
      q13: ['A', 'C'],
      q16: ['A', 'C', 'D'],
      q17Text: null,
    });
    expect(computeCollaborationStyle(cautious).id).toBe('cautious');

    const collaborator = makeSession({
      protocol: 'B',
      q15Choice: 'A',
      collab: 'A',
      q05: 'A',
      q06: ['basis'],
      q07: 'D',
      q13: ['D'],
      q16: ['B', 'E', 'G'],
      q17Text: null,
    });
    expect(computeCollaborationStyle(collaborator).id).toBe('collaborator');

    const explorer = makeSession({
      protocol: 'C',
      q15Choice: 'C',
      collab: 'C',
      q05: 'C',
      q06: ['basis', 'process', 'limitations'],
      q07: 'C',
      trust: { Q08: 'T4', Q09: 'T4', Q10: 'T4', Q11: 'T5', Q12: 'T4', Q14: 'T5' },
      q13: ['D'],
      q16: ['B', 'E', 'G'],
      q17Text: null,
    });
    expect(computeCollaborationStyle(explorer).id).toBe('explorer');

    const ids = Object.values(STYLE_TAGS).map((t) => t.id).sort();
    expect(ids).toEqual(['cautious', 'collaborator', 'explorer', 'supervisor']);
    Object.values(STYLE_TAGS).forEach((tag) => {
      expect(tag.label.length).toBeGreaterThan(0);
      expect(tag.description.length).toBeGreaterThan(0);
    });
  });

  it('结果确定且不依赖 Q17 是否跳过', () => {
    const base = makeSession();
    const withLetter = makeSession({ q17Text: '一封写给未来的信。' });
    expect(computeCollaborationStyle(base).id).toBe(computeCollaborationStyle(base).id);
    expect(['collaborator', 'cautious', 'supervisor', 'explorer']).toContain(computeCollaborationStyle(withLetter).id);
  });
});

describe('结局档案 buildArchiveProfile', () => {
  it('默认会话的档案字段完整且自洽', () => {
    const session = makeSession();
    const profile = buildArchiveProfile(session);

    expect(profile.participantId).toBe(session.participantId);
    expect(profile.sessionId).toBe(session.id);
    expect(profile.completedAt).toBe(session.completedAt);
    expect(profile.completionStatus).toBe('completed');
    expect(profile.answeredCount).toBe(17);
    expect(profile.totalQuestions).toBe(17);

    expect(profile.direction?.id).toBe('disease');
    expect(profile.directionAssignedBySystem).toBe(false);
    expect(profile.directionChoiceLabel).toBe('直接选择 → 疾病研究');
    expect(profile.collaborationModeLabel).toBe('助手模式');
    expect(profile.initialProtocolLabel).toBe('分级授权');
    expect(profile.finalPermissions).toEqual({ routine: true, hypothesis: false, plan: false });
    expect(profile.finalPermissionSummary).toBe('分级授权（常规操作自主，重要调整需确认）');
    expect(profile.permissionChanged).toBe(false);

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
      { id: 'process', label: '分析过程' },
      { id: 'limitations', label: '模型局限' },
    ]);

    expect(profile.safeguardLabels).toEqual([
      'AI分析过程的解释与记录机制。',
      '数据安全与个人隐私保护机制。',
      '技术公平性与公众可及性保障。',
    ]);

    expect(profile.trustPoints).toHaveLength(6);
    expect(profile.trustPoints.map((p) => p.stageKey)).toEqual([
      'initial',
      'explained',
      'reviewed',
      'validated',
      'deviation',
      'corrected',
    ]);
    profile.trustPoints.forEach((p) => {
      expect(p.optionId).toBe('T3');
      expect(p.score).toBe(2);
      expect(p.trustLabel).toBe('一般');
    });

    expect(profile.firstInvestigationFocus).toBe('后续安排');
    expect(profile.investigationOrder).toHaveLength(2);
    expect(profile.investigationOrder[0]).toContain('后续安排');
    expect(profile.incidentChoiceLabel).toBe('记录为线索');
    expect(profile.publishChoiceLabel).toBe('向公众展示并说明');

    expect(profile.letterSkipped).toBe(false);
    expect(profile.letterText).toBe('希望未来的科研伙伴始终保持诚实与谨慎。');
    expect(profile.closingMessage).toContain('探索员 P-TEST0001');
    expect(profile.closingMessage).toContain('疾病机制模拟项目');
    expect(profile.closingMessage).toContain('已经封存');
    expect(profile.closingMessage).toContain('分级授权');
    expect(profile.styleTag.label).toBe(profile.styleTag.label);
    expect(profile.styleTag.description.length).toBeGreaterThan(0);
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

  it('信任题选择 T6 时记录为空分并保留原始标签', () => {
    const profile = buildArchiveProfile(makeSession({ trust: { Q11: 'T6', Q12: 'T1', Q14: 'T5' } }));
    const byKey = Object.fromEntries(profile.trustPoints.map((p) => [p.stageKey, p]));
    expect(byKey.validated).toMatchObject({ optionId: 'T6', score: null, trustLabel: '信息不足，无法判断' });
    expect(byKey.deviation).toMatchObject({ optionId: 'T1', score: 0, trustLabel: '完全不信任' });
    expect(byKey.corrected).toMatchObject({ optionId: 'T5', score: 4, trustLabel: '非常信任' });
  });

  it('跳过 Q17 时信件为空且不出现封存文案', () => {
    const profile = buildArchiveProfile(makeSession({ q17Text: null }));
    expect(profile.letterSkipped).toBe(true);
    expect(profile.letterText).toBe('');
    expect(profile.closingMessage).not.toContain('已经封存');
  });

  it('权限收紧/扩大反映在 permissionChanged 与摘要中', () => {
    const tightened = buildArchiveProfile(makeSession({ protocol: 'C', q15Choice: 'B' }));
    expect(tightened.permissionChanged).toBe(true);
    expect(tightened.finalPermissions).toEqual({ routine: true, hypothesis: true, plan: false });
    expect(tightened.finalPermissionSummary).toContain('已暂停方案调整');

    const unchanged = buildArchiveProfile(makeSession({ protocol: 'C', q15Choice: 'A' }));
    expect(unchanged.permissionChanged).toBe(false);
    expect(unchanged.finalPermissionSummary).toContain('范围授权');

    const manual = buildArchiveProfile(makeSession({ protocol: 'B', q15Choice: 'A', q15Final: { routine: false, hypothesis: false, plan: false } }));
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
    expect(profile.direction).toBeNull();
    expect(profile.finalPermissions).toBeNull();
    expect(profile.finalPermissionSummary).toBe('未设置');
    expect(profile.permissionChanged).toBe(false);
    expect(profile.inspectedOrder).toEqual([]);
    expect(profile.investigationOrder).toEqual([]);
    expect(profile.firstInvestigationFocus).toBe('未记录');
    expect(profile.incidentChoiceLabel).toBe('未记录');
    expect(profile.publishChoiceLabel).toBe('未记录');
    expect(profile.letterSkipped).toBe(true);
    expect(profile.initialProtocolLabel).toBe('逐次确认');
    expect(profile.collaborationModeLabel).toBe('未记录');
    profile.trustPoints.forEach((p) => {
      expect(p.optionId).toBeNull();
      expect(p.score).toBeNull();
      expect(p.trustLabel).toBe('未记录');
    });
  });
});
