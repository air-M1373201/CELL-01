# CELL-01：你的第一位 AI 科研伙伴

面向初高中学生的 iGEM 互动调研。探索员与 CELL-01 一起追踪细胞恢复时出现的意外信号，经历一次预测得到支持、出现例外、模型调整的过程。全部情节、数据和调整均为虚构模拟。参与自愿，不收集真实姓名、学校及联系方式。

[在线体验](https://air-M1373201.github.io/CELL-01/) · **[打开后台演示](https://air-m1373201.github.io/CELL-01/demo.html)** · [完整交互脚本](docs/interaction-script.md)

当前使用第二版题本，包含六章、**8 道主线大题、11 个作答项**。完成主线后可以选择写信、表达访谈意愿、提交网站体验反馈。仓库根目录中的两个 Word 文件保留早期设计，最新题目以第二版脚本和 `src/data/questions.ts` 为准。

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

首次打开后：点击封面「开启科研任务」→ 观看启动序列（可跳过）→ 序章对话一次性呈现 → 点击「继续」阅读「连接前说明」（知情同意）→ 点击「同意并建立连接」进入第 1 章（章节过场可点击任意处跳过）。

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
| `/#/` | 查看用途与存储说明，开始任务，或在当前标签页继续任务、查看档案。 |
| `/#/story` | 阅读对话，在原有实验室场景里选择、签署协议和判断证据。菜单可设置音效、减少动态效果、对话逐段呈现或保存后返回封面。 |
| `/#/archive` | 对照两份协议和三轮信心判断。可保存档案图片、复制或分享摘要、下载个人 JSON。 |
| `/#/research-admin` | 筛选题本版本和数据来源，查看统计或只读档案，按当前筛选导出数据。 |

### 线下活动与共用设备

- 默认仅在当前浏览器的 LocalStorage 中保存调研数据。关闭浏览器、换设备或换浏览器不会自动汇总数据。清理站点数据前请先导出备份。
- 续玩和档案入口仅关联本标签页当前任务。请保留标签页。共用设备交给下一位参与者前，在封面点「切换参与者」。这只移除本次访问入口，已收集的数据仍可在研究人员页查看。
- 「再体验一次」会创建独立会话，重新征求同意。会话数不能直接当作独立人数。
- 打开研究人员入口后可用「载入演示数据」测试统计和导出。正式分析选择「新版题本」和「仅正式数据」。清除演示数据会跨题本执行，清空全部还包括正式和未完成记录。请先备份，完成后锁定管理页。
- 不在留言和反馈中填写个人信息。分享摘要、图片默认排除信件、访谈意愿和网站反馈。个人 JSON 包含本人选填内容，需妥善保存。

## 调研流程

| 大题 | 交互与记录 |
| --- | --- |
| Q01 | 医疗健康、农业与食品、环境保护、基础生命科学四选一。方向影响邀请反馈、观察开场、异常现象、K01 示例及回信，四条路线共用研究预测和验证证据。 |
| Q02 | 为五项能力分配 4 点，可集中或拆分。记录完整分配及全部并列最高项。 |
| Q03 | 理想自主能力与实际操作权限同页独立选择、一次签署，记录为 Q03-1 和 Q03-2。草稿留在本标签页，签署前不保存正式答案。 |
| Q04 | 观察舱不计题数。异常出现后可选一至两项顾虑，暂无特别顾虑与其他项互斥。 |
| Q05 | 首问四选一，确认后锁定。先显示所选回答，再展开其余三条。提交审核后进入验证。 |
| Q06 | 依次在首组验证、预测出错、调整尚未重新验证时，使用同一量表判断未来预测信心。每轮单独保存，第三轮提交后才增加大题进度。 |
| Q07 | 重新授权，沿用 Q03-2 的四档权限，初始无预选，保留两次协议。 |
| Q08 | 从七项保障措施中选两项，无需排序。生成协作档案后会话完成。 |
| Q09 | 档案页选填留言，可跳过或更新，最多 500 字。同一会话重写同一条记录。访谈和网站反馈独立保存。 |

Q02、Q04、Q08 分别在任务创建时随机排列。Q04 的最后一项固定。刷新恢复顺序。Q05 的选项固定，导出的呈现顺序表示报告回答的先后。

科普箱按需打开。K04 初始可读，选择方向后解锁 K01，签署后解锁 K02，报告展开后解锁 K03、K05、R01，完成 Q08 后解锁 K06、K07。研究档案 R01 保留初步预测时的内容。

## 统计与导出

- 新版为 `schemaVersion: 2`。第一版会话按旧数据单独展示和导出，保留原始标签。旧版进度不续接新版题目。
- 完成率的分母为已同意会话数。多选题以作答会话数为分母。信心量表为 1 至 5 档，T6「信息不足，无法判断」单列，分数为 null。配对变化仅比较同一会话中两轮均有明确评分的记录。
- 只比较 Q03-2 与 Q07 的实际授权。档案回放原始选择，新题本暂未设定趣味分类权重。
- 支持作答明细 CSV、会话 CSV、参与者汇总 CSV 和 JSON 备份。汇总表一行对应一份会话。可按 session_id 关联。选择顺序、选项 ID 与显示文字分别保留。

## 代码与验证

- `src/data/` contains the question catalog, story nodes, directions, optional science cards and organelle copy.
- `src/game/recordBuilder.ts` validates responses. `src/game/store.ts` controls progression and grouped signing. `src/game/resultGenerator.ts` projects a completed session into an archive.
- `src/components/interactions/` contains the decision panels. `src/pages/` contains the cover, story, archive and research views.
- `src/services/` contains local persistence, optional HTTP mirroring, statistics, exports and marked demo data.
- Run `npm test` and `npm run build` before deployment. The build runs TypeScript checking before Vite. Use `npm run preview` to verify the result on wide and narrow screens. Check refresh during Q03, after Q05 and at the second confidence round.

## 后端数据接口

The static build uses local storage unless `VITE_SURVEY_API_URL` is configured. No server is bundled. Configured HTTP mirroring runs after local writes for consented or demo sessions only. Failed or interrupted requests can be retried with the same IDs. Admin reads merge local and remote records by ID and timestamp. A partial read is indicated in the dashboard or export notice.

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
