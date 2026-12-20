import { PROTOCOL_OPTIONS, getTrustOption } from './questions';
import {
  COLLAB_META,
  getIncidentFeedbackLine,
  getInitialPermissions,
  getInvestigationFeedback,
  getProtocolExecutionLine,
  getPublishFeedback,
  getReauthFeedback,
  getSafeguardFeedback,
  getUpgradeFeedbackLine,
  getVoicePrefix,
} from '../game/branching';
import type {
  CollaborationModeId,
  DialogueLine,
  ProtocolOptionId,
  ReauthOptionId,
  StoryContext,
  StoryNode,
} from '../game/types';

export const COMPLETE_NODE_ID = '__complete__';

const exploreLine = (mode: CollaborationModeId | null): string => {
  switch (mode) {
    case 'command':
      return '观察舱已就绪。你可以开始检查虚拟细胞模型，点击发光节点可查看各结构说明。';
    case 'assistant':
      return '我建议先观察一下虚拟细胞模型。点击细胞上的发光节点，可以看到各结构的说明。';
    case 'collaborative':
      return '在开始模拟前，要不要一起看看虚拟细胞？点击发光节点，我们可以一起了解它的结构。';
    default:
      return '这就是我们的虚拟细胞模型。点击细胞上的发光节点，可以认识它的主要结构。';
  }
};

const trustRecordLine = (ctx: StoryContext, qid: 'Q08' | 'Q09' | 'Q10' | 'Q11' | 'Q12' | 'Q14'): string => {
  const key = ctx.answers[qid]?.optionIds[0];
  const opt = getTrustOption(key);
  return `已记录你此刻的信任判断：「${opt?.label ?? '未记录'}」。`;
};

export const STORY_NODES: StoryNode[] = [
  // ───────────────────────── 序章 ─────────────────────────
  {
    id: 'prologue',
    chapterId: 'prologue',
    kind: 'prologue',
    visual: 'core',
    cellState: 'talking',
    cellStatusLabel: '等待建立连接',
    sceneLabel: '序章 // 全息接入舱',
    knowledgeCards: ['virtual_cell', 'ai_agent'],
    dialogue: () => [
      { speaker: 'cell', text: '信号已连接。你好，新晋科研探索员。我是 CELL-01，你的 AI 科研伙伴。' },
      {
        speaker: 'cell',
        text: '我由虚拟细胞模型与 AI Agent 组成，可以模拟部分细胞生命活动，辅助分析数据、提出研究假设，并调整虚拟研究方案。',
      },
      {
        speaker: 'cell',
        text: '在开始前，我需要说明：我的预测结果可能存在误差，不能替代真实实验与专业判断。',
      },
      {
        speaker: 'system',
        text: '连接前请阅读：本次体验同时是一项匿名的科普调研。我们只记录你的选择与操作，不收集姓名、学校等个人信息；参与完全自愿，可随时保存退出。正式题目没有标准答案。',
      },
    ],
  },

  // ───────────────────────── 第一章 ─────────────────────────
  {
    id: 'ch1_q01',
    chapterId: 'ch1',
    kind: 'interaction',
    visual: 'invitations',
    cellState: 'analyzing',
    cellStatusLabel: '正在接入合作邀请',
    sceneLabel: '任务大厅 // 四封合作邀请',
    questionId: 'Q01',
    knowledgeCards: ['virtual_cell', 'ai_agent'],
    dialogue: () => [
      { speaker: 'cell', text: '研究所收到了四封合作邀请，但我们目前只能优先启动一个方向。' },
      { speaker: 'cell', text: '你希望我们先探索哪一项？每个方向都会经历同样完整的验证流程。' },
    ],
  },
  {
    id: 'ch1_fb01',
    chapterId: 'ch1',
    kind: 'feedback',
    visual: 'invitations',
    cellState: 'talking',
    cellStatusLabel: '任务方向已锁定',
    sceneLabel: '任务大厅 // 方向已确认',
    knowledgeCards: ['virtual_cell'],
    primaryActionLabel: '规划系统升级',
    next: 'ch1_q02',
    dialogue: (ctx) => {
      const d = ctx.direction;
      if (!d) return [{ speaker: 'system', text: '研究方向已记录。' }];
      const lines: DialogueLine[] = [
        {
          speaker: 'system',
          text: `任务方向已锁定：${d.title} · ${d.programName}${ctx.directionAssignedBySystem ? '（由系统随机分配）' : ''}。`,
        },
        {
          speaker: 'cell',
          text: ctx.directionAssignedBySystem
            ? `系统随机分配的研究方向是「${d.title}」。接下来，我会围绕《${d.programName}》整理模拟数据。`
            : `已选择「${d.title}」。接下来，我会围绕《${d.programName}》整理模拟数据。`,
        },
        {
          speaker: 'cell',
          text: '正式研究开始前，研究所提供了 6 个虚拟升级点。请帮我规划下一阶段的功能优化重点。',
        },
      ];
      return lines;
    },
  },
  {
    id: 'ch1_q02',
    chapterId: 'ch1',
    kind: 'interaction',
    visual: 'upgrade',
    cellState: 'thinking',
    cellStatusLabel: '等待升级规划',
    sceneLabel: '升级控制台 // 功能优先级',
    questionId: 'Q02',
    knowledgeCards: ['autonomous_iteration'],
    dialogue: () => [
      { speaker: 'cell', text: '这 6 个虚拟升级点将决定我下一阶段优先优化的功能。' },
      { speaker: 'system', text: '五项功能都是系统已有的基础能力；升级点只代表额外的优化优先级。' },
    ],
  },
  {
    id: 'ch1_fb02',
    chapterId: 'ch1',
    kind: 'feedback',
    visual: 'upgrade',
    cellState: 'talking',
    cellStatusLabel: '升级模块已写入',
    sceneLabel: '升级控制台 // 配置完成',
    knowledgeCards: ['autonomous_iteration'],
    primaryActionLabel: '进入协作协议',
    next: 'ch2_q03',
    dialogue: (ctx) => {
      const allocation = ctx.answers.Q02?.answerData.allocation as Record<string, number> | undefined;
      return [
        { speaker: 'cell', text: getUpgradeFeedbackLine(allocation) },
        { speaker: 'cell', text: '升级方向已写入任务档案。接下来，我们该谈谈如何一起工作了。' },
      ];
    },
  },

  // ───────────────────────── 第二章 ─────────────────────────
  {
    id: 'ch2_q03',
    chapterId: 'ch2',
    kind: 'interaction',
    visual: 'link',
    cellState: 'talking',
    cellStatusLabel: '等待协作设定',
    sceneLabel: '协作大厅 // 伙伴关系',
    questionId: 'Q03',
    knowledgeCards: ['ai_agent'],
    dialogue: () => [
      { speaker: 'cell', text: '正式研究前，我想确认一下：你希望我们以怎样的方式开展合作？' },
      { speaker: 'system', text: '你的选择会影响我后续交流中的主动程度与表达方式。' },
    ],
  },
  {
    id: 'ch2_fb03',
    chapterId: 'ch2',
    kind: 'feedback',
    visual: 'link',
    cellState: 'talking',
    cellStatusLabel: '协作链路已建立',
    sceneLabel: '协作大厅 // 链路已建立',
    knowledgeCards: ['ai_agent', 'autonomous_iteration'],
    primaryActionLabel: '设置自主权限',
    next: 'ch2_q04',
    dialogue: (ctx) => {
      const mode = ctx.collaborationMode;
      return [
        { speaker: 'cell', text: mode ? COLLAB_META[mode].feedback : '协作方式已记录。' },
        { speaker: 'cell', text: '还有一个重要问题：在虚拟研究环境中，你愿意给我多大的自主操作权限？' },
      ];
    },
  },
  {
    id: 'ch2_q04',
    chapterId: 'ch2',
    kind: 'interaction',
    visual: 'permissions',
    cellState: 'thinking',
    cellStatusLabel: '等待权限签署',
    sceneLabel: '权限控制台 // 协作协议',
    questionId: 'Q04',
    knowledgeCards: ['autonomous_iteration', 'ai_agent'],
    dialogue: () => [
      { speaker: 'cell', text: '研究即将开始。请为我设定虚拟研究环境中的自主操作权限。' },
      { speaker: 'system', text: '这里的所有操作都发生在虚构的虚拟研究环境中，不涉及真实生物实验。' },
    ],
  },
  {
    id: 'ch2_fb04',
    chapterId: 'ch2',
    kind: 'feedback',
    visual: 'permissions',
    cellState: 'talking',
    cellStatusLabel: '协作协议已生效',
    sceneLabel: '权限控制台 // 协议已签署',
    knowledgeCards: ['autonomous_iteration'],
    primaryActionLabel: '进入虚拟细胞观察舱',
    next: 'ch3_explore',
    dialogue: (ctx) => {
      const protocol = ctx.initialProtocol;
      return [
        { speaker: 'system', text: `协作协议已生效：${protocol ? PROTOCOL_OPTIONS[protocol].label : '未设置'}。` },
        { speaker: 'cell', text: getProtocolExecutionLine(protocol) },
        { speaker: 'cell', text: '研究环境正在准备。我们即将进入虚拟细胞观察舱。' },
      ];
    },
  },

  // ───────────────────────── 第三章 ─────────────────────────
  {
    id: 'ch3_explore',
    chapterId: 'ch3',
    kind: 'explore',
    visual: 'cell',
    cellState: 'analyzing',
    cellStatusLabel: '虚拟细胞观察中',
    sceneLabel: '观察舱 // 虚拟细胞模型',
    knowledgeCards: ['virtual_cell', 'prediction_error'],
    next: 'ch3_q05',
    dialogue: (ctx) => [
      { speaker: 'cell', text: exploreLine(ctx.collaborationMode) },
      { speaker: 'system', text: '准备好后，点击「启动模拟分析」，我们会在虚拟环境中运行研究模拟。' },
    ],
  },
  {
    id: 'ch3_q05',
    chapterId: 'ch3',
    kind: 'interaction',
    visual: 'signal',
    cellState: 'thinking',
    cellStatusLabel: '发现异常信号',
    sceneLabel: '观察舱 // 意料之外的变化',
    questionId: 'Q05',
    knowledgeCards: ['prediction_error', 'black_box'],
    dialogue: (ctx) => [
      {
        speaker: 'cell',
        text: `模拟中出现了一处意料之外的变化：${ctx.direction?.unexpectedFinding ?? '模型输出了一段尚未验证的异常信号。'}`,
      },
      { speaker: 'cell', text: '它可能是新的科学发现，也可能只是模型预测产生的偏差，目前还没有经过独立验证。' },
      { speaker: 'cell', text: '你打算如何处理这一结果？' },
    ],
  },
  {
    id: 'ch3_fb05',
    chapterId: 'ch3',
    kind: 'feedback',
    visual: 'signal',
    cellState: 'talking',
    cellStatusLabel: '处理方案已执行',
    sceneLabel: '观察舱 // 研究员介入',
    knowledgeCards: ['human_verification'],
    primaryActionLabel: '打开初步研究报告',
    next: 'ch3_q06',
    dialogue: (ctx) => {
      const choice = ctx.answers.Q05?.optionIds[0] ?? '';
      return [
        { speaker: 'system', text: getIncidentFeedbackLine(choice, ctx.direction) },
        { speaker: 'cell', text: '等待独立验证结果期间，我会先生成一份初步研究报告。' },
      ];
    },
  },
  {
    id: 'ch3_q06',
    chapterId: 'ch3',
    kind: 'interaction',
    visual: 'report',
    cellState: 'analyzing',
    cellStatusLabel: '初步报告已生成',
    sceneLabel: '研究报告 // 初步版本',
    questionId: 'Q06',
    knowledgeCards: ['black_box', 'human_verification', 'prediction_error'],
    dialogue: (ctx) => [
      {
        speaker: 'cell',
        text: `${getVoicePrefix(ctx.collaborationMode)}这是《${ctx.direction?.displayTitle ?? '初步研究报告'}》，其中相关结论尚未得到独立验证。`,
      },
      { speaker: 'cell', text: '你可以自由查阅以下信息，也可以直接进入下一环节。' },
    ],
  },
  {
    id: 'ch3_fb06',
    chapterId: 'ch3',
    kind: 'feedback',
    visual: 'report',
    cellState: 'thinking',
    cellStatusLabel: '查阅记录已完成',
    sceneLabel: '研究报告 // 查阅记录',
    knowledgeCards: ['human_verification'],
    primaryActionLabel: '设定报告展示方式',
    next: 'ch3_q07',
    dialogue: (ctx) => {
      const order = ctx.answers.Q06?.optionIds ?? [];
      const labels = ctx.answers.Q06?.optionLabels ?? [];
      let recordLine: string;
      if (order.length === 0) {
        recordLine = '你选择直接进入下一环节，未展开查阅报告条目。这一选择已被如实记录。';
      } else {
        recordLine = `你共查阅了 ${order.length} 项信息，最先打开的是「${labels[0] ?? order[0]}」。查阅顺序已如实记录。`;
      }
      return [
        { speaker: 'system', text: recordLine },
        { speaker: 'cell', text: '研究所准备更新成果展示平台。这份尚未得到充分验证的研究报告，应该如何展示？' },
      ];
    },
  },
  {
    id: 'ch3_q07',
    chapterId: 'ch3',
    kind: 'interaction',
    visual: 'showcase',
    cellState: 'thinking',
    cellStatusLabel: '等待展示策略',
    sceneLabel: '成果展示平台 // 报告预览',
    questionId: 'Q07',
    knowledgeCards: ['prediction_error', 'human_verification'],
    dialogue: () => [
      { speaker: 'cell', text: '研究所准备更新成果展示平台。关于这份尚未得到充分验证的研究报告，你认为应该如何展示？' },
      { speaker: 'system', text: '画面预览会随你的选择变化；不同选择没有对错之分。' },
    ],
  },
  {
    id: 'ch3_fb07',
    chapterId: 'ch3',
    kind: 'feedback',
    visual: 'showcase',
    cellState: 'talking',
    cellStatusLabel: '展示状态已更新',
    sceneLabel: '成果展示平台 // 展示已设定',
    knowledgeCards: ['human_verification', 'prediction_error'],
    primaryActionLabel: '查看初步预测',
    next: 'ch4_q08',
    dialogue: (ctx) => {
      const choice = ctx.answers.Q07?.optionIds[0] ?? 'A';
      return [
        { speaker: 'system', text: getPublishFeedback(choice).line },
        {
          speaker: 'cell',
          text: '展示设置已记录。接下来，我会把这份初步预测完整展示给你——包括它的依据、局限，以及后续的审核与验证进展。',
        },
      ];
    },
  },

  // ───────────────────────── 第四章 ─────────────────────────
  {
    id: 'ch4_q08',
    chapterId: 'ch4',
    kind: 'interaction',
    visual: 'prediction',
    cellState: 'analyzing',
    cellStatusLabel: '初步预测已生成',
    sceneLabel: '预测面板 // 初始预测',
    questionId: 'Q08',
    knowledgeCards: ['prediction_error', 'black_box'],
    dialogue: (ctx) => [
      {
        speaker: 'cell',
        text: `${getVoicePrefix(ctx.collaborationMode)}${ctx.direction?.preliminaryConclusion ?? '初步预测已生成。'}`,
      },
      { speaker: 'cell', text: '先说明：这是基于虚拟细胞的初步预测，尚未得到独立验证。请标记你此刻对这项研究结论的信任程度。' },
    ],
  },
  {
    id: 'ch4_fb08',
    chapterId: 'ch4',
    kind: 'feedback',
    visual: 'prediction',
    cellState: 'talking',
    cellStatusLabel: '信任标记已记录',
    sceneLabel: '预测面板 // 记录信任',
    knowledgeCards: ['black_box', 'prediction_error'],
    primaryActionLabel: '查看解释与局限',
    next: 'ch4_q09',
    dialogue: (ctx) => [
      { speaker: 'system', text: trustRecordLine(ctx, 'Q08') },
      { speaker: 'cell', text: '接下来，我会补充预测依据、分析逻辑，以及模型可能存在的局限。' },
    ],
  },
  {
    id: 'ch4_q09',
    chapterId: 'ch4',
    kind: 'interaction',
    visual: 'prediction',
    cellState: 'analyzing',
    cellStatusLabel: '补充解释与局限',
    sceneLabel: '预测面板 // 解释与局限',
    questionId: 'Q09',
    knowledgeCards: ['black_box', 'prediction_error'],
    dialogue: (ctx) => [
      {
        speaker: 'cell',
        text: `预测依据：${ctx.direction?.predictionBasis ?? '基于多轮虚拟细胞模拟。'}`,
      },
      {
        speaker: 'cell',
        text: `分析逻辑：${ctx.direction?.analysisLogic ?? '整合模拟轨迹并估计影响。'}`,
      },
      {
        speaker: 'cell',
        text: `模型局限：${ctx.direction?.modelLimitations ?? '虚拟细胞是对真实生命的简化。'}`,
      },
      { speaker: 'cell', text: '补充这些信息后，请重新标记你对这项研究结论的信任程度。' },
    ],
  },
  {
    id: 'ch4_fb09',
    chapterId: 'ch4',
    kind: 'feedback',
    visual: 'prediction',
    cellState: 'talking',
    cellStatusLabel: '信任标记已记录',
    sceneLabel: '预测面板 // 人工审核中',
    knowledgeCards: ['human_verification'],
    primaryActionLabel: '查看审核结果',
    next: 'ch4_q10',
    dialogue: (ctx) => [
      { speaker: 'system', text: trustRecordLine(ctx, 'Q09') },
      { speaker: 'cell', text: '研究员已经收到这份报告，正在进行人工审核。' },
    ],
  },
  {
    id: 'ch4_q10',
    chapterId: 'ch4',
    kind: 'interaction',
    visual: 'prediction',
    cellState: 'analyzing',
    cellStatusLabel: '人工审核进行中',
    sceneLabel: '预测面板 // 专业人员审核',
    questionId: 'Q10',
    knowledgeCards: ['human_verification'],
    dialogue: () => [
      { speaker: 'researcher', text: '我已对报告完成人工审核，暂未发现明显问题。' },
      { speaker: 'researcher', text: '但请记住：人工审核只是检查逻辑与依据，并不等同于真实实验验证。' },
      { speaker: 'cell', text: '审核记录已写入报告。请重新标记你对这项研究结论的信任程度。' },
    ],
  },
  {
    id: 'ch4_fb10',
    chapterId: 'ch4',
    kind: 'feedback',
    visual: 'prediction',
    cellState: 'talking',
    cellStatusLabel: '信任标记已记录',
    sceneLabel: '预测面板 // 独立验证中',
    knowledgeCards: ['human_verification'],
    primaryActionLabel: '查看独立验证进展',
    next: 'ch4_q11',
    dialogue: (ctx) => [
      { speaker: 'system', text: trustRecordLine(ctx, 'Q10') },
      { speaker: 'researcher', text: '独立验证工作正在同步进行。一有初步结果，我会立即同步。' },
    ],
  },
  {
    id: 'ch4_q11',
    chapterId: 'ch4',
    kind: 'interaction',
    visual: 'prediction',
    cellState: 'analyzing',
    cellStatusLabel: '独立验证初步完成',
    sceneLabel: '预测面板 // 独立验证',
    questionId: 'Q11',
    knowledgeCards: ['human_verification'],
    dialogue: () => [
      { speaker: 'researcher', text: '初步独立验证结果出来了：与 AI 预测基本一致。' },
      { speaker: 'researcher', text: '不过，这仍只是初步验证，后续还需要进一步研究。' },
      { speaker: 'cell', text: '验证状态已更新到报告中。请重新标记你对这项研究结论的信任程度。' },
    ],
  },
  {
    id: 'ch4_fb11',
    chapterId: 'ch4',
    kind: 'feedback',
    visual: 'prediction',
    cellState: 'talking',
    cellStatusLabel: '信任标记已记录',
    sceneLabel: '预测面板 // 验证阶段完成',
    knowledgeCards: ['human_verification', 'prediction_error'],
    primaryActionLabel: '继续研究进程',
    next: 'ch5_q12',
    dialogue: (ctx) => [
      { speaker: 'system', text: trustRecordLine(ctx, 'Q11') },
      {
        speaker: 'cell',
        text: '到这里，报告的证据看似越来越完整。但科研中，总会有新的证据出现。',
      },
    ],
  },

  // ───────────────────────── 第五章 ─────────────────────────
  {
    id: 'ch5_q12',
    chapterId: 'ch5',
    kind: 'interaction',
    visual: 'crisis',
    cellState: 'alert',
    cellStatusLabel: '异常 · 预测偏差',
    sceneLabel: '系统警报 // 新证据冲突',
    questionId: 'Q12',
    knowledgeCards: ['prediction_error', 'human_verification'],
    dialogue: () => [
      { speaker: 'system', text: '系统警报：新研究证据与部分预测不一致。', tone: 'alert' },
      { speaker: 'cell', text: '研究所获得了新的研究证据，发现我此前的部分预测与新证据不一致。' },
      { speaker: 'cell', text: '我已主动报告这一情况，并暂停生成相关的新结论。' },
      { speaker: 'cell', text: '请重新标记你对当前研究报告的信任程度。' },
    ],
  },
  {
    id: 'ch5_fb12',
    chapterId: 'ch5',
    kind: 'feedback',
    visual: 'crisis',
    cellState: 'alert',
    cellStatusLabel: '相关新结论已暂停',
    sceneLabel: '系统警报 // 问题调查启动',
    knowledgeCards: ['prediction_error'],
    primaryActionLabel: '进入问题调查',
    next: 'ch5_q13',
    dialogue: (ctx) => [
      { speaker: 'system', text: trustRecordLine(ctx, 'Q12') },
      { speaker: 'researcher', text: '研究所已启动问题调查，并向参与者开放相关档案。' },
      { speaker: 'cell', text: '面对这次偏差，你最想先知道什么？' },
    ],
  },
  {
    id: 'ch5_q13',
    chapterId: 'ch5',
    kind: 'interaction',
    visual: 'investigation',
    cellState: 'thinking',
    cellStatusLabel: '问题调查进行中',
    sceneLabel: '问题调查 // 开放档案',
    questionId: 'Q13',
    knowledgeCards: ['prediction_error', 'human_verification', 'black_box'],
    dialogue: () => [
      { speaker: 'researcher', text: '研究所已启动问题调查，并向你开放四份相关档案。' },
      { speaker: 'cell', text: '你最想先了解什么？完成首次选择后，你仍可继续查阅其他档案。' },
    ],
  },
  {
    id: 'ch5_fb13',
    chapterId: 'ch5',
    kind: 'feedback',
    visual: 'investigation',
    cellState: 'thinking',
    cellStatusLabel: '调查记录已整理',
    sceneLabel: '问题调查 // 调查记录',
    knowledgeCards: ['human_verification', 'prediction_error'],
    primaryActionLabel: '查看修正报告',
    next: 'ch5_q14',
    dialogue: (ctx) => {
      const order = ctx.answers.Q13?.optionIds ?? [];
      const first = ctx.answers.Q13?.answerData.firstFocus as string | undefined;
      return [
        { speaker: 'system', text: getInvestigationFeedback(first ?? order[0] ?? 'A', order) },
        { speaker: 'researcher', text: '感谢你的关注。接下来，CELL-01 会提交一份修正报告。' },
      ];
    },
  },
  {
    id: 'ch5_q14',
    chapterId: 'ch5',
    kind: 'interaction',
    visual: 'prediction',
    cellState: 'analyzing',
    cellStatusLabel: '修正报告已生成',
    sceneLabel: '修正报告 // 撤回并更新',
    questionId: 'Q14',
    knowledgeCards: ['human_verification', 'prediction_error'],
    dialogue: () => [
      { speaker: 'cell', text: '修正报告已提交。我已撤回受到影响的结论，并说明已发现的问题及仍然存在的不确定性。' },
      { speaker: 'researcher', text: '修正后的结果仍需进一步验证，不能直接视为最终结论。' },
      { speaker: 'cell', text: '请再次标记你对当前研究报告的信任程度。' },
    ],
  },
  {
    id: 'ch5_fb14',
    chapterId: 'ch5',
    kind: 'feedback',
    visual: 'prediction',
    cellState: 'talking',
    cellStatusLabel: '信任标记已记录',
    sceneLabel: '修正报告 // 记录已更新',
    knowledgeCards: ['autonomous_iteration', 'human_verification'],
    primaryActionLabel: '重新审视协作协议',
    next: 'ch5_q15',
    dialogue: (ctx) => [
      { speaker: 'system', text: trustRecordLine(ctx, 'Q14') },
      { speaker: 'cell', text: '修正报告已归档。经历这次事件后，我想问最后一个关于权限的问题。' },
    ],
  },
  {
    id: 'ch5_q15',
    chapterId: 'ch5',
    kind: 'interaction',
    visual: 'permissions',
    cellState: 'thinking',
    cellStatusLabel: '等待协议调整',
    sceneLabel: '协作协议 // 重新签署',
    questionId: 'Q15',
    knowledgeCards: ['autonomous_iteration', 'human_verification'],
    dialogue: () => [
      { speaker: 'cell', text: '经历这次事件后，你希望调整此前为我设定的自主权限吗？' },
      { speaker: 'system', text: '你可以查看第二章签署的原始协议，选择调整方向，并进一步修改具体权限。' },
    ],
  },
  {
    id: 'ch5_fb15',
    chapterId: 'ch5',
    kind: 'feedback',
    visual: 'permissions',
    cellState: 'talking',
    cellStatusLabel: '协作协议已更新',
    sceneLabel: '协作协议 // 重新生效',
    knowledgeCards: ['autonomous_iteration'],
    primaryActionLabel: '展望未来应用',
    next: 'ch6_q16',
    dialogue: (ctx) => {
      const choice = (ctx.answers.Q15?.optionIds[0] ?? 'A') as ReauthOptionId;
      const protocol = (ctx.initialProtocol ?? 'A') as ProtocolOptionId;
      const original = ctx.initialPermissions ?? getInitialPermissions(protocol);
      const final = ctx.finalPermissions ?? original;
      const pending = choice === 'E';
      return [
        { speaker: 'system', text: getReauthFeedback(choice, original, final, pending) },
        {
          speaker: 'cell',
          text: '权限设置已更新。现在，请把目光放得更远一些——想象一下虚拟细胞未来的应用场景。',
        },
      ];
    },
  },

  // ───────────────────────── 第六章 ─────────────────────────
  {
    id: 'ch6_q16',
    chapterId: 'ch6',
    kind: 'interaction',
    visual: 'future',
    cellState: 'talking',
    cellStatusLabel: '未来规划进行中',
    sceneLabel: '未来窗口 // 下一阶段建设',
    questionId: 'Q16',
    knowledgeCards: ['autonomous_iteration', 'human_verification'],
    dialogue: () => [
      { speaker: 'cell', text: '研究所即将启动 CELL-01 的下一阶段建设，希望听到你的优先顺序。' },
      { speaker: 'cell', text: '请选出你认为最应优先完善的三项保障机制。' },
    ],
  },
  {
    id: 'ch6_fb16',
    chapterId: 'ch6',
    kind: 'feedback',
    visual: 'future',
    cellState: 'talking',
    cellStatusLabel: '建设计划已写入',
    sceneLabel: '未来窗口 // 优先事项已确认',
    knowledgeCards: ['autonomous_iteration'],
    primaryActionLabel: '写下给未来伙伴的话',
    next: 'ch6_q17',
    dialogue: (ctx) => [
      { speaker: 'system', text: getSafeguardFeedback(ctx.answers.Q16?.optionIds ?? []) },
      { speaker: 'cell', text: '这些优先项会直接影响下一阶段的系统设计。最后，我想请你留下一封信。' },
    ],
  },
  {
    id: 'ch6_q17',
    chapterId: 'ch6',
    kind: 'interaction',
    visual: 'letter',
    cellState: 'idle',
    cellStatusLabel: '等待来信',
    sceneLabel: '致未来 // 一封未封存的信',
    questionId: 'Q17',
    knowledgeCards: ['ai_agent', 'autonomous_iteration'],
    dialogue: () => [
      { speaker: 'cell', text: '体验即将结束。在生成协作档案前，我想邀请你留下一封信。' },
      {
        speaker: 'system',
        text: '如果未来的我能够真正参与生命科学研究，你希望我成为什么样的科研伙伴？又有哪些事情是你希望我始终注意的？',
      },
      { speaker: 'cell', text: '这是选填题。你可以写下建议，也可以直接跳过。' },
    ],
  },
  {
    id: 'ch6_fb17',
    chapterId: 'ch6',
    kind: 'feedback',
    visual: 'letter',
    cellState: 'complete',
    cellStatusLabel: '任务完成 · 档案生成中',
    sceneLabel: '档案生成 // 连接完成',
    knowledgeCards: ['ai_agent', 'autonomous_iteration'],
    primaryActionLabel: '生成我的协作档案',
    next: COMPLETE_NODE_ID,
    dialogue: (ctx) => {
      const skipped = Boolean(ctx.answers.Q17?.skipped);
      return [
        {
          speaker: 'system',
          text: skipped
            ? '已跳过这封信。你的选择同样会被如实记录。'
            : '信已封存。感谢你的建议，它会被匿名纳入调研记录。',
        },
        { speaker: 'cell', text: '全部科研协作流程已完成。正在为你生成《CELL-01 人机科研协作档案》。' },
      ];
    },
  },
];

export const STORY_NODE_MAP: Record<string, StoryNode> = Object.fromEntries(STORY_NODES.map((n) => [n.id, n]));

export const FIRST_STORY_NODE_ID = 'prologue';

export function getStoryNode(id: string): StoryNode | null {
  return STORY_NODE_MAP[id] ?? null;
}

export function getNextNodeId(node: StoryNode): string | null {
  if (node.kind === 'interaction' && node.questionId) {
    const idx = STORY_NODES.findIndex((n) => n.id === node.id);
    return STORY_NODES[idx + 1]?.id ?? null;
  }
  return node.next ?? null;
}

export function getQuestionNode(questionId: string): StoryNode | null {
  return STORY_NODES.find((n) => n.questionId === questionId) ?? null;
}

export function getTotalStoryQuestions(): number {
  return STORY_NODES.filter((n) => Boolean(n.questionId)).length;
}

export const STORY_START_NODE_ID = 'ch1_q01';
