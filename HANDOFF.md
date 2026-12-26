# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2 + M3+ 体验打磨与存量加固（TASK-001..TASK-027）` **全部 VERIFIED 收官**（本地 `main` 待人工 `git push` 部署 `ui.zzxgrid.com`）
- **建议下轮对话标题**：`UI-Design-Hub · M3+ 预设池扩编与 living.css 收口`
- **已完成基线**：
  - M0–M3 + Master-Detail（15 预设专属页 + 100 质感术语展厅，`TASK-001..014`）+ P0/P1（`TASK-015..017`）
  - P2 组件与区块选品库（`TASK-018..023`）：28 项注册表、`hub.mjs --components/--blocks`、Showroom 左栏工作台与五文件逐字节导出
  - M3+ 4 路并行加固（`TASK-024..027`）：导出抽屉焦点捕获/还焦 + 零依赖 ZIP 打包、4 分类唯一 `<main>` + `1–4` 键聚焦四维旋钮、手机端盲选卡片堆叠手势、清零 `Sidebar.tsx` 违规 + `EFFECT_LAYERS` 有界门禁豁免
- **下一阶段候选**：详见 `BACKLOG.md`（仅剩 2 项：`living.css` 剩余 17 条非特效 chrome 字号/阴影债、按合规边界扩充外部预设池）。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（收官基线合计 **678/678 PASS**）：
  - 根仓逻辑与防漂移对抗回归：`npm test`（155/155 PASS）
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 523/523 PASS，21 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build` + `node scripts/verify-invariants.mjs --target . --files <files>`
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、单页 Showpiece `★` ≤ 2）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- `.gallery-stage` 必须保留 `position: relative`，防止 `.sr-only` 逃逸导致窄屏工具栏位移（已有回归单测）。
- `Home.tsx` 中 `RecipeDock` 打开导出抽屉时用 `hidden={exportOpen}` 保活，避免卸载破坏焦点归还。
- `verify-invariants.mjs` 的 `EFFECT_LAYERS` 豁免仅作用于显式白名单特效层，普通业务文件继续零容忍硬拦截。

## 4. 额度策略记录
- **2026-12-26**：Codex `QUOTA_BURN` 满血清仓已完成两批共 6 个任务（`TASK-018/020A/020B/022/024/025`）；下轮开新任务前按最新额度状态重评 `MODEL_MATRIX.md`。
