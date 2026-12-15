# HANDOFF.md — UI-Design-Hub 交接记录

## 当前阶段
- **M0（已完成并 VERIFIED）**：
  - 四维 DTCG 2025.10 Token 源（10 色板 light/dark × 6 表面 × 3 密度 × 6 字体）与 15 套基准预设（`GOV-01` ~ `PRO-15`）已落库。
  - `scripts/hub.mjs`（`combos` / `build` / `export`）与 `scripts/verify-invariants.mjs`（I1–I8 + V01–V06）已合入 `main`，50/50 单元测试 + 跨任务端到端导出校验全绿。
- **部署决策**：公开 GitHub 仓库 + **Cloudflare Pages**（绑定自定义子域名）。

## 关键环境
- Node.js `v24.21.0` / npm `11.19.0` / pnpm（`/opt/homebrew/bin/pnpm`）
- 统一 Node.js ESM；M0 零第三方依赖，M1 `showroom/` 引入 Vite + React + Tailwind v4。

## 下一步（M1）
1. 搭建 `showroom/`（Style Showroom MVP）：15 套基准预设 + 四维实时旋钮 + 剪枝提示 + 深浅色 + 桌面/手机端适配 + `dashboard`/`states` 样板页 + 一键复制/导出 `DESIGN.md` & `tokens.css`。
2. 配置 Cloudflare Pages 构建脚本（`hub.mjs build` + Vite 打包 `showroom/dist` + `_redirects`）。
