# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2 + M3+ 四批 17 任务（TASK-001..TASK-040）` **全部 VERIFIED**（本地 `main` 待人工 `git push` 部署 `ui.zzxgrid.com`）
- **建议下轮对话标题**：`UI-Design-Hub · M3+ 15→18 预设原子转正与终审`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2 组件/区块选品库（`TASK-018..023`，28 项）
  - M3+ 第 1–3 批（`TASK-024..035`）：导出焦点/ZIP、唯一 `<main>`、`1–4` 旋钮、盲选手势、`Sidebar.tsx` & `living.css` 0 errors、`Compare` 差异徽标、`⌘K` 直搜组件、`SelfCheck` 摘要、预设校验器 + 3 套候选预设 + 审查页 `m3-presets-review.html` + `starter.ts` + `focus-trap` 原语
  - M3+ 第 4 批（`TASK-036..040`，三 Agent 5 路 0 冲突）：`Starter HTML` 接入 `ExportDrawer` 与 ZIP 打包、3 套暂存签名页 `staged/{EDIT-16,FIN-17,SHOP-18}.tsx`、三大原语交互实验室 `design/primitives-playground.html`
- **下一阶段唯一主线**：审阅通过后，1 笔原子任务将 `candidates/{EDIT-16,FIN-17,SHOP-18}.preset.json` 转正至 `presets/`、`staged/*.tsx` 移入 `signatures/` 并同步更新 15→18 断言与 `components-registry.json`。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **832/832 PASS**）：
  - 根仓逻辑、原语、防漂移与预设准入：`npm test`（189/189 PASS）
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 643/643 PASS，27 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build` + `node scripts/verify-invariants.mjs --target . --files <files>`（0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、单页 Showpiece `★` ≤ 2）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- 新预设 `presets/*.preset.json` 与 `showroom/src/signatures/*.tsx` 须同批原子转正，确保 `signatures.test.ts` 一一对应不撕裂。

## 4. 额度策略记录
- **2026-12-26**：Codex + Claude Code + Antigravity 连续四批 17 个并行任务（`TASK-024..040`）全部 0 冲突收官。
