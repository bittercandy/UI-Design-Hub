# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 二十一批 112 任务（TASK-001..TASK-135）` **全部 VERIFIED**（**20 套正式预设 + 20/20 审美契约全链路打通**、**十二大跨框架交互原语游乐场大圆满**、**Section Composer 1440/768/390 视口与 URL 分享**、**Showroom `TasteContractPanel` 审美契约面板**、**CLI & 浏览器导出器双向注入审美契约（252 项满选仍 ≤250 行且逐字节一致）**、**MCP Server v2.2（8 工具 / 6 资源）**、**`hub.mjs doctor` 6/6 PASS**、**252 项已上架**、全仓 **3,794/3,794 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · 线上发版验收与业务仓审美闭环实战校准`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1/P2（`TASK-015..023`）+ M3+ & P2+ 第 1–20 批（`TASK-024..131`，252 款已上架 + 审美契约真源与 MCP v2.2）
  - Batch 20（`TASK-132..135`，0 冲突）：`primitives-playground.html` 12/12 大圆满（`command-palette`）；`SectionComposerView` 1440/768/390 视口切换与 URL 分享；`TasteContractPanel` 挂载至 `TokenInspectorModal`；`hub.mjs export` + `showroom` 浏览器导出器双向注入预设审美契约与 4 行定调
- **下一阶段主线**：人工 `git push` 触发 Cloudflare Pages 生产发版验收（`ui.zzxgrid.com` 与 `/r/*.json` 275 个静态端点）；通过 `agent-dev-kit/scripts/sync_project.sh` 将新版审美规则同步至业务仓库并做一次真实页面实战校准。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`，宿主机 `/usr/local/bin/node` v24.24.0）、Cloudflare Pages（`npm run build:pages` → `showroom/dist` 含 `dist/r/*.json`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **3,794/3,794 PASS**）：
  - 全库 6 项生态体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 6/6，252 registry items，12 module pairs，MCP 8 tools / 6 resources，taste 20/20）+ `npm test`（955/955 PASS）
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 2,839/2,839 PASS，68 files）
  - 构建、Registry 与防漂移：`npm --prefix showroom run build`（0 warnings，750ms）+ `node scripts/hub.mjs registry --out showroom/dist/r --json`（275 files）+ `node scripts/verify-invariants.mjs --files <a,b>`（0 errors）
  - 本地 CLI 生态：`hub.mjs tokens` / `hub.mjs registry` / `hub.mjs mcp` / `hub.mjs doctor`
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、每批热门动效 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`；macOS Codex 沙盒严禁调用本机 Chrome/Playwright。

## 3. 已踩过的坑与注意事项
- `showroom/vite.config.ts` 已拆分 `kit-wave2..8` 与 `components-catalog`，保持所有 chunk < 450 kB（0 构建告警）。
- 修改 `templates/DESIGN.md.tmpl` 时须同步更新 `scripts/hub.mjs` 与 `showroom/src/lib/exporters.ts` 保持 CLI/浏览器导出字节一致。

## 4. 额度策略记录
- **2026-12-27**：连续二十一批 **112 个并行任务（`TASK-024..135`）** 全部 0 冲突收官，全仓测试达 **3,794/3,794**。
