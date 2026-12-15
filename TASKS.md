# TASKS.md — UI-Design-Hub 任务账本

> 当前进度：**M0 & M1 已全部 VERIFIED** · 进行中：**M2 `TASK-004` Craft Lab（9 大类 · 100 术语交互视觉实验室 + 配方拼装器 + 高级 Bento 样板页 + `@fontsource` Web 字体）**
> 权威规范：`docs/rfc/RFC-FINAL.md`、`docs/rfc/RFC-CLAUDE-DESIGN.md`、`docs/rfc/RFC-CODEX-ENGINEERING.md`

---

## TASK-001：四维 DTCG Token 源、15 套基准预设与 `hub.mjs` 编译/导出引擎
- **Status**: `VERIFIED`
- **Owner**: Codex (`GPT-6.3 Astra @ High`, `[ARCH/HARD]`)
- **Commit**: `0910b84` (merged to `main`)
- **Changed Files**: `package.json`, `tokens/**`, `registry/token-registry.json`, `registry/compat-rules.json`, `presets/*.preset.json`, `templates/theme.css`, `templates/DESIGN.md.tmpl`, `scripts/hub.mjs`, `tests/hub.test.mjs`
- **Smoke Test Result**: `node --test tests/hub.test.mjs` 10/10 PASS；1080 组合剪枝得 794 有效组合（light）；15 套基准预设两两距离 ≥2；840 项 WCAG 2.2 对比度全过（常规最低 4.67:1，`signal` 最低 7.48:1）；`hub.mjs build` 产出 `dist/showroom-themes.css` 与 `dist/catalog.json`。

---

## TASK-002：多模型防漂移校验器 `verify-invariants.mjs` 与 Agent 接入片段
- **Status**: `VERIFIED`
- **Owner**: Claude Code (`Opus 5.5 @ Medium`, `[IMPL/STD]`)
- **Commit**: `7fea737` (merged to `main`) + cross-task alignment fix (`--shade-ink/soft/clear` in `BUILTIN_REGISTRY`)
- **Changed Files**: `scripts/verify-invariants.mjs`, `templates/agent-snippets/claude-md.snippet.md`, `templates/agent-snippets/agents-md.snippet.md`, `templates/agent-snippets/gemini-md.snippet.md`, `tests/verify-invariants.test.mjs`, `tests/fixtures/verify/**`
- **Smoke Test Result**: `node --test tests/verify-invariants.test.mjs` 40/40 PASS（12 套件）；跨任务 E2E 联调 `hub.mjs export`（`READ-04` / `A11Y-13` / `DATA-11`）→ `verify-invariants.mjs` 全部 `errors=0 warnings=0 exit 0`。

---

## TASK-003：Style Showroom 选品画廊（15 套预设 + 四维自定义 + 对比/盲选 + 导出 + Cloudflare Pages 就绪）
- **Status**: `VERIFIED`
- **Owner**: Claude Code (`Opus 5.5 @ High`, `[ARCH/HARD]`)
- **Commit**: `dd9cd33` (merged to `main@2c99cf6`) + root `.nvmrc` (`24`)
- **Changed Files**: `package.json`, `showroom/**` (52 files), `.nvmrc`
- **Smoke Test Result**: `hub.mjs build` PASS；`showroom` `tsc --noEmit` 0 错误；Vitest 35/35 PASS（含浏览器导出与 CLI 逐字节一致）；`npm run build:pages` 213ms 产出 `showroom/dist/`（含 `_redirects`、`index.html`、`frame.html`）；M0 `npm test` 50/50 PASS；桌面 1440/768/390、分屏、4 宫格对比、15→8→4→3 盲选及手机 375 底部抽屉（触控 ≥44px）实测 0 控制台报错，换肤 6.5 ms。

---

## TASK-004：Craft Lab 100 术语交互视觉实验室 + 配方拼装器 + 高级 Bento 样板页 + Web 字体
- **Status**: `IN_PROGRESS`
- **Owner**: Claude Code (`Opus 5.5`, `ultracode` / `xhigh` Dynamic Workflow, `[ARCH/HARD]`)
- **Worktree**: `.worktrees/TASK-004`
- **Allowed Paths**:
  - `showroom/**`
- **Acceptance Criteria**:
  1. 在 `showroom/` 新增主模式 **「Craft Lab（100 术语实验室）」**（桌面顶栏与手机底栏均可切换，同步 URL `?view=craft`，快捷键 `L`），完整收录 **9 大类 · 精确 100 个 Vibe Coding 视觉与交互术语**（原图 85 项 + 15 项 2026 补强：1 视觉风格 11、2 光影与纹理 13、3 动画 13、4 鼠标交互 10、5 滚动 10、6 字体排印 10、7 布局 11、8 UX 模式 14、9 AI 原生 UX 8）。
  2. **100 个术语全部为真实可交互 Live Demo 卡片**（禁止死图片、禁止空壳占位、禁止同类复用敷衍），支持按分类/场景标签（`通用产品`/`展示官网`/`AI 原生`/`游戏手感`）与中英文关键词实时搜索；每个 Demo 联动当前选中的四维主题色板与深浅色，含中英文标准术语、一句话原理、可执行参数与忌用提示、单条精准 Prompt 复制与 `+ 加入配方`。
  3. 完整实现 **「配方拼装器（Recipe Builder）」**（支持增删术语、防光污染克制检测与风格冲突提醒、持久化 `localStorage`），并一键导出：① 可直接粘贴给 Coding Agent 的**高精准中英双语 Vibe Coding Prompt**（含当前主题四维 + 所选术语可执行参数 + 克制边界）；② 融合进现有导出抽屉的 **`DESIGN.md`「§高级质感与交互配方」章节**。
  4. 新增第 5 套标杆业务样板页 **`bento`（「高级 Bento 展示台」）**：综合运用便当网格、镜面顶边高光、聚光灯卡片、边框流光、点阵底纹、数字递增动画与 `⌘K` 命令面板演示，作为主题选品的高级感标杆页（默认仍保留 `dashboard`/`states`/`form`/`reading` 全部可用）。
  5. 批准并接入精选开源 Web 字体（`@fontsource/inter`、`@fontsource/ibm-plex-sans`、`@fontsource/source-serif-4`、`@fontsource/jetbrains-mono`、`@fontsource/space-grotesk` 等拉丁字族；中文继续系统字体栈或按需加载开源字库，保证 Cloudflare Pages 构建体积合理、不拖垮首屏），明显拉开 6 种 Typography 的视觉区分度。
  6. 验收通过：`npm --prefix showroom run typecheck` 0 错误、`npm --prefix showroom test`（含 100 术语完整性、分类计数、配方防冲突与 Prompt 导出单测）全绿、`npm run build:pages` 0 报错且产物完整、`npm test` 50/50 仍全绿、浏览器桌面+手机实测 0 控制台错误。
- **Changed Files**: *(待执行完毕回填)*
- **Smoke Test Result**: *(待执行完毕回填)*
