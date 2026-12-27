# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 十二批 65 任务（TASK-001..TASK-088）` **全部 VERIFIED**（**20 套正式预设**、**7 个跨框架原语**、**124 项组件/区块已实装上架** + **32 项 Wave 5 组件/区块就绪待原子接线**、全仓 **2,346/2,346 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · Batch 13 组件库 124→156 原子上架 & 体验升级`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2（`TASK-018..023`）+ M3+ 第 1–8 批（`TASK-024..064`）+ Wave 2/3/4 扩编与上架（`TASK-065..082`）
  - Batch 12（`TASK-083..088`，Codex 3 路 + Claude 3 路 0 冲突，+10,624 行）：**92→124 原子上架**（Showroom 与 CLI 注册表实装 124 款：60 经典 + 32 热门动效 + 32 业务区块）+ `vite.config.ts` 按波次分包（彻底消除 >500 kB chunk 告警，最大分包 447 kB）、4 套 Wave 5 组件/区块独立包（共 **+32 款**）及 2,375 行零依赖 32 项视觉审查台 `design/p2-wave5-components-review.html`
- **下一阶段主线（Batch 13）**：1 项原子接线将 Wave 5 全部 32 款正式并入注册表、`components-kit/index.ts` 与 `vite.config.ts` 分包（Showroom 实装 **124 → 156 款**），其余并行位可继续扩编 Wave 6 或升级 Showroom 大规模选品体验（如标签/波次筛选、收藏夹对比等）。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **2,346/2,346 PASS**）：
  - 全库体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 4/4，124 registry items）+ `npm test`（507/507 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 1,839/1,839 PASS，51 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（609ms，0 warnings）+ `node scripts/verify-invariants.mjs --target . --files <files>`（0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、每批热门动效 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- `showroom/vite.config.ts` 已落地 `kit-wave2` / `kit-wave3` / `kit-wave4` 独立 chunk 分包；后续每次新增波次上架时同步登记 `kit-waveN`，保持构建 0 体积告警。

## 4. 额度策略记录
- **2026-12-26**：连续十二批 **65 个并行任务（`TASK-024..088`）** 全部 0 冲突收官，测试突破 **2,346/2,346**；Batch 12 采用纯 Codex 3 路（`QUOTA_BURN`）+ Claude 3 路 19 分钟高效收官。
