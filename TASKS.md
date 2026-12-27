# TASKS.md — UI-Design-Hub 任务账本

> 当前进度：**M0–M3 + Master-Detail + P0 + P1 + P2 + M3+ 二十一批 112 任务（`TASK-001` ~ `TASK-135`）已全部 VERIFIED（955 Node + 2,839 Vitest = 3,794/3,794 全绿，20 套正式预设 + 20/20 审美契约全链路打通 + 十二大原语游乐场大圆满 + Section Composer 响应式视口与 URL 分享 + Showroom 审美契约面板 + MCP Server v2.2（8 工具/6 资源）+ `hub.mjs doctor` 6/6 PASS + 252 项已上架 + 0 体积告警）**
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
- **Status:** VERIFIED（已合并 `wt/TASK-020A` 至 `main`，Vitest 新增 29/29 PASS，`verify-invariants` 0 errors / 0 warnings）
- **Changed Files:** showroom/src/components-kit/classic-base/ButtonGroup.tsx, showroom/src/components-kit/classic-base/Feedback.tsx, showroom/src/components-kit/classic-base/Fields.tsx, showroom/src/components-kit/classic-base/classic-base.css, showroom/src/components-kit/classic-base/index.ts, showroom/tests/components-classic-base.test.ts

### [TASK-020B] [BATCH/BURN] P2 6 个复杂容器/数据经典组件实现与 A11y 单测
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` *(QUOTA_BURN 升档)* — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-020B` 至 `main`，Vitest 新增 20/20 PASS，`verify-invariants` 0 errors / 0 warnings，离线浏览器 23 项检查 0 Console Error）
- **Changed Files:** showroom/src/components-kit/classic-complex/Controls.tsx, showroom/src/components-kit/classic-complex/DataTable.tsx, showroom/src/components-kit/classic-complex/Overlays.tsx, showroom/src/components-kit/classic-complex/classic-complex.css, showroom/src/components-kit/classic-complex/index.ts, showroom/tests/components-classic-complex.test.ts

### [TASK-021A] [ARCH/HARD] P2 8 个热门动效与微交互组件实现与降级单测
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-021A@2a71da0` 至 `main`，Vitest 新增 30/30 PASS，`verify-invariants` 0 errors，Chrome 0 布局位移 / `reduced-motion` 0 运行动画）
- **Changed Files:** showroom/src/components-kit/popular/index.ts, showroom/src/components-kit/popular/bento-card.tsx, showroom/src/components-kit/popular/bento-card.css, showroom/src/components-kit/popular/spotlight-card.tsx, showroom/src/components-kit/popular/spotlight-card.css, showroom/src/components-kit/popular/shimmer-button.tsx, showroom/src/components-kit/popular/shimmer-button.css, showroom/src/components-kit/popular/number-ticker.tsx, showroom/src/components-kit/popular/number-ticker.css, showroom/src/components-kit/popular/infinite-marquee.tsx, showroom/src/components-kit/popular/infinite-marquee.css, showroom/src/components-kit/popular/floating-dock.tsx, showroom/src/components-kit/popular/floating-dock.css, showroom/src/components-kit/popular/animated-tabs.tsx, showroom/src/components-kit/popular/animated-tabs.css, showroom/src/components-kit/popular/ai-thinking-skeleton.tsx, showroom/src/components-kit/popular/ai-thinking-skeleton.css, showroom/tests/components-popular.test.ts

### [TASK-021B] [ARCH/HARD] P2 8 个高频页面区块实现与响应式单测
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-021B@57cdd6a` 至 `main`，Vitest 新增 69/69 PASS，`verify-invariants` 0 errors，15 预设 × 320/375/768/1280 零横向溢出）
- **Changed Files:** showroom/src/components-kit/blocks/index.ts, showroom/src/components-kit/blocks/hero-cta.tsx, showroom/src/components-kit/blocks/feature-bento.tsx, showroom/src/components-kit/blocks/pricing-tiers.tsx, showroom/src/components-kit/blocks/auth-card.tsx, showroom/src/components-kit/blocks/app-shell.tsx, showroom/src/components-kit/blocks/dashboard-kpi.tsx, showroom/src/components-kit/blocks/empty-error.tsx, showroom/src/components-kit/blocks/ai-composer.tsx, showroom/tests/components-blocks.test.ts

### [TASK-022] [BATCH/BURN] P2 Showroom 左栏「组件与区块」工作台接入、实时换肤与导出抽屉联动
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` *(QUOTA_BURN 升档)* — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-022@2d3af52` + 终审修复 `82dc582`；2 处 `[ADJACENT_PATCH]` 共 23/25 行已追认）
- **Changed Files:** showroom/scripts/sync-hub.mjs, showroom/src/components-kit/index.ts, showroom/src/components/ExportDrawer.tsx, [ADJACENT_PATCH] showroom/src/home/Home.tsx, showroom/src/home/Sidebar.tsx, showroom/src/lib/url.ts, showroom/src/shell/App.tsx, showroom/src/shell/ComponentsGalleryView.tsx, [ADJACENT_PATCH] showroom/src/shell/ExportDrawer.tsx, showroom/src/styles/living.css, showroom/tests/components-gallery.test.ts, showroom/tests/url.test.ts
- **Smoke Test Result:** typecheck 0 errors, Showroom 466/466 (18 files), build exit 0, root 111/111, verify-invariants 2 files 0 errors 0 warnings.
- **Notes:** d3d3938 授权隔离副本导出补丁并经宿主机应用合入；Home 挂载与原抽屉接线合计 23 行；82dc582 补齐 `.gallery-stage { position: relative; }` 解决窄屏检查器滚动顶出工具栏问题。

### [TASK-023] [ARCH/HARD] P2 `review-gate` 终审、Playwright 离线采证与「真对抗搞崩」加固审计
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（第 1 轮真对抗检出 1 条阻塞项；`82dc582` 根因修复 + 回归单测后全量 5 条门禁全绿，P2 正式收官）
- **Changed Files:** showroom/src/styles/living.css, showroom/tests/components-gallery.test.ts, TASKS.md, BACKLOG.md, HANDOFF.md
- **Smoke Test Result:** `npm test` 111/111 PASS、`typecheck` 0 errors、`showroom test` 466/466 PASS、`showroom build` exit 0、`verify-invariants` 0 errors；浏览器 11 种非法 URL / 8 种脏 localStorage / CLI 边界 / 浏览器与 CLI 五文件逐字节一致 / 15 预设×深浅色窄屏零溢出 / 焦点陷阱与 `reduced-motion` 全通过；`.gallery-stage` 加 `position: relative` 后 320/390/768/1440px 工具栏位移归零。
- **Notes:** 3 条非阻塞存量建议（导出抽屉焦点管理、部分分类 `<main>` 地标、`living.css`/`Sidebar.tsx` 存量 invariants）已登记至 `BACKLOG.md`。

---

## M3+ 体验打磨与存量加固（4 路零冲突并行批次）

### [TASK-024] [BATCH/BURN] 导出抽屉焦点捕获/还焦 + 零依赖「全部打包下载（ZIP）」
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` *(QUOTA_BURN 升档)* — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-024@d40a79a` 至 `main`，含 `[ADJACENT_PATCH]` `Home.tsx` 5 行保活触发节点以便还焦；`export-drawer.test.ts` 7/7 PASS，`verify-invariants` 0 errors）
- **Changed Files:** showroom/src/lib/zip.ts, showroom/src/shell/ExportDrawer.tsx, [ADJACENT_PATCH] showroom/src/home/Home.tsx, showroom/tests/export-drawer.test.ts

### [TASK-025] [BATCH/BURN] 工作台 `<main>` 地标全分类统一 + 键盘 `1–4` 聚焦四维旋钮
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` *(QUOTA_BURN 升档)* — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-025@1f64a09` 至 `main`，4 分类均恰好 1 个 `<main>`，`knobs-shortcuts.test.ts` 与更新测试全绿，`verify-invariants` 0 errors）
- **Changed Files:** showroom/src/shell/ComponentsGalleryView.tsx, showroom/src/components-kit/blocks/app-shell.tsx, showroom/src/shell/Knobs.tsx, showroom/tests/components-gallery.test.ts, showroom/tests/components-blocks.test.ts, showroom/tests/knobs-shortcuts.test.ts

### [TASK-026] [ARCH/HARD] 手机端盲选卡片堆叠手势交互（左滑淘汰 / 右滑保留 / 上滑高分）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-026@879d286` 至 `main`，`blind-gestures.test.ts` 全绿，`verify-invariants` 0 errors）
- **Changed Files:** showroom/src/shell/Blind.tsx, showroom/tests/blind-gestures.test.ts

### [TASK-027] [ARCH/HARD] 清理 `Sidebar.tsx` 存量 invariants 债 + `verify-invariants` 特效样式审计收口
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-027@84893c0` 至 `main`，`Sidebar.tsx` 5→0 errors；`living.css` 特效层 104 项归入有界 `EFFECT_LAYERS` 豁免、精准保留 17 条非特效 chrome 真债；根仓 `npm test` 155/155 +44 项对抗测试全绿）
- **Changed Files:** showroom/src/home/Sidebar.tsx, scripts/verify-invariants.mjs, tests/verify-invariants.test.mjs, showroom/tests/living.test.ts

---

## M3+ 零存量债收口与扩展地基（4 路零冲突并行批次）

### [TASK-028] [IMPL/STD] 清零 `living.css` 剩余 17 条非特效 chrome 字号/阴影债
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-028@9eed2bb` 至 `main`，`living.css` 达成 `0 errors`，`living.test.ts` 51/51 PASS）
- **Changed Files:** showroom/src/styles/living.css, showroom/tests/living.test.ts

### [TASK-029] [IMPL/STD] 对比模式（`Compare.tsx`）增强：逐维差异徽标 + 一键随机/重置
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-029@df4c49d` 至 `main`，`compare.test.ts` 全绿，`verify-invariants` `Compare.tsx` 0 errors）
- **Changed Files:** showroom/src/shell/Compare.tsx, showroom/tests/compare.test.ts

### [TASK-030] [ARCH/HARD] `⌘K` 命令面板接入 28 项组件/区块直搜直跳 + `SelfCheck` 摘要复制与债清理
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-030@c9e1e68` 至 `main`，`overlays-selfcheck.test.ts` 全绿，`Overlays.tsx` + `SelfCheck.tsx` 均 `0 errors`）
- **Changed Files:** showroom/src/home/Overlays.tsx, showroom/src/shell/SelfCheck.tsx, showroom/tests/overlays-selfcheck.test.ts

### [TASK-031] [ARCH/HARD] M3+ 外部预设池扩编合规规范与候选预设准入校验器
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-031@7b04d6e` 至 `main`，根仓 `npm test` 175/175 +20 项准入与对抗校验测试全绿）
- **Changed Files:** docs/M3_PRESET_EXPANSION_PLAN.md, scripts/validate-preset-candidate.mjs, tests/validate-preset-candidate.test.mjs

---

## M3+ 首批 3 套新预设提案、预览门禁与原语/模板扩展（4 路零冲突并行批次）

### [TASK-032] [IMPL/STD] M3+ 首批 3 套合规候选预设（`EDIT-16` / `FIN-17` / `SHOP-18`）与批量准入回归测试
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-032@2c5bfe7` 至 `main`，3 套候选全项 5 关 `pass` 且两两距离 ≥ 2，`m3-candidates.test.mjs` 全绿）
- **Changed Files:** candidates/EDIT-16.preset.json, candidates/FIN-17.preset.json, candidates/SHOP-18.preset.json, tests/m3-candidates.test.mjs

### [TASK-033] [IMPL/STD] 零依赖单页 `Starter HTML` 模板生成器（`showroom/src/lib/starter.ts`）与单测
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-033@d2fd9b6` 至 `main`，`starter.test.ts` 38/38 PASS，`verify-invariants` 0 errors）
- **Changed Files:** showroom/src/lib/starter.ts, showroom/tests/starter.test.ts

### [TASK-034] [ARCH/HARD] M3+ 首批 3 套新预设 Preview-First 视觉门禁页（`design/m3-presets-review.html`）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-034@2f57480` 至 `main`，零外部依赖 1,602 行双模式并排视觉审查页，待人类视觉拍板后正式入库 `presets/`）
- **Changed Files:** design/m3-presets-review.html

### [TASK-035] [ARCH/HARD] P1 跨框架第 3 个高频原语：焦点捕获与还焦（`primitives/craft/focus-trap`）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-035@129bcc1` 至 `main`，`craft-primitives.test.mjs` 扩充至对抗边界全绿，`verify-invariants` 0 errors）
- **Changed Files:** primitives/craft/focus-trap.mjs, primitives/craft/focus-trap.css, primitives/craft/index.mjs, tests/craft-primitives.test.mjs

---

## M3+ 3 新预设签名页预备、Starter HTML 接线与原语交互展板（三 Agent · 5 路零冲突并行批次）

### [TASK-036] [IMPL/STD] 将 `Starter HTML` 接入 `ExportDrawer`（页签预览/复制/下载 + 纳入 ZIP）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-036@6db1bed` 至 `main`，`ExportDrawer.tsx` 0 errors，ZIP 与既有 5 件套契约全绿）
- **Changed Files:** showroom/src/shell/ExportDrawer.tsx, showroom/tests/export-drawer.test.ts

### [TASK-037] [IMPL/STD] 新增 `EDIT-16` 编辑出版专属签名页（暂存 `staged/`）与 SSR 交互单测
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（隔离副本导出 `TASK-037.patch` 经宿主机验收入库 `wt/TASK-037@bc5d06f`，`staged-edit16.test.ts` 4/4 PASS，`verify-invariants` 0 errors）
- **Changed Files:** showroom/src/signatures/staged/EDIT-16.tsx, showroom/tests/staged-edit16.test.ts

### [TASK-038] [ARCH/HARD] 新增 `FIN-17` 金融账务专属签名页（暂存 `staged/`）与 SSR 交互单测
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-038@148d270` 至 `main`，`staged-fin17.test.ts` 20/20 PASS，`verify-invariants` 0 errors）
- **Changed Files:** showroom/src/signatures/staged/FIN-17.tsx, showroom/tests/staged-fin17.test.ts

### [TASK-039] [ARCH/HARD] 新增 `SHOP-18` 精品零售专属签名页（暂存 `staged/`）与 SSR 交互单测
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-039@d639d85` 至 `main`，`staged-shop18.test.ts` 28/28 PASS，`verify-invariants` 0 errors）
- **Changed Files:** showroom/src/signatures/staged/SHOP-18.tsx, showroom/tests/staged-shop18.test.ts

### [TASK-040] [ARCH/HARD] P1 跨框架三大原语交互实验室 `design/primitives-playground.html`
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-040@de1cb61` 至 `main`，2,551 行零外部依赖单文件三大原语交互实验室，`verify-invariants` 0 errors）
- **Changed Files:** design/primitives-playground.html

---

## M3+ 15→18 预设原子转正、第四原语、CLI Starter 与双高强度工作台升级（三 Agent · 6 路零冲突并行批次）

### [TASK-041] [ARCH/HARD] 15 → 18 预设原子转正（`EDIT-16` / `FIN-17` / `SHOP-18`）与全仓动态计数收口
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-041@0a36f50` 至 `main`，18 套正式预设 + 840 项对比度全绿，全仓 `catalog.presets.length` 动态化）
- **Changed Files:** presets/{EDIT-16,FIN-17,SHOP-18}.preset.json, showroom/src/signatures/{EDIT-16,FIN-17,SHOP-18}.tsx, registry/components-registry.json, showroom/src/home/{Hero,Home,Sidebar}.tsx, showroom/src/shell/Blind.tsx, showroom/src/samples/Bento.tsx, showroom/src/lib/catalog.ts, 15 项根仓与 Showroom 回归单测

### [TASK-042] [IMPL/STD] 第 4 个跨框架交互原语 `primitives/craft/roving-tabindex`（水平/垂直/网格漫游焦点）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-042@e8c726a` 至 `main`，27 项对抗性 DOM 单测全绿，`verify-invariants` 0 errors）
- **Changed Files:** primitives/craft/roving-tabindex.{mjs,css}, primitives/craft/index.mjs, tests/roving-tabindex.test.mjs, tests/craft-primitives.test.mjs

### [TASK-043] [IMPL/STD] `hub.mjs export --starter` CLI 原生导出零依赖单页 `starter.html`
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-043@0f6e014` 至 `main`，13 项 CLI 契约与不变量单测全绿，默认 5 件套字节完全不变）
- **Changed Files:** scripts/starter-html.mjs, scripts/hub.mjs, tests/hub-starter.test.mjs

### [TASK-044] [ARCH/HARD] `ComponentsGalleryView` 交互升级（当前预设推荐筛选 + CLI 一键复制 + `/` / `Esc` 快捷键）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-044@e61b3b6` 至 `main`，`components-gallery.test.ts` 扩充至 76 项全绿，`verify-invariants` 0 errors）
- **Changed Files:** showroom/src/shell/ComponentsGalleryView.tsx, showroom/tests/components-gallery.test.ts

### [TASK-045] [ARCH/HARD] Craft Lab 配方工作台深度升级（健康分仪表 + 5 套精选模板 + 分享码/JSON 导入导出）
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-045@7a0f0a6` 至 `main`，`craft-lab-workbench.test.ts` 32/32 PASS，`verify-invariants` 0 errors）
- **Changed Files:** showroom/src/craft/recipe.ts, showroom/src/craft/CraftLab.tsx, showroom/tests/craft-lab-workbench.test.ts

### [TASK-046] [ARCH/HARD] 全库 Token 对比度/4D 距离 CLI 数据导出器 + 零依赖交互式审计工作室 `token-audit-studio.html`
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-046@00b216e` 至 `main` 并刷新 18 套预设内嵌快照，`export-audit-data.test.mjs` 20/20 PASS，`--check` exit 0，`verify-invariants` 0 errors）
- **Changed Files:** scripts/export-audit-data.mjs, design/token-audit-studio.html, tests/export-audit-data.test.mjs

---

## M3+ 存量不变量清零、二批候选预设、第五原语与实时令牌分析器（三 Agent · 6 路零冲突并行批次）

### [TASK-047] [IMPL/STD] 清零 `Hero.tsx` 与 `Bento.tsx` 存量 M2 `verify-invariants` 违规项
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-047@e64e39b` 至 `main`，`Hero.tsx` + `Bento.tsx` 均达成 0 errors / 0 warnings，新增 `hero-bento-invariants.test.ts`）
- **Changed Files:** showroom/src/home/Hero.tsx, showroom/src/samples/Bento.tsx, showroom/tests/hero-bento-invariants.test.ts

### [TASK-048] [IMPL/STD] 清零 `Home.tsx` 存量 M2 `verify-invariants` 违规项与 Emoji 警告
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-048@dc2172a` 至 `main`，`Home.tsx` 11 errors + 1 warning → 0/0，新增 `home-invariants.test.ts`）
- **Changed Files:** showroom/src/home/Home.tsx, showroom/tests/home-invariants.test.ts

### [TASK-049] [IMPL/STD] M3+ 第二批 2 套原创合规候选预设（`EDU-19` 在线课程 + `MED-20` 医疗健康）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-049@2ce5296` 至 `main`，两套候选对 18 套正式预设与彼此均距离 ≥ 2 且五关全 pass，14/14 PASS）
- **Changed Files:** candidates/EDU-19.preset.json, candidates/MED-20.preset.json, tests/m3-batch2-candidates.test.mjs

### [TASK-050] [ARCH/HARD] 新增第 5 个跨框架交互原语 `primitives/craft/disclosure`（折叠/手风琴/披露）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-050@0a44c4a` 至 `main`，`disclosure.test.mjs` 对抗单测全绿，`verify-invariants` 0 errors / 0 warnings）
- **Changed Files:** primitives/craft/disclosure.{mjs,css}, primitives/craft/index.mjs, tests/craft-primitives.test.mjs, tests/disclosure.test.mjs

### [TASK-051] [ARCH/HARD] 升级 `design/primitives-playground.html` 为四大原语交互实验室（含 `roving-tabindex`）
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-051@80159b4` 至 `main`，+1,520 行，含水平/垂直/3×4 网格实操区与实时焦点键盘追踪条，`primitives-playground.test.mjs` 全绿，`verify-invariants` 0 errors）
- **Changed Files:** design/primitives-playground.html, tests/primitives-playground.test.mjs

### [TASK-052] [ARCH/HARD] Showroom 实时主题分析弹窗 `TokenInspectorModal` + 纯逻辑引擎 `token-analytics.ts` + `TopBar` 接线
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-052@1b63b48` 至 `main`，+1,343 行，含 18 套预设 4D 距离排行与 CSS/Tailwind/JSON 片段导出，`token-analytics.test.ts` 全绿，`verify-invariants` 0 errors）
- **Changed Files:** showroom/src/lib/token-analytics.ts, showroom/src/shell/TokenInspectorModal.tsx, showroom/src/shell/TopBar.tsx, showroom/tests/token-analytics.test.ts

---

## M3+ 二批预设审查页与预演签名页、第六原语、五大原语实验室与 Compare 报告升级（三 Agent · 6 路零冲突并行批次）

### [TASK-053] [ARCH/HARD] 新增 `EDU-19` 在线课程/知识学院预演签名页（暂存 `staged/`）与单测
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-053@9804954` 至 `main`，含 `staged-shop18.test.ts` 逐文件校验收窄，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/signatures/staged/EDU-19.tsx, showroom/tests/staged-edu19.test.ts, showroom/tests/staged-shop18.test.ts

### [TASK-054] [ARCH/HARD] 新增 `MED-20` 医疗健康/临床问诊预演签名页（暂存 `staged/`）与单测
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-054@0242fcc` 至 `main`，648 行临床问诊工作台签名页 + 完整单测，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/signatures/staged/MED-20.tsx, showroom/tests/staged-med20.test.ts

### [TASK-055] [ARCH/HARD] M3+ 第二批候选预设 Preview-First 视觉审查页 `design/m3-batch2-review.html` 与单测
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-055@856edd3` 至 `main`，1,983 行零依赖双模式对比审查工作室 + 自动化单测，`verify-invariants` 0/0）
- **Changed Files:** design/m3-batch2-review.html, tests/m3-batch2-review.test.mjs

### [TASK-056] [ARCH/HARD] 升级 `design/primitives-playground.html` 为五大原语交互实验室（含 `disclosure` 折叠/手风琴）
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-056@a536232` 至 `main`，+2,219 行，含单多选手风琴/披露浮层与实时 ARIA 监视器，`verify-invariants` 0/0）
- **Changed Files:** design/primitives-playground.html, tests/primitives-playground.test.mjs

### [TASK-057] [ARCH/HARD] 新增第 6 个跨框架交互原语 `primitives/craft/toast-queue`（无障碍通知队列与暂停计时）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-057@a1d05b3` 至 `main`，29/29 对抗性 DOM/计时单测全绿，`verify-invariants` 0/0）
- **Changed Files:** primitives/craft/toast-queue.{mjs,css}, primitives/craft/index.mjs, tests/craft-primitives.test.mjs, tests/toast-queue.test.mjs

### [TASK-058] [ARCH/HARD] 升级 `Compare.tsx`（按 4D 距离快选最近/最远对比项 + 一键复制 Markdown 对比报告）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-058@891fe28` 至 `main`，`compare.test.ts` 扩充至 34 项全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/shell/Compare.tsx, showroom/tests/compare.test.ts

---

## M3+ 18→20 预设原子转正、第七原语、全库体检与六原语/快捷键工作台（三 Agent · 6 路零冲突并行批次）

### [TASK-059] [ARCH/HARD] 18 → 20 预设原子转正（`EDU-19` / `MED-20` 正式入库 + 审计快照刷新）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-059@06a5fbf` 至 `main`，20 套正式预设 + 840 对比度 + 190 对 4D 距离 ≥ 2 全绿，`token-audit-studio.html` 20 套快照同步）
- **Changed Files:** presets/{EDU-19,MED-20}.preset.json, showroom/src/signatures/{EDU-19,MED-20}.tsx, registry/components-registry.json, design/token-audit-studio.html, showroom/src/lib/catalog.ts, 11 项回归单测

### [TASK-060] [ARCH/HARD] 升级 `design/primitives-playground.html` 为六大原语交互实验室（含 `toast-queue`）
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-060@743ea84` 至 `main`，+1,940 行，含通知队列排队/暂停/ARIA 双播报监视器，`verify-invariants` 0/0）
- **Changed Files:** design/primitives-playground.html, tests/primitives-playground.test.mjs

### [TASK-061] [ARCH/HARD] Showroom 全局快捷键手册弹窗 `ShortcutsModal` + `shortcuts.ts` + `Overlays` 接线
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-061@cf137c5` 至 `main`，+1,410 行，43/43 PASS，支持 `?` 唤起与 Markdown 速查表复制，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/lib/shortcuts.ts, showroom/src/shell/ShortcutsModal.tsx, showroom/src/home/Overlays.tsx, showroom/tests/shortcuts-modal.test.ts

### [TASK-062] [ARCH/HARD] 新增第 7 个跨框架交互原语 `primitives/craft/tooltip`（悬浮提示/延迟防抖/Escape）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-062@0262b85` 至 `main`，29/29 对抗性 DOM/计时单测全绿，`verify-invariants` 0/0）
- **Changed Files:** primitives/craft/tooltip.{mjs,css}, primitives/craft/index.mjs, tests/craft-primitives.test.mjs, tests/tooltip.test.mjs

### [TASK-063] [ARCH/HARD] 新增 `scripts/doctor.mjs` 与 `hub.mjs doctor [--json]` 全库健康体检子命令
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-063@e55f1ca` 至 `main`，19/19 单测全绿，实跑 4/4 PASS）
- **Changed Files:** scripts/doctor.mjs, scripts/hub.mjs, tests/doctor.test.mjs

### [TASK-064] [ARCH/HARD] 升级 `SignatureView.tsx`（4D 维度标签条 + CLI Starter 一键复制 + `[` / `]` 快切）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-064@9c07854` 至 `main`，`signature-view-upgrade.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/shell/SignatureView.tsx, showroom/tests/signature-view-upgrade.test.ts

---

## P2+ Wave 2 组件与区块大扩编（+32 款）与七大原语实验室（三 Agent · 6 路零冲突并行批次）

### [TASK-065] [ARCH/HARD] Wave 2 经典基础交互组件包（+8 款：Drawer / Popover / Combobox / DatePicker / DropdownMenu / Breadcrumb / Stepper / SegmentedControl）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-065@e99a245` → `a973710`，+958 行，`wave2-classic-base.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave2-classic-base/*, showroom/tests/wave2-classic-base.test.ts

### [TASK-066] [ARCH/HARD] Wave 2 经典数据与反馈组件包（+8 款：Timeline / TreeView / ProgressRing / AvatarGroup / SliderRange / FileDropzone / RatingStars / AlertBanner）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-066@2e3ab06` → `ef67667`，+893 行，`wave2-classic-data.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave2-classic-data/*, showroom/tests/wave2-classic-data.test.ts

### [TASK-067] [ARCH/HARD] Wave 2 热门动效与 AI 微交互组件包（+8 款：AnimatedBeam / BorderBeam ★ / MagneticButton / TiltCard / WordRotate / DynamicIsland ★ / SortableStack / AICitationDiff）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-067@8fb2ff6` → `0ac9cd6`，+1,681 行，`wave2-popular.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave2-popular/*, showroom/tests/wave2-popular.test.ts

### [TASK-068] [ARCH/HARD] Wave 2 高频业务页面区块包（+8 款：SettingsSplit / CheckoutSummary / OnboardingWizard / ChangelogTimeline / FAQHelpCenter / TestimonialWall / KanbanBoard / AIChatWorkspace）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-068@d056057` → `3155043`，+1,761 行，97 项单测全绿，严守零 `<main>` 红线，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave2-blocks/*, showroom/tests/wave2-blocks.test.ts

### [TASK-069] [ARCH/HARD] Wave 2 32 项零依赖 Preview-First 视觉审查工作室（`design/p2-wave2-components-review.html`）
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-069@a8a222c` → `bfd8dcc`，+4,433 行，含 4,206 行单文件 32 项交互审查台 + 自动化契约单测，`verify-invariants` 0/0）
- **Changed Files:** design/p2-wave2-components-review.html, tests/p2-wave2-review.test.mjs

### [TASK-070] [ARCH/HARD] 升级 `design/primitives-playground.html` 为七大原语交互实验室（新增 `tooltip` 四向定位/延迟/ARIA 实时监视）
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-070@21ba10d` → `b524030`，+1,505 行，`primitives-playground.test.mjs` 全绿，`verify-invariants` 0/0）
- **Changed Files:** design/primitives-playground.html, tests/primitives-playground.test.mjs

---

## P2+ Wave 2 原子上架（28→60）与 Wave 3 大扩编（+32 款 + 视觉审查台）（三 Agent · 6 路零冲突并行批次）

### [TASK-071] [ARCH/HARD] Wave 2 原子接线上架（Showroom 与 CLI 注册表 28 → 60 款）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-071@4e9dceb` → `da4eb6c`，+488/-28 行；宿主机同步收窄一期 `components-popular.test.ts` / `components-blocks.test.ts` 范围断言，`hub.mjs doctor` PASS 4/4 / 60 registry items）
- **Changed Files:** registry/components-registry.json, showroom/src/components-kit/index.ts, tests/components-registry.test.mjs, showroom/tests/{components-gallery,overlays-selfcheck,components-popular,components-blocks}.test.ts

### [TASK-072] [ARCH/HARD] Wave 3 经典表单与输入组件包（+8 款：OTPInput / TagInput / ColorSwatchPicker / NumberStepper / SplitButton / ToggleGroup / TransferList / ContextMenu）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-072@3b154bb` → `abb46cb`，+870 行，`wave3-classic-forms.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave3-classic-forms/*, showroom/tests/wave3-classic-forms.test.ts

### [TASK-073] [ARCH/HARD] Wave 3 经典导航、数据与反馈组件包（+8 款：EmptyState / SkeletonPack / MetricStatCard / DescriptionList / NotificationCenter / ResizableSplit / CalendarHeatmap / CodeDiffViewer）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-073@2dbc285` → `ed31c16`，+881 行，`wave3-classic-nav.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave3-classic-nav/*, showroom/tests/wave3-classic-nav.test.ts

### [TASK-074] [ARCH/HARD] Wave 3 当下热门动效与 AI 交互组件包（+8 款：MeteorCard / TypewriterStream / GlowBentoGrid ★ / MorphingDialog / StackedCards / TextShimmer / DockCommandBar ★ / AgentToolTrace）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-074@e6d0a68` → `3f61f12`，+1,940 行，`wave3-popular.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave3-popular/*, showroom/tests/wave3-popular.test.ts

### [TASK-075] [ARCH/HARD] Wave 3 高频业务整页区块包（+8 款：BentoHeroShowcase / PricingComparisonMatrix / TeamMembersRBAC / ApiKeysAudit / BillingInvoices / ProductDetailGallery / BlogEditorialReader / CommandDashboardGrid）
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-075@0977a18` → `77fc407`，+3,553 行，`wave3-blocks.test.ts` 全绿，零 `<main>` 红线达标，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave3-blocks/*, showroom/tests/wave3-blocks.test.ts

### [TASK-076] [ARCH/HARD] Wave 3 32 项零依赖 Preview-First 视觉审查工作室（`design/p2-wave3-components-review.html`）
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-076@e5bd5be` → `b6ab25c`，+5,158 行，含 4,921 行单文件 32 项全交互审查台 + 237 行契约单测，`verify-invariants` 0/0）
- **Changed Files:** design/p2-wave3-components-review.html, tests/p2-wave3-review.test.mjs

---

## P2+ Wave 3 原子上架（60→92）与 Wave 4 大扩编（+32 款 + 视觉审查台）（三 Agent · 6 路零冲突并行批次）

### [TASK-077] [ARCH/HARD] Wave 3 原子接线上架（Showroom 与 CLI 注册表 60 → 92 款）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-077@9d6d475` → `d0ab1ac`，+485/-27 行，`hub.mjs doctor` PASS 4/4 / 92 registry items，44 经典 + 24 热门动效 + 24 业务区块）
- **Changed Files:** registry/components-registry.json, showroom/src/components-kit/index.ts, tests/components-registry.test.mjs, showroom/tests/{components-gallery,overlays-selfcheck}.test.ts

### [TASK-078] [ARCH/HARD] Wave 4 经典应用与效率组件包（+8 款：FilterBar / CarouselSlider / CollapsibleSidebar / StatusBadgeMatrix / CopyCodeBlock / CurrencyInput / KeyboardShortcutBar / InlineEditableField）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-078@78b0cb7` → `48cc62d`，+808 行，`wave4-classic-app.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave4-classic-app/*, showroom/tests/wave4-classic-app.test.ts

### [TASK-079] [ARCH/HARD] Wave 4 经典数据可视化与表格控件包（+8 款：SparklineBar / SegmentedProgress / ComparisonMeter / AuditLogList / PivotSummaryTable / StepTimelineHorizontal / TagCloudFilter / JsonTreeInspector）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-079@6fa67da` → `825876b`，+804 行，`wave4-classic-viz.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave4-classic-viz/*, showroom/tests/wave4-classic-viz.test.ts

### [TASK-080] [ARCH/HARD] Wave 4 当下热门动效、空间交互与 AI 组件包（+8 款：AuroraBanner / FlipWordsHero / SpotlightPricingCard ★ / ElasticTabs / AiPromptEnhancer / ExpandableBentoTile ★ / LivePulseFeed / AiModelSelector）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-080@2620401` → `0d849fa`，+1,802 行，`wave4-popular.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave4-popular/*, showroom/tests/wave4-popular.test.ts

### [TASK-081] [ARCH/HARD] Wave 4 高频业务整页区块包（+8 款：SaasIntegrationsHub / AnalyticsFunnelReport / ProjectRoadmapBoard / CustomerSupportInbox / FileManagerBrowser / CalendarScheduleWeek / ProfileAccountSecurity / AiWorkflowBuilder）
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-081@680d2b5` → `515612f`，+4,780 行，`wave4-blocks.test.ts` 全绿，零 `<main>` 红线达标，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave4-blocks/*, showroom/tests/wave4-blocks.test.ts

### [TASK-082] [ARCH/HARD] Wave 4 32 项零依赖 Preview-First 视觉审查工作室（`design/p2-wave4-components-review.html`）
- **Model & Effort:** `Antigravity | Direct: Gemini 4 Neon @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-082@a48eb84` → `0df5195`，+5,557 行，含 5,319 行单文件 32 项全交互审查台 + 238 行契约单测，`verify-invariants` 0/0）
- **Changed Files:** design/p2-wave4-components-review.html, tests/p2-wave4-review.test.mjs

---

## P2+ Wave 4 原子上架（92→124 + 分包优化）与 Wave 5 大扩编（+32 款 + 视觉审查台）（Codex 3 路 + Claude 3 路零冲突并行批次）

### [TASK-083] [ARCH/HARD] Wave 4 原子接线上架（Showroom 与 CLI 注册表 92 → 124 款）+ Vite 按波次分包优化
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-083@5075a92` → `0419838`，+517/-32 行，`hub.mjs doctor` PASS 4/4 / 124 registry items，60 经典 + 32 热门动效 + 32 业务区块；`vite.config.ts` 按波次切分 `kit-wave2/3/4`，彻底消除 >500 kB 构建告警）
- **Changed Files:** registry/components-registry.json, showroom/src/components-kit/index.ts, showroom/vite.config.ts, tests/components-registry.test.mjs, showroom/tests/{components-gallery,overlays-selfcheck}.test.ts

### [TASK-084] [ARCH/HARD] Wave 5 经典电商、媒体与高级表单组件包（+8 款：ImageCompareSlider / AudioMiniPlayer / CreditCardInput / PasswordStrengthMeter / PhoneCountryInput / RichTextToolbar / MentionTextarea / VerificationBanner）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` *(QUOTA_BURN)* — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-084@dae38a1` → `a35666a`，+994 行，`wave5-classic-inputs.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave5-classic-inputs/*, showroom/tests/wave5-classic-inputs.test.ts

### [TASK-085] [ARCH/HARD] Wave 5 经典企业工作流与运维控件包（+8 款：OrgChartTree / GanttMiniBar / CronSchedulePicker / PermissionMatrix / DiffStatPill / KeyboardMacroRecorder / MultiCurrencySwitcher / SlaUptimeStrip）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` *(QUOTA_BURN)* — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-085@8e903cb` → `a7766a7`，+821 行，`wave5-classic-ops.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave5-classic-ops/*, showroom/tests/wave5-classic-ops.test.ts

### [TASK-086] [ARCH/HARD] Wave 5 当下热门动效、液态磨砂与 AI 交互组件包（+8 款：ParallaxTiltGallery / CommandSpotlightChip / HolographicIdCard ★ / TextRevealMask / AiReasoningAccordion / LiquidGlassPillNav ★ / ConfettiMilestoneBadge / AiCanvasToolbar）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-086@ff6a8c4` → `5e40c98`，+1,867 行，`wave5-popular.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave5-popular/*, showroom/tests/wave5-popular.test.ts

### [TASK-087] [ARCH/HARD] Wave 5 高频业务整页区块包（+8 款：DeveloperDocsHub / EcommerceCartDrawerPage / SocialCommunityFeed / CourseLearningPlayer / DeploymentPipelineConsole / CrmDealDetailPanel / DataImportMapper / AiEvalBenchmarkBoard）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-087@60e930e` → `c53a06f`，+3,808 行，93 项单测全绿，零 `<main>` 红线达标，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave5-blocks/*, showroom/tests/wave5-blocks.test.ts

### [TASK-088] [ARCH/HARD] Wave 5 32 项零依赖 Preview-First 视觉审查工作室（`design/p2-wave5-components-review.html`）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` *(QUOTA_BURN)* — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-088@640fad4` → `a248d2a`，+2,617 行，含 2,375 行零依赖 32 项六预设审查台 + 242 行契约单测 13/13 PASS，`verify-invariants` 0/0）
- **Changed Files:** design/p2-wave5-components-review.html, tests/p2-wave5-review.test.mjs

---

## P2+ Wave 5 原子上架（124→156）、156 款大库筛选器升级与 Wave 6 三包落地（Codex 1 路 + Claude 4 路零冲突并行批次）

### [TASK-089] [ARCH/HARD] Wave 5 原子接线上架（Showroom 与 CLI 注册表 124 → 156 款）+ `kit-wave5` 分包
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-089@88bdf11` → `875594c`，+488/-30 行，`hub.mjs doctor` PASS 4/4 / 156 registry items，76 经典 + 40 热门动效 + 40 业务区块，`kit-wave5` 435 kB / 0 构建告警）
- **Changed Files:** registry/components-registry.json, showroom/src/components-kit/index.ts, showroom/vite.config.ts, tests/components-registry.test.mjs, showroom/tests/{components-gallery,overlays-selfcheck}.test.ts

### [TASK-090] [ARCH/HARD] Showroom 156 款大库选品体验升级（`ComponentsGalleryView.tsx`：仅看精选 ★ / 仅看已选 / 排序 / 清空与空态重置）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-090@f575207` → `2c10c29`，+208/-18 行，`components-gallery-filters.test.ts` 与既有 `components-gallery.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/shell/ComponentsGalleryView.tsx, showroom/tests/components-gallery-filters.test.ts

### [TASK-091] [ARCH/HARD] Wave 6 当下热门动效与 AI 交互组件包（+8 款：ScrollVelocityStrip / MagneticDockTabs / GlassPrismCard ★ / AiVoiceWaveform / SpringNumberCounter / SpotlightCommandHero ★ / AiDiffSuggestionCard / FloatingReactionBar）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-091@0338c23` → `a25665a`，+1,984 行，`wave6-popular.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave6-popular/*, showroom/tests/wave6-popular.test.ts

### [TASK-092] [ARCH/HARD] Wave 6 高频业务整页区块包（+8 款：IncidentStatusPage / MarketplacePluginGrid / FeatureFlagsConsole / WebhookEventsDebugger / MultiStepSurveyForm / RecruitmentAtsPipeline / InvoiceEditorPreview / AiKnowledgeBaseRag）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-092@1922871` → `4eb28b9`，+3,609 行，`wave6-blocks.test.ts` 全绿，零 `<main>` 红线达标，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave6-blocks/*, showroom/tests/wave6-blocks.test.ts

### [TASK-093] [ARCH/HARD] Wave 6 经典交互组件包（+8 款：CopyFieldRow / ConfirmInlinePopover / PinTabsBar / SearchHighlightList / KeyValueEditor / CountdownTimerPill / MultiStepProgressBar / ShortcutsCheatStrip）
- **Model & Effort:** `Claude Code | Opus 5.6 @ Medium` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-093@d47395e` → `b614538`，+1,189 行，`wave6-classic-core.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave6-classic-core/*, showroom/tests/wave6-classic-core.test.ts

---

## P2+ Wave 6 收口与审查台、Wave 7 三包落地与第八原语（Codex 3 路 + Claude 3 路零冲突并行批次）

### [TASK-094] [ARCH/HARD] Wave 6 经典数据、表格与布局尾包（+8 款，凑齐 Wave 6 32 款）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-094@73f0034` → `2555210`，+826 行，`wave6-classic-data.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave6-classic-data/*, showroom/tests/wave6-classic-data.test.ts

### [TASK-095] [ARCH/HARD] Wave 6 32 项零依赖 Preview-First 视觉审查工作室（`design/p2-wave6-components-review.html`）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-095@5562aed` → `9a6bf5a`，+2,583 行，含 2,320 行零依赖 32 项六预设审查台 + 263 行契约单测 16/16 PASS，`verify-invariants` 0/0）
- **Changed Files:** design/p2-wave6-components-review.html, tests/p2-wave6-review.test.mjs

### [TASK-096] [ARCH/HARD] Wave 7 当下热门动效与 AI 交互组件包（+8 款，含 2 ★ Showpiece）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-096@a3a8f86` → `701c466`，+2,082 行，`wave7-popular.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave7-popular/*, showroom/tests/wave7-popular.test.ts

### [TASK-097] [ARCH/HARD] Wave 7 高频业务整页区块包（+8 款，零 `<main>` 红线）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-097@c202b6d` → `f7d856a`，+3,159 行，111 项单测全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave7-blocks/*, showroom/tests/wave7-blocks.test.ts

### [TASK-098] [ARCH/HARD] Wave 7 经典交互与布局组件包（+8 款）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-098@4b1cb7a` → `5402418`，+1,003 行，`wave7-classic-ui.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave7-classic-ui/*, showroom/tests/wave7-classic-ui.test.ts

### [TASK-099] [ARCH/HARD] 第 8 个跨框架交互原语 `primitives/craft/popover`（锚点弹出层/点击外部关闭/Escape 还焦）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-099@8994b07` → `9c067a9`，+853/-1 行，`popover.test.mjs` + `craft-primitives.test.mjs` 全绿，`hub.mjs doctor` 8 module pairs PASS，`verify-invariants` 0/0）
- **Changed Files:** primitives/craft/popover.mjs, primitives/craft/popover.css, primitives/craft/index.mjs, tests/popover.test.mjs, tests/craft-primitives.test.mjs

---

## P2+ Wave 6 原子上架（156→188）、Wave 7 补齐与审查台、八大原语实验室与 Wave 8 启动（Claude 3 路 + Codex 3 路零冲突并行批次）

### [TASK-100] [ARCH/HARD] Wave 6 原子接线上架（Showroom 与 CLI 注册表 156 → 188 款）+ `kit-wave6` 分包验证
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-100@a6397eb` → `fd97d85`，+488/-30 行，`hub.mjs doctor` PASS 4/4 / 188 registry items，92 经典 + 48 热门动效 + 48 业务区块，`kit-wave6` 424.91 kB / 0 构建告警）
- **Changed Files:** registry/components-registry.json, showroom/src/components-kit/index.ts, showroom/vite.config.ts, tests/components-registry.test.mjs, showroom/tests/{components-gallery,overlays-selfcheck}.test.ts

### [TASK-101] [ARCH/HARD] Wave 7 经典数据、表格与分析控件尾包（+8 款，凑齐 Wave 7 32 款）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-101@16fcf05` → `fad5cc1`，+966 行，`wave7-classic-data.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave7-classic-data/*, showroom/tests/wave7-classic-data.test.ts

### [TASK-102] [ARCH/HARD] Wave 7 32 项零依赖 Preview-First 视觉审查工作室（`design/p2-wave7-components-review.html`）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-102@08af443` → `ad3c28e`，+3,149 行，含 2,544 行零依赖 32 项六预设审查台 + 605 行契约单测全绿，`verify-invariants` 0/0）
- **Changed Files:** design/p2-wave7-components-review.html, tests/p2-wave7-review.test.mjs

### [TASK-103] [ARCH/HARD] 升级 `design/primitives-playground.html` 为八大跨框架交互原语实验室（接入 `popover`）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-103@9d907a1` → `c9c784b`，+888/-17 行，含四方向定位/嵌套父子浮层/Escape 逐层还焦/ARIA 监视器与专项单测全绿，`verify-invariants` 0/0）
- **Changed Files:** design/primitives-playground.html, tests/primitives-playground.test.mjs

### [TASK-104] [ARCH/HARD] Wave 8 热门动效与 AI 交互组件包（+8 款，含 2 ★ Showpiece）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-104@e174614` → `6d900e2`，+2,381 行，`wave8-popular.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave8-popular/*, showroom/tests/wave8-popular.test.ts

### [TASK-105] [ARCH/HARD] Wave 8 高频业务整页区块包（+8 款，零 `<main>` 红线）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-105@6f126a6` → `1d3913f`，+3,004 行，`wave8-blocks.test.ts` 全绿，零 `<main>` 红线达标，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave8-blocks/*, showroom/tests/wave8-blocks.test.ts

---

## P2+ Wave 7 原子上架（188→220）、Wave 8 补齐与审查台、本地 MCP Server 与第九原语（Claude 3 路 + Codex 3 路零冲突并行批次）

### [TASK-106] [ARCH/HARD] Wave 7 原子接线上架（Showroom 与 CLI 注册表 188 → 220 款）+ `kit-wave7` 分包验证
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-106@1501fc9` → `7e775a4`，+494/-31 行，`hub.mjs doctor` PASS 4/4 / 220 registry items，108 经典 + 56 热门动效 + 56 业务区块，`kit-wave7` 424.06 kB + `components-catalog` 独立分包 / 0 构建告警）
- **Changed Files:** registry/components-registry.json, showroom/src/components-kit/index.ts, showroom/vite.config.ts, tests/components-registry.test.mjs, showroom/tests/{components-gallery,overlays-selfcheck}.test.ts

### [TASK-107] [ARCH/HARD] Wave 8 经典表单与输入组件包（+8 款）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-107@6543e6a` → `5cc9a2e`，+852 行，`wave8-classic-forms.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave8-classic-forms/*, showroom/tests/wave8-classic-forms.test.ts

### [TASK-108] [ARCH/HARD] Wave 8 经典数据与布局组件包（+8 款，凑齐 Wave 8 32 款）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-108@368bc6f` → `09371ab`，+928 行，`wave8-classic-data.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/components-kit/wave8-classic-data/*, showroom/tests/wave8-classic-data.test.ts

### [TASK-109] [ARCH/HARD] Wave 8 32 项零依赖 Preview-First 视觉审查工作室（`design/p2-wave8-components-review.html`）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-109@4dbb0d8` → `72d9ac5`，+3,137 行，含 2,446 行零依赖 32 项六预设审查台 + 691 行契约单测全绿，`verify-invariants` 0/0）
- **Changed Files:** design/p2-wave8-components-review.html, tests/p2-wave8-review.test.mjs

### [TASK-110] [ARCH/HARD] 零依赖本地 Design System MCP Server（`scripts/mcp-server.mjs` + `hub.mjs mcp`）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-110@2d849ca` → `41c0bc0`，+964/-2 行，stdio JSON-RPC 2.0 协议、5 大工具 + 3 只读资源 + 路径穿越拦截 + `mcp-server.test.mjs` 全绿）
- **Changed Files:** scripts/mcp-server.mjs, scripts/hub.mjs, tests/mcp-server.test.mjs

### [TASK-111] [ARCH/HARD] 第 9 个跨框架交互原语 `primitives/craft/combobox`（无障碍联想下拉框）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-111@adb67c8` → `1998f51`，+976/-2 行，`aria-activedescendant` + IME 组合保护 + `pointerdown` 选型 + `sync()` + `combobox.test.mjs` 全绿，`hub.mjs doctor` 9 module pairs PASS，`verify-invariants` 0/0）
- **Changed Files:** primitives/craft/combobox.mjs, primitives/craft/combobox.css, primitives/craft/index.mjs, tests/combobox.test.mjs, tests/craft-primitives.test.mjs

---

## P2+ Wave 8 原子上架（220→252）与前端深水区突破（Claude 3 路 + Codex 3 路零冲突并行批次）

### [TASK-112] [ARCH/HARD] Wave 8 原子接线上架（Showroom 与 CLI 注册表 220 → 252 款）+ `kit-wave8` 分包验证
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-112@c35160d` → `d7ea8e3`，+492/-30 行，`hub.mjs doctor` PASS 4/4 / 252 registry items，124 经典 + 64 热门动效 + 64 业务区块，`kit-wave8` 424.35 kB / 0 构建告警）
- **Changed Files:** registry/components-registry.json, showroom/src/components-kit/index.ts, showroom/vite.config.ts, tests/components-registry.test.mjs, showroom/tests/{components-gallery,overlays-selfcheck}.test.ts

### [TASK-113] [ARCH/HARD] 升级 `design/primitives-playground.html` 为九大跨框架交互原语实验室（接入 `combobox`）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-113@a77c8aa` → `d109dfa`，+1,129/-18 行，含单选/多选/分组/异步模拟/IME 保护/ARIA 监视器与 `primitives-playground.test.mjs` 全绿，`verify-invariants` 0/0）
- **Changed Files:** design/primitives-playground.html, tests/primitives-playground.test.mjs

### [TASK-114] [ARCH/HARD] shadcn Registry v2 静态协议构建器（`scripts/build-shadcn-registry.mjs`）与单测
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-114@f794aab` → `f69ad0a`，+352 行，输出 `r/index.json` + 全量 `r/<id>.json` 标准 `registry-item` 契约 + `shadcn-registry.test.mjs` 全绿）
- **Changed Files:** scripts/build-shadcn-registry.mjs, tests/shadcn-registry.test.mjs

### [TASK-115] [ARCH/HARD] 2026 现代原生 CSS 交互实验室（`design/modern-css-2026-lab.html`）与单测
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-115@9362d92` → `97c1a0c`，+1,755 行，覆盖 Popover API / Anchor Positioning / Scroll-Driven Animations / Container Queries / `@starting-style` / View Transitions / `light-dark()` + `modern-css-2026-lab.test.mjs` 全绿，`verify-invariants` 0/0）
- **Changed Files:** design/modern-css-2026-lab.html, tests/modern-css-2026-lab.test.mjs

### [TASK-116] [ARCH/HARD] 第 10 个跨框架交互原语 `primitives/craft/sortable-list`（拖拽 + 键盘无障碍重排）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-116@eb6bed6` → `c0b9480`，+1,241/-2 行，支持 Pointer 拖拽与键盘 Space/Arrow/Escape/live-region 播报、`sortable-list.test.mjs` 全绿，`hub.mjs doctor` 10 module pairs PASS，`verify-invariants` 0/0）
- **Changed Files:** primitives/craft/sortable-list.mjs, primitives/craft/sortable-list.css, primitives/craft/index.mjs, tests/sortable-list.test.mjs, tests/craft-primitives.test.mjs

### [TASK-117] [ARCH/HARD] 区块拼装工作台纯逻辑引擎（`composer.ts`）与 Preview-First 原型（`section-composer-review.html`）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-117@ecf7aa9` → `5430ac2`，+2,806 行；宿主机将 `TASK-112` 并行上架的 8 个 Wave-8 区块同步补齐至 64 区块模板，`composer.test.ts` 39/39 PASS，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/lib/composer.ts, showroom/tests/composer.test.ts, design/section-composer-review.html

---

## P2+ Section Composer 主应用接线、十大原语实验室、Registry 产线与生态导出（Claude 3 路 + Codex 3 路零冲突并行批次）

### [TASK-118] [ARCH/HARD] Section Composer 正式接入 Showroom 主应用（`?view=composer`）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-118@44989e7` → `cd3473e`，+774/-12 行，左栏常驻入口 + 64 区块筛选与 4 模板一键拼装 + 实时换肤预览 + CLI/HTML 导出与 `SelectionContext` 联动，`section-composer-view.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/lib/url.ts, showroom/src/shell/{App,SectionComposerView}.tsx, showroom/src/shell/SectionComposerView.css, showroom/src/home/{Home,Sidebar}.tsx, showroom/tests/{section-composer-view,url}.test.ts

### [TASK-119] [ARCH/HARD] 升级 `design/primitives-playground.html` 为十大跨框架交互原语实验室（接入 `sortable-list`）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-119@7d40578` → `26e28bb`，+1,122/-18 行，含 Pointer 拖拽 + 键盘 `Space/Arrow/Escape` 重排、禁用项、方向切换与 ARIA live-region 实时监视器，`primitives-playground.test.mjs` 全绿，`verify-invariants` 0/0）
- **Changed Files:** design/primitives-playground.html, tests/primitives-playground.test.mjs

### [TASK-120] [ARCH/HARD] shadcn Registry v2 产线接线（`hub.mjs registry` + `build:pages` 输出 `showroom/dist/r/*.json`）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-120@e53a74a` → `90d6bb8`，+159/-22 行，实跑产出 252 组件 + 20 预设 = 275 文件 / 1,081,402 bytes，baseUrl `https://ui.zzxgrid.com/r`，`shadcn-registry.test.mjs` 全绿）
- **Changed Files:** scripts/hub.mjs, scripts/build-shadcn-registry.mjs, package.json, tests/shadcn-registry.test.mjs

### [TASK-121] [ARCH/HARD] 第 11 个跨框架交互原语 `primitives/craft/dialog-sheet`（模态对话框 & 侧/底抽屉）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-121@f5055a9` → `bf4277e`，+1,287/-2 行，4 方向定位 + 焦点闭环/还焦 + 嵌套滚动锁计数 + Escape/遮罩关闭，`dialog-sheet.test.mjs` 全绿，`hub.mjs doctor` 11 module pairs PASS，`verify-invariants` 0/0）
- **Changed Files:** primitives/craft/dialog-sheet.mjs, primitives/craft/dialog-sheet.css, primitives/craft/index.mjs, tests/dialog-sheet.test.mjs, tests/craft-primitives.test.mjs

### [TASK-122] [ARCH/HARD] 本地 Design System MCP Server v2 升级（新增 `compose_page` / `get_shadcn_item` 工具与 `hub://composer/templates` 资源）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-122@d363127` → `5505b1b`，+415/-15 行，7 工具 + 4 只读资源全量 stdio JSON-RPC 2.0 端到端与对抗单测全绿）
- **Changed Files:** scripts/mcp-server.mjs, tests/mcp-server.test.mjs

### [TASK-123] [ARCH/HARD] Design Token 跨生态导出引擎 `scripts/export-tokens-formats.mjs`（Style Dictionary / Figma Variables / Tailwind v4 `@theme` / SCSS）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-123@1a65141` → `f005773`，+495 行，覆盖全部 20 套预设 × 4 种工业标准格式导出与 CLI/模块双模式校验，`export-tokens-formats.test.mjs` 全绿）
- **Changed Files:** scripts/export-tokens-formats.mjs, tests/export-tokens-formats.test.mjs

---

## P2+ 跨生态 Token 导出抽屉、十一大原语实验室、第 12 原语与全生态 6/6 体检（Claude 3 路 + Codex 3 路零冲突并行批次）

### [TASK-124] [ARCH/HARD] Showroom `ExportDrawer` 接入四大跨生态 Token 格式（`token-formats.ts`）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-124@251f184` → `e6b2c0a`，+463/-9 行，支持 Style Dictionary / Figma Variables / Tailwind v4 `@theme` / SCSS 浏览器端实时预览、一键复制、单文件下载与打包入 ZIP，`token-formats.test.ts` 与 `export-drawer.test.ts` 全绿，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/lib/token-formats.ts, showroom/src/shell/ExportDrawer.tsx, showroom/tests/{token-formats,export-drawer}.test.ts

### [TASK-125] [ARCH/HARD] 升级 `design/primitives-playground.html` 为十一大跨框架交互原语实验室（接入 `dialog-sheet`）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-125@d3af7ba` → `6ff9f1c`，+1,151/-23 行，含 4 方向定位切换、嵌套二次弹窗滚动锁计数演练、焦点闭环还焦指示器与实时 ARIA 监视器，`primitives-playground.test.mjs` 全绿，`verify-invariants` 0/0）
- **Changed Files:** design/primitives-playground.html, tests/primitives-playground.test.mjs

### [TASK-126] [ARCH/HARD] CLI 接入 `hub.mjs tokens` 子命令 + `package.json` `tokens` 脚本
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-126@6f41bf3` → `b914437`，+59/-4 行，支持 `--preset / --format / --mode / --out / --json` 全量转发与真实子进程端到端测试全绿）
- **Changed Files:** scripts/hub.mjs, package.json, tests/export-tokens-formats.test.mjs

### [TASK-127] [ARCH/HARD] 第 12 个跨框架交互原语 `primitives/craft/command-palette`（⌘K 全局命令面板）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-127@3f8d5f7` → `6bc7415`，+1,335/-2 行，⌘K/Ctrl+K 唤起 + 实时模糊检索 + 分组显隐 + 禁用跳过 + IME 组合保护 + 还焦 + 822 行对抗 DOM 单测，`hub.mjs doctor` 12 module pairs PASS，`verify-invariants` 0/0）
- **Changed Files:** primitives/craft/command-palette.mjs, primitives/craft/command-palette.css, primitives/craft/index.mjs, tests/command-palette.test.mjs, tests/craft-primitives.test.mjs

### [TASK-128] [ARCH/HARD] 本地 Design System MCP Server v2.1 升级（新增 `export_tokens_format` 工具与 `hub://primitives/catalog` 资源）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-128@2fd0ce0` → `9738fc7`，+148/-12 行，8 工具 + 5 资源全量 stdio JSON-RPC 2.0 端到端单测与动态原语扫描全绿）
- **Changed Files:** scripts/mcp-server.mjs, tests/mcp-server.test.mjs

### [TASK-129] [ARCH/HARD] `hub.mjs doctor` 体检升级（4 项 → 6 项：新增 `registry` 与 `ecosystem` 全生态体检）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-129@f55314c` → `f044173`，+200/-17 行，`hub.mjs doctor` 实跑 `PASS (6/6)`，动态覆盖 252 shadcn 项 / 20 主题 / 4 Token 格式 / MCP 8 工具 5 资源 / 12 对原语，`doctor.test.mjs` 全绿）
- **Changed Files:** scripts/doctor.mjs, tests/doctor.test.mjs

---

## 前端审美约束升级（UI-Design-Hub × agent-dev-kit 跨仓协同零冲突批次）

### [TASK-130] [ARCH/HARD] 全部 20 套预设与 4 套模板审美元数据真源（`registry/taste-contracts.json`）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-130@91df7e7` → `d20890c`，+945 行；宿主机对齐 `schemaVersion: 1` 后 20/20 预设与 4 套模板全部通过 Schema、引用完整性与 `doctor 6/6` 体检）
- **Changed Files:** registry/taste-contracts.json

### [TASK-131] [ARCH/HARD] 审美契约 Schema、MCP 自动挂载（6 资源）与 `doctor` 20/20 覆盖率体检
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-131@65debdc` → `0721be4`，+479/-23 行，MCP `list_presets` / `get_preset_tokens` / `compose_page` / 模板资源自动挂载 `tasteContract`，新增第 6 只读资源，`doctor` 实跑 `PASS (6/6)` `taste 20/20`，`npm test` 926/926 全绿）
- **Changed Files:** schemas/taste-contracts.v1.schema.json, scripts/mcp-server.mjs, scripts/doctor.mjs, tests/taste-contracts.test.mjs, tests/mcp-server.test.mjs, tests/doctor.test.mjs

---

## P2+ 十二大原语大圆满、Composer 响应式分享与审美契约全链路闭环（Claude 2 路 + Codex 2 路零冲突并行批次）

### [TASK-132] [ARCH/HARD] 升级 `design/primitives-playground.html` 至十二大跨框架交互原语大圆满（接入 `command-palette`）
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-132@a51a8ad` → `f527791`，+1,058/-36 行，12/12 交互原语全覆盖，含 ⌘K 唤起/模糊检索/分组显隐/IME 保护/两段 Escape/ARIA 监视器，`verify-invariants` 0/0）
- **Changed Files:** design/primitives-playground.html, tests/primitives-playground.test.mjs

### [TASK-133] [ARCH/HARD] `SectionComposerView` 1440/768/390 响应式视口切换与 URL 状态分享
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-133@38e2e63` → `9dac1b2`，+283/-25 行，三档响应式预览框 + URL 序列化/反序列化 + 一键复制分享链接，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/lib/composer.ts, showroom/src/shell/{SectionComposerView.tsx,SectionComposerView.css}, showroom/tests/{composer,section-composer-view}.test.ts

### [TASK-134] [ARCH/HARD] Showroom 审美契约面板 `TasteContractPanel`（接入 `TokenInspectorModal`）
- **Model & Effort:** `Claude Code | Opus 5.6 @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-134@d97a607` → `6da4d73`，+761/-185 行，20/20 预设适用/禁用场景、密度节奏、AI 味反模式与 4 行定调一键复制，`verify-invariants` 0/0）
- **Changed Files:** showroom/src/lib/taste-contracts.ts, showroom/src/shell/{TasteContractPanel,TokenInspectorModal}.tsx, showroom/tests/taste-contract-panel.test.ts

### [TASK-135] [ARCH/HARD] `hub.mjs export` 与 Showroom 浏览器导出器双向注入预设审美契约
- **Model & Effort:** `Codex | GPT-6.3 Astra @ High` — *已核对 `MODEL_MATRIX.md`*
- **Status:** VERIFIED（已合并 `wt/TASK-135@6c7f056` → `19f2222`，+126/-14 行；宿主机同步对齐 `showroom/src/lib/exporters.ts` 与 `ExportDrawer.tsx` 紧凑排版，CLI 与浏览器导出（含 252 项满选）100% 逐字节一致且严守 ≤250 行与 §0 零回归）
- **Changed Files:** scripts/hub.mjs, templates/DESIGN.md.tmpl, tests/{hub,hub-taste-export,hub-starter}.test.mjs, showroom/src/lib/exporters.ts, showroom/src/components/ExportDrawer.tsx, showroom/tests/components-gallery.test.ts
