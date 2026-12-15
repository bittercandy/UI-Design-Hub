# MODEL_MATRIX.md — 多端模型、思考强度与扩量真源 v2.0 (2026-12)

> 每次派单前必须重新读取本文件，并在派单卡片顶部回显当前使用的任务分层标签、客户端、模式（Antigravity 必标 `Direct` / `Orchestrator`）、模型与思考强度。

## 1. 客户端主力档位矩阵

| 客户端 | `[IMPL/STD]` 日常快跑 / 黄灯 | `[ARCH/HARD]` 架构攻坚 / 绿灯 | `[BATCH/BURN]` 临期清仓 / 扩量 | 红灯降级 / 极速轻量 |
| :--- | :--- | :--- | :--- | :--- |
| **Codex** | `GPT-6.3 Astra @ Medium` *(3x主力)* | `GPT-6.3 Astra @ High` | `GPT-6.3 Astra @ High` *(超长马拉松才开 `Persistent ∞`)* | `GPT-6.3 Astra @ Low` / `GPT-6.2 Sol @ Medium` |
| **Claude Code** | `Opus 5.5 @ Medium` *(单线执行)* | `Opus 5.5 @ High` *(单线执行，按需并行)* | `Opus 5.5 @ High` *(深度审计 / 联调 / `review-gate`)* | `Sonnet 5.5 @ Low/Medium` |
| **Antigravity** | 单页/常规修补 `Direct: Gemini 4 Carbon @ Medium`；复杂单页 `Direct: Gemini 4 Neon @ Medium` | 多模块/大型重构 `Orchestrator → Gemini 4 Neon @ High`；复杂单点 `Direct: Neon @ High` | `Orchestrator → Gemini 4 Neon @ High` *(蜂群并行前端 / `review.html` / E2E)* | `Direct: Gemini 4 Hydrogen @ Low/Medium` *(文案/CSS/机械微调)* |
| **DeepSeek** | `V4.1-Flash` *(置顶保 Cache)* | `V4-Pro` *(规则/数值建模)* | — | — |

### Antigravity 三档模型分工指南（不再只把 Carbon/Hydrogen 当红灯备胎）
- **`Gemini 4 Neon`（旗舰攻坚 / 蜂群主控）**：复杂前端交互状态机、跨模块联调、高保真 `review.html` 视觉原型设计与深度手感验收。
- **`Gemini 4 Carbon`（日常快跑主力）**：单页面/单组件常规迭代、接入已确认的 `tokens.json` 样式、常规 Bug 修复、浏览器 `0 Console Error` 冒烟与截图回归（快且省 `Neon` 额度）。
- **`Gemini 4 Hydrogen`（极速轻量）**：文案/配置/CSS 细节微调、简单单测补全、批量机械替换与红灯保底。

## 2. 任务分层标签与分工红线

- **`[ARCH/HARD]`**：架构设计、核心状态机、跨模块契约、复杂联调与 P0 审计 → 优先 `@ High`。
- **`[IMPL/STD]`**：常规单包功能、单测补全、日常迭代 → 优先 `@ Medium`（Antigravity 日常优先 `Direct: Carbon @ Medium`）。
- **`[BATCH/BURN]`**：批量内容表/配置、边界压测、全库巡检与临期清仓 → 优先 `@ High` 扩量。
- **方案联网优先红线**：凡由 Gemini / Codex 起草架构、工具链、UI 或美术方案，须先联网同步最新合适方案再结合输出。
- **视觉与美术双轨分工**（详见 `docs/AI_VISUAL_PIPELINE.md` 与 `visual/`）：
  - **轨道 A（Web / 桌面 / 移动端 UI）**：先基于 `DESIGN_BIBLE.md` + `tokens.json` 输出零依赖 `review.html` 预览稿并经人工确认，再派业务接入。
  - **轨道 B1（2D 手绘/插画游戏资产）**：原画与贴图统一路由给 **GPT（ChatGPT / Codex）** + 本地确定性后处理（去白边 / 网格对齐 / `cwebp -lossless -exact` 图集）。
  - **轨道 B2（2.5D 强一致微缩场景）**：由 Codex / 本地 Agent 编写可重跑 **Blender headless `bpy`** 脚本固定摄像机与统一光源渲染。

## 3. `QUOTA_BURN` 触发与扩量规则

- **自动触发**：`剩 ≤ 24h 且周余 ≥ 40%` **或** `剩 ≤ 48h 且周余 ≥ 65%`（新会话未声明水位默认黄灯）。
- **扩量规则**：主力端升至 `@ High`；允许配合 `scripts/wt.sh` 开启多 Worktree 真并行、全量压测或深度 `review-gate`；**严禁**放宽授权边界或增加无意义审查轮次。
