# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 九批 47 任务（TASK-001..TASK-070）` **全部 VERIFIED**（**20 套正式预设**、**7 个跨框架原语**、28 项已上架 + **32 项 Wave 2 组件/区块已就绪待原子接线**、全仓 **1,660/1,660 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · Batch 10 组件库 28→60 原子上架 & Wave 3 扩编`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2（`TASK-018..023`，28 项）+ M3+ 第 1–8 批（`TASK-024..064`，20 预设 + 7 原语 + `hub.mjs doctor`）
  - Batch 9（`TASK-065..070`，三 Agent 6 路 0 冲突，+11,231 行）：4 套独立 Wave 2 组件/区块包（+8 经典基础、+8 经典数据、+8 热门动效/AI、+8 高频页面区块，共 **+32 款**）、Antigravity 零依赖 32 项视觉审查台 `design/p2-wave2-components-review.html`（4,206 行）与七大原语交互实验室 `design/primitives-playground.html`（新增 `tooltip`）
- **下一阶段主线（Batch 10）**：1 项原子接线任务将 Wave 2 全部 32 款正式并入 `registry/components-registry.json` 与 `components-kit/index.ts`（Showroom 实装 **28 → 60 款**），其余并行位可同步开启 **Wave 3** 扩编，继续扩充经典与当下热门款式。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **1,660/1,660 PASS**）：
  - 全库体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 4/4）+ `npm test`（464/464 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 1,196/1,196 PASS，39 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（493ms）+ `node scripts/verify-invariants.mjs --target . --files <files>`（0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、单页 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- 组件大扩编两步法验证有效：Wave 2 全部 32 款先在 4 个独立目录并行交付（0 冲突），Batch 10 用单任务原子接入 `registry/components-registry.json` 与 `components-kit/index.ts`。

## 4. 额度策略记录
- **2026-12-26**：Codex + Claude Code + Antigravity 连续九批 **47 个并行任务（`TASK-024..070`）** 全部 0 冲突收官，测试突破 **1,660/1,660**；Antigravity 每批稳定承接 2 项高强度重活。
