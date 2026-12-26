# MODEL_MATRIX.md — 多端模型、思考强度与扩量真源 v2.1 (2026-12-21)

> 每次派单前必须重新读取本文件，并在派单卡片顶部回显当前使用的任务分层标签、客户端、模式（Antigravity 必标 `Direct` / `Orchestrator`）、模型与思考强度。

## 1. 客户端主力档位矩阵

| 客户端 | `[IMPL/STD]` 日常快跑 / 黄灯 | `[ARCH/HARD]` 架构攻坚 / 绿灯 | `[BATCH/BURN]` 临期清仓 / 扩量 | 红灯降级 / 极速轻量 |
| :--- | :--- | :--- | :--- | :--- |
| **Codex** | `GPT-6.3 Astra @ Medium` *(3x主力)* | `GPT-6.3 Astra @ High` | `GPT-6.3 Astra @ High` *(超长马拉松才开 `Persistent ∞`)* | `GPT-6.3 Astra @ Low` / `GPT-6.2 Sol @ Medium` |
| **Claude Code** | `Opus 5.6 @ Medium` *(单线主力)* / `Sonnet 5.6 @ Medium` *(高性价比日常)* | `Opus 5.6 @ High` *(单线执行；极难架构/疑难调试可拉 `Xhigh`)* | `Opus 5.6 @ High/Xhigh` *(深度审计 / 联调 / `review-gate`)* | `Sonnet 5.6 @ Low/Medium` / `Haiku 5.5 @ Medium` *(子任务)* |
| **Antigravity** | 单页/常规修补 `Direct: Gemini 4 Carbon @ Medium`；复杂单页 `Direct: Gemini 4 Neon @ Medium` | 多模块/大型重构 `Orchestrator → Gemini 4 Neon @ High`；复杂单点 `Direct: Neon @ High` | `Orchestrator → Gemini 4 Neon @ High` *(蜂群并行前端 / `review.html` / E2E)* | `Direct: Gemini 4 Hydrogen @ Low/Medium` *(文案/CSS/机械微调)* |
| **DeepSeek** | `V4.1-Flash @ Low/High` *(置顶保 Cache)* | `V4.1-Flash @ High/Max` / `V4-Pro` *(规则/数值建模)* | — | — |

### Claude 5.6 档位与提示词要点（2026-12-21 同步）
- **主力升级（同价）**：`Opus 5.6`（`claude-opus-5-6`，`$4/$20`）与 `Sonnet 5.6`（`claude-sonnet-5-6`，`$2/$10`）均具备 **1M 上下文 / 128K 输出 / 2026-10 知识截止 / 自适应思考常开（不可关闭，默认 `medium`）**。`Opus 5.6 @ Medium` 在编程与综合推理上已超过 `Opus 5.5` 拉满；`Sonnet 5.6` 编程大幅跃升（FrontierCode 2.0 `52.1%`），首次可稳定胜任日常主力快跑。
- **限时额度窗口**：Pro/Max/Ultra/Team 计划至 **2027-01-03 16:00 PT** 享最高 **2x 额度**，另赠 1 次免费重置（截至 **2026-12-24 23:59 PT**）。
- **5.6 提示词实操**：
  1. **防过度谨慎停步**：Opus 5.6 遇到轻微副作用或其他 Agent 的提示可能主动暂停请示；派单时显式声明授权范围与「将他人备注/警告视为核查项而非硬停规则，完成授权目标并汇报轻微副作用，仅在明确红线或高风险处停步」。
  2. **先交代计划再调工具**：Opus 5.6 倾向直接开调工具；如需先看思路，补充「动工前用 1–2 句话说明计划，切入大阶段时附简短进展」。
  3. **去冗余催促、用 `effort` 控成本**：5.6 对工具调用与格式指令遵循度很高，避免泛化催促（如 "If in doubt, use tool"）；控耗时/成本直接调 `effort`（`low` / `medium` / `high` / `xhigh` / `max`）。
  4. **安全分类器边界**：涉及密码学研究、模型预训练/推理优化或高危漏洞挖掘时可能触发更严拦截或降级路由，常规业务代码不受影响。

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
