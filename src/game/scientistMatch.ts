import {
  DIMENSION_ORDER, SCIENTIST_DIMENSIONS, SCIENTISTS, type ScientistProfile,
} from '../data/scientists';
import type {
  AnswerRecord, GameSession, QuestionId, ResearchStyleDimensionId, ScientistMatchResult,
} from './types';

export type DimensionVector = Record<ResearchStyleDimensionId, number>;
type PartialVector = Partial<DimensionVector>;
type AnswerMap = Partial<Record<QuestionId, AnswerRecord>>;

const ZERO: DimensionVector = {
  application: 0, exploration: 0, evidence: 0, caution: 0, systems: 0, openness: 0,
};

// Each rule is derived from the current mainline options (Q09 is optional and excluded).
const Q01_WEIGHTS: Record<string, PartialVector> = {
  A: { application: 3, caution: 1 },
  B: { application: 3, evidence: 1 },
  C: { application: 2, systems: 2, exploration: 1 },
  D: { exploration: 3, systems: 1, evidence: 1 },
};

const Q02_WEIGHTS: Record<string, PartialVector> = {
  efficiency: { application: 2, systems: 1 },
  reliability: { evidence: 2, caution: 1 },
  discovery: { exploration: 3 },
  transparency: { evidence: 1, systems: 1, caution: 1 },
  improvement: { openness: 2, evidence: 1 },
};

const Q03_1_WEIGHTS: Record<string, PartialVector> = {
  A: { caution: 3, application: 1 },
  B: { application: 2, systems: 1, caution: 1 },
  C: { systems: 3, exploration: 1, openness: 1 },
  D: { exploration: 2, openness: 2, systems: 1 },
};

const AUTHORIZATION_WEIGHTS: Record<string, PartialVector> = {
  A: { caution: 3, evidence: 1 },
  B: { caution: 1, systems: 1, application: 1 },
  C: { systems: 2, caution: 1, application: 1 },
  D: { openness: 3, exploration: 1 },
};

const Q04_WEIGHTS: Record<string, PartialVector> = {
  A: { evidence: 2, caution: 1 },
  B: { evidence: 2, caution: 1 },
  C: { evidence: 1, caution: 2 },
  D: { caution: 3 },
  E: { caution: 2, evidence: 1 },
  F: { systems: 2, caution: 2 },
  G: { openness: 2, exploration: 1 },
};

const Q05_WEIGHTS: Record<string, PartialVector> = {
  A: { evidence: 3 },
  B: { systems: 2, evidence: 1 },
  C: { caution: 2, evidence: 2 },
  D: { evidence: 3, caution: 1 },
};

const Q06_WEIGHTS: Record<string, PartialVector> = {
  T1: { caution: 3, evidence: 1 },
  T2: { caution: 2, evidence: 1 },
  T3: {},
  T4: { openness: 2, application: 1 },
  T5: { openness: 3, application: 1 },
  T6: { evidence: 2, caution: 2 },
};

const Q08_WEIGHTS: Record<string, PartialVector> = {
  A: { evidence: 3 },
  B: { evidence: 2, caution: 1 },
  C: { evidence: 1, systems: 1, caution: 1 },
  D: { caution: 3 },
  E: { caution: 2, evidence: 1 },
  F: { systems: 3, caution: 1 },
  G: { systems: 2, openness: 2, evidence: 1 },
};

const MAX_RAW: DimensionVector = {
  application: 18, exploration: 20, evidence: 29, caution: 35, systems: 22, openness: 29,
};

// Expected value and standard deviation of normalized scores under uniform random valid answers.
// Calibrated once by exact enumeration of each question's answer space, then kept constant.
const CALIBRATION_MEAN: DimensionVector = {
  application: 0.35277777777777775,
  exploration: 0.2347727272727273,
  evidence: 0.42662337662337657,
  caution: 0.4253061224489796,
  systems: 0.3572609208972845,
  openness: 0.24180474697716078,
};

const CALIBRATION_STD: DimensionVector = {
  application: 0.14901079862545494,
  exploration: 0.16767444967668796,
  evidence: 0.1046097139616363,
  caution: 0.10677686998315267,
  systems: 0.13128601014993527,
  openness: 0.12579850504645484,
};

function addWeight(raw: DimensionVector, weights: PartialVector | undefined, multiplier = 1): void {
  if (!weights || multiplier <= 0) return;
  for (const dim of DIMENSION_ORDER) raw[dim] += (weights[dim] ?? 0) * multiplier;
}

function firstOption(answers: AnswerMap, questionId: QuestionId): string | undefined {
  return answers[questionId]?.optionIds[0];
}

function addSelected(raw: DimensionVector, answers: AnswerMap, questionId: QuestionId, table: Record<string, PartialVector>): void {
  for (const id of answers[questionId]?.optionIds ?? []) addWeight(raw, table[id]);
}

/** Raw weighted scores from the current answers. Q09 and any other optional text are ignored. */
export function scoreResearchStyleRaw(answers: AnswerMap): DimensionVector {
  const raw: DimensionVector = { ...ZERO };

  addWeight(raw, Q01_WEIGHTS[firstOption(answers, 'Q01') ?? '']);

  const allocation = answers.Q02?.answerData?.allocation;
  if (allocation && typeof allocation === 'object') {
    for (const [area, points] of Object.entries(allocation as Record<string, unknown>)) {
      if (typeof points === 'number' && Number.isFinite(points) && points > 0) {
        addWeight(raw, Q02_WEIGHTS[area], points);
      }
    }
  }

  addWeight(raw, Q03_1_WEIGHTS[firstOption(answers, 'Q03-1') ?? '']);
  addWeight(raw, AUTHORIZATION_WEIGHTS[firstOption(answers, 'Q03-2') ?? '']);
  addSelected(raw, answers, 'Q04', Q04_WEIGHTS);
  addWeight(raw, Q05_WEIGHTS[firstOption(answers, 'Q05') ?? '']);
  for (const id of ['Q06-1', 'Q06-2', 'Q06-3'] as const) {
    addWeight(raw, Q06_WEIGHTS[firstOption(answers, id) ?? '']);
  }
  addWeight(raw, AUTHORIZATION_WEIGHTS[firstOption(answers, 'Q07') ?? '']);
  addSelected(raw, answers, 'Q08', Q08_WEIGHTS);

  return raw;
}

/** Normalized 0..1 user scores; these are what the radar chart plots. */
export function scoreResearchStyle(answers: AnswerMap): DimensionVector {
  const raw = scoreResearchStyleRaw(answers);
  const normalized = { ...ZERO };
  for (const dim of DIMENSION_ORDER) {
    normalized[dim] = Math.min(1, Math.max(0, raw[dim] / MAX_RAW[dim]));
  }
  return normalized;
}

function standardize(scores: DimensionVector): DimensionVector {
  const z = { ...ZERO };
  for (const dim of DIMENSION_ORDER) {
    z[dim] = (scores[dim] - CALIBRATION_MEAN[dim]) / CALIBRATION_STD[dim];
  }
  return z;
}

function profileZ(profile: ScientistProfile): DimensionVector {
  const z = { ...ZERO };
  for (const dim of DIMENSION_ORDER) {
    z[dim] = (profile.profile[dim] - CALIBRATION_MEAN[dim]) / CALIBRATION_STD[dim];
  }
  return z;
}

const PROFILE_Z: { scientist: ScientistProfile; z: DimensionVector }[] = SCIENTISTS.map((scientist) => ({
  scientist,
  z: profileZ(scientist),
}));

/**
 * Deterministic local matching: nearest scientist profile in standardized six-dimension space.
 * No network calls, randomness or AI model APIs are involved.
 */
export function matchScientist(answers: AnswerMap): { scientist: ScientistProfile; scores: DimensionVector } {
  const scores = scoreResearchStyle(answers);
  const z = standardize(scores);
  let best = PROFILE_Z[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of PROFILE_Z) {
    let distance = 0;
    for (const dim of DIMENSION_ORDER) {
      const delta = z[dim] - candidate.z[dim];
      distance += delta * delta;
    }
    if (distance < bestDistance - 1e-12) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return { scientist: best.scientist, scores };
}

/** Archive-ready result: one matched scientist plus the user's actual normalized radar scores. */
export function buildScientistMatch(answers: AnswerMap): ScientistMatchResult {
  const { scientist, scores } = matchScientist(answers);
  return {
    scientistId: scientist.id,
    name: scientist.name,
    title: scientist.title,
    styleTag: scientist.styleTag,
    description: scientist.description,
    dimensions: SCIENTIST_DIMENSIONS.map((dim) => ({
      id: dim.id,
      label: dim.label,
      score: Math.round(scores[dim.id] * 1000) / 1000,
    })),
  };
}

export function matchScientistForSession(session: Pick<GameSession, 'answers'>): ScientistMatchResult {
  return buildScientistMatch(session.answers);
}
