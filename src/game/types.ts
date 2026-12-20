export type DimensionId = 'expectation' | 'concern' | 'trust';

export type ChapterId = 'prologue' | 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'ch6' | 'ending';

export type DirectionId = 'disease' | 'drug' | 'personalized' | 'basic';

export type CollaborationModeId = 'command' | 'assistant' | 'collaborative';

export type ProtocolOptionId = 'A' | 'B' | 'C' | 'D';

export type ReauthOptionId = 'A' | 'B' | 'C' | 'D' | 'E';

export type TrustOptionId = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6';

export type QuestionId =
  | 'Q01'
  | 'Q02'
  | 'Q03'
  | 'Q04'
  | 'Q05'
  | 'Q06'
  | 'Q07'
  | 'Q08'
  | 'Q09'
  | 'Q10'
  | 'Q11'
  | 'Q12'
  | 'Q13'
  | 'Q14'
  | 'Q15'
  | 'Q16'
  | 'Q17';

export type CellState = 'idle' | 'talking' | 'thinking' | 'analyzing' | 'alert' | 'complete';

export type Speaker = 'cell' | 'researcher' | 'system';

export type KnowledgeId =
  | 'virtual_cell'
  | 'ai_agent'
  | 'black_box'
  | 'prediction_error'
  | 'human_verification'
  | 'autonomous_iteration';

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
  | 'investigation'
  | 'future'
  | 'letter';

export type QuestionKind =
  | 'single'
  | 'allocation'
  | 'explore-report'
  | 'trust'
  | 'archive-priority'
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
  viewedCount?: number;
  viewedItems?: string[];
  publishState?: string | null;
  letterLength?: number;
  letterSealed?: boolean;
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
  collaborationMode: CollaborationModeId | null;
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

export interface ArchiveProfile {
  participantId: string;
  sessionId: string;
  completedAt: string;
  direction: DirectionContent | null;
  directionAssignedBySystem: boolean;
  directionChoiceLabel: string;
  collaborationModeLabel: string;
  initialProtocolLabel: string;
  finalPermissions: PermissionSet | null;
  finalPermissionSummary: string;
  permissionChanged: boolean;
  upgradeAllocation: { id: string; label: string; points: number }[];
  topUpgradeLabels: string[];
  inspectedOrder: { id: string; label: string }[];
  safeguardLabels: string[];
  trustPoints: { stageKey: string; label: string; optionId: TrustOptionId | null; score: number | null; trustLabel: string }[];
  firstInvestigationFocus: string;
  investigationOrder: string[];
  incidentChoiceLabel: string;
  publishChoiceLabel: string;
  letterText: string;
  letterSkipped: boolean;
  styleTag: {
    id: string;
    label: string;
    description: string;
    icon: string;
  };
  closingMessage: string;
  completionStatus: 'completed';
  answeredCount: number;
  totalQuestions: number;
}
