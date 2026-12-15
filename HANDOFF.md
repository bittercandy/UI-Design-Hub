# HANDOFF.md — UI-Design-Hub 交接记录

## 当前阶段
- **M0（VERIFIED）**：四维 DTCG 2025.10 Token 源（10 色板 light/dark × 6 表面 × 3 密度 × 6 字体）、15 套基准预设、`scripts/hub.mjs` 与 `scripts/verify-invariants.mjs` 已合入 `main`，50/50 测试全绿。
- **M1（VERIFIED）**：`showroom/`（Vite 8 + React 19 + Tailwind v4）Style Showroom 选品画廊已合入 `main`，含 15 套预设、794+ 四维实时搭配（6.5ms 换肤）、4 套中文全要素样板页（`dashboard`/`states`/`form`/`reading`）、真实多视口 iframe、浅深分屏、2/4 宫格对比、15→8→4→3 匿名盲选淘汰赛、一键导出抽屉（与 CLI 逐字节一致）及手机端底部抽屉（≥44px 触控）。
- **部署配置（就绪）**：根目录已配置 `.nvmrc`（`24`）、`npm run build:pages` 与 `showroom/public/_redirects`。Cloudflare Pages 推荐设置：
  - Build command：`npm run build:pages`
  - Build output directory：`showroom/dist`
  - Environment variable：`NODE_VERSION=24`（`scripts/hub.mjs` 依赖 Node 24.2+ 的 `import.meta.main`）

## 关键实测结论
- Tailwind v4 `@theme inline` 中 `--spacing: var(--density-unit)` 原生生效，无需退路方案；基于间距刻度的固定宽应改用容器刻度（`w-xs` 等），外壳自身挂固定皮肤 `graphite × flat × comfortable × neutral-sans`。

## 下一步
1. 推送公开 GitHub 仓库并连接 Cloudflare Pages 绑定自定义子域名上线体验。
2. 按需启动 M2：接入 `@fontsource` Web 字体增强字体性格区分度、补齐 Google Drive 冷层（`manifest.json` + `rclone`）、把 `verify-invariants.mjs` 挂载到 `agent-dev-kit/scripts/finish_batch.py`。
