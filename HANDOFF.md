# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 十八批 100 任务（TASK-001..TASK-123）` **全部 VERIFIED**（**20 套正式预设**、**11 个跨框架原语**、**十大原语实验室**、**Section Composer 主应用工作台**、**MCP Server v2（7 工具 / 4 资源）**、**shadcn Registry v2 产线（275 文件）**、**Token 跨生态导出引擎**、**252 项已上架**、全仓 **3,561/3,561 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · Batch 19 跨生态 Token 接入导出抽屉、十一大原语实验室与第 12 原语`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1/P2（`TASK-015..023`）+ M3+ & P2+ 第 1–17 批（`TASK-024..117`，252 款已上架）
  - Batch 18（`TASK-118..123`，Claude 3 路 + Codex 3 路 0 冲突，+4,252/-69 行）：Section Composer 正式接入 Showroom（`?view=composer`，左栏入口 + 64 区块拼装 + 导出联动）；`primitives-playground.html` 升级至十大原语（`sortable-list`）；shadcn Registry v2 接入 `hub.mjs registry` 与 `build:pages`（自动产出 275 静态 JSON 至 `showroom/dist/r/`）；新增第 11 跨框架原语 `primitives/craft/dialog-sheet.{mjs,css}`；MCP Server 升至 v2（新增 `compose_page`、`get_shadcn_item` 与 `hub://composer/templates`）；新增跨生态 Token 导出引擎 `scripts/export-tokens-formats.mjs`（Style Dictionary / Figma Variables / Tailwind v4 `@theme` / SCSS）
- **下一阶段主线（Batch 19）**：将四大跨生态 Token 格式接入 `hub.mjs tokens` 与 Showroom `ExportDrawer`、升级 `primitives-playground.html` 接入第 11 原语 `dialog-sheet`、拓展第 12 原语 `command-palette`，或推进 `git push` 触发 Cloudflare Pages 线上发布验收。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`，宿主机 `/usr/local/bin/node` v24.24.0）、Cloudflare Pages（`npm run build:pages` → `showroom/dist` 含 `dist/r/*.json`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **3,561/3,561 PASS**）：
  - 全库体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 4/4，252 registry items，11 module pairs）+ `npm test`（851/851 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 2,710/2,710 PASS，66 files）
  - 构建、Registry 与防漂移：`npm --prefix showroom run build`（0 warnings）+ `node scripts/hub.mjs registry --out showroom/dist/r --json`（275 files）+ `node scripts/verify-invariants.mjs --files <files>`（0 errors）
  - 本地生态工具链：`node scripts/hub.mjs mcp`（MCP v2）+ `node scripts/export-tokens-formats.mjs`（SD/Figma/TW4/SCSS）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、每批热门动效 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`；macOS Codex 沙盒严禁调用本机 Chrome/Playwright。

## 3. 已踩过的坑与注意事项
- `showroom/vite.config.ts` 已拆分 `kit-wave2..8` 与 `components-catalog`，保持所有 chunk < 450 kB（0 构建告警）。
- Codex 沙盒若未在 worktree 内提交，宿主机合并前核对 Allowed Paths 后统一补交再 `--no-ff` 合入。

## 4. 额度策略记录
- **2026-12-27**：达成连续十八批 **100 个并行任务（`TASK-024..123`）** 全部 0 冲突里程碑，全仓测试突破 **3,561/3,561**。
