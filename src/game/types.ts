export type DimensionId = 'expectation' | 'concern' | 'trust';

export type ChapterId = 'prologue' | 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'ch6' | 'ending';

export type DirectionId = 'health' | 'agriculture' | 'environment' | 'basic';
export type ProtocolOptionId = 'A' | 'B' | 'C' | 'D';
export type ReauthOptionId = ProtocolOptionId;
export type TrustOptionId = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6';
export type QuestionId =
  | 'Q01' | 'Q02' | 'Q03-1' | 'Q03-2' | 'Q04' | 'Q05'
  | 'Q06-1' | 'Q06-2' | 'Q06-3' | 'Q07' | 'Q08' | 'Q09';

export type CellState = 'idle' | 'talking' | 'thinking' | 'analyzing' | 'alert' | 'complete';

export type Speaker = 'cell' | 'researcher' | 'system';

export type KnowledgeId = 'k01' | 'k02' | 'k03' | 'k04' | 'k05' | 'k06' | 'k07' | 'r01';

export type KnowledgeCategory = 'general' | 'research';

export type OrganelleId = 'nucleus' | 'mitochondrion' | 'membrane';

export type StoryVisual = 'core' | 'invitations' | 'upgrade' | 'permissions' | 'cell' | 'signal' | 'report' | 'prediction' | 'crisis' | 'future' | 'letter';
export type QuestionKind = 'single' | 'allocation' | 'trust' | 'multi' | 'open';

export interface OptionDef {
  id: string;
  label: string;
  title?: string;
  description?: string;
  icon?: string;
}

export interface QuestionDef {
  id: QuestionId;
  number: number;
  chapterId: ChapterId;
  chapterNumber: number;
  title: string;
  kind: QuestionKind;
  dimension: DimensionId;
  secondaryDimensions?: DimensionId[];
  prompt: string;
  options: OptionDef[];
  researchPurpose: string;
}

export interface AnswerRecord {
  questionId: QuestionId;
  optionIds: string[];
  optionLabels: string[];
  answerText: string;
  answerData: Record<string, unknown>;
  skipped: boolean;
  answeredAt: string;
  responseTimeMs: number;
}

export interface ResponseRecord {
  schemaVersion?: 1 | 2;
  id: string;
  sessionId: string;
  participantId: string;
  isDemo: boolean;
  chapterId: string;
  chapterNumber: number;
  chapterTitle: string;
  questionId: QuestionId;
  questionNumber: number;
  questionTitle: string;
  dimension: DimensionId;
  dimensions: DimensionId[];
  optionIds: string[];
  optionLabels: string[];
  answerText: string;
  answerData: Record<string, unknown>;
  trustScore: number | null;
  branch: string;
  completed: boolean;
  answeredAt: string;
  responseTimeMs: number;
  totalElapsedMs: number;
}

export interface BranchState {
  directionId?: DirectionId;
  idealProtocol?: ProtocolOptionId;
  initialProtocol?: ProtocolOptionId;
  reauthChoice?: ReauthOptionId;
}

export interface FollowUpRecord {
  willing: 'yes' | 'no' | 'unsure' | '';
  feedback: string;
  submittedAt: string;
  /** 访谈意愿单独提交的时间 */
  willingAt?: string;
  /** 网站使用体验反馈单独提交的时间 */
  feedbackAt?: string;
  /** 愿意参加访谈后自愿留下的单一联系方式 */
  contact?: string;
  /** 联系方式提交及知情同意的时间 */
  contactAt?: string;
}

export type ScientistId =
  | 'yuan-longping' | 'tu-youyou' | 'qian-xuesen' | 'wu-chien-shiung'
  | 'einstein' | 'curie' | 'darwin' | 'turing';

export type ResearchStyleDimensionId =
  | 'application' | 'exploration' | 'evidence' | 'caution' | 'systems' | 'openness';

export interface ScientistMatchResult {
  scientistId: ScientistId;
  name: string;
  title: string;
  styleTag: string;
  description: string;
  dimensions: { id: ResearchStyleDimensionId; label: string; score: number }[];
}

export interface GameSession {
  id: string;
  participantId: string;
  schemaVersion: 1 | 2;
  optionOrders?: Partial<Record<QuestionId, string[]>>;
  decisionNodeId?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  status: 'in_progress' | 'completed' | 'declined';
  consent: boolean | null;
  currentNodeId: string;
  nodeEnteredAt: number;
  answers: Partial<Record<QuestionId, AnswerRecord>>;
  branch: BranchState;
  cardsSeen?: KnowledgeId[];
  cardsOpened?: KnowledgeId[];
  // v1 only. Kept for lossless export of historical sessions.
  cardsShown?: KnowledgeId[];
  cardsSkipped?: KnowledgeId[];
  followUp?: FollowUpRecord;
}

export interface GameSettings {
  sound: boolean;
  reducedMotion: boolean;
  typewriter: boolean;
}

export interface ScenePreview {
  scanning?: boolean;
  organelle?: OrganelleId | null;
}

export interface DialogueLine {
  speaker: Speaker;
  text: string;
  tone?: 'normal' | 'alert' | 'soft';
}

export interface StoryContext {
  session: GameSession;
  branch: BranchState;
  direction: DirectionContent | null;
  initialProtocol: ProtocolOptionId | null;
  answers: Partial<Record<QuestionId, AnswerRecord>>;
}

export interface StoryNode {
  id: string;
  chapterId: ChapterId;
  kind: 'prologue' | 'explore' | 'narrative' | 'interaction' | 'feedback';
  visual: StoryVisual;
  cellState: CellState;
  cellStatusLabel: string;
  sceneLabel: string;
  dialogue: (ctx: StoryContext) => DialogueLine[];
  knowledgeCards: KnowledgeId[];
  questionId?: QuestionId;
  primaryActionLabel?: string;
  next?: string;
}

export interface ChapterDef {
  id: ChapterId;
  number: number | null;
  code: string;
  title: string;
  subtitle: string;
  objective: string;
}

export interface DirectionContent {
  id: DirectionId;
  optionId: string;
  title: string;
  invitation: string;
  reply: string;
  observation: string;
  unexpectedFinding: string;
  outlook: string;
  example: string;
  icon: string;
}

/** Archive projection excludes free text and follow-up data from sharing surfaces. */
export interface ArchiveProfile {
  sessionId: string;
  participantId: string;
  completedAt: string;
  answeredCount: number;
  totalQuestions: number;
  direction: DirectionContent | null;
  researchTopic: string;
  scientistMatch: ScientistMatchResult;
  initialProtocolLabel: string;
  finalProtocolLabel: string;
  permissionChange: string;
  trustPoints: {
    stageKey: string;
    label: string;
    optionId: TrustOptionId | null;
    score: number | null;
    trustLabel: string;
  }[];
  trustTrend: string;
}
