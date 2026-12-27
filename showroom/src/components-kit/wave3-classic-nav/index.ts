import type { FC } from 'react'
import catalog from '../../generated/catalog.json'
import { DescriptionList, EmptyState, MetricStatCard, SkeletonPack } from './Summary'
import { NotificationCenter, ResizableSplit } from './Panels'
import { CalendarHeatmap, CodeDiffViewer } from './Views'
import './wave3-classic-nav.css'

const definitions = [
  {
    id: 'classic-empty-state', name: '空状态与无结果', Demo: EmptyState,
    keyboard: 'Tab 聚焦新建稿件和重置筛选，Enter 或空格执行。',
    colors: ['muted'],
    snippet: '<section style="color:var(--foreground)"><h3>没有找到稿件</h3><button type="button" style="background:var(--primary);color:var(--primary-foreground)">新建稿件</button><button type="reset">重置筛选</button></section>',
  },
  {
    id: 'classic-skeleton-pack', name: '多形态骨架屏', Demo: SkeletonPack,
    keyboard: 'Tab 依次聚焦文章、表格和卡片，Enter 或空格切换骨架。',
    colors: [],
    snippet: '<div role="status">正在加载文章…</div><article aria-busy="true"><p aria-hidden="true" style="background:var(--muted-foreground)">&nbsp;</p></article>',
  },
  {
    id: 'classic-metric-stat-card', name: '关键指标卡', Demo: MetricStatCard,
    keyboard: 'Tab 聚焦密度选项，Enter 或空格切换紧凑和宽松间距。',
    colors: ['success', 'success-foreground', 'muted'],
    snippet: '<article style="color:var(--card-foreground);background:var(--card)"><h3>月度订阅人数</h3><strong>12,600</strong> 同比 +12.5%<meter min="0" max="12600" value="11200" aria-label="去年同期订阅人数"></meter></article>',
  },
  {
    id: 'classic-description-list', name: '详情描述列表', Demo: DescriptionList,
    keyboard: 'Tab 聚焦布局、字段复制和展开按钮，Enter 或空格执行，复制结果实时播报。',
    colors: [],
    snippet: '<dl style="color:var(--foreground)"><dt style="color:var(--muted-foreground)">刊号</dt><dd>COAST-026</dd><dt>负责人</dt><dd>林一</dd></dl>',
  },
  {
    id: 'classic-notification-center', name: '通知中心', Demo: NotificationCenter,
    keyboard: 'Tab 聚焦通知、筛选与已读操作，Enter 或空格执行，Escape 关闭并返回触发按钮。',
    colors: ['popover', 'popover-foreground'],
    snippet: '<details style="background:var(--popover);color:var(--popover-foreground)"><summary>通知中心 · 1 未读</summary><p>林一提交了封面终稿</p><button type="button">标为已读</button></details>',
  },
  {
    id: 'classic-resizable-split', name: '可调宽分隔面板', Demo: ResizableSplit,
    keyboard: 'Tab 聚焦分隔线，左右方向键每次调节 5%，Home / End 到达边界，Enter 复位。',
    colors: ['muted'],
    snippet: '<div style="display:flex;color:var(--foreground)"><aside>目录</aside><div role="separator" aria-orientation="vertical" style="border-inline-start:solid var(--border)"></div><article>夜航</article></div>',
  },
  {
    id: 'classic-calendar-heatmap', name: '活跃度热力图', Demo: CalendarHeatmap,
    keyboard: 'Tab 进入网格，上下方向键切换同周日期，左右跨周，Home / End 到首末周。',
    colors: ['muted'],
    snippet: '<button type="button" aria-label="1月5日，1 次编辑" style="background:var(--primary);color:var(--primary-foreground)">5</button><output>1月5日，1 次编辑</output>',
  },
  {
    id: 'classic-code-diff-viewer', name: '代码对比视图', Demo: CodeDiffViewer,
    keyboard: 'Tab 聚焦 Unified 或 Split，Enter 或空格切换，聚焦表格区域后用方向键滚动。',
    colors: ['muted', 'destructive', 'success'],
    snippet: '<pre style="color:var(--foreground)"><del>3 − pages: 48</del>\n<ins>3 + pages: 64</ins></pre>',
  },
]

export const wave3ClassicNavComponents: Record<string, { id: string, Demo: FC, codeSnippet: string }> =
  Object.fromEntries(definitions.map(({ id, Demo, snippet }) => [id, { id, Demo, codeSnippet: snippet }]))

const shared = ['foreground', 'muted-foreground', 'card', 'card-foreground', 'border', 'ring',
  'primary', 'primary-foreground', 'accent', 'accent-foreground']

export const wave3ClassicNavMetadata = definitions.map(({ id, name, keyboard, colors, snippet }) => {
  const item = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    showpiece: false as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时骨架保持静态，所有操作直接呈现结果和焦点提示。' },
    tokensUsed: [...shared, ...colors].map(color => 'semantic.color.' + color),
    compatiblePresets: catalog.presets.map(preset => preset.id),
    snippet,
  }
  // 延续 Wave 2 读接口，序列化时只保留 v1 允许的字段。
  return Object.defineProperty(item, 'showpiece', { enumerable: false })
})
