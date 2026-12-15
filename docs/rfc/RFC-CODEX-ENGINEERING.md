# UI Design Hub 工程架构与冷热同步方案

**RFC 草案 · 2026-12-15 · 评审对象为独立仓库 `~/Projects/ui-design-hub`**

建议先做一个可断网选型、能重复导出、有人审记录的本地方案库。Git 保存可评审的设计决策和生成配方，Google Drive 保存按内容寻址的大文件，目标项目持有经确认的独立快照。四个客户端只读同一份项目快照，构建、验收和日常开发均不依赖 Drive 在线或旁边恰好存在 Hub 仓库。

本轮只定义协议。下文目录、命令、阈值和 M0–M2 验收用例均为提案。未创建新仓库、配置云盘、安装工具或改动宿主脚本。

## 1. 谁负责哪一份数据

| 位置 | 持有内容 | 写入者和时机 | 不可用时 |
|---|---|---|---|
| Hub 的 Git 热层 | 预设、检索索引、规范、组件骨架、来源锁、许可记录、资产摘要、静态画廊源码 | 维护者审阅候选差异后发布新版本 | 已导出的项目照常开发，停止选取新方案 |
| Drive 冷层 | 获准存储的高清截图、字体、纹理、原件、可分发衍生物 | 独立发布者先上传并复验，再发布清单 | 检索和基础预览可用，缺少必需品时停止正式导出 |
| 用户缓存 | 已校验的对象、临时文件、本地画廊、候选审片、事务日志 | CLI 按需创建，排除在 Git 外 | 可由热层和指定冷对象重建 |
| 消费项目 | `design/`、经许可随包发布的本地资源、可选组件、审批证据索引 | 项目唯一写者按任务卡导入 | 以项目版本为准，升级必须显式选择 |

`agent-dev-kit` 管模板、红线和批次入口，Hub 管选择与编译，项目管具体数值、例外与批准范围。三者只交换版本化文件和退出码。禁用绝对路径引用、跨仓软链接、隐式更新和运行时远程字体。私有项目截图、真实案件资料、密钥均不入公共方案池，样例只用合成内容。

### 1.1 拟建目录树

```text
ui-design-hub/
├── README.md
├── AGENTS.md
├── LICENSE
├── .gitignore
├── .gitattributes                 # 受管文本统一 LF
├── pyproject.toml                 # Python 3.11+，入口 ui-kit
├── manifest.json                  # 当前发行版的冷对象索引
├── sources.lock.json              # 来源、版本、适配器、证据摘要
├── schemas/
│   ├── manifest.v1.schema.json
│   ├── preset.v1.schema.json
│   ├── source.v1.schema.json
│   ├── project-lock.v1.schema.json
│   └── policy.v1.schema.json
├── profiles/adk-visual-v1/
│   ├── contract.json              # kitVersion、模板摘要和字段映射
│   ├── DESIGN_BIBLE.md.in
│   ├── review.html.in
│   └── policy.json
├── catalog/
│   ├── index.json                 # 从预设重新生成，支持离线搜索
│   ├── vocabulary.json            # 中英文同义词与互斥条件
│   └── presets/ledger-quiet/1.0.0/
│       ├── preset.json            # 引用组件、场景、来源、冷对象
│       ├── principles.md
│       ├── tokens.json
│       └── scenes.json
├── components/
│   ├── vanilla/data-table/1.0.0/  # component.json、骨架、状态样例
│   └── react/                     # 仅放审核过且锁版本的适配骨架
├── licenses/
│   ├── records.json               # 分项授权及用途
│   └── notices/                   # 许可全文、署名和改动说明
├── upstream/
│   ├── sources.json               # 允许的来源及选择器
│   ├── mappings/                  # 逐源字段映射
│   └── fixtures/                  # 合成或许可允许的最小样本
├── gallery/
│   ├── index.html.in
│   ├── gallery.css
│   └── gallery.js
├── src/ui_kit/
│   ├── __init__.py
│   ├── cli.py
│   ├── catalog.py
│   ├── adapters/                  # design_md、pro_max、tweakcn、registry
│   ├── assets.py
│   ├── compile.py
│   ├── preview.py
│   ├── transaction.py
│   └── gate.py
├── tests/
│   ├── fixtures/
│   ├── golden/                    # 规范文本和预期诊断
│   └── integration/               # 假 remote、断网、故障注入
└── docs/
    ├── authoring.md
    ├── release.md
    └── recovery.md
```

冷层只用一种路径 `gdrive:UIDesignAssets/objects/sha256/<前两位>/<完整摘要>`。不同尺寸、裁切、字体子集各有摘要和许可。源文件不能代替运行时衍生物。可读文件名只作界面标签。Git 禁止新增字体、归档、原图和以长 Base64 藏入文本的二进制，建议单个热层文件初始上限 256 KiB，索引超过即按类别分片。画廊用真实 Token 和小型 HTML 骨架绘制缩略样例，高清参考图按点击单独取回，不提交打包后的画廊。

### 1.2 选择单位和多样性

一个 `preset@version` 是完整组合。`preset.json` 必含 `id、version、profile、sourceRefs、tags、layout、density、typography、motion、components、scenes、assets、constraints`。组件引用锁定版本，各资产声明 `assetId、phase、required、fallback`，阶段为 `reference / review / runtime`。只有参考图能在缺失时无条件略过。可选字体的系统回退须列在预设中，且审片与导出必须采用同一选择。

同一任务用同一批合成数据比较结构。以「中文高密度台账」为例，候选可为横向多列与冻结主键、左侧索引与右侧详情、按日期排版的连续记录。三者分别优先跨行比较、单条核对、追踪变化。候选卡须说明主动作位置、窄屏折叠顺序、长文本处理、禁用场景和键盘顺序。只换配色的变体折叠在同一候选下。

检索先按平台、许可、依赖、无障碍要求和必需资源可用性过滤，区分「浏览」和「可导出」。按场景完全命中 +8、布局 +4、密度 +2、每个去重关键词 +1 排序，同分按规范 ID 升序。默认每个 ID 仅取最高稳定版本。先各取一个不同布局，再按分数补满，最多三项，少于三项说明过滤原因。禁止靠随机数或模型临场补值。索引记录匹配原因、限制与来源，四端能复现同一候选集合。

## 2. manifest.json 与冷对象生命周期

### 2.1 清单契约

采用 [JSON Schema Draft 2020-12](https://json-schema.org/draft/2020-12)。下面为 v1 的结构契约。清单只写对象身份，remote 别名和本机根路径由本地配置提供。`release` 是目录发行版，独立于预设版本。项目锁记录清单原文 SHA-256，清单不包含自身摘要。

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "additionalProperties": false,
  "required": ["schemaVersion", "release", "assets"],
  "properties": {
    "schemaVersion": { "const": 1 },
    "release": { "type": "string", "pattern": "^[0-9]+\\.[0-9]+\\.[0-9]+$" },
    "assets": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["id", "kind", "sha256", "bytes", "mime", "sourceRef", "licenseRef", "usage"],
        "properties": {
          "id": { "$ref": "#/$defs/id" },
          "kind": { "enum": ["reference", "font", "texture", "original", "preview"] },
          "sha256": { "type": "string", "pattern": "^[a-f0-9]{64}$" },
          "bytes": { "type": "integer", "minimum": 1, "maximum": 9007199254740991 },
          "mime": { "type": "string", "pattern": "^[a-z0-9.+-]+/[a-z0-9.+-]+$" },
          "sourceRef": { "$ref": "#/$defs/id" },
          "licenseRef": { "$ref": "#/$defs/id" },
          "usage": {
            "type": "array", "minItems": 1, "uniqueItems": true,
            "items": { "enum": ["reference", "review", "runtime"] }
          },
          "derivedFrom": { "$ref": "#/$defs/id" }
        }
      }
    }
  },
  "$defs": {
    "id": { "type": "string", "pattern": "^[a-z][a-z0-9-]{0,62}$" }
  }
}
```

示例仅用于说明字段，摘要与长度为合成占位值，不对应已上传对象。

```json
{
  "schemaVersion": 1,
  "release": "1.0.0",
  "assets": [
    {
      "id": "ledger-paper",
      "kind": "texture",
      "sha256": "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789",
      "bytes": 32768,
      "mime": "image/webp",
      "sourceRef": "studio-paper-v1",
      "licenseRef": "studio-grant-v1",
      "usage": ["review", "runtime"]
    }
  ]
}
```

结构通过后再做关联校验。拒绝重复 JSON 键、重复 ID、未知主版本、引用缺失、衍生环、同摘要异长度或异 MIME。ID 按 ASCII 全串匹配，禁止控制字符和系统保留名。`sourceRef` 必须指向来源锁，`licenseRef` 必须可追溯到具体条目。许可取来源、衍生链和项目用途的交集，同一对象去重不改变使用权。`original` 与参考截图默认只准内部参考。只有通过类型白名单、文件签名和用途检查的衍生物才可内嵌或分发。禁止根据远端文件名决定本地路径。

### 2.2 双平台按需拉取

| 项目 | macOS arm64 | Windows 11 |
|---|---|---|
| 运行方式 | 本机 arm64 的 `rclone`，使用已配置的只读 remote | 本机架构匹配的 `rclone.exe`，由 CLI 直接启动 |
| 默认缓存根 | `~/Library/Caches/ui-design-hub/v1` | `%LOCALAPPDATA%\ui-design-hub\v1` |
| 共用布局 | `objects/sha256/ab/<sha>`、`tmp/`、`locks/`、`views/` | 同样的相对段，由本地路径库拼接 |

允许用 `UI_KIT_CACHE` 指定本机独占目录。避免云同步文件夹和共享盘。凭据只放在本机 rclone 配置，开发端使用只读身份与受限共享目录，发布身份分开。`drive.readonly` 限制写入能力，目录可见性另由账号权限约束。禁止把 OAuth、临时 URL 或完整配置打印到日志。`doctor` 只检查程序版本、缓存可写性和别名是否存在，显式 `--online` 才核对远端。未配置 rclone 仍可用热层。

1. **计划**　锁定发行版，解析所选预设和组件的资产闭包，按阶段与许可过滤，按摘要去重。先报命中数、缺失清单、预计下载量与磁盘余量。`--offline` 禁止启动外部传输进程。`--dry-run` 不写缓存、不拉取。
2. **命中**　验证本地文件为常规文件，复算字节数与 SHA-256。每个摘要用独占创建的锁目录串行化，等待者重查缓存。超时报告占用者，崩溃残锁经确认后恢复。损坏副本隔离，离线即报缺失。
3. **取回**　参数数组调用 [rclone copyto](https://rclone.org/commands/rclone_copyto/)，禁用 shell 拼接。以下是逻辑参数示例，两个占位路径由程序替换，远端路径固定用 `/`，本地路径单独传参，兼容中文和空格。

```text
rclone copyto gdrive:UIDesignAssets/objects/sha256/ab/<sha256> <同卷唯一临时文件> --retries 3 --low-level-retries 2
```

4. **验收**　建议最多并发 2 个对象。限流和临时故障退避，权限不足、缺件、摘要错误立即报告。传输退出码为 0 后仍须本地流式验证长度、SHA-256 和类型，再关闭句柄、同卷原子改名。Windows 占用时短暂重试，失败保留原缓存。中断只留下临时文件，下次重新拉取该对象。禁止把远端时间戳、同尺寸或 `--checksum` 当成本地 SHA-256 证明。
5. **回收**　缓存默认建议 5 GiB，按最近使用时间列出清理计划，排除正在使用、固定保留和未完成事务所引用的文件。`cache gc --dry-run` 仅列清单，删除另行确认。缓存不充当项目运行目录。断网时允许缺参考图并显示原因，缺必需资产时列出精确补拉命令，目标项目保持原样。

### 2.3 发布与回退

维护者先校验来源和存储许可，在本机计算摘要，按摘要路径逐件上传，使用 [`--immutable`](https://rclone.org/docs/#immutable) 防误覆盖。已有同名对象先核对，发布后从读端回读验算，再批准对应 Git 清单、预设和锁文件。Drive 允许[同名对象](https://rclone.org/drive/#duplicated-files)，逐级列目录发现重名即停止发布，交由维护者核对对象 ID，不自动去重。禁止使用 `bisync`、会镜像删除的 `sync`、自动清空云端或覆盖原件。

上传成功而 Git 发布失败只留下未引用对象，记录待核查。已发布内容变动生成新摘要和预设版本。回退选择旧 Git 发行快照及其原清单，先复验可用性。旧版本仍被项目引用时保留对象。许可撤回时登记禁用摘要，停止新分发并通知使用方复核。离线端只能识别本地已有的撤回记录，正式发行前需刷新许可清单。

## 3. 上游收编与版本维护

### 3.1 逐源适配

下表链接为调研入口。仓库首页显示的许可证只作初筛，入库时需核验固定修订中的具体文件、条目和附带资源。候选来源不拥有指挥 Agent 或写目标仓库的权限。

| 来源与公开依据 | 自动提取和清洗 | 允许进入热层的内容与失败处理 |
|---|---|---|
| [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)（仓库标注 MIT） | 锁定 Git 树，枚举获准的 `DESIGN.md`，按标题提取排版、留白、导航、禁用项。目录只有站外链接时仅记录链接，不自动跟随 | 转成原创描述和标签，品牌名仅保留在来源记录。商标、截图、专有字体不随描述继承。缺章节时标记待校对 |
| [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)（仓库标注 MIT） | 选择 `styles.csv` 等获准数据文件，按表头映射风格、场景、反例、字体建议，归一中英文标签和适用栈。保留源行稳定键及行摘要 | 仅作检索特征与冲突提示，不执行技能脚本，不导入指令正文。字段缺失或同键冲突隔离，字体单独查许可 |
| [jnsahaj/tweakcn](https://github.com/jnsahaj/tweakcn)（仓库标注 Apache-2.0） | 优先读取获准的主题 JSON 或导出 CSS，按 light/dark 解析变量。仅接受可静态解析的字面量。`background → bg`、`foreground → textPrimary`、`muted-foreground → textSecondary`、`primary → brand` | 记录原始色彩空间与映射版本。对 OKLCH 固定转换算法、色域处理和舍入，并复测对比度。未支持的颜色表达式、缺模式、缺 `highlight` 交人工补齐。社区主题逐项复核 |
| [shadcn/ui](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md)（官方仓库 MIT）及 [Registry Item](https://ui.shadcn.com/docs/registry/registry-item-json) | 仅抓准入项 JSON，读取 `type、files、dependencies、devDependencies、registryDependencies、cssVars`。解析依赖图，记录版本、响应摘要和目标栈。发现环、未知类型、跨域未授权依赖立即停用该项 | 只接收已审查的 UI 骨架和状态契约。忽略上游写入指令，拒收指向配置、密钥或项目外的 `target`。禁用安装脚本、全局 CSS 注入和自动添加依赖 |
| [21st.dev Registry 使用说明](https://21st.dev/blog/install-component-from-registry-url)及[服务条款](https://21st.dev/terms) | 作为独立第三方来源。默认收录人工选定的公开链接和自写标签。只有接口、账号、条目和使用范围明确授权后，才按白名单获取指定条目 | 未确认批量抓取、缓存或再分发许可时只保留链接。付费、私有和身份绑定内容不进入共享缓存或公共画廊。不能套用官方 shadcn/ui 的许可证 |

### 3.2 单向导入流水线

1. **发现**　维护者手动或按周执行 `ui-kit upstream check`，仅报告版本和差异。`sources.json` 为每个来源声明域名、仓库、允许路径、解析器版本、体积上限和请求频率。Git 标签解析到完整提交号，Registry URL 去除凭据后记录，响应按原始字节取摘要。禁用重定向到未登记域名。仅有可变 URL 且不准保存快照的条目维持链接模式。
2. **隔离**　`upstream ingest --source <id> --rev <revision>` 在独立暂存区取数，限制文件数量、体积、依赖深度。拒绝链接跳转、路径穿越、原始 HTML、活动 SVG、远程 `@import`、外部 `url()` 和可执行表达式。Markdown 只提取允许字段，渲染前转义。外部代码只能作为待审文本，不运行包管理器、构建脚本或远端 CLI。
3. **归一**　按字段表生成候选。先按原始摘要合并重复输入，再对布局、密度、字阶、组件状态和语义色映射生成指纹，近似方案仅聚类，不自动覆盖人工策展。每个适配器至少有一份正常样本和一份缺列、改名或类型变化样本。未知格式、记录数异常归零或必需字段减少时保留上次成功版。
4. **许可**　每项记录 `sourceRef、canonicalURL、revision、sourcePath、rawSha256、adapterVersion、normalizedSha256、licenseRef`。`licenses/records.json` 记录作者、SPDX 或 `LicenseRef-*`、对应许可文本摘要、证据、审核人、允许存储/改编/预览/嵌入/分发范围、到期日。对需署名的导出生成 `design/THIRD_PARTY_NOTICES.md`，按需附许可全文和修改说明。字体分别核对桌面、Web、子集化和再分发权。缺证明只存来源链接。
5. **发布**　输出新增、变更、撤下、许可变化、依赖增量和视觉差异。人工审核通过后由维护者发布不可变版本。说明修订升补丁版，兼容新增升次版本，移除键或改变接口升主版本。任何可见变化都重新审片。源消失时冻结合法快照，标记停止更新。不得用最新在线数据替换已锁内容。

## 4. ui-kit 注入协议

### 4.1 命令和边界

优先采用 Python 3.11+，M0 用标准库处理 JSON、CSV、摘要、静态页拼装和子进程。仅冷层需要独立的 rclone。复杂语法解析、颜色转换和完整 Schema 验证如需第三方包，后续另行审批，未支持格式明确报告。以下命令示意一条完整路径，`<repo>` 等为参数占位符。

```text
ui-kit search "中文 台账" --platform web --density compact --limit 3 --offline --json
ui-kit preview --gallery --offline
ui-kit pull-assets ledger-quiet@1.0.0 --phase review --dry-run
ui-kit pull-assets ledger-quiet@1.0.0 --phase review
ui-kit preview ledger-quiet@1.0.0 --target "<repo>" --components data-table --offline
ui-kit pull-assets ledger-quiet@1.0.0 --phase runtime
ui-kit apply ledger-quiet@1.0.0 --target "<repo>" --components data-table --approval "<receipt>" --dry-run
ui-kit apply ledger-quiet@1.0.0 --target "<repo>" --components data-table --approval "<receipt>" --write
ui-kit check --target "<repo>" --offline --json
```

- `search` 只读本地索引，返回排序、命中理由、版本、许可、适配栈、缺失资产和预计字节数。`preview --gallery` 生成可双击的离线选品页，内联索引、样式和脚本，支持筛选、并排对比和复制锁版本命令。搜索和预览都不启动 HTTP 服务。
- `pull-assets` 只写用户缓存。可按 `--asset <id>` 取单项，必须属于所选版本。`preview` 和 `apply` 不隐式下载。`preview --target` 只读目标约束，在缓存候选目录生成拟导出的圣经、Token、CSS、单文件审片页和待审回执。缺必需素材只能出标明缺项的草稿，不得批准。
- `apply` 默认只列差异，`--write` 才允许注入。必须精确指定版本、目标根和授权写入范围。`--components` 仅导出经预览的组件集合，省略即只导出设计包。命令不更改入口、依赖清单、Git 索引或任务账本。组件注册和页面接线留给已授权业务卡。
- `--json` 在标准输出返回 `schemaVersion、command、preset、inputSha256、files、assets、diagnostics`，日志走标准错误。路径相对根目录、用正斜杠、排序稳定。退出码 `0` 成功、`2` 参数或数据不合法、`3` 资产或环境不可用、`4` 许可或审批不满足、`5` 写入冲突、`6` 视觉规则失败。`--dry-run` 遇到阻断也返回相应非零码。

### 4.2 对齐现有 visual 模板

依据 [visual/README.md](../../visual/README.md)、[视觉圣经](../../visual/templates/DESIGN_BIBLE.md)、[Token 模板](../../visual/templates/tokens.json) 与 [管线第 03、04、09 节](../AI_VISUAL_PIPELINE.md)。适配器名为 `adk-visual-v1`，记录模板起始摘要。现有 [sync_project.sh](../../scripts/sync_project.sh) 的 `--with-visual` 只初始化两份视觉模板，脚本还会复制项目规范和脚本。Hub 不调用该脚本、不传 `--force`。已有空白模板仅在摘要匹配且用户确认替换时接管。

| 项目相对路径 | 生成及维护约定 |
|---|---|
| `design/DESIGN_BIBLE.md` | 保留五节次序。填写三个正向词、三个反向词、记忆点和反例、四档字阶用途、布局取舍、七条 Anti-slop、游戏轨道适用性和批准范围。手写段落保留，审批章节引用独立回执 |
| `design/tokens.json` | 保留模板的 `$schema、meta、primitive、semantic.light、semantic.dark、component`，写明项目及版本。目标项目数值唯一真源 |
| `design/tokens.css` | 从目标 Token 单向生成，浅色 `:root`，暗色 `[data-theme="dark"]`。稳定排序，禁止手改。业务只读语义或组件变量 |
| `design/review.html` | 与批准候选同字节的单文件主稿，素材仅内嵌合法、受预算约束的预览衍生物。超预算时先缩减场景资源再重新审批 |
| `design/ui-kit.lock.json` | 记录项目 ID、Hub 修订、预设与组件版本、profile、模板与清单摘要、编译器和门禁版本、资产及来源摘要、受管路径和各文件摘要。排除锁自身 |
| `design/approval.json` | 复制具有用户确认依据的回执，审批与任务状态分开。证据用项目内相对路径或可核对的不可变索引 |
| `design/components/<id>/`、`design/assets/<sha>.<ext>` | 可选。骨架附键盘、焦点、禁用、错误和空状态契约。运行时仅复制许可允许且项目预算接受的文件，扩展名由验证后的 MIME 映射。大资源可按构建清单预先物化到获准目录，运行时禁止回源 |
| `design/THIRD_PARTY_NOTICES.md` | 含第三方内容时随包交付，缺必需声明则阻断 |

**结构兼容。** 管线正文举例用 `theme.light/dark`，当前模板用 `semantic.light/dark`。导入时单向映射到 `semantic`，两组并存且值不同则报错。模板中 `#RRGGBB`、`6px`、`120ms` 是本地简写，不能据此声称完整符合 [DTCG 2025.10](https://www.designtokens.org/tr/2025.10/format/)。外部结构化颜色及单位对象经独立适配器转换，未知单位、无法保真的颜色和循环引用禁止猜测。`$schema` 仅保留兼容标记，离线检查按 profile 执行，不联网下载。

**编译示例。** `semantic.light.textPrimary → {primitive.color.ink} → --ui-text-primary`，暗色同名键解析到 `nightInk`。`component.button.radius → {primitive.radius.md} → --ui-button-radius`。按点路径转小写短横线命名，移除层级前缀和模式名，检测重名、类型不一致与缺失引用。补齐标题、数字、正文、辅助四档 `fontSize` 和 `fontWeight`，由语义层引用。输出采用 UTF-8、LF、固定键序和末尾单换行，不写本机路径、时间或随机 ID。对任意环境只承诺相同输入生成相同文件，跨系统像素基线分别维护。

### 4.3 审片、确认与安全写入

1. **审片**　选品画廊只负责筛选。正式 `review.html` 用真实画框尺寸，1440×900 和 390×844 各测浅暗两主题、默认/异常/长文，共 12 个基准场景。另可切空、加载、禁用、按下、选中、键盘焦点、减少动态、320×568 和字号 200%。游戏资产另加白黑红青底板。无 CDN、外链字体、跨文件请求或远程脚本。支持 `window.review.setState()、ready()、snapshot()`，等待字体、图片解码及布局稳定，出错拒绝就绪。
2. **绑定**　按相对路径升序构造 `[路径, SHA-256]` 数组，以紧凑 UTF-8 JSON 求 `inputSha256`。输入包括圣经正文、Token、CSS、审片页、场景、组件、选定资源摘要与回退选择、模板和编译版本。圣经审批章节、回执、锁文件及时间戳排除，防止自引用。主稿不内嵌最终摘要。锁内保存上述有序输入清单。项目端对可见文件重新求值，对仅用于编译的上游输入使用锁内摘要，结合已批回执校验总摘要。场景数据内联于主稿，门禁无需回读 Hub 或 Drive。回执沿用 `schema、project、revision、scope、inputSha256、evidence、decision、reviewer、confirmedAt、confirmationRef、supersedes`。只有人类明确确认后才记录 `approved`。检查项目、范围、摘要、证据和确认来源。哈希不能证明审批人身份，禁止 Agent 自批。
3. **预检**　从已批准候选重算计划，验证每个目标都在授权目录，拒绝绝对子路径、`..`、软链接、Windows junction、大小写碰撞和保留名。对已有受管文件比较上次导出摘要、当前值和候选值。当前等于候选则跳过，手改、未受管同名文件或脏工作区目标文件均报告差异，不静默覆盖。骨架落地后默认由项目维护，升级仅列三方差异。若依赖不满足，仅给出缺口并停止该方案，改选无依赖骨架须重新审片。
4. **写入**　取得目标单写锁，在获准的同卷暂存区生成文件和恢复日志，重新核对目标旧摘要。逐文件原子替换，锁文件最后落盘作为完成标志。多文件事务中断时门禁拒绝残缺快照。按日志恢复前再次比对已写摘要，仅恢复本次拥有且未被后续修改的内容，涉及删除或覆盖需明确授权。重跑相同输入应产生零差异。回滚使用上次批准的完整快照和相同冲突检查，禁止强制 Git 回退。

## 5. 多模型防漂移门禁

### 5.1 统一输入与确定性规则

Codex、Claude Code、Antigravity、DeepSeek 使用相同的项目指令。开工先核对锁、批准范围和圣经，再从 `tokens.json` 选择语义键，对照 `review.html` 的同名场景实现。缺少表达所需的键时提出增补和审片差异，禁止私造一套局部变量或复制上游样式。所有客户端运行同一版离线检查器，禁止用模型评分替代退出码。

M0 实现有限 CSS 词法扫描器，按选择器、声明、括号层级、注释、字符串和 URL 分段。解析 CSS、HTML 的 `style` 属性及 Vue/Svelte 的普通 `<style>`，仅对声明值和明确的 SVG 表现属性判定。正则只用于已分类的值。JSX 动态表达式、模板插值、预处理器和 Canvas 绘制列为覆盖缺口，输出文件和原因，由 M2 的语言适配器或人工复核接管。

| 规则 | 阻断条件 | 对照样例或处理 |
|---|---|---|
| V01 色值 | 业务声明出现 3/4/6/8 位十六进制色，或直接使用 `rgb()、hsl()、oklch()` 等原色函数。即使与 Token 数值相同也算散落硬编码 | `color:#fff`、`var(--ui-brand,#abc)` 失败。`#abc:hover`、`url(#abc)`、注释与文本常量不报。允许 `currentColor`、`transparent` 和已声明变量 |
| V02 字阶 | `font-size`、`font` 简写中的字面量字号、`clamp()` 中私设字号、可识别的 `text-[13px]` | `font-size:0.875rem` 失败，`font-size:var(--ui-body-size)` 通过，`border-width:1px` 不属于此规则 |
| V03 效果 | 未批准的 `linear/radial/conic-gradient` 及重复变体、`box-shadow`、`text-shadow`、`drop-shadow()`，包括用局部变量隐藏的声明 | `none` 可用。获准浮层阴影仅在指定组件使用指定效果变量。焦点环优先用可见 `outline`，不得为过检移除焦点 |
| V04 来源 | 业务代码重定义 `--ui-*`、引用未声明键、引用环、深浅语义键不对称、生成 CSS 与重编译结果不符 | 只对锁定的生成路径豁免字面量，先验摘要再豁免。不能通过改文件头或放进任意 `design/` 目录绕开 |
| V05 可读性 | 对配置列出的不透明前景/背景组合解析实际颜色，常规文字低于 4.5∶1、大字低于 3∶1 时失败 | 透明叠层、图片背景和混合模式无法静态判定时列待审场景，需补实际渲染证据 |
| V06 主稿 | 变更触及设计输入或受控界面，回执缺失、过期、范围不覆盖或锁与批准摘要不符 | 纯文档卡不要求重新审片。审批文件单独变化要核对确认来源，禁止自动提升基线 |

**可复算反例。** 当前模板 `textSecondary` 在两主题都指向 `muted`。按 [WCAG 对比度算法](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) 计算，`#6E655B` 与浅底 `#FAF6EE` 约 5.30∶1，与暗底 `#1C1815` 约 3.09∶1，与 `#27211D` 约 2.78∶1。若用于常规说明文字，后两组应被 V05 拒绝。判定用未舍入比值。建议新预设增加独立暗色辅助文字原值，复测后再批准。本 RFC 不更改原模板。

**例外与误报。** 生成物、供应商目录、测试夹具仅按经审查的精确路径分类。存量项目首次扫描建立按规则、路径、选择器、属性、规范值及出现次数匹配的基线，新增违规阻断，禁止自动扩容。局部例外需写明规则、路径、选择器、允许值、理由、审批依据及截止日期，到期失效。禁止全局关闭。检查器输出 `rule、severity、path、line、column、message、suggestion`，按路径、行列、规则排序。整页卡片化、主次失衡、图标混杂和无意义文案保留人审。报告必须分开显示通过项、违规项和未覆盖项。

### 5.2 接入 finish_batch.py 的最小改动提案

当前 [scripts/finish_batch.py](../../scripts/finish_batch.py) 在 `main()` 中解析任务、执行 `check_guardrails`、决定是否运行测试，再按各卡 `changed_files` 暂存和提交。`run_tests` 对无测试套件可跳过。因此视觉门禁应作为独立护栏。以下为未来接入约定，本轮未修改或执行该脚本。

1. **启用条件**　宿主已登记视觉 profile，或基线、当前工作树任一存在 `design/ui-kit.lock.json` 时启用。删除锁文件不能自动退出。未引入 Hub 的项目保持原流程。检查器由宿主固定安装并核验版本，仓库不能指定任意可执行程序。缺失或版本不符明确报环境错误，离线门禁不自动下载。
2. **位置**　`check_guardrails` 成功后、`pick_python` 及 `args.dry_run` 分支之前调用独立 `ui-kit check --target <repo_root> --offline --json --files-from -`。标准输入为按任务 ID 分组的规范相对路径 JSON，含 `adjacent_files`，去重且保留来源卡。避免命令行长度和路径空格问题。不得改变既有两文件、25 行和 Allowed Paths 判断。
3. **范围**　普通改动扫描卡内变更文件全文，包含未跟踪新文件和已暂存改动，删除文件校验剩余引用。设计输入、策略、锁、例外或生成物变化触发全量依赖检查。预先发现卡外暂存文件即停止，避免混入提交。设计包及依赖它的新组件同卡交付，或先单独验收设计包，禁止依赖尚未落库的后序卡才能通过。
4. **失败语义**　`--dry-run` 实际只读检查并打印计划，`--skip-tests` 仅影响普通测试。检查器超时、输出不可解析、范围缺失或非零退出均在强制模式映射为宿主护栏返回码 `2`，附原码和卡号。任何失败发生在暂存、提交、改账本之前。测试后、首个暂存前复核受检文件摘要变化，有变则停止。无 READY 卡时沿用原早退行为，独立全检直接调用 `ui-kit check`。
5. **分阶段启用**　先以旁路报告积累误报样本，再对新受管项目强制。报告格式只改变展示，不改变规则。即使检查通过，视觉层仍需构建、零控制台错误、真机或浏览器交互和人工审片。

## 6. M0–M2 最小落地清单

以下为拟议验收条件，尚未运行。每阶段只推进到一个可独立复验的结果。

| 阶段 | 最小工作 | 可复验出口 | 主要风险及处置 |
|---|---|---|---|
| M0 本地选型 | 先为画廊交付圣经、Token 与零依赖审片页并取得人审，再实现 3 种原创布局、1 个无依赖表格骨架、离线索引、预览、注入、V01–V06 基础检查 | 无网且无 rclone 时返回 3 个结构不同的候选。12 个审片场景无外联、无控制台错误。未批写入为零，批准后重复导出零差异。暗色反例与手改冲突均阻断 | 初期只支持受控格式。跨端比对文本摘要，像素分别建基线 |
| M1 冷层闭环 | 清单、只读下载、发布者回读、缓存锁、许可台账。先打通两种开源文本来源和一件自有纹理 | macOS arm64 与 Windows 11 在含中文空格路径分别验证。两进程同拉只发布一份正确对象。断网二次命中零传输，损坏、断流、重名、无权限和超预算不污染项目。旧发行版可复现 | 先用模拟 remote 注入故障。真实 Drive 验证须另获配置及上传授权，记录版本、传输量和摘要 |
| M2 生态与门禁 | 接入 tweakcn、官方 Registry、获准的第三方条目。扩展 JSX/框架解析，接入宿主护栏，四端复用同一批夹具 | 上游缺列、许可变化、路径越界、循环依赖各有失败样本。四端同一输入返回相同诊断。测试跳过、干跑和正常路径均识别裸色、字号、渐变、阴影。失败时索引及账本无变化 | 未授权 21st.dev 条目保持链接模式。锁版本与审查例外控制误报，保留未覆盖清单 |

**建议首个试点**采用一个合成台账项目。让四个客户端分别在隔离副本中依据同一份批准稿修改表格空状态，比较生成文件摘要、语义键集合、违规诊断及两尺寸截图。只要其中一个客户端能绕过批准改写 Token，或任何一次断网构建需要读取 Drive，就回到对应阶段修复。用户需要裁决的是哪种布局适合任务，工程门禁负责确保后续实现遵循该选择。

