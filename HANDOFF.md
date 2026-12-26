# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2 - 热门与经典组件/区块选品库` **已全部 VERIFIED 收官**（本地 `main` 待人工 `git push` 部署 `ui.zzxgrid.com`）
- **建议下轮对话标题**：`UI-Design-Hub · P2 上线验证与 M3+ 存量优化规划`
- **已完成基线**：
  - M0–M3 + Master-Detail 工作台（15 预设专属页 + 100 质感术语展厅，`TASK-001..014` VERIFIED）
  - P0 自主审美闭环试点（`TASK-015..016` VERIFIED）+ P1 跨框架原语（`TASK-017` VERIFIED）
  - P2 组件与区块选品库（`TASK-018..023` VERIFIED，修复提交 `82dc582`）：28 项（12 经典核心 + 8 热门动效 [2 ★] + 8 页面区块）、`hub.mjs export --components/--blocks`、Showroom 左栏「组件与区块（28）」实时换肤工作台与导出抽屉五文件逐字节一致。
- **下一阶段候选**：详见 `BACKLOG.md`（优先处理导出抽屉焦点管理、分类 `<main>` 地标、存量 invariants 债或 `M3+` 预设扩编）。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（P2 收官基线合计 **577/577 PASS**）：
  - 根仓逻辑与带锁回归：`npm test`（111/111 PASS）
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 466/466 PASS）
  - 构建与视觉防漂移：`npm --prefix showroom run build` + `node scripts/verify-invariants.mjs --target . --files <files>`
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、单页 Showpiece `★` ≤ 2）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- `.gallery-stage` 必须保留 `position: relative`，防止区块内 `.sr-only` 逃逸撑高外层 `.lv` 导致窄屏打开 Inspector 时顶出工具栏（已加回归单测锁定）。
- `.gitignore` 中 `node_modules/` 含尾部斜杠，不会忽略 worktree 内临时符号链接，合并前需清理。
- Codex 沙箱禁止 `git commit` 与绑定真实 TCP 端口；遇写受限时导出 `.patch` 由宿主机验收入库。

## 4. 额度策略记录
- **2026-12-26**：Codex `QUOTA_BURN` 已顺利完成 `TASK-018/020A/020B/022`；下轮开新任务前按最新额度状态重评 `MODEL_MATRIX.md`。
