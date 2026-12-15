<!-- ui-design-hub · Claude Code 接入片段：整段粘贴到项目 CLAUDE.md 末尾（Hub 不会自动改写入口文件） -->
## 视觉契约（UI Design Hub）

@design/DESIGN.md

任何涉及 UI 的任务，开工前完整阅读上面导入的 `design/DESIGN.md`；以下 TL;DR 违反任一条即视为不合格：

1. 颜色、圆角、阴影、间距、字号只能用语义工具类或 `var(--语义变量)`；禁止十六进制、`rgb()`/`hsl()`/`oklch()` 字面量、`bg-slate-*` 等原生调色板类、`[...]` 任意值。
2. 禁止在组件中写 `dark:` 配颜色；深浅色只由 `design/tokens.css` 的 `.dark` 切换。禁止内联 `style` 写颜色/阴影/圆角/字体。
3. `design/tokens.css`、`design/theme.css`、`design/hub-lock.json` 只读；需要新颜色或变量时停下来提议，不要自己加，也不要在业务代码里定义 `--*` 变量。
4. 每个视图最多 1 个 `primary` 按钮；危险操作用 `destructive` 并二次确认。
5. `accent` 只用于悬停和选中底色；品牌强调用 `brand`。
6. 图标只用 `lucide-react`（`size-icon`）；禁止 Emoji 充当图标；不得引入 `antd`、`@mui/*`、`react-icons`、`@heroicons/*`。
7. 只用 `components/ui/` 中的 shadcn 组件；不得复制出“换皮版本”。
8. 提交前运行 `node design/verify-invariants.mjs`，退出码必须为 `0`（`1` = 违规，`2` = 参数或环境错误）；不得为过检而修改锁、tokens 或加白名单。

提交前在项目根目录执行，并把最后 5 行写入 `TASKS.md` 的 `Smoke Test Result`：

```bash
node design/verify-invariants.mjs --target .
```

只检查本卡改动文件时：`node design/verify-invariants.mjs --target . --files src/a.tsx,src/b.css`。
