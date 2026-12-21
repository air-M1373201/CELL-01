import type { DialogueLine, GameSession, KnowledgeId, QuestionId, StoryContext, StoryNode } from '../game/types';
import { EXECUTION_NOTES, REAUTH_NOTES, getUpgradeFeedbackLine } from '../game/branching';
import { RESEARCH_TOPIC, PREDICTION } from './directions';
import { MAIN_QUESTIONS, getQuestion } from './questions';

export const COMPLETE_NODE_ID = '__complete__';
export const FIRST_STORY_NODE_ID = 'prologue';
export const STORY_START_NODE_ID = 'ch1_q01';
export const PREDICTION_CONFLICT_NODE_ID = 'ch5_q06_2';

const cell = (text: string): DialogueLine => ({ speaker: 'cell', text });
const system = (text: string, tone?: DialogueLine['tone']): DialogueLine => ({
  speaker: 'system', text, ...(tone ? { tone } : {}),
});
const researcher = (text: string): DialogueLine => ({ speaker: 'researcher', text });

export const TRUST_INTRO = '接下来，我们会陆续收到研究进展。每次请你想象，我将分析一批从没见过的同类数据。你可以按当时的想法重新判断。';
export const TRUST_EVIDENCE = {
  'Q06-1': [
    system('此前的预测为“' + PREDICTION + '”'),
    researcher('初步审核已完成。第一组独立实验的结果与 CELL-01 的预测基本一致，其他条件下的验证还在进行。'),
  ],
  'Q06-2': [
    system('第一组恢复较快，第二组未见加快。'),
    researcher('第二组实验里，通路也被激活了，但细胞并没有恢复得更快。'),
    cell('我的预测出错了。我把部分条件下出现的现象，当成了更普遍的规律。'),
  ],
  'Q06-3': [
    cell('我重新对照了预测和实验结果，发现自己忽略了环境条件的差异。我已经根据新的实验数据调整了预测模型。'),
    system('研究所已批准本次调整。收到反馈 → 核对偏差 → 调整模型。'),
    researcher('调整后的模型尚未经过新一轮独立验证，实际表现还有待观察。'),
  ],
};

function decision(id: string, questionId: QuestionId, visual: StoryNode['visual'],
  dialogue: (ctx: StoryContext) => DialogueLine[], knowledgeCards: KnowledgeId[] = []): StoryNode {
  const q = getQuestion(questionId);
  return { id, questionId, chapterId: q.chapterId, kind: 'interaction', visual,
    cellState: 'talking', cellStatusLabel: '等待选择', sceneLabel: q.title, dialogue, knowledgeCards };
}

function feedback(id: string, chapterId: StoryNode['chapterId'], visual: StoryNode['visual'],
  dialogue: StoryNode['dialogue'], primaryActionLabel: string,
  knowledgeCards: KnowledgeId[] = []): StoryNode {
  return { id, chapterId, kind: 'feedback', visual, cellState: 'talking', cellStatusLabel: '已记录',
    sceneLabel: primaryActionLabel, dialogue, primaryActionLabel, knowledgeCards };
}

const flow: StoryNode[] = [
  {
    id: FIRST_STORY_NODE_ID, chapterId: 'prologue', kind: 'prologue', visual: 'core',
    cellState: 'talking', cellStatusLabel: '等待接入', sceneLabel: '初次见面', knowledgeCards: [],
    dialogue: () => [
      cell('信号接通了！你来定方向，我来分析模拟数据。要是碰到意外发现，我们一起看证据。'),
      system('这里的实验、数据和模型更新都是虚构情境。点【继续】查看连接前说明。'),
    ],
  },
  decision(STORY_START_NODE_ID, 'Q01', 'invitations', () => [
    cell('研究所收到了四封邀请。你最希望今天的研究能用在哪个领域？'),
  ]),
  feedback('ch1_fb01', 'ch1', 'invitations', ({ direction }) => [
    cell(direction!.reply), system('任务已建立。共同课题为“' + RESEARCH_TOPIC + '”'),
    cell('方向定了。出发前还有一次升级机会，帮我分配一下吧。'),
  ], '规划系统升级', ['k01']),
  decision('ch1_q02', 'Q02', 'upgrade', () => [
    cell('现在，你有 4 个升级点，可以自由分配给以下五项能力。你可以重点强化某一项，也可以兼顾多项能力。你希望我优先提升哪些方面？'),
  ]),
  feedback('ch1_fb02', 'ch1', 'upgrade', ({ answers }) => [
    cell(getUpgradeFeedbackLine(answers.Q02?.answerData.allocation)), system('升级计划已记录。', 'soft'),
  ], '进入协作协议'),
  decision('ch2_q03', 'Q03-1', 'permissions', () => [
    cell('开始研究之前，我们先确定一下分工：你希望我具备怎样的独立研究能力？在这次任务中，又有哪些工作可以由我自主完成？'),
  ]),
  feedback('ch2_fb03', 'ch2', 'permissions', () => [
    cell('协议签好了。接下来，我会按你给的权限行动。准备好看一看细胞了吗？'),
  ], '进入虚拟细胞观察舱', ['k02']),
  {
    id: 'ch3_explore', chapterId: 'ch3', kind: 'explore', visual: 'cell',
    cellState: 'idle', cellStatusLabel: '自由探索', sceneLabel: '虚拟细胞观察舱', knowledgeCards: [],
    dialogue: () => [cell('先来看看我们的研究对象。你可以自己转一转，也可以直接开始模拟。')],
  },
  decision('ch3_q04', 'Q04', 'signal', ({ direction, initialProtocol }) => [
    system(EXECUTION_NOTES[initialProtocol!]), cell(direction!.observation),
    cell('我已经启动了第一轮虚拟细胞模拟，正在分析细胞内部的变化……'),
    cell('等等，我发现了一个意料之外的现象！' + direction!.unexpectedFinding),
    cell('这条通路可能与细胞恢复正常状态有关，不过还需要进一步研究。在继续之前，我想听听你的想法。'),
  ]),
  feedback('ch3_fb04', 'ch3', 'report', () => [
    cell('我已经记下你的想法了。初步研究报告也生成了，你最想先了解些什么？'),
  ], '打开研究报告'),
  decision('ch3_q05', 'Q05', 'report', ({ direction }) => [
    system(direction!.title + ' · 《细胞恢复过程中的通路活动》'), cell('模拟预测，尚未独立验证。'),
  ]),
  decision('ch4_q06_1', 'Q06-1', 'prediction', () => [cell(TRUST_INTRO), ...TRUST_EVIDENCE['Q06-1']]),
  decision(PREDICTION_CONFLICT_NODE_ID, 'Q06-2', 'crisis', () => TRUST_EVIDENCE['Q06-2']),
  decision('ch5_q06_3', 'Q06-3', 'prediction', () => TRUST_EVIDENCE['Q06-3']),
  decision('ch5_q07', 'Q07', 'permissions', () => [
    cell('从第一份报告到现在，我们一起看到了支持预测的证据，也遇到了例外。下一次，我们怎么分工？'),
  ], ['k07']),
  feedback('ch5_fb07', 'ch5', 'permissions', ({ branch }) => [
    cell(REAUTH_NOTES[branch.reauthChoice!]), system('新协议已签署。你可以在任务结束后对照两份协议。'),
  ], '给未来的研究提建议'),
  decision('ch6_q08', 'Q08', 'future', () => [
    cell('我们的第一次科研任务就要结束了。研究所正在筹备下一次系统升级，想听听你的建议。'),
  ]),
  feedback('ch6_end', 'ch6', 'letter', ({ direction }) => [
    cell('你的两条建议我都记下了。还记得我们最开始选的那封邀请吗？'),
    cell(direction!.outlook), cell('谢谢你陪我把这次研究做完。这是我们第一次合作的记录。'),
    system('主线已完成。'),
  ], '生成我的协作档案'),
];

export const STORY_NODES = flow.map((node, i) => ({ ...node, next: flow[i + 1]?.id ?? COMPLETE_NODE_ID }));
export const STORY_NODE_MAP: Record<string, StoryNode> = Object.fromEntries(STORY_NODES.map((n) => [n.id, n]));
export const getStoryNode = (id: string): StoryNode | null => STORY_NODE_MAP[id] ?? null;
export const getNextNodeId = (node: StoryNode) => node.next ?? null;
export const getQuestionNode = (id: string) =>
  STORY_NODES.find((n) => n.questionId === (id === 'Q03-2' ? 'Q03-1' : id)) ?? null;

const groups = [...new Set(MAIN_QUESTIONS.map((q) => q.number))].map((number) =>
  MAIN_QUESTIONS.filter((q) => q.number === number).map((q) => q.id),
);
export function getTotalStoryQuestions() { return groups.length; }
export function completedQuestions(answers: GameSession['answers']) {
  return groups.filter((group) => group.every((id) => answers[id])).length;
}
