# BACKLOG.md — UI-Design-Hub 阶段待办与路线图

> **Current Milestone**: `P2 — 热门与经典组件/区块选品库（Components & Blocks Registry）`
> **Exit Criteria**: 落地 `registry/components-registry.json`（20 经典+热门组件 & 8 高频页面区块）、`hub.mjs export --components/--blocks` CLI 导出、Showroom 组件/区块实时换肤选品工作台与一键复制/导出，全库 `npm test` + `showroom` Vitest + `verify-invariants.mjs` 0 违规全绿。
> **Frozen Zone**: 既有 15 套预设 Token 数值、100 质感术语 ID、4 路径锁名协议（`hub-lock.json` / `ui-kit.lock.json`）及 P1 原语公开 API。

## 已完成
- [x] [M1] 仓库根目录加 `.nvmrc`（`24`），并在 `HANDOFF.md` 注明 Cloudflare Pages 需设置 `NODE_VERSION=24`
- [x] [M2] Showroom 接入 `@fontsource` 加载 Inter / IBM Plex Sans / Source Serif 4 / JetBrains Mono / Space Grotesk
- [x] [M2] 新增 9 大类 100 术语交互实验室（Craft Lab）+ 配方拼装器 + 高级 Bento 样板页
- [x] [M3] 补齐 `mobile` 与 `datawall` 其余 2 套业务样板页
- [x] [M3] 落地 Google Drive 冷层 `manifest.json` + `rclone copyto --immutable` 同步与 `agent-dev-kit/scripts/finish_batch.py` 门禁挂载
- [x] [P0] 自主审美闭环试点（`TASK-015` 离线采证器 + 30 组带锁测试，`TASK-016` `GOV-01`/`CRE-09` R1 盲审胜出）
- [x] [P1] 跨框架双交互原语（`TASK-017` `primitives/craft/{press,active-switch}` + 4 路径锁名与 `W-SHOWPIECE` 门禁）

## P2 待办（热门与经典组件/区块选品库）
- [x] [P2 / TASK-018] 制定 `schemas/components-registry.v1.schema.json` 与 `registry/components-registry.json`（20 组件 + 8 区块元数据契约），扩展 `hub.mjs export` 支持 `--components` / `--blocks` 导出及 `DESIGN.md` 组件选型段
- [x] [P2 / TASK-019] 视觉预览门禁：产出零依赖 `design/p2-components-review.html`（Showroom 组件/区块选品页、分类筛选、实时换肤与代码复制抽屉预览）
- [x] [P2 / TASK-020A] 实现 6 个基础表单/反馈经典组件（Button/Input/Select/Toast/Badge/Tooltip），100% 语义 Token + A11y 键盘支持
- [x] [P2 / TASK-020B] 实现 6 个复杂容器/数据经典组件（Dialog/Command ⌘K/Tabs/DataTable/Accordion/Pagination），100% 语义 Token + A11y 键盘支持
- [x] [P2 / TASK-021A] 实现 8 个热门动效组件（Bento/Spotlight ★/Shimmer CTA ★/Number Ticker/Marquee/Floating Dock/Animated Tabs/AI Thinking Skeleton）
- [x] [P2 / TASK-021B] 实现 8 个高频页面区块（Hero/Feature Bento/Pricing/Auth/App Shell/Dashboard KPI/Empty-Error/AI Prompt Composer）
- [x] [P2 / TASK-022] 接入 Showroom Master-Detail 左栏「组件与区块」工作台、实时换肤预览、属性/代码 Inspector 与一键导出抽屉
- [x] [P2 / TASK-023] `review-gate` + Playwright 离线采证与「真对抗搞崩」终审验收

## 后续延期项（M3+）
- [x] [P2 存量 / TASK-024] 导出抽屉打开后焦点捕获与关闭还焦（含 `Home.tsx` `RecipeDock` 触发节点保活）
- [x] [P2 存量 / TASK-025] 「经典核心」「热门动效」等全部 4 分类统一为唯一 `<main>` 地标（`block-app-shell` 降为非顶级 `region`）
- [x] [M2+ / TASK-024] 导出抽屉增加零依赖“全部”打包下载（ZIP，含 CRC32 与配方 prompt）
- [x] [M2+ / TASK-025] 键盘 `1–4` 键聚焦对应四维旋钮（含输入框与修饰键防误触）
- [x] [M2+ / TASK-026] 手机端盲选改为卡片堆叠手势（左滑淘汰 / 右滑保留 / 上滑高分 + 撤销）
- [x] [M3+ / TASK-027] 清零 `Sidebar.tsx` 5 条 `I2` 存量违规，并在 `verify-invariants.mjs` 建立有界 `EFFECT_LAYERS` 豁免（`living.css` 121→17 条非特效 chrome 项）
- [x] [M3+ / TASK-028] 清零 `living.css` 剩余 17 条非特效导航/侧栏字号与阴影字面量债（达成 `living.css` `0 errors`）
- [x] [M3+ / TASK-029] 对比模式 `Compare.tsx` 增强（逐维差异徽标 + 一键全部随机 / 对齐基准）
- [x] [M3+ / TASK-030] `⌘K` 命令面板直搜直跳 28 项组件/区块 + `SelfCheck` 摘要复制与 `I2` 清零
- [x] [M3+ / TASK-031] 落地 M3+ 外部预设扩编合规规范（`docs/M3_PRESET_EXPANSION_PLAN.md`）与零依赖候选预设准入校验器（`scripts/validate-preset-candidate.mjs`）
- [x] [M3+ / TASK-032 & TASK-034] 首批 3 套原创候选预设（`candidates/{EDIT-16,FIN-17,SHOP-18}.preset.json`）通过 CLI 五关校验 + Preview-First 视觉门禁页 `design/m3-presets-review.html` 就绪
- [x] [M3+ / TASK-033 & TASK-036] 零依赖单页 `Starter HTML` 生成器（`showroom/src/lib/starter.ts`）并已接入 `ExportDrawer` 页签预览/下载与 ZIP 打包
- [x] [P1+ / TASK-035 & TASK-040] 跨框架焦点捕获与还焦原语（`primitives/craft/focus-trap.{mjs,css}`）+ 三大原语交互实验室 `design/primitives-playground.html`
- [x] [M3+ / TASK-037..039] 新增 3 套暂存签名页（`showroom/src/signatures/staged/{EDIT-16,FIN-17,SHOP-18}.tsx`）及独立 SSR/交互单测
- [x] [M3+ / TASK-041] 原子转正：将 `candidates/{EDIT-16,FIN-17,SHOP-18}.preset.json` 移入 `presets/`、`staged/*.tsx` 移入 `signatures/` 并同步更新 15→18 套件断言与组件注册表
- [x] [P1+ / TASK-042] 新增第 4 个跨框架交互原语 `primitives/craft/roving-tabindex.{mjs,css}`（水平/垂直/网格漫游焦点）+ 27 项对抗 DOM 单测
- [x] [M3+ / TASK-043] `hub.mjs export --starter` CLI 原生导出单页 `starter.html` + 13 项契约与不变量单测
- [x] [M3+ / TASK-044] `ComponentsGalleryView` 升级（当前预设推荐筛选 + CLI 一键复制 + `/` / `Esc` 快捷键与 76 项回归单测）
- [x] [M3+ / TASK-045] Craft Lab 配方工作台深度升级（健康分仪表 + 5 套精选配方模板 + 分享码/JSON 导入导出 + 32 项单测）
- [x] [M3+ / TASK-046] 全库 Token 对比度/4D 距离 CLI 导出器（`scripts/export-audit-data.mjs`）+ 零依赖交互式审计台（`design/token-audit-studio.html`）+ 20 项单测
- [x] [M3+ / TASK-047 & TASK-048] 清零 `Hero.tsx` / `Home.tsx` / `Bento.tsx` 存量 M2 `verify-invariants` 违规项（0 errors / 0 warnings + 回归锁测）
- [x] [M3+ / TASK-049] 新增第二批 2 套原创合规候选预设（`candidates/{EDU-19,MED-20}.preset.json`）+ 14 项批量准入单测
- [x] [P1+ / TASK-050] 新增第 5 个跨框架交互原语 `primitives/craft/disclosure.{mjs,css}`（折叠/手风琴/弹出披露）+ 完整对抗 DOM 单测
- [x] [P1+ / TASK-051] 升级 `design/primitives-playground.html` 为四大原语交互实验室（深度接入 `roving-tabindex` 与实时焦点键盘追踪条）+ 结构单测
- [x] [M3+ / TASK-052] 新增 Showroom 实时主题分析弹窗 `TokenInspectorModal` + 纯逻辑分析引擎 `token-analytics.ts` + 接入 `TopBar`
- [x] [M3+ / TASK-053..055] 为 `EDU-19` / `MED-20` 补齐 Preview-First 对比审查页（`design/m3-batch2-review.html`）+ 2 套预演签名页（`staged/{EDU-19,MED-20}.tsx`）
- [x] [P1+ / TASK-056] 将第 5 原语 `disclosure`（折叠/手风琴）接入 `design/primitives-playground.html`（升级五大原语交互实验室）
- [x] [P1+ / TASK-057] 新增第 6 个跨框架交互原语 `primitives/craft/toast-queue.{mjs,css}`（无障碍通知队列/暂停计时）+ 29 项对抗单测
- [x] [M3+ / TASK-058] 升级 `Compare.tsx`（按 4D 距离快选对比项 + 一键复制 Markdown 对比报告 + 34 项单测）
- [x] [M3+ / TASK-059] 原子转正：将 `EDU-19` / `MED-20` 正式升格至 `presets/` 与 `signatures/`（18→20 预设）并刷新 `token-audit-studio.html` 20 套快照
- [x] [P1+ / TASK-060] 将第 6 原语 `toast-queue` 接入 `design/primitives-playground.html`（升级六大原语交互实验室）
- [x] [M3+ / TASK-061] 新增 Showroom 全局快捷键手册弹窗 `ShortcutsModal` + `shortcuts.ts` + `Overlays.tsx` `?` 唤起接线
- [x] [P1+ / TASK-062] 新增第 7 个跨框架交互原语 `primitives/craft/tooltip.{mjs,css}` + 29 项对抗单测
- [x] [M3+ / TASK-063] 新增 `scripts/doctor.mjs` 与 `hub.mjs doctor [--json]` 全库健康一键体检子命令 + 19 项单测
- [x] [M3+ / TASK-064] 升级 `SignatureView.tsx`（4D 标签条 + CLI Starter 一键复制 + `[` / `]` 快切）
- [x] [P2+ / TASK-065..070] 组件与区块库 Wave 2 大扩编（+32 款高频经典基础/经典数据/热门动效与AI/整页业务区块独立包 + 32 项零依赖视觉审查工作室 `p2-wave2-components-review.html` + 七大原语实验室 `tooltip` 升级）
- [x] [P2+ / TASK-071] 原子接线上架：Wave 2 全部 32 款正式并入 `registry/components-registry.json` 与 `components-kit/index.ts`（Showroom 实装 28 → 60 款）
- [x] [P2+ / TASK-072..076] 组件与区块库 Wave 3 大扩编（+32 款经典表单/经典数据反馈/热门动效与AI/高频整页区块独立包 + 4,921 行 32 项零依赖视觉审查台 `p2-wave3-components-review.html`）
- [x] [P2+ / TASK-077] 原子接线上架：Wave 3 全部 32 款正式并入 `registry/components-registry.json` 与 `components-kit/index.ts`（Showroom 实装 60 → 92 款）
- [x] [P2+ / TASK-078..082] 组件与区块库 Wave 4 大扩编（+32 款经典应用效率/经典数据图表/热门动效与AI/高频整页区块独立包 + 5,319 行 32 项零依赖视觉审查台 `p2-wave4-components-review.html`）
- [x] [P2+ / TASK-083] 原子接线上架：Wave 4 全部 32 款正式并入注册表与 Showroom（实装 92 → 124 款）+ `vite.config.ts` 按波次分包消除 >500 kB 告警
- [x] [P2+ / TASK-084..088] 组件与区块库 Wave 5 大扩编（+32 款经典表单/企业运维/热门动效与AI/高频整页区块独立包 + 32 项零依赖视觉审查台 `p2-wave5-components-review.html`）
- [x] [P2+ / TASK-089 & TASK-090] Wave 5 原子上架（124 → 156 款 + `kit-wave5` 分包 0 告警）+ Showroom 156 款大库高能筛选器升级（仅看精选 ★ / 仅看已选 / 排序 / 清空与空态重置）
- [x] [P2+ / TASK-091..093] Wave 6 首批三包落地（+8 经典交互、+8 热门动效 AI、+8 高频业务区块，共 +24 款独立包与单测全绿）
- [x] [P2+ / TASK-094..099] 补齐 Wave 6 尾包（+8 经典数据）与 32 项零依赖视觉审查台（`p2-wave6-components-review.html`）+ Wave 7 首批三包（+24 款：`wave7-popular` / `wave7-blocks` / `wave7-classic-ui`）+ 第 8 跨框架原语 `popover`
- [x] [P2+ / TASK-100..105] Wave 6 原子上架（156 → 188 款 + `kit-wave6` 分包 0 告警）+ 补齐 Wave 7 尾包（+8）与 32 项零依赖视觉审查台（`p2-wave7-components-review.html`）+ 升级 `primitives-playground.html` 至八大原语（`popover`）+ 启动 Wave 8 首批两包（`wave8-popular` +8、`wave8-blocks` +8）
- [x] [P2+ / TASK-106..111] Wave 7 原子上架（188 → 220 款 + `kit-wave7` 分包 0 告警）+ 补齐 Wave 8 经典两包（+16）与 32 项零依赖视觉审查台（`p2-wave8-components-review.html`）+ 零依赖本地 Design System MCP Server（`scripts/mcp-server.mjs` / `hub.mjs mcp`）+ 第 9 跨框架原语 `combobox`
- [x] [P2+ / TASK-112..117] Wave 8 原子上架（220 → 252 款 + `kit-wave8` 分包 0 告警）+ 升级 `primitives-playground.html` 至九大原语（`combobox`）+ shadcn Registry v2 静态构建器（`build-shadcn-registry.mjs`）+ 2026 现代原生 CSS 实验室（`modern-css-2026-lab.html`）+ 第 10 原语 `sortable-list` + Section Composer 拼装引擎（`composer.ts`）与 64 区块 Preview-First 原型（`section-composer-review.html`）
- [x] [P2+ / TASK-118..123] Section Composer 正式接入 Showroom 主应用（`?view=composer`）+ `primitives-playground.html` 升级至十大原语（`sortable-list`）+ shadcn Registry v2 产线接线（`hub.mjs registry` + `build:pages` 输出 275 静态 JSON）+ 第 11 原语 `dialog-sheet` + MCP Server v2（7 工具 / 4 资源）+ Design Token 跨生态导出引擎（Style Dictionary / Figma Variables / Tailwind v4 `@theme` / SCSS）
- [x] [P2+ / TASK-124..129] Showroom `ExportDrawer` 接入四大跨生态 Token 格式（`token-formats.ts`）+ `primitives-playground.html` 升级至十一大原语（`dialog-sheet`）+ `hub.mjs tokens` CLI 接线 + 第 12 原语 `command-palette`（⌘K）+ MCP Server v2.1（8 工具 / 5 资源）+ `hub.mjs doctor` 6/6 全生态体检升级
- [x] [P2+ / TASK-130..131] 前端审美约束升级（旁路真源 `registry/taste-contracts.json` 20/20 预设与 4 套模板 + `schemas/taste-contracts.v1.schema.json` + MCP Server v2.2 自动挂载 `tasteContract` 与第 6 只读资源 + `doctor` 20/20 覆盖率体检，配套同步至 `agent-dev-kit`）
- [x] [P2+ / TASK-132..135] 升级 `primitives-playground.html` 至十二大原语大圆满（接入 `command-palette`）+ `SectionComposerView`（1440/768/390 视口切换 + URL 分享状态）+ Showroom `TasteContractPanel` 审美契约面板 + `hub.mjs export` 与浏览器导出器双向注入预设审美契约（CLI/浏览器 100% 逐字节一致）
- [ ] [Release / Prod] 手动推送本地 `main` 触发 `ui.zzxgrid.com`（含 `/r/*.json` 275 静态端点）生产全量发布验收 + 使用 `agent-dev-kit/scripts/sync_project.sh` 同步新版审美约束至业务仓库并执行真实页面实战校准
