# TASKS.md — UI-Design-Hub 任务账本

> 当前进度：**M0、M1 & M2 Craft Lab（`TASK-001` ~ `TASK-004`）已全部 VERIFIED** · 下一步：**推公开 GitHub 仓库 + Cloudflare Pages 上线 / M3（Google Drive 冷层同步与 `finish_batch.py` 门禁挂载）**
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
- **Smoke Test Result**: `hub.mjs build` PASS；`showroom` `tsc --noEmit` 0 错误；Vitest 35/35 PASS；`npm run build:pages` 产出 `showroom/dist/`；M0 `npm test` 50/50 PASS。

---

## TASK-004：Craft Lab 100 术语交互视觉实验室 + 配方拼装器 + 高级 Bento 样板页 + Web 字体
- **Status**: `VERIFIED`
- **Owner**: Claude Code (`Opus 5.5 @ High + ultracode`, `[ARCH/HARD]`)
- **Commit**: `dd04c8a` (merged to `main@feab38d`, 46 files / +11,309 lines)
- **Changed Files**: `showroom/package.json`, `showroom/package-lock.json`, `showroom/src/craft/**` (9 分类词条与真实交互 Demo + `CraftLab.tsx` + `recipe.ts`), `showroom/src/samples/Bento.tsx`, `showroom/src/styles/craft.css`, `showroom/src/styles/fonts.css`, `showroom/src/styles/index.css`, `showroom/src/shell/{App,TopBar,ExportDrawer}.tsx`, `showroom/src/frame/main.tsx`, `showroom/src/lib/{url,exporters}.ts`, `showroom/tests/craft.test.ts`
- **Smoke Test Result**: `tsc --noEmit` 0 错误；Vitest **51/51 PASS**（5 套件，含 16 项 Craft Lab 完整性/冲突/配方导出测试 + 原有 35 项全绿）；`npm run build:pages` 446ms 产出 `showroom/dist`（1.7 MB，含 5 套 `@fontsource` 拉丁字体与按需分包 `CraftLab.js` 88 KB gzip）；M0 `npm test` **50/50 PASS**（合计 **101/101 PASS**）。
