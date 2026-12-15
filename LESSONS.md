# LESSONS.md — 跨项目多 Agent 实战避坑库（Lessons-as-Code）

> 原则：每次实战踩出的通用工程坑，不能只停留在单个项目的 `HANDOFF.md`，必须沉淀到本文件并通过 `sync_project.sh` 同步给所有项目，防止换新项目重复踩坑。

## 1. 入库与状态机
- **`Changed Files` 禁用花括号与中文顿号**：写 `a/{x,y}.ts` 或用 `、` 分隔曾导致旧版 `finish_batch.py` 漏暂存代码却把卡片标为 `DONE`。现已双保险：① 派单强制英文逗号逐个列完整路径；② `finish_batch.py` v2.0 自动展开并增加未入库脏文件阻断护栏。
- **宿主机工具链 PATH 差异**：沙箱环境常无 `pnpm` / 真实端口权限，全量测试与提交统一由用户宿主机执行 `python3 scripts/finish_batch.py`。

## 2. 客户端提示词防坑
- **Claude Code 单线执行禁用误触发词**：在 Claude Code 提示词中哪怕写 `OFF` 也会命中关键字检测，单线任务一律只写 `单线执行`。
- **Antigravity 单模型 vs 蜂群必须分模板**：日常单页/组件优先 `Direct: Gemini 4 Carbon @ Medium`（快且省 `Neon` 额度）；多模块并行再用 `Orchestrator → Neon`，且必须声明“子 Agent 文件完全互斥、仅主控修改 `TASKS.md` 与提交”。
- **Codex 沙箱隔离与高韧性红线**：`GPT-6.3 Astra` 遇阻韧性极强，提示词须显式写死“严禁绕过 `Allowed Paths` 强改范围外文件、严禁 `git commit`、严禁绑真实端口”。

## 3. Monorepo 与脚手架
- **建包脚手架白名单**：初始化 Monorepo 子包时，须把各包 `src/index.ts` 占位入口一并写入 `Allowed Paths`，避免触发非预期越界。
- **渲染包测试与构建隔离**：给渲染/UI 包补 Node Mock 单测时，应拆分 `tsconfig.build.json` 排除 `test/**`，确保测试文件不进入发布构建产物。

## 4. 视觉与 UI 资产
- **Preview-First 先出 `review.html`**：任何新界面或改版前，必须先交付零依赖静态预览页（含桌面/手机/深浅色与 Anti-slop 约束）经人类确认，再动业务代码。
- **2D 透明素材防白边与图集串色**：缩放前须预乘 Alpha；图集每边留 2px extrude + 2px padding；无损 WebP 必须加 `cwebp -lossless -exact` 保留完全透明像素的原始 RGB。
- **先试点再批量**：游戏多物件贴图先做 3 件代表物（单格/细长/异形）跑通全管线并过审，再批量生成其余资产。

## 5. 方案调研与防失忆
- **方案先联网同步**：起草架构、工具链、UI/美术或新项目方案前，默认先联网检索最新开源方案与稳定规范再输出。
- **里程碑切对话与标题提示**：每完成 1 个里程碑立即更新 `HANDOFF.md`（≤50 行）并弹出 `[建议切换新 Task 对话]`；新对话开局首行与收工/切对话末尾均主动给出 `<项目名称> · <里程碑> <阶段主题>` 格式的对话标题，避免漏改标题或遗忘进度。
