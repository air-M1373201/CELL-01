export type DimensionId = 'expectation' | 'concern' | 'trust';

export type ChapterId = 'prologue' | 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'ch6' | 'ending';

export type DirectionId = 'disease' | 'drug' | 'personalized' | 'basic';

export type CollaborationModeId = 'command' | 'assistant' | 'collaborative';

export type ProtocolOptionId = 'A' | 'B' | 'C';

export type ReauthOptionId = 'A' | 'B' | 'C' | 'D';

export type TrustOptionId = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6';

export type QuestionId =
  | 'Q01'
  | 'Q02'
  | 'Q04'
  | 'Q05'
  | 'Q06'
  | 'Q07'
  | 'Q08'
  | 'Q11'
  | 'Q12'
  | 'Q14'
  | 'Q15'
  | 'Q16'
  | 'Q17';

export type CellState = 'idle' | 'talking' | 'thinking' | 'analyzing' | 'alert' | 'complete';

export type Speaker = 'cell' | 'researcher' | 'system';

export type KnowledgeId = 'k01' | 'k02' | 'k03' | 'k04' | 'k05' | 'k06' | 'k07' | 'r01';

export type KnowledgeCategory = 'general' | 'research';

export type PermissionKey = 'routine' | 'hypothesis' | 'plan';

export type PermissionSet = Record<PermissionKey, boolean>;

export type OrganelleId = 'nucleus' | 'mitochondrion' | 'membrane';

export type PredictionChartMode =
  | 'initial'
  | 'explained'
  | 'reviewed'
  | 'validated'
  | 'anomaly'
  | 'corrected';

export type StoryVisual =
  | 'core'
  | 'invitations'
  | 'upgrade'
  | 'link'
  | 'permissions'
  | 'cell'
  | 'signal'
  | 'report'
  | 'showcase'
  | 'prediction'
  | 'crisis'
  | 'future'
  | 'letter';

export type QuestionKind =
  | 'single'
  | 'allocation'
  | 'priority-pair'
  | 'trust'
  | 'permissions-reauth'
  | 'multi3'
  | 'open';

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
  directionAssignedBySystem?: boolean;
  collaborationMode?: CollaborationModeId;
  initialProtocol?: ProtocolOptionId;
  initialPermissions?: PermissionSet;
  publishChoice?: string;
  reauthChoice?: ReauthOptionId;
  finalPermissions?: PermissionSet;
}

export interface FollowUpRecord {
  willing: 'yes' | 'no' | 'unsure' | '';
  feedback: string;
  submittedAt: string;
  /** 访谈意愿单独提交的时间 */
  willingAt?: string;
  /** 网站使用体验反馈单独提交的时间 */
  feedbackAt?: string;
}

export interface GameSession {
  id: string;
  participantId: string;
  schemaVersion: 1;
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
  /** 已处理（已读）的科普卡：自由查阅、自动弹卡点击继续或跳过后写入 */
  cardsSeen?: KnowledgeId[];
  /** 已向参与者展示过的自动科普卡（弹窗实际出现即记录） */
  cardsShown?: KnowledgeId[];
  /** 已完整阅读（点击“继续研究”/“关闭并返回报告”）的科普卡 */
  cardsOpened?: KnowledgeId[];
  /** 被跳过的自动科普卡 */
  cardsSkipped?: KnowledgeId[];
  followUp?: FollowUpRecord;
}

export interface GameSettings {
  sound: boolean;
  reducedMotion: boolean;
  typewriter: boolean;
}

export interface ScenePreview {
  directionId?: DirectionId;
  selectedOptionId?: string | null;
  allocation?: Record<string, number>;
  collaborationMode?: CollaborationModeId;
  protocol?: ProtocolOptionId;
  permissions?: PermissionSet;
  originalPermissions?: PermissionSet;
  organelle?: OrganelleId | null;
  chartMode?: PredictionChartMode;
  trustDraft?: TrustOptionId | null;
  q06Selected?: string[];
  publishState?: string | null;
  safeguardIds?: string[];
  reauthChoice?: ReauthOptionId | null;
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
  directionAssignedBySystem: boolean;
  collaborationMode: CollaborationModeId;
  initialProtocol: ProtocolOptionId | null;
  initialPermissions: PermissionSet | null;
  finalPermissions: PermissionSet | null;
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
  programName: string;
  modelSystem: string;
  axisLabel: string;
  phenomenon: string;
  unexpectedFinding: string;
  preliminaryConclusion: string;
  predictionBasis: string;
  analysisLogic: string;
  modelLimitations: string;
  validationResult: string;
  newEvidenceFinding: string;
  affectedConclusions: string;
  errorCause: string;
  correctionReport: string;
  remainingUncertainty: string;
  displayTitle: string;
}

export interface ArchivePoint {
  key: string;
  label: string;
  value: string;
}

export type CollaborationTagId =
  | 'cautious-verifier'
  | 'open-explorer'
  | 'human-ai-collaborator'
  | 'rational-supervisor'
  | 'innovation-pioneer'
  | 'steady-practitioner';

export interface CollaborationTag {
  id: CollaborationTagId;
  label: string;
  tagline: string;
  description: string;
}

export interface ArchiveProfile {
  participantId: string;
  sessionId: string;
  completedAt: string;
  /** 科研协作人格标签（趣味性总结，非科学人格测评） */
  collaborationTag: CollaborationTag;
  direction: DirectionContent | null;
  directionAssignedBySystem: boolean;
  directionChoiceLabel: string;
  collaborationModeLabel: string;
  initialProtocolLabel: string;
  finalPermissions: PermissionSet | null;
  finalPermissionSummary: string;
  permissionChanged: boolean;
  reauthChoiceLabel: string;
  upgradeAllocation: { id: string; label: string; points: number }[];
  topUpgradeLabels: string[];
  inspectedOrder: { id: string; label: string }[];
  reportFocus: { id: string; code: string; shortTitle: string; question: string }[];
  reportPresentationOrder: string[];
  safeguardLabels: string[];
  trustPoints: {
    stageKey: string;
    label: string;
    shortLabel: string;
    optionId: TrustOptionId | null;
    score: number | null;
    trustLabel: string;
  }[];
  trustChanged: boolean;
  firstInvestigationFocus: string;
  investigationOrder: string[];
  incidentChoiceLabel: string;
  publishChoiceLabel: string;
  expectationPoints: ArchivePoint[];
  permissionPoints: ArchivePoint[];
  concernPoints: ArchivePoint[];
  letterText: string;
  letterSkipped: boolean;
  closingMessage: string;
  completionStatus: 'completed';
  answeredCount: number;
  totalQuestions: number;
}
