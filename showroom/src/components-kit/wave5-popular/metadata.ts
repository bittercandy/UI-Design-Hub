// 五期热门动效与 AI 组件的注册表元数据。除 showpiece 外，字段与 registry/components-registry.json 一致；
// 注册表 schema 不接受额外字段，接入 JSON 时去掉 showpiece 即可（tier 已表达同一信息）。
export type Wave5PopularMeta = {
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

export const wave5PopularMetadata: Wave5PopularMeta[] = [
  {
    id: 'popular-parallax-tilt-gallery',
    name: '视差微倾作品画廊',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '每幅作品都是带 aria-pressed 的原生按钮；键盘聚焦时该画框放大描边、其余画面退暗，选中后播报作品说明。',
      reducedMotion: '取消倾斜、视差与放大，画面平放；聚焦仍以描边和退暗区分。'
    },
    tokensUsed: ['semantic.color.foreground', 'semantic.color.ring', 'semantic.color.secondary', 'semantic.color.primary', 'semantic.color.border', 'semantic.surface.radius', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<button type="button" aria-pressed="true" style="color:var(--foreground);outline-color:var(--ring)"><span aria-hidden="true" style="background:var(--secondary);color:var(--primary);border-color:var(--border);border-radius:var(--radius)"></span>夜班</button><p style="color:var(--muted-foreground)">北礁灯塔，凌晨三点</p>'
  },
  {
    id: 'popular-command-spotlight-chip',
    name: '快捷 AI 指令胶囊条',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '胶囊为原生按钮，按下即填入指令并执行，输入框回车可执行自写指令；执行中可停止，进度与结果由状态区播报。',
      reducedMotion: '扫光停在胶囊正中、进度线直接画满，执行与完成由图标和文字区分。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.input', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div role="group" aria-label="快捷指令" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><button type="button" style="border-color:var(--primary)">提炼要点</button><button type="button" style="border-color:var(--input)">查错别字</button></div><p role="status" style="color:var(--muted-foreground)">正在提炼要点…</p>'
  },
  {
    id: 'popular-holographic-id-card',
    name: '全息光泽读者证',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '翻面为原生按钮并播报另一面内容；背对读者的一面设为 inert，读屏与 Tab 都不会进入。箔片对读屏隐藏。',
      reducedMotion: '箔片停在居中的静态色带，不随指针折射；翻面直接换到另一面。'
    },
    tokensUsed: ['semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.border', 'semantic.surface.radius', 'semantic.surface.shadow.lg', 'semantic.color.chart-1', 'semantic.color.chart-2', 'semantic.color.chart-3'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<article aria-label="读者证，正面" style="background:var(--primary);color:var(--primary-foreground);border-color:var(--border);border-radius:var(--radius);box-shadow:var(--surface-shadow-lg)"><span aria-hidden="true" style="background:var(--chart-1)"></span><span aria-hidden="true" style="background:var(--chart-2)"></span><span aria-hidden="true" style="background:var(--chart-3)"></span><p>沈渡</p></article><button type="button">看背面权益</button>'
  },
  {
    id: 'popular-text-reveal-mask',
    name: '逐词遮罩显现标题卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '进度为原生滑块，方向键逐格调整并朗读已显现词数；重播可随时停下。读屏始终读到完整标题。',
      reducedMotion: '重播直接给出完整标题，拖动滑块时各词立即到位。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<article style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><h4>海不说话</h4><button type="button" style="background:var(--primary);color:var(--primary-foreground)">重播</button><label style="color:var(--muted-foreground)">进度<input type="range" min="0" max="100" value="100"></label></article>'
  },
  {
    id: 'popular-ai-reasoning-accordion',
    name: 'AI 深度思考折叠流',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '整体与每一步都是带 aria-expanded 的原生按钮；把握程度以文字加百分比表达，标出结论使用 mark 元素与 aria-pressed。',
      reducedMotion: '箭头直接换向，步骤内容与高亮底色立即出现。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.muted-foreground', 'semantic.color.success', 'semantic.color.warning', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="思考过程" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><button type="button" aria-expanded="true" style="color:var(--muted-foreground)">想了 8.5 秒</button><p>查潮汐表 <span style="border-color:var(--success)">很有把握 98%</span></p><p>估算路上时间 <span style="border-color:var(--warning)">建议核实 64%</span></p><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)">标出结论</button></section>'
  },
  {
    id: 'popular-liquid-glass-pill-nav',
    name: '液态磨砂胶囊导航',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '整条导航占一个 Tab 位，左右方向键循环漫游，Home 与 End 到首尾，Enter 或空格切换；当前页用 aria-current 标记，徽标朗读未读条数。',
      reducedMotion: '液滴直接落在当前页，页面内容直接替换，磨砂底与徽标不变。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.surface.shadow.lg', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.destructive', 'semantic.color.destructive-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<nav aria-label="主导航" style="background:var(--card);color:var(--card-foreground);box-shadow:var(--surface-shadow-lg)"><button type="button" aria-current="page" style="background:var(--primary);color:var(--primary-foreground)">首页</button><button type="button" tabindex="-1">消息<span style="background:var(--destructive);color:var(--destructive-foreground)">3</span></button></nav>'
  },
  {
    id: 'popular-confetti-milestone-badge',
    name: '里程碑达成庆祝徽章',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '记录与再次庆祝是同一个原生按钮，达成结果由状态文字播报；粒子与刻度盘对读屏隐藏。',
      reducedMotion: '粒子不飞散，直接停在散开位置成为一张静帧，并附文字说明。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.success', 'semantic.color.warning', 'semantic.color.info', 'semantic.color.muted-foreground', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><span aria-hidden="true" style="background:var(--success)"></span><span aria-hidden="true" style="background:var(--warning)"></span><span aria-hidden="true" style="background:var(--info)"></span><p role="status" style="color:var(--muted-foreground)">已获得“满月观潮人”徽章</p><button type="button" style="background:var(--primary);color:var(--primary-foreground)">再庆祝一次</button></div>'
  },
  {
    id: 'popular-ai-canvas-toolbar',
    name: 'AI 协同画布工具栏',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '遵循 toolbar 模式，左右方向键移动；焦点在组件内时按 V、C、G、Z 切换工具，画布内容均为原生按钮，操作提示由状态文字播报。',
      reducedMotion: '缩放与换版直接到位，生成中以静止的半透明底色和文字表示。'
    },
    tokensUsed: ['semantic.color.popover', 'semantic.color.popover-foreground', 'semantic.color.border', 'semantic.surface.shadow.lg', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div role="toolbar" aria-label="画布工具" style="background:var(--popover);color:var(--popover-foreground);border-color:var(--border);box-shadow:var(--surface-shadow-lg)"><button type="button" aria-pressed="true" aria-keyshortcuts="V" style="background:var(--primary);color:var(--primary-foreground)">选择</button><button type="button" aria-pressed="false" aria-keyshortcuts="C" tabindex="-1">批注</button></div>'
  }
]
