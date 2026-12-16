# HANDOFF.md — UI-Design-Hub 交接记录

## 当前阶段（全库 120/120 测试全绿，可直接上线 Cloudflare Pages）
- **M0（VERIFIED）**：四维 DTCG 2025.10 Token 源（10 色板 light/dark × 6 表面 × 3 密度 × 6 字体）、15 套基准预设、`scripts/hub.mjs` 与 `scripts/verify-invariants.mjs`（50/50 PASS）。
- **M1（VERIFIED）**：`showroom/`（Vite 8 + React 19 + Tailwind v4）Style Showroom，含 15 套预设、794+ 四维实时搭配（6.5ms 换肤）、多视口 iframe、浅深分屏、2/4 宫格对比、15→8→4→3 盲选淘汰赛、一键导出抽屉（与 CLI 逐字节一致）与手机端适配。
- **M2 Craft Lab（VERIFIED，`TASK-004`）**：
  - 9 大类 **精确 100 个真实可交互 Vibe Coding 术语 Live Demo**（视觉风格 11 / 光影纹理 13 / 动画 13 / 鼠标交互 10 / 滚动 10 / 字体排印 10 / 布局 11 / UX 模式 14 / AI 原生 UX 8）。
  - 配方拼装器（防光污染与冲突提醒、持久化 `localStorage`、一键生成精准中英 Vibe Prompt，并融合进 `ExportDrawer` 的 `DESIGN.md` §11）。
  - 第 5 套标杆样板页 **`bento`（高级 Bento 展示台）** + 5 套 `@fontsource` 开源拉丁 Web 字体（Inter / IBM Plex Sans / Source Serif 4 / JetBrains Mono / Space Grotesk）。
- **M2 沉浸式活体主页（VERIFIED，`TASK-005`）**：
  - 默认打开 `/` 直接进入**活体展示台（Living Showcase）**：整页直接承载当前主题与叠加特效（高对比悬浮胶囊顶栏 + 大标题 Hero + 活体 Bento 卡片群 + 实时互动组件）。
  - **15 套预设一键条 + 可展开四维旋钮 + 9 大类 100 术语交互墙**直接平铺在首页，零深层隐藏。
  - **悬停 120ms 防抖整页预览 + 点击锁定叠加**：悬停任意预设、四维选项或全页特效术语，整个主页实时变身，移开恢复，点击锁定叠加进配方；交互组件类术语（如 `⌘K 命令面板`、抽屉、底部面板、灯箱、AI 审批卡等）直接在主页真实弹出并可加入配方。
  - 悬浮顶栏常驻「悬停预览 开/关」、已叠加计数与一键重置、以及一键切回「多视口样板 / 对比 / 盲选 / 导出」视图；手机端默认改为点击触发。`showroom/dist` 总计 1.9 MB（70/70 Vitest + 50/50 M0 = 120/120 PASS）。

## Cloudflare Pages 部署参数
- **Build command**：`npm run build:pages`
- **Build output directory**：`showroom/dist`
- **Environment variable**：`NODE_VERSION=24`（配合根目录 `.nvmrc` 双保险）

## 下一步
1. 推公开 GitHub 仓库并连 Cloudflare Pages 上线体验（绑定自定义子域名）。
2. 后续按需推进 M3：Google Drive 冷层 `manifest.json` + `rclone` 同步、`agent-dev-kit/scripts/finish_batch.py` 门禁挂载、上游开源方案池收编。
