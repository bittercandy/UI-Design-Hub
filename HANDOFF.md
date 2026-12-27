# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 十三批 70 任务（TASK-001..TASK-093）` **全部 VERIFIED**（**20 套正式预设**、**7 个跨框架原语**、**156 项组件/区块已实装上架** + 大库高能筛选器 + **24 项 Wave 6 组件/区块就绪**、全仓 **2,572/2,572 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · Batch 14 Wave 6 补齐上架（156→188 款）`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2（`TASK-018..023`）+ M3+ 第 1–8 批（`TASK-024..064`）+ Wave 2/3/4 上架（`TASK-065..088`）
  - Batch 13（`TASK-089..093`，Codex 1 路 + Claude 4 路 0 冲突，+7,478 行）：**124→156 原子上架**（Showroom 与 CLI 注册表实装 156 款：76 经典 + 40 热门动效 + 40 业务区块，`kit-wave5` 分包 0 体积告警）、`ComponentsGalleryView` 大库高能筛选器升级（仅看精选 ★ / 仅看已选 / 清空已选 / 三种排序 / 空态重置），以及 Wave 6 三套独立包（`wave6-classic-core` +8、`wave6-popular` +8、`wave6-blocks` +8，共 **+24 款**）
- **下一阶段主线（Batch 14）**：补齐 Wave 6 最后 1 套经典组件包（+8 款，凑齐 Wave 6 32 款）+ Wave 6 视觉审查台，并原子上架至 Showroom（**156 → 188 款**）。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **2,572/2,572 PASS**）：
  - 全库体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 4/4，156 registry items）+ `npm test`（507/507 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 2,065/2,065 PASS，55 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（621ms，0 warnings）+ `node scripts/verify-invariants.mjs --target . --files <files>`（0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、每批热门动效 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- `showroom/vite.config.ts` 已落地 `kit-wave2..5` 独立 chunk 分包（最大 447 kB / 0 告警）；每次新波次上架同步登记 `kit-waveN` 即可保持构建零告警。

## 4. 额度策略记录
- **2026-12-27**：连续十三批 **70 个并行任务（`TASK-024..093`）** 全部 0 冲突收官，测试突破 **2,572/2,572**。
