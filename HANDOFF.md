# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2 + M3+ 五批 23 任务（TASK-001..TASK-046）` **全部 VERIFIED**（18 套正式预设上线，全仓 **1,000/1,000 PASS**，本地 `main` 待人工 `git push` 部署 `ui.zzxgrid.com`）
- **建议下轮对话标题**：`UI-Design-Hub · M3+ 存量清零与二批预设扩编`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2 组件/区块选品库（`TASK-018..023`，28 项）
  - M3+ 第 1–4 批（`TASK-024..040`）：导出焦点/ZIP、唯一 `<main>`、`1–4` 旋钮、盲选手势、`Sidebar.tsx` & `living.css` 0 errors、`Compare` 差异徽标、`⌘K` 直搜组件、`SelfCheck` 摘要、预设校验器、`Starter HTML` 接入 `ExportDrawer`、`focus-trap` 原语与 `primitives-playground.html`
  - M3+ 第 5 批（`TASK-041..046`，三 Agent 6 路 0 冲突）：**15→18 预设原子转正**（`EDIT-16`/`FIN-17`/`SHOP-18`）、第 4 原语 `roving-tabindex`、`hub.mjs export --starter`、`ComponentsGalleryView` 预设推荐筛选与 CLI 复制、`CraftLab` 健康分/精选模板/分享码工作台、`export-audit-data.mjs` + `design/token-audit-studio.html`
- **下一阶段可选主线**：清零 `Hero.tsx` / `Home.tsx` / `Bento.tsx` 存量 M2 invariants 债、扩编第二批预设（`EDU-19` / `MED-20`）、或将第 4 原语接入 `primitives-playground.html`。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **1,000/1,000 PASS**）：
  - 根仓逻辑、原语、防漂移、预设与审计：`npm test`（255/255 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 745/745 PASS，28 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（18 presets, 840 contrast checks）+ `node scripts/verify-invariants.mjs --target . --files <files>`
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、单页 Showpiece `★` ≤ 2）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- 预设数量变更后（如 15→18），须同步刷新 `design/token-audit-studio.html` 内的 `#audit-snapshot` JSON 快照（`export-audit-data.test.mjs` 会校验内嵌快照与实时预设数一致）。

## 4. 额度策略记录
- **2026-12-26**：Codex + Claude Code + Antigravity 连续五批 23 个并行任务（`TASK-024..046`）全部 0 冲突收官；Antigravity 双高强度任务（`TASK-045` +1,115 行、`TASK-046` +3,651 行）一次性高分落地。
