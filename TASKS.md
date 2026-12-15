# TASKS.md — UI-Design-Hub 任务账本

> 当前进度：**M0 已全部 VERIFIED** · 进行中：**M1 Style Showroom（选品画廊 + Cloudflare Pages 部署配置）**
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
- **Status**: `IN_PROGRESS`
- **Owner**: Claude Code (`Opus 5.5 @ High`, `[ARCH/HARD]`, 单线执行)
- **Worktree**: `.worktrees/TASK-003`
- **Allowed Paths**:
  - `showroom/**`
  - `package.json`（仅允许补充 `showroom:dev`、`showroom:build`、`build:pages` 等脚本，不得破坏既有 M0 脚本）
- **Acceptance Criteria**:
  1. 在 `showroom/` 下搭建 Vite + React + TypeScript + Tailwind CSS v4 应用，直接消费 `node scripts/hub.mjs build` 生成的 `dist/showroom-themes.css` 与 `dist/catalog.json`（在 `showroom` 构建前自动确保 `dist/` 已生成或通过 Vite 别名/同步脚本引入），不得硬编码重复色板数据。
  2. 完整落地 15 套基准预设胶囊条 + 四维实时旋钮（Palette × Surface × Density × Typography）+ R1–R4 剪枝置灰提示 + 实时状态/维度差自检 + 🎲随机合法组合 + 收藏草稿到 `localStorage`；切换仅改 `data-*` 与 `.dark` 属性，零重建。
  3. 完整落地 4 套固定中文合成业务样板页（`dashboard`、`states`、`form`、`reading`，禁止 Lorem ipsum），桌面端支持真实宽度视口预览（`1440 / 768 / 390`）与浅色/深色/左右分屏，手机端（`<768px`）支持底部抽屉调四维与 ≥44px 触控区。
  4. 完整落地 2/4 宫格对比模式、匿名盲选淘汰赛（评分、快捷标签、淘汰轮、揭晓与导出 `shortlist.json`）、键盘快捷键（`←/→`、`D`、`V`、`B`、`C`、`E`、`R`）与 URL 即状态。
  5. 完整落地一键导出抽屉（实时预览并复制/下载 `DESIGN.md`、`tokens.css`、`tokens.json`、`hub-lock.json` 与 `node scripts/hub.mjs export ...` CLI 命令）。
  6. 完整配置 Cloudflare Pages 部署：`showroom/public/_redirects`（`/* /index.html 200`）与根目录 `npm run build:pages`（先 `hub.mjs build` 再产出 `showroom/dist`）。
  7. 验收通过：`tsc --noEmit` 0 错误、`vitest run` 核心逻辑单测全绿、`npm run build:pages` 0 报错产出 `showroom/dist`，且根目录 `npm test` 50/50 仍全绿。
- **Changed Files**: *(待执行完毕回填)*
- **Smoke Test Result**: *(待执行完毕回填)*
