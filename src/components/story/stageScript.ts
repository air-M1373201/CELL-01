import { STORY_NODES } from '../../data/story';
import type { DialogueLine, Speaker, StoryContext, StoryNode } from '../../game/types';
import type { BubbleSpeaker, TailPos } from '../characters/SpeechBubble';
import type { StageCharacter } from '../characters/placements';

export type StageSpeaker = Speaker | 'player';

export interface StageLine {
  speaker: StageSpeaker;
  text: string;
  tone?: DialogueLine['tone'];
  /** 玩家在答题后以对话气泡重述的选择内容（仅用于呈现，不写入数据） */
  echo?: boolean;
}

/** 适合以“玩家说出口”的方式呈现的单选题（观点/方案选择类） */
const ECHO_OPTION_QUESTIONS = ['Q01', 'Q03', 'Q04', 'Q05', 'Q07', 'Q15'];
const ECHO_TRUST_QUESTIONS = ['Q08', 'Q09', 'Q10', 'Q11', 'Q12', 'Q14'];
const ECHO_LETTER_MAX_CHARS = 96;

function buildPlayerEcho(questionId: string, answer: NonNullable<StoryContext['answers'][keyof StoryContext['answers']]>): string | null {
  if (ECHO_OPTION_QUESTIONS.includes(questionId)) {
    return answer.optionLabels[0] ?? null;
  }
  if (ECHO_TRUST_QUESTIONS.includes(questionId)) {
    const label = answer.optionLabels[0];
    return label ? `我的判断：${label}。` : null;
  }
  if (questionId === 'Q17') {
    if (answer.skipped) return null;
    const text = answer.answerText.trim();
    if (!text) return null;
    return text.length > ECHO_LETTER_MAX_CHARS ? `${text.slice(0, ECHO_LETTER_MAX_CHARS).trimEnd()}……` : text;
  }
  return null;
}

/**
 * 在答题后的反馈节点开头，把玩家刚才的选择以玩家对话气泡呈现。
 * 纯展示逻辑：只读取已保存的作答记录，不改变剧情、分支或调研数据。
 */
export function getPlayerEcho(node: StoryNode, ctx: StoryContext): string | null {
  if (node.kind !== 'feedback') return null;
  const index = STORY_NODES.findIndex((n) => n.id === node.id);
  const prev = index > 0 ? STORY_NODES[index - 1] : null;
  const questionId = prev?.questionId;
  if (!questionId) return null;
  const answer = ctx.answers[questionId];
  if (!answer) return null;
  return buildPlayerEcho(questionId, answer);
}

/** 当前节点要在舞台上依次呈现的台词（反馈节点会在开头追加玩家气泡） */
export function getStageLines(node: StoryNode, ctx: StoryContext): StageLine[] {
  const base: StageLine[] = node.dialogue(ctx);
  const echo = getPlayerEcho(node, ctx);
  if (!echo) return base;
  return [{ speaker: 'player', text: echo, tone: 'normal', echo: true }, ...base];
}

/** 根据台词决定当前场景需要出场的角色（玩家始终在场） */
export function getSceneCast(lines: StageLine[]): StageCharacter[] {
  const cast: StageCharacter[] = ['player'];
  if (lines.some((line) => line.speaker === 'cell')) cast.push('cell');
  if (lines.some((line) => line.speaker === 'researcher')) cast.push('researcher');
  return cast;
}

/** 对话气泡位置：桌面端锚定在发言角色头部侧上方，移动端锚定在顶部并带指向角色的尖角 */
export const BUBBLE_POSITION: Record<BubbleSpeaker, string> = {
  player:
    'left-3 top-[4%] max-w-[min(calc(100vw_-_24px),350px)] sm:left-[4%] lg:left-[24%] lg:top-[9%] lg:max-w-[min(30vw,420px)]',
  // w-max + translate 居中：让气泡按内容定宽，同时中心始终对准 CELL-01 的居中站位（桌面 60.4%）
  cell: 'left-1/2 top-[3.5%] w-max max-w-[min(calc(100vw_-_24px),370px)] -translate-x-1/2 lg:left-[60.4%] lg:top-[5%] lg:max-w-[min(27vw,370px)]',
  researcher:
    'right-3 top-[4%] max-w-[min(calc(100vw_-_24px),350px)] sm:right-[8%] lg:left-auto lg:right-[13%] lg:top-[6%] lg:max-w-[min(30vw,420px)]',
};

// CELL-01 独处时位于右侧（移动端右下角），<lg 时气泡右对齐跟随站位；≥lg 仍居中于 CELL-01 上方
const CELL_BUBBLE_SIDE =
  'right-3 top-[3.5%] w-max max-w-[min(calc(100vw_-_24px),370px)] sm:right-[4%] lg:left-[60.4%] lg:right-auto lg:top-[5%] lg:max-w-[min(27vw,370px)] lg:-translate-x-1/2';

export function getBubblePosition(speaker: BubbleSpeaker, cast: StageCharacter[]): string {
  if (speaker === 'cell' && !cast.includes('researcher')) return CELL_BUBBLE_SIDE;
  return BUBBLE_POSITION[speaker];
}

export const BUBBLE_TAILS: Record<BubbleSpeaker, { mobile: TailPos; desktop: TailPos }> = {
  player: { mobile: 'bottom-sm-left', desktop: 'left' },
  cell: { mobile: 'bottom-center', desktop: 'bottom-center' },
  researcher: { mobile: 'bottom-sm-right', desktop: 'right' },
};

/** <lg 时站位随同场角色变化，尾尖需随之平移：CELL-01 独处在右下角、研究员独处在右侧 */
export function getBubbleTails(speaker: BubbleSpeaker, cast: StageCharacter[]): { mobile: TailPos; desktop: TailPos } {
  const tails = BUBBLE_TAILS[speaker];
  const withResearcher = cast.includes('researcher');
  if (speaker === 'cell' && !withResearcher) return { mobile: 'bottom-sm-cell', desktop: tails.desktop };
  if (speaker === 'researcher' && !withResearcher) return { mobile: 'bottom-sm-mid', desktop: tails.desktop };
  return tails;
}

export const NOTICE_POSITION =
  'left-1/2 top-[3.5%] w-[calc(100%_-_24px)] max-w-[420px] -translate-x-1/2 lg:top-[5%] lg:max-w-[480px]';

export const REVEAL_LABEL: Partial<Record<StoryNode['kind'], string>> = {
  prologue: '继续',
  interaction: '继续',
  explore: '开始探索',
};
