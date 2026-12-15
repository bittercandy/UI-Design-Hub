# TASKS.md — UI-Design-Hub 任务账本

> 当前进度：**M0 & M1 已全部 VERIFIED** · 下一步：**公开仓库推送 + Cloudflare Pages 上线 / M2（Web 字体、冷层同步与 `finish_batch.py` 门禁挂载）**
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
