// 八期热门动效与 AI 组件的注册表元数据。除 showpiece 外，字段与 registry/components-registry.json 一致；
// 注册表 schema 不接受额外字段，接入 JSON 时去掉 showpiece 即可（tier 已表达同一信息）。
export type Wave8PopularMeta = {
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

export const wave8PopularMetadata: Wave8PopularMeta[] = [
  {
    id: 'popular-magnetic-cursor-cards',
    name: '磁吸光标感应卡片组',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '每张卡片都是带 aria-pressed 的原生按钮，Tab 聚焦时准星同样吸附过去；准星对读屏隐藏，合计由状态文字播报。',
      reducedMotion: '准星直接落在目标卡片上，不跟随指针，卡片内容也不倾斜；选择照常可用。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.surface.radius', 'semantic.color.foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="给这趟夜车加点什么" style="color:var(--foreground)"><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground);border-radius:var(--radius)">静音包厢，免费</button><button type="button" aria-pressed="false" style="background:var(--card);color:var(--card-foreground);border-color:var(--border);border-radius:var(--radius)">餐车宵夜，28 元</button><p role="status">已加 1 项，共 0 元</p></section>'
  },
  {
    id: 'popular-scroll-story-stepper',
    name: '滚动叙事进度步进器',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '滚动区可聚焦，方向键与翻页键原生滚动；每一站也是原生按钮，回车直达，当前站用 aria-current 标记并由状态文字播报。',
      reducedMotion: '窗景与进度按站直接切换，点站名时瞬间到位，不做平滑滚动。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.muted', 'semantic.color.foreground', 'semantic.color.primary', 'semantic.color.input', 'semantic.color.overlay', 'semantic.color.chart-5'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="一夜五站" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><svg aria-hidden="true" viewBox="0 0 120 30" style="background:var(--muted);color:var(--foreground)"><path d="M0 0H60V26H0Z" fill="var(--overlay)"/><path d="M0 26H120" stroke="currentColor"/><circle cx="96" cy="10" r="6" fill="var(--chart-5)"/></svg><nav aria-label="跳到某一站"><ol><li><button type="button" aria-current="step"><span aria-hidden="true" style="background:var(--primary)">&nbsp;</span>澄江 21:40</button></li><li><button type="button"><span aria-hidden="true" style="border-color:var(--input)">&nbsp;</span>白渡桥 23:15</button></li></ol></nav><div role="region" aria-label="沿途故事" tabindex="0"><h4>关门，发车</h4><p>站台的灯一盏盏往后退。</p></div></section>'
  },
  {
    id: 'popular-chromatic-border-cta',
    name: '流光棱边行动按钮',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '原生按钮，回车或空格触发，键盘聚焦与悬停得到同样的流光；办理中与完成后用 aria-disabled 保住焦点，进展由状态文字播报。',
      reducedMotion: '色轮停住，棱边保留静态六色；文案与完成色直接替换。'
    },
    tokensUsed: ['semantic.color.foreground', 'semantic.color.background', 'semantic.surface.radius', 'semantic.base.touch-min', 'semantic.color.chart-1', 'semantic.color.chart-2', 'semantic.color.chart-3', 'semantic.color.success'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<button type="button" style="display:grid;grid-template-columns:repeat(3,1fr);padding:4px;border-radius:var(--radius)"><span aria-hidden="true" style="background:var(--chart-1)">&nbsp;</span><span aria-hidden="true" style="background:var(--chart-2)">&nbsp;</span><span aria-hidden="true" style="background:var(--chart-3)">&nbsp;</span><span style="grid-column:1/-1;min-height:var(--base-touch-min);background:var(--foreground);color:var(--background)">锁定这张下铺</span></button><p role="status" style="color:var(--foreground)"><span aria-hidden="true" style="background:var(--success)">&nbsp;</span>已为你留好</p>'
  },
  {
    id: 'popular-ai-structured-output-card',
    name: 'AI 结构化输出折叠卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '折叠用 aria-expanded 标记；视图遵循 tabs 模式，左右方向键切换；每个字段都有独立的复制按钮，聚焦时点亮原文出处，复制成败由状态文字播报。',
      reducedMotion: '视图与图标直接替换，折叠箭头直接翻面。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.muted', 'semantic.color.foreground', 'semantic.color.input', 'semantic.typo.family.mono'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="从短信整理出的行程" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><p>您已购 <mark style="background:var(--primary);color:var(--primary-foreground)">N27</mark> 次夜车</p><div role="tablist" aria-label="查看方式"><button type="button" role="tab" aria-selected="false" tabindex="-1">表格</button><button type="button" role="tab" aria-selected="true">JSON</button></div><pre style="background:var(--muted);color:var(--foreground);font-family:var(--typo-mono)">{ "train": "N27" }</pre><button type="button" aria-label="复制车次" style="border-color:var(--input)">复制</button></section>'
  },
  {
    id: 'popular-kinetic-counter-odometer',
    name: '机械翻页数字里程表',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '场景与增加里程都是原生按钮，当前场景用 aria-pressed 标记；滚筒对读屏隐藏，停稳后的数值由状态文字给出。',
      reducedMotion: '滚筒不转，数字直接到位。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.foreground', 'semantic.color.background', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.muted', 'semantic.typo.family.numeric'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="机车里程" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><div role="group" aria-label="里程范围" style="background:var(--muted)"><button type="button" aria-pressed="true">本趟</button></div><p aria-hidden="true" style="font-family:var(--typo-numeric)"><span style="background:var(--foreground);color:var(--background)">612</span><span style="background:var(--primary);color:var(--primary-foreground)">4</span></p><p role="status">本趟 612.4 公里</p></section>'
  },
  {
    id: 'popular-spotlight-feature-matrix',
    name: '聚光灯特性对比矩阵',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '原生表格，行列标题完整；表头是带 aria-pressed 的按钮，左右方向键循环切换高亮列，Home 与 End 到首尾，建议由状态区播报。',
      reducedMotion: '灯直接照在当前列，不转头、不留光斑，建议文字直接替换。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.input', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="夜车铺位对比" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><span aria-hidden="true" style="background:var(--muted-foreground)">&nbsp;</span><table><thead><tr><td></td><th scope="col"><button type="button" aria-pressed="false" style="border-color:var(--input)">硬卧</button></th><th scope="col"><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)">软卧</button></th></tr></thead><tbody><tr><th scope="row">床宽</th><td>60 厘米</td><td>70 厘米</td></tr></tbody></table></section>'
  },
  {
    id: 'popular-ai-source-grounding-bar',
    name: 'AI 溯源引用核验条',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '角标与核验段都是带 aria-expanded 的原生按钮，核验段之间可用左右方向键移动；Esc 收起出处并把焦点还给打开它的按钮。可信度同时用图标与文字表达。',
      reducedMotion: '出处直接出现，核验段不下沉，图标直接替换。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.success', 'semantic.color.success-foreground', 'semantic.color.warning', 'semantic.color.warning-foreground', 'semantic.color.destructive', 'semantic.color.destructive-foreground', 'semantic.color.muted', 'semantic.color.foreground', 'semantic.color.primary'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="回答与出处核验" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><p>折叠自行车可以带上夜车。<button type="button" aria-label="出处 1，有据" style="background:var(--success);color:var(--success-foreground)">1</button></p><p>每节车厢最多放两辆。<button type="button" aria-label="出处 2，部分吻合" style="background:var(--warning);color:var(--warning-foreground)">2</button></p><p>到站可以免费寄存。<button type="button" aria-label="出处 3，已过时" style="background:var(--destructive);color:var(--destructive-foreground)">3</button></p><blockquote style="background:var(--muted);color:var(--foreground);border-color:var(--primary)">大件行李寄存每日收费 10 元</blockquote></section>'
  },
  {
    id: 'popular-dock-floating-toolbar',
    name: '悬浮磁吸快捷工具坞',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '遵循 toolbar 模式，整组占一个 Tab 位，左右方向键移动；单键快捷键只在焦点位于组件内时生效，并写入 aria-keyshortcuts；拖动换边可用 D 键或回车代替。',
      reducedMotion: '图标不缩放，工具坞直接换边，提示直接出现。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.popover', 'semantic.color.popover-foreground', 'semantic.surface.shadow.lg', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.foreground', 'semantic.color.background'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="铺位图" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><div role="toolbar" aria-label="铺位图工具" style="background:var(--popover);color:var(--popover-foreground);box-shadow:var(--surface-shadow-lg)"><button type="button" aria-pressed="true" aria-keyshortcuts="E" style="background:var(--primary);color:var(--primary-foreground)">只看空铺</button><button type="button" aria-pressed="false" aria-keyshortcuts="L" tabindex="-1">只看下铺</button></div><kbd style="background:var(--foreground);color:var(--background)">E</kbd></section>'
  }
]
