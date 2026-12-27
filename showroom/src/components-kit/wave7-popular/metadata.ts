// 七期热门动效与 AI 组件的注册表元数据。除 showpiece 外，字段与 registry/components-registry.json 一致；
// 注册表 schema 不接受额外字段，接入 JSON 时去掉 showpiece 即可（tier 已表达同一信息）。
export type Wave7PopularMeta = {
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

export const wave7PopularMetadata: Wave7PopularMeta[] = [
  {
    id: 'popular-beam-grid-background',
    name: '网格光束动态背景卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '暂停与继续是同一个原生按钮，焦点不丢失；网格、光束与脉冲全部对读屏隐藏。',
      reducedMotion: '光束停在第一帧，交点保留当时的亮度；暂停按钮隐藏，改为一句说明。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.chart-2', 'semantic.color.input'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="山脊气象站" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><svg aria-hidden="true" viewBox="0 0 120 40"><path d="M0 20H120M60 0V40" stroke="var(--border)"/><path d="M20 20H60" stroke="var(--primary)"/><path d="M60 0V14" stroke="var(--chart-2)"/><circle cx="60" cy="20" r="4" fill="var(--card)" stroke="var(--primary)"/></svg><h4>六座气象站守着整条山脊</h4><button type="button" style="border-color:var(--input)">暂停光束</button></section>'
  },
  {
    id: 'popular-kinetic-marquee-tags',
    name: '错速双轨标签流',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '标签是带 aria-pressed 的原生按钮，键盘聚焦时轨道停下并把标签带进可见范围；衔接用的副本对读屏与 Tab 隐藏，筛选结果由状态文字播报。',
      reducedMotion: '轨道停住并换行，全部标签一次可见，筛选照常可用；暂停按钮隐藏。'
    },
    tokensUsed: ['semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.input', 'semantic.color.foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div role="group" aria-label="条件"><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)">有补给</button><button type="button" aria-pressed="false" style="background:var(--card);color:var(--card-foreground);border-color:var(--input)">可带狗</button></div><p role="status" style="color:var(--foreground)">4 条路线符合：有补给</p>'
  },
  {
    id: 'popular-3d-flip-product-card',
    name: '3D 翻转规格展示卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '翻转由卡片下方的原生按钮控制，回车或空格切换且焦点不动；背对的一面设为 inert，读屏只会遇到朝前的一面。',
      reducedMotion: '不做旋转，两面原地直接互换，指针停在终点。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.surface.radius', 'semantic.color.foreground', 'semantic.color.background', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<article aria-label="云脊 C3 指北针"><div style="background:var(--card);color:var(--card-foreground);border-color:var(--border);border-radius:var(--radius)"><h4>云脊 C3 指北针</h4><p>268 元</p></div><div hidden style="background:var(--foreground);color:var(--background)"><dl><dt>重量</dt><dd>46 克</dd></dl></div><button type="button" style="background:var(--primary);color:var(--primary-foreground)">翻到背面看规格</button></article>'
  },
  {
    id: 'popular-ai-context-pill-bar',
    name: 'AI 上下文引用胶囊栏',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '预览、移除与添加都是原生按钮，预览用 aria-expanded 标记；移除后焦点落到相邻胶囊，占用量由 meter 与状态文字给出。',
      reducedMotion: '胶囊直接出现，占比条一步到位，预览内容直接替换。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.secondary', 'semantic.color.secondary-foreground', 'semantic.color.input', 'semantic.color.muted', 'semantic.color.chart-1'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="提问时引用的资料" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><span style="background:var(--secondary);color:var(--secondary-foreground);border-color:var(--input)">云脊两日路书.md<button type="button" aria-label="移除 云脊两日路书.md">×</button></span><div role="meter" aria-label="上下文占用" aria-valuemin="0" aria-valuemax="24000" aria-valuenow="8400" style="background:var(--muted)"><span style="display:block;width:35%;background:var(--chart-1)">&nbsp;</span></div></section>'
  },
  {
    id: 'popular-morph-status-pill',
    name: '形态渐变状态胶囊',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '胶囊本身是原生按钮，回车依次开始、取消或从断点继续；读屏只在阶段变化时收到一句，进度跳动不打断。',
      reducedMotion: '胶囊宽度、图标与文字直接替换，进度数字照常更新。'
    },
    tokensUsed: ['semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.base.touch-min', 'semantic.color.success', 'semantic.color.success-foreground', 'semantic.color.destructive', 'semantic.color.destructive-foreground', 'semantic.color.card-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<button type="button" style="background:var(--primary);color:var(--primary-foreground);border-radius:var(--base-touch-min);min-height:var(--base-touch-min)">下载离线地图</button><button type="button" style="background:var(--success);color:var(--success-foreground)">可离线使用</button><button type="button" style="background:var(--destructive);color:var(--destructive-foreground)">信号中断，点按从断点继续</button><p role="status" style="color:var(--card-foreground)">云脊全段地图，共 420 MB</p>'
  },
  {
    id: 'popular-cursor-spotlight-list',
    name: '聚光灯交互式特性列表',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '每行都是原生按钮，聚焦即联动详情，上下方向键循环移动，Home 与 End 到首尾；当前行用 aria-current 标记，详情由状态区播报。',
      reducedMotion: '高亮底板与光圈直接落在当前条目，说明文字直接替换。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.muted', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><ul><li><button type="button" aria-current="true" style="background:var(--primary);color:var(--primary-foreground)">营地</button></li><li><button type="button" aria-current="false">水源</button></li></ul><div aria-hidden="true" style="background:var(--muted);color:var(--muted-foreground)"><svg viewBox="0 0 80 60"><circle cx="40" cy="30" r="18" fill="var(--card)" stroke="var(--primary)"/></svg></div><p role="status">风车草甸可以搭十二顶帐篷。</p></section>'
  },
  {
    id: 'popular-ai-multi-agent-status',
    name: '多 Agent 协同状态卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '泳道遵循纵向 tabs 模式，整组占一个 Tab 位，上下方向键切换日志；读屏只在有 Agent 完工时收到一句。',
      reducedMotion: '进度按拍直接到位，日志照常逐条出现，不做滑入。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.secondary', 'semantic.color.secondary-foreground', 'semantic.color.primary', 'semantic.color.success', 'semantic.color.muted', 'semantic.color.foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="多 Agent 协同状态" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><div role="tablist" aria-label="选择 Agent" aria-orientation="vertical"><button type="button" role="tab" aria-selected="true" style="background:var(--secondary);color:var(--secondary-foreground);border-color:var(--primary)">检索，73%</button><button type="button" role="tab" aria-selected="false" tabindex="-1">规划，完成<span aria-hidden="true" style="background:var(--success)">&nbsp;</span></button></div><p style="background:var(--muted);color:var(--foreground)">护林站电话已核对</p></section>'
  },
  {
    id: 'popular-pull-quote-reveal',
    name: '杂志级引用高亮卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '上一句、下一句、复制与作者切换都是原生按钮；读屏先得到完整引文，再由状态文字读出当前句，复制结果另行播报。',
      reducedMotion: '当前句直接以正文色显示，署名直接替换，不逐字点亮。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.typo.family.heading', 'semantic.color.muted-foreground', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<figure style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><blockquote style="font-family:var(--typo-heading)">雾上来的时候不要赶路。<span style="color:var(--muted-foreground)">先听水声，再看树干哪一面长了苔。</span></blockquote><figcaption>沈砚秋</figcaption><button type="button" style="background:var(--primary);color:var(--primary-foreground)">复制引用</button></figure>'
  }
]
