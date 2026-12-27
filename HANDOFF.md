# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 十五批 82 任务（TASK-001..TASK-105）` **全部 VERIFIED**（**20 套正式预设**、**8 个跨框架原语与八大原语实验室**、**188 项已上架** + **Wave 7 全部 32 项 & 视觉审查台就绪** + **Wave 8 首批 16 项就绪**、全仓 **3,138/3,138 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · Batch 16 Wave 7 原子上架（188→220）与 Wave 8 补齐 / 前端进阶`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1/P2（`TASK-015..023`）+ M3+ & P2+ 第 1–14 批（`TASK-024..099`，156 款已实装上架）
  - Batch 15（`TASK-100..105`，Claude 3 路 + Codex 3 路 0 冲突，+10,876/-47 行）：Wave 6 原子上架（**156 → 188 款**，`kit-wave6` 424.91 kB / 0 告警）；补齐 Wave 7 尾包（`wave7-classic-data` +8，凑齐 Wave 7 32 款）与 2,544 行零依赖视觉审查台（`design/p2-wave7-components-review.html`）；升级 `design/primitives-playground.html` 至八大原语（接入 `popover`）；启动 Wave 8 首批两包（`wave8-popular` +8、`wave8-blocks` +8）
- **下一阶段主线（Batch 16）**：Wave 7 原子上架（**188 → 220 款** + `kit-wave7` 分包）、补齐 Wave 8 经典两包（+16）与 Wave 8 32 项视觉审查台，并按需接入前端进阶方向（本地 Design System MCP Server / 第 9–12 原语 / Showroom 区块拼装工作台）。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`，宿主机 `/usr/local/bin/node` v24.24.0）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **3,138/3,138 PASS**）：
  - 全库体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 4/4，188 registry items，8 primitive pairs）+ `npm test`（586/586 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 2,552/2,552 PASS，62 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（707ms，0 warnings）+ `node scripts/verify-invariants.mjs --files <files>`（0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、每批热门动效 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`；macOS Codex 沙盒严禁调用本机 Chrome/Playwright。

## 3. 已踩过的坑与注意事项
- `showroom/vite.config.ts` 的 `KIT_WAVE` 正则自动匹配 `wave\d+` 生成独立 `kit-waveN` chunk（当前 `kit-wave2..6` 均 0 构建告警），Wave 7 上架可直接复用。

## 4. 额度策略记录
- **2026-12-27**：连续十五批 **82 个并行任务（`TASK-024..105`）** 全部 0 冲突收官，全仓测试突破 **3,138/3,138**。
