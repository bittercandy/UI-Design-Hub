# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 十四批 76 任务（TASK-001..TASK-099）` **全部 VERIFIED**（**20 套正式预设**、**8 个跨框架原语**、**156 项已上架** + **Wave 6 全部 32 项 & 视觉审查台就绪** + **Wave 7 首批 24 项就绪**、全仓 **2,862/2,862 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · Batch 15 Wave 6 原子上架（156→188）与 Wave 7 补齐`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1/P2（`TASK-015..023`）+ M3+ & P2+ 第 1–13 批（`TASK-024..093`，156 款已实装上架）
  - Batch 14（`TASK-094..099`，Codex 3 路 + Claude 3 路 0 冲突，+10,506 行）：补齐 Wave 6 尾包（`wave6-classic-data` +8，凑齐 Wave 6 32 款）与 2,320 行零依赖视觉审查台（`design/p2-wave6-components-review.html`，16/16 PASS）；完成 Wave 7 首批 3 包（`wave7-popular` +8、`wave7-blocks` +8、`wave7-classic-ui` +8，共 **+24 款**）；新增第 8 个跨框架原语 `primitives/craft/popover.{mjs,css}`
- **下一阶段主线（Batch 15）**：Wave 6 原子上架（**156 → 188 款** + `kit-wave6` 分包）、补齐 Wave 7 尾包（+8 经典数据/表格）+ Wave 7 32 项视觉审查台、升级 `design/primitives-playground.html` 接入第 8 原语 `popover`，并启动 Wave 8 首批组件包。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **2,862/2,862 PASS**）：
  - 全库体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 4/4，156 registry items，8 primitive pairs）+ `npm test`（556/556 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 2,306/2,306 PASS，59 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（632ms，0 warnings）+ `node scripts/verify-invariants.mjs --files <files>`（0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、每批热门动效 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`；macOS Codex 沙盒严禁调用本机 Chrome/Playwright。

## 3. 已踩过的坑与注意事项
- `showroom/vite.config.ts` 已落地 `kit-wave2..5` 分包（0 告警）；Batch 15 上架 Wave 6 时同步登记 `kit-wave6` 即可保持构建零告警。

## 4. 额度策略记录
- **2026-12-27**：连续十四批 **76 个并行任务（`TASK-024..099`）** 全部 0 冲突收官，测试突破 **2,862/2,862**。
