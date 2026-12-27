import type { FC } from 'react'
import catalog from '../../generated/catalog.json'
import { OrgChartTree, PermissionMatrix } from './Teams'
import { GanttMiniBar, CronSchedulePicker } from './Schedule'
import { DiffStatPill, KeyboardMacroRecorder } from './Changes'
import { MultiCurrencySwitcher, SlaUptimeStrip } from './Metrics'
import './wave5-classic-ops.css'

const definitions = [
  {
    id: 'classic-org-chart-tree', name: '组织架构树', Demo: OrgChartTree,
    keyboard: 'Tab 聚焦团队或展开按钮，Enter 或空格选中团队、展开或收起下属团队。',
    colors: [],
    snippet: '<details open style="color:var(--foreground)"><summary>平台部 · 14 人</summary><ul><li>基础设施 · 8 人</li><li>稳定性 · 5 人</li></ul></details>',
  },
  {
    id: 'classic-gantt-mini-bar', name: '轻量甘特排期条', Demo: GanttMiniBar,
    keyboard: 'Tab 聚焦周、月和任务条，Enter 或空格切换粒度或播报任务详情。',
    colors: ['chart-1', 'chart-2'],
    snippet: '<div role="img" aria-label="迁移，第二周至第三周" style="display:grid;grid-template-columns:repeat(4,1fr)"><span style="grid-column:2/4;height:1em;background:var(--chart-1)"></span></div>',
  },
  {
    id: 'classic-cron-schedule-picker', name: 'Cron 定时任务生成器', Demo: CronSchedulePicker,
    keyboard: 'Tab 选择周期与时间字段，空格切换模式，方向键调整时刻并听取下次运行时间。',
    colors: [],
    snippet: '<div style="color:var(--foreground)"><code>30 9 * * 1</code> <output>每周一 09:30 · 北京时间</output></div>',
  },
  {
    id: 'classic-permission-matrix', name: '角色权限矩阵', Demo: PermissionMatrix,
    keyboard: 'Tab 聚焦行、列或单项复选框，空格切换授权，半选表示部分授权。',
    colors: [],
    snippet: '<table style="color:var(--foreground)"><thead><tr><th>角色</th><th>监控</th></tr></thead><tbody><tr><th scope="row">值班员</th><td><input type="checkbox" aria-label="值班员监控权限" checked></td></tr></tbody></table>',
  },
  {
    id: 'classic-diff-stat-pill', name: 'Git 变更统计与文件树', Demo: DiffStatPill,
    keyboard: 'Tab 聚焦状态和目录，Enter 或空格筛选变更、展开或收起文件夹。',
    colors: ['success', 'success-foreground', 'destructive', 'destructive-foreground', 'info', 'info-foreground'],
    snippet: '<details open><summary>src/</summary>worker.ts <span style="background:var(--success);color:var(--success-foreground)">+48</span> <span style="background:var(--destructive);color:var(--destructive-foreground)">−12</span></details>',
  },
  {
    id: 'classic-keyboard-macro-recorder', name: '快捷键绑定录入器', Demo: KeyboardMacroRecorder,
    keyboard: 'Tab 到录制按钮，Enter 开始，按修饰键与字母或数字，Esc 或移出焦点取消。',
    colors: [],
    snippet: '<div style="color:var(--foreground)">重新运行任务 <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>R</kbd></div>',
  },
  {
    id: 'classic-multi-currency-switcher', name: '多币种汇率换算条', Demo: MultiCurrencySwitcher,
    keyboard: 'Tab 聚焦币种、金额或小数位，方向键选择币种，输入金额后用空格调整精度。',
    colors: [],
    snippet: '<div style="color:var(--foreground)"><label>基准币种 <select><option>USD</option></select></label> 100 USD ≈ <output>720.00 CNY</output></div>',
  },
  {
    id: 'classic-sla-uptime-strip', name: '90 天 SLA 可用率条', Demo: SlaUptimeStrip,
    keyboard: 'Tab 进入健康条，左右方向键逐日查看事件，Home 和 End 跳到首日和末日。',
    colors: ['success', 'warning', 'destructive'],
    snippet: '<div role="img" aria-label="三天服务状态，正常、降级、正常" style="display:flex;gap:1px"><i style="width:1em;height:2em;background:var(--success)"></i><i style="width:1em;background:var(--warning)"></i><i style="width:1em;background:var(--success)"></i></div>',
  },
]

export const wave5ClassicOpsComponents: Record<string, { id: string, Demo: FC, codeSnippet: string }> =
  Object.fromEntries(definitions.map(({ id, Demo, snippet }) => [id, { id, Demo, codeSnippet: snippet }]))

const shared = ['foreground', 'muted-foreground', 'card', 'card-foreground', 'border', 'ring',
  'primary', 'primary-foreground', 'accent', 'accent-foreground']

export const wave5ClassicOpsMetadata = definitions.map(({ id, name, keyboard, colors, snippet }) => {
  const item = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    showpiece: false as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时禁用颜色过渡，直接呈现状态与焦点。' },
    tokensUsed: [...shared, ...colors].map(color => 'semantic.color.' + color),
    compatiblePresets: catalog.presets.map(preset => preset.id),
    snippet,
  }
  // 与 Wave 4 一致，保留运行时兼容字段，序列化时遵守 v1 的封闭结构。
  return Object.defineProperty(item, 'showpiece', { enumerable: false })
})
