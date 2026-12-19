# RFC-TASTE-FINAL：Agent 自主前端审美闭环最终仲裁方案

> **仲裁日期**：2026-12-19  
> **输入提案**：`PROPOSAL_GEMINI_TASTE_UPGRADE.md`（猫猫 Gemini）× `PROPOSAL_CODEX_TASTE_UPGRADE.md`（Codex）  
> **基线依据**：`SUMMARY_AGENT_FRONTEND_TASTE_2026.md`、`UI-Design-Hub`（`a16e8f1`）、`agent-dev-kit`（`c0763a1`）  
> **最高原则**：**零前端门槛给用户**（不教术语、默认推荐版）+ **防臃肿铁律**（两仓 `AGENTS.md` 零改动、0 新增状态机、0 常驻 MCP、先用 2 页试点证真再扩建）。

---

## 一、双方案核心差异仲裁（取双方最强处）

| 争论点 | 猫猫 Gemini 原案 | Codex 工程案 | 最终仲裁结论 |
| :--- | :--- | :--- | :--- |
| **P0 范围是否动 Token 与 `finish_batch.py`** | P0 同步加 Motion Token + 4 个 Recipe + 改门禁 | P0 **不动 Token、不动 `finish_batch.py`、两仓 `AGENTS.md` 字节不变**，先靠 2 页闭环验证 | **采纳 Codex**：P0 极简收口，先验证“不靠人教 CSS，Agent 自己看图改一轮能不能真变灵动”，有收益再进 P1/P2。 |
| **用途标签命名** | `Surface Mode` | 指出 `dims.surface` 已被材质（`flat/glass/brutal`）占用，改为页面用途 `intent: ops \| editor \| showcase` | **采纳 Codex**：统一使用 `intent`（`ops / editor / showcase`），避免与四维 Token 的 `surface` 冲突。 |
| **静态门禁与原语白名单** | 将 `components/craft/` 加入放行目录 | 严禁靠排除目录或自动写 `approved` 绕过 I1–I8/V01–V06；原语必须放在可扫描目录并用带锁夹具验证 | **采纳 Codex**：底线永不松动；P0 先补 Hub `tests/signature-lock.test.mjs` 堵住无锁漏检。 |
| **跨栈原语形态（P1）** | React `components/craft/` | 兼顾 Vue / Vanilla TS / Tauri / React，用“作用域 CSS + 可选零依赖 DOM `attach(el, opts)`”，首批只提 2 个 | **采纳 Codex**：跨栈通用；P1 仅提“按压反馈”与“选中项切换”2 个刚需原语。 |
| **非前端用户大白话反馈 + 动效天花板观测** | 内置大白话反馈翻译表；关注展示页动效曲线天花板 | 大白话映射分散在正文；动效 Token 延至 P2 | **融合双方**：大白话 5 行翻译表直接并入 P0 按需说明 `ui-taste.md`（零成本）；动效 Token 保留在 P2，但在 P0 试点复盘中显式记录“现有 `90/120/180ms + ease-out` 是否卡住展示页灵动感”。 |
| **首轮 2 页试点标的选择** | 1 后台页 + `CRE-10`/`DATA-11` | **`GOV-01`（公文审批大厅，`ops`）+ `CRE-09`（黑客松报名页，`showcase`）**，已有完整交互与固定数据 | **采纳 Codex**：`GOV-01` + `CRE-09` 对比极强（克制效率 vs 冲击展示）且不需造新业务数据。 |

---

## 二、P0 执行清单（当前唯一批准启动的阶段）

**核心假设**：只给 Agent 一句业务目标，它能否自主定主角、由宿主离线采证、经干净上下文盲审并最多集中精修 1 轮，最终产出让你一眼觉得“更灵动/更好用”且零功能退步的页面？

### 交付物 1：按需视觉品味指南（`agent-dev-kit`）
- **文件**：`skills/pm-dispatch/references/ui-taste.md`（仅在前端新页/改版/试点时按需读取；**两仓 `AGENTS.md` 字节不变**）。
- **核心内容（控制在 1 页内）**：
  1. **三档用途决策表**：`ops`（保密度、稳列宽、先凸显急事、禁全表入场动画）/ `editor`（画布为主、工具按需、保焦点选区）/ `showcase`（先定唯一记忆点、首屏可内部比 2 个构图只实现胜者）。
  2. **自主选预设规则**：读 `presets/*.preset.json` 的 `scenes / keywords / memoryPoint` + 术语 `avoid`，先排否决项再选 1 套，有锁则沿用。
  3. **极简视觉契约写法**：复用现有 `【视觉契约】`，只加一句“主角 + 退让对象”（例：`ops · GOV-01 · 先突出临期公文与批复路径，导航统计退后`）。
  4. **非前端用户大白话翻译表**：
     - “太挤了” → 去重复说明/合并非独立容器，保首屏可见行数
     - “像模板” → 改主次面积与阅读顺序，保留色板
     - “生硬” → 查按压即时反馈、中途反向残留与焦点回归
     - “太花了” → 收缩高权重区域，仅留 1 个主角

### 交付物 2：宿主离线采证脚本（`UI-Design-Hub`）
- **文件**：`scripts/capture-ui.mjs` + `tests/capture-ui.test.mjs` + `tests/fixtures/taste/pilot.json`。
- **关键工程边界**：
  - **零端口离线装载**：用宿主已装 Playwright 的 `browserContext.route` 拦截虚拟同源 `https://hub.invalid/`，内存返回 `showroom/dist` 静态文件，关闭 SW 与外网请求（同时兼容 `review.html` 的 `window.review` 契约与 `signatureFrame=1` 纯画布 iframe）。
  - **沙盒隔离兼容**：Codex / DeepSeek 绝不启端口或浏览器；采证只在宿主机执行，输出 `evidence.json` + PNG（默认不入 `Changed Files`，放任务临时目录）。
  - **静动分离**：静态截图用 `animations: 'disabled'`；动态与手感测试另起原速上下文，在可逆动作 30%/70% 处反向触发，并单独验证 `reducedMotion: 'reduce'`。
  - **成本预算**：单轮双页 24 图（1440×900 & 390×844 × 浅深 × 默认/异常/长文）目标热启动 ≤ 45 秒；首次仅传桌面/窄屏核心图给盲审端，降低 token 消耗。

### 交付物 3：带锁静态漏检回归测试（`UI-Design-Hub`）
- **文件**：`tests/signature-lock.test.mjs`
- **作用**：在隔离临时目录循环导出 15 预设 × 浅/深（30 组）五件套，验证样板源码 `errors === 0` 且 `uncovered === 0`、目标文件确实被扫描，彻底堵住 Hub 根目录无锁时的静态漏检。

### 交付物 4：双页自主闭环试点（`GOV-01` + `CRE-09`）
- **流程**（严格寄生现有工作流，无新状态机）：
  1. 保留现有样板为 **R0**，宿主跑 `capture-ui.mjs` 留证。
  2. 写者仅凭一句大白话业务目标改造至 **R1**，宿主同参数采证。
  3. **独立干净上下文盲审**：匿名看 R0 vs R1（不给版本名与设计理由），先复述“第一眼看见什么、下一步点哪里”，给出**最多 3 条可定位修改**；写者集中修一次后同参数复测，**交换顺序盲比两次**：
     - 两次均胜出且功能/硬门禁全绿 → 保留新稿；
     - 打平、反转或退步 → 自动回退最佳合格版（视觉偏好绝不触发正式 FAIL，不许开第 3 轮）。
  4. **两页验收硬指标**：
     - `GOV-01`（`ops`）：临期公文最先被看见；键盘 Tab/Enter 可打开详情；倒计时刷新行位移 ≤ 1px；390 窄屏无整页横滚；默认可见待批行数不低于 R0。
     - `CRE-09`（`showcase`）：匿名首屏能复述“48 小时黑客松”与报名入口；票档快速 A→B→A 切换无叠影错乱；锚点直达报名表；`reduced-motion` 下立即可用。
  5. **收官记录**：除两页对比图外，一并记录耗时、token 增量，以及**“现有动效 Token（90/120/180ms + ease-out）是否成为 `CRE-09` 灵动感瓶颈”**。

---

## 三、P0 → P1 → P2 推进门槛（不达标即停，绝不过度建设）

| 阶段 | 启动条件 | 交付内容 |
| :--- | :--- | :--- |
| **P0（立即启动）** | 你确认本 RFC | 上述 4 项最小交付 + 2 页实测对照报告 |
| **P1（条件启动）** | P0 至少 1 页稳定胜出、另 1 页不退步、且你盲选认可更灵动 + 耗时达标 | 1. 采证可选接入 `finish_batch.py`（`--dry-run` 不启浏览器，无配置 0 开销）；<br>2. 修补 `VISUAL_LOCK_CANDIDATES` 锁名不对称与 `recipe` 星标校验；<br>3. 提取 2 个跨框架（Vue/Vanilla/Tauri/React）无依赖原语：按压反馈 + 选中项切换。 |
| **P2（按需触发）** | 2 个以上真实业务项目遇到相同动效/风格缺口（或 P0 实测确认动效 Token 确实是瓶颈） | 扩展 DTCG Motion Token（exit/spring/reveal）、沉淀项目级 `exemplars` 胜例；不提前建常驻 MCP 服务。 |
