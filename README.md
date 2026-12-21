# CELL-01：你的第一位 AI 科研伙伴

面向初高中学生的沉浸式科幻互动科普调研网站，服务于 iGEM 团队「虚拟细胞与 AI Agent 自迭代」项目的线下科普活动线上调研环节。

玩家以「新晋科研探索员」身份接入 AI 科研伙伴 CELL-01，在 6 个章节的虚拟科研任务中完成 12 道主线调研题（方向选择、系统升级分配、权限协议、虚拟细胞观察、报告信息优先级选择、四轮信任标度、预测偏差事件、重新授权、保障机制选择）。剧情中的科普内容收进「科普箱」：7 张通用科普卡片（K01–K07）与 1 张剧情研究档案卡片（R01）随剧情自然弹出，读完后缩小飞回科普箱入口并自动收入；其中 K01 在完成研究方向选择后弹出并自然承接所选方向，R01 在首次信任标记之后、人工审核与独立验证之前弹出，K05 在 Q06 报告条目旁提供入口，K04 仅在科普箱中自由查阅。最终《CELL-01 人机科研协作档案》页会按实际选择生成趣味性的「科研协作人格标签」、五维速览与四轮信任曲线，并提供三项彼此独立、均为选填的后续入口（给未来伙伴的信 Q17 / 后续访谈参与意愿 / 网站使用体验反馈）。玩家的每一次选择既推动剧情与画面反馈，也作为匿名调研数据记录在案，供研究人员在独立的管理页查看与导出。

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
npm test             # 运行单元测试（Vitest，8 个文件 103 个用例）
npm run typecheck    # 仅做 TypeScript 类型检查
```

首次打开后：点击封面「开启科研任务」→ 观看启动序列（可跳过）→ 序章对话一次性呈现 → 点击「继续」阅读「连接前说明」（知情同意）→ 点击「同意并建立连接」进入第 1 章（章节过场可点击任意处跳过）。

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
| `/#/story` | 主线剧情 | 序章 + 第 1–6 章 + 12 题 + 对应反馈节点，共 28 个节点。每个节点的对话一次性呈现（同角色连续台词合并、系统通知独立成组；开启「对话逐段呈现」时仅做错峰淡入，无需逐句点击），读完点击一次主按钮推进。6 个节点在对话呈现完毕后自动弹出科普/研究档案卡片（K01、K02、K03、R01、K06、K07），Q06 锁定报告内另设 K05 入口；顶部 HUD 常驻「科普箱」入口（已解锁 n/8 张）。完成后自动跳转档案页。无进行中会话时自动回到封面。 |
| `/#/archive` | 协作档案 | 默认展示最近一次完成的会话；`/#/archive?sessionId=<会话ID>` 可查看指定会话（管理页「查看档案」即用此方式）。档案页依次呈现：科研协作人格标签 → 五维速览 → 四轮信任变化曲线 → 后续调研入口（写信 / 访谈意愿 / 网站体验反馈，三项独立选填）→ 结束语 → 保存与分享。 |
| `/#/research-admin` | 研究人员管理页 | 口令门 → 数据总览、各题分布、会话明细、导出、演示数据管理。与玩家端完全分离（玩家端没有任何进入管理页或查看他人数据的入口，仅封面底部有低调的「研究人员入口」）。 |

### 设置与无障碍

封面右上角齿轮 / 剧情页 HUD 打开「显示与音效设置」：

- **音效与提示音**：默认开启，HUD 右上角喇叭按钮可一键静音；所有音效由 Web Audio 实时合成，无任何背景音乐文件。
- **减少动态效果**：默认跟随系统 `prefers-reduced-motion`；开启后减弱粒子、扫描线、过渡与自动播放动画，缩短章节过场，并跳过卡片收回科普箱的飞行动画（改为科普箱入口高亮）。
- **对话逐段呈现**：默认开启；多段对话按段落快速错峰淡入（约 140 ms/段，全部自动出现，无需点击）；关闭后全部对话一次性直接显示。单个节点的对话无论段落多少都只需点击一次主按钮即可推进（原「打字机逐字显示」已取消，改为整段呈现以减少无意义点击）。

其他交互约定：所有关键操作均为按钮/开关，不依赖 hover；焦点可见、支持键盘操作；选项卡片无论是否「热门」都使用相同的尺寸、边框与动效。

---

## 调研流程与题目

序章（对话 + 连接前说明知情同意）→ 第 1 章「我们的第一项任务」（Q01 → `ch1_fb01` 自动弹出 K01 → Q02）→ 第 2 章「建立我们的协作协议」（过渡节点 `ch2_link` 自动弹出 K02 → Q04）→ 第 3 章「第一次意外发现」（观察舱 `ch3_explore` → Q05 自动弹出 K03 → Q06 报告内 K05 → Q07）→ 第 4 章「一份不断完善的研究报告」（Q08 → `ch4_fb08` 自动弹出研究档案卡 R01 → 剧情叙事节点 `ch4_q10` 独立验证进展 → Q11）→ 第 5 章「并不完美的伙伴」（Q12 → `ch5_fb12` 自动弹出 K06 → Q14 → `ch5_fb14` 自动弹出 K07 → Q15）→ 第 6 章「写给未来的 CELL-01」（Q16 → `ch6_fb17` 生成档案）→《CELL-01 人机科研协作档案》页（后续调研三入口：Q17 选填留言、访谈参与意愿、网站使用体验反馈）。**共 12 道主线调研题 + 1 道选填留言**。剧情节点共 28 个：序章 1、互动节点 12、观察舱 `explore` 1、剧情叙事 `narrative` 1（`ch4_q10`）、反馈节点 13。每章进入时有一次可点击任意处跳过的章节过场（第 1–6 章共 6 次）。

| 题号 | 章节 | 题目 | 作答形式 | 主维度（次维度） | 记录要点 |
| --- | --- | --- | --- | --- | --- |
| Q01 | 1 | 四封合作邀请 | 单选 A–D（疾病研究 / 药物研发 / 个体化医学研究 / 基础生命科学研究） | 公众期待 | 所选方向决定后续全部剧情分支（含 K01 与 R01 的方向文案）；原 E「暂无明确偏好（系统随机分配）」已删除，旧存档的 `directionAssignedBySystem=true` 仅作历史兼容展示 |
| Q02 | 1 | 系统升级计划 | 6 个升级点分配到 5 项功能（可 0 点） | 公众期待 | 各功能点数，总和必须为 6 |
| Q04 | 2 | 签署权限协议 | 单选 A–C（逐次确认 / 分级授权 / 范围授权） | 公众顾虑（信任） | 映射为 3 项初始权限预设（常规分析 / 提出假设 / 调整方案）；默认协作状态统一为「助手模式」 |
| Q05 | 3 | 意料之外的研究结果 | 单选 A–D | 公众顾虑（信任） | |
| Q06 | 3 | 打开研究报告 | 5 个问题中**恰好选择两项**优先关注，提交后锁定并统一展示五项完整报告 | 公众信任（顾虑） | 五问**固定顺序**（1 预测依据 → 2 推理过程 → 3 出错可能 → 4 专业人员审核 → 5 真实实验验证）、最终选择两项（按选择顺序）、`answerData.presentationOrder`（固定顺序）、`answerData.selected`、提交时间、是否提交；仅表示信息需求优先级 |
| Q07 | 3 | 这份报告可以公开吗？ | 单选 A–D | 公众顾虑 | |
| Q08 | 4 | 初始预测 | 信任 6 级 | 公众信任 | T1–T5 → 0–4 分；T6「信息不足，无法判断」→ `null` |
| Q10 | 4 | 查看独立验证进展（剧情叙事节点） | 无作答（保留人工审核与独立验证说明） | — | 不记录作答 |
| Q11 | 4 | 独立验证 | 信任 6 级 | 公众信任 | 同上（独立实验初步支持预测后） |
| Q12 | 5 | 一条紧急消息 | 信任 6 级 | 公众信任 | 同上（新证据与原预测矛盾后） |
| Q14 | 5 | CELL-01 的修正报告 | 信任 6 级 | 公众信任 | 同上（修正报告后） |
| Q15 | 5 | 重新签署协作协议 | 单选 A–D（保持原有权限 / 收紧自主权限 / 扩大自主权限 / 暂停方案调整权限）+ 3 项权限开关微调 | 公众信任（顾虑） | 方案、最终权限、是否相对原协议调整 |
| Q16 | 6 | 未来系统建设计划 | 7 项中选 3 项（独立验证 / 解释与记录 / 人工监督 / 错误修正 / 数据隐私 / 责任划分 / 公平可及） | 公众顾虑（信任） | 选择的 3 项（按选择顺序） |
| Q17 | 档案页 | 给未来科研伙伴的一封信 | 选填文本（最多 500 字，可「跳过，不留言」） | 公众期待（顾虑、信任） | 原文或 `skipped=true`；在协作档案页「给未来伙伴的信」面板填写、修改或跳过，按同一 response id 覆盖保存 |

题号保持原编号、不重排不复用：原 Q03「选择你的科研伙伴」（协作模式题）与 Q13「你最想知道什么？」（档案查阅题）已删除，二者涉及的协作模式分支、档案查阅场景与调查档案已一并移除；CELL-01 的协作状态统一为默认「助手模式」（`DEFAULT_COLLABORATION_MODE`，旧存档缺失该字段时安全回退）。第 6 轮精简了没有实际区分度的回避性选项：Q01 删除 E「暂无明确偏好（系统随机分配）」、Q04 删除原 D 项（只保留逐次确认 / 分级授权 / 范围授权三档）、Q15 删除 E「由系统替我决定」、Q16 由 8 项精简为 7 项（删除原 H 项），分支、数据记录与档案生成已同步更新；Q05「交由研究人员」、Q07「由研究人员决定」等有独立调研意义的选项保留。四次信任测量保留 T6「信息不足，无法判断」——它是信任标定中的正式档位（记 `null`、不参与 0–4 折线），不是回避整题的选项，信任测量本身也不提供跳过。不参与 / 退出整个活动的权利保留：序章「暂不参与」、剧情菜单「保存并返回封面」以及随时关闭页面，进度自动保存。Q09（解释与局限）不再作为独立节点，其内容由研究档案卡 R01 承载；Q10 保留为第 4 章剧情叙事节点（`ch4_q10`「查看独立验证进展」，无作答、不记录）。

信任四阶段（Q08、Q11、Q12、Q14 对应）：初始信任 → 信任建立 → 信任受损 → 信任修复。报告中的解释、局限、人工审核与独立验证说明保留在剧情对话与报告中。

### 八张卡片与「科普箱」：七张科普知识卡 + 一张研究档案卡

科普内容统一收进「科普箱」。卡片仍是独立弹窗，视觉风格与全息界面一致；分为两个分类——「通用科普」（K01–K07）与「科研档案」（R01，紫色科研档案风格，带「科研档案 · 剧情证据」标记，按「预测依据 / 推理过程 / 局限与不确定性」三段一次呈现）。触发规则定义在 `src/data/knowledge.ts` 的 `trigger` 字段（`auto` 自动弹出 / `report-entry` 报告内入口 / `archive-only` 仅科普箱）。

| 卡片 | 分类 | 触发类型与实际位置 | 关闭后衔接 |
| --- | --- | --- | --- |
| K01 虚拟细胞能做什么？ | 通用科普 | `auto` · `ch1_fb01`（完成四封合作邀请、确定研究方向之后）对话呈现完毕后自动弹出；正文经 `summaryByDirection` 自然承接所选方向（如「你选择了『药物研发』…《候选药物作用评估》…」），不提前介绍尚未发生的事件 | 主按钮「规划系统升级」→ Q02 |
| K02 当 Agent 遇见虚拟细胞 | 通用科普 | `auto` · `ch2_link`（Q02 完成、Q04 开始前） | 主按钮「设置自主权限」→ Q04 |
| K03 数据不足时，虚拟细胞靠什么做预测？ | 通用科普 | `auto` · `ch3_q05`（异常预测出现后、正式作答前） | 主按钮「继续」→ Q05 选项面板 |
| K04 模型给出的‘相似’，究竟在比较什么？ | 通用科普 | `archive-only` · 不自动弹出；科普箱中始终解锁可查阅 | — |
| K05 AI 的‘黑盒’究竟黑在哪里？ | 通用科普 | `report-entry` · Q06 提交并锁定报告后，在「推理过程」条目旁提供「阅读知识卡 K05」入口（`data-testid="q06-open-k05"`） | `mode="report"` 弹窗，主按钮「关闭并返回报告」回到报告态（不播放飞回动画），再点「继续研究」→ `ch3_fb06` |
| R01 初步预测研究档案 | 科研档案 | `auto` · `ch4_fb08`（首次信任标记 Q08 之后、人工审核与独立验证之前）——题名、副标题与报告名随方向变化（如《候选药物作用评估 · 初步研究报告》），三段正文取自 `getResearchArchiveSections()`（`predictionBasis` / `analysisLogic` / `modelLimitations`），标明「初步预测阶段 · 尚未人工审核 / 独立验证」，不透露后续独立验证结果与修正结论 | 主按钮「提交人工审核」→ `ch4_q10` |
| K06 预测不等于事实 | 通用科普 | `auto` · `ch5_fb12`（Q12 作答后，研究所启动问题调查） | 主按钮「查看修正报告」→ Q14 |
| K07 AI 能从自己的错误中学习吗？ | 通用科普 | `auto` · `ch5_fb14`（Q14 作答后，修正报告归档） | 主按钮「重新审视协作协议」→ Q15 |

- 所有通用卡片正文 150–220 个汉字（不含标题与触发台词），按「情境切入 → 科学解释 → 回到本次研究任务」组织；R01 为分段研究档案，正文、要点与声明一次呈现。
- 弹出时机：整段对话呈现完毕（未关闭错峰淡入时，最后一段淡入结束）后约 380 ms 自动弹出，弹窗期间剧情按钮锁定。**取消「跳过」选项**——弹窗没有关闭叉号，也没有跳过按钮或强制阅读倒计时，只保留正常收起按钮（「收起并继续研究」/「关闭并返回报告」）。
- 科普箱入口：剧情页顶部 HUD 常驻 `button[data-science-box-anchor]`（不抢占主视觉，显示 `已解锁 n/8`）；点击随时打开 `ScienceBoxModal`——两个分类组（通用科普 n/7、科研档案 n/1）的卡片标签，未解锁卡片显示「？？？ 尚未解锁 / 继续主线剧情即可解锁」，不暴露标题与正文；右侧/下方为已解锁卡片的完整内容。查阅科普箱不改变当前节点、题目选择、作答记录或解锁状态，关闭后原按钮可继续点击。
- 解锁与状态记录：`cardsShown`（弹窗实际展示，打开时写入）、`cardsOpened`（点击收起读完时写入；报告内 K05 为「关闭并返回报告」时写入）、`cardsSeen`（已处理，用于防重复触发；`markCardOpened` 同时写入 `cardsOpened` 与 `cardsSeen`）。旧存档的 `cardsSkipped` 仅作为「已处理」参与解锁判定，新流程不再写入。解锁集合 = `cardsSeen ∪ cardsOpened ∪ cardsSkipped ∪ {K04}`（`getUnlockedCardIds()`），随会话保存在 LocalStorage，刷新或断点续玩后保留；同一张卡只自动弹出一次。
- 收回动画：点击收起后，卡片缩小并飞向顶部科普箱入口（`[data-card-flyer]`，Framer Motion 0.46 s，`scale → 0.08` 并淡出，结束后移除元素并让科普箱入口高亮约 640 ms）；开启「减少动态效果」时直接高亮、不播放飞行动画。动画不阻塞操作，也不额外增加等待时间。
- 卡片与剧情一致性由单元测试与 E2E 双重校验（包括 R01 不得出现 `validationResult` / `newEvidenceFinding` / `correctionReport` 中后续才发生的内容，K01 不得出现其他研究方向的专属文案）。

### 最终协作档案：科研伙伴档案

结局《CELL-01 人机科研协作档案》不再逐题复述题干和答案，而像一份有纪念意义的科研伙伴档案（`buildArchiveProfile()` + `ArchivePage.tsx`）：

1. **科研协作人格标签**（`buildCollaborationTag()`）：按实际作答确定性计分（计分规则见 `src/game/resultGenerator.ts` 的 `scoreCollaborationTag()`），从 6 个趣味标签中取最高分——谨慎求证者 / 开放探索者 / 人机协同派 / 理性监督者 / 创新先行者 / 稳健实践者；同分按固定优先级 `COLLABORATION_TAG_PRIORITY = [谨慎求证者, 创新先行者, 理性监督者, 开放探索者, 稳健实践者, 人机协同派]` 取靠前者，**不随机生成**。描述由「最优先升级的能力 + 初始协议 + 最终权限（是否改动）+ 预测偏差后的重新授权选择 + 真实的四轮信任趋势（`describeTrustTrend()`）+ 标签结语」拼接而成。标签仅作趣味性总结，**不是科学人格测评、不设优劣等级**，页面、摘要与 PNG 均附声明。
2. **协作档案速览**（五块）：研究方向（含默认协作方式「助手模式」）、能力期待（Q02 五项点数与最高项）、自主权限（初始协议 / 最终权限 / 偏差后调整 / 三项权限可否自主 / 是否「与初始一致」）、信息关注点（按选择顺序的「1. …」「2. …」优先了解项、意外结果处理、报告公开倾向、五问固定顺序说明）、风险防护偏好（Q16 按选择顺序的 3 项）。不逐题展示题干与答案。
3. **四轮信任变化曲线**（`TrustCurve` SVG）：由 Q08 → Q11 → Q12 → Q14 的真实作答绘制 0–4 分折线，不预设上升或下降；T6「信息不足，无法判断」以虚线菱形标出、不参与折线连接，并在说明中注明。
4. **后续调研入口**（独立显眼区域，位于信任曲线之后、结束语之前）：三个入口按钮分别平滑滚动到对应面板，彼此独立、均为选填，可单独提交或更新，不提交不影响档案——给未来伙伴的信（Q17，`saveArchiveLetter`）、后续访谈参与意愿（`submitInterviewWilling`，只记意愿，不收集联系方式）、网站使用体验反馈（`submitSiteFeedback`，最多 1000 字）。刷新后保留。
5. **结束语 + 保存与分享**：PNG 档案图、复制摘要、系统分享（若浏览器支持）、个人档案 JSON、再体验一次、返回封面。

---

## 如何修改剧情与调研题目

内容与逻辑分离：**文案与配置都在 `src/data/` 与 `src/game/`，界面在 `src/components/` 与 `src/pages/`**。修改后运行 `npm test` 与 `npm run typecheck` 校验不变量，再 `npm run build`。

### 1. 剧情节点：`src/data/story.ts`

`STORY_NODES` 数组就是剧情顺序（共 28 个节点：序章 `prologue` 1 个、12 个互动节点、观察舱探索节点 `ch3_explore` 1 个、第 4 章剧情叙事节点 `ch4_q10` 1 个、反馈节点 13 个——含 Q02→Q04 之间的过渡节点 `ch2_link` 与结局节点 `ch6_fb17`）。每个节点：

```ts
{
  id: 'ch1_fb01',                       // 唯一 ID
  chapterId: 'ch1',                     // 章节（用于进度条与章节过场）
  kind: 'feedback',                     // prologue | explore | narrative | interaction | feedback
  visual: 'invitations',                // 左侧场景画面（13 种，见 types.ts 的 StoryVisual）
  cellState: 'talking',                 // CELL-01 状态（idle/talking/thinking/analyzing/alert/complete）
  cellStatusLabel: '任务方向已锁定',     // 全息面板顶部状态文字
  sceneLabel: '任务大厅 // 方向已确认',   // 场景左上角标签
  knowledgeCards: ['k01'],             // 旧版字段（保留在数据中，界面已不再消费）；科普箱内容由 knowledge.ts 的触发规则与卡片记录决定
  primaryActionLabel: '规划系统升级',     // 仅反馈/叙事节点：对话读完后主按钮文案
  next: 'ch1_q02',                      // 仅反馈/叙事节点需要显式指定下一个节点
  dialogue: (ctx) => [                  // 可按上下文/作答分支返回多行对话
    { speaker: 'cell', text: '……' },     // speaker: cell | researcher | system；tone?: 'normal' | 'alert' | 'soft'
  ],
}
```

规则：

- **互动节点（`interaction` / `explore`）不写 `next`**，`getNextNodeId()` 会按数组顺序取下一个节点，所以「题目节点后紧跟它的反馈节点」的顺序不能乱。序章节点 `prologue` 的下一步由 `giveConsent(true)` 直接跳转到 `ch1_q01`。
- **反馈节点与叙事节点（`narrative`）**必须写 `next`。`primaryActionLabel` 就是玩家读完对话后看到的主按钮文字。`narrative` 节点（`ch4_q10`）只推进剧情、不产生作答记录。
- 每个节点都先经过 `SceneDialogue` 剧情阶段：整段对话一次性呈现（同角色连续台词合并为一段、系统通知独立成组，开启「对话逐段呈现」时约 140 ms/段错峰淡入且全部自动出现），读完后只需点击一次主按钮——反馈/叙事节点执行 `advance()`，互动节点进入作答面板（按钮文案 `REVEAL_LABEL`：序章与互动节点为「继续」，观察舱为「开始探索」）。`SceneDialogue.tsx` 的 `groupStageLines()` 负责合并，`stageScript.ts` 的 `getStageLines()` 负责把节点台词与玩家回显拼成舞台脚本。
- 自动科普/研究档案卡片由 `src/data/knowledge.ts` 的 `trigger` 决定：
  - `{ type: 'auto', nodeId, afterLineIndex? }`：该节点整段对话呈现完毕（未关闭错峰淡入时，最后一段淡入结束）后约 380 ms 自动弹出，若 `cardsSeen` 不含该卡则暂停剧情并弹出；卡片弹窗**没有跳过**，只保留「收起并继续研究」一个按钮，点击后调用 `markCardOpened`（写入 `cardsOpened` 与 `cardsSeen`，即解锁科普箱）；弹窗实际出现时调用 `markCardShown`。`afterLineIndex` 标记引导语在台词中的位置，`triggerLine` 是对应节点对话中的引导台词，测试校验两者一致。K01 位于 `ch1_fb01`（完成四封合作邀请、确定方向之后），R01 位于 `ch4_fb08`（首次信任标记 Q08 之后、人工审核与独立验证之前）。
  - `{ type: 'report-entry', questionId: 'Q06', itemId: 'process' }`：在 Q06 锁定报告的指定条目旁渲染入口按钮（`getReportEntryCard()` 查询），点开为 `mode="report"` 的卡片弹窗，只有「关闭并返回报告」按钮，回到报告态并调用 `markCardOpened`。
  - `{ type: 'archive-only' }`：不自动弹出，科普箱中始终解锁可查阅（K04）。
  `StoryNode.knowledgeCards` 是旧版字段，剧情页顶部的「科普箱」入口已取代原对话区底部的快捷入口（解锁集合见 `getUnlockedCardIds()`）。
- 台词可用 `ctx`（`StoryContext`）：`ctx.direction`（当前研究方向内容）、`ctx.collaborationMode`（恒为默认「助手模式」）、`ctx.initialProtocol`、`ctx.initialPermissions`、`ctx.finalPermissions`、`ctx.answers` 等。分支反馈台词生成函数集中在 `src/game/branching.ts`。
- 新增/修改 `visual` 需在 `src/components/scene/SceneStage.tsx` 中注册对应场景组件（`SceneScenesA.tsx` / `SceneScenesB.tsx`）。

### 2. 调研题目：`src/data/questions.ts`

- `QUESTIONS`：13 道题（12 道主线题 + 1 道选填 Q17）的题干、选项、维度、`researchPurpose` 与作答类型 `kind`（`single` / `allocation` / `priority-pair` / `trust` / `permissions-reauth` / `multi3` / `open`）。导出 `MAIN_QUESTIONS`（12 道主线）、`OPTIONAL_QUESTIONS`（`[Q17]`）、`ARCHIVE_LETTER_QUESTION_ID = 'Q17'`。`q.number` 保留原始题号（Q01–Q08 为 1–8，Q11–Q17 为 11–17；Q03、Q09、Q10、Q13 已移除或不再作答，题号不重排、不复用）。
- 各题选项常量：`UPGRADE_AREAS`（Q02，5 项）、`TRUST_OPTIONS`（6 级与分数，用于 Q08 / Q11 / Q12 / Q14）、`TRUST_STAGES`（四阶段元数据）、`REPORT_INFO_ITEMS`（Q06，5 个问题及统一报告回答，数组顺序即固定呈现顺序）、`PROTOCOL_OPTIONS`（Q04 预协议 A–C → 3 项权限 `{ routine, hypothesis, plan }`）、`REAUTH_OPTIONS`（Q15，A–D）、`SAFEGUARD_ITEMS`（Q16，7 项）与 `SAFEGUARD_TARGET_COUNT = 3`。
- Q06 的五个选项稳定 ID 为 `basis` / `process` / `limitations` / `human_review` / `validation`（`label` 为问题全文，`title` 为短标题：预测依据 / 推理过程 / 出错可能 / 专业人员审核 / 真实实验验证）。五个问题按**固定顺序**呈现（`Q06_FIXED_ORDER` / `getQ06PresentationOrder()` 返回同一顺序的副本，第 6 轮已取消随机排序）；无论选择哪两项，提交后统一的五项完整报告同样按该顺序展示。
- 第 6 轮删除了没有实际区分度的回避性选项：Q01 仅 A–D、Q04 仅 A–C、Q15 仅 A–D、Q16 共 7 项（`data.test.ts` 断言 Q01/Q15/Q16 不再出现「随机 / 不确定 / 系统替 / 等待 / 建议 / 其他」类选项）；`recordBuilder.ts` 收到已删除选项（Q01 `E`、Q04 `D`、Q15 `E`、Q16 `H`）会直接报错。旧存档中的 Q04 协议 `D` 仍安全回退为逐次确认，`directionAssignedBySystem=true` 仅作历史兼容展示。
- 只改文案（题干、选项文字、`researchPurpose`）直接编辑对应字符串即可；**不要改变正式题目的含义、选项数量与计分规则**。
- 若确实需要增删题目，需同步：`src/game/types.ts` 的 `QuestionId`、`src/data/story.ts`（互动 + 反馈节点）、`src/components/interactions/InteractionsCh1.tsx` / `InteractionsCh2.tsx` 与 `InteractionSwitch.tsx`（界面）、`src/game/recordBuilder.ts`（作答校验与记录）、`src/game/resultGenerator.ts`（档案）、`src/data/chapters.ts` 的 `TOTAL_QUESTIONS`、`src/game/store.ts` 的旧节点迁移表 `LEGACY_NODE_REMAP`、`src/services/adminStats.ts` / `exportCsv.ts` / `demoData.ts` 以及 `src/test/` 中的相关断言。

### 3. 研究方向内容：`src/data/directions.ts`

Q01 的 A–D 四个方向（疾病研究 / 药物研发 / 个体化医学研究 / 基础生命科学研究）在第 3–5 章出现的全部剧情化内容：`programName`、`unexpectedFinding`、`preliminaryConclusion`、`predictionBasis`、`analysisLogic`、`modelLimitations`、`validationResult`、`errorCause`、`correctionReport`、`displayTitle` 等。Q01 只保留 A–D 四个直接选项，不再提供随机分配（`resolveDirectionForAnswer(optionId)` 恒返回 `assignedBySystem: false`）；旧存档若带有 `directionAssignedBySystem=true`，档案与场景中仍如实标注「由系统随机分配」的历史记录。`predictionBasis` / `analysisLogic` / `modelLimitations` 三段同时用于研究档案卡 R01 与剧情对话；`validationResult` / `newEvidenceFinding` / `correctionReport` 只在后续章节出现，单元测试校验 R01 不会泄露这些后续内容。

### 4. 其他内容数据

| 文件 | 内容 |
| --- | --- |
| `src/data/chapters.ts` | 各章编号、标题、副标题、目标；`TOTAL_QUESTIONS = 12`。 |
| `src/data/knowledge.ts` | 8 张卡片：7 张通用科普 K01–K07 + 1 张科研档案卡 R01（`category: 'research'`，紫色科研档案风格，三段正文由 `getResearchArchiveSections(direction)` 生成）；触发规则 `trigger`（`auto` / `report-entry` / `archive-only`）、`triggerLine`、K01 的方向承接文案 `summaryByDirection` 与 `getKnowledgeSummary()`；辅助函数 `getAutoCardsForNode()`、`getPendingAutoCard()`、`getReportEntryCard()`、`isArchiveOnlyCard()`、`getUnlockedCardIds()`、`getKnowledgeCategoryLabel()`、`getCardIdByCode()`。 |
| `src/data/organelles.ts` | 虚拟细胞观察舱的 3 个细胞器（细胞核、线粒体、细胞膜）说明。 |

### 5. 交互界面与分支逻辑

| 文件 | 负责 |
| --- | --- |
| `src/components/interactions/InteractionSwitch.tsx` | 节点 → 交互组件映射（含观察舱 `explore`）。 |
| `src/components/interactions/InteractionsCh1.tsx` | 序章知情同意 `ConsentPanel`；Q01、Q02（以及左侧对应的邀请函、升级面板场景）；Q04 权限协议面板（A–C 三档）。 |
| `src/components/interactions/InteractionsCh2.tsx` | 观察舱探索、Q05–Q16（研究报告五选二 `ReportPriorityPicker` 及其内嵌的 K05 报告入口 `KnowledgeAutoCard mode="report"`、预测曲线、信任标度、协议重签 + 权限微调、保障机制）；Q17 留言已移至 `src/pages/ArchivePage.tsx` 的 `LetterPanel`。 |
| `src/components/story/SceneDialogue.tsx` | 剧情对话一次性呈现：`groupStageLines()` 合并同角色连续台词、系统通知独立成组；约 140 ms/段错峰淡入；整段呈现完毕约 380 ms 后触发 `onOpenAutoCard`；反馈/叙事节点显示推进主按钮，互动/序章/观察舱节点显示作答入口（`REVEAL_LABEL`）。 |
| `src/components/story/StoryOverlays.tsx` | 科普箱 `ScienceBoxModal`（分类标签 + 已解锁正文 + 未解锁占位）、科普/科研档案卡片 `KnowledgeAutoCard`（`auto` 与 `report` 两种模式，共用 `KnowledgeCardBody` 与三段式 `ResearchArchiveBody`，无跳过）、章节过场 `ChapterIntro`、剧情内菜单与设置 `StoryMenu`、退出确认 `ExitConfirm`、`SettingsModal`。 |
| `src/components/characters/*` | 角色立绘、舞台调度与气泡/系统通知（`CharacterStage.tsx`、`placements.ts`、`SpeechBubble.tsx`、`assets.ts`）。 |
| `src/components/scene/*` | 剧情舞台（`SceneStage.tsx` 路由、`SceneScenesA/B.tsx` 各场景 SVG、`PredictionChart.tsx` 预测曲线、`LabEnvironment.tsx` 实验室背景与粒子）。 |
| `src/components/cell/*` | CELL-01 全息核心（Canvas）与虚拟细胞（SVG + 动效 + 细胞器热点）。 |
| `src/game/branching.ts` | 方向/权限解析、默认协作状态 `DEFAULT_COLLABORATION_MODE = 'assistant'` 与 `resolveCollaborationMode()`、各题反馈台词、Q15 预设方案与微调规则、Q04 权限默认值、Q06 固定呈现顺序 `Q06_FIXED_ORDER` / `getQ06PresentationOrder()`。 |
| `src/game/recordBuilder.ts` | 各题作答的规范化与校验（如 Q02 总和为 6、Q06 恰好两项并写入固定 `presentationOrder`、Q16 恰好 3 项、Q17 留言/跳过，已删除选项直接报错），生成 `AnswerRecord` 与 `ResponseRecord`（含 `responseTimeMs`、`totalElapsedMs`、`trustScore`、`branch`）。 |
| `src/game/resultGenerator.ts` | 科研协作人格标签与档案生成：`COLLABORATION_TAG_META`（6 个标签的文案）、`COLLABORATION_TAG_PRIORITY`、`scoreCollaborationTag()`、`buildCollaborationTag()`、`describeTrustTrend()`、`buildArchiveProfile()`。 |
| `src/game/store.ts` | Zustand 全局状态：会话生命周期、旧存档迁移 `LEGACY_NODE_REMAP`、`answerQuestion`（Q06 支持 `{ stay: true }` 留在锁定报告态）、`completeAnsweredNode`、`advance`、卡片记录 `markCardShown` / `markCardOpened`（同时写 `cardsSeen`，即科普箱解锁）/ `markCardSeen`、`saveArchiveLetter`、后续调研独立提交 `submitInterviewWilling` / `submitSiteFeedback`（`submitFollowUp` 保留兼容）、自动保存、设置。 |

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
| `cell01.settings.v1` | LocalStorage | 音效、减少动态效果、对话逐段呈现开关（字段名沿用 `typewriter`，`true` 即逐段错峰淡入）。 |
| `cell01.admin.v1.unlocked` | sessionStorage | 管理页本次标签页是否已解锁（关闭标签页即失效）。 |

每次作答、推进节点、记录卡片展示/打开（科普箱解锁）、保存档案留言、提交访谈意愿或网站使用体验反馈都会自动保存；中途关闭或刷新页面后进度、科普箱解锁状态与档案页的后续调研记录均不会丢失，重新打开封面会显示「继续上次任务（已完成 n/12 题）」。同一浏览器同一时间只保留一个「进行中」会话：开始新任务会提示旧进度将无法续玩（已记录作答仍保留在本机，不会被覆盖）。旧存档若停留在已移除的节点（如 `ch2_q03`、`ch2_fb03`、`ch5_q13`、`ch4_q09`、`ch4_fb09`、`ch4_fb10`、`ch6_q17` 等），载入时由 `LEGACY_NODE_REMAP` 映射到新流程中的对应节点，并补齐缺失的卡片字段与默认协作方式；旧版 `cardsSkipped` 仅作为「已处理」参与解锁判定，新流程不再写入。

> **跨设备/跨浏览器汇总说明**：GitHub Pages 为纯静态托管，LocalStorage 只属于当前浏览器，**不会在不同设备或不同浏览器之间自动汇总**。多位参与者集中调研时，需在每台设备上由研究人员通过管理页导出（参与者汇总 CSV / 作答明细 CSV / JSON），再在本地合并分析。轻量汇总方案见[第 6 节说明](#后端数据接口预留)与[正式部署建议](#正式部署建议)；当前版本未注册任何外部服务，也不会上传数据到未经确认的第三方平台。

匿名标识：会话 ID 形如 `S-<时间>-<4位随机码>`，参与者匿名编号形如 `P-<6位随机码>`（演示数据为 `DEMO-S-…` / `DM-…`），不含任何个人信息；不收集姓名、电话、学校、精确位置等身份信息。

### 玩家端：个人协作档案

到达结局后进入《CELL-01 人机科研协作档案》页（`/#/archive`），页面依次呈现：科研协作人格标签 → 协作档案速览 → 四轮信任变化曲线 → 后续调研入口 → 结束语 → 保存与分享。

- **科研协作人格标签**：按实际作答确定性计分生成的 6 个趣味标签之一（谨慎求证者 / 开放探索者 / 人机协同派 / 理性监督者 / 创新先行者 / 稳健实践者），附一句话标签语与依据本人选择拼接的描述；仅作趣味性总结，不是科学人格测评、不设优劣、不随机；详细规则见下文「最终协作档案：科研伙伴档案」。
- **协作档案速览与信任曲线**：研究方向、能力期待、自主权限、信息关注点、风险防护偏好五块简洁呈现，不逐题复述题干与答案；四轮信任曲线由真实选择的 0–4 分绘制（T6「信息不足，无法判断」以虚线菱形单独标出，不参与折线）。
- **后续调研入口（三个独立入口，均为选填）**：位于信任曲线之后、结束语之前的独立显眼区域（`section#follow-up`），三个入口按钮（`follow-up-nav-letter` / `follow-up-nav-interview` / `follow-up-nav-feedback`）分别平滑滚动到对应面板，并回显当前状态：
  - **给未来科研伙伴的一封信（Q17）**：「给未来科研伙伴的一封信」面板内可直接填写（最多 500 字）并「封存」，或点击「跳过，不留言」；对已封存/已跳过的留言可重新「修改」或「改写」。通过 `saveArchiveLetter(sessionId, payload)` 按同一 response id（`<会话ID>:Q17`）覆盖保存到会话与作答记录，不切换当前会话指针，档案摘要、档案图与导出的 `q17_letter` / `q17_skipped` 会同步更新。
  - **后续访谈参与意愿**：愿意 / 暂不确定 / 暂不愿意三选一，单独提交（`submitInterviewWilling`），只记录意愿与时间，不收集联系方式；可改选后重新提交。
  - **网站使用体验反馈**：最多 1000 字的文字反馈，单独提交（`submitSiteFeedback`），可修改后更新；空白内容不会改动已保存记录。
  - 三项入口互不覆盖、可单独提交或更新，不提交不影响档案其余内容；刷新或重新打开档案页后均保留。
- **保存档案图片（PNG）**：用 Canvas 在本机绘制一张协作档案卡片并下载，文件名 `CELL-01-archive-<匿名编号>-<YYYYMMDD-HHmm>.png`；画面包含标签、标签语与描述、速览、信任曲线与信件等。
- **复制档案摘要**：把文字摘要（匿名编号、完成状态、科研协作风格标签与描述、协作档案速览五项、四轮信任变化、给未来伙伴的信、声明）复制到剪贴板；支持系统分享的浏览器也可直接分享。
- **下载个人档案 JSON**：`CELL-01-archive-<匿名编号>-<时间戳>.json`，含档案（`archive.collaborationTag` 等）与完整作答/会话数据，便于参与者留存。
- **再体验一次**：回到封面开始新会话；不会自动覆盖或删除历史记录（旧会话仍保留在本机，可在管理页或通过会话 ID 查看）。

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

`session_id`, `participant_id`, `is_demo`, `status`, `completed`, `consent`, `started_at`, `completed_at`, `duration_ms`, `answered_count`（完成的主线题数，满分为 12）, `total_questions`（固定 12）, `direction_id`, `direction_assigned_by_system`, `direction_choice`, `collaboration_mode`（恒为 `assistant`，旧会话缺省同样输出 `assistant`）, `initial_protocol`, `initial_permissions`, `publish_choice`, `reauth_choice`, `final_permissions`, `q02_allocation`, `q04_protocol`, `q05_incident`, `q06_presentation_order`（五问固定呈现顺序）, `q06_selected`（最终选择两项，按选择顺序）, `q06_selected_labels`, `q06_submitted`（1/0/空）, `q06_submitted_at`, `q07_publish`, `q08_trust`, `q11_trust`, `q12_trust`, `q14_trust`, `q15_reauth`, `q15_final_permissions`, `q15_permissions_modified`, `q16_safeguards`, `q17_letter`（封存原文；跳过或未填写为空）, `q17_skipped`（1=已跳过 / 0=已封存 / 空=未填写）, `cards_seen`（已处理/已收起卡片，用于防重复触发与解锁）, `cards_shown`（弹窗实际展示）, `cards_opened`（读完收起，即科普箱解锁）, `cards_skipped`（旧版「跳过」记录；第 6 轮起新流程不再写入，列保留用于兼容旧数据）, `followup_willing`, `followup_submitted_at`, `followup_feedback`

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
- **Q06 五选二**：CELL-01 先展示说明，页面提示「如果只能优先了解两项信息，你最希望了解什么？请选择你最关注的两项。」；五个问题按**固定顺序**呈现（1 预测依据 → 2 推理过程 → 3 出错可能 → 4 专业人员审核 → 5 真实实验验证），第 6 轮已取消随机排序；未选满两项不显示提交按钮，提交前可点击取消或更换；提交后锁定并记录，随后按同一固定顺序统一展示五项完整报告（本次所选两项带「我的优先关注」标记）；报告「推理过程」条目旁提供 K05 知识卡入口，关闭卡片后仍停留在报告态，点击「继续研究」才推进剧情（通过 `completeAnsweredNode` 离开互动节点）。不要求反复点击五项，也不把点击次数作为指标。
- **卡片与科普箱**：8 张卡片分两类——通用科普 K01–K07 与科研档案 R01（紫色科研档案风格，一次性呈现「预测依据 / 推理过程 / 局限与不确定性」三段）。触发规则在 `knowledge.ts`：6 张自动卡片在 `ch1_fb01` / `ch2_link` / `ch3_q05` / `ch4_fb08` / `ch5_fb12` / `ch5_fb14` 整段对话呈现完毕后自动弹出（K01 在方向选择之后承接所选方向；R01 在首次信任标记之后、人工审核与独立验证之前弹出，不透露后续实验结果），K05 在 Q06 报告的「推理过程」条目旁提供入口，K04 仅在科普箱中始终解锁。弹窗不提供跳过、叉号或强制阅读倒计时，只保留正常收起按钮；点击收起后卡片缩小并飞向顶部科普箱入口（0.46 s，开启「减少动态效果」时改为入口高亮），同时自动收藏解锁（`cardsOpened` + `cardsSeen`），展示时另记 `cardsShown`。科普箱入口常驻剧情页 HUD 右侧、不抢占主要视觉空间，显示 `已解锁 n/8`；打开后按分类列出卡片标签，未解锁卡片只显示「？？？」占位、不暴露标题与正文；查阅不影响当前剧情、题目选择或研究进度，刷新或断点续玩后解锁状态保留。
- **结局档案：趣味标签 + 五维速览 + 信任曲线**：《CELL-01 人机科研协作档案》不再逐题复述题干与答案，而按「科研协作人格标签 → 协作档案速览 → 四轮信任变化曲线 → 后续调研入口 → 结束语 → 保存与分享」组织。标签由 `scoreCollaborationTag()` 按实际作答确定性计分（6 个标签：谨慎求证者 / 开放探索者 / 人机协同派 / 理性监督者 / 创新先行者 / 稳健实践者；同分按固定优先级取靠前者），描述由升级偏好、初始协议、最终权限是否变化、预测偏差后的授权选择、真实信任趋势与标签结语拼接；页面、摘要与 PNG 均声明「仅用于趣味性总结，不属于科学人格测评，不设优劣等级，也不是随机结果」。信任曲线由四轮真实作答绘制，不预设升降方向，T6「信息不足，无法判断」以虚线菱形单独标出、不参与折线。后续调研三项（给未来伙伴的信 / 访谈参与意愿 / 网站使用体验反馈）位于独立显眼区域，彼此独立、均为选填、可单独提交或更新，不收集联系方式。
- **减少点击与等待（第 6 轮）**：剧情对话一次性展示（同角色连续台词合并、无操作/无场景变化的过渡直接连排），每个节点只需 1 次主按钮点击；取消打字机逐字显示与卡片「跳过」；Q06 固定排序；删除重复说明、复述用户操作与机械衔接的过渡台词（保留科研情境、人物表达与任务动机）。自动化 E2E 主线流程共 78 次点击（28 次对话推进主按钮 + 36 次选项/提交 + 7 次卡片收起 + 6 次章节过场点击 + 1 次细胞结构点击），体验时长约 5–7 分钟（封面「关于本项目」与剧情内说明同此口径，实际因阅读与思考速度而异）。
- **演示口令**：`VITE_ADMIN_ACCESS_CODE` 是构建期内联值，仅用于演示，不能作为生产环境的安全边界。
- **构建体积**：单 JS 产物 `dist/assets/index-*.js` 约 677 kB（gzip 约 208 kB）、CSS 约 59 kB（gzip 约 12 kB），Vite 会提示 JS 超过 500 kB；为保持演示简单未做代码分割，后续可按路由懒加载 `AdminPage` / `ArchivePage` 优化。
- **favicon**：`public/favicon.svg`（深色圆角方块 + 青色细胞环/紫色核）。

---

## 测试与质量

- `npm test`：8 个测试文件、103 个用例全部通过：
  - `data.test.ts`（15）：题目数量/顺序与选项（含已删除回避性选项断言）、信任 6 级与 4 阶段、剧情 28 个节点可从序章走通至结局、12 个互动节点与主线题一一对应、章节与卡片数据完整（7 张通用科普 + 1 张科研档案）、科普箱解锁规则（已收起/已读卡片与自由查阅 K04）、触发规则（6 张自动卡、1 张报告入口卡、1 张仅档案卡）、R01 位于 Q08 之后 Q10 之前且不泄露后续实验结果、卡片正文长度与引导语一致性。
  - `branching.test.ts`（12）：权限模型与 Q15 四种方案、研究方向 A–D 直接映射且无随机分配、Q06 固定顺序、默认协作状态与反馈辅助。
  - `recordBuilder.test.ts`（13）：Q01/Q02/Q04/Q05/Q06/Q07/Q08/Q11/Q12/Q14/Q15/Q16/Q17 校验与记录（已删除选项报错、Q06 写入固定 `presentationOrder`、T6 记空等）与用时计算。
  - `archiveProfile.test.ts`（15）：档案字段与回退、Q06 关注重点与呈现顺序、旧存档随机分配标注、T6 处理、Q17 三态、权限变化、`buildFinalPermissions` 回退；以及科研协作人格标签 5 个用例（默认会话 → 稳健实践者、六种典型组合 → 六个标签、同分按固定优先级确定性选择、权限调整与信任变化写入描述、空会话安全回退）。
  - `exportCsv.test.ts`（14）：CSV 转义、作答明细 22 列、会话 14 列、参与者汇总 46 列（含 `cards_*` 与 `q06_*`）、Q17 三态、档案摘要（含风格标签、速览、四轮信任、声明）、时长与时间戳格式。
  - `demoData.test.ts`（11）：27 会话（24 完成 + 2 进行中 + 1 退出）/ 329 作答、确定性、作答约束、管理端统计（12+1 分布、四阶段信任与配对变化、维度、筛选、空数据无 NaN、后续访谈）。
  - `store.test.ts`（20）：完整流程落盘、断点续玩、旧存档迁移、拒绝同意、重复提交、Q02 → `ch2_link` → Q04、Q06 锁定报告态与 `completeAnsweredNode`、卡片展示/打开记录与去重、演示会话不写卡片记录、后续访谈提交与独立的访谈意愿/网站反馈（互不覆盖、可修改重提、空白/超长处理、演示会话不持久化）、档案页 Q17 留言封存/修改/跳过/改写（不切换当前会话）、演示数据载入与清除。
  - `submitGuard.test.ts`（3）：提交守卫成功/异常复位与同一实例内连续提交。
- `npm run typecheck` 与 `npm run build` 均通过（TypeScript strict，开启 `noUnusedLocals` / `noUnusedParameters`）。
- 端到端核心流程验证（第 6 轮，28 节点 + 8 张卡片 + 科普箱 + 新版档案页）：使用 Playwright（`playwright-core`，以 `npm i --no-save` 临时安装，**未写入 `package.json`**）驱动本机无头 Chrome，在 1440×900 桌面与 390×844 移动两个视口各自从零完整走通一遍（各 38 张截图），两视口均 **RESULT: PASS**：0 失败、0 控制台/页面报错、无横向溢出、无 `NaN`、无旧版文案残留（15 题 / 六阶段 / 跳过按钮 / 知识档案入口等）。覆盖内容：
  - **封面与关于**：主屏 chips 为「约 5–7 分钟」「12 次科研决策」「匿名参与」「自愿退出」「无标准答案」；打开「关于本项目」校验「7 张科普卡片和 1 张研究档案卡」「科普箱」「约 5–7 分钟」「不收集姓名…」等说明后关闭。
  - **剧情顺序与点击**：28 个节点（序章 1、互动 12、观察舱 1、叙事 1、反馈 13）严格按配置走完；进入 `SceneDialogue` 的 28 个节点各点击 1 次主按钮（`dialogueLog` 长度 28）；章节过场恰为 6 次（第 1–6 章 `01 CHAPTER 01`…`06 CHAPTER 06`，点击任意处继续）。
  - **卡片时机与科普箱**：自动卡片依次为 K01@ch1_fb01、K02@ch2_link、K03@ch3_q05、R01@ch4_fb08、K06@ch5_fb12、K07@ch5_fb14（均 `auto`，K01 位于方向选择之后、R01 位于首次信任之后与人工审核之前），另有 K05@ch3_q06（`report` 模式）；弹窗无跳过、无关闭叉号、无倒计时，仅有「收起并继续研究」/「关闭并返回报告」；K01 正文承接药物研发方向（含“你选择了「药物研发」…《候选药物作用评估》”）；R01 为三段式（预测依据 / 推理过程 / 局限与不确定性）且不出现后续实验结论。科普箱检查点：A（完成 Q01 后，2/8，仅 K01 与 K04 解锁；默认展示承接方向的 K01；K02/R01 为「？？？ 尚未解锁」占位且不泄露标题正文；打开/关闭前后节点、作答记录、解锁集合与 `updatedAt` 均不变）→ C（R01 之后，6/8：K01/K02/K03/K04/K05/R01，通用科普 6/7、科研档案 1/1）→ D（结局前 8/8，全部解锁）。两视口各记录 15 次科普箱交互（反复开关与分类切换）。
  - **收回动画与断点续玩**：点击收起后，弹窗退场并出现 `[data-card-flyer]` 飞行元素（两视口均采样到 f0/f1：位移、缩小、透明度下降、向顶部科普箱入口靠近并最终消失；桌面约 540 ms、移动约 550–635 ms 可检出）；完成后 `cardsOpened`/`cardsSeen` 写入、科普箱入口高亮并计数 +1；`mode="report"` 的 K05 关闭后返回报告态并解锁收藏、不播放飞行动画。K02 收起后立即刷新：停留 `ch2_link`、解锁集合与计数（3/8）不变、不重复弹卡、主按钮「设置自主权限」可用、再次打开科普箱复查 K02 可读；关闭科普箱后主按钮仍可继续。
  - **Q06 与报告**：五问 DOM 顺序固定为 预测依据 → 推理过程 → 出错可能 → 专业人员审核 → 真实实验验证；未满两项无提交按钮、选满两项后锁定提交；提交后报告按同一固定顺序展示、仅所选两项（本次为「出错可能」「真实实验验证」）带「我的优先关注」；「推理过程」条目旁的 K05 入口可打开并关闭返回报告；点击「继续研究」进入 `ch3_fb06`。
  - **作答与分支**：Q01 B 药物研发；Q02 `{efficiency:1, reliability:4, discovery:0, transparency:1, usability:0}`；Q04 A 逐次确认；观察舱点击细胞核；Q05 D 交由研究人员；Q07 A 暂不展示；四轮信任 T2 / T2 / T2 / T1 分别落在 `ch4_q08`、`ch4_q11`、`ch5_q12`、`ch5_q14`；Q15 D 暂停方案调整权限（最终权限全 false）；Q16 依次选 A 独立验证 / C 人工监督与权限管理 / F 责任划分；`branch` 中 `directionId='drug'`、`directionAssignedBySystem=false`、`initialProtocol='A'`、`reauthChoice='D'`、`collaborationMode='assistant'`。
  - **新版档案页**：科研协作人格标签为「谨慎求证者 / 先看见证据，再交出权限」，描述含“你最希望优先升级「预测可靠性」”“逐次确认”“暂停方案调整权限”“整体趋于谨慎”及固定结语，页面声明「仅用于趣味性总结…不是随机结果」；速览五块与信任曲线 SVG（`aria-label` 列出四阶段，12 个圆点、0 个菱形，对应 T2/T2/T2/T1 折线）；DOM 顺序为 标签 → 速览 → 曲线 → 后续调研入口 → 三个面板 → 结束语 → 保存与分享（逐项 `compareDocumentPosition` 校验通过）。后续调研入口按钮文案与状态正确，点击平滑滚动到 `#archive-letter` / `#archive-interview` / `#archive-feedback`；信件走通「填写 → 封存（写入 `answers.Q17`）→ 修改 → 保存修改」；访谈意愿走通「愿意提交 → 改选暂不确定（提示未保存）→ 提交更新（记录时间）」；网站反馈走通「提交（含逗号/引号文本）→ 修改 → 更新」；三者互不影响。复制摘要写入剪贴板且含标签与描述、速览、四轮信任、信件与声明，不含旧版逐题段落；导出 PNG 有效（1080×2220，约 2.0 MB，文件名 `CELL-01-archive-P-XXXXXX-YYYYMMDD-HHmm.png`）、JSON 含 `archive.collaborationTag`、`session.answers.Q17` 与更新后的 `session.followUp`；刷新档案页后标签、信件、意愿、反馈与三个入口状态全部保留。
  - **终检 localStorage**：1 个会话、`status='completed'`、13 个作答键（Q01,Q02,Q04,Q05,Q06,Q07,Q08,Q11,Q12,Q14,Q15,Q16,Q17）与 13 条同序 response；`cardsSeen/cardsShown/cardsOpened` 均含 7 张（k01,k02,k03,k05,r01,k06,k07），`cardsSkipped` 为空；Q06 `presentationOrder` 为固定 5 项、`selected=['limitations','validation']`；`followUp.willing='unsure'`，`willingAt`/`feedbackAt`/`submittedAt` 均存在。
  - **点击统计**：主线流程共 78 次点击 = 28 次对话推进主按钮 + 36 次选项/提交 + 7 次卡片收起 + 6 次章节过场 + 1 次细胞结构点击；另有封面 4 次（开启科研任务 / 跳过启动 / 关于本项目 / 我知道了）、科普箱 15 次（测试额外查阅）、档案页 11 次。自动化脚本记录的活跃用时：桌面 49.7 s、移动 45.7 s（含脚本固定等待与逐步断言，仅作参考）；真人阅读预计约 5–7 分钟。该脚本不随仓库交付。
- 卡片与剧情一致性的静态校验由单元测试覆盖：`data.test.ts` 校验 8 张卡片的正文长度、`triggerLine` 确实出现在对应节点对话中且索引等于 `afterLineIndex`、`auto` 触发节点（`ch1_fb01` / `ch2_link` / `ch3_q05` / `ch4_fb08` / `ch5_fb12` / `ch5_fb14`）、K05 仅指向 Q06 的 `process` 条目、K04 为 `archive-only` 且无 `triggerLine`、R01 不泄露 `validationResult` / `newEvidenceFinding` / `correctionReport` / `unexpectedFinding`、K01 四个方向均有承接文案且正文不出现后续剧情词汇、解锁规则（K04 始终解锁、其余需已收起/已读）；`store.test.ts` 校验卡片展示/打开记录与去重、解锁集合、Q06 锁定报告态的提交与推进、Q17 留言与后续调研各状态、旧存档迁移。第 4 轮 Q06「继续研究」阻断修复（`useSubmitGuard` 守卫与 `completeAnsweredNode` 仅在已答且 `next` 存在时前进）在本轮两个视口的 E2E 中继续作为回归点覆盖。
- 本轮尚未进行：完整多视口/真机移动端适配检查、平板与小屏（360px 及以下）专项检查、真实设备上的动画流畅度与触屏输入体验走查；移动端档案页信任曲线位于横向滚动容器（`min-w-[540px]` 于 `overflow-x-auto` 内，需左右滑动查看完整四点），已记录待完整移动端适配时评估；浏览器 E2E 每条剧情分支只走了 1 条作答路径（其余选项组合，如 Q01 A/C/D、Q02 其他分配、Q04 B/C、Q05 A/B/C、Q07 B/C/D、Q15 A/B/C 与权限微调、其余信任档位含 T6，由单元测试与演示数据覆盖，未在浏览器中逐一走通）；管理页在浏览器中的完整导出回归本轮未重跑（其逻辑未改动，由 `demoData.test.ts` / `exportCsv.test.ts` 单测覆盖）；以上留待网站整体定型后再做完整移动端适配检查与调研数据最终校验。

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
│  │  ├─ story.ts                    # 剧情节点（28 个）
│  │  ├─ questions.ts                # 13 道题（12 主线 + Q17 选填）及全部选项/阶段元数据（Q03/Q09/Q13 题号不重排不复用，Q10 仅作叙事节点）
│  │  ├─ directions.ts               # 四个研究方向的剧情化内容
│  │  ├─ chapters.ts                 # 章节定义（TOTAL_QUESTIONS = 12）
│  │  ├─ knowledge.ts                # 7 张通用科普卡 K01–K07 + 1 张科研档案卡 R01、触发规则与科普箱解锁规则
│  │  └─ organelles.ts               # 细胞器说明
│  ├─ game/
│  │  ├─ types.ts                    # 全部数据模型（含科研协作人格标签与档案 Profile）
│  │  ├─ store.ts                    # Zustand 状态与自动保存、卡片展示/打开记录（科普箱解锁）、档案页留言、后续调研独立提交、Q06 锁定推进、旧存档迁移
│  │  ├─ branching.ts                # 分支/权限规则、默认协作状态、反馈台词、Q06 固定呈现顺序
│  │  ├─ recordBuilder.ts            # 作答校验与记录生成
│  │  └─ resultGenerator.ts          # 科研协作人格标签（计分/优先级/描述）与协作档案生成
│  ├─ hooks/                         # useSfx（音效）；useTypewriter 为旧版遗留，界面已不再引用
│  ├─ services/
│  │  ├─ surveyAdapter.ts / localSurveyAdapter.ts / httpSurveyAdapter.ts / surveyService.ts
│  │  ├─ storageKeys.ts / ids.ts     # 存储键与匿名 ID
│  │  ├─ exportCsv.ts                # 作答明细/会话/参与者汇总 CSV、JSON 下载、档案摘要文本
│  │  ├─ adminStats.ts               # 管理页统计（四阶段信任、Q06 五选二等）
│  │  ├─ demoData.ts                 # 确定性演示数据
│  │  ├─ archiveImage.ts             # Canvas 绘制档案 PNG（含标签、信任曲线、信件）
│  │  └─ sound.ts                    # Web Audio 合成音效
│  ├─ components/
│  │  ├─ cover/BootSequence.tsx      # 启动序列
│  │  ├─ characters/                 # 角色立绘、舞台调度、气泡与系统通知
│  │  ├─ scene/                      # 实验室环境、13 种场景、预测曲线
│  │  ├─ cell/                       # CELL-01 核心、虚拟细胞
│  │  ├─ story/                      # SceneDialogue（整段对话呈现/自动卡片触发）、stageScript、StoryOverlays（科普箱/卡片/过场/菜单/设置/确认）
│  │  ├─ interactions/               # 各题交互（Ch1/Ch2）与通用部件
│  │  └─ ui/                         # Holo 全息组件（Panel/Button/Modal/Toggle/…）、Icon
│  ├─ pages/                         # CoverPage、StoryPage、ArchivePage（标签/速览/信任曲线/后续调研三面板，含 Q17 信件）、AdminPage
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

- 封面任务大厅：动态实验室场景与 CELL-01 核心、启动序列（可跳过）、开启/继续任务、查看上次档案、关于（含「约 5–7 分钟」时长说明）、显示与音效设置、研究人员入口。
- 完整主线：序章知情同意 → 6 章 → 12 道主线题（每个互动节点都有对应反馈节点与专属场景画面，第 2 章含过渡节点 `ch2_link`，第 4 章含 1 个剧情叙事节点 `ch4_q10`，共 28 个节点）→ 结局档案页（含 Q17 选填留言）；每章开始有章节过场。
- 12 道主线题 + Q17 选填题全部按正式调研内容实现：Q01（A–D 四个研究方向直接选择）、Q02（6 点分配 5 项、可为 0）、Q04（A–C 三种协议，默认协作方式为助手模式）、Q05、Q06（五选二：固定顺序 预测依据 → 推理过程 → 出错可能 → 专业人员审核 → 真实实验验证、未满不可提交、可取消更换、提交锁定并记录，随后统一展示五项完整报告，报告内「推理过程」条目设 K05 入口）、Q07、Q08 / Q11 / Q12 / Q14（四轮信任 6 级，T6 为 `null`，展示上一阶段标记）、Q15（A–D + 3 项权限微调开关）、Q16（7 选 3）、Q17（档案页选填留言，可封存、修改、跳过或改写）。
- 八张卡片与「科普箱」：7 张通用科普卡 K01–K07 + 1 张科研档案卡 R01。6 张卡随剧情自动弹出（K01 `ch1_fb01`、K02 `ch2_link`、K03 `ch3_q05`、R01 `ch4_fb08`、K06 `ch5_fb12`、K07 `ch5_fb14`，整段对话呈现后约 380 ms 弹出，不可跳过、无倒计时，仅正常收起放回科普箱），K05 在 Q06 报告内提供入口（关闭后返回报告），K04 为仅科普箱可查阅的自由卡；K01 按所选研究方向展示承接文案。顶部常驻科普箱入口显示 `已解锁 n/8`，卡片关闭后播放缩小飞入科普箱的动画（约 0.46 s，减少动态效果时改为高亮提示）；阅读关闭即记录 `cardsOpened` 并写入 `cardsSeen`（科普箱解锁），展示时记录 `cardsShown`，刷新/断点续玩后保留；未解锁卡片仅显示占位、不泄露正文；查阅历史卡片不影响当前剧情、题目选择与研究进度。
- 动态画面与状态：CELL-01 呼吸/旋转/思考/分析/警报/完成状态、虚拟细胞观察舱（细胞器热点 + 启动模拟）、6 种模式的预测曲线、实验室数据流/扫描线/粒子、系统警报与权限锁定动效、13 种剧情场景。
- 选择反馈：权限协议/重签实时反映在权限面板；Q01 方向贯穿第 3–5 章全部报告与异常事件文案；Q02 升级点、Q06 关注重点与固定呈现顺序、Q07 展示方式、Q16 保障机制、Q17 留言均在档案中体现。
- 剧情呈现与自动保存：整段对话一次性呈现（同角色连续台词合并，系统通知单列；开启「对话逐段呈现」时按段落 140 ms 错峰淡入，关闭或减少动态效果时直接全部显示），读完一次点击进入下一环节或决策面板；自动保存与续玩（含旧存档节点迁移、移除选项兼容与默认字段补全）；音效 Web Audio 合成、默认开启可一键静音；减少动态效果；键盘可操作、不依赖 hover；移动端响应式。
- 个人协作档案：科研协作人格标签（6 个确定性标签，按实际选择计分，同分按固定优先级，无随机、无优劣）+ 协作档案速览（研究方向、能力期待、初始协议与最终权限、预测偏差后的授权调整、报告优先了解的信息与公开发布倾向、优先保障机制）+ 四轮信任变化曲线（由真实作答生成、无预设趋势）+ 独立选填的后续调研入口（给未来科研伙伴的一封信 Q17、后续访谈参与意愿、网站使用体验反馈，三个面板互不覆盖；访谈只记录意愿，不收集联系方式）；支持 PNG 卡片、复制摘要/系统分享、个人 JSON 下载、再体验一次（不覆盖历史）。
- 研究人员管理页：口令门与锁定、数据范围筛选、总览 KPI、三大维度、信任四阶段与配对变化、12 题 + 1 选填分布（含 Q06 五选二统计与固定呈现顺序）、后续访谈、会话明细、查看指定会话档案、作答明细 CSV（22 列）/ 会话 CSV（14 列）/ 参与者汇总 CSV（46 列，含 `cards_seen/shown/opened/skipped` 与 `q06_presentation_order`）/ JSON 备份导出、载入/清除演示数据、清空全部（二次确认）。
- 预留后端适配器（`VITE_SURVEY_API_URL`）与 6 个 REST 接口契约；本地优先、失败回退；README 提供跨设备汇总的轻量后端方案说明（未启用）。
- 演示数据生成器（27 会话 / 329 作答，固定种子）；103 个单元测试（8 个测试文件）；类型检查与生产构建通过。

### 未实现 / 后续可扩展

- 真实后端服务、数据库与服务端鉴权（当前仅前端预留接口与本地口令演示）。
- 管理页高级分析（交叉分析、按时间筛选、图表图片导出）与分页/搜索。
- 原生 `.xlsx` 导出（现以带 BOM 的 CSV 替代，Excel 可直接打开）。
- 后台可视化配置剧情/题目（当前在源码数据文件中修改并重新构建）。
- 多语言/国际化、无障碍深度审计（已做基础键盘与读屏标签支持）。
- 端到端自动化测试脚本未纳入仓库（依赖体积与浏览器路径绑定，仅开发期临时使用）。
- 不包含任何真实生物学实验模拟或真实科研数据。
- 遗留清理：`StoryNode.knowledgeCards` 字段与 `src/hooks/useTypewriter.ts` 已无界面消费，暂时保留（不影响构建与数据），可在后续清理。
