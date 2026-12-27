import type { FC } from 'react'
import catalog from '../../generated/catalog.json'
import { ComparisonMeter, SegmentedProgress, SparklineBar } from './Charts'
import { AuditLogList, PivotSummaryTable } from './Tables'
import { StepTimelineHorizontal, TagCloudFilter } from './Filters'
import { JsonTreeInspector } from './Inspector'
import './wave4-classic-viz.css'

const definitions = [
  {
    id: 'classic-sparkline-bar', name: '迷你阅读趋势图', Demo: SparklineBar,
    keyboard: 'Tab 切换图形与数据区，左右方向键选择日期，Home 和 End 跳到首末日。',
    colors: ['chart-1', 'chart-2'],
    snippet: '<svg viewBox="0 0 120 40" role="img" aria-label="三日阅读量 12、24、18"><polyline points="10,28 60,16 110,22" fill="none" stroke="var(--chart-1)" stroke-width="2"/></svg>',
  },
  {
    id: 'classic-segmented-progress', name: '分段存储用量条', Demo: SegmentedProgress,
    keyboard: 'Tab 依次聚焦分段和图例，Enter 或空格查看分类容量与占比。',
    colors: ['chart-1', 'chart-2', 'chart-3', 'muted'],
    snippet: '<div style="display:flex" role="img" aria-label="已用 80%，可用 20%"><i style="width:80%;height:1em;background:var(--chart-1)"></i><i style="width:20%;background:var(--muted)"></i></div>',
  },
  {
    id: 'classic-comparison-meter', name: '双指标目标对比条', Demo: ComparisonMeter,
    keyboard: 'Tab 聚焦周期，Enter 或空格切换，听取两项实际值和超额或落后提示。',
    colors: ['muted', 'warning', 'warning-foreground', 'success', 'success-foreground'],
    snippet: '<div style="color:var(--foreground)">初审 <meter min="0" max="125" value="115" aria-label="初审达成率">115%</meter> 115% · 超额 12 篇</div>',
  },
  {
    id: 'classic-audit-log-list', name: '操作审计日志', Demo: AuditLogList,
    keyboard: 'Tab 聚焦操作者、级别和日志，方向键筛选，Enter 或空格展开或收起详情。',
    colors: ['warning', 'warning-foreground', 'info', 'info-foreground'],
    snippet: '<details style="color:var(--foreground)"><summary><time datetime="16:32">16:32</time> 林一 · 发布专题</summary>第 12 期已上线。</details>',
  },
  {
    id: 'classic-pivot-summary-table', name: '透视汇总表', Demo: PivotSummaryTable,
    keyboard: 'Tab 到达列头或数据格，Enter 或空格切换排序或突出同行同列。',
    colors: [],
    snippet: '<table style="color:var(--foreground)"><thead><tr><th>栏目</th><th>图文</th></tr></thead><tbody><tr><th scope="row">自然</th><td>18</td></tr></tbody><tfoot><tr><th>合计</th><td>18</td></tr></tfoot></table>',
  },
  {
    id: 'classic-step-timeline-horizontal', name: '横向里程碑进度轴', Demo: StepTimelineHorizontal,
    keyboard: 'Tab 聚焦各里程碑，Enter 或空格查看对应交付说明。',
    colors: ['success', 'success-foreground', 'muted'],
    snippet: '<ol style="display:flex;gap:2em;color:var(--foreground)"><li>采编 · 已完成</li><li aria-current="step">校对 · 进行中</li><li>出版 · 待开始</li></ol>',
  },
  {
    id: 'classic-tag-cloud-filter', name: '权重标签云筛选器', Demo: TagCloudFilter,
    keyboard: 'Tab 聚焦标签，Enter 或空格切换多选，清空筛选恢复全部稿件。',
    colors: [],
    snippet: '<button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)">纪实 4</button><output>4 篇</output>',
  },
  {
    id: 'classic-json-tree-inspector', name: 'JSON 结构检视器', Demo: JsonTreeInspector,
    keyboard: 'Tab 到达节点与复制按钮，Enter 或空格切换展开状态或复制 JSON 路径。',
    colors: ['success', 'info', 'warning'],
    snippet: '<details open style="color:var(--foreground)"><summary>$</summary><code>published: <span style="color:var(--warning)">true</span></code></details>',
  },
]

export const wave4ClassicVizComponents: Record<string, { id: string, Demo: FC, codeSnippet: string }> =
  Object.fromEntries(definitions.map(({ id, Demo, snippet }) => [id, { id, Demo, codeSnippet: snippet }]))

const shared = ['foreground', 'muted-foreground', 'card', 'card-foreground', 'border', 'ring',
  'primary', 'primary-foreground', 'accent', 'accent-foreground']

export const wave4ClassicVizMetadata = definitions.map(({ id, name, keyboard, colors, snippet }) => {
  const item = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    showpiece: false as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时停用过渡，直接呈现数据、焦点与选中状态。' },
    tokensUsed: [...shared, ...colors].map(color => 'semantic.color.' + color),
    compatiblePresets: catalog.presets.map(preset => preset.id),
    snippet,
  }
  // 保留旧版读取属性，序列化时只输出 v1 字段。
  return Object.defineProperty(item, 'showpiece', { enumerable: false })
})
