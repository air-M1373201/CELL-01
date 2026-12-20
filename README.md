# CELL-01：你的第一位 AI 科研伙伴

面向初高中学生的沉浸式科幻互动科普调研网站，服务于 iGEM 团队「虚拟细胞与 AI Agent 自迭代」项目的线下科普活动线上调研环节。

玩家以「新晋科研探索员」身份接入 AI 科研伙伴 CELL-01，在 6 个章节的虚拟科研任务中完成 17 项互动（方向选择、系统升级分配、协作模式与权限协议、虚拟细胞观察、报告查阅、信任标度、预测偏差事件、重新授权、保障机制选择、给未来伙伴的信），最终生成一份《CELL-01 人机科研协作档案》。玩家的每一次选择既推动剧情与画面反馈，也作为匿名调研数据记录在案，供研究人员在独立的管理页查看与导出。

> **重要说明**
> - 本项目所有科研内容均为**虚构科普模拟**，不执行真实生物实验，不构成任何真实科研结论或医疗建议。
> - **不收集**姓名、手机号、身份证、学校、具体班级等任何个人信息；只使用随机生成的匿名编号，数据最小化、参与自愿。
> - **不自动播放背景音乐**；音效默认开启但可一键关闭，且仅在用户点击后合成播放。
> - 正式调研题目的含义严格依据《剧情与调研题目.docx》与《开发需求.docx》，所有选项采用**同等视觉权重**，不通过颜色、大小、动效或角色反馈诱导任何选项。
> - 管理页的本地口令**仅用于本地演示**；正式部署必须使用服务端访问控制（见[后端数据接口](#后端数据接口预留)与[正式部署建议](#正式部署建议)）。

---

## 快速开始

环境要求：Node.js ≥ 18（开发与验证使用 v24.22.1）与 npm。

- 在线演示（GitHub Pages）：<https://air-M1373201.github.io/CELL-01/>
- 源码仓库：<https://github.com/air-M1373201/CELL-01>

```bash
npm install          # 安装依赖
npm run dev          # 启动开发服务器 → http://localhost:5173
npm run build        # 类型检查 + 生产构建（输出到 dist/）
npm run preview      # 本地预览构建产物 → http://localhost:4173
npm test             # 运行单元测试（Vitest，7 个文件 71 个用例）
npm run typecheck    # 仅做 TypeScript 类型检查
```

首次打开后：点击封面「开启科研任务」→ 观看启动序列（可跳过）→ 序章阅读知情同意 → 点击「同意并建立连接」进入 Q01。

可选配置：复制 `.env.example` 为 `.env`（或 `.env.local`）后按需修改：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `VITE_SURVEY_API_URL` | 空 | 预留的数据后端地址。留空时全部使用浏览器 LocalStorage；填写后启用「本地优先 + 远端镜像」适配器，详见[后端数据接口](#后端数据接口预留)。 |
| `VITE_ADMIN_ACCESS_CODE` | `CELL01-ADMIN` | 研究人员管理页的本地演示口令。**仅用于本地演示，不是安全措施。** |

修改环境变量后需重新 `npm run build`（或重启 `npm run dev`）生效。

---

## 页面与路由

应用使用 `HashRouter`，可直接部署为任意静态站点，无需服务端重写规则。

| 地址 | 页面 | 说明 |
| --- | --- | --- |
| `/#/` | 封面（全息接入舱） | 「开启科研任务」「继续上次任务」（有未完成进度时）、「查看上次协作档案」、「关于本项目」、「显示与音效设置」、「研究人员入口」。 |
| `/#/story` | 主线剧情 | 序章 + 第 1–6 章 + 17 题 + 对应反馈节点；完成后自动跳转档案页。无进行中会话时自动回到封面。 |
| `/#/archive` | 协作档案 | 默认展示最近一次完成的会话；`/#/archive?sessionId=<会话ID>` 可查看指定会话（管理页「查看档案」即用此方式）。 |
| `/#/research-admin` | 研究人员管理页 | 口令门 → 数据总览、各题分布、会话明细、导出、演示数据管理。与玩家端完全分离（玩家端没有任何进入管理页或查看他人数据的入口，仅封面底部有低调的「研究人员入口」）。 |

### 设置与无障碍

封面右上角齿轮 / 剧情页 HUD 打开「显示与音效设置」：

- **音效与提示音**：默认开启，HUD 右上角喇叭按钮可一键静音；所有音效由 Web Audio 实时合成，无任何背景音乐文件。
- **减少动态效果**：默认跟随系统 `prefers-reduced-motion`；开启后减弱粒子、扫描线、过渡与自动播放动画，并缩短章节过场。
- **打字机文字效果**：默认开启；对话逐字显示时点击**对话正文**或「显示全文」按钮即可立即显示全文；关闭后对话直接完整显示。

其他交互约定：所有关键操作均为按钮/开关，不依赖 hover；焦点可见、支持键盘操作；选项卡片无论是否「热门」都使用相同的尺寸、边框与动效。

---

## 调研流程与题目

序章（知情同意）→ 第 1 章「我们的第一项任务」（Q01–Q02）→ 第 2 章「建立我们的协作协议」（Q03–Q04）→ 第 3 章「第一次意外发现」（观察舱 + Q05–Q07）→ 第 4 章「一份不断完善的研究报告」（Q08–Q11）→ 第 5 章「并不完美的伙伴」（Q12–Q15）→ 第 6 章「写给未来的 CELL-01」（Q16–Q17）→《CELL-01 人机科研协作档案》+ 后续访谈（选填）。

| 题号 | 章节 | 题目 | 作答形式 | 主维度（次维度） | 记录要点 |
| --- | --- | --- | --- | --- | --- |
| Q01 | 1 | 四封合作邀请 | 单选 A–E | 公众期待 | E 由系统按会话 ID 确定性随机分配研究方向 |
| Q02 | 1 | 系统升级计划 | 6 个升级点分配到 5 项功能（可 0 点） | 公众期待 | 各功能点数，总和必须为 6 |
| Q03 | 1→2 | 选择你的科研伙伴 | 单选（指令 / 助手 / 协作） | 公众期待 | 影响 CELL-01 后续台词口吻与反馈 |
| Q04 | 2 | 签署权限协议 | 单选 A–D | 公众顾虑（信任） | 映射为 3 项初始权限预设（常规分析 / 提出假设 / 调整方案） |
| Q05 | 3 | 意料之外的研究结果 | 单选 A–D | 公众顾虑（信任） | |
| Q06 | 3 | 打开研究报告 | 自由查阅 5 项信息（可 0–5 项） | 公众信任（顾虑） | 查阅集合、数量与**首次查阅顺序** |
| Q07 | 3 | 这份报告可以公开吗？ | 单选 A–D | 公众顾虑 | |
| Q08 | 4 | 初始预测 | 信任 6 级 | 公众信任 | T1–T5 → 0–4 分；T6「信息不足，无法判断」→ `null` |
| Q09 | 4 | 解释与局限 | 信任 6 级 | 公众信任 | 同上 |
| Q10 | 4 | 专业人员审核 | 信任 6 级 | 公众信任 | 同上 |
| Q11 | 4 | 独立验证 | 信任 6 级 | 公众信任 | 同上 |
| Q12 | 5 | 一条紧急消息 | 信任 6 级 | 公众信任 | 同上（预测偏差事件后） |
| Q13 | 5 | 你最想知道什么？ | 4 份档案：先选优先，仍可继续查阅 | 公众顾虑（信任） | 首次选择（最先查阅）+ 全部查阅顺序 |
| Q14 | 5 | CELL-01 的修正报告 | 信任 6 级 | 公众信任 | 同上（修正报告后） |
| Q15 | 5 | 重新签署协作协议 | 单选 A–E + 3 项权限开关微调 | 公众信任（顾虑） | 方案、最终权限、是否相对原协议调整 |
| Q16 | 6 | 未来系统建设计划 | 8 项中选 3 项 | 公众顾虑（信任） | 选择的 3 项（按选择顺序） |
| Q17 | 6 | 给未来科研伙伴的一封信 | 选填文本（最多 500 字，可跳过） | 公众期待（顾虑、信任） | 原文或 `skipped=true` |

信任六阶段（Q08–Q12、Q14 对应）：初始预测 → 解释与局限 → 专业人员审核 → 独立验证 → 预测偏差 → 修正报告。

结局《CELL-01 人机科研协作档案》只回顾参与者自己的选择与变化，按**公众期待、公众顾虑、公众信任**三大维度组织，**不做人格分类、价值评判或知识评分**；其中的「协作风格标签」明确标注为趣味描述，不是人格分类或心理测评，不代表任何优劣。

---

## 如何修改剧情与调研题目

内容与逻辑分离：**文案与配置都在 `src/data/` 与 `src/game/`，界面在 `src/components/` 与 `src/pages/`**。修改后运行 `npm test` 与 `npm run typecheck` 校验不变量，再 `npm run build`。

### 1. 剧情节点：`src/data/story.ts`

`STORY_NODES` 数组就是剧情顺序（共 36 个节点：序章 1 个、每道题 1 个互动节点 + 1 个反馈节点共 34 个、观察舱探索节点 `ch3_explore` 1 个）。每个节点：

```ts
{
  id: 'ch1_fb01',                       // 唯一 ID
  chapterId: 'ch1',                     // 章节（用于进度条与章节过场）
  kind: 'feedback',                     // prologue | explore | narrative | interaction | feedback
  visual: 'invitations',                // 左侧场景画面（14 种，见 types.ts 的 StoryVisual）
  cellState: 'talking',                 // CELL-01 状态（idle/talking/thinking/analyzing/alert/complete）
  cellStatusLabel: '任务方向已锁定',     // 全息面板顶部状态文字
  sceneLabel: '任务大厅 // 方向已确认',   // 场景左上角标签
  knowledgeCards: ['virtual_cell'],     // 对话区可打开的科普知识卡（最多显示 2 个）
  primaryActionLabel: '规划系统升级',     // 仅反馈节点：对话读完后主按钮文案
  next: 'ch1_q02',                      // 仅反馈节点需要显式指定下一个节点
  dialogue: (ctx) => [                  // 可按上下文/作答分支返回多行对话
    { speaker: 'cell', text: '……' },     // speaker: cell | researcher | system；tone?: 'normal' | 'alert' | 'soft'
  ],
}
```

规则：

- **互动节点（`interaction` / `explore`）不写 `next`**，`getNextNodeId()` 会按数组顺序取下一个节点，所以「题目节点后紧跟它的反馈节点」的顺序不能乱。
- **反馈节点**必须写 `next`。`primaryActionLabel` 就是玩家读完反馈后看到的按钮文字。
- 序章由 `giveConsent(true)` 直接跳转到 `ch1_q01`；最后一个反馈节点 `ch6_fb17.next = COMPLETE_NODE_ID`，触发结局跳转档案页。
- 台词可用 `ctx`（`StoryContext`）：`ctx.direction`（当前研究方向内容）、`ctx.collaborationMode`、`ctx.initialProtocol`、`ctx.initialPermissions`、`ctx.finalPermissions`、`ctx.answers` 等。分支反馈台词生成函数集中在 `src/game/branching.ts`。
- 新增/修改 `visual` 需在 `src/components/scene/SceneStage.tsx` 中注册对应场景组件（`SceneScenesA.tsx` / `SceneScenesB.tsx`）。

### 2. 调研题目：`src/data/questions.ts`

- `QUESTIONS`：17 道题的题干、选项、维度、`researchPurpose` 与作答类型 `kind`（`single` / `allocation` / `explore-report` / `trust` / `archive-priority` / `permissions-reauth` / `multi3` / `open`）。
- 各题选项常量：`UPGRADE_AREAS`（Q02，5 项）、`TRUST_OPTIONS`（6 级与分数，Q08–Q12/Q14）、`TRUST_STAGES`（六阶段元数据）、`REPORT_INFO_ITEMS`（Q06，5 项）、`INVESTIGATION_FILES`（Q13，4 份档案）、`PROTOCOL_OPTIONS`（Q04 预协议 → 3 项权限 `{ routine, hypothesis, plan }`）、`REAUTH_OPTIONS`（Q15，A–E）、`SAFEGUARD_ITEMS`（Q16，8 项）与 `SAFEGUARD_TARGET_COUNT = 3`。
- 只改文案（题干、选项文字、`researchPurpose`）直接编辑对应字符串即可；**不要改变正式题目的含义、选项数量与计分规则**。
- 若确实需要增删题目，需同步：`src/game/types.ts` 的 `QuestionId`、`src/data/story.ts`（互动 + 反馈节点）、`src/components/interactions/InteractionsCh1.tsx` / `InteractionsCh2.tsx` 与 `InteractionSwitch.tsx`（界面）、`src/game/recordBuilder.ts`（作答校验与记录）、`src/game/resultGenerator.ts`（档案）、`src/data/chapters.ts` 的 `TOTAL_QUESTIONS`、`src/test/` 中的相关断言。

### 3. 研究方向内容：`src/data/directions.ts`

Q01 的 A–D 四个方向（疾病研究 / 药物研发 / 个体化医学研究 / 基础生命科学研究）在第 3–5 章出现的全部剧情化内容：`programName`、`unexpectedFinding`、`preliminaryConclusion`、`predictionBasis`、`analysisLogic`、`modelLimitations`、`validationResult`、`errorCause`、`correctionReport`、`displayTitle` 等。选项 E「暂无明确偏好」由 `pickRandomDirection(sessionId)` 在四个方向中确定性随机分配。

### 4. 其他内容数据

| 文件 | 内容 |
| --- | --- |
| `src/data/chapters.ts` | 各章编号、标题、副标题、目标；`TOTAL_QUESTIONS`。 |
| `src/data/knowledge.ts` | 6 张科普知识卡（虚拟细胞、AI Agent、AI 黑盒、预测偏差、人工验证、自主迭代）。 |
| `src/data/organelles.ts` | 虚拟细胞观察舱的 3 个细胞器（细胞核、线粒体、细胞膜）说明。 |

### 5. 交互界面与分支逻辑

| 文件 | 负责 |
| --- | --- |
| `src/components/interactions/InteractionSwitch.tsx` | 节点 → 交互组件映射（含观察舱 `explore`）。 |
| `src/components/interactions/InteractionsCh1.tsx` | Q01、Q02、Q03、Q04（以及左侧对应的邀请函、升级面板、协作链路、权限协议场景）。 |
| `src/components/interactions/InteractionsCh2.tsx` | 观察舱探索、Q05–Q17（研究报告、预测曲线、信任标度、档案查阅、协议重签 + 权限微调、保障机制、信件）。 |
| `src/components/scene/*` | 左侧场景画面（`SceneStage.tsx` 路由、`SceneScenesA/B.tsx` 各场景 SVG、`PredictionChart.tsx` 预测曲线、`LabEnvironment.tsx` 实验室背景与粒子）。 |
| `src/components/cell/*` | CELL-01 全息核心（Canvas）与虚拟细胞（SVG + 动效 + 细胞器热点）。 |
| `src/game/branching.ts` | 方向/权限解析、Q03 口吻前缀、各题反馈台词、Q15 预设方案与微调规则、Q04 权限默认值。 |
| `src/game/recordBuilder.ts` | 各题作答的规范化与校验（如 Q02 总和为 6、Q16 恰好 3 项），生成 `AnswerRecord` 与 `ResponseRecord`（含 `responseTimeMs`、`totalElapsedMs`、`trustScore`、`branch`）。 |
| `src/game/resultGenerator.ts` | 档案生成：`computeArchiveProfile()`、趣味风格标签 `STYLE_TAGS`。 |
| `src/game/store.ts` | Zustand 全局状态：会话生命周期、`answerQuestion`、`advance`、自动保存、设置、后续访谈。 |

提示：修改分支反馈文案时无需触碰题目本身；请保持反馈中性（不评价选项优劣、不推荐某个答案）。

---

## 调研数据：存储、查看与导出

### 本地存储（默认模式）

未配置 `VITE_SURVEY_API_URL` 时，全部数据保存在当前浏览器的 LocalStorage 中，不发送到任何服务器，也没有第三方统计或追踪脚本。

| 键 | 位置 | 内容 |
| --- | --- | --- |
| `cell01.survey.v1.sessions` | LocalStorage | `GameSession[]`：会话状态、分支、各题 `AnswerRecord`、后续访谈 `followUp`。 |
| `cell01.survey.v1.responses` | LocalStorage | `ResponseRecord[]`：每答一题生成一条扁平记录（用于导出与统计）。 |
| `cell01.game.v1.currentSessionId` | LocalStorage | 当前进行中/最近会话的 ID（用于「继续上次任务」）。 |
| `cell01.settings.v1` | LocalStorage | 音效、减少动态效果、打字机开关。 |
| `cell01.admin.v1.unlocked` | sessionStorage | 管理页本次标签页是否已解锁（关闭标签页即失效）。 |

每次作答、推进节点都会自动保存；中途关闭页面后再次打开封面会显示「继续上次任务（已完成 n/17 题）」。同一浏览器同一时间只保留一个「进行中」会话：开始新任务会提示旧进度将无法续玩（已记录作答仍保留在本机）。

匿名标识：会话 ID 形如 `S-<时间>-<4位随机码>`，参与者匿名编号形如 `P-<6位随机码>`（演示数据为 `DEMO-S-…` / `DM-…`），不含任何个人信息。

### 玩家端：个人协作档案

到达结局后进入《CELL-01 人机科研协作档案》页（`/#/archive`）：

- **保存档案图片（PNG）**：用 Canvas 在本机绘制一张协作档案卡片并下载，文件名 `CELL-01-archive-<匿名编号>-<YYYYMMDD-HHmm>.png`。
- **复制档案摘要**：把文字摘要（匿名编号、方向、协作模式、最终权限、查阅顺序、信任变化、给未来伙伴的信等）复制到剪贴板；支持系统分享的浏览器也可直接分享。
- **下载个人档案 JSON**：`CELL-01-archive-<匿名编号>-<时间戳>.json`，含档案与完整作答/会话数据，便于参与者留存。
- **再体验一次**：回到封面开始新会话。
- **后续访谈意愿与活动反馈**（选填，可单独提交）：是否愿意参加简短后续访谈（愿意 / 不愿意 / 还不确定）+ 文字反馈；匿名保存，不收集联系方式；活动当天有意愿者请现场直接联系研究人员。

所有导出与分享都在本机浏览器内完成，不会上传到第三方。

### 管理页：查看统计与导出

入口：封面底部「研究人员入口」→ 输入口令（默认 `CELL01-ADMIN`，可用 `VITE_ADMIN_ACCESS_CODE` 覆盖）。解锁仅限当前标签页，可随时点「锁定」。

1. **数据范围筛选**：`全部数据` / `仅正式数据` / `仅演示数据`。下方所有统计、列表、导出都遵循当前筛选。
2. **总览**：参与人数（同意知情同意）、完成人数与完成率、进行中、暂未参与/退出数、平均完成用时、会话总数、作答题数，以及正式/演示数量。
3. **三大维度**：公众期待、公众顾虑、公众信任的对应题组分布。
4. **信任六阶段**：Q08–Q12、Q14 的评分分布与均值，以及相邻阶段配对变化（仅统计两阶段均给出 0–4 分的参与者；T6 记为信息不足不参与计分）。
5. **各题分布**：Q01–Q17 逐题统计（Q02 为平均分配点/占比，Q06 为查阅率与首次查阅，Q13 为最先查阅与查阅率，Q15 为方案分布与权限调整率，Q16 为入选频次，Q17 为提交/跳过与原文列表）。
6. **后续访谈反馈**：统计愿意/不愿意/不确定人数与文字反馈。
7. **会话明细表**：每个会话的状态、进度、匿名编号、时间；「查看档案」跳转到该会话的档案页。
8. **导出**（在当前浏览器内生成并下载，UTF-8 带 BOM、`\r\n` 换行，Excel 可直接打开）：

| 导出按钮 | 文件名 | 内容 |
| --- | --- | --- |
| 导出作答明细 CSV | `CELL-01-responses-<范围>-<YYYYMMDD-HHmm>.csv` | 一行一题，22 列（见下表）。 |
| 导出会话 CSV | `CELL-01-sessions-<范围>-<YYYYMMDD-HHmm>.csv` | 一行一会话，14 列。 |
| 导出 JSON 备份 | `CELL-01-survey-<范围>-<YYYYMMDD-HHmm>.json` | `{ exportedAt, filter, sessions: [...], responses: [...] }` 完整备份。 |

作答明细 CSV 的 22 列：

`response_id`, `participant_id`, `session_id`, `is_demo`, `chapter_id`, `chapter_number`, `chapter_title`, `question_id`, `question_number`, `question_title`, `dimension`, `dimensions`, `option_ids`, `option_labels`, `answer_text`, `answer_detail`（`answerData` 的 JSON 字符串）, `trust_score`（0–4 或空）, `branch`（分支摘要）, `completed`, `answered_at`, `response_time_ms`, `total_elapsed_ms`

会话 CSV 的 14 列：

`session_id`, `participant_id`, `is_demo`, `status`, `consent`, `current_node`, `answered_count`, `created_at`, `started_at`, `completed_at`, `updated_at`, `branch`, `followup_willing`, `followup_feedback`

9. **演示数据**：
   - 「载入演示数据」会生成 **27 份演示会话**（24 份已完成 17 题 + 2 份进行中，分别答到第 6、11 题 + 1 份拒绝知情同意）与 **425 条作答**；使用固定种子 `20261127` 确定性生成，全部标记 `is_demo=true`，内容为合成数据，不来自真实调研。
   - 「清除演示数据」只删除 `is_demo=true` 的会话与作答，不影响正式参与者数据。
   - 「清空全部」有二次确认，并提示先导出 JSON 备份；不会删除已下载到本机的导出文件。

> 分析正式结果时请将筛选切到「仅正式数据」，避免演示数据混入统计。

不打开管理页也可以直接查看原始数据：浏览器开发者工具 → Application / 存储 → Local Storage，查看上表三个键的 JSON。

---

## 后端数据接口（预留）

数据访问被抽象为 `SurveyAdapter`（`src/services/surveyAdapter.ts`）：

- 默认 `LocalSurveyAdapter`：纯 LocalStorage。
- 配置 `VITE_SURVEY_API_URL` 后启用 `HttpSurveyAdapter`（`src/services/httpSurveyAdapter.ts`）：
  - **本地优先**：所有写入先落 LocalStorage，断网也能完整演示；
  - **异步镜像**：`POST` 失败只在控制台提示一次，不打断玩家；
  - **读取**：管理页读取会话/作答时优先请求远端，失败或格式不符时自动回退本地数据；
  - 清空操作在清理本地后同时调用对应 `DELETE` 接口。

任何满足以下契约的服务端均可直接对接（请求与响应均为 `application/json`，需允许跨域 CORS）：

| 方法 | 路径 | 请求体 | 期望响应 |
| --- | --- | --- | --- |
| `POST` | `/sessions` | `GameSession` JSON（新会话创建/每次推进都会推送 upsert） | 任意 2xx 且响应体为合法 JSON（如 `{"ok":true}`） |
| `GET` | `/sessions` | — | `{ "sessions": GameSession[] }` |
| `POST` | `/responses` | `ResponseRecord` JSON（每答一题推送一次） | 任意 2xx 且响应体为合法 JSON |
| `GET` | `/responses` | — | `{ "responses": ResponseRecord[] }` |
| `DELETE` | `/admin/sessions` | — | 任意 2xx JSON（清空全部数据） |
| `DELETE` | `/admin/sessions?demo=1` | — | 任意 2xx JSON（仅删除 `isDemo: true` 的数据） |

数据模型见 `src/game/types.ts`（`GameSession`、`ResponseRecord`、`AnswerRecord`、`FollowUpRecord`、`BranchState`）。

> 安全提示：`GET /sessions` 与 `GET /responses` 会返回全量匿名数据，`DELETE /admin/*` 可删除数据。**正式部署时必须由服务端对读接口与管理接口做鉴权**（例如反向代理 + 登录会话/Token），不要直接暴露在公网；前端口令门只防误入，不防攻击。

---

## 正式部署建议

### GitHub Pages 自动部署（本项目已配置）

仓库包含 `.github/workflows/deploy.yml`：每次 push 到 `main`（或手动触发）时，GitHub Actions 会依次执行 `npm ci` → `npm test` → `npm run build`，并把 `dist/` 发布到 GitHub Pages，地址为 <https://air-M1373201.github.io/CELL-01/>。

- 首次启用只需在仓库页面进入 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions** 并保存（之后每次 push 自动部署，可在 Actions 标签页查看进度）。
- `vite.config.ts` 使用相对基路径 `base: './'`，应用路由为 `HashRouter`，因此构建产物既可本地 `npm run preview`（`http://localhost:4173/`），也可直接挂在 `/CELL-01/` 子路径下；运行时引用的 `public/` 资源（底图等）通过 `import.meta.env.BASE_URL` 拼接。
- GitHub Pages 为纯静态托管：数据仍保存在各自浏览器 LocalStorage 中（每位访客的数据互不相通），页面上的本地口令只是演示用途。若需集中收集调研数据或保护管理页，仍需按下文对接后端并做服务端鉴权。

### 真实活动部署清单

第一版以本地运行与面试演示为目标，未包含服务端。若要用于真实线下活动，建议：

1. `npm run build` 后将 `dist/` 部署到任意静态托管（或 CDN）。
2. 使用上面任一后端（Node/Express、FastAPI、Supabase、Cloudflare Workers 等）实现 6 个接口，并加上：
   - 管理接口与读接口的服务端鉴权（仅研究人员持有凭据）；
   - HTTPS、请求体大小限制（Q17 文本 ≤ 500 字已在端上限制）、基础限流；
   - 持久化数据库与定期备份（`GET /responses` 即可做完整导出）。
3. 确认活动告知与隐私说明与实际数据用途一致；不要新增任何个人信息字段。
4. 活动前用「仅演示数据」检查管理页与导出，活动结束后筛选「仅正式数据」导出分析。

---

## 设计决策与实现说明

- **技术栈**：React 18 + TypeScript（strict）+ Vite 6 + Tailwind CSS 3 + Framer Motion 11 + Zustand 5 + React Router 6（HashRouter）；字体 Orbitron / Rajdhani 通过 `@fontsource` 只打包 latin 子集，无外部 CDN 请求；图标基于 `lucide-react` 包装（`src/components/ui/Icon.tsx`）。
- **动态画面**：未使用 Three.js，而是用 Canvas 2D + SVG + CSS/Framer Motion 实现——实验室背景与粒子/数据流（`LabEnvironment.tsx`）、CELL-01 全息核心呼吸/旋转/思考/异常状态（`CELL01Core.tsx`，Canvas）、虚拟细胞与细胞器热点（`VirtualCell.tsx`，SVG）、14 种剧情场景（`SceneScenesA/B.tsx`）、6 种模式动态生成的预测曲线（`PredictionChart.tsx`）、启动序列（`BootSequence.tsx`）、章节过场与全息弹窗。原因：本机演示性能稳定、包体更小、低端设备与移动端更流畅；视觉上通过多层光晕、扫描线、网格与参考图 `references/整体视觉风格参考.png` 保持一致。`public/assets/lab-backdrop.png` 为依据参考图生成并放在本地的实验室背景底图（同文件见 `vibe_images/`）。
- **中性呈现**：所有选项卡片等宽、同等样式，选中态只表达「已选」；不设推荐标记、不用红绿暗示、不因选项改变反馈语气倾向；角色反馈只陈述「已记录/已设定」与剧情事实。
- **反馈中的变量**：Q03 协作模式只改变 CELL-01 的说话前缀（指令式/建议式/商量式）；Q04/Q15 权限以相同的 3 条开关展示；Q02 分配结果只回显点数。
- **结局不做评分**：档案仅按三大维度回顾选择与信任变化；「协作风格标签」四种（积极的 AI 协作者 / 谨慎的科研探索者 / 理性的风险监督者 / 开放的未来探索者）是趣味描述，页面原文注明「不是人格分类或心理测评，也不代表任何优劣」。
- **时长**：需求文档给出的参考时长为 10–15 分钟；当前实现的完整体验约 8–12 分钟（取决于阅读与查阅程度），已涵盖全部 17 题与结局。
- **演示口令**：`VITE_ADMIN_ACCESS_CODE` 是构建期内联值，仅用于演示，不能作为生产环境的安全边界。
- **构建体积**：单 JS 产物约 639 kB（gzip 约 196 kB），Vite 会提示超过 500 kB；为保持演示简单未做代码分割，后续可按路由懒加载 `AdminPage` / `ArchivePage` 优化。
- **favicon**：`public/favicon.svg`（深色圆角方块 + 青色细胞环/紫色核）。

---

## 测试与质量

- `npm test`：7 个测试文件、71 个用例，覆盖题目数据不变量（`data.test.ts`）、分支与权限规则（`branching.test.ts`）、作答记录（`recordBuilder.test.ts`）、档案生成（`archiveProfile.test.ts`）、CSV/摘要导出（`exportCsv.test.ts`）、演示数据（`demoData.test.ts`）、状态与本地持久化（`store.test.ts`）。
- `npm run typecheck` 与 `npm run build` 均通过（TypeScript strict，开启 `noUnusedLocals` / `noUnusedParameters`）。
- 端到端冒烟验证：开发过程中使用 Playwright（`playwright-core`，以 `npm i --no-save` 临时安装，**未写入 `package.json`**）驱动本机 Chrome，在 1440×900 桌面与 390×844 移动视口完整走通：封面 → 启动序列 → 序章（知识库、设置、打字机开关与点击正文跳过、静音）→ 知情同意 → Q01（含中途退出与「继续上次任务」）→ Q02–Q17（含禁用态、权限微调、信件）→ 档案页（PNG / 复制摘要 / JSON / 后续访谈）→ 管理页（错误口令、演示数据载入/筛选/统计、三种导出、查看档案、清除演示、清空全部、锁定）→ 移动端关键页面，并检查横向溢出与 `NaN`。该脚本不随仓库交付。

---

## 目录结构

```
CELL-01/
├─ index.html
├─ public/
│  ├─ favicon.svg
│  └─ assets/lab-backdrop.png        # 实验室背景底图
├─ references/                       # 视觉风格参考图（需求提供）
├─ src/
│  ├─ main.tsx / App.tsx             # 入口、HashRouter 路由（/ /story /archive /research-admin）
│  ├─ index.css                      # Tailwind 与全息风格样式（光晕、扫描线、角标、reduce-motion）
│  ├─ data/
│  │  ├─ story.ts                    # 剧情节点（36 个）
│  │  ├─ questions.ts                # 17 道调研题目及全部选项/阶段元数据
│  │  ├─ directions.ts               # 四个研究方向的剧情化内容
│  │  ├─ chapters.ts                 # 章节定义
│  │  ├─ knowledge.ts                # 科普知识卡
│  │  └─ organelles.ts               # 细胞器说明
│  ├─ game/
│  │  ├─ types.ts                    # 全部数据模型
│  │  ├─ store.ts                    # Zustand 状态与自动保存
│  │  ├─ branching.ts                # 分支/权限规则、反馈台词
│  │  ├─ recordBuilder.ts            # 作答校验与记录生成
│  │  └─ resultGenerator.ts          # 协作档案与趣味风格标签
│  ├─ hooks/                         # useTypewriter（可跳过打字机）、useSfx（音效）
│  ├─ services/
│  │  ├─ surveyAdapter.ts / localSurveyAdapter.ts / httpSurveyAdapter.ts / surveyService.ts
│  │  ├─ storageKeys.ts / ids.ts     # 存储键与匿名 ID
│  │  ├─ exportCsv.ts                # CSV / JSON 下载、摘要文本
│  │  ├─ adminStats.ts               # 管理页统计
│  │  ├─ demoData.ts                 # 确定性演示数据
│  │  ├─ archiveImage.ts             # Canvas 绘制档案 PNG
│  │  └─ sound.ts                    # Web Audio 合成音效
│  ├─ components/
│  │  ├─ cover/BootSequence.tsx      # 启动序列
│  │  ├─ scene/                      # 实验室环境、14 种场景、预测曲线
│  │  ├─ cell/                       # CELL-01 核心、虚拟细胞
│  │  ├─ story/                      # DialogueBox、章节过场/知识库/设置/确认弹窗
│  │  ├─ interactions/               # 各题交互（Ch1/Ch2）与通用部件
│  │  └─ ui/                         # Holo 全息组件（Panel/Button/Modal/Toggle/…）、Icon
│  ├─ pages/                         # CoverPage、StoryPage、ArchivePage、AdminPage
│  └─ test/                          # 7 个 Vitest 测试文件与 helpers
├─ .env.example
├─ package.json / package-lock.json
├─ vite.config.ts / tsconfig*.json / tailwind.config.js / postcss.config.js
├─ 开发需求.docx / 剧情与调研题目.docx
└─ README.md
```

---

## 已实现与未实现

### 已实现

- 封面任务大厅：动态实验室场景与 CELL-01 核心、启动序列（可跳过）、开启/继续任务、查看上次档案、关于、显示与音效设置、研究人员入口。
- 完整主线：序章知情同意 → 6 章 → 17 题（每个互动节点都有对应反馈节点与专属场景画面）→ 结局档案页；每章开始有章节过场。
- 17 题全部按正式调研内容实现：Q01（A–E、E 随机分配）、Q02（6 点分配 5 项、可为 0）、Q03、Q04（4 种协议）、Q05、Q06（5 项自由查阅并记录顺序）、Q07、Q08–Q12 与 Q14（信任 6 级，T6 为 `null`，展示上一阶段标记）、Q13（先选优先仍可继续查阅并记录顺序）、Q15（A–E + 3 项权限微调开关）、Q16（8 选 3）、Q17（选填信件，可跳过）。
- 动态画面与状态：CELL-01 呼吸/旋转/思考/分析/警报/完成状态、虚拟细胞观察舱（细胞器热点 + 启动模拟）、6 种模式的预测曲线、实验室数据流/扫描线/粒子、系统警报与权限锁定动效、14 种剧情场景。
- 选择反馈：协作模式影响 CELL-01 口吻；权限协议/重签实时反映在权限面板；Q01 方向贯穿第 3–5 章全部报告与异常事件文案；Q07 展示方式、Q13 查阅顺序、Q16 保障机制均在档案中体现。
- 自动保存与续玩；打字机可点击正文或按钮跳过，可整体关闭；音效 Web Audio 合成、默认开启可一键静音；减少动态效果；键盘可操作、不依赖 hover；移动端响应式。
- 个人协作档案：PNG 卡片、复制摘要/系统分享、个人 JSON 下载、再体验一次、后续访谈意愿与反馈。
- 研究人员管理页：口令门与锁定、数据范围筛选、总览 KPI、三大维度、信任六阶段与配对变化、各题分布、后续访谈、会话明细、查看指定会话档案、作答明细 CSV（22 列）/ 会话 CSV（14 列）/ JSON 备份导出、载入/清除演示数据、清空全部（二次确认）。
- 预留后端适配器（`VITE_SURVEY_API_URL`）与 6 个 REST 接口契约；本地优先、失败回退。
- 演示数据生成器（27 会话 / 425 作答，固定种子）；71 个单元测试；类型检查与生产构建通过；已用 Playwright 在桌面与移动视口走通全流程并修复发现的问题。

### 未实现 / 后续可扩展

- 真实后端服务、数据库与服务端鉴权（当前仅前端预留接口与本地口令演示）。
- 管理页高级分析（交叉分析、按时间筛选、图表图片导出）与分页/搜索。
- 原生 `.xlsx` 导出（现以带 BOM 的 CSV 替代，Excel 可直接打开）。
- 后台可视化配置剧情/题目（当前在源码数据文件中修改并重新构建）。
- 多语言/国际化、无障碍深度审计（已做基础键盘与读屏标签支持）。
- 端到端自动化测试脚本未纳入仓库（依赖体积与浏览器路径绑定，仅开发期临时使用）。
- 不包含任何真实生物学实验模拟或真实科研数据。
