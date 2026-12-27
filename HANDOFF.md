# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 十七批 94 任务（TASK-001..TASK-117）` **全部 VERIFIED**（**20 套正式预设**、**10 个跨框架原语**、**零依赖本地 MCP Server**、**shadcn Registry v2 构建器**、**2026 现代原生 CSS 实验室**、**Section Composer 引擎与 64 区块审查台**、**252 项已上架**、全仓 **3,388/3,388 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · Batch 18 Section Composer 正式接入 Showroom 与十大原语 / Registry 上线`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1/P2（`TASK-015..023`）+ M3+ & P2+ 第 1–16 批（`TASK-024..111`，220 款已上架）
  - Batch 17（`TASK-112..117`，Claude 3 路 + Codex 3 路 0 冲突，+7,775/-50 行）：Wave 8 原子上架（**220 → 252 款**，`kit-wave8` 424.35 kB / 0 告警）；`primitives-playground.html` 升级至九大原语（`combobox`）；新增 shadcn Registry v2 构建器（`scripts/build-shadcn-registry.mjs`）；新增 2026 现代原生 CSS 实验室（`design/modern-css-2026-lab.html`）；新增第 10 跨框架原语 `primitives/craft/sortable-list.{mjs,css}`；落地 Section Composer 引擎（`showroom/src/lib/composer.ts`）与 64 区块 Preview-First 审查台（`design/section-composer-review.html`）
- **下一阶段主线（Batch 18）**：将 Section Composer 正式接入 Showroom 主工作台与导出抽屉、升级 `primitives-playground.html` 接入第 10 原语 `sortable-list`、将 `build-shadcn-registry.mjs` 接入 `hub.mjs registry` 与 `build:pages` 生产构建输出 `r/*.json`，并可并行拓展第 11 原语 `dialog-sheet` 或升级 MCP Server 工具集。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`，宿主机 `/usr/local/bin/node` v24.24.0）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **3,388/3,388 PASS**）：
  - 全库体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 4/4，252 registry items，10 module pairs）+ `npm test`（740/740 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 2,648/2,648 PASS，65 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（750ms，0 warnings）+ `node scripts/verify-invariants.mjs --files <files>`（0 errors）
  - 本地工具链：`node scripts/hub.mjs mcp`（MCP Server）+ `node scripts/build-shadcn-registry.mjs`（shadcn Registry v2）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、每批热门动效 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`；macOS Codex 沙盒严禁调用本机 Chrome/Playwright。

## 3. 已踩过的坑与注意事项
- `showroom/vite.config.ts` 已拆分 `kit-wave2..8` 与 `components-catalog`，保持所有 chunk < 450 kB（0 构建告警）。
- 并行批次中若有上架任务扩充 `registry/components-registry.json` 区块数，合入后需同步 `section-composer-review.html` 内的 `<template data-block="...">` 列表。

## 4. 额度策略记录
- **2026-12-27**：连续十七批 **94 个并行任务（`TASK-024..117`）** 全部 0 冲突收官，全仓测试突破 **3,388/3,388**。
