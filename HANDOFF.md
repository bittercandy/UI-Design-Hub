# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2+ & M3+ 十批 53 任务（TASK-001..TASK-076）` **全部 VERIFIED**（**20 套正式预设**、**7 个跨框架原语**、**60 项组件/区块已实装上架** + **32 项 Wave 3 组件/区块就绪待原子接线**、全仓 **1,880/1,880 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · Batch 11 组件库 60→92 原子上架 & Wave 4 扩编`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2（`TASK-018..023`）+ M3+ 第 1–8 批（`TASK-024..064`）+ Wave 2 独立包（`TASK-065..070`）
  - Batch 10（`TASK-071..076`，三 Agent 6 路 0 冲突，+12,890 行）：**28→60 原子上架**（Showroom 与 CLI 注册表实装 60 款：28 经典 + 16 热门动效 + 16 页面区块）、4 套 Wave 3 组件/区块独立包（+8 经典表单、+8 经典数据反馈、+8 热门动效与 AI、+8 高频业务区块，共 **+32 款**）以及 Antigravity 4,921 行零依赖 32 项视觉审查台 `design/p2-wave3-components-review.html`
- **下一阶段主线（Batch 11）**：1 项原子接线任务将 Wave 3 全部 32 款正式并入 `registry/components-registry.json` 与 `components-kit/index.ts`（Showroom 实装 **60 → 92 款**），其余并行位可同步开启 **Wave 4** 扩编或新预设/交互体验升级。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **1,880/1,880 PASS**）：
  - 全库体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 4/4，60 registry items）+ `npm test`（479/479 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 1,401/1,401 PASS，43 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（550ms）+ `node scripts/verify-invariants.mjs --target . --files <files>`（0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、每批热门动效 Showpiece `★` ≤ 2，组件 demo 内严禁 `<main>`）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- 一期单测（`components-popular.test.ts`、`components-blocks.test.ts`）已收窄为仅校验各自一期 8 项在注册表中的存在性，避免后续 60→92 扩编时产生跨波次误报。

## 4. 额度策略记录
- **2026-12-26**：Codex + Claude Code + Antigravity 连续十批 **53 个并行任务（`TASK-024..076`）** 全部 0 冲突收官，测试突破 **1,880/1,880**；Antigravity 本批双高强度任务产出 8,711 行且一次过审。
