# CELL-01：你的第一位 AI 科研伙伴

面向初高中学生的 iGEM 互动调研。探索员与 CELL-01 一起追踪细胞恢复时出现的意外信号，经历一次预测得到支持、出现例外、模型调整的过程。全部情节、数据和调整均为虚构模拟。

参与完全自愿，可随时退出。主线不要求填写姓名、电话号码、学校或精确位置等身份信息，仅以随机生成的任务编号记录选择、作答时间与耗时。信件、访谈意愿与网站反馈均为选填；只有愿意参加访谈并勾选知情同意后，才可选择自愿留下一种联系方式，仅用于后续访谈联络，并可修改或清除。

[在线体验](https://air-M1373201.github.io/CELL-01/) · **[打开后台演示](https://air-m1373201.github.io/CELL-01/demo.html)** · [完整交互脚本](docs/interaction-script.md)

当前使用第二版题本，包含六章、**8 道主线大题、11 个作答项**。完成主线后展示科研风格匹配结果，并可将给未来科研伙伴的一封信、后续访谈参与意愿、网站使用体验反馈三项选填内容自行填写或跳过。仓库根目录中的两个 Word 文件保留早期设计，最新题目以第二版脚本和 `src/data/questions.ts` 为准。

## 科研风格结果与匹配机制

结果页仅展示**最终匹配的一位科学家**，不显示其他接近的科学家、匹配百分比或排名。科研风格匹配完全在浏览器本地完成，不调用 AI 模型 API，不发起网络请求，也不含随机因素；同一份作答始终得到同一结果。页面与结果图片均注明：**匹配结果仅为趣味性反馈，不属于科学人格测评。**

结果页包含：

- 科学家肖像（署名与许可可在页面「肖像许可」中查看）与第一行的姓名、较小字号的称号，第二行科研风格标签，以及约百字的具体描述。
- 六维蛛网图：使用用户本次实际作答的归一化得分绘制，保留六个维度名称，不显示具体分数，也不是直接绘制科学家的预设画像。
- 精简后的四节点信任变化轨迹：节点一至三为 Q06 三次信心判断（1–5 级；「信息不足，无法判断」为空心断点），节点四为 Q07 重新签署的授权范围，以单独的琥珀色标记呈现，不按信心刻度绘制。它表示「三次信心判断 + 一次再次授权」，不是四个信心评分点。
- 三项独立选填内容与保存、分享入口。逐题作答回顾已从结果页移除，但后台仍完整保存主线答案、随机呈现顺序、时间与选填记录。

### 六个维度

应用导向、创新探索、实证意识、审慎判断、系统思维、技术开放。

### 计分与匹配规则

权重表和校准常量集中定义在 `src/game/scientistMatch.ts`，维度与科学家画像定义在 `src/data/scientists.ts`。Q01、Q02、Q03-1、Q03-2、Q04、Q05、Q06 三轮、Q07、Q08 的每个实际选项都配置了维度权重；Q02 按各能力分配的点数乘以对应权重；Q09、信件、访谈意愿、联系方式与网站反馈**不计入**匹配。缺失或无法识别的选项按 0 分处理。

1. **原始分**：累加各题所选选项在各维度上的权重。
2. **归一化（蛛网图）**：各维度原始分除以该项最大可能得分（应用导向 18、创新探索 20、实证意识 29、审慎判断 35、系统思维 22、技术开放 29），限制在 0–1，得到用户六维得分。
3. **校准与匹配**：用均匀随机合法作答下各维度的期望均值和标准差对用户得分与科学家画像分别标准化，在六维标准化空间中选择平方欧氏距离最近的画像；距离相同时按画像列表顺序取先者。校准常量为固定值，不随运行变化。

八种结果：

| 科学家 | 称号 | 科研风格标签 |
| --- | --- | --- |
| 袁隆平 | 杂交水稻之父 | 务实的创新实践者 |
| 屠呦呦 | 青蒿素发现者之一 | 执着的实证探索者 |
| 钱学森 | 中国航天事业奠基人之一 | 全局的系统思考者 |
| 吴健雄 | 物理学第一夫人 | 严谨的证据审查者 |
| 爱因斯坦 | 相对论创立者 | 大胆的理论探索者 |
| 居里夫人 | 两届诺贝尔奖得主 | 坚定的未知探索者 |
| 达尔文 | 进化论奠基人之一 | 审慎的规律发现者 |
| 图灵 | 计算机科学之父 | 前瞻的技术创新者 |

`src/test/scientistMatch.test.ts` 校验了六个维度定义、八种结果的名称与描述、八套典型作答分别匹配到对应科学家、蛛网图得分不等于预设画像、缺失/未知选项容错与结果确定性；并使用固定种子的 30,000 份均匀随机合法作答验证八种结果均能触发，每种占比都在 5%–20% 之间。该分布只说明趣味匹配的触发均衡性，不代表真实人群比例。

### 肖像来源与许可

八张肖像均存放在 `public/assets/scientists/` 并由站点本地提供（不做外链热链），页面与结果图片会注明作者、许可与来源，改动仅限裁切、清理背景和缩放。各图片的权利状态与署名如下：

| 本地文件 | 人物 | 作者 / 来源 | 许可 | 原图页面 | 改动 |
| --- | --- | --- | --- | --- | --- |
| `yuan-longping.png` | 袁隆平 | China News Service | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Yuan_Longping_at_news_conference_(cropped).png>) | 裁切并缩放 |
| `tu-youyou.jpg` | 屠呦呦 | Bengt Nyman | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:D810_4987_Tu_Youyou,_medicine_(22945001843)_(cropped).jpg>) | 裁切并缩放 |
| `qian-xuesen.png` | 钱学森 | 未署名（中国科学院大学新闻网） | [公有领域](https://creativecommons.org/publicdomain/mark/1.0/) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:%E6%AD%B8%E5%9C%8B%E5%BE%8C%E7%9A%84%E9%8C%A2%E5%AD%B8%E6%A3%AE.png) | 缩放 |
| `wu-chien-shiung.jpg` | 吴健雄 | Smithsonian Institution | [No known copyright restrictions](https://www.flickr.com/commons/usage/) | [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Chien-shiung_Wu_(1912-1997)_C.jpg>) | 裁切并缩放 |
| `einstein.jpg` | 爱因斯坦 | Orren Jack Turner / Library of Congress | [公有领域](https://creativecommons.org/publicdomain/mark/1.0/) | [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Albert_Einstein_Head_cleaned.jpg>) | 清理并缩放 |
| `curie.jpg` | 居里夫人 | Henri Manuel | [公有领域](https://creativecommons.org/publicdomain/mark/1.0/) | [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Marie_Curie_c._1920s.jpg>) | 缩放 |
| `darwin.jpg` | 达尔文 | Maull & Fox（Henry Maull & John Fox） | [公有领域](https://creativecommons.org/publicdomain/mark/1.0/) | [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Charles_Darwin_seated_crop.jpg>) | 裁切 |
| `turing.jpg` | 图灵 | Elliott & Fry | [公有领域](https://creativecommons.org/publicdomain/mark/1.0/) | [Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Alan_Turing_(1951)_(crop).jpg>) | 裁切 |

CC BY 图片的署名与改动说明随页面及导出的结果图片展示；若再分发或改编，请保留相应署名、许可链接与改动说明。肖像仅用于历史人物风格的趣味匹配展示，不代表其本人或权利方对本项目的认可。

### 三项选填与联系方式

结果页显眼位置纵向排列三个**相互独立**的选填区域，每项各有独立标题、输入与保存状态，数据与主线保存在同一会话中，后台完整保留，但不新增「作答明细」行数；分享摘要和导出的结果图片只包含科研风格结果、研究方向与信任轨迹，**不包含**信件、访谈意愿、联系方式或反馈文字。

1. **给未来科研伙伴的一封信**：最多 500 字，可跳过或更新；同一会话只保留一条。对应 Q09 记录。
2. **后续访谈参与意愿**：愿意 / 暂不确定 / 暂不愿意。只有选择「愿意」且勾选知情同意后，才显示并允许填写联系方式。联系方式只收**一种**渠道（如一种邮箱或一种即时通讯账号，最多 120 字），仅用于 CELL-01 后续简短访谈的邀请与时间协调；不会公开或用于其他用途，可在结果页修改或清除。改选「暂不愿意」或「暂不确定」会一并清除已填写的联系方式。未填写同意勾选、内容为空或超长时不会保存。
3. **网站使用体验反馈**：最多 1000 字，可提交与更新。

请勿在信件、反馈或联系方式栏中填写姓名、学校等个人信息。联系方式随会话记录保存在当前浏览器（若配置了 `VITE_SURVEY_API_URL`，会按既有接口随会话同步到团队配置的调研服务器），研究人员后台、会话 CSV、参与者汇总 CSV 与个人档案 JSON 中可见明文内容。页面与导出未提供端到端加密或匿名化保证；请仅在可信设备上填写，相关导出与备份需妥善保管、不得公开或用于访谈联络之外的用途。共用设备上可在结果页清除联系方式，或由研究人员在备份后清理；「切换参与者」只移除当前访问入口，不会删除已保存数据。

## 调研后台演示

[打开研究工作台](https://air-m1373201.github.io/CELL-01/demo.html) 即可查看 60 天内生成的 2,258 份虚拟会话。无需账号或服务器。所有数据均为合成样本，不能作为调研结论。后台演示不会读取、改写或上传玩家答卷。

- 在「活动管理」中新建文件夹，模拟新增答卷，或将已有答卷移入文件夹。移除文件夹后，答卷保留在「未分类」中。
- 在「数据总览」中选择一个或多个活动和时间范围，打开「答卷管理」逐份复核。分析默认纳入同意参与、已完成且未排除的答卷。待复核答卷在明确排除前仍参与统计。
- 「公众期待」「公众顾虑」「公众信任」按题展示分布。「交叉分析」可对比不同回答群体。「数据导出」可下载当前活动和时间范围内的模拟数据。
- 演示快照以首次打开日期为截止日。改动仅保存在当前浏览器的独立演示空间，禁用本地存储时仅在当前页面有效。可从「系统设置」恢复初始样本。不同设备和浏览器之间不会同步。

开发时访问 `/demo.html`。运行 `npm run build:demo` 可单独生成 `dist/demo.html`，下载或复制这一个文件即可离线打开。完整构建也会生成该文件。

## 快速开始

使用 Node.js 和 npm。GitHub Actions 采用 Node.js 22，本次本地验证使用 Node.js 24.22.3。

- 在线演示（GitHub Pages）：<https://air-M1373201.github.io/CELL-01/>
- 源码仓库：<https://github.com/air-M1373201/CELL-01>

```bash
npm ci               # 按锁文件安装依赖
npm run dev          # 启动开发服务器 → http://localhost:5173
npm run build        # 类型检查 + 生产构建（输出到 dist/）
npm run preview      # 本地预览构建产物 → http://localhost:4173
npm test             # 运行单元测试（Vitest）
npm run typecheck    # 仅做 TypeScript 类型检查
```

首次打开后：点击封面「开启研究」→ 观看启动序列（可跳过）→ 序章对话一次性呈现 → 点击「继续」阅读「连接前说明」（知情同意）→ 点击「同意并建立连接」进入第 1 章（章节过场可点击任意处跳过）。

可选配置：复制 `.env.example` 为 `.env`（或 `.env.local`）后按需修改：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `VITE_SURVEY_API_URL` | 空 | 预留的数据后端地址。留空时全部使用浏览器 LocalStorage。填写后启用「本地优先 + 远端镜像」适配器，详见[后端数据接口](#后端数据接口)。 |
| `VITE_ADMIN_ACCESS_CODE` | `CELL01-ADMIN` | 研究人员管理页的本地演示口令。**仅用于本地演示。** |

修改环境变量后需重新 `npm run build`（或重启 `npm run dev`）生效。

---

## 页面与路由

| 地址 | 使用方式 |
| --- | --- |
| `/#/` | 查看用途与存储说明，开始任务，或在当前标签页继续任务、查看上次结果。 |
| `/#/story` | 阅读对话，在原有实验室场景里选择、签署协议和判断证据。菜单可设置音效、减少动态效果、对话逐段呈现或保存后返回封面。 |
| `/#/archive` | 展示最终科研风格结果（肖像、姓名与称号、风格标签、描述、六维作答蛛网图）、精简的四节点信任变化轨迹、三项选填内容；可保存结果图片、复制或分享摘要、下载个人档案 JSON。 |
| `/#/research-admin` | 筛选题本版本和数据来源，查看统计或只读档案，按当前筛选导出数据。 |

### 线下活动与共用设备

- 默认仅在当前浏览器的 LocalStorage 中保存调研数据。关闭浏览器、换设备或换浏览器不会自动汇总数据。清理站点数据前请先导出备份。
- 续玩和结果入口仅关联本标签页当前任务。请保留标签页。共用设备交给下一位参与者前，在封面点「切换参与者」。这只移除本次访问入口，已收集的数据（含已保存的联系方式）仍可在研究人员页查看。
- 「再体验一次」会创建独立会话，重新征求同意。会话数不能直接当作独立人数。
- 打开研究人员入口后可用「载入演示数据」测试统计和导出。正式分析选择「新版题本」和「仅正式数据」。清除演示数据会跨题本执行，清空全部还包括正式和未完成记录。请先备份，完成后锁定管理页。
- 不在信件、反馈或联系方式中填写姓名、学校等个人信息。分享摘要与结果图片不包含三项选填及联系方式；个人档案 JSON 包含完整会话与全部选填内容，请妥善保存。

## 调研流程

| 大题 | 交互与记录 |
| --- | --- |
| Q01 | 医疗健康、农业与食品、环境保护、基础生命科学四选一。方向影响邀请反馈、观察开场、异常现象、K01 示例及回信，四条路线共用研究预测和验证证据。 |
| Q02 | 为五项能力分配 4 点，可集中或拆分。记录完整分配及全部并列最高项。 |
| Q03 | 理想自主能力与实际操作权限同页独立选择、一次签署，记录为 Q03-1 和 Q03-2。草稿留在本标签页，签署前不保存正式答案。 |
| Q04 | 观察舱不计题数。异常出现后可选一至两项顾虑，暂无特别顾虑与其他项互斥。 |
| Q05 | 首问四选一，确认后锁定。先显示所选回答，再展开其余三条。提交审核后进入验证。 |
| Q06 | 依次在首组验证、预测出错、调整尚未重新验证时，使用同一量表判断未来预测信心。每轮单独保存，第三轮提交后才增加大题进度；三个小问均使用人物头顶气泡、点击推进的对话呈现。 |
| Q07 | 重新授权，沿用 Q03-2 的四档权限，初始无预选，保留两次协议。 |
| Q08 | 从七项保障措施中选两项，无需排序。生成协作档案后会话完成。 |
| 完成页 | 科研风格结果与三项独立选填：信件（Q09，最多 500 字，可跳过或更新，同一会话一条）、后续访谈意愿、网站体验反馈（最多 1000 字）。按问答记录数仍为 8 道大题、11 个作答项。 |

Q02、Q04、Q08 分别在任务创建时随机排列。Q04 的最后一项固定。刷新恢复顺序。Q05 的选项固定，导出的呈现顺序表示报告回答的先后。上述主线题目含义、选项与数据记录机制未因结果页改版而改变。

共 4 张科普卡片，科普箱只展示这 4 张，未解锁的卡片在主线剧情解锁前不开放：K01「虚拟细胞能做什么」在 Q01 选定方向后、进入 Q02 前自动展示，并结合所选方向说明；K02「当 AI 助手遇见虚拟细胞」在 Q03 协作协议签署后、进入观察舱前自动展示，并结合刚签署的协议区分能力与权限；K05「AI 的黑盒」在 Q05 研究报告四项全部展开后出现自主选读入口，不自动弹出，可直接继续提交审核；K07「模型如何从错误中学习」在 Q06-3 调整模型后、进入 Q07 前自动展示。原研究档案卡 R01（及 K03、K04、K06）已移除，报告内不再提供档案卡入口。

## 统计与导出

- 新版为 `schemaVersion: 2`。第一版会话按旧数据单独展示和导出，保留原始标签。旧版进度不续接新版题目。科研风格结果仅对新版已完成任务生成；旧版结果页保持只读原始记录。
- 完成率的分母为已同意会话数。多选题以作答会话数为分母。信心量表为 1 至 5 档，T6「信息不足，无法判断」单列，分数为 null。配对变化仅比较同一会话中两轮均有明确评分的记录。
- 只比较 Q03-2 与 Q07 的实际授权。新版完成会话在结果页按本地六维加权匹配生成科研风格结果（规则见上），原逐题回顾不再显示但数据完整保留。
- 支持作答明细 CSV、会话 CSV、参与者汇总 CSV 和 JSON 备份。汇总表一行对应一份会话。可按 session_id 关联。选择顺序、选项 ID 与显示文字分别保留。
- 访谈联系方式仅在选择「愿意」并勾选知情同意后保存，记录在会话的 `followUp.contact` / `followUp.contactAt` 中：作答明细 CSV 不输出选填内容；会话 CSV 含 `followup_contact`、`followup_contact_at`；参与者汇总 CSV 复用 `followup_contact` 并含 `followup_contact_at`、`interview_contact_at`。个人档案 JSON 含完整会话与全部选填内容，其他导出与分享摘要、结果图片不包含联系方式。CSV 文本会转义公式前缀，导出与备份文件请妥善保管。

## 代码与验证

- `src/data/` 包含题本、剧情节点、方向、科普卡片、细胞器文案，以及科学家维度、画像与肖像署名（`scientists.ts`）。
- `src/game/recordBuilder.ts` 校验作答记录；`src/game/store.ts` 控制流程、分组签署、选填与联系方式的保存/清除；`src/game/scientistMatch.ts` 实现本地六维加权计分与匹配；`src/game/resultGenerator.ts` 生成精简的科研风格结果数据与分享摘要；`src/services/archiveImage.ts` 在本地 Canvas 绘制结果图片。
- `src/components/interactions/` 包含决策面板；`src/pages/` 包含封面、剧情、科研风格结果与研究人员页面。
- `src/services/` 包含本地持久化、可选 HTTP 镜像、统计、CSV/JSON 导出与带标记演示数据。
- 运行 `npm test` 和 `npm run build` 后再部署；构建会先执行 TypeScript 检查。使用 `npm run preview` 在宽屏与窄屏验证。单元测试覆盖 `scientistMatch`、`archiveProfile`、`store`、`exportCsv` 等；结果页的随机顺序、刷新恢复与只读边界由既有测试一并校验。

## 后端数据接口

The static build uses local storage unless `VITE_SURVEY_API_URL` is configured. No server is bundled. Configured HTTP mirroring runs after local writes for consented or demo sessions only. Failed or interrupted requests can be retried with the same IDs. Admin reads merge local and remote records by ID and timestamp. A partial read is indicated in the dashboard or export notice.

访谈联系方式不新增接口，而是随 `GameSession` 的 `followUp` 字段一起通过 `POST /sessions` 保存或更新（设置远端镜像时同样仅针对已同意会话）。清除联系方式也会触发该会话的本地保存与镜像。服务端不应在日志中额外记录联系方式，并需自行实现访问控制与数据保管；当前前端与演示口令不构成服务端安全措施。

| Method | Path | Contract |
| --- | --- | --- |
| POST | `/sessions` | Upsert a GameSession by id, return 2xx. |
| POST | `/responses` | Upsert by sessionId + questionId, return 2xx. |
| GET | `/sessions` | Return JSON `{"sessions": [...]}`. |
| GET | `/responses` | Return JSON `{"responses": [...]}`. |
| DELETE | `/admin/sessions` | Clear sessions and responses. |
| DELETE | `/admin/sessions?demo=1` | Clear only demo records. |

本机演示口令随前端发布，仅用于减少误操作。正式集中收集前，需要服务端登录、授权、内容校验和数据保留策略。不要在 Vite 变量里配置私密凭据。

## 发布

GitHub Actions runs `npm ci`, tests and build on pushes to `main`. The Pages workflow publishes `dist/` using a relative base and hash routes. See [deployment workflow](.github/workflows/deploy.yml).
