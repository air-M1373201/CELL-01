import { describe, expect, it } from 'vitest';
import { SCIENTISTS, SCIENTIST_DIMENSIONS, DIMENSION_ORDER, getScientist } from '../data/scientists';
import {
  buildScientistMatch, matchScientist, scoreResearchStyle, scoreResearchStyleRaw,
} from '../game/scientistMatch';
import type { AnswerRecord, QuestionId, ResearchStyleDimensionId, ScientistId } from '../game/types';

type Fixture = {
  q01: string; q02: Record<string, number>; q031: string; q032: string; q04: string[];
  q05: string; q06: string[]; q07: string; q08: string[]; q09?: string;
};

const AREAS = ['efficiency', 'reliability', 'discovery', 'transparency', 'improvement'] as const;
const alloc = (...pairs: [string, number][]): Record<string, number> =>
  Object.fromEntries(AREAS.map((area) => [area, pairs.find(([key]) => key === area)?.[1] ?? 0]));

const ARCHETYPES: Record<ScientistId, Fixture> = {
  'yuan-longping': {
    q01: 'B', q02: alloc(['efficiency', 1], ['discovery', 2], ['reliability', 1]),
    q031: 'B', q032: 'B', q04: ['A'], q05: 'D', q06: ['T4', 'T4', 'T3'], q07: 'B', q08: ['A', 'B'],
  },
  'tu-youyou': {
    q01: 'A', q02: alloc(['reliability', 2], ['discovery', 2]),
    q031: 'B', q032: 'A', q04: ['A', 'B'], q05: 'D', q06: ['T2', 'T2', 'T2'], q07: 'A', q08: ['B', 'E'],
  },
  'qian-xuesen': {
    q01: 'C', q02: alloc(['efficiency', 2], ['reliability', 1], ['transparency', 1]),
    q031: 'C', q032: 'C', q04: ['F', 'C'], q05: 'B', q06: ['T3', 'T3', 'T4'], q07: 'C', q08: ['F', 'C'],
  },
  'wu-chien-shiung': {
    q01: 'D', q02: alloc(['reliability', 2], ['transparency', 2]),
    q031: 'C', q032: 'A', q04: ['A', 'C'], q05: 'D', q06: ['T2', 'T1', 'T3'], q07: 'A', q08: ['A', 'B'],
  },
  einstein: {
    q01: 'D', q02: alloc(['discovery', 3], ['transparency', 1]),
    q031: 'C', q032: 'D', q04: ['G'], q05: 'B', q06: ['T4', 'T4', 'T3'], q07: 'D', q08: ['F', 'G'],
  },
  curie: {
    q01: 'D', q02: alloc(['discovery', 2], ['reliability', 2]),
    q031: 'D', q032: 'B', q04: ['B'], q05: 'D', q06: ['T3', 'T2', 'T3'], q07: 'B', q08: ['B', 'E'],
  },
  darwin: {
    q01: 'D', q02: alloc(['reliability', 2], ['discovery', 1], ['transparency', 1]),
    q031: 'C', q032: 'B', q04: ['B', 'F'], q05: 'B', q06: ['T3', 'T2', 'T2'], q07: 'B', q08: ['A', 'F'],
  },
  turing: {
    q01: 'B', q02: alloc(['efficiency', 1], ['discovery', 2], ['improvement', 1]),
    q031: 'D', q032: 'D', q04: ['G'], q05: 'B', q06: ['T4', 'T4', 'T5'], q07: 'D', q08: ['G', 'C'],
  },
};

function record(optionIds: string[], answerData: Record<string, unknown> = {}): AnswerRecord {
  return {
    questionId: 'Q01', optionIds, optionLabels: [], answerText: '', answerData, skipped: false,
    answeredAt: '2026-12-21T00:00:00.000Z', responseTimeMs: 1000,
  };
}

function answersOf(fixture: Fixture): Partial<Record<QuestionId, AnswerRecord>> {
  return {
    Q01: record([fixture.q01]),
    Q02: record([], { allocation: fixture.q02 }),
    'Q03-1': record([fixture.q031]),
    'Q03-2': record([fixture.q032]),
    Q04: record(fixture.q04),
    Q05: record([fixture.q05]),
    'Q06-1': record([fixture.q06[0]]),
    'Q06-2': record([fixture.q06[1]]),
    'Q06-3': record([fixture.q06[2]]),
    Q07: record([fixture.q07]),
    Q08: record(fixture.q08),
    ...(fixture.q09 ? { Q09: { ...record([]), answerText: fixture.q09 } } : {}),
  };
}

const DIM_ORDER: ResearchStyleDimensionId[] = ['application', 'exploration', 'evidence', 'caution', 'systems', 'openness'];

describe('research style catalog', () => {
  it('offers eight named scientists with the agreed titles and style tags', () => {
    expect(SCIENTISTS).toHaveLength(8);
    expect(SCIENTISTS.map((item) => [item.id, item.name, item.title, item.styleTag])).toEqual([
      ['yuan-longping', '袁隆平', '杂交水稻之父', '务实的创新实践者'],
      ['tu-youyou', '屠呦呦', '青蒿素发现者之一', '执着的实证探索者'],
      ['qian-xuesen', '钱学森', '中国航天事业奠基人之一', '全局的系统思考者'],
      ['wu-chien-shiung', '吴健雄', '物理学第一夫人', '严谨的证据审查者'],
      ['einstein', '爱因斯坦', '相对论创立者', '大胆的理论探索者'],
      ['curie', '居里夫人', '两届诺贝尔奖得主', '坚定的未知探索者'],
      ['darwin', '达尔文', '进化论奠基人之一', '审慎的规律发现者'],
      ['turing', '图灵', '计算机科学之父', '前瞻的技术创新者'],
    ]);
    expect(SCIENTIST_DIMENSIONS.map((dim) => [dim.id, dim.label])).toEqual([
      ['application', '应用导向'], ['exploration', '创新探索'], ['evidence', '实证意识'],
      ['caution', '审慎判断'], ['systems', '系统思维'], ['openness', '技术开放'],
    ]);
    expect(DIMENSION_ORDER).toEqual(DIM_ORDER);
  });

  it('keeps descriptions concrete and roughly 100 characters without empty praise piles', () => {
    for (const scientist of SCIENTISTS) {
      expect(scientist.description.length).toBeGreaterThanOrEqual(80);
      expect(scientist.description.length).toBeLessThanOrEqual(125);
      expect(scientist.portrait.file).toMatch(/\.(png|jpg)$/);
      expect(scientist.portrait.sourceUrl).toContain('commons.wikimedia.org/wiki/File:');
      expect(scientist.portrait.licenseUrl).toMatch(/^https:\/\//);
      expect(() => getScientist(scientist.id)).not.toThrow();
    }
  });
});

describe('local six-dimension scoring', () => {
  it('sums every mainline answer by the published dimension weights', () => {
    expect(scoreResearchStyleRaw(answersOf(ARCHETYPES['yuan-longping']))).toEqual({
      application: 11, exploration: 6, evidence: 13, caution: 7, systems: 4, openness: 4,
    });
    expect(scoreResearchStyleRaw(answersOf(ARCHETYPES['wu-chien-shiung']))).toEqual({
      application: 0, exploration: 4, evidence: 22, caution: 20, systems: 6, openness: 1,
    });
    expect(scoreResearchStyleRaw(answersOf(ARCHETYPES.einstein)).openness).toBeCloseTo(15, 10);
    expect(scoreResearchStyleRaw(answersOf(ARCHETYPES.turing))).toEqual({
      application: 8, exploration: 11, evidence: 5, caution: 1, systems: 7, openness: 21,
    });
  });

  it('normalizes user scores into 0..1 instead of copying the scientist preset profile', () => {
    const turing = buildScientistMatch(answersOf(ARCHETYPES.turing));
    expect(turing.scientistId).toBe('turing');
    expect(turing.dimensions).toEqual(SCIENTIST_DIMENSIONS.map((dim) => ({
      id: dim.id,
      label: dim.label,
      score: Math.round(scoreResearchStyle(answersOf(ARCHETYPES.turing))[dim.id] * 1000) / 1000,
    })));
    const preset = getScientist('turing').profile;
    const differs = turing.dimensions.filter((dim) => Math.abs(dim.score - preset[dim.id]) > 0.05);
    expect(differs.length).toBeGreaterThanOrEqual(3);

    const yuan = buildScientistMatch(answersOf(ARCHETYPES['yuan-longping']));
    const wu = buildScientistMatch(answersOf(ARCHETYPES['wu-chien-shiung']));
    expect(yuan.scientistId).toBe('yuan-longping');
    expect(wu.scientistId).toBe('wu-chien-shiung');
    expect(yuan.dimensions.map((dim) => dim.score)).not.toEqual(wu.dimensions.map((dim) => dim.score));
    expect(yuan.dimensions.map((dim) => dim.id)).toEqual(DIM_ORDER);
  });

  it('matches each of the eight archetypes to its own scientist', () => {
    const matched = Object.fromEntries(
      Object.entries(ARCHETYPES).map(([id, fixture]) => [id, matchScientist(answersOf(fixture)).scientist.id]),
    );
    expect(matched).toEqual(Object.fromEntries(Object.keys(ARCHETYPES).map((id) => [id, id])));
  });

  it('ignores Q09 and unknown or missing answers, and never mutates input', () => {
    const baseAnswers = answersOf(ARCHETYPES.curie);
    const withLetter = answersOf({ ...ARCHETYPES.curie, q09: 'PRIVATE-LETTER' });
    expect(matchScientist(withLetter)).toEqual(matchScientist(baseAnswers));
    expect(buildScientistMatch(withLetter)).toEqual(buildScientistMatch(baseAnswers));

    const snapshot = JSON.stringify(baseAnswers);
    matchScientist(baseAnswers);
    expect(JSON.stringify(baseAnswers)).toBe(snapshot);

    expect(() => matchScientist({})).not.toThrow();
    expect(Object.values(scoreResearchStyle({}))).toEqual([0, 0, 0, 0, 0, 0]);
    expect(() => matchScientist({ Q01: record(['Z']), Q02: record([], { allocation: { unknown: 4, efficiency: -2 } }) })).not.toThrow();
    expect(scoreResearchStyle({ Q02: record([], { allocation: { unknown: 4, efficiency: -2 } }) })).toEqual(
      scoreResearchStyle({}),
    );
  });

  it('is deterministic for repeated calls', () => {
    const answers = answersOf(ARCHETYPES.darwin);
    const first = matchScientist(answers);
    const second = matchScientist(answers);
    expect(second.scientist.id).toBe(first.scientist.id);
    expect(second.scores).toEqual(first.scores);
  });
});

describe('match distribution', () => {
  function lcg(seed: number) {
    let state = seed >>> 0;
    return () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function sampleUniform(rand: () => number) {
    const pick = <T,>(items: T[]): T => items[Math.floor(rand() * items.length)];
    const letters = ['A', 'B', 'C', 'D'];
    const scale = ['A', 'B', 'C', 'D', 'E', 'F'];
    const q04: string[][] = [['G'], ...scale.map((x) => [x])];
    for (let i = 0; i < scale.length; i += 1) {
      for (let j = i + 1; j < scale.length; j += 1) q04.push([scale[i], scale[j]]);
    }
    const q08Pool = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    const q08: string[][] = [];
    for (let i = 0; i < q08Pool.length; i += 1) {
      for (let j = i + 1; j < q08Pool.length; j += 1) q08.push([q08Pool[i], q08Pool[j]]);
    }
    const allocation: Record<string, number> = Object.fromEntries(AREAS.map((area) => [area, 0]));
    for (let i = 0; i < 4; i += 1) allocation[pick([...AREAS])] += 1;
    return answersOf({
      q01: pick(letters), q02: allocation, q031: pick(letters), q032: pick(letters),
      q04: pick(q04), q05: pick(letters),
      q06: [pick(['T1', 'T2', 'T3', 'T4', 'T5', 'T6']), pick(['T1', 'T2', 'T3', 'T4', 'T5', 'T6']), pick(['T1', 'T2', 'T3', 'T4', 'T5', 'T6'])],
      q07: pick(letters), q08: pick(q08),
    });
  }

  it('spreads a uniform answer sample across all eight results with no dominant scientist', () => {
    const N = 30000;
    const rand = lcg(20261221);
    const counts = Object.fromEntries(SCIENTISTS.map((item) => [item.id, 0])) as Record<ScientistId, number>;
    for (let i = 0; i < N; i += 1) {
      counts[matchScientist(sampleUniform(rand)).scientist.id] += 1;
    }
    const shares = Object.fromEntries(
      Object.entries(counts).map(([id, count]) => [id, count / N]),
    ) as Record<ScientistId, number>;
    for (const scientist of SCIENTISTS) {
      expect(shares[scientist.id], `${scientist.name} share`).toBeGreaterThan(0.05);
      expect(shares[scientist.id], `${scientist.name} share`).toBeLessThan(0.20);
    }
  });
});
