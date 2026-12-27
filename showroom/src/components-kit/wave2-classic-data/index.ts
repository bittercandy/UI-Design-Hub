import type { FC } from 'react'
import catalog from '../../generated/catalog.json'
import { AvatarGroup, Timeline, TreeView } from './Activity'
import { AlertBanner, FileDropzone } from './Feedback'
import { ProgressRing, RatingStars, SliderRange } from './Meters'
import './wave2-classic-data.css'

const definitions = [
  {
    id: 'classic-timeline', name: '动态时间轴', Demo: Timeline,
    keyboard: 'Tab 聚焦状态和类型，方向键筛选，结果数实时播报。',
    colors: ['primary', 'warning', 'border', 'muted-foreground'],
    snippet: '<ol aria-label="今日动态" style="border-inline-start:solid var(--border)"><li><time style="color:var(--muted-foreground)">16:40</time> 提交封面终稿</li><li><time>15:20</time> 上传海岸组图</li></ol>',
  },
  {
    id: 'classic-tree-view', name: '文件树', Demo: TreeView,
    keyboard: '上下移动，左右展开折叠或进出分支，Home 和 End 跳转，空格选中，Enter 激活。',
    colors: ['primary', 'primary-foreground', 'accent', 'accent-foreground', 'border'],
    snippet: '<ul role="tree" aria-label="编辑部文件" style="color:var(--foreground)"><li role="treeitem" tabindex="0" aria-expanded="true" aria-label="春季特刊">春季特刊<ul role="group"><li role="treeitem" tabindex="-1">目录.md</li></ul></li></ul>',
  },
  {
    id: 'classic-progress-ring', name: '线性、分段与环形进度', Demo: ProgressRing,
    keyboard: '方向键调节百分比，Home 和 End 直达两端，三种进度同步更新。',
    colors: ['primary', 'muted'],
    snippet: '<label>特刊导出 <progress max="100" value="68" style="accent-color:var(--primary)">68%</progress></label>',
  },
  {
    id: 'classic-avatar-group', name: '头像栈与状态徽章', Demo: AvatarGroup,
    keyboard: 'Tab 依次聚焦成员和溢出计数，Enter 或空格查看状态、展开或收起。',
    colors: ['primary', 'primary-foreground', 'success', 'warning', 'card'],
    snippet: '<div role="group" aria-label="协作成员"><span style="color:var(--foreground)">林一 · 在线</span> <span>周言 · 忙碌</span> <details><summary>+2</summary>陈禾、苏雨</details></div>',
  },
  {
    id: 'classic-slider-range', name: '双端点区间滑块', Demo: SliderRange,
    keyboard: 'Tab 分别聚焦步长、下限和上限，方向键微调，Home 和 End 移至允许边界。',
    colors: ['primary', 'muted', 'card'],
    snippet: '<fieldset style="accent-color:var(--primary)"><legend>选取范围</legend><label>下限<input type="range" min="0" max="100" step="5" value="20"></label><label>上限<input type="range" min="0" max="100" step="5" value="80"></label></fieldset>',
  },
  {
    id: 'classic-file-dropzone', name: '文件拖放与上传队列', Demo: FileDropzone,
    keyboard: 'Tab 聚焦文件选择、模拟添加、重试和移除，Enter 或空格执行。',
    colors: ['primary', 'border', 'accent', 'muted-foreground'],
    snippet: '<label style="color:var(--foreground)">添加文件<input type="file" multiple></label><ul aria-label="上传队列"><li>封面.pdf · 已完成</li></ul>',
  },
  {
    id: 'classic-rating-stars', name: '星级与半星评分', Demo: RatingStars,
    keyboard: 'Tab 进入单选组，方向键按半星调整，Home 和 End 选择最低或最高分。',
    colors: ['primary', 'muted-foreground'],
    snippet: '<label>阅读体验 <input type="range" min="0.5" max="5" step="0.5" value="3.5" style="accent-color:var(--primary)"> 星</label>',
  },
  {
    id: 'classic-alert-banner', name: '公告横幅与内联提示', Demo: AlertBanner,
    keyboard: 'Tab 聚焦类型、重置或关闭，Enter 或空格激活，关闭后聚焦重置。',
    colors: ['info', 'success', 'warning', 'destructive', 'card', 'card-foreground'],
    snippet: '<aside role="status" style="border-inline-start:solid var(--info);background:var(--card);color:var(--card-foreground)"><strong>春季特刊正在校对</strong><p>可在预览中添加批注。</p></aside>',
  },
]

export const wave2ClassicDataComponents: Record<string, { id: string, Demo: FC, codeSnippet: string }> =
  Object.fromEntries(definitions.map(({ id, Demo, snippet }) => [id, { id, Demo, codeSnippet: snippet }]))

export const wave2ClassicDataMetadata = definitions.map(({ id, name, keyboard, colors, snippet }) => {
  const item = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    showpiece: false as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时直接呈现新状态，保留焦点轮廓和文字反馈。' },
    tokensUsed: [...new Set(['foreground', 'ring', ...colors])].map(color => 'semantic.color.' + color),
    compatiblePresets: catalog.presets.map(preset => preset.id),
    snippet,
  }
  // v1 注册表只接受 tier；包内保留 showpiece 读接口，导出 JSON 时不增加字段。
  return Object.defineProperty(item, 'showpiece', { enumerable: false })
})
