import type { FC } from 'react'
import catalog from '../../generated/catalog.json'
import { SortableKanbanList, DiffComparisonTable } from './Records'
import { TreemapSummaryGrid, MetricGoalTracker, ActivityHeatmapStrip } from './Insights'
import { PivotFilterDrawer, BatchActionBar, SavedViewsSwitcher } from './Workspace'
import './wave7-classic-data.css'

const charts = ['chart-1', 'chart-2', 'chart-3']
const definitions = [
  {
    id: 'classic-sortable-kanban-list', name: '可排序看板列表', Demo: SortableKanbanList,
    keyboard: 'Tab 聚焦稿件，上下键排序，左右键换列，移动后播报位置。也可用移动按钮。',
    colors: [],
    snippet: '<ol aria-label="待排版"><li><button type="button" aria-pressed="true" style="color:var(--foreground)">海岸线</button></li></ol><button type="button">下移</button><output aria-live="polite">待排版，第 1 项</output>',
  },
  {
    id: 'classic-treemap-summary-grid', name: '面积占比矩阵卡', Demo: TreemapSummaryGrid,
    keyboard: 'Tab 聚焦分区查看页数与占比，Enter 或空格切换类别。',
    colors: [...charts, 'chart-4'],
    snippet: '<div style="display:flex;color:var(--foreground)"><button type="button" style="flex:3" aria-pressed="true">图文 60%</button><button type="button" style="flex:2" aria-pressed="false">图集 40%</button></div><output>图文 60 页</output>',
  },
  {
    id: 'classic-diff-comparison-table', name: '双版本差异对比表', Demo: DiffComparisonTable,
    keyboard: 'Tab 到仅看差异，空格切换筛选，Enter 激活列头排序，再按一次反转顺序。',
    colors: charts,
    snippet: '<label><input type="checkbox">仅看差异</label><table style="color:var(--foreground)"><thead><tr><th scope="col" aria-sort="ascending"><button type="button">初稿</button></th><th scope="col">终稿</th></tr></thead><tbody><tr><td><del>8</del></td><td><ins>12</ins> 变更</td></tr></tbody></table>',
  },
  {
    id: 'classic-metric-goal-tracker', name: '目标达成进度追踪卡', Demo: MetricGoalTracker,
    keyboard: 'Tab 选择周期，Enter 或空格更新完成率及阈值状态。',
    colors: charts,
    snippet: '<div role="progressbar" aria-label="校对" aria-valuemin="0" aria-valuemax="100" aria-valuenow="85" style="background:var(--muted)"><div style="width:85%;height:1em;background:var(--chart-2)"></div></div><output>85% 接近目标</output>',
  },
  {
    id: 'classic-pivot-filter-drawer', name: '多维透视筛选面板', Demo: PivotFilterDrawer,
    keyboard: 'Tab 移动到维度，Enter 展开或收起，空格勾选，重置按钮清空全部条件。',
    colors: [],
    snippet: '<details open style="color:var(--foreground)"><summary>进度</summary><label><input type="checkbox" checked>校对中</label></details><output>已选 1 项</output><button type="button">重置</button>',
  },
  {
    id: 'classic-activity-heatmap-strip', name: '周活密度热力条', Demo: ActivityHeatmapStrip,
    keyboard: 'Tab 进入日期格，左右键逐日、上下键逐周浏览编辑次数，Tab 离开。',
    colors: [],
    snippet: '<div role="group" aria-label="每日编辑次数"><button type="button" aria-pressed="true" aria-label="3 月 9 日，4 次" style="background:var(--primary);color:var(--primary-foreground)">9</button></div><output>4 次</output>',
  },
  {
    id: 'classic-batch-action-bar', name: '多选批量操作浮条', Demo: BatchActionBar,
    keyboard: 'Tab 移动，空格全选或单选，Enter 反选、导出、归档或取消选择。',
    colors: [],
    snippet: '<label><input type="checkbox" checked>海岸线</label><div role="group" aria-label="批量操作" style="background:var(--card);color:var(--card-foreground)"><output aria-live="polite">已选 1 篇</output><button type="button">归档</button></div>',
  },
  {
    id: 'classic-saved-views-switcher', name: '已保存视图切换栏', Demo: SavedViewsSwitcher,
    keyboard: 'Tab 切换控件，Enter 应用视图、另存、改名或确认删除，Esc 放弃编辑。',
    colors: [],
    snippet: '<div role="group" aria-label="切换视图" style="color:var(--foreground)"><button type="button" aria-pressed="true">春季校样</button><button type="button" aria-pressed="false">待排版</button></div><button type="button">另存为</button>',
  },
]

export const wave7ClassicDataComponents: Record<string, { id: string, Demo: FC, codeSnippet: string }> =
  Object.fromEntries(definitions.map(({ id, Demo, snippet }) => [id, { id, Demo, codeSnippet: snippet }]))

const shared = ['foreground', 'muted', 'muted-foreground', 'card', 'card-foreground', 'border', 'ring',
  'primary', 'primary-foreground', 'accent', 'accent-foreground']

export const wave7ClassicDataMetadata = definitions.map(({ id, name, keyboard, colors, snippet }) => {
  const item = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    showpiece: false as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时关闭按钮和进度条过渡，直接显示结果。' },
    tokensUsed: [...shared, ...colors].map(color => 'semantic.color.' + color),
    compatiblePresets: catalog.presets.map(preset => preset.id),
    snippet,
  }
  return Object.defineProperty(item, 'showpiece', { enumerable: false })
})
