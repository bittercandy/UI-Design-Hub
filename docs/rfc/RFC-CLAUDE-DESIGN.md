# RFC：ui-design-hub 视觉选品体系、画廊交互与多模型防漂移规范

| 字段 | 内容 |
| :--- | :--- |
| 编号 / 版本 | `RFC-UIHUB-001` / `v0.1-draft` |
| 起草方 | Claude Code（Opus 5.5 @ High，`[ARCH/HARD]`） |
| 日期 | 2026-12-15 |
| 状态 | 草案，待用户审阅 |
| 目标仓库 | `~/Projects/ui-design-hub`（尚未创建；创建需用户授权，见 §10） |
| 上游依据 | `AGENTS.md` §1/§8、`visual/README.md`、`visual/templates/DESIGN_BIBLE.md`、`visual/templates/tokens.json`、`skills/pm-dispatch/SKILL.md` §5.6 |
| 本轮边界 | 只出方案文档；不改业务代码，不执行 `git commit` / `git push` |

---

## 0. 摘要

一句话概括：**用 4 个正交维度拼出几百种可盲选的风格，用 1 份语义 Token 契约让换皮肤只需替换一个 CSS 文件，再用 1 份锁定的 `DESIGN.md` 和一套可脚本化的“视觉不变量”约束多个模型协同开发。**

```
 选品阶段（ui-design-hub）                         项目阶段（各业务仓库）
┌──────────────────────────────┐   导出/锁定   ┌───────────────────────────────────┐
│ 4 维 Token 源（DTCG）          │ ───────────▶ │ design/DESIGN.md   ← 投喂所有 Agent  │
│ 15 套基准预设 + 自由组合        │              │ design/tokens.json ← 数值真源       │
│ Style Showroom（盲选/对比/导出） │              │ design/tokens.css  ← 唯一可换皮文件  │
└──────────────────────────────┘              │ design/hub-lock.json ← 防漂移锚点   │
                                              │ review.html（§5.6 Preview-First 门禁）│
                                              └───────────────────────────────────┘
```

### 0.1 联网同步结论（2026-12 生态核对）

| 主题 | 现状 | 对本方案的影响 |
| :--- | :--- | :--- |
| DTCG 格式 | 2025-10-28 发布首个稳定版 **2025.10**，含 Format Module 与 **Resolver Module**（以 sets + modifiers 处理主题、模式、尺寸等上下文）。它是社区组报告，不是 W3C 正式标准 | Token 源全部用 DTCG 2025.10；深浅色、四维选择都建模为 Resolver 的 modifier |
| Style Dictionary | v5 以 DTCG 2025.10 为基础格式，推荐使用 `.tokens.json` 扩展名 | 构建链选 SD v5；文件命名统一为 `*.tokens.json` |
| Tailwind CSS v4 | CSS-first 配置：由 `@theme` 命名空间（`--color-*`、`--font-*`、`--radius-*`、`--shadow-*`、`--spacing`…）生成工具类 | 不再生成 `tailwind.config.js`，只输出 CSS 变量 |
| shadcn/ui | 官方推荐 CSS 变量主题：在 `:root` / `.dark` 中定义变量，再用 `@theme inline` 注册；色值统一用 `oklch()` | 语义层直接沿用 shadcn 变量名，扩展变量走登记制 |
| 主题编辑器生态 | tweakcn 等工具可以编辑和导出 shadcn 主题 CSS，但没有文档化的 DTCG 往返通路 | 只把它们当作调色参考，不作为真源；真源只能是 DTCG |
| `DESIGN.md` | Google Stitch 以 Apache 2.0 开源了 `DESIGN.md` 格式（项目根目录的 Markdown 设计系统说明，供编码 Agent 读取），并在 npm 提供 `@google/design.md` 校验工具（信息多来自二手资料，接入前需核对官方文档） | 本方案的 `DESIGN.md` 骨架保持纯 Markdown + YAML 头，尽量兼容 Stitch 约定；能否用官方 lint 在 M3 再评估 |

### 0.2 本 RFC 的验收标准（由 Agent 拟定）

1. 四维矩阵给出每个维度的取值、负责的 Token、组合剪枝规则，并能算出 ≥100 个有效组合。
2. 给出 12–16 套基准预设，每套写明适用场景、视觉特征和区分点；任意两套至少有 2 个维度不同。
3. Token 命名表能从 DTCG 路径一路对应到 CSS 变量、Tailwind `@theme`、shadcn 变量，并说明“只换 `tokens.css`”这条约束靠什么保证。
4. Showroom 规格覆盖样板页、切换条、四维旋钮、视口与深浅色、盲选、导出，并写清与 `review.html` 门禁的衔接。
5. 给出可直接投喂的 `DESIGN.md` 骨架、Anti-Patterns 清单、跨模型视觉不变量校验清单（含可脚本化部分）。

---

## 1. 背景、目标与非目标

### 1.1 背景
- 现有 `visual/` 底座解决了“单项目内锁定视觉圣经 + Preview-First”的问题，但开工前缺少**一批差异明显、能并排比较的现成风格**。结果是每个新项目都从空白模板起草，审美确认来回多轮。
- 多模型协同（Codex / Claude Code / Antigravity）时，各模型都有自己的“默认审美”（例如偏爱紫蓝渐变、圆角白卡片、`slate-*` 硬编码），跨会话会出现**风格漂移**。

### 1.2 目标
- **G1 选品**：让用户在项目开工前，从几百种组合中用肉眼盲选 1 套风格，用时控制在 15 分钟内。
- **G2 锁定**：选定后一键导出 `DESIGN.md` + `tokens.css` + `tokens.json` + `hub-lock.json` 到项目 `design/` 目录。
- **G3 防漂移**：任何模型接手都能用同一份清单校验，其中自动化部分用退出码 0/1 裁决。

### 1.3 非目标
- 不做 Figma 插件，不做在线 SaaS，也不做组件库发布到 npm。
- 不覆盖游戏美术轨道 B1/B2，它们仍由 `docs/AI_VISUAL_PIPELINE.md` 负责；本 RFC 只管产品 UI（轨道 A）。
- 不替代项目级 `review.html` 门禁，Showroom 只负责门禁之前的选型。

---

## 2. 仓库结构与冷热分层

### 2.1 目录结构（热层，Git）

```
ui-design-hub/
├── AGENTS.md                      # 引用 agent-dev-kit 规范 + 本仓库补充
├── CLAUDE.md                      # @AGENTS.md
├── README.md
├── tokens/                        # DTCG 2025.10 源（唯一数值真源）
│   ├── base.tokens.json           # 不变量：断点、z-index、动效曲线、图标规格、触控下限
│   ├── palette/<id>.light.tokens.json
│   ├── palette/<id>.dark.tokens.json
│   ├── surface/<id>.tokens.json
│   ├── density/<id>.tokens.json
│   ├── typography/<id>.tokens.json
│   └── resolver.json              # DTCG Resolver：palette/surface/density/typography/mode 五个 modifier
├── registry/
│   ├── token-registry.json        # 语义变量白名单（§4 命名表从这里生成）
│   └── compat-rules.json          # 组合剪枝规则（§3.3）
├── presets/<ID>.preset.json       # 基准预设（§3.4）
├── build/                         # Style Dictionary v5 配置 + compose 脚本
├── showroom/                      # 选品画廊（Vite + React + Tailwind v4 + shadcn/ui）
│   └── src/
│       ├── samples/               # 固定全要素业务样板页（§5.2）
│       ├── components/ui/         # shadcn copy-in 组件（禁止按皮肤分叉）
│       └── fixtures/              # 固定种子数据与中文文案
├── templates/
│   ├── DESIGN.md.tmpl             # §6 骨架
│   ├── theme.css                  # 不变的 @theme inline 映射（§4.4）
│   └── agent-snippets/            # 给 AGENTS.md / CLAUDE.md / GEMINI.md 的引用片段
├── scripts/
│   ├── hub.mjs                    # CLI：build / combos / export / verify
│   └── verify-invariants.mjs      # §8 自动化校验（也会随导出拷到项目里）
├── refs/INDEX.md                  # 冷层索引：Drive 链接 + 用途 + sha256
└── dist/                          # 构建产物（.gitignore）
```

### 2.2 冷层（Google Drive）

| 放 Drive | 留 Git |
| :--- | :--- |
| 情绪板原图、竞品截图集、录屏、字体样张 PDF、Figma 导出包 | Token 源、预设、Showroom 代码、模板、脚本 |
| 每套预设的全尺寸截图归档 | 每套预设 1 张 ≤150 KB 的 WebP 缩略图（`presets/thumbs/`） |

- 硬规则：Git 中单个二进制文件 ≤500 KB，由 pre-commit 脚本检查（M0 实现）。
- `refs/INDEX.md` 每行格式：`- [用途] 描述 | Drive 链接 | sha256 前 12 位 | 关联预设 ID`。Agent 只能读这个索引，不能假定自己能访问 Drive。

---

## 3. 正交风格维度矩阵

### 3.1 设计原则：每个维度只拥有一组互不重叠的 Token

正交的含义是：**每个维度只能写自己名下的变量，不能读写其他维度的原始值。** 跨维度只允许引用 Palette 的语义色，例如 Glass 表面用 `color-mix()` 去混合 `--card`。这样任意组合都不会互相覆盖，组合数等于各维度取值数相乘。

| 维度 | 拥有的 Token（运行时变量前缀） | 不允许碰的东西 |
| :--- | :--- | :--- |
| **Palette 色板** | 全部语义色：shadcn 标准色名 + 登记过的扩展色（`--background`、`--primary`、`--chart-1`…`--success`…） | 圆角、阴影、间距、字体 |
| **Surface 表面材质** | `--radius`、`--surface-*`（描边宽度、阴影、模糊、纹理、层级透明度） | 任何十六进制或 oklch 色值；只能 `color-mix()` 引用 Palette 变量 |
| **Density 信息密度** | `--density-*`（基础间距单位、控件高度、基础字号、行高、表格行高、图标尺寸） | 字体族、字重、颜色 |
| **Typography 字体性格** | `--typo-*`（字体族、字重、字号比例、字距、数字特性） | 基础字号（归 Density）、颜色 |
| **Base 不变量**（不参与选择） | `--base-*`（断点、z-index、动效曲线、触控下限 44px、图标描边） | 所有预设共享，只能走 RFC 修改 |

> 关键解耦：**Density 决定基础字号 `--density-text-base`，Typography 决定字号比例 `--typo-scale-ratio`**。两者相乘得到整套字号阶梯，所以“紧凑 + 衬线”与“宽松 + 衬线”都能自然成立。

### 3.2 各维度取值

#### Palette（10 种；每种都必须同时提供 light 与 dark，语义键完全对称）

数值是首版种子，进 Showroom 后再调。所有正文前景色与背景色组合须满足对比度 ≥4.5:1，大字 ≥3:1。

| ID | 名称 | 性格 | light 背景 / 前景 / 主色（OKLCH） | 备注 |
| :--- | :--- | :--- | :--- | :--- |
| `graphite` | 石墨 | 冷静、中性、可信 | `0.985 0 0` / `0.21 0.006 265` / 钴蓝 `0.50 0.15 255` | 默认的专业工具底色 |
| `civic` | 政务藏青 | 庄重、克制、权威 | `0.98 0.004 250` / `0.24 0.03 255` / 藏青 `0.42 0.12 255` | 中国红 `0.55 0.20 27` 只用于告警和印章类强调 |
| `paper` | 宣纸 | 温润、书卷、安静 | `0.972 0.012 85` / `0.26 0.015 60` / 朱砂 `0.55 0.15 32` | 与现有 `visual/templates/tokens.json` 的 paper/ink/accent 一致 |
| `moss` | 苔痕 | 自然、松弛、耐看 | `0.97 0.01 130` / `0.27 0.02 140` / 苔绿 `0.50 0.08 145` | 辅助色赭石 `0.60 0.11 60` |
| `ink-night` | 深墨 | 沉浸、低光、专注 | dark 优先：`0.18 0.015 250` / `0.92 0.01 240` / 冷青 `0.75 0.11 200` | light 版为“灰青纸面” |
| `sand` | 砂岩 | 温暖、手作、友好 | `0.965 0.01 70` / `0.28 0.02 50` / 陶土 `0.60 0.14 45` | |
| `mono` | 纯黑白 | 极简、锋利、编辑感 | `1 0 0` / `0.15 0 0` / 主色即前景色 `0.15 0 0` | 唯一信号色：黄 `0.88 0.17 95` |
| `ocean-data` | 深海数据 | 夜间、指挥、多序列 | dark 优先：`0.20 0.04 250` / `0.93 0.02 230` / `0.78 0.13 220` | 自带 8 色分类图表色，红绿色弱可辨 |
| `plum` | 茄紫 | 个性、柔和、私人 | `0.975 0.008 330` / `0.25 0.03 330` / `0.45 0.10 340` | 只用纯色，**禁止**与蓝色做渐变（Anti-slop） |
| `signal` | 高对比 | 无障碍、公共服务 | `1 0 0` / `0.10 0 0` / `0.40 0.18 260` | 达到 AAA 级（≥7:1），焦点环为黑黄双色 |

#### Surface（6 种）

| ID | 名称 | 圆角 `--radius` | 描边 | 阴影 | 特殊 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `flat` | 扁平描边 | 4px | 1px `--border` | 无 | 只靠描边和留白分层 |
| `soft` | 柔和浮层 | 12px | 无，或极淡描边 | 低扩散双层阴影 | 卡片轻微浮起 |
| `paper` | 纸面 | 2px | 发丝线（0.5px 或 1px 半透明） | 无 | 背景叠 2% 噪点纹理；用分隔线代替卡片 |
| `glass` | 磨砂 | 16px | 1px 半透明亮边 | 中阴影 | `backdrop-filter: blur(16px)`，卡片背景为 `color-mix(in oklch, var(--card) 72%, transparent)` |
| `brutal` | 硬边 | 0 | 2px 实线，用前景色 | 4px 偏移硬阴影，无模糊 | 按压时阴影归零并位移 |
| `inset` | 桌面原生 | 6px | 1px | 内凹面板 + 极轻外阴影 | 侧栏和面板凹陷，接近 macOS / Windows 11 原生工具 |

#### Density（3 种）

| ID | 基础间距单位 `--density-unit` | 控件高度 sm / md / lg | 基础字号 | 正文行高 | 表格行高 | 图标 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `compact` | 0.2rem（3.2px） | 28 / 32 / 36 px | 13px | 1.45 | 32px | 16px |
| `comfortable` | 0.25rem（4px，Tailwind 默认） | 32 / 36 / 44 px | 14px | 1.55 | 44px | 18px |
| `spacious` | 0.3rem（4.8px） | 36 / 44 / 52 px | 16px | 1.7 | 56px | 20px |

> 移动端硬约束：视口宽度 <768px 时，无论选哪档密度，可点击区域都 ≥44×44px（由 `--base-touch-min` 保证，不归 Density 管）。

#### Typography（6 种；字体全部为 OFL 等开源许可，可自托管）

| ID | 名称 | 标题 | 正文 | 数字 / 代码 | 字号比例 | 性格 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `neutral-sans` | 中性无衬线 | Inter / 思源黑体 | 同标题 | Inter `tnum` / JetBrains Mono | 1.200 | 透明、工具感 |
| `humanist` | 人文无衬线 | IBM Plex Sans / 思源黑体 | 同标题 | IBM Plex Mono | 1.250 | 亲和、略带温度 |
| `serif-reading` | 衬线阅读 | Source Serif 4 / 思源宋体 | 同标题 | Source Code Pro | 1.250 | 长文阅读 |
| `mono-tech` | 等宽技术 | JetBrains Mono | Inter / 思源黑体 | JetBrains Mono | 1.200 | 开发者、终端感 |
| `display-grotesk` | 展示怪诞体 | Space Grotesk（粗） / 思源黑体 Heavy | Inter / 思源黑体 | Space Grotesk `tnum` | 1.333 | 大数字、海报感 |
| `song-kai` | 宋楷人文 | 思源宋体 | 霞鹜文楷（LXGW WenKai） | Source Code Pro | 1.250 | 东方书卷气 |

- 中文字体体积很大：Showroom 用 `@fontsource` 或对应字体包的 `unicode-range` 分片按需加载；项目侧默认先用系统字体栈兜底（`PingFang SC`、`Microsoft YaHei`、`Noto Sans CJK SC`），Web 字体作为增强。
- 零依赖的 `review.html` 不内嵌 CJK Web 字体，只用系统字体栈；在说明里注明“字形以真机为准”。

### 3.3 组合计数与剪枝

原始组合：10 × 6 × 3 × 6 = **1080**。以下规则写在 `registry/compat-rules.json`，由 `hub combos --valid` 计算：

| 规则 | 内容 | 理由 |
| :--- | :--- | :--- |
| R1 | `glass` 只能配 dark 优先色板（`ink-night`、`ocean-data`），或在 `mode=dark` 下使用 | 浅色背景上的磨砂对比度差，最容易变成 AI 味 |
| R2 | `brutal` 不配 `serif-reading`、`song-kai` | 质感冲突 |
| R3 | `signal` 只配 `flat` / `brutal`，且不配 `compact` | 保住 AAA 与大触控区 |
| R4 | `paper` 表面不配 `ocean-data` | 纸面纹理与大屏数据语境冲突 |

剪枝后约 **780** 个有效组合（实际数以 `hub combos --valid` 为准），远超 100。Showroom 的“随机探索”只从有效组合里抽样。

**区分度门槛**（新增预设时强制执行）：
1. 与每个已有预设**至少 2 个维度不同**；
2. 只有 Palette 相同的两套预设，主色 OKLCH 色相差 ≥30°，或明度差 ≥0.15。

### 3.4 首批 15 套基准预设

命名规则：`<场景前缀>-<序号>`。前缀含义：`GOV` 政务、`PRO` 专业工具、`READ` 阅读笔记、`DESK` 桌面工具、`CRE` 创意、`DATA` 数据大屏、`A11Y` 无障碍、`MOB` 移动端。

| ID | 中文名 | Palette × Surface × Density × Typography | 适用场景 | 视觉特征 | 与相近预设的区别 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GOV-01` | 政务端稳 | civic × flat × compact × neutral-sans | 审批流、政务内网后台、档案管理 | 藏青侧栏，白底细描边，表格密集，红色只用于告警 | 对比 MOB-14：同色板，但密度高、无阴影，偏办公桌面 |
| `PRO-02` | 石墨控制台 | graphite × flat × compact × mono-tech | DevOps 控制台、API 管理、配置中心 | 等宽标题与数字，钴蓝主操作，信息高度结构化 | 对比 PRO-15：等宽、扁平、紧凑，工程味更重 |
| `PRO-03` | 清单表格 | mono × flat × compact × humanist | 重 CRUD、类电子表格、库存台账 | 黑白为主，黄色只标关键状态，网格线清晰 | 对比 GOV-01：无彩色主色，靠单一信号色引导视线 |
| `READ-04` | 宣纸书房 | paper × paper × spacious × song-kai | 阅读器、笔记、古籍/文史知识库 | 米白纸面，噪点纹理，宋体标题配楷体正文，朱砂点缀 | 对比 CRE-10：更安静，楷体正文，书卷气更浓 |
| `READ-05` | 夜读 | ink-night × flat × comfortable × serif-reading | 夜间阅读、长文写作、RSS | 深墨底，冷青链接，衬线正文，低光不刺眼 | 对比 DATA-12：同色板，但衬线、宽松，面向阅读 |
| `READ-06` | 苔痕笔记 | moss × soft × comfortable × humanist | 知识库、双链笔记、个人 Wiki | 灰绿底，柔和浮层，人文字体，松弛耐看 | 对比 MOB-14：色温更暖、更自然，非政务语境 |
| `DESK-07` | 原生桌面 | sand × inset × comfortable × neutral-sans | Tauri/Electron 轻量工具、本地文件管理 | 暖灰内凹面板，侧栏凹陷，接近系统原生控件 | 对比 DESK-08：暖色、中性字体、更像系统应用 |
| `DESK-08` | 私人效率 | plum × inset × compact × humanist | 待办、番茄钟、个人记账 | 茄紫点缀，紧凑内凹面板，个性但不张扬 | 对比 DESK-07：更紧凑，色彩更有个性 |
| `CRE-09` | 硬核野兽派 | mono × brutal × comfortable × display-grotesk | 作品集、活动页、独立产品官网 | 0 圆角，2px 黑边，硬偏移阴影，粗怪诞体大标题 | 全库唯一的 brutal，辨识度最高 |
| `CRE-10` | 陶土杂志 | sand × paper × spacious × serif-reading | 品牌内容站、博客、杂志式落地页 | 衬线大标题，陶土色强调，发丝分隔线，大留白 | 对比 READ-04：偏编辑排版，西文衬线主导 |
| `DATA-11` | 深海指挥舱 | ocean-data × glass × compact × display-grotesk | 数据大屏、运营监控、指挥中心 | 深蓝底，磨砂面板，大号怪诞体数字，8 色图表 | 全库唯一的 glass；默认深色 |
| `DATA-12` | 终端值守 | ink-night × inset × compact × mono-tech | 日志检索、告警值守、运维面板 | 深墨内凹面板，等宽全局，冷青高亮 | 对比 DATA-11：没有磨砂，更像终端，信息更密 |
| `A11Y-13` | 高对比无障碍 | signal × flat × spacious × neutral-sans | 公共服务、适老化、政务办事大厅终端 | AAA 对比，粗焦点环，大字大控件 | 全库唯一 AAA 级 |
| `MOB-14` | 轻办事 | civic × soft × spacious × humanist | 政务/民生 C 端办事 App、H5 | 藏青主色，柔和卡片，宽松大控件，亲和字体 | 对比 GOV-01：面向群众而非公务员 |
| `PRO-15` | 分析报表 | graphite × soft × comfortable × display-grotesk | BI、SaaS 分析后台、增长看板 | 柔和浮层卡片，大号 KPI 数字，图表色完整 | 对比 PRO-02：更有“产品感”，适合给业务方看 |

覆盖检查：10 个色板、6 种表面、3 档密度、6 种字体都至少出现 1 次；任意两套至少有 2 个维度不同（已逐对核对）。

`presets/<ID>.preset.json` 结构：

```json
{
  "id": "READ-04",
  "name": "宣纸书房",
  "version": "1.0.0",
  "status": "approved",
  "dims": { "palette": "paper", "surface": "paper", "density": "spacious", "typography": "song-kai" },
  "defaultMode": "light",
  "scenes": ["阅读器", "笔记", "文史知识库"],
  "keywords": { "positive": ["温润", "书卷", "安静"], "negative": ["冰冷后台", "荧光赛博", "塑料感"] },
  "memoryPoint": "米白纸纹 + 宋楷组合 + 朱砂小面积点缀",
  "thumb": "presets/thumbs/READ-04.webp"
}
```

`keywords` 与 `memoryPoint` 会直接回填到项目的 `DESIGN_BIBLE.md` §1。

---

## 4. 统一语义 Token 契约

### 4.1 三层结构

```
primitive（原始值，只在色板/维度文件内部使用）
   └─▶ semantic（语义变量 = 运行时 CSS 变量，组件只能用这一层）
          └─▶ component（少量组件级变量，只引用 semantic，例如 --sidebar-width）
```

命名铁律：
1. **语义色直接沿用 shadcn/ui 变量名**（`background`、`primary`、`muted-foreground`…），减少映射损耗，也让 shadcn 组件开箱可用。
2. **非颜色变量按维度加前缀**（`--surface-*`、`--density-*`、`--typo-*`、`--base-*`），看名字就知道归哪个维度，也方便 verify 脚本校验所有权。
3. **运行时变量名不能与 Tailwind 命名空间同名**（例如不能叫 `--font-heading`），否则在 `@theme inline` 中会出现 `--font-heading: var(--font-heading)` 这样的自引用。唯一例外是 shadcn 约定的 `--radius`。
4. 新增变量必须先登记到 `registry/token-registry.json`；verify 脚本遇到未登记的自定义属性直接失败。

> ⚠️ 命名陷阱：shadcn 的 `accent` **不是品牌强调色**，而是悬停或选中时的浅底色。品牌强调色请用扩展变量 `brand`。这是多模型最常见的误用之一，写进了 Anti-Patterns。

### 4.2 命名对照表

DTCG 路径从 `semantic.` 下一级开始写；运行时 CSS 变量定义在 `tokens.css` 的 `:root` / `.dark` 中；Tailwind 映射写在 `theme.css` 的 `@theme inline` 中。

#### 颜色（归 Palette）

| DTCG 路径 | 运行时 CSS 变量 | Tailwind `@theme inline` | 工具类示例 | shadcn | 用途 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `color.background` | `--background` | `--color-background` | `bg-background` | ✅ | 页面底色 |
| `color.foreground` | `--foreground` | `--color-foreground` | `text-foreground` | ✅ | 主文字 |
| `color.card` / `.card-foreground` | `--card` / `--card-foreground` | `--color-card` / `--color-card-foreground` | `bg-card` | ✅ | 卡片、面板 |
| `color.popover` / `.popover-foreground` | `--popover` / `--popover-foreground` | `--color-popover`… | `bg-popover` | ✅ | 浮层、菜单 |
| `color.primary` / `.primary-foreground` | `--primary` / `--primary-foreground` | `--color-primary`… | `bg-primary` | ✅ | 主操作（每视图最多 1 个） |
| `color.secondary` / `.secondary-foreground` | `--secondary` / `--secondary-foreground` | `--color-secondary`… | `bg-secondary` | ✅ | 次要操作 |
| `color.muted` / `.muted-foreground` | `--muted` / `--muted-foreground` | `--color-muted`… | `text-muted-foreground` | ✅ | 弱化底色、辅助文字 |
| `color.accent` / `.accent-foreground` | `--accent` / `--accent-foreground` | `--color-accent`… | `hover:bg-accent` | ✅ | **仅用于悬停或选中底色** |
| `color.destructive` | `--destructive` | `--color-destructive` | `bg-destructive` | ✅ | 危险操作 |
| `color.border` / `.input` / `.ring` | `--border` / `--input` / `--ring` | `--color-border`… | `border-border` `ring-ring` | ✅ | 描边、输入框、焦点环 |
| `color.chart-1`…`chart-5` | `--chart-1`…`--chart-5` | `--color-chart-1`… | `fill-chart-1` | ✅ | 图表分类色 |
| `color.sidebar*`（8 个） | `--sidebar`、`--sidebar-foreground`、`--sidebar-primary`、`--sidebar-primary-foreground`、`--sidebar-accent`、`--sidebar-accent-foreground`、`--sidebar-border`、`--sidebar-ring` | `--color-sidebar`… | `bg-sidebar` | ✅ | 侧栏 |
| `color.brand` / `.brand-foreground` | `--brand` / `--brand-foreground` | `--color-brand`… | `text-brand` | 扩展 | 品牌强调（朱砂、陶土等） |
| `color.success` / `-foreground` | `--success`… | `--color-success`… | `bg-success` | 扩展 | 成功状态 |
| `color.warning` / `-foreground` | `--warning`… | `--color-warning`… | `bg-warning` | 扩展 | 警告状态 |
| `color.info` / `-foreground` | `--info`… | `--color-info`… | `bg-info` | 扩展 | 提示状态 |
| `color.destructive-foreground` | `--destructive-foreground` | `--color-destructive-foreground` | `text-destructive-foreground` | 扩展（兼容） | 危险按钮上的文字 |
| `color.surface-sunken` | `--surface-sunken` | `--color-surface-sunken` | `bg-surface-sunken` | 扩展 | 内凹区域、代码块底 |
| `color.overlay` | `--overlay` | `--color-overlay` | `bg-overlay` | 扩展 | 模态遮罩 |
| `color.chart-6`…`chart-8` | `--chart-6`… | `--color-chart-6`… | `fill-chart-6` | 扩展 | 大屏多序列（仅 `ocean-data` 等色板必须提供） |

> `--surface-sunken` 虽带 `surface` 前缀，但它是颜色，归 Palette。所有权判定以 registry 中的 `owner` 字段为准，前缀只是辅助识别。

#### 表面（归 Surface）

| DTCG 路径 | 运行时 CSS 变量 | Tailwind `@theme inline` | 工具类示例 |
| :--- | :--- | :--- | :--- |
| `surface.radius` | `--radius` | `--radius-sm: calc(var(--radius) * 0.5)`、`--radius-md: calc(var(--radius) * 0.75)`、`--radius-lg: var(--radius)`、`--radius-xl: calc(var(--radius) * 1.5)` | `rounded-lg` |
| `surface.border-width` | `--surface-border-width` | — （在组件基础类中通过 `border-(length:--surface-border-width)` 使用） | 组件内部 |
| `surface.shadow.sm/md/lg` | `--surface-shadow-sm/md/lg` | `--shadow-sm: var(--surface-shadow-sm)`… | `shadow-md` |
| `surface.blur` | `--surface-blur` | `--blur-surface: var(--surface-blur)` | `backdrop-blur-surface` |
| `surface.texture` | `--surface-texture` | — | 只用在 `body` 的 `background-image` 上 |
| `surface.card-alpha` | `--surface-card-alpha` | — | 组件内部 `color-mix(in oklch, var(--card) calc(var(--surface-card-alpha) * 100%), transparent)` |

> 圆角用乘法而不是 shadcn 默认的 `calc(var(--radius) - 4px)`，原因是 `brutal` 的 `--radius: 0` 减 4px 会得到负值。

#### 密度（归 Density）

| DTCG 路径 | 运行时 CSS 变量 | Tailwind `@theme inline` | 工具类示例 |
| :--- | :--- | :--- | :--- |
| `density.unit` | `--density-unit` | `--spacing: var(--density-unit)` | `p-4`、`gap-2`（全部随密度缩放） |
| `density.control.sm/md/lg` | `--density-control-sm/md/lg` | `--spacing-control-sm: var(--density-control-sm)`… | `h-control-md` |
| `density.text-base` | `--density-text-base` | 用于计算 `--text-*`（见下） | — |
| `density.leading` | `--density-leading` | `--text-base--line-height: var(--density-leading)` | `text-base` |
| `density.row` | `--density-row` | `--spacing-row: var(--density-row)` | `h-row` |
| `density.icon` | `--density-icon` | `--spacing-icon: var(--density-icon)` | `size-icon` |

#### 字体（归 Typography）

| DTCG 路径 | 运行时 CSS 变量 | Tailwind `@theme inline` | 工具类示例 |
| :--- | :--- | :--- | :--- |
| `typo.family.body` | `--typo-body` | `--font-sans: var(--typo-body)` | `font-sans` |
| `typo.family.heading` | `--typo-heading` | `--font-heading: var(--typo-heading)` | `font-heading` |
| `typo.family.mono` | `--typo-mono` | `--font-mono: var(--typo-mono)` | `font-mono` |
| `typo.family.numeric` | `--typo-numeric` | `--font-numeric: var(--typo-numeric)` | `font-numeric tabular-nums` |
| `typo.scale-ratio` | `--typo-scale-ratio` | `--text-lg: calc(var(--density-text-base) * var(--typo-scale-ratio))`，`--text-xl` 乘 2 次，依此类推至 `--text-4xl` | `text-xl` |
| `typo.weight.heading/body/strong` | `--typo-weight-heading`… | `--font-weight-heading: var(--typo-weight-heading)`… | `font-heading` 配 `font-weight-heading` |
| `typo.tracking.heading` | `--typo-tracking-heading` | `--tracking-heading: var(--typo-tracking-heading)` | `tracking-heading` |

#### 不变量（归 Base，所有预设共享，不进选择器）

| DTCG 路径 | 运行时 CSS 变量 | 说明 |
| :--- | :--- | :--- |
| `base.breakpoint.*` | 不导出变量，直接写死在 Tailwind 默认断点 | sm 640 / md 768 / lg 1024 / xl 1280 / 2xl 1536 |
| `base.z.*` | `--base-z-dropdown/sticky/modal/toast` | 层级顺序固定 |
| `base.duration.*` / `base.ease.*` | `--base-duration-hover`(120ms)、`-press`(90ms)、`-enter`(180ms)；`--base-ease-out` | 沿用现有 `tokens.json` 的数值 |
| `base.touch-min` | `--base-touch-min`（44px） | 与现有 `component.button.minTouchTarget` 对齐 |
| `base.icon.stroke` | `--base-icon-stroke`（1.75） | 图标统一用 lucide，描边宽度固定 |

### 4.3 DTCG 源与深浅色、四维选择的建模

- 每个维度的每个取值是一个 **set**；`palette` 另外拆成 `.light` / `.dark` 两个 set。
- `resolver.json` 声明 5 个 **modifier**：`palette`、`surface`、`density`、`typography`、`mode`。下面是示意，字段名以 Resolver Module 2025.10 正式文本为准，M0 落地时逐字核对：

```json
{
  "version": "2025.10",
  "sets": {
    "base": { "sources": [{ "$ref": "base.tokens.json" }] }
  },
  "modifiers": {
    "palette": {
      "contexts": { "paper": [{ "$ref": "palette/paper.light.tokens.json" }] },
      "default": "graphite"
    },
    "mode": {
      "contexts": { "light": [], "dark": [{ "$ref": "palette/{palette}.dark.tokens.json" }] },
      "default": "light"
    },
    "surface": { "contexts": { "flat": [{ "$ref": "surface/flat.tokens.json" }] } },
    "density": { "contexts": { "compact": [{ "$ref": "density/compact.tokens.json" }] } },
    "typography": { "contexts": { "song-kai": [{ "$ref": "typography/song-kai.tokens.json" }] } }
  },
  "resolutionOrder": ["base", "palette", "mode", "surface", "density", "typography"]
}
```

- **兜底方案**：如果 Style Dictionary v5 不能直接消费 Resolver（M0 实测确认），就由 `build/compose.mjs` 按预设把 4 个 set 加 mode 合并成一个 token 树，再交给 SD。不论走哪条路，DTCG 源文件都不变。
- 与现有 `visual/templates/tokens.json` 的迁移映射（由 `hub export` 自动生成兼容字段，旧项目不受影响）：

| 现有键 | 新语义键 |
| :--- | :--- |
| `semantic.light.bg` / `semantic.dark.bg` | `color.background`（light/dark 两个 set） |
| `textPrimary` | `color.foreground` |
| `textSecondary` | `color.muted-foreground` |
| `brand` | `color.primary`（主操作）；如果实际用作点缀，则映射为 `color.brand` |
| `highlight` | `color.brand`，或登记为扩展色 `color.highlight` |
| `primitive.radius.md` | `surface.radius` |
| `primitive.duration.*` | `base.duration.*` |
| `component.button.minTouchTarget` | `base.touch-min` |

### 4.4 构建产物：“换皮肤只换 tokens.css”的保证机制

每个项目只拿到两个 CSS 文件，**职责严格分开**：

| 文件 | 内容 | 是否随皮肤变化 |
| :--- | :--- | :--- |
| `theme.css` | `@import "tailwindcss"`、`@custom-variant dark`、`@theme inline { … }` 映射（即 §4.2 的 Tailwind 列） | **永不变化**。全 Hub 只有一份，版本号跟随 registry |
| `tokens.css` | `:root { … }` 与 `.dark { … }` 中的全部运行时变量取值 | **唯一可替换的文件** |

`theme.css` 片段：

```css
@import "tailwindcss";
@import "./tokens.css";
@custom-variant dark (&:where(.dark, .dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-brand: var(--brand);
  /* …… 其余 §4.2 颜色映射 …… */
  --radius-sm: calc(var(--radius) * 0.5);
  --radius-lg: var(--radius);
  --shadow-sm: var(--surface-shadow-sm);
  --spacing: var(--density-unit);
  --spacing-control-md: var(--density-control-md);
  --text-base: var(--density-text-base);
  --text-lg: calc(var(--density-text-base) * var(--typo-scale-ratio));
  --font-sans: var(--typo-body);
  --font-heading: var(--typo-heading);
}
```

`tokens.css` 片段（`READ-04` 导出）：

```css
/* generated by ui-design-hub · preset READ-04@1.0.0 · do not edit by hand */
:root {
  --background: oklch(0.972 0.012 85);
  --foreground: oklch(0.26 0.015 60);
  --primary: oklch(0.26 0.015 60);
  --brand: oklch(0.55 0.15 32);
  /* …… */
  --radius: 2px;
  --surface-shadow-sm: none;
  --density-unit: 0.3rem;
  --density-text-base: 16px;
  --typo-body: "LXGW WenKai", "Songti SC", serif;
  --typo-scale-ratio: 1.25;
}
.dark { /* 与 :root 语义键完全对称 */ }
```

> `--spacing: var(--density-unit)` 能否在 `@theme inline` 中正确参与 Tailwind 的 `calc(var(--spacing) * n)`，列为 **M0 首个实测项**。如果不行，退回方案是在 `tokens.css` 中直接覆盖 `--spacing`，并由构建脚本保证它在 `@theme` 之后加载。

**保证机制（三道闸）**：
1. **组件层禁用原始值**：组件只能用语义工具类（`bg-primary`）或 `var(--primary)`。任何十六进制、`oklch()` 字面量、Tailwind 原生调色板类（`bg-slate-100`）、任意值（`bg-[#fff]`、`text-[13px]`）都由 verify 脚本拦截。
2. **禁用 `dark:` 配颜色**：深浅色完全由 `.dark` 下的变量切换完成，组件中不允许出现 `dark:bg-*`、`dark:text-*`（布局类的 `dark:` 也尽量不用）。
3. **两个文件分管**：`theme.css` 由 Hub 版本锁定，`tokens.css` 由 `hub-lock.json` 记录 sha256。换皮肤 = 替换 `tokens.css` + 更新 lock；组件代码的 diff 应为 0 行。

---

## 5. Style Showroom（风格选品画廊）产品与交互规格

### 5.1 定位与技术形态
- **定位**：项目开工前的选型工具，回答“这个项目长什么样”；项目级 `review.html` 回答的是“这个项目的具体页面怎么样”。
- **技术栈**：Vite + React + Tailwind v4 + shadcn/ui（copy-in）+ lucide-react + shadcn charts（Recharts）。用真实组件预览，避免“预览好看、落地走样”。
- **运行方式**：
  - 桌面：`pnpm dev` 打开 `http://localhost:5173`。
  - 手机：`pnpm dev --host` 后在同一局域网用手机访问；或 `pnpm build` 后静态托管（部署需授权）。
- **切换原理**：四维和深浅色都写在 `<html>` 的属性上，例如 `<html data-palette="paper" data-surface="paper" data-density="spacious" data-typo="song-kai" class="dark">`。每个维度的 CSS 用属性选择器作用域，例如 `[data-palette="paper"] { … }`、`[data-palette="paper"].dark { … }`。切换只改属性，不重新构建，目标延迟 <50ms。
- **URL 即状态**：`/?page=dashboard&palette=paper&surface=paper&density=spacious&typo=song-kai&mode=dark&vp=390`，也可以用 `/?preset=READ-04&mode=dark`。链接可以分享，Agent 也能用 Playwright 按 URL 复现截图。

### 5.2 固定全要素业务样板页

所有样板页使用**固定种子数据和中文业务文案**（`fixtures/`），禁止用 Lorem ipsum，也禁止随机数据。这样不同皮肤之间唯一的变量就是风格，盲选才公平。

| 页面 ID | 名称 | 必含元素 | 主要检验什么 |
| :--- | :--- | :--- | :--- |
| `dashboard` | 后台工作台 | 侧栏导航（含分组和选中态）、顶栏搜索、面包屑、4 个 KPI 卡、折线+柱状图（chart-1…5）、数据表（排序、筛选、分页、状态徽标、行操作菜单） | 信息层级、密度、图表色 |
| `form` | 表单详情 | 文本框、下拉、日期、开关、单选、复选、多行文本、上传、步骤条、校验错误、禁用态、提交区（主/次/危险按钮） | 控件一致性、按钮权重 |
| `reading` | 阅读文档 | h1–h4、正文长段、引用、行内代码与代码块、表格、脚注、目录、图片说明 | 字体性格、行高、阅读舒适度 |
| `states` | 状态墙 | 全部按钮变体 × 默认/悬停/按下/焦点/禁用/加载；Toast、Alert、Dialog、Tooltip、Dropdown、Tabs、Badge、Avatar、Progress、Skeleton、空态、错误态 | 组件状态完整性；对接 §5.6 门禁要求 |
| `mobile` | 移动办事 | 列表单元、详情页、底部标签栏、底部抽屉、悬浮主按钮、下拉刷新占位 | 触控尺寸、移动端层级 |
| `datawall` | 数据大屏 | 超大数字、8 序列图表、地图占位、滚动告警列表、时间轴 | 深色和大屏语境 |

### 5.3 布局与交互

#### 桌面端（≥1024px）

```
┌───────────────────────────────────────────────────────────────────────────┐
│ ◀ 预设：READ-04 宣纸书房 ▶ │ 页面[工作台▾] │ 视口[1440│768│390] │ ☀/☾ │ 盲选 │ 对比 │ 导出 │
├───────────────────────────────────────────────────────────────────────────┤
│ 预设胶囊条（可横向滚动）：GOV-01 PRO-02 PRO-03 READ-04● READ-05 …  [🎲随机]          │
├──────────────┬────────────────────────────────────────────────────────────┤
│ 四维旋钮      │                                                            │
│ Palette  ○○●○ │                 样板页 iframe（真实断点）                     │
│ Surface  ○●○○ │                                                            │
│ Density  ○○●  │                                                            │
│ Typo     ○○○● │                                                            │
│──────────────│                                                            │
│ 对比度报告 ✓  │                                                            │
│ 组合合法 ✓    │                                                            │
│ 区分度提示    │                                                            │
└──────────────┴────────────────────────────────────────────────────────────┘
```

- **顶部切换条**：左右箭头切换基准预设；页面下拉；视口分段控件；深浅色开关；盲选、对比、导出三个模式入口。
- **四维旋钮**（左侧面板，可折叠）：
  - 每个维度显示为一排色块或缩略样张，悬停时出现名称和一句性格描述。
  - 调整任一维度后，当前状态变为“自定义组合”，标题显示 `READ-04 + Surface: soft`（基于哪个预设、改了什么）。
  - 违反 §3.3 剪枝规则的选项置灰，悬停时说明原因。
  - 自定义组合可以“收藏为预设草稿”（存 localStorage，可导出 `preset.json` 后提 PR 入库）；入库前自动检查区分度门槛。
- **自检面板**：实时显示当前组合的对比度检查（正文、次要文字、按钮文字、焦点环）、组合是否合法、与最相近预设的维度差。
- **视口切换**：样板页始终放在 `iframe` 中，宽度真实设置为 1440 / 768 / 390（高度 900 / 1024 / 844），超出容器时整体等比缩放。**不能用 CSS 缩放模拟断点**，否则媒体查询不会生效。
- **深浅色**：除了单独切换，还有“分屏”模式，同一页左浅右深并排显示。
- **对比模式**：2 宫格或 4 宫格，每格独立选预设，页面与视口同步，滚动联动。
- **快捷键**：`←/→` 切换预设，`1–4` 聚焦对应旋钮，`D` 深浅色，`V` 循环视口，`B` 盲选，`C` 对比，`E` 导出，`R` 随机合法组合。

#### 手机端（<768px，Showroom 本身也要好用）

- 视口切换隐藏，当前就是真机视口。
- 顶部只保留：预设名 + 深浅色 + 菜单；**左右滑动**切换预设。
- 四维旋钮收进底部抽屉（Bottom Sheet），每个维度一行横滑色块。
- 盲选模式改为卡片堆叠：左滑淘汰，右滑保留，上滑打高分。
- 导出在手机上只提供“复制 `?preset=…` 链接”和“复制 `DESIGN.md`”，文件下载交给桌面端完成。

### 5.4 盲选模式（核心流程）

1. **建候选池**：可以按场景标签筛选基准预设，也可以“全部 15 套”，或“从有效组合中随机抽 N 套（N=8–16，自动满足区分度门槛）”。
2. **匿名化**：隐藏预设名和维度信息，打乱顺序，标为“方案 A、B、C…”。页面、视口、深浅色由用户固定。
3. **评分**：每个方案打 1–5 分，可附快捷标签（`太冷`、`太挤`、`有质感`、`像政府网站`、`AI 味重`…）。
4. **淘汰轮**：每轮淘汰后半部分，直到剩 3 套，再进入 3 宫格对比终选。
5. **揭晓**：显示真实预设或组合、得分曲线和标签统计。
6. **留痕**：结果存 localStorage，可导出 `shortlist.json`（包含候选组合、每轮得分、最终选择和时间戳），作为项目 `DESIGN_BIBLE.md` §5 审批记录的附件。

### 5.5 导出流程

点击“导出”打开右侧抽屉，包含 4 个标签页，每页都有“复制”和“下载”：

| 标签 | 文件 | 说明 |
| :--- | :--- | :--- |
| ① DESIGN.md | `design/DESIGN.md` | 用 §6 模板填入当前预设的关键词、实际 Token 值、Anti-Patterns 和不变量清单 |
| ② tokens.css | `design/tokens.css` | 当前组合 + 深浅色的扁平化 `:root` / `.dark` |
| ③ tokens.json | `design/tokens.json` | 解析后的 DTCG 2025.10 token 树（附兼容旧模板的字段） |
| ④ 全部 | 以上三项 + `design/theme.css` + `design/hub-lock.json` + `design/DESIGN_BIBLE.md`（预填版）+ `shortlist.json` | 打包为 zip |

**浏览器不能直接写入项目目录**，所以“④ 全部”旁边同时给出一条可复制的 CLI 命令：

```bash
node scripts/hub.mjs export --preset READ-04 --mode light --to ~/Projects/<project>/design/
```

`hub-lock.json` 结构：

```json
{
  "hub": "ui-design-hub",
  "hubVersion": "<git short sha 或 tag>",
  "registryVersion": "1.0.0",
  "preset": "READ-04",
  "dims": { "palette": "paper", "surface": "paper", "density": "spacious", "typography": "song-kai" },
  "defaultMode": "light",
  "sha256": {
    "tokens.css": "<hash>",
    "theme.css": "<hash>",
    "tokens.json": "<hash>"
  },
  "lockedAt": "2026-12-15T00:00:00Z",
  "approvedBy": "<human>"
}
```

### 5.6 与 Preview-First `review.html` 门禁的衔接

```
[Showroom 盲选] → [锁定预设] → [hub export 到项目 design/]
                                   │
                                   ▼
        pm-dispatch §5.6 预览卡：读取 design/DESIGN.md + tokens.json + tokens.css
        生成项目 review.html（项目真实页面结构 × 已锁定皮肤）
                                   │  人类审美确认
                                   ▼
                          正式实现卡（IMPL/STD）
```

| 环节 | Showroom | 项目 `review.html` |
| :--- | :--- | :--- |
| 回答的问题 | 这个项目用哪套风格 | 这个项目的具体页面用这套风格好不好看、对不对 |
| 内容 | 通用样板页 | 项目自己的信息架构和真实文案 |
| 形态 | 本地 Vite 应用 | 单文件、零依赖 HTML |
| 产出 | `design/` 锁定文件 | 人类确认记录 |

衔接约定：
1. **Showroom 导出可附带 `review-seed.html`**：把当前组合下的 `states` 和 `dashboard` 样板页用 `renderToStaticMarkup` 渲染为静态 HTML，内联 CSS，再用 `iframe srcdoc` 同时呈现 1440×900、390×844 和深浅色四格。它是零依赖单文件，可以直接作为预览卡的起点骨架，预览卡只需把内容换成项目自己的页面。
2. **§5.6 预览卡第 1 步的建议改法**（需改 `skills/pm-dispatch/SKILL.md`，不在本轮白名单内，见 §10）：项目 `design/` 中存在 `hub-lock.json` 时，**禁止重新起草 Token**，只能使用已锁定的 `tokens.css`；`review.html` 必须内联同一份 `tokens.css`，并在页脚打印 `preset@hubVersion` 和 sha256 前 8 位。
3. **`DESIGN_BIBLE.md` 不废弃**：导出时预填 §1 关键词与记忆点、§2 对比度和层级原则、§3 Anti-slop（与本 RFC §7 合并）、§5 审批记录（附 `shortlist.json`）。两者分工是：`DESIGN_BIBLE.md` 写给人看，记录审美决策；`DESIGN.md` 写给 Agent 看，是执行约束。

---

## 6. 多模型防漂移 `DESIGN.md` 标准骨架

> 用法：`hub export` 会自动填好 `<…>` 占位。项目侧放在 `design/DESIGN.md`，并在各客户端入口文件中引用（见 §6.1）。正文控制在 250 行以内，Agent 每次做 UI 任务前全文读取。

````markdown
---
designmd: 1
project: <project-name>
preset: <READ-04>
hub_version: <sha/tag>
tokens_css_sha256: <hash>
default_mode: <light|dark>
locked_at: <YYYY-MM-DD>
change_policy: "改动本文件或 tokens.css 必须由人类批准；Agent 只能提议"
---

# DESIGN.md — <项目名> 视觉执行契约

## 0. 必读硬约束（TL;DR，违反任一条即视为不合格）
1. 颜色、圆角、阴影、间距、字号只能用语义工具类或 `var(--语义变量)`；禁止十六进制、`oklch()` 字面量、`bg-slate-*` 等原生调色板类、`[...]` 任意值。
2. 禁止在组件中写 `dark:` 配颜色；深浅色只由 `design/tokens.css` 的 `.dark` 切换。
3. `design/tokens.css` 与 `design/theme.css` 只读；需要新颜色或变量时，停下来提议，不要自己加。
4. 每个视图最多 1 个 `primary` 按钮；危险操作用 `destructive`，并且必须二次确认。
5. `accent` 只用于悬停和选中底色；品牌强调用 `brand`。
6. 图标只用 `lucide-react`，描边 `--base-icon-stroke`，尺寸 `size-icon`；禁止 Emoji 充当图标。
7. 只用 `components/ui/` 中的 shadcn 组件；不得复制出变体分叉，也不得引入第二个组件库。
8. 新页面先对照 §3 视觉层级；提交前跑 `node design/verify-invariants.mjs`，退出码必须为 0。

## 1. 风格定位
- 一句话：<例：米白纸面上的宋楷书房，安静、温润、可久读>
- 正向关键词：<温润> / <书卷> / <安静>
- 反向关键词：<冰冷后台> / <荧光赛博> / <塑料感>
- 记忆点：<米白纸纹 + 宋楷组合 + 朱砂小面积点缀>
- 四维：Palette=<paper> · Surface=<paper> · Density=<spacious> · Typography=<song-kai>

## 2. Token 用法速查
| 意图 | 用这个 | 不要用 |
| --- | --- | --- |
| 页面底 / 主文字 | `bg-background` / `text-foreground` | `bg-white` / `text-black` |
| 次要文字 | `text-muted-foreground` | `text-gray-500`、`opacity-60` |
| 卡片 / 面板 | `bg-card` + `border-border` + `rounded-lg` + `shadow-sm` | `rounded-2xl shadow-xl` |
| 主操作 | `<Button>`（default variant） | 自定义渐变按钮 |
| 品牌点缀 | `text-brand`、`bg-brand` | `text-accent` |
| 状态色 | `success` / `warning` / `info` / `destructive` | `text-green-600` |
| 间距 | Tailwind 间距刻度（随密度自动缩放） | `p-[13px]` |
| 控件高度 | `h-control-sm/md/lg` | `h-[38px]` |
| 标题字体 | `font-heading` | `font-['XXX']` |
| 数字 | `font-numeric tabular-nums` | 正文字体直接排数字 |

## 3. 视觉层级（从强到弱，每屏只允许 1 个 L1）
| 层级 | 用途 | 规格 |
| --- | --- | --- |
| L1 | 页面主标题 / 核心 KPI 数字 | `text-3xl`/`text-4xl` · `font-heading` · `font-weight-heading` |
| L2 | 区块标题 | `text-xl` · `font-heading` |
| L3 | 卡片标题 / 表头 / 表单标签 | `text-base` · `font-medium` |
| L4 | 正文 / 表格内容 | `text-base` · `text-foreground` |
| L5 | 辅助说明 / 时间戳 / 占位 | `text-sm` · `text-muted-foreground` |
- 层级靠字号、字重和留白建立，不靠颜色堆叠；相邻层级之间至少有两项差异（字号、字重、颜色中任选两项）。

## 4. 组件权重约束
- 按钮：`default`（主，每视图 ≤1）> `secondary` > `outline` > `ghost` > `link`；工具栏只用 `ghost`/`outline`。
- 统计数字的视觉权重必须高于旁边的说明文字和按钮。
- 卡片：只在“可独立操作的实体”上用卡片；普通分组用标题 + 分隔线或留白。禁止卡片嵌卡片。
- 表格优先于卡片网格（同类数据超过 6 条时）；卡片网格只用于有图的实体。
- 徽标（Badge）每行最多 2 个；状态徽标只用状态色。
- 模态框只用于阻断性确认和短表单；长表单用独立页面或抽屉。
- 空态需要“说明 + 一个主操作”；错误态需要“原因 + 重试”；加载态用 Skeleton，不用整页转圈。

## 5. 布局与密度
- 断点：sm 640 / md 768 / lg 1024 / xl 1280 / 2xl 1536（不得自定义）。
- 内容最大宽度：阅读页 `max-w-prose`；后台 `max-w-screen-2xl`；表单 `max-w-2xl`。
- 栅格间距统一用 `gap-4`/`gap-6`（会随密度缩放），同一页面不得混用 3 种以上。
- 移动端可点击区域 ≥44×44px；底部操作区需要考虑安全区（`env(safe-area-inset-bottom)`）。

## 6. 动效
- 只用 `--base-duration-*` 与 `--base-ease-out`；悬停 120ms、按下 90ms、进入 180ms。
- 禁止无用途的循环动画；必须响应 `prefers-reduced-motion`。

## 7. 深浅色
- 默认 <light>；两套语义键完全对称。组件里不写 `dark:`。
- 新增的任何视觉元素都必须在两种模式下截图核对。

## 8. 禁止项（Anti-Patterns）
<!-- hub export 时由 §7 清单原样填入 -->

## 9. 视觉不变量校验清单（接手或提交前必须执行）
<!-- hub export 时由 §8 清单原样填入 -->

## 10. 变更流程
- 风格变更（换预设、加颜色、改层级）：Agent 提议 → 人类在 Showroom 中确认 → `hub export` 重新导出 → 更新 `hub-lock.json` → 在 `HANDOFF.md` 记录。
- Agent 不能自行批准视觉变更（见 `visual/README.md` 核心铁律 1）。
````

### 6.1 各客户端的投喂方式

| 客户端 | 入口文件 | 引用方式 |
| :--- | :--- | :--- |
| Claude Code | 项目 `CLAUDE.md` | 加一行 `@design/DESIGN.md`（自动导入） |
| Codex | 项目 `AGENTS.md` | 在“项目补充”中写：“任何涉及 UI 的任务，开工前完整阅读 `design/DESIGN.md`，提交前运行 `node design/verify-invariants.mjs`” |
| Antigravity / Gemini | `GEMINI.md` 或工作区 Rules | 与 Codex 相同；Orchestrator 模式下派给子 Agent 的提示词里要原样携带 §0 TL;DR |
| 派单卡 | `TASKS.md` 卡片 | 凡涉及 UI，Acceptance Criteria 中固定写入 `verify-invariants 退出码 0` |

`templates/agent-snippets/` 中提供上述片段，`hub export` 时一起输出，供人工粘贴（不自动改写项目入口文件）。

---

## 7. Anti-Patterns 禁止清单

在 `DESIGN_BIBLE.md` §3 Anti-slop 的基础上补充，按**能否脚本检测**分类。🤖 表示 verify 脚本可以自动拦截，👁 表示需要人工或截图审阅。

### 7.1 代码层（最容易漂移，必须自动化）
| # | 禁止项 | 检测 |
| --- | --- | --- |
| C1 | 组件或页面中出现十六进制、`rgb()`、`hsl()`、`oklch()` 色值字面量 | 🤖 |
| C2 | Tailwind 原生调色板类：`(bg|text|border|ring|fill|stroke|from|to|via)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+` | 🤖 |
| C3 | 任意值：`-[#…]`、`-[rgb…]`、`text-[13px]`、`p-[7px]`、`rounded-[…]`、`shadow-[…]`、`font-['…']` | 🤖 |
| C4 | 在组件中用 `dark:` 改颜色 | 🤖 |
| C5 | 内联 `style` 设置颜色、阴影、圆角、字体 | 🤖 |
| C6 | 定义未登记的 CSS 自定义属性，或在项目代码中重新定义已登记的变量 | 🤖 |
| C7 | 修改 `design/tokens.css` 或 `design/theme.css`（sha256 与 lock 不符） | 🤖 |
| C8 | 引入第二套图标库或组件库（`react-icons`、`@heroicons/*`、`antd`、`@mui/*`…） | 🤖 |
| C9 | 在 `components/ui/` 外复制 shadcn 组件做“换皮版本”（例如 `FancyButton`） | 🤖（检查组件名与文件路径）+ 👁 |
| C10 | 把 `accent` 当品牌色（`bg-accent` 用在非悬停、非选中场景） | 🤖 启发式（`bg-accent` 不带 `hover:`/`data-[state` 前缀时报警告）+ 👁 |

### 7.2 视觉层（AI 味高发区）
| # | 禁止项 | 检测 |
| --- | --- | --- |
| V1 | 无业务理由的紫蓝渐变、渐变文字、彩色霓虹发光边框 | 🤖（`bg-gradient`、`bg-clip-text` 出现即报）+ 👁 |
| V2 | 任何内容都套白色圆角卡片；卡片嵌卡片 | 👁 |
| V3 | 全页等权重：统计数字、按钮与正文同字号同字重 | 👁（截图审阅） |
| V4 | 一屏多个 `primary` 按钮 | 🤖 启发式（单文件中出现 >1 个 default variant 时报警告）+ 👁 |
| V5 | Emoji 当图标；混用不同线宽的图标；风格割裂的插画 | 🤖（JSX 文本中出现 Emoji 码点时报警告）+ 👁 |
| V6 | 大面积低对比灰字（对比度 <4.5:1） | 🤖（对 token 组合计算对比度）+ 👁 |
| V7 | 营销腔标题和副标题（“🚀 赋能你的工作流”“Supercharge…”）及无意义英文 | 👁 |
| V8 | 默认三列“特性卡片”+ 居中大标题的着陆页套路（只要不是营销页就禁止） | 👁 |
| V9 | `glass` 以外的皮肤出现 `backdrop-blur`；`flat` 皮肤出现阴影类 | 🤖（读 lock 中的 surface 维度做条件检查） |
| V10 | 无用途的循环动画、视差滚动；不响应 `prefers-reduced-motion` | 🤖（`animate-` 循环类出现即报）+ 👁 |
| V11 | 使用 Lorem ipsum 或“示例文本”占位上线 | 🤖 |
| V12 | `rounded-full` 用在非头像、非药丸徽标、非图标按钮的元素上 | 👁 |

### 7.3 流程层
| # | 禁止项 |
| --- | --- |
| P1 | 未经 `review.html` 人类确认就大规模改版业务界面 |
| P2 | Agent 自行修改 `DESIGN.md` 的约束条款或自行“优化配色” |
| P3 | 接手时不读 `DESIGN.md`、不跑 verify 就开始写 UI |
| P4 | 为让 verify 通过而加白名单注释，又不在报告中说明 |

---

## 8. 视觉不变量校验清单（跨模型接手）

### 8.1 自动化部分：`design/verify-invariants.mjs`

- 零依赖 Node 脚本，只用 `fs`、`crypto` 和正则。随 `hub export` 拷入项目，也可以从 Hub 仓库直接调用。
- 退出码 `0` 表示通过，`1` 表示失败。输出截断为前 50 条违规（遵守 AGENTS.md 防爆窗纪律）。
- 检查范围默认为 `src/**/*.{ts,tsx,js,jsx,vue,svelte,css}`，排除 `design/`、`components/ui/`（shadcn 源码另做 C9 检查）和测试快照。

| 编号 | 不变量 | 判定方式 |
| :--- | :--- | :--- |
| I1 | `tokens.css`、`theme.css` 未被改动 | sha256 与 `hub-lock.json` 一致 |
| I2 | 无原始色值 / 原生调色板类 / 任意值 | §7.1 C1–C3 正则零命中 |
| I3 | 无 `dark:` 配颜色、无内联视觉样式 | C4、C5 零命中 |
| I4 | 无未登记的 CSS 变量 | 所有 `--*` 定义都在 registry 中（随导出附带 `registry.snapshot.json`） |
| I5 | 依赖白名单 | `package.json` 中不存在 C8 黑名单里的包 |
| I6 | 对比度 | 用 `tokens.css` 计算 §4.2 中规定的前景/背景对，正文 ≥4.5，大字 ≥3（`signal` 为 ≥7） |
| I7 | 表面一致性 | 根据 lock 中的 surface 执行 V9 条件检查 |
| I8 | 字体一致性 | 无 `font-['…']`；`@font-face` 只出现在 `design/` 下 |

警告级（不影响退出码，但要写进报告）：C10、V1、V4、V5、V10 等启发式规则。

### 8.2 截图基线（M3，引入 Playwright 需授权）
- `hub export` 同时输出 `design/baseline/` 截图：`states` 页面 × 1440/390 × light/dark，共 4 张。
- 项目在 `review.html` 被确认后，用同一组 URL 生成项目自己的基线。之后接手的 Agent 在改 UI 前后各截一次，像素差超过阈值（初定 0.5%）时，需要在报告中逐项说明理由。

### 8.3 人工 60 秒检查（接手第一件事，也是提交前最后一件事）

```
[ ] 我已完整阅读 design/DESIGN.md，能复述四维和 3 个反向关键词
[ ] verify-invariants 退出码 0（附输出最后 5 行）
[ ] 每个改动视图只有 1 个 primary 按钮，L1 层级只有 1 处
[ ] 改动区域在浅色和深色下都截图核对过
[ ] 手机 390 宽度下没有横向滚动条，可点击区域 ≥44px
[ ] 没有新增 Emoji 图标、渐变、霓虹描边、卡片嵌卡片
[ ] 空态 / 加载 / 错误三种状态都有实现
[ ] 新增的文案是真实业务语言，不是营销腔或占位
```

### 8.4 交接留痕
- 在 `HANDOFF.md` 中写一行：`视觉不变量：PASS @ <preset>@<hubVersion> · tokens <sha8> · verify exit 0`。
- `TASKS.md` 回执的 `Smoke Test Result` 写入 verify 的结果；UI 卡的 `review-gate` 终审把 I1–I8 全绿作为快速通道的前置条件。

---

## 9. 落地里程碑（供后续派单参考，本轮不执行）

| 里程碑 | 范围 | 验收标准（由 Agent 拟定） | 建议分层 |
| :--- | :--- | :--- | :--- |
| **M0 Token 管线** | 仓库骨架、registry、`base` + 1 个完整预设（`GOV-01`）的 DTCG 源、SD v5 构建、`theme.css`、`verify-invariants.mjs` | `hub build` 产出 `tokens.css`；Tailwind `--spacing` 等实测项有结论；verify 对正反样例各 10 条判定正确；退出码 0/1 符合预期 | `[ARCH/HARD]` |
| **M1 Showroom MVP** | `dashboard` + `states` 两个样板页、顶部切换条、15 套预设、深浅色、复制 `tokens.css` / `DESIGN.md` | 15 套预设可切换，切换 <50ms，控制台 0 报错；手机 390 宽度可用 | `[IMPL/STD]` |
| **M2 四维与盲选** | 四维旋钮、剪枝规则、对比度面板、iframe 多视口、对比模式、盲选完整流程、其余 4 个样板页 | `hub combos --valid` ≥100；盲选可以从 12 套选到 3 套并导出 `shortlist.json` | `[IMPL/STD]` |
| **M3 导出与门禁衔接** | `hub export` CLI、`hub-lock.json`、`review-seed.html`、截图基线、Agent 入口片段 | 在一个试点项目跑通 导出 → §5.6 预览卡 → verify 全绿 | `[ARCH/HARD]` |

M1 与 M0 的 verify 脚本没有文件交集，可以分 worktree 并行；M2 依赖 M1 的 Showroom 骨架，必须串行。

---

## 10. 需要用户决定的事项

| # | 事项 | 原因（对应 AGENTS.md §3） | 建议 |
| :--- | :--- | :--- | :--- |
| D1 | 是否批准创建 `~/Projects/ui-design-hub` 仓库 | 访问或修改任务范围以外的目录 | 批准后由 M0 卡执行 |
| D2 | 依赖清单：`tailwindcss@4`、`style-dictionary@5`、`vite`、`react`、`lucide-react`、`recharts`、`@fontsource/*` 与 `lxgw-wenkai-webfont`；M3 另加 `playwright`、`vite-plugin-singlefile`（可选） | 新增第三方依赖 | 分里程碑逐批授权 |
| D3 | 首批 15 套预设是否增删、是否调整命名 | 影响验收范围 | 建议先用 M1 盲选跑一轮，再定稿 |
| D4 | 是否修改 `skills/pm-dispatch/SKILL.md` §5.6 和 `visual/templates/`，以接入 hub 导出物（§5.6 第 2 条、§4.3 迁移表） | 超出本轮白名单 | 作为独立小卡，在 M3 之后执行 |
| D5 | Showroom 是否需要部署到公网或内网供手机外网访问 | 部署需授权 | 先用局域网 `--host` 方式 |

---

## 11. 后续事项（按 AGENTS.md §2 应写入 `BACKLOG.md`；本轮白名单不含该文件，暂列于此，待授权后转录）

- [ ] [M0] 实测 `@theme inline` 中 `--spacing: var(--density-unit)` 的行为，并确定退回方案
- [ ] [M0] 核对 DTCG Resolver 2025.10 正式字段名，并确认 Style Dictionary v5 是否原生支持 Resolver
- [ ] [M3] 评估 Google `@google/design.md` lint 能否校验本骨架，或调整骨架以兼容
- [ ] [M3] 调研 tweakcn 主题 CSS 到 DTCG 的单向导入脚本，用于扩充色板灵感（只作参考，不作真源）
- [ ] [后续] 色板自动生成器：输入品牌主色，按 OKLCH 推导满足 AA 的完整 light/dark 语义色
- [ ] [后续] Windows 高对比模式（`forced-colors`）适配规则

---

## 12. 参考来源

- [Design Tokens specification reaches first stable version（W3C DTCG 公告，2025-10-28）](https://www.w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/)
- [Design Tokens Format Module 2025.10](https://www.w3.org/community/reports/design-tokens/CG-FINAL-format-20251028/)
- [Design Tokens Resolver Module 2025.10](https://www.w3.org/community/reports/design-tokens/CG-FINAL-resolver-20251028/)
- [Design Tokens Technical Reports 2025.10](https://www.designtokens.org/tr/2025.10/)
- [shadcn/ui Theming 文档](https://ui.shadcn.com/docs/theming)
- [shadcn/ui Tailwind v4 文档](https://ui.shadcn.com/docs/tailwind-v4)
- [Style Dictionary README（v5）](https://unpkg.com/style-dictionary@5.5.0/README.md)
- [tweakcn（shadcn 主题编辑器）](https://github.com/jnsahaj/tweakcn)
- [Google Labs：Stitch DESIGN.md](https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-design-md/)
- [DESIGN.md 开源报道（The Decoder）](https://the-decoder.com/googles-open-source-design-md-gives-ai-agents-a-prompt-ready-blueprint-for-brand-consistent-design/)
- 本仓库：`AGENTS.md`、`visual/README.md`、`visual/templates/DESIGN_BIBLE.md`、`visual/templates/tokens.json`、`skills/pm-dispatch/SKILL.md` §5.6
