// 二期热门动效的注册表元数据。除 showpiece 外，字段与 registry/components-registry.json 一致；
// 注册表 schema 不接受额外字段，接入 JSON 时去掉 showpiece 即可（tier 已表达同一信息）。
export type Wave2PopularMeta = {
  id: string
  name: string
  kind: 'component'
  category: 'popular-motion'
  tier: 'standard' | 'showpiece'
  showpiece: boolean
  a11y: { keyboard: string; reducedMotion: string }
  tokensUsed: string[]
  compatiblePresets: string[]
  snippet: string
}

const ALL_PRESETS = [
  'GOV-01', 'PRO-02', 'PRO-03', 'READ-04', 'READ-05', 'READ-06', 'DESK-07', 'DESK-08', 'CRE-09', 'CRE-10',
  'DATA-11', 'DATA-12', 'A11Y-13', 'MOB-14', 'PRO-15', 'EDIT-16', 'FIN-17', 'SHOP-18', 'EDU-19', 'MED-20'
]

export const wave2PopularMetadata: Wave2PopularMeta[] = [
  {
    id: 'popular-animated-beam',
    name: '节点流光连线',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '流向按钮与暂停按钮均为原生按钮，节点名称按文档顺序读出，连线对读屏隐藏。',
      reducedMotion: '停用流光，整条连线保持高亮，流向由文字说明。'
    },
    tokensUsed: ['semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.border', 'semantic.color.card', 'semantic.color.card-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<ul aria-label="素材流向" style="color:var(--card-foreground)"><li style="background:var(--card);border-color:var(--border)">稿件库</li><li style="background:var(--primary);color:var(--primary-foreground)">摘要助手</li></ul>'
  },
  {
    id: 'popular-border-beam',
    name: '流光描边卡片',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '流光不承载信息，处理状态由文字播报，Enter 或空格开始与停止。',
      reducedMotion: '停用旋转流光，直接显示点亮的整圈边框。'
    },
    tokensUsed: ['semantic.surface.radius', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.card', 'semantic.color.card-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<article aria-busy="true" style="border-color:var(--border);outline-color:var(--primary);border-radius:var(--radius);background:var(--card);color:var(--card-foreground)"><p role="status">正在校对</p></article>'
  },
  {
    id: 'popular-magnetic-button',
    name: '磁吸按钮',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '原生按钮支持 Enter 和空格激活，键盘聚焦时不产生位移，Esc 可立即复位。',
      reducedMotion: '取消跟随位移，按钮保持原位。'
    },
    tokensUsed: ['semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.surface.radius', 'semantic.base.touch-min'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<button type="button" style="min-height:var(--base-touch-min);border-radius:var(--radius);background:var(--primary);color:var(--primary-foreground)">领取样刊</button>'
  },
  {
    id: 'popular-tilt-card',
    name: '视差倾斜卡片',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '倾斜仅为装饰，全部内容和按钮无须悬停即可读取与操作。',
      reducedMotion: '取消倾斜与图层抬升，保持平面卡片。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.surface.shadow.md'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<article style="background:var(--card);color:var(--card-foreground);box-shadow:var(--surface-shadow-md)"><h4 style="background:var(--primary);color:var(--primary-foreground)">退潮之后</h4><button type="button" aria-pressed="false">加入书架</button></article>'
  },
  {
    id: 'popular-word-rotate',
    name: '文字轮播',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '提供上一位、下一位与暂停按钮，手动切换后停止轮播并播报新句子。',
      reducedMotion: '停止自动轮播与渐显，保留完整文字和手动切换。'
    },
    tokensUsed: ['semantic.color.foreground', 'semantic.color.primary', 'semantic.typo.family.heading'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<p style="font-family:var(--typo-heading);color:var(--foreground)">写给<strong style="color:var(--primary)">夜班护士</strong>的信</p>'
  },
  {
    id: 'popular-dynamic-island',
    name: '灵动岛胶囊',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '形态按钮可用 Tab 访问，Esc 收起并把焦点交还给空闲按钮，逐秒读数不进入播报。',
      reducedMotion: '各形态直接切换到最终尺寸，进度逐秒更新但不过渡。'
    },
    tokensUsed: ['semantic.color.foreground', 'semantic.color.background', 'semantic.color.muted', 'semantic.surface.shadow.md'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div style="background:var(--muted)"><p role="status" style="background:var(--foreground);color:var(--background);box-shadow:var(--surface-shadow-md)">校样计时 4:59</p></div>'
  },
  {
    id: 'popular-sortable-stack',
    name: '可排序卡片栈',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '聚焦手柄后用上下方向键、Home 和 End 移动，也可使用上移与下移按钮，移动后播报新位置。',
      reducedMotion: '卡片直接出现在新位置，不播放滑动。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.muted-foreground', 'semantic.surface.shadow.sm'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<ol aria-label="稿件顺序"><li style="background:var(--card);color:var(--card-foreground);border-color:var(--border);box-shadow:var(--surface-shadow-sm)">潮间带观察笔记 <span style="color:var(--muted-foreground)">自然</span> <button type="button">上移</button> <button type="button">下移</button></li></ol>'
  },
  {
    id: 'popular-ai-citation-diff',
    name: '引用溯源与改写对比',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '角标聚焦即显示来源，Enter 固定，Esc 收起；接受、拒绝和撤销后焦点移到下一组按钮。',
      reducedMotion: '跳过逐字输出，直接显示完整改写。'
    },
    tokensUsed: ['semantic.color.secondary', 'semantic.color.secondary-foreground', 'semantic.color.destructive', 'semantic.color.success', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<p>开店时间为 1985 年<button type="button" aria-label="来源 1" style="background:var(--secondary);color:var(--secondary-foreground)">1</button></p><p><del style="text-decoration-color:var(--destructive)">四十多年</del> <ins style="text-decoration-color:var(--success)">四十一年</ins></p><button type="button" style="background:var(--primary);color:var(--primary-foreground)">接受</button>'
  }
]
