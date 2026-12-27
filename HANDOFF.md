# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 十一批 59 任务（TASK-001..TASK-082）` **全部 VERIFIED**（**20 套正式预设**、**7 个跨框架原语**、**92 项组件/区块已实装上架** + **32 项 Wave 4 组件/区块就绪待原子接线**、全仓 **2,103/2,103 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · Batch 12 组件库 92→124 原子上架 & 分包优化（Codex+Claude）`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2（`TASK-018..023`）+ M3+ 第 1–8 批（`TASK-024..064`）+ Wave 2/3 上架（`TASK-065..076`）
  - Batch 11（`TASK-077..082`，三 Agent 6 路 0 冲突，+14,236 行）：**60→92 原子上架**（Showroom 与 CLI 注册表实装 92 款：44 经典 + 24 热门动效 + 24 业务区块）、4 套 Wave 4 组件/区块独立包（+8 经典应用效率、+8 经典数据图表、+8 热门动效与 AI、+8 高频业务区块，共 **+32 款**）及 5,319 行零依赖 32 项视觉审查台 `design/p2-wave4-components-review.html`
- **下一阶段主线（Batch 12，纯 Codex + Claude Code，Codex QUOTA_BURN 倾斜）**：1 项原子接线将 Wave 4 全部 32 款正式并入注册表与 Showroom（实装 **92 → 124 款**），顺手优化 `components-kit` 懒加载分包（解决 897 kB 单包体积预警），其余并行位继续扩编经典/热门组件或新增原语/预设。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **2,103/2,103 PASS**）：
  - 全库体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 4/4，92 registry items）+ `npm test`（494/494 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 1,609/1,609 PASS，47 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（573ms）+ `node scripts/verify-invariants.mjs --target . --files <files>`（0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、每批热门动效 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- 92 款组件全部同步打包后 `components-kit` chunk 达到 897 kB（gzip 218 kB），Batch 12 冲刺 124 款时建议顺手把各波次改为按需懒加载分包，保持首屏轻量。

## 4. 额度策略记录
- **2026-12-26**：Codex + Claude Code + Antigravity 连续十一批 **59 个并行任务（`TASK-024..082`）** 全部 0 冲突收官，测试突破 **2,103/2,103**；下批 Batch 12 暂停 Antigravity，切回 **Codex（QUOTA_BURN 明日重置前吃满）+ Claude Code**。
