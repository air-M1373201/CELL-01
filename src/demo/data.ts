import { MAIN_QUESTIONS, UPGRADE_AREAS, UPGRADE_TOTAL_POINTS } from '../data/questions';
import { getQuestionNode } from '../data/story';
import { getUnlockedCardIds } from '../data/knowledge';
import { createAnswerForQuestion, createOptionOrders, type AnswerPayload } from '../game/recordBuilder';
import type { GameSession, QuestionId } from '../game/types';

export interface Folder {
  id: string;
  name: string;
  paused: boolean;
  createdAt: string;
}

export interface Annotation {
  folderId?: string;
  review?: 'normal' | 'flagged' | 'excluded';
  reason?: string;
  favorite?: boolean;
  tags?: string[];
  note?: string;
}

export interface Workspace {
  anchor: string;
  defaultDays?: 7 | 14 | 30 | 60;
  folders: Folder[];
  records: Record<string, Annotation>;
  samples?: { at: string; serial: number }[];
}

export type DemoData = { sessions: GameSession[]; workspace: Workspace };

const WORKSPACE_KEY = 'cell01.demo.workspace.v2';
const FOLDERS = [
  ['school', '校园科学节'], ['museum', '科技馆开放日'], ['community', '社区科普站'], ['online', '线上体验'],
] as const;

export function folderOf(w: Workspace, id: string): string {
  const folder = w.records[id]?.folderId;
  return folder && w.folders.some(f => f.id === folder) ? folder : 'unfiled';
}

export function reviewOf(w: Workspace, id: string): NonNullable<Annotation['review']> {
  return w.records[id]?.review ?? 'normal';
}

function dayKey(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return date.getFullYear() + '-' + two(date.getMonth() + 1) + '-' + two(date.getDate());
}

function localDay(anchor: string, offset: number): Date {
  const day = new Date(anchor + 'T12:00:00');
  if (!Number.isFinite(day.getTime()) || dayKey(day) !== anchor) throw new Error('演示日期无效。');
  day.setDate(day.getDate() + offset);
  return day;
}

function iso(time: number): string {
  return new Date(time).toISOString();
}

// Independent deterministic samples make a compact browser snapshot sufficient for this exhibit.
type Random = () => number;
function randomSource(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function pick(random: Random, weights: number[]): number {
  let value = random() * weights.reduce((sum, weight) => sum + weight, 0);
  for (let i = 0; i < weights.length; i++) {
    value -= weights[i];
    if (value < 0) return i;
  }
  return weights.length - 1;
}

// Shuffle complete messages once. Consecutive rows need not recycle the same handful of responses.
function messageDeck(random: Random, openings: string[], endings: string[]) {
  const messages = openings.flatMap(a => ['', ...endings].map(b => a + b));
  for (let i = messages.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [messages[i], messages[j]] = [messages[j], messages[i]];
  }
  let index = 0;
  return () => messages[index++ % messages.length];
}

function messages(random: Random) {
  const letter = messageDeck(random, [
    '想让你帮我挑出最值得追下去的线索。', '我希望你能陪我们一起提问题。', '你可以帮大家找出漏看的反例。',
    '比起更快拿到答案，我更想听听你是怎么想的。', '希望你能帮研究员整理那些看起来很乱的记录。',
    '我想和你一起研究细胞为什么会恢复。', '我期待你帮忙比较不同的解释。', '你能不能也做我们的质疑者？',
    '比起一个结论，我更需要一份可以复查的记录。', '希望你把复杂的问题拆成几步来讲。',
    '我愿意听你的建议，也想保留自己的判断。', '我希望你能指出一项研究还缺什么证据。',
    '能帮我们把不同团队的发现联系起来就好了。', '下次我想听你讲一次没猜对的经历。',
    '我想知道一个预测在什么条件下才成立。', '希望以后你可以帮我们检查实验计划。',
    '请继续留意那些不太显眼的变化。', '我最需要的是一个能耐心回答追问的伙伴。',
    '你可以带我看一看数据背后的规律吗？', '想请你给我们找一些不同的思路。',
    '希望你能发现人眼容易错过的细节。', '我喜欢你能在看到反例以后重新思考。',
    '我想和你一起看懂那些没达到预期的结果。', '真想看看你下一次会提出什么研究问题。',
    '我很想知道科学家收到你的报告以后会怎么验证。', '希望以后我也能看懂你的研究笔记。',
    '要是能把每次研究的发现接着往下追就好了。', '希望你能把同一个问题的不同答案都摆出来。',
  ], [
    '遇到不确定的地方请直接说。', '就算大家都喜欢某个结果，也要告诉我们相反的证据。',
    '重要决定请先问过研究员。', '希望每条结论都能找到对应的数据。', '别忘了标出还没做过验证的地方。',
    '也请留下修改前的版本，方便回头一起看。', '如果样本太少，先提醒我们再下结论。',
    '能不能给不熟悉生物的人也写一段简短的说明？', '别把只出现过一次的现象当作定律。',
    '请保留出错的记录，它们以后也许用得上。', '别忘了检查换个环境会发生什么。',
    '遇到不同意见时，先把双方的依据讲清楚吧。', '如果出现例外，记得及时告诉大家。',
    '尤其是和健康有关的结果，希望多检查几次。', '请把模拟和真实实验分开标清楚。',
    '调整后的预测也需要新的证据。', '研究计划有变化时，记得告诉我们原因。',
    '记得给每份资料标明出处。', '如果你需要更多信息，可以主动提出来。', '也别忘了保护研究资料。',
    '希望你能给别人留出独立思考的时间。', '不能解释的部分也可以留在报告里。', '犯错以后，我们可以一起找原因。',
    '一条预测没有得到支持，也值得记录。', '有新证据时，记得回来更新原来的判断。',
  ]);
  const feedback = messageDeck(random, [
    '我把升级点来回分了三次。', '转动细胞模型的时候最有意思。', '第二组结果出来时我有点意外。',
    '两次签协议时我的想法真的变了。', '我喜欢开头四封邀请的设计。', '最后那封回信让我想起了第一题。',
    '我看了好一会儿才分清楚两种授权。', '我最喜欢报告里可以先问一个问题的地方。',
    '点开科普箱才明白什么是黑盒。', '三次判断用同一个问题，很容易比较。',
    '协作档案里能看见自己之前的选择，这点不错。', '我喜欢确认升级计划后的那句回应。',
    '我差点忽略了模型还没重新验证这一点。', '看到两份实验结果时我停下来想了想。',
    '我一开始没发现细胞可以转。', '四个升级点好难取舍。', '模型修正这段很像真正的研究过程。',
    '我读了两遍才明白为什么会预测错。', '信心变化的图很直观。', '我对通路是怎么工作的很好奇。',
    '能直接点细胞上的亮点很方便。', '最喜欢结局可以保存档案的设计。',
  ], [
    '如果能重看上一段对话就好了。', '希望能多给一个生活里的例子。', '下次想试试另一个方向。',
    '有些术语还得查一下才看得懂。', '希望手机上的小字再大一点。', '我还想看下一次实验会发生什么。',
    '能不能在长段落中间多留一点空白？', '希望能多看看研究人员的想法。', '下次可以加一点语音提示。',
    '希望下一次任务能再长一点。', '我会想和同学比较各自的选择。', '科普箱的入口可以再明显一点。',
    '结尾的回顾对我挺有帮助。', '希望能再加一段简短的操作示范。', '想把这段体验分享给朋友。',
    '文字稍微少一点会更容易读完。', '希望还能看到后来的研究进展。', '我想再回去翻一翻那份报告。',
    '有机会的话，想在课堂上一起讨论。', '能有更多动图解释就好了。',
  ]);
  return { letter, feedback };
}

function choices(random: Random): Record<Exclude<QuestionId, 'Q09'>, AnswerPayload> {
  const option = (id: string) => ({ optionIds: [id] });
  const allocation: Record<string, number> = {};
  for (let point = 0; point < UPGRADE_TOTAL_POINTS; point++) {
    const area = UPGRADE_AREAS[pick(random, [16, 32, 19, 14, 19])].id;
    allocation[area] = (allocation[area] ?? 0) + 1;
  }
  const ideal = pick(random, [7, 23, 47, 23]);
  const initial = pick(random, [[59, 28, 10, 3], [19, 53, 20, 8], [10, 38, 41, 11], [6, 20, 38, 36]][ideal]);
  const concernWeights = [28, 22, 16, 12, 10, 8, 4];
  const primary = pick(random, concernWeights);
  const concerns = ['ABCDEFG'[primary]];
  if (primary !== 6 && random() < 0.76) {
    concernWeights[primary] = concernWeights[6] = 0;
    concerns.push('ABCDEF'[pick(random, concernWeights)]);
  }
  const measures = [27, 19, 15, 10, 9, 8, 12];
  if (primary !== 6) measures[primary] += 18;
  const first = pick(random, measures);
  measures[first] = 0;
  const limit = (n: number) => Math.max(1, Math.min(5, n));
  const initialScore = 1 + pick(random, [3, 7, 18, 48, 24]);
  const exceptionScore = limit(initialScore + pick(random, [6, 23, 38, 23, 8, 2]) - 3);
  const adjustedScore = limit(exceptionScore + pick(random, [2, 9, 31, 38, 17, 3]) - 2);
  const undecided = random() < 0.016;
  const rating = (score: number, unknown: number) => option('T' + (undecided || random() < unknown ? 6 : score));
  const change = pick(random, adjustedScore >= initialScore ? [2, 12, 55, 25, 6] : [6, 32, 49, 11, 2]) - 2;
  return {
    Q01: option('ABCD'[pick(random, [37, 23, 22, 18])]),
    Q02: { answerData: { allocation } },
    'Q03-1': option('ABCD'[ideal]),
    'Q03-2': option('ABCD'[initial]),
    Q04: { optionIds: concerns },
    Q05: option('ABCD'[pick(random, [20, 19, 25, 36])]),
    'Q06-1': rating(initialScore, 0.04),
    'Q06-2': rating(exceptionScore, 0.07),
    'Q06-3': rating(adjustedScore, 0.1),
    Q07: option('ABCD'[Math.max(0, Math.min(3, initial + change))]),
    Q08: { optionIds: ['ABCDEFG'[first], 'ABCDEFG'[pick(random, measures)]] },
  };
}

type SeedContext = {
  random: Random;
  status: GameSession['status'];
  short: boolean;
  text: ReturnType<typeof messages>;
};

function makeSession(at: number, serial: number, context?: SeedContext): GameSession {
  const random = context?.random ?? randomSource(0xb1976d + Math.imul(serial, 741103));
  const status = context?.status ?? 'completed';
  const completed = status === 'completed';
  const consent = status !== 'declined';
  const id = String(serial).padStart(4, '0');
  const delay = 9000 + Math.floor(random() * 26000);
  const pace = context?.short ? 0.21 : 0.57 + (random() + random()) * 0.41;
  // The two Q03 fields share one submission. Interrupted sessions never contain a half-signed agreement.
  const stops = [0, 1, 2, 4, 5, 6, 7, 8, 9, 10];
  const count = completed ? MAIN_QUESTIONS.length : stops[Math.floor(random() * stops.length)];
  const timing = MAIN_QUESTIONS.slice(0, count).map((q, i) => {
    const seconds = [17, 32, 37, 0, 30, 18, 20, 17, 24, 22, 23][i];
    const reading = [11, 13, 17, 0, 31, 16, 26, 12, 17, 8, 14][i];
    const duration = Math.round(seconds * pace * (0.65 + 0.7 * random()) * 1000);
    return { id: q.id, duration, step: duration + Math.round(reading * pace * 1000) };
  });
  const total = timing.reduce((sum, t) => sum + t.step, 5000);
  const start = context ? at + delay : at - total;
  const task: GameSession = {
    id: (context ? 'DEMO-' : 'NEW-') + id,
    participantId: (context ? 'DM-' : 'ADD-') + id,
    schemaVersion: 2, isDemo: true, status, consent,
    createdAt: iso(start - delay), startedAt: consent ? iso(start) : null,
    updatedAt: iso(start), completedAt: completed ? iso(start + total) : null,
    currentNodeId: 'prologue', nodeEnteredAt: start, answers: {}, branch: {},
    optionOrders: createOptionOrders(random), cardsOpened: [], cardsSeen: [],
  };
  if (!consent) return task;

  let cursor = start;
  function record(questionId: QuestionId, payload: AnswerPayload, responseTimeMs: number) {
    const { answer, branchAfter } = createAnswerForQuestion({
      sessionId: task.id, questionId, branchBefore: task.branch, payload, responseTimeMs,
      presentationOrder: task.optionOrders?.[questionId], answeredAt: iso(cursor),
    });
    task.answers[questionId] = answer;
    task.branch = branchAfter;
  }

  const values = choices(random);
  for (const item of timing) {
    cursor += item.step;
    if (item.id === 'Q09') continue;
    const duration = item.id === 'Q03-2' ? task.answers['Q03-1']!.responseTimeMs : item.duration;
    record(item.id, values[item.id], duration);
  }
  if (completed) {
    task.currentNodeId = 'ch6_end';
    cursor += 5000;
    task.nodeEnteredAt = cursor;
  } else {
    const reviewing = count === 6 && random() < 0.5;
    const next = reviewing ? 'Q05' : MAIN_QUESTIONS[count].id;
    task.currentNodeId = getQuestionNode(next)!.id;
    task.decisionNodeId = task.currentNodeId;
    task.nodeEnteredAt = cursor;
    cursor += Math.floor(random() * 17000);
  }
  task.cardsOpened = getUnlockedCardIds(task.answers).filter(() => random() < 0.28);
  task.cardsSeen = [...task.cardsOpened];

  if (completed && context && !context.short) {
    const action = random();
    if (action < 0.44) {
      const skipped = action >= 0.3;
      cursor += skipped ? 4000 : 18000 + Math.floor(random() * 88000);
      record('Q09', skipped ? { skipped } : { answerText: context.text.letter() }, 0);
    }
    const willing = random() < 0.52 ? (['yes', 'unsure', 'no'] as const)[pick(random, [46, 33, 21])] : '';
    const feedback = random() < 0.18 ? context.text.feedback() : '';
    if (willing || feedback) {
      const willingAt = willing ? iso(cursor += 3500 + Math.floor(random() * 12000)) : undefined;
      const feedbackAt = feedback ? iso(cursor += 12000 + Math.floor(random() * 48000)) : undefined;
      task.followUp = { willing, feedback, submittedAt: iso(cursor), willingAt, feedbackAt };
    }
  }
  task.updatedAt = iso(cursor);
  return task;
}

export function createSample(at: string, serial: number): GameSession {
  const time = Date.parse(at);
  if (!Number.isFinite(time) || !Number.isSafeInteger(serial) || serial < 1) throw new Error('模拟答卷参数无效。');
  return makeSession(time, serial);
}

function annotate(random: Random, weekend: boolean, short: boolean, task: GameSession): Annotation {
  const index = pick(random, weekend ? [15, 40, 24, 16, 5] : [43, 18, 17, 17, 5]);
  const entry: Annotation = { folderId: FOLDERS[index]?.[0] ?? 'unfiled' };
  if (!task.consent) return entry;
  if (short) {
    entry.review = 'flagged';
    entry.reason = '完成用时偏短，请核对作答过程。';
  } else if (random() < 0.014) {
    entry.review = 'excluded';
    entry.reason = '活动开始前的设备试填。';
  }
  if (task.status === 'completed' && !entry.review) {
    const letter = task.answers.Q09?.answerText;
    if (letter && random() < 0.19) {
      entry.favorite = true;
      entry.tags = ['留言摘录'];
      entry.note = '可用于讨论对科研伙伴的期待。';
    } else if (task.followUp?.willing === 'yes' && random() < 0.29) {
      entry.tags = ['愿意访谈'];
    } else if (task.branch.reauthChoice !== task.branch.initialProtocol && random() < 0.15) {
      entry.tags = ['授权变化'];
    }
  }
  return entry;
}

function dates(anchor: string, random: Random) {
  const days = Array.from({ length: 60 }, (_, i) => {
    const day = localDay(anchor, i - 59);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    const weight = (0.72 + i * 0.011) * (weekend ? 1.53 : 1) * (0.63 + random() * 0.7);
    return { day, weekend, weight };
  });
  // Normalize each period independently so the snapshot size is stable for any weekday.
  return [972, 1286].flatMap((target, period) => {
    const subset = days.slice(period * 30, (period + 1) * 30);
    const total = subset.reduce((sum, item) => sum + item.weight, 0);
    let cumulative = 0;
    return subset.map(item => {
      const previous = Math.round(cumulative);
      cumulative += target * item.weight / total;
      return { ...item, count: Math.round(cumulative) - previous };
    });
  });
}

export function seedDemo(anchor = dayKey(new Date())): DemoData {
  const random = randomSource(0x134aca1);
  const text = messages(random);
  const sessions: GameSession[] = [];
  const folders: Folder[] = FOLDERS.map(([id, name], i) => ({
    id, name, paused: false, createdAt: localDay(anchor, i - 67).toISOString(),
  }));
  const workspace: Workspace = { anchor, folders, records: {} };
  for (const { day, weekend, count } of dates(anchor, random)) {
    const times = Array.from({ length: count }, () => {
      const hour = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20][pick(random, [4, 12, 10, 5, 4, 14, 16, 13, 6, 4, 8, 4])];
      return day.setHours(hour, Math.floor(random() * 60), Math.floor(random() * 60), 0);
    }).sort((a, b) => a - b);
    for (const at of times) {
      const outcome = random();
      const status = outcome < 0.018 ? 'declined' : outcome < 0.136 ? 'in_progress' : 'completed';
      const short = status === 'completed' && random() < 0.036;
      const task = makeSession(at, sessions.length + 1, { random, status, short, text });
      workspace.records[task.id] = annotate(random, weekend, short, task);
      sessions.push(task);
    }
  }
  return { sessions, workspace };
}

export function saveWorkspace({ anchor, defaultDays, folders, records, samples }: Workspace): void {
  window.localStorage.setItem(WORKSPACE_KEY, JSON.stringify({ anchor, defaultDays, folders, records, samples }));
}

export function loadDemo(): DemoData {
  try {
    const raw = window.localStorage.getItem(WORKSPACE_KEY);
    if (raw) {
      const workspace: Workspace = JSON.parse(raw);
      if (typeof workspace.anchor === 'string' && Array.isArray(workspace.folders) &&
          workspace.records && typeof workspace.records === 'object' && !Array.isArray(workspace.records)) {
        const { sessions } = seedDemo(workspace.anchor);
        for (const { at, serial } of workspace.samples ?? []) sessions.push(createSample(at, serial));
        return { workspace, sessions };
      }
    }
  } catch {
    // A restricted browser or damaged demo snapshot should never prevent a preview.
  }
  const demo = seedDemo();
  try { saveWorkspace(demo.workspace); } catch { /* The preview can run in memory. */ }
  return demo;
}
