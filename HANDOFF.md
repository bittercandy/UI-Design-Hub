# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 十六批 88 任务（TASK-001..TASK-111）` **全部 VERIFIED**（**20 套正式预设**、**9 个跨框架原语**、**零依赖本地 Design System MCP Server**、**220 项已上架** + **Wave 8 全部 32 项 & 视觉审查台就绪**、全仓 **3,279/3,279 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · Batch 17 Wave 8 原子上架（220→252）与区块拼装台 / 原语拓展`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1/P2（`TASK-015..023`）+ M3+ & P2+ 第 1–15 批（`TASK-024..105`，188 款已实装上架）
  - Batch 16（`TASK-106..111`，Claude 3 路 + Codex 3 路 0 冲突，+7,351/-35 行）：Wave 7 原子上架（**188 → 220 款**，`kit-wave7` 424.06 kB + `components-catalog` 独立分包 / 0 告警）；补齐 Wave 8 经典两包（`wave8-classic-forms` +8、`wave8-classic-data` +8，凑齐 Wave 8 32 款）与 2,446 行零依赖视觉审查台（`design/p2-wave8-components-review.html`）；落地零依赖本地 **Design System MCP Server**（`scripts/mcp-server.mjs` + `hub.mjs mcp`，5 工具 + 3 资源）；新增第 9 跨框架原语 `primitives/craft/combobox.{mjs,css}`
- **下一阶段主线（Batch 17）**：Wave 8 原子上架（**220 → 252 款** + `kit-wave8` 分包）、升级 `design/primitives-playground.html` 接入第 9 原语 `combobox`，并推进 Showroom 区块拼装工作台（Section Composer）、shadcn Registry 静态端点 `r/<id>.json`、第 10 原语（`dialog-sheet` / `sortable-list`）或 2026 现代原生 CSS 实验室。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`，宿主机 `/usr/local/bin/node` v24.24.0）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **3,279/3,279 PASS**）：
  - 全库体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 4/4，220 registry items，9 primitive pairs）+ `npm test`（670/670 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 2,609/2,609 PASS，64 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（743ms，0 warnings）+ `node scripts/verify-invariants.mjs --files <files>`（0 errors）
  - 本地 MCP Server：`node scripts/hub.mjs mcp`（支持 Claude Code / Codex / Cursor stdio JSON-RPC 2.0 接入）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、每批热门动效 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`；macOS Codex 沙盒严禁调用本机 Chrome/Playwright。

## 3. 已踩过的坑与注意事项
- `showroom/vite.config.ts` 已同时拆分 `kit-wave2..7` 与 `components-catalog`，保持所有 chunk < 450 kB（0 构建告警）。

## 4. 额度策略记录
- **2026-12-27**：连续十六批 **88 个并行任务（`TASK-024..111`）** 全部 0 冲突收官，全仓测试突破 **3,279/3,279**。
