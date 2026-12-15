<!-- ui-design-hub · Codex / DeepSeek 等读取 AGENTS.md 的客户端接入片段：粘贴到项目 AGENTS.md 的“项目补充”小节 -->
### 项目补充：视觉契约（UI Design Hub）

- 任何涉及 UI 的任务，开工前完整阅读 `design/DESIGN.md`；提交前运行 `node design/verify-invariants.mjs --target .`，退出码必须为 `0`。
- 门禁是确定性离线脚本（零依赖 Node 24 ESM），不绑定端口，Codex 沙箱内可直接运行；禁止用模型自评替代退出码。
- 批量入库时可由宿主脚本以 stdin 传入改动清单：`echo '{"tasks":{"TASK-ID":{"changed_files":[...],"adjacent_files":[...]}}}' | node design/verify-invariants.mjs --target . --files-from - --json`。
- 凡涉及 UI 的任务卡，Acceptance Criteria 固定写入：`verify-invariants 退出码 0`。

**TL;DR 硬约束（违反任一条即不合格）**

1. 颜色、圆角、阴影、间距、字号只能用语义工具类或 `var(--语义变量)`；禁止十六进制、`rgb()`/`hsl()`/`oklch()` 字面量、`bg-slate-*` 等原生调色板类、`[...]` 任意值。
2. 禁止在组件中写 `dark:` 配颜色；深浅色只由 `design/tokens.css` 的 `.dark` 切换。禁止内联 `style` 写颜色/阴影/圆角/字体。
3. `design/tokens.css`、`design/theme.css`、`design/hub-lock.json` 只读；需要新颜色或变量时停下来提议，不要自己加，也不要在业务代码里定义 `--*` 变量。
4. 每个视图最多 1 个 `primary` 按钮；危险操作用 `destructive` 并二次确认。
5. `accent` 只用于悬停和选中底色；品牌强调用 `brand`。
6. 图标只用 `lucide-react`（`size-icon`）；禁止 Emoji 充当图标；不得引入 `antd`、`@mui/*`、`react-icons`、`@heroicons/*`。
7. 只用 `components/ui/` 中的 shadcn 组件；不得复制出“换皮版本”。
8. 提交前运行 `node design/verify-invariants.mjs`，退出码必须为 `0`（`1` = 违规，`2` = 参数或环境错误）；不得为过检而修改锁、tokens 或加白名单。
