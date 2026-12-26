# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2 + M3+ 六批 29 任务（TASK-001..TASK-052）` **全部 VERIFIED**（18 套正式预设 + 2 套二批候选 `EDU-19`/`MED-20`，5 个跨框架原语，全仓 **1,109/1,109 PASS**，本地 `main` 待人工 `git push` 部署 `ui.zzxgrid.com`）
- **建议下轮对话标题**：`UI-Design-Hub · M3+ 二批预设预览/签名页与 18→20 转正`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2 组件/区块选品库（`TASK-018..023`，28 项）+ M3+ 第 1–5 批（`TASK-024..046`，含 15→18 预设转正、`roving-tabindex`、`hub --starter`、`CraftLab` 工作台、`token-audit-studio.html`）
  - M3+ 第 6 批（`TASK-047..052`，三 Agent 6 路 0 冲突）：`Hero.tsx` / `Home.tsx` / `Bento.tsx` 存量 M2 invariants 全部清零（0/0）、第二批候选预设 `EDU-19`/`MED-20`、第 5 原语 `disclosure`（手风琴/折叠/披露）、`primitives-playground.html` 升级四大原语实验室、Showroom 实时 `TokenInspectorModal` + `token-analytics.ts` 接入 `TopBar`
- **下一阶段可选主线**：为 `EDU-19` / `MED-20` 制作 Preview-First 对比审查页 + 2 套预演签名页，随后原子转正 18→20 预设；将第 5 原语 `disclosure` 接入 `primitives-playground.html`。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **1,109/1,109 PASS**）：
  - 根仓逻辑、原语、防漂移、预设与审计：`npm test`（319/319 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 790/790 PASS，31 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（18 presets, 840 contrast checks）+ `node scripts/verify-invariants.mjs --target . --files <files>`
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、单页 Showpiece `★` ≤ 2）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- 预设数量变更后须同步刷新 `design/token-audit-studio.html` 的 `#audit-snapshot` JSON 快照；`m3-candidates.test.mjs` 按已转正批次逐文件校验不在 `candidates/` 中，避免阻断后续新候选批次。

## 4. 额度策略记录
- **2026-12-26**：Codex + Claude Code + Antigravity 连续六批 29 个并行任务（`TASK-024..052`）全部 0 冲突收官；Antigravity 连续两批双高强度任务全部一次落地。
