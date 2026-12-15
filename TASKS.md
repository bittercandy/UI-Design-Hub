# TASKS.md — UI-Design-Hub 任务账本

> 里程碑：M0（四维 Token 引擎 + 15 套基准预设 + 多模型防漂移门禁）
> 权威规范：`docs/rfc/RFC-FINAL.md`、`docs/rfc/RFC-CLAUDE-DESIGN.md`、`docs/rfc/RFC-CODEX-ENGINEERING.md`

---

## TASK-001：四维 DTCG Token 源、15 套基准预设与 `hub.mjs` 编译/导出引擎
- **Status**: `IN_PROGRESS`
- **Owner**: Codex (`GPT-6.3 Astra @ High`, `[ARCH/HARD]`)
- **Worktree**: `.worktrees/TASK-001`
- **Allowed Paths**:
  - `package.json`
  - `tokens/**`
  - `registry/**`
  - `presets/**`
  - `templates/theme.css`
  - `templates/DESIGN.md.tmpl`
  - `scripts/hub.mjs`
  - `tests/hub.test.mjs`
- **Acceptance Criteria**:
  1. 完整创建 4 维 DTCG 2025.10 源：`base.tokens.json`、`resolver.json`、10 套 Palette（每套含 `.light.tokens.json` 与 `.dark.tokens.json`，语义键 100% 对称）、6 套 Surface、3 套 Density、6 套 Typography。
  2. 完整创建 `registry/token-registry.json`（含 `owner`、DTCG 路径、CSS 变量名、对比度校验对清单）与 `registry/compat-rules.json`（R1–R4 剪枝规则），以及 15 套基准预设 `presets/<ID>.preset.json`（`GOV-01` ~ `PRO-15`）。
  3. 完整创建 `templates/theme.css`（Tailwind v4 `@theme inline` 映射）与 `templates/DESIGN.md.tmpl`（≤250 行多模型防漂移模板）。
  4. 零依赖 Node ESM 实现 `scripts/hub.mjs`，支持：
     - `node scripts/hub.mjs combos --valid [--json]`：计算合法四维组合数（≥100，约 780）并校验 15 套预设任意两套 ≥2 维度不同。
     - `node scripts/hub.mjs build`：生成 `dist/showroom-themes.css`（按 `[data-palette="..."]`、`[data-surface="..."]`、`[data-density="..."]`、`[data-typo="..."]` 及 `.dark` 作用域拆分，供 M1 Showroom 毫秒级切换）与 `dist/catalog.json`（供 Showroom 加载全部预设、维度元数据与剪枝规则）。
     - `node scripts/hub.mjs export --preset <ID> [--palette ...] [--surface ...] [--density ...] [--typography ...] [--mode light|dark] --to <dir>`：导出 `tokens.css`、`theme.css`、`tokens.json`（含旧 `visual/templates/tokens.json` 兼容映射）、`DESIGN.md`、`hub-lock.json`（含 sha256）。
  5. `node --test tests/hub.test.mjs` 全绿，实测全部 10 套 Palette 在 light/dark 下的核心前景色/背景色 WCAG 对比度（常规 ≥4.5:1，大字 ≥3:1，`signal` ≥7:1）全部通过。
- **Changed Files**: *(待执行完毕回填)*
- **Smoke Test Result**: *(待执行完毕回填)*

---

## TASK-002：多模型防漂移校验器 `verify-invariants.mjs` 与 Agent 接入片段
- **Status**: `IN_PROGRESS`
- **Owner**: Claude Code (`Opus 5.5 @ Medium`, `[IMPL/STD]`)
- **Worktree**: `.worktrees/TASK-002`
- **Allowed Paths**:
  - `scripts/verify-invariants.mjs`
  - `templates/agent-snippets/**`
  - `tests/verify-invariants.test.mjs`
  - `tests/fixtures/verify/**`
- **Acceptance Criteria**:
  1. 零依赖 Node ESM 实现 `scripts/verify-invariants.mjs`（仅用 Node 内置模块），支持 `--target <dir>`、`--files <f1,f2>`、`--files-from -`（stdin JSON，兼容后续 `finish_batch.py` 接入）、`--json`，违规输出截断前 50 条，退出码 `0` 通过 / `1` 违规 / `2` 环境或参数错误。
  2. 合并实现 Claude RFC §7–§8（I1–I8）与 Codex RFC §5.1（V01–V06）确定性规则：
     - I1 锁完整性：`tokens.css` / `theme.css` sha256 与 `hub-lock.json` 一致（防篡改）。
     - I2/V01/V02：拦截组件/样式中的裸色值（`#hex`、`rgb()`、`hsl()`、`oklch()`）、Tailwind 原生调色板类（`bg-slate-500` 等）、任意值（`bg-[#fff]`、`text-[13px]`、`p-[7px]`、`font-['...']`）；正确豁免注释、`url(#id)`、选择器 `#id`、`currentColor`/`transparent`。
     - I3：拦截组件中 `dark:` 配颜色、内联 `style` 视觉硬编码。
     - I4/V04：拦截未登记的 CSS 自定义属性或业务代码重定义受管变量。
     - I5：检查 `package.json` 禁止引入黑名单二套 UI/图标库（`antd`、`@mui/*`、`react-icons`、`@heroicons/*`）。
     - I6/V05：解析 `tokens.css` 中的 `oklch()` / `#hex` 计算前景/背景 WCAG 2.2 精确对比度（正文 ≥4.5:1，`signal` ≥7:1），能精准拦截暗色底 `#1C1815` 配 `#6E655B`（3.09:1）这类反例。
     - I7/V03：读取 `hub-lock.json` 中的 `surface` 维度，对非 `glass` 拦截 `backdrop-blur`，对 `flat` 拦截阴影类，并拦截未批准渐变/阴影。
     - 警告级（不阻断退出码但输出到报告）：`bg-accent` 非 hover/state 误用、`bg-gradient`/`bg-clip-text`、Emoji 图标、`animate-` 循环动画、Lorem ipsum。
  3. 编写 `templates/agent-snippets/`（`claude-md.snippet.md`、`agents-md.snippet.md`、`gemini-md.snippet.md`），提供各客户端开箱即用的引用片段。
  4. 编写 `tests/verify-invariants.test.mjs` 与 `tests/fixtures/verify/` 正反样例 ≥20 条，`node --test tests/verify-invariants.test.mjs` 全绿。
- **Changed Files**: *(待执行完毕回填)*
- **Smoke Test Result**: *(待执行完毕回填)*
