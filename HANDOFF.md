# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2 - 热门与经典组件/区块选品库（Components & Blocks Registry）`
- **建议对话标题**：`UI-Design-Hub · P2 组件与区块选品库规划与首轮派单`
- **已完成基线**：`main @ d0b2a04`（上线域名 `ui.zzxgrid.com`）
  - M0–M3 + 左栏常驻 Master-Detail 工作台（15 预设专属页 + 100 质感术语展厅，`TASK-001..014` VERIFIED）
  - P0 自主审美闭环试点（`TASK-015..016` VERIFIED：`capture-ui.mjs` + 30 组带锁测试 + `GOV-01`/`CRE-09` R1 胜出）
  - P1 跨框架交互原语（`TASK-017` VERIFIED：`primitives/craft/{press,active-switch}` + 4 路径锁名 + `W-SHOWPIECE`）
- **下一批次目标**：`TASK-018`（组件/区块注册表契约 + `hub.mjs` CLI 导出）与 `TASK-019`（P2 Showroom 视觉预览门禁 `review.html`），详见 `docs/P2_COMPONENTS_PLAN.md`。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**：
  - 根仓逻辑与带锁回归：`npm test`（基线 103/103 PASS）
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（基线 298/298 PASS）
  - 视觉防漂移校验：`node scripts/verify-invariants.mjs --target . --files <file1,file2>`
- **目录与分工红线**：
  - 所有组件与区块必须 **100% 使用语义 Token**（零硬编码裸色、`prefers-reduced-motion` 完整降级、单页 Showpiece `★` ≤ 2）。
  - 并行 Worktree 统一使用 `scripts/wt.sh new <TASK-ID>`，分支固定为 `wt/<TASK-ID>`；严禁 `git push`。

## 3. 已踩过的坑与临时豁免
- Showroom 新增入口/改版须走 Preview-First 门禁（先出 `review.html` 经人类确认后再动 `showroom/src/` 业务代码）。
- Codex 沙箱禁止 `git commit` 与绑定真实 TCP 端口；完成后状态置 `READY_TO_COMMIT`，由宿主机 `scripts/finish_batch.py` 统一验证入库。

## 4. 当前额度策略
- **记录时间**：`2026-12-26`
- **默认策略**：未声明当日水位时按黄灯巡航（主力档位见根目录 `MODEL_MATRIX.md` v2.1：Codex `GPT-6.3 Astra @ Medium/High`、Claude `Opus 5.6 / Sonnet 5.6 @ Medium/High`、Antigravity `Direct: Carbon/Neon @ Medium/High`）。
