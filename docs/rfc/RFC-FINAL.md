# RFC-FINAL — UI Design Hub 合审定稿与分阶段路线

> 日期：2026-12-15 · 状态：**已裁决（Executable Baseline）**
> 上游依据：`docs/rfc/RFC-CLAUDE-DESIGN.md`（视觉选品与 Token 契约） + `docs/rfc/RFC-CODEX-ENGINEERING.md`（冷热分层、合规与门禁）

## 1. 核心裁决（解决两份 RFC 的 4 处分歧）

1. **统一工具链语言为 Node.js ESM（Node 24+）**：
   - CLI（`scripts/hub.mjs`）与防漂移校验器（`scripts/verify-invariants.mjs`）均采用**零外部依赖 Node.js ESM**，与 Showroom（Vite + React + Tailwind v4）保持单工具链。
   - `agent-dev-kit/scripts/finish_batch.py` 后续直接通过 `node scripts/verify-invariants.mjs --json` 挂载。
2. **语义 Token 契约采纳 shadcn 原生语义名 + 维度前缀**：
   - 颜色归 Palette：沿用 shadcn/ui 标准语义键（`--background`、`--foreground`、`--primary`、`--muted-foreground`、`--accent` 仅作 hover/选中、`--destructive`、`--border`、`--chart-1..5`、`--sidebar*`）+ 登记扩展键（`--brand`、`--success`、`--warning`、`--info`、`--destructive-foreground`、`--surface-sunken`、`--overlay`、`--chart-6..8`），色值统一用 `oklch()`。
   - 表面归 Surface：`--radius`、`--surface-border-width`、`--surface-shadow-sm/md/lg`、`--surface-blur`、`--surface-texture`、`--surface-card-alpha`。
   - 密度归 Density：`--density-unit`、`--density-control-sm/md/lg`、`--density-text-base`、`--density-leading`、`--density-row`、`--density-icon`。
   - 字体归 Typography：`--typo-body`、`--typo-heading`、`--typo-mono`、`--typo-numeric`、`--typo-scale-ratio`、`--typo-weight-heading/body/strong`、`--typo-tracking-heading`。
   - 不变量归 Base：`--base-z-*`、`--base-duration-*`、`--base-ease-out`、`--base-touch-min`（44px）、`--base-icon-stroke`（1.75）。
   - **换皮铁律**：`theme.css` 永不变，`tokens.css` 为唯一可替换皮肤文件；导出 `tokens.json` 时同时附带 `agent-dev-kit/visual/templates/tokens.json` 兼容映射字段。
3. **Showroom 采用双轨形态**：
   - 本地选品画廊（`showroom/`）：Vite + React + Tailwind v4 + shadcn 真实组件栈，支持桌面与手机端（`--host`）自由切预设、调四维旋钮、对比与匿名盲选。
   - 项目级审片门禁（`review.html`）：导出给目标项目时保持**零依赖单文件 HTML**。
4. **先热后冷、快速见效**：
   - **M0（当前）**：四维 DTCG 源（10 色板 × 6 表面 × 3 密度 × 6 字体）+ 15 套基准预设 + `hub.mjs` 编译/枚举/导出引擎 + `verify-invariants.mjs` 确定性门禁。
   - **M1**：Style Showroom MVP（15 套基准预设 + 四维实时旋钮 + 深浅色 + 桌面/手机适配 + `dashboard`/`states` 样板页 + 一键复制/导出 `DESIGN.md` & `tokens.css`）。
   - **M2**：盲选淘汰赛 + 多宫格对比 + 其余 4 套样板页（`form`/`reading`/`mobile`/`datawall`）+ `manifest.json` & `rclone` Google Drive 冷层同步 + 接入 `agent-dev-kit/scripts/finish_batch.py`。
   - **M3**：按 Codex 合规边界批量收编 `awesome-design-md` / `ui-ux-pro-max-skill` / `tweakcn` 扩充预设池。

## 2. 权威目录树（M0–M1 热层）

```text
UI-Design-Hub/
├── AGENTS.md / CLAUDE.md / MODEL_MATRIX.md / LESSONS.md
├── TASKS.md / HANDOFF.md / BACKLOG.md
├── docs/rfc/
│   ├── RFC-FINAL.md
│   ├── RFC-CLAUDE-DESIGN.md
│   └── RFC-CODEX-ENGINEERING.md
├── tokens/
│   ├── base.tokens.json
│   ├── resolver.json
│   ├── palette/<id>.light.tokens.json & <id>.dark.tokens.json   (10×2)
│   ├── surface/<id>.tokens.json                                 (6)
│   ├── density/<id>.tokens.json                                 (3)
│   └── typography/<id>.tokens.json                              (6)
├── registry/
│   ├── token-registry.json
│   └── compat-rules.json
├── presets/<ID>.preset.json                                     (15)
├── templates/
│   ├── theme.css
│   ├── DESIGN.md.tmpl
│   └── agent-snippets/
├── scripts/
│   ├── hub.mjs
│   ├── verify-invariants.mjs
│   ├── finish_batch.py
│   └── wt.sh
├── showroom/                                                    (M1)
└── tests/
```
