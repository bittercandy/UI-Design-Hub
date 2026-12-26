# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2 + M3+ 七批 35 任务（TASK-001..TASK-058）` **全部 VERIFIED**（18 套正式预设 + `EDU-19`/`MED-20` 审查页与预演签名页全齐，6 个跨框架原语，全仓 **1,243/1,243 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · M3+ 18→20 预设原子转正与六原语终审`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2 组件/区块选品库（`TASK-018..023`，28 项）+ M3+ 第 1–6 批（`TASK-024..052`，含 15→18 预设转正、全仓存量 M2 invariants 清零 0/0、`EDU-19`/`MED-20` 候选、`CraftLab` 工作台、`token-audit-studio.html`、`TokenInspectorModal`）
  - M3+ 第 7 批（`TASK-053..058`，三 Agent 6 路 0 冲突）：`EDU-19` / `MED-20` 预演签名页（`staged/`）+ Preview-First 视觉审查工作室 `design/m3-batch2-review.html`、第 6 原语 `toast-queue`、`primitives-playground.html` 升级五大原语实验室、`Compare.tsx` 按 4D 距离快选与 Markdown 报告导出
- **下一阶段主线**：审阅 `design/m3-batch2-review.html` 通过后，执行 **18 → 20 预设原子转正**（`EDU-19`/`MED-20` 入库 `presets/` 与 `signatures/` + 刷新 `token-audit-studio.html` 20 套快照），并将第 6 原语 `toast-queue` 接入 `primitives-playground.html`。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **1,243/1,243 PASS**）：
  - 根仓逻辑、原语、防漂移、预设与审计：`npm test`（373/373 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 870/870 PASS，33 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（505ms）+ `node scripts/verify-invariants.mjs --target . --files <files>`（0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、单页 Showpiece `★` ≤ 2）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- `staged-shop18.test.ts` 已收窄为逐文件校验 `staged/SHOP-18.tsx` 不存在；18→20 转正时须同步刷新 `design/token-audit-studio.html` 的 `#audit-snapshot`。

## 4. 额度策略记录
- **2026-12-26**：Codex + Claude Code + Antigravity 连续七批 35 个并行任务（`TASK-024..058`）全部 0 冲突收官；Antigravity 连续三批双高强度任务一次全绿。
