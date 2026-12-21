# CELL-01：你的第一位 AI 科研伙伴

面向初高中学生的沉浸式科幻互动科普调研网站，服务于 iGEM 团队「虚拟细胞与 AI Agent 自迭代」项目的线下科普活动线上调研环节。

玩家以「新晋科研探索员」身份接入 AI 科研伙伴 CELL-01，在 6 个章节的虚拟科研任务中完成 12 道主线调研题（方向选择、系统升级分配、权限协议、虚拟细胞观察、报告信息优先级选择、四轮信任标度、预测偏差事件、重新授权、保障机制选择），在 7 个与剧情发展阶段对应的场景阅读七张科普知识卡（K01–K07：其中 5 张随剧情自动弹出、K05 在 Q06 报告条目旁提供入口、K04 仅在知识档案中自由查阅），并在最终《CELL-01 人机科研协作档案》页留下一封选填的信（Q17）。玩家的每一次选择既推动剧情与画面反馈，也作为匿名调研数据记录在案，供研究人员在独立的管理页查看与导出。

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
npm test             # 运行单元测试（Vitest，8 个文件 92 个用例）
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
| `/#/story` | 主线剧情 | 序章 + 第 1–6 章 + 12 题 + 对应反馈节点；共 30 个节点，其中 5 个节点在对话指定台词后自动弹出科普知识卡（读后或跳过后回到原剧情），Q06 锁定报告内另设 K05 卡片入口；完成后自动跳转档案页。无进行中会话时自动回到封面。 |
| `/#/archive` | 协作档案 | 默认展示最近一次完成的会话；`/#/archive?sessionId=<会话ID>` 可查看指定会话（管理页「查看档案」即用此方式）。档案页内可直接封存、修改或跳过选填留言（Q17）。 |
| `/#/research-admin` | 研究人员管理页 | 口令门 → 数据总览、各题分布、会话明细、导出、演示数据管理。与玩家端完全分离（玩家端没有任何进入管理页或查看他人数据的入口，仅封面底部有低调的「研究人员入口」）。 |

### 设置与无障碍

封面右上角齿轮 / 剧情页 HUD 打开「显示与音效设置」：

- **音效与提示音**：默认开启，HUD 右上角喇叭按钮可一键静音；所有音效由 Web Audio 实时合成，无任何背景音乐文件。
- **减少动态效果**：默认跟随系统 `prefers-reduced-motion`；开启后减弱粒子、扫描线、过渡与自动播放动画，并缩短章节过场。
- **打字机文字效果**：默认开启；对话逐字显示时点击**对话正文**或「显示全文」按钮即可立即显示全文；关闭后对话直接完整显示。

其他交互约定：所有关键操作均为按钮/开关，不依赖 hover；焦点可见、支持键盘操作；选项卡片无论是否「热门」都使用相同的尺寸、边框与动效。

---

## 调研流程与题目

序章（知情同意）→ 第 1 章「我们的第一项任务」（Q01–Q02）→ 第 2 章「建立我们的协作协议」（过渡节点 `ch2_link` + Q04）→ 第 3 章「第一次意外发现」（观察舱 `ch3_explore` + Q05–Q07）→ 第 4 章「一份不断完善的研究报告」（Q08、Q11，Q09/Q10 为剧情叙事节点）→ 第 5 章「并不完美的伙伴」（Q12、Q14、Q15）→ 第 6 章「写给未来的 CELL-01」（Q16）→《CELL-01 人机科研协作档案》页（选填留言 Q17 + 后续访谈）。**共 12 道主线调研题 + 1 道选填留言**。

| 题号 | 章节 | 题目 | 作答形式 | 主维度（次维度） | 记录要点 |
| --- | --- | --- | --- | --- | --- |
| Q01 | 1 | 四封合作邀请 | 单选 A–E | 公众期待 | E 由系统按会话 ID 确定性随机分配研究方向 |
| Q02 | 1 | 系统升级计划 | 6 个升级点分配到 5 项功能（可 0 点） | 公众期待 | 各功能点数，总和必须为 6 |
| Q04 | 2 | 签署权限协议 | 单选 A–D | 公众顾虑（信任） | 映射为 3 项初始权限预设（常规分析 / 提出假设 / 调整方案）；默认协作状态统一为「助手模式」 |
| Q05 | 3 | 意料之外的研究结果 | 单选 A–D | 公众顾虑（信任） | |
| Q06 | 3 | 打开研究报告 | 5 个问题中**恰好选择两项**优先关注，提交后锁定并统一展示五项完整报告 | 公众信任（顾虑） | 五问首次呈现顺序（按会话随机、会话内稳定）、最终选择两项（按选择顺序）、提交时间、是否提交；仅表示信息需求优先级 |
| Q07 | 3 | 这份报告可以公开吗？ | 单选 A–D | 公众顾虑 | |
| Q08 | 4 | 初始预测 | 信任 6 级 | 公众信任 | T1–T5 → 0–4 分；T6「信息不足，无法判断」→ `null` |
| Q09 | 4 | 解释与局限（剧情叙事节点） | 无作答（保留解释、局限与审核说明） | — | 不记录作答 |
| Q10 | 4 | 专业人员审核（剧情叙事节点） | 无作答（保留人工审核与独立验证说明） | — | 不记录作答 |
| Q11 | 4 | 独立验证 | 信任 6 级 | 公众信任 | 同上（独立实验初步支持预测后） |
| Q12 | 5 | 一条紧急消息 | 信任 6 级 | 公众信任 | 同上（新证据与原预测矛盾后） |
| Q14 | 5 | CELL-01 的修正报告 | 信任 6 级 | 公众信任 | 同上（修正报告后） |
| Q15 | 5 | 重新签署协作协议 | 单选 A–E + 3 项权限开关微调 | 公众信任（顾虑） | 方案、最终权限、是否相对原协议调整 |
| Q16 | 6 | 未来系统建设计划 | 8 项中选 3 项 | 公众顾虑（信任） | 选择的 3 项（按选择顺序） |
| Q17 | 档案页 | 给未来科研伙伴的一封信 | 选填文本（最多 500 字，可跳过） | 公众期待（顾虑、信任） | 原文或 `skipped=true`；在协作档案页填写、修改或跳过，按同一 response id 覆盖保存 |

题号保持原编号、不重排不复用：原 Q03「选择你的科研伙伴」（协作模式题）与 Q13「你最想知道什么？」（档案查阅题）已删除，二者涉及的协作模式分支、档案查阅场景与调查档案已一并移除；CELL-01 的协作状态统一为默认「助手模式」（`DEFAULT_COLLABORATION_MODE`，旧存档缺失该字段时安全回退）。Q02 完成后经过渡节点 `ch2_link`（协作链路已建立 + K02 触发）进入 Q04；Q12 作答后经 `ch5_fb12`（研究所启动问题调查 + K06）直接进入 Q14；Q14 作答后经 `ch5_fb14`（修正报告归档 + K07）进入 Q15；Q16 作答后经 `ch6_fb16` 与 `ch6_fb17` 直接完成并跳转档案页。Q09、Q10 仍为第 4 章剧情叙事节点（无作答、不记录）。

信任四阶段（Q08、Q11、Q12、Q14 对应）：初始信任 → 信任建立 → 信任受损 → 信任修复。报告中的解释、局限、人工审核与独立验证说明保留在剧情对话与报告中。

### 七张科普知识卡：触发位置与记录

保留七张独立弹窗卡片及原有视觉风格，触发机制由「完成某道题后」改为「剧情发展到相关科研情境」。触发规则定义在 `src/data/knowledge.ts` 的 `trigger` 字段（`auto` 自动弹出 / `report-entry` 报告内入口 / `archive-only` 仅档案）。

| 卡片 | 触发类型与实际位置 | 触发前引导台词所在节点 | 关闭后衔接 |
| --- | --- | --- | --- |
| K01 虚拟细胞能做什么？ | `auto` · `prologue` 第 3 句（索引 2）后——CELL-01 介绍虚拟细胞之后、研究方向选择之前 | `prologue`（CELL-01 介绍自身与虚拟细胞后） | 下一句引导至 Q01 研究方向邀请 |
| K02 当 Agent 遇见虚拟细胞 | `auto` · `ch2_link` 末句后——Q02 完成后、Q04 开始前 | `ch2_link`（升级点已分配，CELL-01 说明协作链路与「助手模式」后引出自主权限） | 主按钮「设置自主权限」→ Q04 |
| K03 数据不足时，虚拟细胞靠什么做预测？ | `auto` · `ch3_q05` 第 3 句（索引 2，末句）后——异常预测出现后、正式作答前 | `ch3_q05`（Q05 异常预测呈现后、选项作答前） | 返回 Q05 选项作答 |
| K04 模型给出的‘相似’，究竟在比较什么？ | `archive-only` · 四方向剧情均无相似性分析场景，不自动弹出 | — | 仅可在「科普知识档案」自由查阅（标记「档案」） |
| K05 AI 的‘黑盒’究竟黑在哪里？ | `report-entry` · Q06 提交并展示完整报告后，在「分析过程」条目旁提供「阅读知识卡 K05」入口 | Q06 锁定报告内「分析过程 · 推理过程说明」条目旁（「阅读知识卡 K05」按钮，`data-testid="q06-open-k05"`） | 点击「关闭并返回报告」或「跳过」关闭弹窗后仍停留在报告态，再点「继续研究」进入 `ch3_fb06` |
| K06 预测不等于事实 | `auto` · `ch5_fb12` 末句后——Q12 作答后，研究所启动问题调查时 | `ch5_fb12`（研究所已启动问题调查，正在核对预测偏差来源后引出 K06） | 主按钮「查看修正报告」→ Q14 |
| K07 AI 能从自己的错误中学习吗？ | `auto` · `ch5_fb14` 末句后——Q14 作答后，修正报告归档时 | `ch5_fb14`（修正报告归档后引出 K07） | 后续对话衔接 Q15 重新审视协作协议与权限调整 |

- 所有卡片正文 150–220 个汉字（不含标题与触发台词），按「情境切入 → 科学解释 → 回到本次研究任务」组织；每卡 3 条要点不与正文重复。`triggerLine` 即触发前最后一句台词，测试中校验它确实出现在所在节点的对话中且位于 `getAutoLineIndex()` 位置。
- 卡片状态记录：`cardsShown`（弹窗实际展示）、`cardsOpened`（点击「继续研究」读完；报告内 K05 为「关闭并返回报告」）、`cardsSkipped`（点击「跳过」）、`cardsSeen`（打开或跳过，用于防重复触发）；旧存档在 `hydrate` 时补全：`cardsShown ?? []`、`cardsOpened ?? [...cardsSeen]`、`cardsSkipped ?? []`。同一张卡只自动触发一次，刷新或断点续玩不会重复弹出。
- 所有卡片都会出现在剧情对话区底部的「知识档案」快捷入口中，可随时自由查阅与重读。

结局《CELL-01 人机科研协作档案》只回顾参与者自己的选择与变化，按研究方向、对虚拟细胞与 Agent 功能的期待、AI 自主权限设置倾向、研究报告信息关注重点、四轮信任变化轨迹、对 AI 科研协作的主要顾虑、选择的安全保障措施、开放式反馈（如有）八项组织，**不做人格分类、固定类型划分、排名、价值评判或知识评分**，也不把一次体验解释为长期稳定的价值观。选填留言（Q17）在档案页的「给未来伙伴的信」区块内填写、修改或跳过。

---

## 如何修改剧情与调研题目

内容与逻辑分离：**文案与配置都在 `src/data/` 与 `src/game/`，界面在 `src/components/` 与 `src/pages/`**。修改后运行 `npm test` 与 `npm run typecheck` 校验不变量，再 `npm run build`。

### 1. 剧情节点：`src/data/story.ts`

`STORY_NODES` 数组就是剧情顺序（共 30 个节点：序章 `prologue` 1 个、12 个互动节点 + 14 个反馈节点（含 Q02→Q04 之间的过渡节点 `ch2_link` 与结局节点 `ch6_fb17`）、第 4 章解释与局限/专业人员审核 2 个剧情叙事节点 `ch4_q09` / `ch4_q10`、观察舱探索节点 `ch3_explore` 1 个）。每个节点：

```ts
{
  id: 'ch1_fb01',                       // 唯一 ID
  chapterId: 'ch1',                     // 章节（用于进度条与章节过场）
  kind: 'feedback',                     // prologue | explore | narrative | interaction | feedback
  visual: 'invitations',                // 左侧场景画面（13 种，见 types.ts 的 StoryVisual）
  cellState: 'talking',                 // CELL-01 状态（idle/talking/thinking/analyzing/alert/complete）
  cellStatusLabel: '任务方向已锁定',     // 全息面板顶部状态文字
  sceneLabel: '任务大厅 // 方向已确认',   // 场景左上角标签
  knowledgeCards: ['k01'],             // 对话区底部可自由打开的科普知识卡（最多显示 2 个，id 见 knowledge.ts）
  primaryActionLabel: '规划系统升级',     // 仅反馈/叙事节点：对话读完后主按钮文案
  next: 'ch1_q02',                      // 仅反馈/叙事节点需要显式指定下一个节点
  dialogue: (ctx) => [                  // 可按上下文/作答分支返回多行对话
    { speaker: 'cell', text: '……' },     // speaker: cell | researcher | system；tone?: 'normal' | 'alert' | 'soft'
  ],
}
```

规则：

- **互动节点（`interaction` / `explore`）不写 `next`**，`getNextNodeId()` 会按数组顺序取下一个节点，所以「题目节点后紧跟它的反馈节点」的顺序不能乱。
- **反馈节点与叙事节点（`narrative`）**必须写 `next`。`primaryActionLabel` 就是玩家读完后看到的主按钮文字。`narrative` 节点（如 `ch4_q09`、`ch4_q10`）只推进剧情、不产生作答记录。
- 序章由 `giveConsent(true)` 直接跳转到 `ch1_q01`；最后一个反馈节点 `ch6_fb17.next = COMPLETE_NODE_ID`，触发结局跳转档案页；选填 Q17 不在剧情节点中，而是在档案页由 `saveArchiveLetter` 直接写入。
- 自动科普卡片由 `src/data/knowledge.ts` 的 `trigger` 决定（不再是旧的 `triggerNodeId`）：
  - `{ type: 'auto', nodeId, afterLineIndex? }`：对话显示到第 `afterLineIndex` 句（省略则为末句）后，若 `cardsSeen` 不含该卡则暂停剧情并弹出；点击「继续研究」调用 `markCardOpened`（写入 `cardsOpened` 与 `cardsSeen`），点击「跳过」调用 `markCardSkipped`（写入 `cardsSkipped` 与 `cardsSeen`）；弹窗实际出现时调用 `markCardShown`。`triggerLine` 是对应节点对话中的最后一句引导台词，便于测试校验一致性。
  - `{ type: 'report-entry', questionId: 'Q06', itemId: 'process' }`：在 Q06 锁定报告的指定条目旁渲染入口按钮（`getReportEntryCard()` 查询），点开为 `mode="report"` 的卡片弹窗，关闭/跳过回到报告态。
  - `{ type: 'archive-only' }`：不自动弹出，仅在知识档案自由查阅（K04）。
  `knowledgeCards` 仅控制对话区底部的自由查阅快捷入口。
- 台词可用 `ctx`（`StoryContext`）：`ctx.direction`（当前研究方向内容）、`ctx.collaborationMode`（恒为默认「助手模式」）、`ctx.initialProtocol`、`ctx.initialPermissions`、`ctx.finalPermissions`、`ctx.answers` 等。分支反馈台词生成函数集中在 `src/game/branching.ts`。
- 新增/修改 `visual` 需在 `src/components/scene/SceneStage.tsx` 中注册对应场景组件（`SceneScenesA.tsx` / `SceneScenesB.tsx`）。

### 2. 调研题目：`src/data/questions.ts`

- `QUESTIONS`：13 道题（12 道主线题 + 1 道选填 Q17）的题干、选项、维度、`researchPurpose` 与作答类型 `kind`（`single` / `allocation` / `priority-pair` / `trust` / `permissions-reauth` / `multi3` / `open`）。导出 `MAIN_QUESTIONS`（12 道主线）、`OPTIONAL_QUESTIONS`（`[Q17]`）、`ARCHIVE_LETTER_QUESTION_ID = 'Q17'`。`q.number` 保留原始题号（Q01–Q08 为 1–8，Q11–Q17 为 11–17；Q03、Q09、Q10、Q13 已移除或不再作答，题号不重排、不复用）。
- 各题选项常量：`UPGRADE_AREAS`（Q02，5 项）、`TRUST_OPTIONS`（6 级与分数，用于 Q08 / Q11 / Q12 / Q14）、`TRUST_STAGES`（四阶段元数据）、`REPORT_INFO_ITEMS`（Q06，5 个问题及统一报告回答）、`PROTOCOL_OPTIONS`（Q04 预协议 → 3 项权限 `{ routine, hypothesis, plan }`）、`REAUTH_OPTIONS`（Q15，A–E）、`SAFEGUARD_ITEMS`（Q16，8 项）与 `SAFEGUARD_TARGET_COUNT = 3`。
- Q06 的五个选项稳定 ID 为 `basis` / `process` / `limitations` / `human_review` / `validation`（`label` 为问题全文，`title` 为短标题：预测依据 / 分析过程 / 出错可能 / 人工审核情况 / 独立验证状态）。首次呈现顺序由 `getQ06PresentationOrder(sessionId)` 按会话 ID 确定性洗牌（会话内稳定）；无论选择哪两项，提交后统一的五项完整报告始终按 `REPORT_INFO_ITEMS` 固定顺序展示。
- 只改文案（题干、选项文字、`researchPurpose`）直接编辑对应字符串即可；**不要改变正式题目的含义、选项数量与计分规则**。
- 若确实需要增删题目，需同步：`src/game/types.ts` 的 `QuestionId`、`src/data/story.ts`（互动 + 反馈节点）、`src/components/interactions/InteractionsCh1.tsx` / `InteractionsCh2.tsx` 与 `InteractionSwitch.tsx`（界面）、`src/game/recordBuilder.ts`（作答校验与记录）、`src/game/resultGenerator.ts`（档案）、`src/data/chapters.ts` 的 `TOTAL_QUESTIONS`、`src/game/store.ts` 的旧节点迁移表 `LEGACY_NODE_REMAP`、`src/services/adminStats.ts` / `exportCsv.ts` / `demoData.ts` 以及 `src/test/` 中的相关断言。

### 3. 研究方向内容：`src/data/directions.ts`

Q01 的 A–D 四个方向（疾病研究 / 药物研发 / 个体化医学研究 / 基础生命科学研究）在第 3–5 章出现的全部剧情化内容：`programName`、`unexpectedFinding`、`preliminaryConclusion`、`predictionBasis`、`analysisLogic`、`modelLimitations`、`validationResult`、`errorCause`、`correctionReport`、`displayTitle` 等。选项 E「暂无明确偏好」由 `pickRandomDirection(sessionId)` 在四个方向中确定性随机分配。

### 4. 其他内容数据

| 文件 | 内容 |
| --- | --- |
| `src/data/chapters.ts` | 各章编号、标题、副标题、目标；`TOTAL_QUESTIONS = 12`。 |
| `src/data/knowledge.ts` | 7 张科普知识卡 K01–K07：标题、一句话标签、150–220 字正文、3 条要点、触发规则 `trigger`（`auto` / `report-entry` / `archive-only`）与触发衔接台词 `triggerLine`；辅助函数 `getAutoCardsForNode()`、`getPendingAutoCard()`、`getReportEntryCard()`、`isArchiveOnlyCard()` 等。 |
| `src/data/organelles.ts` | 虚拟细胞观察舱的 3 个细胞器（细胞核、线粒体、细胞膜）说明。 |

### 5. 交互界面与分支逻辑

| 文件 | 负责 |
| --- | --- |
| `src/components/interactions/InteractionSwitch.tsx` | 节点 → 交互组件映射（含观察舱 `explore`）。 |
| `src/components/interactions/InteractionsCh1.tsx` | Q01、Q02（以及左侧对应的邀请函、升级面板场景）；Q04 权限协议面板。 |
| `src/components/interactions/InteractionsCh2.tsx` | 观察舱探索、Q04–Q16（研究报告五选二 `ReportPriorityPicker` 及其内嵌的 K05 报告入口 `KnowledgeAutoCard mode="report"`、预测曲线、信任标度、协议重签 + 权限微调、保障机制）；Q17 留言已移至 `src/pages/ArchivePage.tsx` 的 `LetterPanel`。 |
| `src/components/story/StoryOverlays.tsx` | 知识档案、自动科普卡片 `KnowledgeAutoCard`（`auto` 与 `report` 两种模式，共用导出的 `KnowledgeCardBody`）、章节过场、设置与确认弹窗。 |
| `src/components/scene/*` | 左侧场景画面（`SceneStage.tsx` 路由、`SceneScenesA/B.tsx` 各场景 SVG、`PredictionChart.tsx` 预测曲线、`LabEnvironment.tsx` 实验室背景与粒子）。 |
| `src/components/cell/*` | CELL-01 全息核心（Canvas）与虚拟细胞（SVG + 动效 + 细胞器热点）。 |
| `src/game/branching.ts` | 方向/权限解析、默认协作状态 `DEFAULT_COLLABORATION_MODE = 'assistant'` 与 `resolveCollaborationMode()`、各题反馈台词、Q15 预设方案与微调规则、Q04 权限默认值、Q06 五问首次呈现顺序 `getQ06PresentationOrder()`。 |
| `src/game/recordBuilder.ts` | 各题作答的规范化与校验（如 Q02 总和为 6、Q06 恰好两项、Q16 恰好 3 项、Q17 留言/跳过），生成 `AnswerRecord` 与 `ResponseRecord`（含 `responseTimeMs`、`totalElapsedMs`、`trustScore`、`branch`）。 |
| `src/game/resultGenerator.ts` | 档案生成 `buildArchiveProfile()`：按八项回顾实际选择（研究方向、期待、权限倾向、Q06 关注重点与呈现顺序、四轮信任轨迹、顾虑、保障措施、信件），不做风格标签或人格分类。 |
| `src/game/store.ts` | Zustand 全局状态：会话生命周期、旧存档迁移 `LEGACY_NODE_REMAP`、`answerQuestion`（Q06 支持 `{ stay: true }` 留在锁定报告态）、`completeAnsweredNode`、`advance`、卡片记录 `markCardShown` / `markCardOpened` / `markCardSkipped`、`saveArchiveLetter`、自动保存、设置、后续访谈。 |

提示：修改分支反馈文案时无需触碰题目本身；请保持反馈中性（不评价选项优劣、不推荐某个答案）。

---

## 调研数据：存储、查看与导出

### 本地存储（默认模式）

未配置 `VITE_SURVEY_API_URL` 时，全部数据保存在当前浏览器的 LocalStorage 中，不发送到任何服务器，也没有第三方统计或追踪脚本。

| 键 | 位置 | 内容 |
| --- | --- | --- |
| `cell01.survey.v1.sessions` | LocalStorage | `GameSession[]`：匿名会话 ID、状态、开始/完成时间、是否完整完成、分支（含默认 `collaborationMode: 'assistant'`）、各题 `AnswerRecord`（含稳定题目 ID、选项 ID、`answerData`、作答时间与用时；Q17 选填留言也存于 `answers.Q17`）、科普卡片记录 `cardsSeen` / `cardsShown` / `cardsOpened` / `cardsSkipped`、后续访谈 `followUp`。 |
| `cell01.survey.v1.responses` | LocalStorage | `ResponseRecord[]`：每答一题生成一条扁平记录（用于导出与统计）。 |
| `cell01.game.v1.currentSessionId` | LocalStorage | 当前进行中/最近会话的 ID（用于「继续上次任务」，也作为调研适配器的当前会话标识）。 |
| `cell01.settings.v1` | LocalStorage | 音效、减少动态效果、打字机开关。 |
| `cell01.admin.v1.unlocked` | sessionStorage | 管理页本次标签页是否已解锁（关闭标签页即失效）。 |

每次作答、推进节点、记录卡片展示/打开/跳过、保存档案留言都会自动保存；中途关闭或刷新页面后进度不会丢失，重新打开封面会显示「继续上次任务（已完成 n/12 题）」。同一浏览器同一时间只保留一个「进行中」会话：开始新任务会提示旧进度将无法续玩（已记录作答仍保留在本机，不会被覆盖）。旧存档若停留在已移除的节点（如 `ch2_q03`、`ch2_fb03`、`ch5_q13`、`ch4_fb09`、`ch4_fb10`、`ch6_q17` 等），载入时由 `LEGACY_NODE_REMAP` 映射到新流程中的对应节点，并补齐缺失的卡片字段与默认协作方式。

> **跨设备/跨浏览器汇总说明**：GitHub Pages 为纯静态托管，LocalStorage 只属于当前浏览器，**不会在不同设备或不同浏览器之间自动汇总**。多位参与者集中调研时，需在每台设备上由研究人员通过管理页导出（参与者汇总 CSV / 作答明细 CSV / JSON），再在本地合并分析。轻量汇总方案见[第 6 节说明](#后端数据接口预留)与[正式部署建议](#正式部署建议)；当前版本未注册任何外部服务，也不会上传数据到未经确认的第三方平台。

匿名标识：会话 ID 形如 `S-<时间>-<4位随机码>`，参与者匿名编号形如 `P-<6位随机码>`（演示数据为 `DEMO-S-…` / `DM-…`），不含任何个人信息；不收集姓名、电话、学校、精确位置等身份信息。

### 玩家端：个人协作档案

到达结局后进入《CELL-01 人机科研协作档案》页（`/#/archive`）：

- **给未来伙伴的信（Q17，选填）**：档案第 08 区块内可直接填写（最多 500 字）并「封存」、点击「跳过（选填）」、或对已封存/已跳过的留言重新「修改」或「改写」；通过 `saveArchiveLetter(sessionId, payload)` 按同一 response id（`<会话ID>:Q17`）覆盖保存到会话与作答记录，不切换当前会话指针，档案摘要、档案图与导出的 `q17_letter` / `q17_skipped` 会同步更新。
- **保存档案图片（PNG）**：用 Canvas 在本机绘制一张协作档案卡片并下载，文件名 `CELL-01-archive-<匿名编号>-<YYYYMMDD-HHmm>.png`。
- **复制档案摘要**：把文字摘要（匿名编号、完成状态、研究方向、对虚拟细胞与 AI 的期待、AI 自主权限设置倾向、研究报告信息关注重点与五问呈现顺序、四轮信任变化轨迹、对 AI 科研协作的主要顾虑、选择的安全保障措施、给未来伙伴的信等）复制到剪贴板；支持系统分享的浏览器也可直接分享。
- **下载个人档案 JSON**：`CELL-01-archive-<匿名编号>-<时间戳>.json`，含档案与完整作答/会话数据，便于参与者留存。
- **再体验一次**：回到封面开始新会话；不会自动覆盖或删除历史记录（旧会话仍保留在本机，可在管理页或通过会话 ID 查看）。
- **后续访谈意愿与活动反馈**（选填，可单独提交）：是否愿意参加简短后续访谈（愿意 / 不愿意 / 还不确定）+ 文字反馈；匿名保存，不收集联系方式；活动当天有意愿者请现场直接联系研究人员。

所有导出与分享都在本机浏览器内完成，不会上传到第三方。

### 管理页：查看统计与导出

入口：封面底部「研究人员入口」→ 输入口令（默认 `CELL01-ADMIN`，可用 `VITE_ADMIN_ACCESS_CODE` 覆盖）。解锁仅限当前标签页，可随时点「锁定」。

1. **数据范围筛选**：`全部数据` / `仅正式数据` / `仅演示数据`。下方所有统计、列表、导出都遵循当前筛选。
2. **总览**：参与人数（同意知情同意）、完成人数与完成率、进行中、暂未参与/退出数、平均完成用时、会话总数、作答题数，以及正式/演示数量。
3. **三大维度**：公众期待、公众顾虑、公众信任的对应题组分布。
4. **信任四阶段**：Q08、Q11、Q12、Q14 的评分分布与均值，以及相邻阶段配对变化（初始信任 → 信任建立 → 信任受损 → 信任修复；仅统计两阶段均给出 0–4 分的参与者；T6 记为信息不足不参与计分）。
5. **各题分布**：12 道主线题 + 1 道选填题（共 13 题）逐题统计（Q02 为平均分配点/占比；Q06 为五选二：各项被选比例、人均选择项数（应为 2.0），仅表示信息需求优先级，不解释为信任或风险认知的绝对水平；Q15 为方案分布与最终权限项数；Q16 为入选频次；Q17 为「已留言并封存 / 跳过（选填）」与原文列表）。
6. **后续访谈反馈**：统计愿意/不愿意/不确定人数与文字反馈。
7. **会话明细表**：每个会话的状态、进度（n/12）、匿名编号、时间；「查看档案」跳转到该会话的档案页。
8. **导出**（在当前浏览器内生成并下载，UTF-8 带 BOM、`\r\n` 换行，Excel 可直接打开）：

| 导出按钮 | 文件名 | 内容 |
| --- | --- | --- |
| 导出作答明细 CSV | `CELL-01-responses-<范围>-<YYYYMMDD-HHmm>.csv` | 一行一题，22 列（见下表）。 |
| 导出会话 CSV | `CELL-01-sessions-<范围>-<YYYYMMDD-HHmm>.csv` | 一行一会话，14 列。 |
| 导出参与者汇总 CSV | `CELL-01-participants-<范围>-<YYYYMMDD-HHmm>.csv` | 一行一参与者，46 列宽表（见下表），适合直接汇总分析。 |
| 导出 JSON 备份 | `CELL-01-survey-<范围>-<YYYYMMDD-HHmm>.json` | `{ exportedAt, filter, sessions: [...], responses: [...] }` 完整备份。 |

作答明细 CSV 的 22 列：

`response_id`, `participant_id`, `session_id`, `is_demo`, `chapter_id`, `chapter_number`, `chapter_title`, `question_id`, `question_number`, `question_title`, `dimension`, `dimensions`, `option_ids`, `option_labels`, `answer_text`, `answer_detail`（`answerData` 的 JSON 字符串）, `trust_score`（0–4 或空）, `branch`（分支摘要）, `completed`, `answered_at`, `response_time_ms`, `total_elapsed_ms`

会话 CSV 的 14 列：

`session_id`, `participant_id`, `is_demo`, `status`, `consent`, `current_node`, `answered_count`, `created_at`, `started_at`, `completed_at`, `updated_at`, `branch`, `followup_willing`, `followup_feedback`

参与者汇总 CSV 的 46 列（每会话一行；多值字段以 `|` 分隔；所有含逗号、引号、换行的文本按 RFC 4180 加引号转义，中文原样保留）：

`session_id`, `participant_id`, `is_demo`, `status`, `completed`, `consent`, `started_at`, `completed_at`, `duration_ms`, `answered_count`（完成的主线题数，满分为 12）, `total_questions`（固定 12）, `direction_id`, `direction_assigned_by_system`, `direction_choice`, `collaboration_mode`（恒为 `assistant`，旧会话缺省同样输出 `assistant`）, `initial_protocol`, `initial_permissions`, `publish_choice`, `reauth_choice`, `final_permissions`, `q02_allocation`, `q04_protocol`, `q05_incident`, `q06_presentation_order`（五问首次呈现顺序）, `q06_selected`（最终选择两项，按选择顺序）, `q06_selected_labels`, `q06_submitted`（1/0/空）, `q06_submitted_at`, `q07_publish`, `q08_trust`, `q11_trust`, `q12_trust`, `q14_trust`, `q15_reauth`, `q15_final_permissions`, `q15_permissions_modified`, `q16_safeguards`, `q17_letter`（封存原文；跳过或未填写为空）, `q17_skipped`（1=已跳过 / 0=已封存 / 空=未填写）, `cards_seen`（打开或跳过过的卡片，用于防重复触发）, `cards_shown`（弹窗实际展示）, `cards_opened`（读完关闭）, `cards_skipped`（点击跳过）, `followup_willing`, `followup_submitted_at`, `followup_feedback`

9. **演示数据**：
   - 「载入演示数据」会生成 **27 份演示会话**（24 份已完成 12 道主线题 + Q17 留言，共 13 条作答/会话 + 2 份进行中，分别答到第 6、11 题 + 1 份拒绝知情同意）与 **329 条作答**（24×13+6+11）；使用固定种子 `20261127` 确定性生成，全部标记 `is_demo=true`，内容为合成数据，不来自真实调研。演示会话的默认协作方式同样为 `assistant`。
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

### 跨设备汇总的轻量方案（仅方案说明，当前未启用）

当前公网版本（GitHub Pages + LocalStorage）不支持跨设备自动汇总，数据只留在各自浏览器。若后续需要把多台设备的数据集中起来，可任选一种轻量后端实现上表 6 个接口，并把构建时的 `VITE_SURVEY_API_URL` 指向它（前端已内置 `HttpSurveyAdapter`，写入仍本地优先、后台异步镜像，不打断参与者）：

| 方案 | 所需服务 | 权限/鉴权 | 费用与维护 |
| --- | --- | --- | --- |
| Cloudflare Workers + D1（或 Pages Functions） | 一个 Worker、一个 D1 数据库（或 KV） | 读接口与 `DELETE /admin/*` 用服务端校验的 Token（如 `Authorization: Bearer …`，密钥只存在 Worker 环境变量）；`POST` 写入接口开放但限流、校验字段与体积 | 免费额度内通常 0 元；需维护一个脚本与数据库，工作量小 |
| Supabase（Postgres + Edge Function） | 一个项目、两张表（sessions / responses） | 写入仅允许匿名 `INSERT`；读取与删除仅 `service_role`（Edge Function 内校验口令），开启 RLS | 免费档通常 0 元；需维护表结构与函数 |
| 自建 Node/Express + SQLite | 一台常驻服务器或容器 | 读/删接口加登录会话或 Token；写入接口限流与体积限制；HTTPS | 需一台服务器（可能产生费用）与备份运维 |

共同要求：只保存匿名会话与作答数据，不新增任何个人信息字段；管理入口与读接口必须做服务端鉴权；开放写入接口时做基础限流和请求体大小限制；上线前以「仅演示数据」验证并确认告知文案。**本轮未注册任何外部服务、未创建任何付费资源、未上传任何真实参与者数据**，启用前需由活动组织者确认并授权。

---

## 正式部署建议

### GitHub Pages 自动部署（本项目已配置）

仓库包含 `.github/workflows/deploy.yml`：每次 push 到 `main`（或手动触发）时，GitHub Actions 会依次执行 `npm ci` → `npm test` → `npm run build`，并把 `dist/` 发布到 GitHub Pages，地址为 <https://air-M1373201.github.io/CELL-01/>。

- 首次启用只需在仓库页面进入 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions** 并保存（之后每次 push 自动部署，可在 Actions 标签页查看进度）。
- `vite.config.ts` 使用相对基路径 `base: './'`，应用路由为 `HashRouter`，因此构建产物既可本地 `npm run preview`（`http://localhost:4173/`），也可直接挂在 `/CELL-01/` 子路径下；运行时引用的 `public/` 资源（底图等）通过 `import.meta.env.BASE_URL` 拼接。
- GitHub Pages 为纯静态托管：数据仍保存在各自浏览器 LocalStorage 中（每位访客的数据互不相通，也不会跨设备自动汇总），页面上的本地口令只是演示用途。若需集中收集调研数据或保护管理页，仍需按上文对接后端并做服务端鉴权。
- 隐私与未成年人说明：网站只记录匿名编号与选项/操作，不收集姓名、电话、学校、精确位置等身份信息；参与者可随时保存退出、选择不参与。面向未成年人开展正式调研时，需由活动组织者确认知情同意流程与数据管理要求（包括数据保存期限、导出与删除方式）。本网站未实现端到端加密等额外安全能力，请勿在开放网络中直接暴露数据接口。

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
- **动态画面**：未使用 Three.js，而是用 Canvas 2D + SVG + CSS/Framer Motion 实现——实验室背景与粒子/数据流（`LabEnvironment.tsx`）、CELL-01 全息核心呼吸/旋转/思考/异常状态（`CELL01Core.tsx`，Canvas）、虚拟细胞与细胞器热点（`VirtualCell.tsx`，SVG）、13 种剧情场景（`SceneScenesA/B.tsx`）、6 种模式动态生成的预测曲线（`PredictionChart.tsx`）、启动序列（`BootSequence.tsx`）、章节过场与全息弹窗。原因：本机演示性能稳定、包体更小、低端设备与移动端更流畅；视觉上通过多层光晕、扫描线、网格与参考图 `references/整体视觉风格参考.png` 保持一致。`public/assets/lab-backdrop.png` 为依据参考图生成并放在本地的实验室背景底图（同文件见 `vibe_images/`）。
- **中性呈现**：所有选项卡片等宽、同等样式，选中态只表达「已选」；不设推荐标记、不用红绿暗示、不因选项改变反馈语气倾向；角色反馈只陈述「已记录/已设定」与剧情事实。
- **反馈中的变量**：协作状态恒为默认「助手模式」（原 Q03 协作模式题已删除，CELL-01 不再按指令/助手/协作改变口吻）；Q04/Q15 权限以相同的 3 条开关展示；Q02 分配结果只回显点数；Q06 的选择只影响最终档案中「优先关注的两项」，不改变后续剧情、报告内容或对参与者的评价。
- **Q06 五选二**：CELL-01 先展示说明，页面提示「如果只能优先了解两项信息，你最希望了解什么？请选择你最关注的两项。」；五问首次顺序按会话随机且会话内稳定；未选满两项不显示提交按钮，提交前可点击取消或更换；提交后锁定并记录，随后统一展示五项完整报告（内容与顺序对所有参与者一致，本次所选两项带「我的优先关注」标记）；报告「分析过程」条目旁提供 K05 知识卡入口，关闭或跳过卡片后仍停留在报告态，点击「继续研究」才推进剧情（通过 `completeAnsweredNode` 离开互动节点）。不要求反复点击五项，也不把点击次数作为指标。
- **七张科普卡片**：保留独立弹窗版式（编号、标题、一句话标签、正文 150–220 字、3 条要点、与 CELL-01 的关联）；按剧情情境触发——5 张在 `prologue` / `ch2_link` / `ch3_q05` / `ch5_fb12` / `ch5_fb14` 的引导台词后自动弹出，K05 在 Q06 报告「分析过程」条目旁提供入口，K04 仅自由查阅；自动弹窗暂停剧情且不提供关闭叉号，提供「继续研究」（读完）与「跳过」两个按钮，二者都会写回 `cardsSeen` 以防重复触发，并分别记录 `cardsOpened` / `cardsSkipped`，展示时另记 `cardsShown`。刷新或恢复不会重复触发。
- **结局不做评分**：《CELL-01 人机科研协作档案》按研究方向、期待、权限倾向、报告关注重点、四轮信任轨迹、主要顾虑、安全保障措施、开放式反馈八项回顾参与者自己的选择；不设固定人格类型或趣味风格标签，不排名、不做价值评判，页面声明「仅呈现本次虚构科研模拟中的选择与变化，不构成人格分类、价值评判或知识评分，也不代表长期稳定的价值观」。
- **时长**：精简后完整体验约 6–9 分钟（取决于阅读与查阅程度），已涵盖 12 道主线题、Q17 选填留言、七张科普卡片与结局。需求文档原始参考时长为 10–15 分钟，本轮为缓解整体体验时间过长而删减 Q03/Q13 并将 Q17 移至档案页。
- **演示口令**：`VITE_ADMIN_ACCESS_CODE` 是构建期内联值，仅用于演示，不能作为生产环境的安全边界。
- **构建体积**：单 JS 产物约 658 kB（gzip 约 203 kB），Vite 会提示超过 500 kB；为保持演示简单未做代码分割，后续可按路由懒加载 `AdminPage` / `ArchivePage` 优化。
- **favicon**：`public/favicon.svg`（深色圆角方块 + 青色细胞环/紫色核）。

---

## 测试与质量

- `npm test`：8 个测试文件、92 个用例，覆盖题目与剧情数据不变量及七张卡片触发规则/正文长度（`data.test.ts`）、分支与默认协作状态及 Q06 呈现顺序稳定性（`branching.test.ts`）、作答记录与 Q06/Q16/Q17 校验（`recordBuilder.test.ts`）、档案生成八项内容与回退（`archiveProfile.test.ts`）、CSV/摘要导出含 46 列参与者汇总与 Q17 三态（`exportCsv.test.ts`）、演示数据 27 会话 / 329 作答（`demoData.test.ts`）、状态与本地持久化含 Q06 锁定报告态、旧存档迁移、卡片展示/打开/跳过记录、档案页留言封存/修改/跳过/覆盖与 Q17 不切换当前会话（`store.test.ts`）、提交守卫 `useSubmitGuard` 成功/异常后复位 loading 且同一组件实例可连续提交（`submitGuard.test.ts`）。
- `npm run typecheck` 与 `npm run build` 均通过（TypeScript strict，开启 `noUnusedLocals` / `noUnusedParameters`）。
- 端到端核心流程验证（第 5 轮，精简后的 12+1 流程）：本轮使用 Playwright（`playwright-core`，以 `npm i --no-save` 临时安装，**未写入 `package.json`**）驱动本机无头 Chrome，在 1440×900 桌面（195 步、37 张截图）与 390×844 移动（197 步、36 张截图）两个视口各自从零完整走通一遍，全程 0 失败、0 控制台报错、无横向溢出、无 `NaN`、无旧版文案残留（15 题/Q03/Q13/六阶段等）。覆盖内容：
  - **封面与知识档案**：封面显示 12 道主线 / 约 6–9 分钟；对话区「知识档案」列出 K01–K07，仅 K04 带「档案」标记并可打开阅读。
  - **剧情顺序**：30 个节点严格按配置顺序走完，互动节点恰为 12 道主线题（Q01、Q02、Q04、Q05、Q06、Q07、Q08、Q11、Q12、Q14、Q15、Q16），无 Q03/Q13/Q17 互动节点；进度条在 Q06 提交后显示 5/12。
  - **自动科普卡片**：K01@prologue、K02@ch2_link、K03@ch3_q05、K06@ch5_fb12、K07@ch5_fb14 依次弹出（无关闭叉号、「剧情暂停 · 读后继续」、`继续研究`/`跳过` 两个按钮、触发前引导台词已出现在当前对话中、弹出时不与决策面板重叠、弹出即记 `cardsShown` 而 `cardsSeen` 尚未写入）；桌面视口五张全部「继续研究」，移动视口 K02/K06 点「跳过」、其余点「继续研究」，卡片的 `cardsShown`/`cardsOpened`/`cardsSkipped`/`cardsSeen` 逐次核对；K04 从不自动弹出；K01（两视口）与 K02（两视口）关闭后立即刷新，都能从所在节点重放对话、不重复弹卡，且随后主按钮文案分别为「继续」（序章）与「设置自主权限」（`ch2_link`），K03/K06/K07 关闭后主按钮分别为「继续」「查看修正报告」「重新审视协作协议」。
  - **Q06 与 K05**：未满两项无提交按钮、选满后其余三项禁用、可取消并更换、提交前不写入存储；提交后锁定并统一展示固定顺序五项报告，仅最终所选两项带「我的优先关注」，`optionIds / answerData.selected / presentationOrder / submitted / submittedAt` 与唯一一条 response 均正确；K05 入口只出现在「分析过程」条目旁（`阅读知识卡 K05`），点开后为「报告辅助阅读 · 关闭后返回报告」弹窗（无关闭叉号、`关闭并返回报告`/`跳过`、报告保留在弹窗下方、不重复写入作答）；**桌面视口** K05 点「关闭并返回报告」后点「继续研究」**不刷新直接**进入 `ch3_fb06`（约 51 ms、无残留 loading）；**移动视口** K05 点「跳过」后刷新，锁定报告态完整恢复（同一报告文本、统一顺序、「我的优先关注」标记、K05 入口、进度 5/12、不自动弹卡、卡记录为 `seen/shown=k01,k02,k03,k05`、`opened=k01,k03`、`skipped=k02,k05`）后再点「继续研究」进入 `ch3_fb06`。
  - **作答与分支**：Q01 A 疾病研究；Q02 研究效率 2 / 预测可靠性 2 / 信息透明度 2；Q04 B 分级授权；观察舱点选「细胞核」；Q05 B「记录为线索」；Q07 B「仅团队内部展示」；四轮信任依次 T4 比较信任(3) / T5 非常信任(4) / T2 比较不信任(1) / T3 一般(2)，分别落在 `ch4_q08`、`ch4_q11`、`ch5_q12`、`ch5_q14`；Q15 B「收紧自主权限」并把「调整虚拟研究方案」开关打开 → 最终权限 `{routine:false,hypothesis:false,plan:true}`、`permissionsModifiedByUser=true`；Q16 依次点选独立验证 / 解释与记录 / 人工监督三项；`branch` 中 `collaborationMode='assistant'`、`directionAssignedBySystem=false`、`initialProtocol='B'`、`initialPermissions={routine:true,...}`。
  - **档案页与留言（Q17）**：八项回顾均反映上述实际选择（无风格标签、无 Q13 查阅记录、无 15/15）；**桌面视口**走通「空白不可封存 → 跳过（记录 `SKIP`/`skipped=true`）→ 改为写信 → 封存 → 修改后取消（保留原文）→ 再次修改并保存（覆盖为修改版）」；**移动视口**走通「写信 → 封存 → 刷新档案页后仍显示已封存与原文」；两视口均核对 Q17 始终为同一条 response（`<会话ID>:Q17`，共 13 条作答）、不切换当前会话 ID、结语「你留给未来 CELL-01 的信，已经封存。」；档案摘要、个人档案 JSON（`archive.letterText` 与 `session.answers.Q17`）、档案 PNG（约 2 MB）、后续访谈提交（含逗号/引号文本）均正确。
  - **管理页与导出**：错误口令被拦截；解锁后显示「12 题 + 1 选填」、四阶段信任（Q08 → Q11 → Q12 → Q14）、Q06「人均选择 2.00 项（五选二）」、会话进度 12/12、Q17「已留言并封存」，无 Q03/Q09/Q10/Q13/六阶段残留；仅正式数据下导出：作答明细 22 列 13 行（题目顺序 Q01…Q16、Q17 共 13 题）、会话 CSV 14 列且 `answered_count=12`、参与者汇总 46 列（`total_questions=12`、`initial_permissions=routine`、`final_permissions=plan`、`q15_permissions_modified=1`、`q06_submitted=1`、`q17_skipped=0` 且 `q17_letter` 为最终信件、四轮信任 T4/T5/T2/T3、`cards_*` 与卡片实际记录一致——移动视口 `cards_opened=k01|k03|k07`、`cards_skipped=k02|k05|k06`，且不含已删除题目的列）、JSON 备份 1 会话 / 13 作答；载入演示数据 27 会话 / 329 作答（24 份已完成、`q06_submitted` 全为 1、`q17_skipped` 仅 0/1/空），切「仅演示数据」导出 27 行 × 46 列且无 `NaN`；清除演示数据后保留 1 份正式会话与 13 条作答。该脚本不随仓库交付。
- 卡片与剧情一致性的静态校验由单元测试覆盖：`data.test.ts` 校验七张卡片正文 150–220 汉字、`triggerLine` 确实出现在对应节点对话中且索引等于 `afterLineIndex`、`auto` 触发节点（`prologue` / `ch2_link` / `ch3_q05` / `ch5_fb12` / `ch5_fb14`）、K05 仅指向 Q06 的 `process` 条目、K04 为 `archive-only` 且无 `triggerLine`；`store.test.ts` 校验卡片展示/打开/跳过记录与重复触发防护、Q06 锁定报告态的提交与推进、Q17 留言各状态与覆盖保存、旧存档迁移。第 4 轮 Q06「继续研究」阻断修复（`useSubmitGuard` 守卫与 `completeAnsweredNode` 仅在已答且 `next` 存在时前进）在本轮两个视口的 E2E 中继续作为回归点覆盖。
- 本轮尚未进行：完整多视口/真机移动端适配检查、平板与小屏（360px 及以下）专项检查、真实设备上的动画流畅度与触屏输入体验走查；浏览器 E2E 每条剧情分支只走了 1 条作答路径（其余选项组合：Q01 B/C/D 与 E 的确定性随机分配、Q02 其他分配、Q04 其余协议、Q05/Q07 其余选项、Q15 其余方案与权限组合、T1/T6 信任档位由单元测试与演示数据覆盖，未在浏览器中逐一走通）；以上留待网站整体定型后再做完整移动端适配检查与调研数据最终校验。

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
│  │  ├─ story.ts                    # 剧情节点（30 个）
│  │  ├─ questions.ts                # 13 道题（12 主线 + Q17 选填）及全部选项/阶段元数据（Q03/Q09/Q10/Q13 题号不重排不复用）
│  │  ├─ directions.ts               # 四个研究方向的剧情化内容
│  │  ├─ chapters.ts                 # 章节定义（TOTAL_QUESTIONS = 12）
│  │  ├─ knowledge.ts                # 7 张科普知识卡 K01–K07 与触发规则（auto / report-entry / archive-only）
│  │  └─ organelles.ts               # 细胞器说明
│  ├─ game/
│  │  ├─ types.ts                    # 全部数据模型
│  │  ├─ store.ts                    # Zustand 状态与自动保存、卡片展示/打开/跳过记录、档案页留言、Q06 锁定推进、旧存档迁移
│  │  ├─ branching.ts                # 分支/权限规则、默认协作状态、反馈台词、Q06 呈现顺序
│  │  ├─ recordBuilder.ts            # 作答校验与记录生成
│  │  └─ resultGenerator.ts          # 协作档案八项回顾（无风格标签）
│  ├─ hooks/                         # useTypewriter（可跳过打字机）、useSfx（音效）
│  ├─ services/
│  │  ├─ surveyAdapter.ts / localSurveyAdapter.ts / httpSurveyAdapter.ts / surveyService.ts
│  │  ├─ storageKeys.ts / ids.ts     # 存储键与匿名 ID
│  │  ├─ exportCsv.ts                # 作答明细/会话/参与者汇总 CSV、JSON 下载、档案摘要文本
│  │  ├─ adminStats.ts               # 管理页统计（四阶段信任、Q06 五选二等）
│  │  ├─ demoData.ts                 # 确定性演示数据
│  │  ├─ archiveImage.ts             # Canvas 绘制档案 PNG
│  │  └─ sound.ts                    # Web Audio 合成音效
│  ├─ components/
│  │  ├─ cover/BootSequence.tsx      # 启动序列
│  │  ├─ scene/                      # 实验室环境、13 种场景、预测曲线
│  │  ├─ cell/                       # CELL-01 核心、虚拟细胞
│  │  ├─ story/                      # SceneDialogue（对话气泡/自动卡片触发）、章节过场/知识档案/KnowledgeAutoCard/设置/确认弹窗
│  │  ├─ interactions/               # 各题交互（Ch1/Ch2）与通用部件
│  │  └─ ui/                         # Holo 全息组件（Panel/Button/Modal/Toggle/…）、Icon
│  ├─ pages/                         # CoverPage、StoryPage、ArchivePage（含 Q17 留言）、AdminPage
│  └─ test/                          # 8 个 Vitest 测试文件与 helpers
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
- 完整主线：序章知情同意 → 6 章 → 12 道主线题（每个互动节点都有对应反馈节点与专属场景画面，第 2 章含过渡节点 `ch2_link`，第 4 章含 2 个剧情叙事节点，共 30 个节点）→ 结局档案页（含 Q17 选填留言）；每章开始有章节过场。
- 12 道主线题 + Q17 选填题全部按正式调研内容实现：Q01（A–E、E 随机分配）、Q02（6 点分配 5 项、可为 0）、Q04（4 种协议，默认协作方式为助手模式）、Q05、Q06（五选二：随机稳定呈现顺序、未满不可提交、可取消更换、提交锁定并记录，随后统一展示五项完整报告，报告内设 K05 入口）、Q07、Q08 / Q11 / Q12 / Q14（四轮信任 6 级，T6 为 `null`，展示上一阶段标记）、Q15（A–E + 3 项权限微调开关）、Q16（8 选 3）、Q17（档案页选填留言，可封存、修改、跳过或改写）。
- 七张科普知识卡 K01–K07：五张随剧情情境自动弹出并暂停剧情（K01 `prologue` 第 3 句后、K02 `ch2_link` 末句后、K03 `ch3_q05` 作答前末句后、K06 `ch5_fb12` 末句后、K07 `ch5_fb14` 末句后），K05 在 Q06 锁定报告的「分析过程」条目旁提供入口（关闭后返回报告），K04 仅在自由查阅的知识档案中；每张卡记录展示/打开/跳过（`cardsShown` / `cardsOpened` / `cardsSkipped`），打开或跳过均写入 `cardsSeen` 防重复，刷新/恢复不重复触发。
- 动态画面与状态：CELL-01 呼吸/旋转/思考/分析/警报/完成状态、虚拟细胞观察舱（细胞器热点 + 启动模拟）、6 种模式的预测曲线、实验室数据流/扫描线/粒子、系统警报与权限锁定动效、13 种剧情场景。
- 选择反馈：权限协议/重签实时反映在权限面板；Q01 方向贯穿第 3–5 章全部报告与异常事件文案；Q02 升级点、Q06 关注重点、Q07 展示方式、Q16 保障机制、Q17 留言均在档案中体现。
- 自动保存与续玩（含旧存档节点迁移与默认字段补全）；打字机可点击正文或按钮跳过，可整体关闭；音效 Web Audio 合成、默认开启可一键静音；减少动态效果；键盘可操作、不依赖 hover；移动端响应式。
- 个人协作档案：按实际选择生成八项回顾（研究方向、期待、权限倾向、报告信息关注重点与五问呈现顺序、四轮信任轨迹、主要顾虑、安全保障措施、信件），无风格标签/人格分类/排名；PNG 卡片、复制摘要/系统分享、个人 JSON 下载、再体验一次（不覆盖历史）、档案页选填留言（Q17）、后续访谈意愿与反馈。
- 研究人员管理页：口令门与锁定、数据范围筛选、总览 KPI、三大维度、信任四阶段与配对变化、12 题 + 1 选填分布（含 Q06 五选二统计）、后续访谈、会话明细、查看指定会话档案、作答明细 CSV（22 列）/ 会话 CSV（14 列）/ 参与者汇总 CSV（46 列，含 `cards_shown/opened/skipped`）/ JSON 备份导出、载入/清除演示数据、清空全部（二次确认）。
- 预留后端适配器（`VITE_SURVEY_API_URL`）与 6 个 REST 接口契约；本地优先、失败回退；README 提供跨设备汇总的轻量后端方案说明（未启用）。
- 演示数据生成器（27 会话 / 329 作答，固定种子）；92 个单元测试；类型检查与生产构建通过。

### 未实现 / 后续可扩展

- 真实后端服务、数据库与服务端鉴权（当前仅前端预留接口与本地口令演示）。
- 管理页高级分析（交叉分析、按时间筛选、图表图片导出）与分页/搜索。
- 原生 `.xlsx` 导出（现以带 BOM 的 CSV 替代，Excel 可直接打开）。
- 后台可视化配置剧情/题目（当前在源码数据文件中修改并重新构建）。
- 多语言/国际化、无障碍深度审计（已做基础键盘与读屏标签支持）。
- 端到端自动化测试脚本未纳入仓库（依赖体积与浏览器路径绑定，仅开发期临时使用）。
- 不包含任何真实生物学实验模拟或真实科研数据。
