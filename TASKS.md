# TASKS.md — UI-Design-Hub 任务账本

> 当前进度：**M0–M3 + Master-Detail + P0 审美试点 + P1 跨框架原语（`TASK-001` ~ `TASK-017`）已全部 VERIFIED（103 Node + 298 Vitest 全绿）；当前进入 P2 热门与经典组件/区块选品库**
> 权威规范：`docs/rfc/RFC-FINAL.md`、`docs/rfc/RFC-CLAUDE-DESIGN.md`、`docs/rfc/RFC-CODEX-ENGINEERING.md`、`docs/P2_COMPONENTS_PLAN.md`

---

## TASK-001：四维 DTCG Token 源、15 套基准预设与 `hub.mjs` 编译/导出引擎
- **Status**: `VERIFIED`
- **Owner**: Codex (`GPT-6.3 Astra @ High`, `[ARCH/HARD]`)
- **Commit**: `0910b84` (merged to `main`)

## TASK-002：多模型防漂移校验器 `verify-invariants.mjs` 与 Agent 接入片段
- **Status**: `VERIFIED`
- **Owner**: Claude Code (`Opus 5.5 @ Medium`, `[IMPL/STD]`)
- **Commit**: `7fea737` (merged to `main`)

## TASK-003：Style Showroom 选品画廊（15 套预设 + 四维自定义 + 对比/盲选 + 导出 + Cloudflare Pages 就绪）
- **Status**: `VERIFIED`
- **Owner**: Claude Code (`Opus 5.5 @ High`, `[ARCH/HARD]`)
- **Commit**: `dd9cd33` (merged to `main@2c99cf6`) + root `.nvmrc` (`24`)

## TASK-004：Craft Lab 100 术语交互视觉实验室 + 配方拼装器 + 高级 Bento 样板页 + Web 字体
- **Status**: `VERIFIED`
- **Owner**: Claude Code (`Opus 5.5 @ High + ultracode`, `[ARCH/HARD]`)
- **Commit**: `dd04c8a` (merged to `main@feab38d`, 46 files / +11,309 lines, 101/101 tests PASS)

## TASK-005：沉浸式活体主页（首页直铺 15 套主题与 100 术语 + 悬停/点击整页实时变身）
- **Status**: `VERIFIED`
- **Owner**: Claude Code (`Opus 5.5 @ High`, `[ARCH/HARD]`)
- **Commit**: `7d97494` (merged to `main@c329b64`, 14 files / +2,504 lines, 120/120 tests PASS)

## TASK-006：修复活体主页“仰卧起坐”布局跳动与悬停震荡 Bug
- **Status**: `VERIFIED`
- **Owner**: Claude Code (`Opus 5.5 @ Medium`, `[FIX/STD]`)
- **Commit**: `83f2089` (merged to `main@0a10f17`, 7 files / +337 -42 lines, worktree `.worktrees/TASK-006` cleaned)
- **Changed Files**:
  - `showroom/src/home/{Hero.tsx,Home.tsx,TermWall.tsx,living.ts,runtime.tsx}`
  - `showroom/src/styles/living.css`
  - `showroom/tests/living.test.ts`
- **Smoke Test Result**:
  - `npm --prefix showroom run typecheck` (`tsc --noEmit`): 0 errors
  - `npm --prefix showroom test`: **83/83 PASS** (6 suites; `living.test.ts` 32 tests incl. layout-stability & infinite-animation CSS lint)
  - `npm run build:pages`: exit 0 in 363ms
  - `npm test` (M0): **50/50 PASS** → 全库 **133/133 PASS**

## TASK-007：Cloudflare Workers 生产配置锁定 + `finish_batch.py` 防漂移门禁挂载
- **Status**: `VERIFIED`
- **Owner**: PM (`Gemini 4 Neon`)
- **Commit**: `6cf4052`
- **Changed Files**:
  - `wrangler.jsonc`（`workers_dev: false` / `preview_urls: false` / SPA `single-page-application`）
  - `scripts/finish_batch.py`（同步自 `agent-dev-kit/scripts/finish_batch.py` v2.1，新增 UI Design Hub 防漂移门禁）
  - `agent-dev-kit/tests/test_finish_batch_visual_gate.py`（6/6 unittest PASS）
- **Smoke Test Result**:
  - `python3 -m unittest -v agent-dev-kit/tests/test_finish_batch_visual_gate.py`: **6/6 PASS**（无锁跳过 / 有锁干净放行 / 裸色阻断且无视 `--skip-tests` / 删锁逃逸拦截 / `warn` 旁路 / 缺校验器硬失败）
  - `npm test` (M0): **50/50 PASS**

## TASK-008：Google Drive 冷层 `manifest.json` 契约 + `rclone` 同步与离线故障注入测试
- **Status**: `VERIFIED`
- **Owner**: PM (`Gemini 4 Neon`)
- **Changed Files**:
  - `schemas/manifest.v1.schema.json`（JSON Schema Draft 2020-12 v1 契约）
  - `manifest.json`（仓库根初始 v1 冷层清单）
  - `scripts/assets.mjs`（零依赖 Node 24 ESM：`doctor`/`plan`/`pull`/`publish`/`gc`，含跨平台缓存路径、并发锁、流式 SHA-256 验算、`--immutable` 发布回读与 Drive 重名阻断）
  - `scripts/hub.mjs`、`package.json`（挂载 `hub.mjs assets` 子命令与 `npm run assets`）
  - `tests/assets.test.mjs`（本地 mock `rclone` 端到端故障注入集成测试）
- **Smoke Test Result**:
  - `npm test`: **54/54 PASS**（含 4 项冷层协议与 10 步端到端故障注入用例，中文空格路径通过）
  - `npm --prefix showroom test`: **83/83 PASS**
  - `python3 -m unittest -v agent-dev-kit/tests/test_finish_batch_visual_gate.py`: **6/6 PASS**
  - 全库合计 **143/143 PASS**

## TASK-009：补齐 Showroom 其余 2 套业务样板页（`mobile` 移动端 + `datawall` 数据大屏）
- **Status**: `VERIFIED`
- **Owner**: PM (`Gemini 4 Neon`)
- **Changed Files**:
  - `showroom/src/samples/Mobile.tsx`（移动端外勤助手：44px 触控底栏 4-Tab、胶囊筛选、完成度双卡、可勾选事项流与悬浮 FAB 底部新建抽屉）
  - `showroom/src/samples/Datawall.tsx`（多区域算力与仓网态势监控大屏：1h/6h/24h/7d 时间窗口联动、4 KPI + Sparkline、多线吞吐态势图、24 节点健康热力矩阵、可确认告警流与集群资源水位表）
  - `showroom/src/lib/url.ts`、`showroom/src/frame/main.tsx`、`showroom/src/home/Home.tsx`、`showroom/tests/url.test.ts`
- **Smoke Test Result**:
  - `npm --prefix showroom run typecheck`: 0 errors
  - `npm --prefix showroom test`: **84/84 PASS**
  - `node scripts/hub.mjs build && npm --prefix showroom run build`: exit 0 in 354ms
  - `node scripts/verify-invariants.mjs --target . --files showroom/src/samples/Mobile.tsx,showroom/src/samples/Datawall.tsx`: **PASS（0 errors, 0 warnings）**
  - `npm test`: **54/54 PASS** → 全库 **144/144 PASS**

## TASK-010A：主页宽屏自适应（1680px）+ 专属风格页壳层 `SignatureView` 与自动发现注册表
- **Status**: `VERIFIED`
- **Owner**: Codex (`GPT-6.3 Astra @ Medium`, `[IMPL/STD]`)
- **Commit**: `ea985d4` (merged to `main`)
- **Changed Files**:
  - `showroom/src/home/{Hero.tsx,Home.tsx,TermWall.tsx}`、`showroom/src/styles/living.css`（全页容器由 `1240px` 拓宽至 `1680px`，新增 15 张预设卡「专属样板 ↗」入口、顶栏与 `⌘K` 快捷入口）
  - `showroom/src/lib/url.ts`、`showroom/src/shell/{App.tsx,SignatureView.tsx}`、`showroom/src/signatures/index.ts`（`view=signature` 路由、`SignatureView` 悬浮工具条含返回/切预设/深浅色/流式与多视口 iframe/导出抽屉、`import.meta.glob('./*.tsx')` 自动发现）
  - `showroom/tests/{url.test.ts,living.test.ts}`

## TASK-010B：15 套基准预设专属风格展示页（`GOV-01` ~ `PRO-15`）
- **Status**: `VERIFIED`
- **Owner**: Claude Code (`Opus 5.5 @ High`, `[ARCH/HARD]`)
- **Commit**: `4826b72` (merged to `main@5b52d9d`)
- **Changed Files**:
  - `showroom/src/signatures/{GOV-01,PRO-02,PRO-03,READ-04,READ-05,READ-06,DESK-07,DESK-08,CRE-09,CRE-10,DATA-11,DATA-12,A11Y-13,MOB-14,PRO-15}.tsx`（15 套贴合各自视觉性格的交互式专属展示页，100% 语义 Token）
  - `showroom/tests/signatures.test.ts`（32 项覆盖率、导出形态与 SSR 冒烟测试）
- **Smoke Test Result**:
  - `npm --prefix showroom run typecheck`: 0 errors
  - `npm --prefix showroom test`: **118/118 PASS**（7 suites，含 `signatures.test.ts` 32 tests）
  - `node scripts/hub.mjs build && npm --prefix showroom run build`: exit 0（15 个专属页均独立懒加载分包）
  - `node scripts/verify-invariants.mjs`（15 个专属页 + `index.ts` + `SignatureView.tsx`）：**PASS（0 errors, 0 warnings）**
  - `npm test`: **54/54 PASS** + `agent-dev-kit` visual gate **6/6 PASS** → 全库 **178/178 PASS**

## TASK-011A / 011B / 011C & TASK-012A / 012B / 012C：9 大类 · 100 套质感术语完整交互式整页展厅
- **Status**: `VERIFIED`
- **Owners**:
  - `TASK-011A`（Codex `fcc558b`）：`?view=term&term=<id>` 路由、`TermShowcaseView` 悬浮工具条（9 大类分组快切 + `←/→` 连逛 + 深浅色 + 多视口 iframe + 复制 Prompt + 加入配方）、100 张术语卡「完整示例页」入口与 `term-pages/index.ts` 自动发现
  - `TASK-011B`（Claude Code `b37b5c4`）：第 1 类「视觉风格」11 页 + 第 7 类「布局」11 页（22 页）
  - `TASK-011C`（Codex `97bd7c0`）：第 2 类「光影与纹理」13 页 + 第 6 类「字体排印」10 页（23 页）
  - `TASK-012A`（Claude Code `6e32540`）：第 3 类「动画」13 页 + 第 5 类「滚动」10 页（23 页）
  - `TASK-012B`（Codex `b8f2d97`）：第 4 类「鼠标交互」10 页 + 第 9 类「AI 原生 UX」8 页（18 页）
  - `TASK-012C`（Claude Code `99f04ae`）：第 8 类「UX 模式」14 页（收官达成 **100/100**）
- **Smoke Test Result**:
  - `ls -1 showroom/src/term-pages/*.tsx | wc -l`: **100**（9 大类 100 项 1:1 全覆盖）
  - `node scripts/verify-invariants.mjs`（全部 100 套展厅页 + `index.ts` + `TermShowcaseView.tsx`）：**PASS（0 errors, 0 warnings, files=102）**
  - `npm --prefix showroom run typecheck`: 0 errors
  - `npm --prefix showroom test`: **272/272 PASS**（12 suites）
  - `node scripts/hub.mjs build && npm --prefix showroom run build`: exit 0 in 440ms（全部独立懒加载分包）
  - `npm test`: **54/54 PASS** + `agent-dev-kit` visual gate **6/6 PASS** → 全库 **332/332 PASS**

## TASK-013A & TASK-013B：主页全出血双栏画廊（A+B）+ 展厅悬浮胶囊与 Inspector 检查器（C）
- **Status**: `VERIFIED`
- **Owners**:
  - `TASK-013A`（Claude Code `a338b1c`）：新增 `showroom/src/home/Sidebar.tsx`（桌面端 `240px` 固定左侧目录含 `⌘K`、15 预设色卡快切、9 大类锚点角标与配方导出卡；移动端自动抽屉化）、去掉 `1680px` 硬上限铺满全屏、默认微点阵底纹与顶部主题光晕、紧凑 Bento Hero 与分区层次
  - `TASK-013B`（Codex `07ce069`）：升级 `TermShowcaseView.tsx` 与 `SignatureView.tsx` 为全出血沉浸画布 + 顶部悬浮毛玻璃胶囊导航 + 可折叠右侧 Inspector 检查器（原理、参数代码块、一键复制、忌用边界与同类直跳），新增 `showroom/tests/showcase-shell.test.ts`
- **Smoke Test Result**:
  - `npm --prefix showroom run typecheck`: 0 errors
  - `npm --prefix showroom test`: **286/286 PASS**（13 suites，含 `living.test.ts` 41 tests + `showcase-shell.test.ts` 6 tests）
  - `node scripts/verify-invariants.mjs`（`SignatureView.tsx` + `TermShowcaseView.tsx`）：**PASS（0 errors, 0 warnings）**
  - `node scripts/hub.mjs build && npm --prefix showroom run build`: exit 0 in 476ms
  - `npm test`: **54/54 PASS** + `agent-dev-kit` visual gate **6/6 PASS** → 全库 **346/346 PASS**

## TASK-014：左栏常驻 + 右侧主画布原地打开 15 预设与 100 术语示例（Master-Detail 工作台）
- **Status**: `VERIFIED`
- **Owner**: Claude Code (`Opus 5.5 @ High`, `[ARCH/HARD]`)
- **Commit**: `15a1de8` (merged to `main@2c7efa9`)
- **Changed Files**:
  - `showroom/src/shell/App.tsx`、`showroom/src/home/Home.tsx`、`showroom/src/home/Sidebar.tsx`、`showroom/src/shell/{TermShowcaseView.tsx,SignatureView.tsx}`、`showroom/src/styles/living.css`、`showroom/tests/{living.test.ts,showcase-shell.test.ts}`
- **Smoke Test Result**:
  - `npm --prefix showroom run typecheck`: 0 errors
  - `npm --prefix showroom test`: **298/298 PASS**（13 suites，含 `living.test.ts` 49 tests + `showcase-shell.test.ts` 10 tests）
  - `node scripts/verify-invariants.mjs`（`TermShowcaseView.tsx` + `SignatureView.tsx`）：**PASS（0 errors, 0 warnings）**
  - `node scripts/hub.mjs build && npm --prefix showroom run build`: exit 0 in 506ms
  - `npm test`: **54/54 PASS** + `agent-dev-kit` visual gate **6/6 PASS** → 全库 **358/358 PASS**

---

## P0 自主审美闭环试点（`RFC-TASTE-FINAL`）

### [TASK-015] [IMPL/STD] 离线浏览器采证器 `capture-ui.mjs` + 30 组带锁静态回归测试
- **Model & Effort:** `Codex | GPT-6.3 Astra @ Medium` (Fallback: `Claude Code | Opus 5.5 @ Medium`) — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-015@f1784b4` 至 `main`，`npm test` 95/95 PASS，原 54 + 带锁 30 + 采证器 11）
- **Package & Allowed Paths:** `hub-scripts` | `scripts/capture-ui.mjs`, `tests/capture-ui.test.mjs`, `tests/fixtures/taste/pilot.json`, `tests/signature-lock.test.mjs`
- **Acceptance Criteria:**
  1. `tests/signature-lock.test.mjs` 在隔离临时目录循环导出 15 预设 × 浅/深（30 组）五件套，验证目标签名页 `errors === 0` 且 `uncovered === 0`，逐文件确认 `filesScanned === 1`；
  2. `scripts/capture-ui.mjs` 实现零端口虚拟同源（`https://hub.invalid/` + `browserContext.route`）离线装载 `showroom/dist`（支持 `signatureFrame=1` 纯画布与 `review.html`），按 `tests/fixtures/taste/pilot.json` 覆盖 `GOV-01` / `CRE-09` 静动分离采证并输出 `evidence.json`，无 Playwright 时明确退出码 2 且不自动 `npx` 下载；
  3. `tests/capture-ui.test.mjs` 使用 Node 内置测试覆盖路径防穿越、缓存键、退出码 0/1/2 与报告结构校验，执行 `npm test` 全部通过且两仓 `AGENTS.md` / 现有 Token 零改动。

### [TASK-016] [IMPL/STD] 双页自主审美闭环试点（`GOV-01` 公文审批大厅 + `CRE-09` 黑客松报名页）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` (Quota-Burn 倾斜；Fallback: `Claude Code | Opus 5.5 @ Medium`) — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-016` 至 `main`，宿主真实 Playwright 盲评 R1 全面胜出 R0，全库测试与 30 组带锁门禁全绿）
- **Package & Allowed Paths:** `showroom-signatures` | `showroom/src/signatures/GOV-01.tsx`, `showroom/src/signatures/CRE-09.tsx`
- **Acceptance Criteria:**
  1. 严格遵循 `agent-dev-kit/skills/pm-dispatch/references/ui-taste.md` 自主定调改造 R1（保留现有 Token、功能与固定数据）：`GOV-01`（`ops`）突出临期公文与批复路径、补齐键盘 Tab/Enter 打开详情、倒计时行位移 ≤ 1px、可见待批行数不低于 R0；`CRE-09`（`showcase`）突出 48H 黑客松记忆点与首屏报名 CTA、票档快速 A→B→A 切换无叠影、`reduced-motion` 立即可用；
  2. 经宿主离线采证 R0/R1 与独立干净上下文匿名换序盲审（最多集中精修 1 轮），`npm --prefix showroom run typecheck`、`npm --prefix showroom test`、`npm test`（含 30 组带锁测试）全绿。

### [TASK-017] [IMPL/STD] P1 跨框架双交互原语（按压反馈 + 选中项切换）与门禁锁名/星标校验
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-017@f504457` 至 `main`，`npm test` 103/103 PASS，原语扫描 5/5 `errors=0, uncovered=0`）
- **Package & Allowed Paths:** `hub-primitives` | `scripts/verify-invariants.mjs`, `primitives/craft/press.css`, `primitives/craft/press.mjs`, `primitives/craft/active-switch.css`, `primitives/craft/active-switch.mjs`, `primitives/craft/index.mjs`, `tests/craft-primitives.test.mjs`, `tests/verify-invariants.test.mjs`
- **Acceptance Criteria:**
  1. `verify-invariants.mjs` 补齐四路径锁名探测与 `recipe` Showpiece ★ 去重超 2 项警告 `W-SHOWPIECE`；
  2. `primitives/craft/` 提供零依赖、跨框架 `attachPress` 与 `attachActiveSwitch` 及作用域 CSS（100% 语义 Token、支持键盘与 `prefers-reduced-motion`），带锁静态扫描 0 违规 0 未覆盖。

---

## P2 热门与经典组件/区块选品库（`docs/P2_COMPONENTS_PLAN.md`）

### [TASK-018] [ARCH/HARD] P2 组件/区块注册表契约（20 组件 + 8 区块）与 `hub.mjs` 导出扩展
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` (Fallback: `Claude Code | Opus 5.6 @ High`) — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-018` 至 `main`，宿主全量 `npm test` 111/111 + `showroom` 298/298 全绿）
- **Changed Files:** schemas/components-registry.v1.schema.json, registry/components-registry.json, scripts/hub.mjs, tests/components-registry.test.mjs, TASKS.md
- **Smoke Test Result:** `npm test` 111/111 PASS（原有 103 + 新增 8，退出码 0），15 套预设默认导出逐字节一致，全选 28 项时摘要均匹配。
- **Notes:** 12 经典 + 8 动效（2 ★）+ 8 区块。锁文件仅记录已选组的有序去重 ID，支持 --to 或 --out。无邻近修补。

### [TASK-019] [ARCH/HARD] P2 Showroom 组件与区块选品工作台视觉预览门禁（`review.html`）
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` (Fallback: `Claude Code | Opus 5.6 @ High`) — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-019@32fb1fb` 至 `main`，`verify-invariants.mjs` 0 errors，`0 Console Error`）
- **Changed Files:** `design/p2-components-review.html`
- **Smoke Test Result:** `verify-invariants.mjs` exit 0（0 errors, 0 warnings）；Playwright 1440×900 & 390×844 实测 `0 Console Error`、零横向溢出、四预设与深浅色/五态/抽屉/弹窗/导出清单交互全通过
- **Notes:** 零外部依赖、0 硬编码裸色、Showpiece ★=2（`spotlight-card`、`shimmer-button`），未触碰 `showroom/src/`

### [TASK-020A] [BATCH/BURN] P2 6 个基础表单/反馈经典组件实现与 A11y 单测
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` *(QUOTA_BURN 升档)* — *已核对 `MODEL_MATRIX.md`*
- **Status:** DONE
- **Changed Files:** showroom/src/components-kit/classic-base/ButtonGroup.tsx, showroom/src/components-kit/classic-base/Feedback.tsx, showroom/src/components-kit/classic-base/Fields.tsx, showroom/src/components-kit/classic-base/classic-base.css, showroom/src/components-kit/classic-base/index.ts, showroom/tests/components-classic-base.test.ts
- **Smoke Test Result:** typecheck exit 0，Vitest 327/327（新增 29/29），verify-invariants 入口及全部 5 个源文件均 0 errors / 0 warnings。
- **Notes:** 6 个 classic-core ID 与片段对齐注册表。无锁文件，I1/V06、I7 未覆盖。浏览器环境受限，未实测焦点、窄屏和控制台。
- **Package & Allowed Paths:** `showroom-components-classic-base` | `showroom/src/components-kit/classic-base/**`, `showroom/tests/components-classic-base.test.ts`
- **Interface & Stop Conditions:** 严格对齐 `registry/components-registry.json` 中 6 个 `classic-core` ID（`button-group`, `input-field`, `select-combobox`, `toast-alert`, `badge-status`, `tooltip-popover`），导出统一的组件展示元数据与 React 组件映射表 `classicBaseComponents`（100% 语义 Token，零硬编码裸色，支持键盘与 `prefers-reduced-motion`）；沙箱受限标 `BLOCKED_ENV`，同逻辑报错 2 轮失败标 `BLOCKED_LOGIC`。
- **Acceptance Criteria:**
  1. 6 个组件全部交互可用（按钮组/拆分态、输入校验与 OTP、可搜索下拉键盘上下与 Esc、Toast 状态与关闭、语义徽章、Tooltip/Popover 键盘焦点与 Esc）；
  2. 可执行验收命令：`npm --prefix showroom run typecheck`（0 errors）、`npm --prefix showroom test`（含 `tests/components-classic-base.test.ts` 全绿）、`node scripts/verify-invariants.mjs --target . --files showroom/src/components-kit/classic-base/index.ts`（0 errors）。
- **Phase Clause (Optional):** `实证交卷`

### [TASK-020B] [BATCH/BURN] P2 6 个复杂容器/数据经典组件实现与 A11y 单测
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` *(QUOTA_BURN 升档)* — *已核对 `MODEL_MATRIX.md`*
- **Status:** DONE
- **Changed Files:** showroom/src/components-kit/classic-complex/Controls.tsx, showroom/src/components-kit/classic-complex/DataTable.tsx, showroom/src/components-kit/classic-complex/Overlays.tsx, showroom/src/components-kit/classic-complex/classic-complex.css, showroom/src/components-kit/classic-complex/index.ts, showroom/tests/components-classic-complex.test.ts, TASKS.md
- **Smoke Test Result:** typecheck exit 0，Vitest 14 文件 318/318（新增 20/20），verify-invariants 入口及全部 5 个源码文件 0 errors / 0 warnings，离线浏览器 23 项交互与布局检查通过，0 Console Error。
- **Notes:** 6 个 classic-core ID 与片段复用注册表，390px 下 15 预设 × 深浅模式无页面横溢。缺设计锁与配套 tokens.css，I1/V06、I7 未覆盖。未接入展厅壳层，未提交。
- **Package & Allowed Paths:** `showroom-components-classic-complex` | `showroom/src/components-kit/classic-complex/**`, `showroom/tests/components-classic-complex.test.ts`
- **Interface & Stop Conditions:** 严格对齐 `registry/components-registry.json` 中 6 个 `classic-core` ID（`dialog-drawer`, `command-palette`, `tabs-segmented`, `data-table`, `accordion-collapsible`, `pagination-stepper`），导出统一映射表 `classicComplexComponents`（100% 语义 Token，零硬编码裸色，支持键盘与 `prefers-reduced-motion`）；沙箱受限标 `BLOCKED_ENV`，同逻辑报错 2 轮失败标 `BLOCKED_LOGIC`。
- **Acceptance Criteria:**
  1. 6 个组件全部交互可用（Dialog/Drawer Esc 关闭、Command Palette 搜索筛选与方向键、Tabs/Segmented 键盘切换、DataTable 排序/筛选/密度切换、Accordion 展开折叠、Pagination/Stepper 切页与 `aria-current`）；
  2. 可执行验收命令：`npm --prefix showroom run typecheck`（0 errors）、`npm --prefix showroom test`（含 `tests/components-classic-complex.test.ts` 全绿）、`node scripts/verify-invariants.mjs --target . --files showroom/src/components-kit/classic-complex/index.ts`（0 errors）。
- **Phase Clause (Optional):** `实证交卷`

### [TASK-021A] [ARCH/HARD] P2 8 个热门动效与微交互组件实现与降级单测
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** DONE
- **Changed Files:** `showroom/src/components-kit/popular/index.ts`, `showroom/src/components-kit/popular/bento-card.tsx`, `showroom/src/components-kit/popular/bento-card.css`, `showroom/src/components-kit/popular/spotlight-card.tsx`, `showroom/src/components-kit/popular/spotlight-card.css`, `showroom/src/components-kit/popular/shimmer-button.tsx`, `showroom/src/components-kit/popular/shimmer-button.css`, `showroom/src/components-kit/popular/number-ticker.tsx`, `showroom/src/components-kit/popular/number-ticker.css`, `showroom/src/components-kit/popular/infinite-marquee.tsx`, `showroom/src/components-kit/popular/infinite-marquee.css`, `showroom/src/components-kit/popular/floating-dock.tsx`, `showroom/src/components-kit/popular/floating-dock.css`, `showroom/src/components-kit/popular/animated-tabs.tsx`, `showroom/src/components-kit/popular/animated-tabs.css`, `showroom/src/components-kit/popular/ai-thinking-skeleton.tsx`, `showroom/src/components-kit/popular/ai-thinking-skeleton.css`, `showroom/tests/components-popular.test.ts`
- **Smoke Test Result:** `typecheck` 0 errors；`npm --prefix showroom test` 328/328（新增 30）；`verify-invariants` index.ts 与整目录均 0 errors；Chrome 实测点击/悬停 0 布局位移、`reduced-motion` 下 0 运行动画、15 预设×深浅×375/1400px 无溢出
- **Notes:** 无 `[ADJACENT_PATCH]`；整目录 3 条 `W-ANIMATE` 警告均有 `reduced-motion` 关闭规则。TASK-022 注意：Vitest 默认清空 `.css?raw`，断言 `codeSnippet` 样式须走 Vite `ssrLoadModule`
- **Package & Allowed Paths:** `showroom-components-popular` | `showroom/src/components-kit/popular/**`, `showroom/tests/components-popular.test.ts`
- **Interface & Stop Conditions:** 严格对齐 `registry/components-registry.json` 中 8 个 `popular-motion` ID（`bento-card`, `spotlight-card`, `shimmer-button`, `number-ticker`, `infinite-marquee`, `floating-dock`, `animated-tabs`, `ai-thinking-skeleton`），导出统一映射表 `popularMotionComponents`（100% 语义 Token，零硬编码裸色，仅 `spotlight-card` 与 `shimmer-button` 标 `tier: "showpiece"`，全部支持 `prefers-reduced-motion` 完整降级）；环境受限标 `BLOCKED_ENV`，连续 2 轮失败标 `BLOCKED_LOGIC`。
- **Acceptance Criteria:**
  1. 8 个动效组件交互质感细腻且零布局跳动（`infinite-marquee` 含键盘暂停按钮与悬停暂停，`spotlight-card` 无悬停也可读，`number-ticker` 在 `reduced-motion` 下直显终值）；
  2. 可执行验收命令：`npm --prefix showroom run typecheck`（0 errors）、`npm --prefix showroom test`（含 `tests/components-popular.test.ts` 全绿）、`node scripts/verify-invariants.mjs --target . --files showroom/src/components-kit/popular/index.ts`（0 errors）。
- **Phase Clause (Optional):** `实证交卷`

### [TASK-021B] [ARCH/HARD] P2 8 个高频页面区块实现与响应式单测
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** DONE（`wt/TASK-021B` 本地提交，待 `review-gate` 终审与合并）
- **Changed Files:** showroom/src/components-kit/blocks/index.ts, showroom/src/components-kit/blocks/hero-cta.tsx, showroom/src/components-kit/blocks/feature-bento.tsx, showroom/src/components-kit/blocks/pricing-tiers.tsx, showroom/src/components-kit/blocks/auth-card.tsx, showroom/src/components-kit/blocks/app-shell.tsx, showroom/src/components-kit/blocks/dashboard-kpi.tsx, showroom/src/components-kit/blocks/empty-error.tsx, showroom/src/components-kit/blocks/ai-composer.tsx, showroom/tests/components-blocks.test.ts, TASKS.md
- **Smoke Test Result:** showroom typecheck 0 errors；showroom test 367/367 PASS（新增 69）；`verify-invariants.mjs` 对 index.ts 0 errors / 0 warnings，对全部 9 个区块文件 0 errors / 1 warning；浏览器 15 预设 × 320/375/768/1280 零横向溢出
- **Notes:** 唯一警告为重试图标 `motion-safe:animate-spin`。`codeSnippet` 取自源码 `?raw`，只依赖 react 与 lucide-react。`block-app-shell` 含 `<main>`，TASK-022 接入时避免外层再套 `<main>`。无邻近修补。
- **Package & Allowed Paths:** `showroom-components-blocks` | `showroom/src/components-kit/blocks/**`, `showroom/tests/components-blocks.test.ts`
- **Interface & Stop Conditions:** 严格对齐 `registry/components-registry.json` 中 8 个 `page-block` ID（`block-hero-cta`, `block-feature-bento`, `block-pricing-tiers`, `block-auth-card`, `block-app-shell`, `block-dashboard-kpi`, `block-empty-error`, `block-ai-composer`），导出统一映射表 `pageBlockComponents`（100% 语义 Token，零硬编码裸色，支持桌面/移动自适应与 `prefers-reduced-motion`）；环境受限标 `BLOCKED_ENV`，连续 2 轮失败标 `BLOCKED_LOGIC`。
- **Acceptance Criteria:**
  1. 8 个页面区块均具备真实交互（如定价表月/年切换、认证卡表单校验、Dashboard 周期筛选、AI Composer 快捷胶囊填充与模型选择）；
  2. 可执行验收命令：`npm --prefix showroom run typecheck`（0 errors）、`npm --prefix showroom test`（含 `tests/components-blocks.test.ts` 全绿）、`node scripts/verify-invariants.mjs --target . --files showroom/src/components-kit/blocks/index.ts`（0 errors）。
- **Phase Clause (Optional):** `实证交卷`
