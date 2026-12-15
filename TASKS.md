# TASKS.md — UI-Design-Hub 任务账本

> 当前进度：**M0 已全部 VERIFIED** · 下一步：**M1 Style Showroom（选品画廊 + Cloudflare Pages 部署配置）**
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
