# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2 + M3+ 三批 12 任务（TASK-001..TASK-035）` **全部 VERIFIED**（本地 `main` 待人工 `git push` 部署 `ui.zzxgrid.com`）
- **建议下轮对话标题**：`UI-Design-Hub · M3+ 首批 3 套新预设拍板入库与 Starter HTML 接线`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2 组件/区块选品库（`TASK-018..023`，28 项）
  - M3+ 第 1–2 批（`TASK-024..031`）：导出抽屉焦点与 ZIP、唯一 `<main>` 与 `1–4` 快捷键、盲选手势、`Sidebar.tsx` & `living.css` 双清零 **0 errors**、`Compare` 差异徽标、`⌘K` 直搜组件、`SelfCheck` 摘要复制、预设准入校验器
  - M3+ 第 3 批（`TASK-032..035`）：首批 3 套合规候选预设（`candidates/{EDIT-16,FIN-17,SHOP-18}.preset.json`）五关全过 + Preview-First 视觉页 `design/m3-presets-review.html` + `showroom/src/lib/starter.ts` 单页模板生成器 + `primitives/craft/focus-trap` 跨框架焦点原语
- **下一阶段候选**：审阅 `design/m3-presets-review.html` 拍板后，将 `EDIT-16` / `FIN-17` / `SHOP-18` 正式入库 `presets/` + 补齐 3 套专属签名页 + 将 `starter.html` 接入 `ExportDrawer`。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **778/778 PASS**）：
  - 根仓逻辑、原语、防漂移与预设准入：`npm test`（189/189 PASS）
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 589/589 PASS，24 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build` + `node scripts/verify-invariants.mjs --target . --files <files>`（0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、单页 Showpiece `★` ≤ 2）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- 扩编新预设须先经 `validate-preset-candidate.mjs` 五关 + `design/m3-presets-review.html` 人类确认后，再同步更新 `presets/`、签名页及 6 处既有 15 套数量断言（见 `docs/M3_PRESET_EXPANSION_PLAN.md` §5 第 4 步）。

## 4. 额度策略记录
- **2026-12-26**：Codex 与 Claude Code 连续三批 12 个并行任务（`TASK-024..035`）全部 0 冲突收官。
