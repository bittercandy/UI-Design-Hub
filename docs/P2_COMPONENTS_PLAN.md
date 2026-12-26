# P2 升级方案与多模型工作计划：热门与经典组件/区块选品库

> **版本**：v1.0（2026-12-26）  
> **目标**：将 `UI-Design-Hub` 从“样式 Token + 100 质感术语库”升级为**三层可复用资产选品库（Styles → Components → Blocks）**，让用户与 Coding Agent 既能选风格，也能直接挑选经典应用组件、热门交互组件与高频页面区块，并在 15 套预设 / 四维旋钮下实时换肤、一键复制或 CLI 导出。

## 1. 2026 生态同步与选型边界

结合 2026 年主流开源组件与区块生态（`shadcn/ui` Registry 规范、`Base UI` / `Origin UI (COSS)` / `ReUI` 经典应用组件、`Magic UI` / `Motion Primitives` 动效组件、`Tailark` / `Shadcnblocks` / `Cult UI` 页面区块），本方案坚持三条工程红线：

1. **100% 语义 Token 原生重写**：不直接搬运外部硬编码色值或重型运行时依赖；全部组件与区块仅消费 `UI-Design-Hub` 语义 CSS 变量，切换任意预设/深浅主题/密度/字体即可零重构实时换肤。
2. **契约兼容 `registry.json` 思路 + 零外部依赖优先**：提供结构化 `registry/components-registry.json` 与 `hub.mjs export --components/--blocks`，既可在 Showroom 浏览器中交互选品复制，也可被下游项目与 AI Agent 通过 CLI 一键拉取并写入 `design/hub-lock.json` 与 `DESIGN.md`。
3. **防光污染与无障碍门禁**：所有组件支持键盘交互与 `prefers-reduced-motion` 降级；强特效组件标注 `tier: "showpiece"`（`★`），受 `verify-invariants.mjs` 单页 `W-SHOWPIECE`（≤ 2 项）与 0 裸色门禁校验。

## 2. 三层资产目录规划

### Layer 1（已有基线，冻结不动）
- 15 套基准预设（`GOV-01` ~ `PRO-15`）+ 四维 DTCG Token 源 + 100 质感术语 + P1 跨框架原语（`primitives/craft/{press,active-switch}`）。

### Layer 2（P2 新增）：20 个精选组件（Components）
- **经典核心组件（`classic-core`，12 个）**：
  1. `button-group`（主/次/幽灵/危险/拆分按钮）
  2. `input-field`（标准输入/搜索/校验态/OTP 验证码）
  3. `select-combobox`（可搜索下拉选择）
  4. `dialog-drawer`（模态弹窗与侧边抽屉）
  5. `command-palette`（`⌘K` 命令面板）
  6. `tabs-segmented`（标签页与分段控制器，复用 P1 `active-switch`）
  7. `data-table`（排序/筛选/密度切换数据表）
  8. `toast-alert`（轻量 Toast 与行内告警条）
  9. `badge-status`（语义状态徽章与计数胶囊）
  10. `tooltip-popover`（悬停提示与轻量浮层）
  11. `accordion-collapsible`（手风琴折叠面板）
  12. `pagination-stepper`（分页器与步骤条）
- **热门动效与微交互组件（`popular-motion`，8 个）**：
  13. `bento-card`（非对称 Bento 卡片网格）
  14. `spotlight-card` `★`（鼠标聚光灯/微光边框卡）
  15. `shimmer-button` `★`（流光扫过/微磁吸 CTA 按钮）
  16. `number-ticker`（平滑数字滚动 KPI 计数器）
  17. `infinite-marquee`（双轨无缝跑马灯，悬停暂停）
  18. `floating-dock`（悬浮毛玻璃胶囊工具栏）
  19. `animated-tabs`（滑块跟随动效标签栏）
  20. `ai-thinking-skeleton`（AI 推理流式脉冲/骨架屏）

### Layer 3（P2 新增）：8 个高频页面区块（Page Blocks）
1. `block-hero-cta`（首屏 Hero + 主次 CTA + 信任条）
2. `block-feature-bento`（核心卖点 Bento 特性矩阵）
3. `block-pricing-tiers`（月/年切换定价表，突出推荐档）
4. `block-auth-card`（登录/注册/OTP 认证卡片）
5. `block-app-shell`（侧边栏 + 顶栏 + 面包屑应用骨架）
6. `block-dashboard-kpi`（4 KPI + 趋势条 + 快捷筛选仪表盘头）
7. `block-empty-error`（空态/404/权限受限引导块）
8. `block-ai-composer`（AI 对话输入栏 + 快捷提示词胶囊 + 模型切换器）

## 3. 多模型协作与分批派单路线图

严格遵循 `agent-dev-kit` 4 条硬规则（软硬规则分离、简单编排优先、强制可执行验收命令、按阶段选择性挂载 `poteto-method` 条款）与根目录 `MODEL_MATRIX.md` v2.1：

| 批次 | 任务 ID | 分层标签 | 推荐客户端与模型 | Worktree 分支 | 核心交付与门禁 | 挂载阶段条款 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Batch 1** | `TASK-018` | `[ARCH/HARD]` | **Codex** · `GPT-6.3 Astra @ High` | `wt/TASK-018` | `schemas/components-registry.v1.schema.json`、`registry/components-registry.json`（20+8 清单）、`scripts/hub.mjs` CLI 导出与 `tests/components-registry.test.mjs` | 复述对齐（先锁定 Schema 边界再动工） |
| **Batch 1** | `TASK-019` | `[ARCH/HARD]` | **Antigravity** · `Direct: Gemini 4 Neon @ High`（备选 Claude `Opus 5.6 @ High`） | `wt/TASK-019` | Preview-First 门禁：零依赖 `design/p2-components-review.html` 预览稿（覆盖桌面/手机/深浅主题/组件与区块选品交互），**待人类拍板后再动 Showroom 业务代码** | 实证交卷 |
| **Batch 2（Codex×2 `QUOTA_BURN` + Claude×2 四路并行）** | `TASK-020A` | `[BATCH/BURN]` | **Codex** · `GPT-6.3 Astra @ High` *(临期清仓升档)* | `wt/TASK-020A` | 6 个基础表单/反馈经典组件（`showroom/src/components-kit/classic-base/`：`button-group`、`input-field`、`select-combobox`、`toast-alert`、`badge-status`、`tooltip-popover`）+ 完整键盘/A11y/边界 Vitest 单测 | 实证交卷 |
| **Batch 2（Codex×2 `QUOTA_BURN` + Claude×2 四路并行）** | `TASK-020B` | `[BATCH/BURN]` | **Codex** · `GPT-6.3 Astra @ High` *(临期清仓升档)* | `wt/TASK-020B` | 6 个复杂容器/数据经典组件（`showroom/src/components-kit/classic-complex/`：`dialog-drawer`、`command-palette`、`tabs-segmented`、`data-table`、`accordion-collapsible`、`pagination-stepper`）+ 排序筛选/键盘焦点/边界 Vitest 单测 | 实证交卷 |
| **Batch 2（Codex×2 `QUOTA_BURN` + Claude×2 四路并行）** | `TASK-021A` | `[ARCH/HARD]` | **Claude Code** · `Opus 5.6 @ High` | `wt/TASK-021A` | 8 个热门动效与微交互组件（`showroom/src/components-kit/popular/`）+ `prefers-reduced-motion` 与 Showpiece `★` 合规单测 | 实证交卷 |
| **Batch 2（Codex×2 `QUOTA_BURN` + Claude×2 四路并行）** | `TASK-021B` | `[ARCH/HARD]` | **Claude Code** · `Opus 5.6 @ High` | `wt/TASK-021B` | 8 个高频页面区块（`showroom/src/components-kit/blocks/`）+ 响应式与 100% Token 校验单测 | 实证交卷 |
| **Batch 3（收口）** | `TASK-022` | `[BATCH/BURN]` | **Codex** · `GPT-6.3 Astra @ High` *(临期清仓升档)* | `wt/TASK-022` | 接入 Showroom 左栏「组件与区块」工作台、实时换肤与导出抽屉（`showroom/src/{home,shell,lib}/`）+ 完整路由与导出回归单测 | 实证交卷 |
| **Batch 3（收口）** | `TASK-023` | `[ARCH/HARD]` | **Claude Code** · `Opus 5.6 @ High` | `wt/TASK-023` | `review-gate` 终审 + Playwright 离线采证 + 边界与 Token 泄露对抗审查 | 真对抗搞崩 |

> **协作边界**：Batch 1 两个任务文件完全互斥（`TASK-018` 仅改 `schemas/`、`registry/`、`scripts/hub.mjs`、`tests/`；`TASK-019` 仅产出 `design/p2-components-review.html`），可安全双端并行；均须通过各自可执行验收命令，严禁执行 `git push`。
