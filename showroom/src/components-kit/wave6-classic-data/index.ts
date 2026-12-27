import type { FC } from 'react'
import catalog from '../../generated/catalog.json'
import { VirtualListWindow, ColumnVisibilityTable, SplitPaneDrawer } from './Records'
import { FilterChipsBar, StatSparklineGrid, EmptyFilteredBanner } from './Insights'
import { StepFormFooter, InlineDiffBadge } from './Review'
import './wave6-classic-data.css'

const definitions = [
  {
    id: 'classic-virtual-list-window', name: '虚拟滚动长列表视窗', Demo: VirtualListWindow,
    keyboard: 'Tab 聚焦列表用方向键滚动，输入行号后按 Enter 跳转并听取可见范围。',
    colors: [],
    snippet: '<div role="region" aria-label="运单" tabindex="0" style="overflow:auto;max-height:10em;color:var(--foreground)"><ol start="50"><li aria-posinset="50" aria-setsize="100">北岸线 · 49 件</li></ol></div><output>可见 50–50 / 100</output>',
  },
  {
    id: 'classic-column-visibility-table', name: '列显隐与密度表格', Demo: ColumnVisibilityTable,
    keyboard: 'Tab 聚焦显示列，空格开关选项，Esc 收起。Tab 到密度或列头，回车切换密度或排序。',
    colors: ['popover', 'popover-foreground'],
    snippet: '<details><summary>显示列</summary><label><input type="checkbox" checked>件数</label></details><table style="color:var(--foreground)"><thead><tr><th scope="col" aria-sort="descending"><button type="button">件数 ↓</button></th></tr></thead><tbody><tr><td>1072</td></tr></tbody></table>',
  },
  {
    id: 'classic-split-pane-drawer', name: '主从详情抽屉', Demo: SplitPaneDrawer,
    keyboard: 'Tab 到线路按 Enter 展开，上下键切换线路，Esc 收起并返回当前行。',
    colors: [],
    snippet: '<div style="display:flex;color:var(--foreground)"><button type="button" aria-expanded="true">东港线</button><div role="region" aria-label="线路详情" style="background:var(--accent);color:var(--accent-foreground)">东港码头 · 860 件</div></div>',
  },
  {
    id: 'classic-filter-chips-bar', name: '多组快捷筛选胶囊条', Demo: FilterChipsBar,
    keyboard: 'Tab 在周期、主题与清空按钮间移动，空格切换周期或增减主题。',
    colors: [],
    snippet: '<div role="group" aria-label="主题多选"><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)">运量</button><button type="button" aria-pressed="false">时效</button></div><output>已选 1 项</output>',
  },
  {
    id: 'classic-stat-sparkline-grid', name: '四格指标趋势卡组', Demo: StatSparklineGrid,
    keyboard: 'Tab 到指标卡，按 Enter 或空格聚焦指标，读出近七日走势与同期数据。',
    colors: ['chart-1', 'chart-2', 'chart-3', 'chart-4'],
    snippet: '<button type="button" aria-pressed="true" style="color:var(--foreground)">派件量 2760 · 同比 +15%<svg viewBox="0 0 80 24" role="img" aria-label="派件量先升后降再回升"><polyline fill="none" stroke="var(--chart-1)" points="0,20 25,6 50,14 80,2"/></svg></button>',
  },
  {
    id: 'classic-step-form-footer', name: '表单向导底部操作条', Demo: StepFormFooter,
    keyboard: 'Tab 到输入框填写必填项，校验通过后用回车激活下一步，支持保存、恢复草稿与返回上一步。',
    colors: [],
    snippet: '<div style="color:var(--foreground)"><output>请填写报告名称</output><button type="button">保存草稿</button><button type="button" disabled>上一步</button><button type="button" disabled>下一步</button></div>',
  },
  {
    id: 'classic-inline-diff-badge', name: '行内变更徽章', Demo: InlineDiffBadge,
    keyboard: 'Tab 到变更行的操作按钮，按 Enter 接受，重复激活可撤销该条变更。',
    colors: [],
    snippet: '<div>每日限额 <del>800 件</del> → <ins style="background:var(--accent);color:var(--accent-foreground)">960 件</ins><button type="button">接受</button></div>',
  },
  {
    id: 'classic-empty-filtered-banner', name: '无结果推荐提示条', Demo: EmptyFilteredBanner,
    keyboard: 'Tab 到推荐词，按 Enter 替换检索词并返回搜索框，清空输入显示全部报告。',
    colors: [],
    snippet: '<div style="background:var(--card);color:var(--card-foreground)"><span role="status">没有匹配的报告</span> 试试 <button type="button">运量</button><button type="button">时效</button></div>',
  },
]

export const wave6ClassicDataComponents: Record<string, { id: string, Demo: FC, codeSnippet: string }> =
  Object.fromEntries(definitions.map(({ id, Demo, snippet }) => [id, { id, Demo, codeSnippet: snippet }]))

const shared = ['foreground', 'muted-foreground', 'card', 'card-foreground', 'border', 'ring',
  'primary', 'primary-foreground', 'accent', 'accent-foreground']

export const wave6ClassicDataMetadata = definitions.map(({ id, name, keyboard, colors, snippet }) => {
  const item = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    showpiece: false as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时取消抽屉滑入和按钮过渡，直接呈现最新状态。' },
    tokensUsed: [...shared, ...colors].map(color => 'semantic.color.' + color),
    compatiblePresets: catalog.presets.map(preset => preset.id),
    snippet,
  }
  // 供预览读取，序列化时只保留 v1 允许的字段。
  return Object.defineProperty(item, 'showpiece', { enumerable: false })
})
