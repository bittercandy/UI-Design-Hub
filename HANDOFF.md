# HANDOFF.md — UI-Design-Hub 指挥官交接快照

> 硬性约束：全篇严格 ≤ 50 行；过期信息随手清理；每次切换新 Task 对话前由旧指挥官更新。

## 1. 当前坐标
- **当前里程碑**：`P2 + M3+ 八批 41 任务（TASK-001..TASK-064）` **全部 VERIFIED**（**20 套正式预设**、**7 个跨框架原语**、28 项组件/区块、全仓 **1,395/1,395 PASS**，本地 `main` 待人工 `git push`）
- **建议下轮对话标题**：`UI-Design-Hub · P2+ 组件与区块大扩编（28→60 项）`
- **已完成基线**：
  - M0–M3 + Master-Detail（`TASK-001..014`）+ P0/P1（`TASK-015..017`）+ P2 组件/区块选品库（`TASK-018..023`，28 项）+ M3+ 第 1–7 批（`TASK-024..058`）
  - M3+ 第 8 批（`TASK-059..064`，三 Agent 6 路 0 冲突）：**18→20 预设原子转正**（`EDU-19`/`MED-20` 入库 + `token-audit-studio.html` 20 套快照同步）、第 7 原语 `tooltip`、`hub.mjs doctor` 全库体检、`primitives-playground.html` 六大原语实验室、Showroom 全局快捷键手册 `ShortcutsModal`（`?` 唤起）、`SignatureView` 4D 标签与 CLI 复制增强
- **下一阶段主线**：按用户需求大幅扩充经典与热门组件/区块选品库（**28 → 60 项，+32 款**，覆盖经典表单/导航/数据、热门微交互/AI 组件与高频业务整页区块）。

## 2. 环境与配置约定
- **运行环境**：Node 24（`.nvmrc`）、Cloudflare Pages（`npm run build:pages` → `showroom/dist`，`NODE_VERSION=24`）
- **核心验证命令**（最新全绿基线合计 **1,395/1,395 PASS**）：
  - 全库体检与根仓单测：`node scripts/hub.mjs doctor`（PASS 4/4）+ `npm test`（437/437 PASS）+ `node scripts/export-audit-data.mjs --check`
  - Showroom 类型与单测：`npm --prefix showroom run typecheck && npm --prefix showroom test`（0 errors / 958/958 PASS，35 files）
  - 构建与视觉防漂移：`npm --prefix showroom run build`（486ms）+ `node scripts/verify-invariants.mjs --target . --files <files>`（0 errors）
- **目录与分工红线**：
  - 100% 语义 Token（零硬编码裸色、`prefers-reduced-motion` 降级、单页 Showpiece `★` ≤ 2）。
  - 并行 Worktree 统一 `scripts/wt.sh new <TASK-ID>`（`wt/<TASK-ID>`）；所有 Agent 严禁 `git push`。

## 3. 已踩过的坑与注意事项
- 组件大扩编采用两步法：先并行实现各分类独立组件包 + 注册表蓝图，再原子合入 `registry/components-registry.json` 与 `components-kit/index.ts`，全程保持零冲突。

## 4. 额度策略记录
- **2026-12-26**：Codex + Claude Code + Antigravity 连续八批 41 个并行任务（`TASK-024..064`）全部 0 冲突收官，测试突破 1,395/1,395。
