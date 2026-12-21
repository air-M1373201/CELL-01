import { describe, expect, it } from 'vitest';
import { generateDemoData } from '../services/demoData';
import { computeAdminStats, filterSessions } from '../services/adminStats';
import { DIRECTION_ORDER } from '../data/directions';
import { getQ06PresentationOrder } from '../game/branching';
import type { GameSession } from '../game/types';

const FIXED_NOW = Date.UTC(2026, 11, 20, 6, 0, 0);
const REPORT_IDS = ['basis', 'process', 'limitations', 'human_review', 'validation'];
const TRUST_IDS = ['Q08', 'Q11', 'Q12', 'Q14'] as const;

describe('演示数据生成', () => {
  const { sessions, responses } = generateDemoData(FIXED_NOW);

  it('共 27 个会话：24 完成、2 进行中、1 退出，全部为演示数据且编号唯一', () => {
    expect(sessions).toHaveLength(27);
    const completed = sessions.filter((s) => s.status === 'completed');
    const inProgress = sessions.filter((s) => s.status === 'in_progress');
    const declined = sessions.filter((s) => s.status === 'declined');
    expect(completed).toHaveLength(24);
    expect(inProgress).toHaveLength(2);
    expect(declined).toHaveLength(1);
    expect(inProgress.map((s) => Object.keys(s.answers).length).sort((a, b) => a - b)).toEqual([6, 11]);
    expect(declined[0].consent).toBe(false);
    expect(declined[0].startedAt).toBeNull();
    expect(new Set(sessions.map((s) => s.id)).size).toBe(27);
    expect(new Set(sessions.map((s) => s.participantId)).size).toBe(27);
    sessions.forEach((s) => {
      expect(s.isDemo).toBe(true);
      expect(s.schemaVersion).toBe(1);
    });
    completed.forEach((s) => {
      expect(s.completedAt).toBeTruthy();
      expect(s.startedAt).toBeTruthy();
      expect(Object.keys(s.answers)).toHaveLength(13);
      expect(s.currentNodeId).toBe('__complete__');
      expect(s.consent).toBe(true);
    });
  });

  it('相同基准时间生成结果确定一致', () => {
    const again = generateDemoData(FIXED_NOW);
    expect(JSON.stringify(again)).toBe(JSON.stringify({ sessions, responses }));
  });

  it('作答记录与所有会话的答案一一对应', () => {
    const ids = new Set(sessions.map((s) => s.id));
    expect(new Set(responses.map((r) => r.id)).size).toBe(responses.length);
    expect(responses.every((r) => ids.has(r.sessionId))).toBe(true);
    expect(responses.every((r) => r.isDemo)).toBe(true);
    const answerTotal = sessions.reduce((sum, s) => sum + Object.keys(s.answers).length, 0);
    expect(answerTotal).toBe(24 * 13 + 6 + 11);
    expect(responses).toHaveLength(answerTotal);
    expect(responses).toHaveLength(329);
    expect(responses.some((r) => (['Q03', 'Q09', 'Q10', 'Q13'] as string[]).includes(r.questionId))).toBe(false);
  });

  it('作答内容符合正式题目约束', () => {
    const completed = sessions.filter((s) => s.status === 'completed');
    for (const s of completed) {
      const q02 = s.answers.Q02!.answerData.allocation as Record<string, number>;
      const values = Object.values(q02);
      expect(values).toHaveLength(5);
      expect(values.every((v) => Number.isInteger(v) && v >= 0 && v <= 6)).toBe(true);
      expect(values.reduce((a, b) => a + b, 0)).toBe(6);

      const q06 = s.answers.Q06!;
      expect(q06.optionIds).toHaveLength(2);
      expect(new Set(q06.optionIds).size).toBe(2);
      expect(q06.optionIds.every((id) => REPORT_IDS.includes(id))).toBe(true);
      expect(q06.skipped).toBe(false);
      expect(q06.answerData).toMatchObject({
        selected: q06.optionIds,
        presentationOrder: getQ06PresentationOrder(),
        submitted: true,
        submittedAt: q06.answeredAt,
      });
      const presentation = q06.answerData.presentationOrder as string[];
      expect([...presentation].sort()).toEqual([...REPORT_IDS].sort());
      expect(Number.isFinite(Date.parse(q06.answerData.submittedAt as string))).toBe(true);

      expect(s.answers.Q16!.optionIds).toHaveLength(3);
      expect(new Set(s.answers.Q16!.optionIds).size).toBe(3);
      expect(s.answers.Q16!.optionIds.every((id) => 'ABCDEFG'.includes(id))).toBe(true);

      expect(s.answers.Q08!.optionIds[0]).toMatch(/^T[1-6]$/);
      TRUST_IDS.forEach((qid) => {
        expect(qid in s.answers).toBe(true);
        expect(['T1', 'T2', 'T3', 'T4', 'T5', 'T6']).toContain(s.answers[qid]!.optionIds[0]);
      });
      const answerKeys = Object.keys(s.answers) as string[];
      expect(answerKeys).toHaveLength(13);
      expect(answerKeys).not.toContain('Q03');
      expect(answerKeys).not.toContain('Q09');
      expect(answerKeys).not.toContain('Q10');
      expect(answerKeys).not.toContain('Q13');
      expect(answerKeys).toContain('Q17');
      expect(s.branch.collaborationMode).toBe('assistant');

      expect(['A', 'B', 'C', 'D']).toContain(s.answers.Q15!.optionIds[0]);
      expect(DIRECTION_ORDER).toContain(s.branch.directionId);
      expect(s.branch.directionAssignedBySystem).toBe(false);
      expect(['A', 'B', 'C']).toContain(s.branch.initialProtocol);
      expect(s.answers.Q01!.optionIds[0]).not.toBe('E');
      expect(s.answers.Q04!.optionIds[0]).not.toBe('D');
      const q17 = s.answers.Q17!;
      if (q17.skipped) {
        expect(q17.answerText).toBe('');
      } else {
        expect(q17.answerText.length).toBeGreaterThan(0);
        expect(q17.answerText.length).toBeLessThanOrEqual(500);
      }
    }
  });
});

describe('管理端统计 computeAdminStats', () => {
  const { sessions } = generateDemoData(FIXED_NOW);

  it('总览指标：参与人数、完成人数与完成率、平均用时', () => {
    const stats = computeAdminStats(sessions, 'all');
    expect(stats.filter).toBe('all');
    expect(stats.overview.totalSessions).toBe(27);
    expect(stats.overview.demoSessions).toBe(27);
    expect(stats.overview.formalSessions).toBe(0);
    expect(stats.overview.completed).toBe(24);
    expect(stats.overview.inProgress).toBe(2);
    expect(stats.overview.declined).toBe(1);
    expect(stats.overview.participants).toBe(26);
    expect(stats.overview.completionRate).toBeCloseTo(24 / 26, 10);
    expect(stats.overview.averageDurationMs).not.toBeNull();
    expect(stats.overview.averageDurationMs!).toBeGreaterThan(0);
    expect(stats.overview.totalAnswered).toBe(24 * 12 + 6 + 11);
    expect(stats.overview.totalAnswered).toBe(305);
    expect(stats.overview.lastCompletedAt).toBeTruthy();
    expect(stats.sessions).toHaveLength(27);
    for (let i = 1; i < stats.sessions.length; i += 1) {
      expect(stats.sessions[i - 1].updatedAt >= stats.sessions[i].updatedAt).toBe(true);
    }
  });

  it('12 题 + 1 选填分布统计口径正确（含 Q06 五选二）', () => {
    const stats = computeAdminStats(sessions, 'all');
    expect(stats.questions).toHaveLength(13);
    expect(stats.questions.map((q) => q.questionId)).toEqual([
      'Q01', 'Q02', 'Q04', 'Q05', 'Q06', 'Q07', 'Q08',
      'Q11', 'Q12', 'Q14', 'Q15', 'Q16', 'Q17',
    ]);
    expect(stats.questions.map((q) => q.questionId)).not.toContain('Q03');
    expect(stats.questions.map((q) => q.questionId)).not.toContain('Q09');
    expect(stats.questions.map((q) => q.questionId)).not.toContain('Q10');
    expect(stats.questions.map((q) => q.questionId)).not.toContain('Q13');
    stats.questions.forEach((q) => {
      expect(q.base).toBe(24);
      expect(q.answered).toBe(24);
    });

    const byId = Object.fromEntries(stats.questions.map((q) => [q.questionId, q]));

    const q01 = byId.Q01;
    expect(q01.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(q01.options.reduce((s, o) => s + o.count, 0)).toBe(24);
    expect(q01.options.reduce((s, o) => s + o.ratio, 0)).toBeCloseTo(1, 10);
    expect(q01.extras).toEqual([]);

    const q02 = byId.Q02;
    expect(q02.averagePerOption).toHaveLength(5);
    expect(q02.averagePerOption!.reduce((s, a) => s + a.average, 0)).toBeCloseTo(6, 10);
    expect(q02.averagePerOption!.reduce((s, a) => s + a.share, 0)).toBeCloseTo(1, 10);
    q02.averagePerOption!.forEach((a) => {
      expect(a.average).toBeGreaterThanOrEqual(0);
      expect(a.average).toBeLessThanOrEqual(6);
      expect(a.count).toBeGreaterThanOrEqual(0);
      expect(a.count).toBeLessThanOrEqual(24);
    });

    const q06 = byId.Q06;
    expect(q06.kind).toBe('priority-pair');
    expect(q06.options.map((o) => o.id)).toEqual(REPORT_IDS);
    expect(q06.options.map((o) => o.label)).toEqual(['预测依据', '推理过程', '出错可能', '专业人员审核', '真实实验验证']);
    expect(q06.extras).toHaveLength(0);
    expect(q06.averageSelected).not.toBeNull();
    expect(q06.averageSelected!).toBeCloseTo(2, 10);
    expect(q06.options.reduce((s, o) => s + o.count, 0)).toBe(48);
    expect(q06.options.reduce((s, o) => s + o.ratio, 0)).toBeCloseTo(2, 10);
    q06.options.forEach((o) => {
      expect(o.count).toBeGreaterThanOrEqual(0);
      expect(o.count).toBeLessThanOrEqual(24);
      expect(o.ratio).toBeCloseTo(o.count / 24, 10);
    });
    expect(q06.note).toContain('恰好两项');
    expect(q06.note).toContain('不解释为信任或风险认知的绝对水平');

    const q15 = byId.Q15;
    expect(q15.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(q15.options.reduce((s, o) => s + o.count, 0)).toBe(24);
    expect(q15.extras).toHaveLength(4);
    expect(q15.extras.reduce((s, o) => s + o.count, 0)).toBe(24);

    const q16 = byId.Q16;
    expect(q16.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(q16.options).toHaveLength(7);
    expect(q16.options.reduce((s, o) => s + o.count, 0)).toBe(72);
    expect(q16.options.reduce((s, o) => s + o.ratio, 0)).toBeCloseTo(3, 10);

    TRUST_IDS.forEach((qid) => {
      const q = byId[qid];
      expect(q.kind).toBe('trust');
      expect(q.options.map((o) => o.id)).toEqual(['T1', 'T2', 'T3', 'T4', 'T5']);
      expect(q.extras).toHaveLength(1);
      expect(q.extras[0].id).toBe('T6');
      expect(q.validN + q.extras[0].count).toBe(24);
      expect(q.options.reduce((s, o) => s + o.count, 0)).toBe(q.validN);
      if (q.validN > 0) {
        expect(q.average).not.toBeNull();
        expect(q.average!).toBeGreaterThanOrEqual(0);
        expect(q.average!).toBeLessThanOrEqual(4);
      }
    });

    const q17 = byId.Q17;
    expect(q17.openAnswers).toHaveLength(24);
    expect(q17.extras).toHaveLength(2);
    expect(q17.extras.reduce((s, o) => s + o.count, 0)).toBe(24);
    const written = q17.extras.find((e) => e.id === 'submitted')!.count;
    const skipped = q17.extras.find((e) => e.id === 'skipped')!.count;
    expect(written + skipped).toBe(24);
    expect(q17.openAnswers!.filter((a) => !a.skipped)).toHaveLength(written);
    expect(q17.note).toContain('档案页选填留言');
  });

  it('四轮信任阶段与相邻阶段配对变化', () => {
    const stats = computeAdminStats(sessions, 'all');
    expect(stats.trustStages).toHaveLength(4);
    expect(stats.trustStages.map((s) => s.questionId)).toEqual(['Q08', 'Q11', 'Q12', 'Q14']);
    expect(stats.trustStages.map((s) => s.label)).toEqual(['初始信任', '信任建立', '信任受损', '信任修复']);
    stats.trustStages.forEach((stage) => {
      expect(stage.answered).toBe(24);
      expect(stage.valid + stage.unknown).toBe(24);
      expect(stage.counts).toHaveLength(5);
      expect(stage.counts.reduce((a, b) => a + b, 0)).toBe(stage.valid);
      if (stage.valid > 0) {
        expect(stage.average).not.toBeNull();
        expect(stage.average!).toBeGreaterThanOrEqual(0);
        expect(stage.average!).toBeLessThanOrEqual(4);
      }
    });
    expect(stats.trustTransitions).toHaveLength(3);
    expect(stats.trustTransitions.map((t) => [t.fromLabel, t.toLabel])).toEqual([
      ['初始信任', '信任建立'],
      ['信任建立', '信任受损'],
      ['信任受损', '信任修复'],
    ]);
    stats.trustTransitions.forEach((t) => {
      expect(t.comparable).toBeGreaterThan(0);
      expect(t.comparable).toBeLessThanOrEqual(24);
      expect(t.up + t.same + t.down).toBe(t.comparable);
      expect(t.meanDelta).not.toBeNull();
    });
  });

  it('三大调研维度归属与要点摘要', () => {
    const stats = computeAdminStats(sessions, 'all');
    expect(stats.dimensions.map((d) => d.id)).toEqual(['expectation', 'concern', 'trust']);
    const [expectation, concern, trust] = stats.dimensions;
    expect(expectation.label).toBe('公众期待');
    expect(concern.label).toBe('公众顾虑');
    expect(trust.label).toBe('公众信任');

    expect(expectation.primaryQuestionIds).toEqual(['Q01', 'Q02']);
    expect(concern.primaryQuestionIds).toEqual(['Q04', 'Q05', 'Q07', 'Q16']);
    expect(trust.primaryQuestionIds).toEqual(['Q06', 'Q08', 'Q11', 'Q12', 'Q14', 'Q15']);

    expect(expectation.relatedQuestionIds).toEqual(['Q01', 'Q02']);
    expect(concern.relatedQuestionIds).toEqual(['Q04', 'Q05', 'Q06', 'Q07', 'Q15', 'Q16']);
    expect(trust.relatedQuestionIds).toEqual(['Q04', 'Q05', 'Q06', 'Q08', 'Q11', 'Q12', 'Q14', 'Q15', 'Q16']);
    expect(trust.relatedQuestionIds).not.toContain('Q13');
    expect(trust.relatedQuestionIds).not.toContain('Q17');
    expect(expectation.relatedQuestionIds).not.toContain('Q17');

    expect(trust.trustAverage).not.toBeNull();
    expect(trust.trustAverage!).toBeGreaterThanOrEqual(0);
    expect(trust.trustAverage!).toBeLessThanOrEqual(4);
    expect(expectation.trustAverage).toBeNull();

    stats.dimensions.forEach((d) => {
      expect(d.answeredResponses).toBe(d.primaryQuestionIds.length * 24);
      expect(d.totalResponses).toBe(d.primaryQuestionIds.length * 24);
      expect(d.highlights).toHaveLength(d.primaryQuestionIds.length);
      d.highlights.forEach((h) => {
        expect(h.value.length).toBeGreaterThan(0);
        expect(h.value).not.toBe('暂无数据');
        expect(h.value).not.toContain('NaN');
      });
    });
    expect(trust.highlights.find((h) => h.questionId === 'Q06')!.value).toContain('人均选择 2.0 项');
  });

  it('正式/演示筛选与按编号隔离', () => {
    const mixed: GameSession[] = sessions.map((s, i) =>
      i === 0 ? { ...s, isDemo: false, id: 'FORMAL-001', participantId: 'P-FORMAL01' } : s,
    );
    const all = computeAdminStats(mixed, 'all');
    const formal = computeAdminStats(mixed, 'formal');
    const demo = computeAdminStats(mixed, 'demo');

    expect(all.overview.totalSessions).toBe(27);
    expect(all.overview.formalSessions).toBe(1);
    expect(all.overview.demoSessions).toBe(26);

    expect(formal.overview.totalSessions).toBe(1);
    expect(formal.overview.completed).toBe(1);
    expect(formal.overview.formalSessions).toBe(1);
    expect(formal.overview.demoSessions).toBe(0);
    expect(formal.sessions.map((s) => s.id)).toEqual(['FORMAL-001']);
    formal.questions.forEach((q) => {
      expect(q.base).toBe(1);
      expect(q.answered).toBe(1);
    });
    expect(formal.trustStages).toHaveLength(4);

    expect(demo.overview.totalSessions).toBe(26);
    expect(demo.overview.completed).toBe(23);
    expect(demo.overview.demoSessions).toBe(26);
    expect(demo.overview.formalSessions).toBe(0);
    expect(filterSessions(mixed, 'formal').every((s) => !s.isDemo)).toBe(true);
    expect(filterSessions(mixed, 'demo').every((s) => s.isDemo)).toBe(true);
  });

  it('空数据不产生 NaN 且字段安全', () => {
    const stats = computeAdminStats([], 'all');
    expect(stats.overview.totalSessions).toBe(0);
    expect(stats.overview.participants).toBe(0);
    expect(stats.overview.completionRate).toBe(0);
    expect(stats.overview.averageDurationMs).toBeNull();
    expect(stats.overview.lastCompletedAt).toBeNull();
    expect(stats.overview.totalAnswered).toBe(0);
    expect(stats.questions).toHaveLength(13);
    stats.questions.forEach((q) => {
      expect(q.base).toBe(0);
      expect(q.answered).toBe(0);
      expect(q.average).toBeNull();
      q.options.forEach((o) => {
        expect(o.count).toBe(0);
        expect(o.ratio).toBe(0);
      });
    });
    const q06 = stats.questions.find((q) => q.questionId === 'Q06')!;
    expect(q06.averageSelected).toBeNull();
    expect(q06.options).toHaveLength(5);
    expect(q06.extras).toEqual([]);
    expect(stats.trustStages).toHaveLength(4);
    stats.trustStages.forEach((s) => {
      expect(s.answered).toBe(0);
      expect(s.average).toBeNull();
      expect(s.unknown).toBe(0);
    });
    expect(stats.trustTransitions).toHaveLength(3);
    stats.trustTransitions.forEach((t) => {
      expect(t.comparable).toBe(0);
      expect(t.meanDelta).toBeNull();
    });
    stats.dimensions.forEach((d) => {
      expect(d.answeredResponses).toBe(0);
      expect(d.trustAverage).toBeNull();
      d.highlights.forEach((h) => expect(h.value).toBe('暂无数据'));
    });
    expect(stats.followUp.submitted).toBe(0);
    expect(stats.followUp.feedbacks).toEqual([]);
    expect(JSON.stringify(stats)).not.toContain('NaN');
  });

  it('后续访谈反馈统计与倒序排列', () => {
    const withFollowUps: GameSession[] = sessions.map((s) => {
      if (s.id === sessions[0].id) {
        return {
          ...s,
          followUp: { willing: 'yes', feedback: '愿意参加后续访谈', submittedAt: '2026-12-19T10:00:00.000Z' },
        };
      }
      if (s.id === sessions[1].id) {
        return {
          ...s,
          followUp: { willing: 'unsure', feedback: '', submittedAt: '2026-12-19T12:00:00.000Z' },
        };
      }
      if (s.id === sessions[2].id) {
        return {
          ...s,
          followUp: { willing: '', feedback: '仅文字反馈', submittedAt: '2026-12-19T11:00:00.000Z' },
        };
      }
      return s;
    });
    const stats = computeAdminStats(withFollowUps, 'all');
    expect(stats.followUp.submitted).toBe(3);
    expect(stats.followUp.willingYes).toBe(1);
    expect(stats.followUp.willingUnsure).toBe(1);
    expect(stats.followUp.willingNo).toBe(0);
    expect(stats.followUp.feedbacks.map((f) => f.submittedAt)).toEqual([
      '2026-12-19T12:00:00.000Z',
      '2026-12-19T11:00:00.000Z',
      '2026-12-19T10:00:00.000Z',
    ]);
    expect(stats.followUp.feedbacks[2].participantId).toBe(sessions[0].participantId);
  });
});
