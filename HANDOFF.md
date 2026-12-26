# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2 + M3+ 全仓零存量债收口与扩展地基（TASK-001..TASK-031）` **全部 VERIFIED**（本地 `main` 待人工 `git push` 部署 `ui.zzxgrid.com`）
- **建议下轮对话标题**：`UI-Design-Hub · M3+ 首批外部合规预设收编与上线验证`
- **已完成基线**：
  - M0–M3 + Master-Detail（15 预设专属页 + 100 质感术语展厅，`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2 组件/区块选品库（`TASK-018..023`，28 项）
  - M3+ 第 1 批（`TASK-024..027`）：导出抽屉焦点闭环与零依赖 ZIP、全分类唯一 `<main>` 与 `1–4` 旋钮快捷键、手机端盲选堆叠手势、`Sidebar.tsx` 0 违规与 `EFFECT_LAYERS` 门禁
  - M3+ 第 2 批（`TASK-028..031`）：`living.css` 彻底清零至 **0 errors**、`Compare` 逐维差异徽标与批量随机/对齐、`⌘K` 直搜 28 项组件/区块 + `SelfCheck` 摘要复制、M3+ 外部预设扩编规范与 `validate-preset-candidate.mjs` 准入校验器
- **下一阶段候选**：详见 `BACKLOG.md`（仅剩 1 项：按 `docs/M3_PRESET_EXPANSION_PLAN.md` 与 `validate-preset-candidate.mjs` 批量收编首批外部合规预设）。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **726/726 PASS**）：
  - 根仓逻辑、防漂移与预设准入回归：`npm test`（175/175 PASS）
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 551/551 PASS，23 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build` + `node scripts/verify-invariants.mjs --target . --files <files>`（含 `living.css` 0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、单页 Showpiece `★` ≤ 2）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- `.gallery-stage` 必须保留 `position: relative`；`Home.tsx` `RecipeDock` 用 `hidden={exportOpen}` 保活以保障关闭抽屉还焦。
- 扩编外部预设必须经 `node scripts/validate-preset-candidate.mjs <file> --json` 校验通过（Schema + R1–R4 + WCAG + ≥2 维区分度 + MIT/Apache 等明确开源溯源），绝不改动既有 15 套冻结预设。

## 4. 额度策略记录
- **2026-12-26**：Codex 与 Claude Code 连续两批 4 路并行（`TASK-024..031`）全部 0 冲突收官；下轮按最新额度状态重评 `MODEL_MATRIX.md`。
