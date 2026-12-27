// 四期热门动效与 AI 组件的注册表元数据。除 showpiece 外，字段与 registry/components-registry.json 一致；
// 注册表 schema 不接受额外字段，接入 JSON 时去掉 showpiece 即可（tier 已表达同一信息）。
export type Wave4PopularMeta = {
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

export const wave4PopularMetadata: Wave4PopularMeta[] = [
  {
    id: 'popular-aurora-banner',
    name: '极光渐变流动横幅',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '极光层对读屏隐藏，加入书架、试读与暂停均为原生按钮，状态由 aria-pressed 与 aria-expanded 表达。',
      reducedMotion: '光带停在起始姿态形成静态极光，流动开关隐藏，文字与操作不变。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.success', 'semantic.color.info', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><span aria-hidden="true" style="background:var(--success)"></span><span aria-hidden="true" style="background:var(--info)"></span><h4>没有太阳的六十天</h4><button type="button" aria-pressed="false" style="background:var(--primary);color:var(--primary-foreground)">加入书架</button></section>'
  },
  {
    id: 'popular-flip-words-hero',
    name: '立体翻转关键词标题',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '关键词与暂停均为原生按钮，手动点选后停止自动切换并播报一次；读屏始终读到包含全部关键词的同一句话。',
      reducedMotion: '不再自动切词，点选后关键词直接替换，暂停按钮隐藏。'
    },
    tokensUsed: ['semantic.color.foreground', 'semantic.color.primary', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<h4 style="color:var(--foreground)">把今天的海，<span style="color:var(--primary)">寄给家人</span></h4><button type="button" aria-pressed="true" style="border-color:var(--primary)">寄给家人</button><button type="button" aria-pressed="false" style="color:var(--muted-foreground)">讲给孩子</button>'
  },
  {
    id: 'popular-spotlight-pricing-card',
    name: '指针聚光灯定价卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '方案与付款周期为原生单选组，方向键切换；键盘聚焦时灯光移到该控件并点亮整圈描边。',
      reducedMotion: '取消跟随灯光与价格淡入，悬停或聚焦时直接点亮整圈描边。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.surface.radius', 'semantic.surface.shadow.md', 'semantic.color.muted-foreground', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<article aria-label="订阅《海岸》" style="background:var(--card);color:var(--card-foreground);border-color:var(--border);border-radius:var(--radius);box-shadow:var(--surface-shadow-md)"><label><input type="radio" name="plan" checked>纸质版</label><p>¥48 <span style="color:var(--muted-foreground)">/ 月</span></p><button type="button" style="background:var(--primary);color:var(--primary-foreground)">订阅纸质版</button></article>'
  },
  {
    id: 'popular-elastic-tabs',
    name: '弹性滑块分段胶囊',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '遵循 tabs 模式：左右方向键循环切换并同步面板，Home 与 End 跳到首尾，Tab 进入面板。',
      reducedMotion: '滑块直接落在选中项上，面板直接替换。'
    },
    tokensUsed: ['semantic.color.muted', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div role="tablist" aria-label="今日潮汐" style="background:var(--muted);border-color:var(--border)"><button type="button" role="tab" aria-selected="true" style="background:var(--primary);color:var(--primary-foreground)">清晨</button><button type="button" role="tab" aria-selected="false" tabindex="-1" style="color:var(--muted-foreground)">正午</button></div>'
  },
  {
    id: 'popular-ai-prompt-enhancer',
    name: 'AI 提示词润色对比卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '风格为原生单选组，方向键即时切换；改动用 ins 与 del 标记并配下划线和删除线，处数由状态文字播报。',
      reducedMotion: '润色结果直接替换，不做淡入，差异标记不变。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.destructive', 'semantic.color.success', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><p><del style="color:var(--destructive)">帮我</del>写一篇灯塔</p><p>写一篇灯塔<ins style="color:var(--success)">守塔人</ins></p><button type="button" style="background:var(--primary);color:var(--primary-foreground)">复制这一版</button></div>'
  },
  {
    id: 'popular-expandable-bento-tile',
    name: '可展开沉浸 Bento 瓷砖',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '每块瓷砖都是带 aria-expanded 的原生按钮，Enter 或空格原地展开，焦点移到收起按钮；Esc 收起并把焦点还给原瓷砖。',
      reducedMotion: '取消底板变形与淡入，详情直接出现和消失。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.surface.radius', 'semantic.surface.shadow.lg', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<button type="button" aria-expanded="true" aria-controls="lamp" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)">灯光</button><div id="lamp" role="region" aria-label="灯光" style="background:var(--card);border-color:var(--primary);border-radius:var(--radius);box-shadow:var(--surface-shadow-lg)"><p style="color:var(--muted-foreground)">每十二秒闪两次</p><button type="button">收起</button></div>'
  },
  {
    id: 'popular-live-pulse-feed',
    name: '实时脉冲动态流',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '暂停、继续与级别筛选均为原生按钮；只播报新到且符合当前筛选的事件，级别同时由图标与文字说明。',
      reducedMotion: '停用推入与脉冲动画，新事件直接出现在最上方，仍可随时暂停。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.destructive', 'semantic.color.warning', 'semantic.color.info'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="港口动态" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)">全部</button><ol><li><span style="color:var(--destructive)">紧急</span>岸桥急停</li><li><span style="color:var(--warning)">注意</span>阵风超过 7 级</li><li><span style="color:var(--info)">日常</span>引航员已登船</li></ol></section>'
  },
  {
    id: 'popular-ai-model-selector',
    name: 'AI 模型切换器',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '模型为原生单选组，方向键直接切换；能力条使用 meter 角色，朗读具体能力以及与推荐款的高低关系。',
      reducedMotion: '能力条直接变为目标长度，不做伸缩。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.secondary', 'semantic.color.secondary-foreground', 'semantic.color.muted', 'semantic.color.primary'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<fieldset style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><label><input type="radio" name="model" checked>近海<span style="background:var(--secondary);color:var(--secondary-foreground)">推荐</span></label></fieldset><div role="meter" aria-label="速度" aria-valuenow="72" style="background:var(--muted)"><span style="background:var(--primary)"></span></div>'
  }
]
