# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 二十批 108 任务（TASK-001..TASK-131）` **全部 VERIFIED**（**20 套正式预设 + 20/20 审美契约**、**12 个跨框架原语**、**十一大原语实验室**、**Section Composer 主应用视图**、**Showroom 跨生态 Token 导出抽屉**、**MCP Server v2.2（8 工具 / 6 资源，自动内嵌 `tasteContract`）**、**`hub.mjs doctor` 6/6 PASS**、**252 项已上架**、全仓 **3,670/3,670 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · Batch 20 十二大原语大圆满、Composer 响应式视口与生产发版`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1/P2（`TASK-015..023`）+ M3+ & P2+ 第 1–19 批（`TASK-024..129`，252 款已上架）
  - 审美约束升级（`TASK-130..131` + `agent-dev-kit` `ADK-TASTE-1/2`，0 冲突）：新增旁路真源 `registry/taste-contracts.json`（20/20 预设 + 4 套模板 + 全局 AI 味负面清单 + 4 行定调模板）与 `schemas/taste-contracts.v1.schema.json`；MCP Server 升至 v2.2（8 工具 / 6 资源，自动在预设/Token/拼装返回值挂载 `tasteContract`）；`doctor` 纳入 `taste 20/20` 覆盖率校验；`agent-dev-kit` 同步落盘硬红线与三套 Skill 视觉回看闭环
- **下一阶段主线（Batch 20）**：将第 12 原语 `command-palette` 接入 `primitives-playground.html` 实现十二大原语大圆满、升级 `SectionComposerView`（1440/768/390 视口切换 + URL 分享）、以及人工 `git push` 触发 Cloudflare Pages 生产发版验收（含 `/r/*.json` 静态端点）。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`，宿主机 `/usr/local/bin/node` v24.24.0）、Cloudflare Pages（`npm run build:pages` → `showroom/dist` 含 `dist/r/*.json`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **3,670/3,670 PASS**）：
  - 全库 6 项生态体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 6/6，252 registry items，12 module pairs，MCP 8 tools / 6 resources，taste 20/20）+ `npm test`（926/926 PASS）
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 2,744/2,744 PASS，67 files）
  - 构建、Registry 与防漂移：`npm --prefix showroom run build`（0 warnings）+ `node scripts/hub.mjs registry --out showroom/dist/r --json`（275 files）+ `node scripts/verify-invariants.mjs --files <files>`（0 errors）
  - 本地 CLI 生态：`hub.mjs tokens` / `hub.mjs registry` / `hub.mjs mcp` / `hub.mjs doctor`
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、每批热门动效 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`；macOS Codex 沙盒严禁调用本机 Chrome/Playwright。

## 3. 已踩过的坑与注意事项
- `showroom/vite.config.ts` 已拆分 `kit-wave2..8` 与 `components-catalog`，保持所有 chunk < 450 kB（0 构建告警）。
- `registry/taste-contracts.json` 使用整数 `schemaVersion: 1`，与仓内 `manifest.json` / `capture-ui.mjs` 契约一致。

## 4. 额度策略记录
- **2026-12-27**：连续二十批 **108 个并行任务（`TASK-024..131`）** 全部 0 冲突收官，全仓测试达 **3,670/3,670**。
