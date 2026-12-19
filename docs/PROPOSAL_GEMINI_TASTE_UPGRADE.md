# 提升 Agent 自主前端审美能力落地改造方案（猫猫 Gemini 版）

> **编制日期**：2026-12-19  
> **依据文档**：[`SUMMARY_AGENT_FRONTEND_TASTE_2026.md`](./SUMMARY_AGENT_FRONTEND_TASTE_2026.md)  
> **设计原则**：**零前端门槛给用户**（你只说业务目标，日常默认拿最优推荐版，展示页才看图二选一）；**极简不臃肿**（寄生现有四步流，0 新增常驻规则膨胀、0 新增人工步骤）；**先跑通最小闭环验证，再扩建资产库**；**完全兼容现有 `UI-Design-Hub`（358/358 测试）与 `agent-dev-kit` 多模型工作流**。

---

## 零、防臃肿红线与多模型工作流轻量融合

针对当前多端协作体系（`pm-dispatch` → Codex / Claude Code / Antigravity / DeepSeek 并行施工 → 宿主 `finish_batch.py` → `review-gate` 两轮熔断），设定 **4 条防臃肿硬边界**：

1. **`AGENTS.md` 零膨胀（按需加载）**：常驻 `AGENTS.md` 最多只增 2 行指针；所有审美决策树、大白话映射和视觉挑刺清单放在独立 Skill 中，**仅在任务涉及前端 UI 时加载**，后端/核心逻辑任务保持 0 额外 token 消耗。
2. **不新增角色、不新增状态机、不新增人工步骤**：完全沿用现有 `TODO → IN_PROGRESS → READY_TO_COMMIT → DONE → VERIFIED` 状态机与两轮熔断制。
3. **适配 Codex / DeepSeek 沙盒限制（宿主统一采证）**：Codex 与 DeepSeek 沙盒内不绑真实 TCP 端口；浏览器截图与短录屏统一挂在**宿主机 `finish_batch.py` 可选钩子**（或由 Claude Code / Antigravity 在宿主机执行）生成静态产物，审阅端直接读图盲评，避免多端环境打架。
4. **按档位触发（Fast-Path 保速）**：
   - `ops` 后台 / 小改动：走现有极速通道，**不出多方案、不录屏、不加审阅轮次**，只靠升级后的 Token/Recipe 自动提手感。
   - 仅 `showcase` 展示页或重大界面改版：才开启“先看 2 版方向 + 1 轮视觉自评闭环”。
   - **P0 不起新常驻 MCP / 不接外部收费服务 / 不建大组件库**，先用本地 JSON 索引 + 4 个轻原语跑通闭环。

---

## 一、核心架构图：从“静态防漂移”升级为“自主审美闭环”

```text
[你：一句话业务目标（无需任何前端术语）]
          │
          ▼
① 自主定调层（agent-dev-kit · Design Director）
   - 自动判定 Surface 档位：ops（后台）| editor（效率/创作）| showcase（展示/官网）
   - 自动按「主题信号/否决表」选定 1 套预设（并写明为何不选亚军）
   - 锁定本页「唯一视觉主角（Focal Point）」+ 最多 2 项受控 Recipe
   - （仅 showcase/大改版）先做 2 个不同主角的轻量候选让你看图二选一
          │
          ▼
② 受控表达层（UI-Design-Hub · Motion Token + 首批 Recipe + 分级门禁）
   - Token 补齐 Motion（按用途命名时长/曲线）与 Micro-Craft（顶部高光/环境光晕）
   - 从 hub 导出受控 Recipe 原语至 components/craft/，禁止临场手搓缩水版
   - verify-invariants.mjs 升级为三层：Floor（硬拦）| Reflex（AI 惯性，可写理由豁免）| Finish（提示）
          │
          ▼
③ 独立视觉自评闭环（review-gate v4 · 新上下文 Critic，严格 ≤ 2 轮）
   - 写者交付 R0 + 1440/390 双视口截图 + 主交互原速短录屏（含 30%/70% 中途反向触发）
   - 独立新上下文审阅（如 Codex 只读盲审）：先说第一眼落点，再给 ≤ 3 条可定位修改
   - 改后同条件重测 + A/B 盲比（交换顺序）：有可见提升才保留，否则自动回退最佳合格版
          │
          ▼
④ 极简人类验收与口味记忆（taste-profile.md + exemplars/）
   - 日常直接交「推荐版 + 1 句理由 + 实景预览链接」
   - 你随口说的“太挤了 / 像模板 / 生硬”由 Agent 翻译成内部调档
   - 每次你点头或否决的案例自动沉淀为正反例，越用越懂你的审美
```

---

## 二、分阶段落地方案（P0 → P1 → P2）

### P0：最小可行闭环（1–2 天，优先验证“有没有真变灵动”）

目标：**不推翻任何现有架构**，先改通“自主定调 + 首批 4 个手感原语 + 浏览器视觉自评闭环”，并用 **2 个真实页面**做前后对照试点。

#### P0.1 在 `UI-Design-Hub` 补齐“主题自动路由卡”与“Motion/Craft 基础 Token”
- **改动文件 1**：`UI-Design-Hub/presets/*.preset.json`（或新增 `registry/preset-routing.json`）
  - 为现有 15 套预设各补 3 个字段：`signals`（适用业务/受众信号）、`vetoes`（绝对不适用的否决门）、`defaultMode`（默认对应 `ops / editor / showcase`）。
  - 效果：**以后你不用自己挑 `GOV-01` 还是 `CRE-10`**，Agent 按你的业务描述自己打分选出唯一预设，并在工作记录里写清“选 A 不选 B 的原因”。
- **改动文件 2**：`UI-Design-Hub/tokens/base.tokens.json` + `registry/token-registry.json`
  - 保留现有 `hover(120ms) / press(90ms) / enter(180ms)` 不变（零破坏），新增按用途命名的 Motion Token：
    - `--motion-feedback`: `120ms`（按钮按压/开关）
    - `--motion-state`: `200ms`（Tab 切换/筛选/折叠）
    - `--motion-overlay-in`: `240ms` / `--motion-overlay-out`: `180ms`（退场比入场快 ~20%）
    - `--motion-reveal`: `380ms` / `--motion-stagger`: `45ms`（展示页单组入场编排）
    - `--ease-emphasized`: `cubic-bezier(0.22, 1, 0.36, 1)`（丝滑减速入场）
    - `--ease-spring`: 预计算 CSS `linear()` 轻回弹曲线（克制过冲，禁止廉价大幅弹跳）
    - `--craft-rim-highlight`（顶部 1px 内高光，暗色玻璃/卡片质感核心）

#### P0.2 从 Craft Lab 晋升首批 **4 个高杠杆 Recipe 原语**（先不做大库）
- **新增目录**：`UI-Design-Hub/recipes/`（带 `recipes/index.json`，对齐 shadcn `registry-item` 核心字段：`id / version / scopes / tokenRefs / fallbacks / files`）
- **首批只做 4 个最提“灵动感”的原语**（全部消费语义 Token、支持键盘/触屏、`prefers-reduced-motion` 自动降级）：
  1. `tactile-press`：按压微缩回弹（`active:scale-[0.98]` + 键盘触发同步反馈，杜绝“死按钮”）。
  2. `sliding-indicator`：Tab / 导航 / 分段控制器的平滑共享滑块过渡（消灭 `CRE-10` / `DATA-11` 切页硬切感）。
  3. `anchored-popover`：从触发点锚定开合、支持 30%/70% 中途反向打断、带焦点回归与 `Esc` 关闭的浮层/抽屉。
  4. `hero-reveal-rim`（限 `showcase` / `editor` 焦点区）：一次性分段入场（stagger）+ 顶部 1px 镜面高光与极淡局部掠光（触屏与 `reduced-motion` 自动退化为静态高亮）。
- **导出方式**：给 `scripts/hub.mjs export` 增加可选参数 `--mode <ops|editor|showcase> --recipes <id1,id2>`，把选中的 Recipe 拷贝到目标项目 `src/components/craft/` 并写入 `hub-lock.json`。

#### P0.3 升级 `verify-invariants.mjs` 为“三层分权门禁”
- **改动文件**：`UI-Design-Hub/scripts/verify-invariants.mjs`
  - **Floor（硬阻断，exit 1）**：继续严格守住 I1–I8（Token 完整性、对比度、零硬编码色值、黑名单库），并新增两条动效底线：禁止 `transition: all`；凡写 `@keyframes` 或动画原语必须存在 `prefers-reduced-motion` 处理。
  - **受控放行**：`src/components/craft/`（由 `hub.mjs` 导出并登记在 `hub-lock.json` 的哈希白名单内）豁免局部渐变/高光/关键帧拦截，防止“自己导出的原语被自己门禁拦死”。
  - **Reflex（AI 惯性套路，默认 warning / 可写理由豁免）**：按 `hub-lock.json` 里的 `mode` 区分——`ops` 档严控动画与渐变；`showcase` 档允许在声明的签名文件中使用 1–2 个受控 Showpiece Recipe，同时警告“处处 hover 放大 / 全页等宽卡片堆砌”。

#### P0.4 升级 `agent-dev-kit`：派单“主角声明” + 审阅“独立视觉自评闭环”
- **改动文件 1**：`agent-dev-kit/skills/pm-dispatch/SKILL.md`
  - 新增 **自主定调模板（由 PM/写者自动填写，用户无需填写）**：
    - `Surface Mode`: `ops | editor | showcase`
    - `唯一视觉主角（Focal Point）`: 一句话说明首屏第一眼落点与核心动作
    - `视觉退让区`: 明确哪些区块必须保持安静
    - `预设选择理由`: 选 X 不选 Y 的原因
    - `Recipe 配方`: ≤ 2 个（如 `[sliding-indicator, tactile-press]`）
  - 针对 `showcase` 页面增加规则：**先只做 Hero / 2 个不同主角的轻量预览 → 截图/预览确认方向 → 再铺全页**。
- **改动文件 2**：`agent-dev-kit/skills/review-gate/SKILL.md`（升级至 v4）
  - 完美复用现有**“两轮熔断制”**与**“最多 3 条阻塞项”**，为前端 UI 任务增加 **视觉自评子流程（Visual Critique Pass）**：
    1. **独立新上下文审阅**（例如 Claude 写代码 → Codex 另开只读对话盲审，不看制作者辩解）。
    2. **固定实证采集**：Playwright CLI 采集 `1440×900` + `390×844` 截图、`0 console error`、横向溢出检测、以及主交互原速短录屏/状态帧（含动画中途反向触发）。
    3. **先描述再挑刺**：审阅者必须先写“第一眼看到什么、下一步动作是什么”，再按 **Floor（必改）→ Reflex（AI 惯性）→ 主角层级与留白节奏 → 交互连续性** 输出 **最多 3 条带视口/位置定位的高杠杆修改**。
    4. **成对盲比 + 最佳版本回退**：写者修完 R1 后同条件复测，审阅者将 R1 与 R0 并排盲比（交换顺序复核）；**有明确可见提升才留 R1，否则回退 R0**；最多 2 轮强制收敛。

---

### P1：面向非前端用户的“大白话调优 + 口味记忆”（P0 试点通过后再做）

1. **大白话翻译表（内置于 `agent-dev-kit/visual/PLAIN_FEEDBACK_MAP.md`）**  
   你不需要学任何前端词，以后直接说日常感受，Agent 自动映射：
   - “太挤了 / 看着累” → 拉开组间距、合并非独立操作卡片、收紧首屏信息权重
   - “太死板 / 像模板” → 保留色板，换一个能体现业务特点的首屏主角 + 注入 `sliding-indicator` / `hero-reveal-rim`
   - “太花了 / 晃眼” → 降档（`showcase → editor`）、移除装饰光效、收窄主色面积
   - “弹出来很生硬” → 切换为 `anchored-popover`（锚定来源 + 可打断退场）
   - “这个感觉对，以后按这个来” → 写入项目/全局 `taste-profile.md` 与 `exemplars/`

2. **正反例资产库（`UI-Design-Hub/exemplars/` + `taste-profile.md`）**
   - 每次你点赞或否决的页面截图 + 一句话原话 + 使用的 `preset/recipes` 沉淀下来。
   - 下次做同类页面时，Agent 先读 `taste-profile.md` 和同类胜例，默认审美自动向你的偏好收敛。

3. **扩充 Recipe 库至 10–12 个高频原语 + 标杆展厅升级**
   - 把 `UI-Design-Hub` 展厅里的 `CRE-10.tsx`（陶土杂志）和 `DATA-11.tsx`（深海指挥舱）用新 Motion Token + Recipe 升级为“动态标杆样例”，让 Agent 写同类页面时有最高完成度的活代码可抄。

---

## 三、P2（按需演进，不提前过度建设）

- **私有 shadcn MCP（只读）**：等 Claude Code、Codex、Gemini CLI 都稳定高频消费 `recipes/index.json` 后，再包一层轻量只读 MCP（`search / get / preview`），默认不自动改仓。
- **外部高审美参考锚点**：展示页按需接 `uiscanner` / `design-dna`（仅抽结构与动效节奏，映射到自家预设，严禁直抄色值与素材）；App 流程页按需评估 Mobbin MCP。

---

## 四、首轮 2 页对照试点设计（验证方案是否真有效）

不一口气大改所有项目，先用 **2 个页面** 跑一次严格对照试验：
1. **后台页（`ops` 档）**：选一个脱敏的案件/业务列表与详情抽屉页（验证：信息层级更清晰、按钮与抽屉反馈丝滑可打断、不花哨、主流程零退化）。
2. **展示页（`showcase` 档）**：选 `UI-Design-Hub` 的 `CRE-10` 或 `DATA-11` 做一次“旧流程 vs 新流程”对照（验证：不让你提任何专业美术要求，Agent 自己能不能做出让你一眼觉得“活了、高级了”的版本）。

**试点验收标准（非前端视角）**：
- 硬门禁 0 倒退：`verify-invariants` 0 error、键盘/390px 窄屏/`reduced-motion` 全部通过。
- 自主度达标：全过程**零次**要求你解释 CSS/动效/术语。
- 盲选胜率：把改造前（R0）与 Agent 自主闭环精修后（R1/R2）去掉标签并排给你看，你能一眼选出新版本且确实觉得更灵动、更耐看。

---

## 五、给 Codex 的并行审阅 / 出方案建议分工

建议把 [`SUMMARY_AGENT_FRONTEND_TASTE_2026.md`](./SUMMARY_AGENT_FRONTEND_TASTE_2026.md) 直接交给 Codex，让它独立出一份 `PROPOSAL_CODEX_TASTE_UPGRADE.md`（重点挑战工程实现、脚本边界、Playwright 自动化成本与非 React 栈兼容性），然后我们把**猫猫方案**和**Codex 方案**合并成最终 `RFC`，直接开工 P0！
