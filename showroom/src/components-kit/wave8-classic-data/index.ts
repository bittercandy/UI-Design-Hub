import type { FC } from 'react'
import catalog from '../../generated/catalog.json'
import { ExpandableRowTable, TimelineMilestoneFeed, ComparisonMatrixCard, TreeCheckboxSelector } from './Records'
import { KpiDeltaTickerRow, FunnelStageBars, ResourceQuotaMeters } from './Insights'
import { LogStreamViewer } from './LogStream'
import './wave8-classic-data.css'

const tones = (...names: string[]) => names.flatMap(name => [name, name + '-foreground'])
const definitions = [
  {
    id: 'classic-expandable-row-table', name: '可展开子行数据表', Demo: ExpandableRowTable,
    keyboard: 'Tab 定位书名，Enter 或空格开合该行详情，也可全部展开或收起。',
    colors: [],
    snippet: '<table style="color:var(--foreground)"><tbody><tr><th scope="row"><button type="button" aria-expanded="true" aria-controls="print-detail">沿岸手记</button></th><td>800 册</td></tr><tr id="print-detail"><td colspan="2">锁线精装，附折页地图。</td></tr></tbody></table>',
  },
  {
    id: 'classic-kpi-delta-ticker-row', name: '多指标环比看板行', Demo: KpiDeltaTickerRow,
    keyboard: 'Tab 定位周期，用 Enter 或空格切换本周与本月，读取达标摘要。',
    colors: tones('success', 'destructive'),
    snippet: '<button type="button" aria-pressed="true">本周</button><dl><dt>试读</dt><dd>1260 人 <b style="background:var(--success);color:var(--success-foreground)">+5.0%</b></dd></dl><output>已达标</output>',
  },
  {
    id: 'classic-log-stream-viewer', name: '实时日志流查看器', Demo: LogStreamViewer,
    keyboard: 'Tab 定位暂停、恢复、复制与搜索框，方向键选择日志级别或滚动日志。',
    colors: tones('info', 'warning', 'destructive'),
    snippet: '<button type="button">暂停追加</button><input type="search" aria-label="搜索日志"><div role="log" tabindex="0" aria-label="发布日志" style="color:var(--foreground)">0001 INFO 导入书目完成</div>',
  },
  {
    id: 'classic-timeline-milestone-feed', name: '里程碑事件时间线', Demo: TimelineMilestoneFeed,
    keyboard: 'Tab 定位筛选器，方向键切换状态，Enter 或空格展开节点详情。',
    colors: [],
    snippet: '<ol style="color:var(--foreground)"><li><time datetime="03-12">03-12</time><details><summary>封面定稿 · 关键节点</summary>已确认授权。</details></li></ol>',
  },
  {
    id: 'classic-funnel-stage-bars', name: '转化漏斗阶段条', Demo: FunnelStageBars,
    keyboard: 'Tab 定位阶段，Enter 或空格查看来源或流失原因。',
    colors: [],
    snippet: '<button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)">试读 1440 人 · 转化 60% · 流失 40%</button><output>未打开样章 720 人，加载中退出 240 人</output>',
  },
  {
    id: 'classic-resource-quota-meters', name: '多资源配额水位组', Demo: ResourceQuotaMeters,
    keyboard: 'Tab 定位扩容建议，Enter 或空格切换建议与告警阈值。',
    colors: tones('success', 'warning', 'destructive'),
    snippet: '<label style="color:var(--foreground)">存储 <meter min="0" max="100" low="80" high="95" optimum="0" value="84">84%</meter> 84% · 预警</label><button type="button" aria-pressed="false">扩容建议</button>',
  },
  {
    id: 'classic-comparison-matrix-card', name: '方案能力对比矩阵卡', Demo: ComparisonMatrixCard,
    keyboard: 'Tab 定位仅看差异，空格切换筛选，Enter 或空格开合分类。',
    colors: [],
    snippet: '<label><input type="checkbox">仅看差异</label><table><thead><tr><th scope="col">能力</th><th scope="col" style="background:var(--accent);color:var(--accent-foreground)">工作室 · 推荐</th></tr></thead><tbody><tr><th scope="row">编辑席位</th><td>8</td></tr></tbody></table>',
  },
  {
    id: 'classic-tree-checkbox-selector', name: '级联复选树选择器', Demo: TreeCheckboxSelector,
    keyboard: 'Tab 移动到父子复选框，空格级联选择，Enter 激活展开或收起按钮。',
    colors: [],
    snippet: '<ul style="color:var(--foreground)"><li><label><input type="checkbox" checked>图版</label><ul><li><label><input type="checkbox" checked>航线图</label></li></ul></li></ul><output>已选 1 项</output>',
  },
]

export const wave8ClassicDataComponents: Record<string, { id: string, Demo: FC, codeSnippet: string }> =
  Object.fromEntries(definitions.map(({ id, Demo, snippet }) => [id, { id, Demo, codeSnippet: snippet }]))

const shared = ['foreground', 'muted', 'muted-foreground', 'card', 'card-foreground', 'border', 'ring',
  'primary', 'primary-foreground', 'accent', 'accent-foreground']

export const wave8ClassicDataMetadata = definitions.map(({ id, name, keyboard, colors, snippet }) => {
  const item = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    showpiece: false as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时关闭控件过渡，直接显示状态变化。' },
    tokensUsed: [...shared, ...colors].map(color => 'semantic.color.' + color),
    compatiblePresets: catalog.presets.map(preset => preset.id),
    snippet,
  }
  return Object.defineProperty(item, 'showpiece', { enumerable: false })
})
