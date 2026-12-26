# M3+ 外部预设池扩编：准入规范与流水线

> 适用任务：BACKLOG「按合规边界批量收编 `awesome-design-md` / `ui-ux-pro-max-skill` / `tweakcn` 扩充预设池」。
> 校验器：`scripts/validate-preset-candidate.mjs`。上游许可核实日期：2026-12-26。

## 1. 原则

- 既有 15 套预设（`GOV-01`～`PRO-15`）冻结，扩编只新增，不改动。
- 预设只是**四维选择加描述**，不携带色值。色值的唯一真源是 `tokens/palette/*`，所以候选文件里出现 `tokens`、`colors` 等字段会被直接拒绝。
- 收编的是风格方向，不是上游文件。描述、场景、记忆点一律重写为原创中文。
- 机器能判定的交给 CLI，商标、相似度观感、许可证据由人判定。两者都通过才能入库。

## 2. 开源合规边界

### 2.1 许可允许列表

| `license` 值（区分大小写） | 附加义务 |
|---|---|
| `MIT`、`BSD-2-Clause`、`BSD-3-Clause`、`ISC` | 复制了实质内容时保留版权与许可声明 |
| `Apache-2.0` | 同上，并注明修改；上游有 `NOTICE` 时一并保留 |
| `CC0-1.0` | 无署名义务，但不授予商标权与专利权 |
| `original` | 仅限本仓原创；`source` 只写作者或团队名，不得含 URL、`owner/repo`、域名，也不得填 `adaptedFrom` |

列表外的值一律拒绝，包括 GPL 系列、CC-BY-NC、`Proprietary`、未标协议，以及 `MIT OR GPL-3.0` 这类组合表达式。

### 2.2 溯源字段

```json
"provenance": {
  "source": "https://github.com/jnsahaj/tweakcn",
  "license": "Apache-2.0",
  "adaptedFrom": "a3b47b3:utils/theme-presets.ts#Sage Garden"
}
```

- `source`：上游仓库，写 `https://` URL 或 `owner/repo`；`original` 时写作者或团队名。
- `license`：该**具体条目**适用的许可，不是仓库首页徽章。
- `adaptedFrom`：非 `original` 时必填，建议写成 `<提交号>:<文件路径>#<条目>`，便于复查。

### 2.3 禁止搬运

- 商标、品牌名、Logo，以及以品牌命名的主题。品牌名只能出现在 `provenance` 中。
- 受版权保护的插画、照片、截图、图标和字库文件。
- 未标协议或闭源产品的配色表，包括从线上站点抓取的 CSS 值。

### 2.4 三个上游的实际边界

| 上游 | 仓库许可（核实提交） | 可用 | 不可用 |
|---|---|---|---|
| [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) | MIT（`990a5dc`） | 章节结构、排版与留白的归纳思路 | 各品牌的色值组合、字体与视觉识别。README 说明内容提取自公开网站，且不主张拥有这些站点的视觉识别，因此仓库的 MIT 不能视为品牌方授权 |
| [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | MIT（`05005b8`） | 风格、场景、反例的分类标签 | 技能脚本与指令正文；所推荐字体须单独查许可 |
| [jnsahaj/tweakcn](https://github.com/jnsahaj/tweakcn) | Apache-2.0（`a3b47b3`） | 仓库内置的非品牌主题 | 品牌同名主题（如 Twitter、Supabase、Claude、Vercel）；站内用户投稿的社区主题，除非逐项拿到许可证据 |

逐源字段映射与隔离要求沿用 `docs/rfc/RFC-CODEX-ENGINEERING.md` 第 3 节。

## 3. 区分度门槛

**默认通道**：候选与库内每一套预设相比，`palette / surface / density / typography` 至少 2 维不同。这与 `hub.mjs` 加载预设时的断言一致。

按现有 10×6×3×6 = 1080 组四维计算，两种模式都满足 R1–R4 的有 794 组，再扣除与 15 套距离不足的，剩余 528 组可直接作为候选。无需新增色板也有充足空间。

**新增色板通道**：四维中只有 `palette` 不同、且该 `palette` 是新增独立键时，可以申请例外，但**当前不能自动放行**：

1. 新色板须先单独立项，写入 `tokens/palette/`、`tokens/resolver.json` 与 `registry/token-registry.json`，并通过 42 对 × 浅/深两种模式的对比度审计。
2. `hub.mjs` 的 `loadHub()` 对距离小于 2 的预设会直接抛错，因此还需用户批准后修改该断言。
3. 两步完成之前，CLI 对这类候选返回 `TOO_SIMILAR`（exit 1）。若新色板预设本身已有 2 维以上不同，完成第 1 步即可走默认通道。

## 4. 编码命名

格式为 `<大写前缀>-<两位序号>`，例如 `EDIT-16`、`FIN-17`。

- 序号全库唯一并递增，从 `16` 开始，不随前缀重新计数；撤回的序号不复用。
- 前缀表示业务场景而非来源或品牌，2～8 位大写字母或数字，建议 3～4 位。
- 优先沿用已有前缀 `GOV PRO READ DESK CRE DATA A11Y MOB`；新增前缀建议：

| 前缀 | 场景 |
|---|---|
| `EDIT` | 编辑出版、专栏 |
| `FIN` | 金融、账务 |
| `EDU` | 教育、课程 |
| `MED` | 医疗、健康 |
| `SHOP` | 电商、零售 |

- 文件名为 `<id>.preset.json`；`name` 用原创中文名，不含品牌。

## 5. 四步准入流水线

### 第 1 步：来源审计（人工）

固定上游提交号，核对具体条目的许可文件，按 2.3 排除禁用内容，填写 `provenance`。证据不足即停止。

### 第 2 步：CLI 自动校验

候选放在 `presets/` 之外，`status` 填 `candidate`，然后执行：

```bash
node scripts/validate-preset-candidate.mjs <candidate.preset.json> --json
```

| 检查 | 内容 |
|---|---|
| `structure` | 必需字段 `id`、`name`、`dims`、`defaultMode`、`provenance`；ID 与序号不冲突；四维键存在于仓库定义；无未登记字段、重复键、原型污染键 |
| `provenance` | 许可在允许列表内；来源可定位；不以 `original` 掩盖上游 |
| `rules` | 浅、深两种模式都满足 R1–R4 |
| `contrast` | 所选色板浅、深两种模式的全部登记色对达标（4.5:1，`signal` 为 7:1） |
| `distance` | 与库内每一套预设至少 2 维不同 |

| 退出码 | 含义 |
|---|---|
| `0` | 五项全部通过 |
| `1` | 业务校验不通过，原因见 `violations` |
| `2` | 参数错误、文件不可读、非法 JSON，或仓库基线自身加载失败 |

说明：

- 规则、对比度与维度定义都来自 `hub.mjs` 的 `loadHub()`，校验器没有第二套算法。
- R1–R4 要求两种模式都通过，比 `loadHub()` 只查 `defaultMode` 更严，因为导出的 `tokens.css` 始终同时包含浅、深作用域。
- 新增的色板若对比度不达标，`loadHub()` 会先行失败，此时退出码是 `2`，信息中会指明具体色对。
- 缺少 `version`、`status`、`scenes`、`keywords`、`memoryPoint` 只会提醒，不影响退出码，但第 4 步前必须补齐；其中缺 `scenes` 或 `keywords` 会让 `hub.mjs export` 直接报错。

CLI **无法判断**：许可声明是否属实、`source` 是否真实存在、名称是否侵犯商标。这些由第 1 步和第 3 步负责。

### 第 3 步：Preview-First 视觉门禁（人工）

用零依赖 `review.html` 展示浅、深两种模式，并与 CLI 输出的 `nearest` 预设并排对比。检查 Anti-slop 禁止清单和品牌相似度，由用户确认后才能继续。

### 第 4 步：入库

单独立任务卡，每批建议不超过 3 套。除新增 `presets/<id>.preset.json`（`status` 改为 `approved`）外，以下位置目前写死为 15 套，需要同批更新：

- `registry/components-registry.json`：每个条目的 `compatiblePresets`
- `tests/hub.test.mjs`、`tests/components-registry.test.mjs`、`tests/signature-lock.test.mjs`
- `showroom/tests/blind.test.ts`、`showroom/tests/showcase-shell.test.ts`、`showroom/tests/signatures.test.ts`
- `showroom/src/signatures/`：新预设对应的签名页

完成后 `npm test`、Showroom 测试与构建须全绿，再经 `review-gate` 终审。

## 6. 撤回

上游许可变更或收到权利主张时，先停止导出该预设并记录原因，再由用户决定是否删除。已导出到业务仓库的副本由 `hub-lock.json` 中的预设 ID 定位。
