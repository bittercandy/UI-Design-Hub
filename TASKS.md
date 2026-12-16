# TASKS.md — UI-Design-Hub 任务账本

> 当前进度：**M0–M2（`TASK-001` ~ `TASK-004`）已全部 VERIFIED** · 进行中：**`TASK-005` 沉浸式活体主页（首页直铺主题与 100 术语 + 悬停/点击整页实时变身）**
> 权威规范：`docs/rfc/RFC-FINAL.md`、`docs/rfc/RFC-CLAUDE-DESIGN.md`、`docs/rfc/RFC-CODEX-ENGINEERING.md`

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

---

## TASK-005：沉浸式活体主页（首页直铺 15 套主题与 100 术语 + 悬停/点击整页实时变身）
- **Status**: `IN_PROGRESS`
- **Owner**: Claude Code (`Opus 5.5 @ High`, `[ARCH/HARD]`)
- **Worktree**: `.worktrees/TASK-005`
- **Allowed Paths**:
  - `showroom/**`
- **Acceptance Criteria**:
  1. **主页重构为“沉浸式活体展示台（Living Showcase）”**：默认打开 `/` 不再是素颜灰外壳 + 小 iframe，而是整个主页直接承载当前主题（15 预设 × 4 维 × 深浅色）与叠加特效的高级首屏（悬浮高对比胶囊顶栏 + 大标题 Hero + 活体 Bento 卡片群 + 实时互动组件）。
  2. **15 套预设与 100 术语直接铺在主页，零深层隐藏**：首屏下方紧跟「15 套预设一键条 + 可展开四维旋钮」和「9 大类 · 100 术语交互墙」（支持分类、场景标签与中英文搜索）。
  3. **悬停整页预览（120ms 防抖）+ 点击锁定叠加**：
     - 悬停任意预设/四维选项 → 整个主页实时临时切换主题，移开恢复，点击锁定。
     - 悬停支持整页变身的术语（覆盖视觉风格、光影纹理、动画、鼠标交互、字体排印、布局等 ≥45 项）→ 整个主页实时临时套用对应效果（背景极光/网格渐变/点阵/半调/胶片颗粒/双色调，卡片玻璃/液态玻璃/新拟物/黏土/粗野/边框流光/聚光灯/高光/发光/3D 倾斜/悬停浮起，标题渐变/描边/乱码/打字机/故障，顶栏渐进模糊/灵动岛等）；移开恢复，点击锁定叠加进配方（再点取消）。
     - 点击交互/组件类术语（如 `⌘K 命令面板`、`AI 人机审批卡`、`抽屉`、`底部面板`、`灯箱`、`乐观 UI` 等）时，在主页真实弹出/触发互动演示并支持加入配方。
  4. **防翻车护栏**：顶部悬浮胶囊常驻「悬停预览 开/关」开关、「已叠加 N 项 · 一键重置」与「导出配方 / DESIGN.md」入口，且胶囊自身保证高对比可读；手机端（`<768px`）默认关闭悬停预览改为点击切换，触控目标 ≥44px。
  5. **完整保留原有工具视图**：顶栏一键可切回原有「多视口样板 / 对比 / 盲选 / 导出」视图，不破坏原有 51 项 Vitest 与 50 项 M0 测试（含浏览器导出与 CLI 逐字节一致）。
  6. **验收通过**：`npm --prefix showroom run typecheck` 0 错误、`npm --prefix showroom test` 全绿（含新增活体主页效果映射与防抖/叠加逻辑单测）、`npm run build:pages` 0 报错、`npm test` 50/50 全绿、桌面（1440×900）与手机（375 宽）浏览器实测 0 控制台报错。
- **Changed Files**: *(待执行完毕回填)*
- **Smoke Test Result**: *(待执行完毕回填)*
