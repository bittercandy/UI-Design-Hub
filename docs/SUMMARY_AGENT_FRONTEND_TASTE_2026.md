# Agent 前端自主审美与“去僵硬”三方调研总汇总（2025–2026）

> **汇总日期**：2026-12-19  
> **汇总来源**：三方 5 份独立调研去重与交叉校验  
> - **猫猫智能体（Gemini）**：`research-agent-frontend-gemini.md`  
> - **Duet**：`ai-frontend-design-2026.md` + `ai-frontend-taste-autonomy-2026.md`  
> - **Dots**：`AI_FRONTEND_DESIGN_RESEARCH_2025_2026.md` + `AI_AGENT_AUTONOMOUS_FRONTEND_TASTE_2025_2026.md`  
> **核心前提**：用户本人不擅长前端与视觉设计，无法提供专业美术/CSS 指导。方案目标不是给用户增加“点菜/调样式”负担，而是**全面提升 Agent 自身的自主审美决策、视觉自检与多轮自我打磨能力**。  
> **当前仓库基线**：`UI-Design-Hub`（15 套 DTCG 预设 + 100 术语 Craft Lab + `verify-invariants.mjs` 静态门禁）+ `agent-dev-kit`（`pm-dispatch` / `review-gate` v3 多 Agent 派单与审阅流）。

---

## 一、三方高度共识的 5 个核心结论（附实证数据）

1. **僵硬的根因 = “LLM 分布收敛” + “一套防呆门禁管所有页面”**
   - 大模型默认会滑向统计均值（Inter 字体、均分白卡网格、无重点、无节奏），而单一强度的防漂移正则门禁又把展示页/创意页按“政务后台”的标准锁死了。
   - **共识解法**：必须按页面表面性质分级（如 `ops / editor / showcase` 或 `calm / product / showcase`），**不放松正确性底线（对比度、无障碍、token），只在指定档位放行表现力**。

2. **“审美能力”不是写更多形容词，而是固化成“决策流程”**
   - 2026 年最有效的审美 Skill（`hallmark`、`agent-design-taste`、`auteur`、`Agentic Design`、`Impeccable`、`emilkowalski/skills`）共同结构都是：**业务意图 → 选定唯一视觉主角（Focal Point）与表面档位 → 锁定方向卡（Brief/分镜单）→ 先做 Hero/最小候选 → 浏览器渲染 → 分级挑刺 → 定向修补**。

3. **“独立新上下文 + 浏览器截图自评”是性价比最高的单点突破，但必须限 1–2 轮**
   - **Bristol + Amazon AGI（arXiv 2604.05839，2026-04）**：视觉评审闭环可带来约 **+10.8%**（取历轮最佳）提升，**绝大部分收益在第 1 轮**，第 3 轮仅增约 0.3% 却让 token 成倍暴涨；**无独立评审的自我修改仅 +1.5%**；视觉评审与代码评审拆开效果更好。
   - **WebDevJudge（arXiv 2510.18560）**：LLM 裁判与人类一致率约 **70%**，但**成对比较（A/B 并排 + 交换顺序消除位置偏差）比单项打分高 8 个百分点以上**；单一总分仅 48.5% 一致率。
   - **WebGen-Agent（arXiv 2509.22644）**：功能修复有时会误伤外观，必须保留可回退的最佳版本（R0 / R1 / R2）。

4. **动效与质感必须“原语资产化”，不能靠 Agent 临场手搓**
   - 仅靠术语词表（叫什么）和静态颜色 Token（用什么色），Agent 临场手写复杂动效极易缩水或被门禁误杀。
   - 业界统一做法：**DTCG Motion Token（按用途命名时长与曲线）+ 私有 Recipe / shadcn 兼容 Registry**，把高频手感原语（按下回弹、锚定可中断浮层、一次性分段揭示、局部边缘光影）封装成带状态与 `prefers-reduced-motion` 回退的真组件，再让 Agent “先搜后装”。

5. **面向非前端用户的最优协作：“默认零打断推荐 + 必要时看图二选一 + 大白话映射 + 口味沉淀”**
   - 非前端用户很难凭空写专业 Brief，但**扫一眼两个差异明显的实景图立刻知道哪个更对**。
   - 常规页默认由 Agent 自主闭环交付 1 个推荐版；仅在展示页或重大改版时出 2–3 个**主角/构图不同（而非只换色）**的真实预览供挑；用户的“太挤了 / 像模板 / 生硬”由 Agent 翻译成内部参数，并沉淀为项目级胜例/口味档案（`exemplars` / `taste-profile`）。

---

## 二、四大维度业界代表方案精炼矩阵

### 1. 自主审美决策（Taste & Art Direction）

| 方案 | 核心机制（值得借鉴点） | 局限 / 边界 |
| :--- | :--- | :--- |
| **Impeccable** (`pbakaus/impeccable`) | 四态表面分级（`Persuade/Operate/Read/Experience`）+ 动词化调优命令（`critique / audit / polish / bolder / quieter / animate / delight`）+ 63 项 AI-slop Hook + `/impeccable live` 实时热切变体。 | 不适合直接全盘覆盖已有设计系统，宜借鉴其“表面分级 + 审计/品评分离 + 动词调档”。 |
| **emilkowalski/skills** (`emil-design-eng`) | 600+ 行可执行的动效品味决策树（“该不该动”、时长 100–300ms、退场快 20%、从 `scale(0.95)` 起、可打断、高频键盘操作不动）+ `review-animations` 评分。 | 聚焦动效与微交互，需配合布局与视觉层级规范。 |
| **hallmark** (`Nutlope/hallmark`) | 按页面“任务”决定主角；规则拆为 **Floor（底线）/ Reflex（AI 惯性，可写理由豁免）/ Finish（打磨）** 三层；**先单独做并审 Hero，再铺全页**；最后新上下文子 Agent 终审。 | 非常适合改造现有 `verify-invariants.mjs` 与派单流程。 |
| **Agentic Design** / **agent-design-taste** | 从产品与受众推设计主张；用“适用信号 + 绝对否决门 + 加权打分”替用户自动选出唯一主风格，并写明为何不选第二名。 | `agent-design-taste` 仅 19 Stars，成熟度低，只借其决策矩阵结构。 |
| **Anthropic `frontend-design`** / **Vercel `product-design` & Guidelines** | 写代码前锁定极端方向 + 唯一记忆点；点名禁默认值；用 **`exemplars/`（正反例）** 替代空洞形容词；可机检的进 linter，需语境的进 Skill。 | 需结合私有 Token 使用，避免跳出团队设计系统。 |
| **huashu-design** / **design-motion-principles** | 模糊需求先出多候选缩略图；动效用三位设计师视角（克制 / 打磨 / 创意）按页面类型加权平衡；审计“该动没动”与“动效滥用”。 | 6 方向全量发散（如 `fireworks-design`）调用成本高（40+ 次），不适合做默认流。 |

### 2. 视觉自评与浏览器闭环（Self-Critique Loop）

| 工具 / 机制 | 擅长什么 | 不能做什么（边界） |
| :--- | :--- | :--- |
| **Playwright MCP / CLI**（推荐 CLI 省 token） | 固定视口（1440×900 / 390×844）截图、无障碍树、键盘/触屏/reduced-motion 断言、`video` 录屏、console & 溢出检测。 | `toHaveScreenshot` 默认关动画，只能测布局回归，**不能测手感**；手感必须原速录屏并中途反向触发（约 30%/70% 时关闭）。 |
| **Chrome DevTools MCP / CLI** | `screencast` 动画录制、性能 trace（掉帧/layout thrash）、Lighthouse（CLS/INP/a11y）、computed/keyframe 检查。 | 性能 trace 合格不等于审美高级。 |
| **独立新上下文 Critic（双阶段评审）** | 先描述“第一眼看见什么、下一步动作是什么”，再按 Floor / Reflex / 主角层级 / 留白节奏 / 交互连续性挑出**杠杆最大的最多 3 条可定位修改**；复测用**盲比 A/B + 交换顺序**决定保留或回退。 | 不可用单一 VLM 总分当硬门禁；不可让 Agent 自行刷新已批准的视觉基线。 |

### 3. 动效原语与参考锚点（Primitives & References）

| 类别 | 代表方案 | 接入建议与避坑 |
| :--- | :--- | :--- |
| **原语分发协议** | **shadcn Registry Schema + shadcn MCP**（支持私有命名空间与 `css` 字段携带 `@keyframes`） | 事实标准。先做 `UI-Design-Hub` 本地可检索 Recipe 索引与导出，多宿主复用成熟后再加只读 MCP。 |
| **动效灵感与参考库** | **React Bits**（221 组件，注意 **MIT + Commons Clause** 非纯 MIT）、**Magic UI**（150+）、**Aceternity UI**、**Motion Primitives / Animate UI**、**Motion AI Kit**（CSS `linear()` 弹簧生成） | **严禁整包直装绕过私有 Token**；只挑选高频效果改写成消费自家 Token、带回退的内部 Recipe。 |
| **真实产品参考锚点** | **Mobbin MCP**（62 万+ 真实 App 屏，需 Pro/Team）、**uiscanner**（拆网页 token/结构/动效）、**design-dna**（抽 3 层 JSON + ΔE 校验）、**Awwwards-mcp**（限个人灵感） | 仅作“结构/节奏/手法”参考并映射回自家预设，**不复制原站素材与色值**，不默认上传私有业务页面。 |

### 4. 非前端用户的极简协作

- **看图选方向**：Claude Code `/design`、Google Stitch Variants、`variant` Skill（真实页面一键切 3 版，且只在单一维度变化）、TasteLab（本地 HTML/动效草图 Accept/Maybe/Reject）。
- **点选说人话**：Agentation（点元素说“太挤了”自动附选择器与 computed style）、v0 Design Mode、Impeccable 反向动词（`/bolder` `/quieter`）。
- **选择即记忆**：`tastemaker`（保留/否决 → `decisions.log` → `style-lock.md` → 个人 `profile.md`）+ Vercel `exemplars/`（正反例沉淀）。

---

## 三、明确“不建议做”的 5 个坑（三方共识避坑清单）

1. **不跑 3 轮以上自我精修**：第 3 轮收益趋近于 0 且 token 暴涨，严格封顶 **1–2 轮**（与现有 `review-gate` 两轮熔断制天然一致）。
2. **不让写代码的 Agent 自己评自己**：必须新上下文或双 Agent 分工（例如 Claude 写、Codex 盲审），且不给审阅者看制作者的自我辩解。
3. **不拿 VLM 单项视觉总分当硬门禁**：一致率不足 50%–70%，只用来发现明显问题与做 A/B 成对盲比。
4. **不直接全量引入第三方动效库或覆盖现有 15 套 DTCG 主题**：先封装 4–8 条自有 Recipe 跑通闭环，严守私有 Token 真源与许可证边界。
5. **不把“选风格/填专业 Brief”转嫁给用户**：日常默认 Agent 自主定调并只交 1 个推荐版；仅在展示页/大改版提供低门槛的“看图二选一”。

---

## 四、对现有 `UI-Design-Hub` + `agent-dev-kit` 的缺口映射

| 能力层 | 现有资产（已很强） | 当前缺口（导致“偏僵硬”） |
| :--- | :--- | :--- |
| **Token 层** | 15 预设、4 维 DTCG（palette/surface/density/typo）、OKLCH 对比度全检 | 动效只有 3 个极短时长（90/120/180ms）+ 1 条 `ease-out`，缺按用途命名的 Motion Token 与微光影 Token。 |
| **门禁层** | `verify-invariants.mjs`（I1–I8 / V01–V06）+ `finish_batch.py` 自动拦截 | 所有页面一视同仁按“后台态”拦截，缺少 Surface 档位分级与“Floor / Reflex（可豁免）/ Finish”分层。 |
| **资产层** | 100 术语 Craft Lab 展厅 + `UI_VOCABULARY.md` 词表 | 术语停留在展厅 Demo 与文字说明，未沉淀为可跨项目导出的标准 Recipe 原语包（带状态与回退）。 |
| **派单与审阅层** | `pm-dispatch` v3 + `review-gate` v3（两轮熔断、最多 3 条阻塞） | 缺“唯一视觉主角 + 表面档位”自主定调步骤、缺“真实浏览器截图/录屏 + 新上下文视觉盲审”闭环、缺胜例/口味沉淀。 |
