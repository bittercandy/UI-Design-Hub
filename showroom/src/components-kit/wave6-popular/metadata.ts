// 六期热门动效与 AI 组件的注册表元数据。除 showpiece 外，字段与 registry/components-registry.json 一致；
// 注册表 schema 不接受额外字段，接入 JSON 时去掉 showpiece 即可（tier 已表达同一信息）。
export type Wave6PopularMeta = {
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

export const wave6PopularMetadata: Wave6PopularMeta[] = [
  {
    id: 'popular-scroll-velocity-strip',
    name: '速度感知双向跑马灯',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '暂停、换向与三档速度都是原生按钮，当前档位用 aria-pressed 标记；衔接用的副本对读屏隐藏，内容只读一遍。',
      reducedMotion: '字带停住并换行，全部内容一次可见；控制按钮隐藏，改为一句说明。'
    },
    tokensUsed: ['semantic.color.foreground', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.input'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div role="group" aria-label="冬季号的稿件与地点"><p style="color:var(--foreground)">最后一班岗　退潮以后　山路邮差</p><p style="background:var(--primary);color:var(--primary-foreground)">北礁　老盐场　旧渡口</p></div><button type="button" style="background:var(--card);color:var(--card-foreground);border-color:var(--input)">暂停</button>'
  },
  {
    id: 'popular-magnetic-dock-tabs',
    name: '磁吸悬浮导航页签',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '遵循 tabs 模式，整组占一个 Tab 位；左右方向键循环切换，Home 与 End 到首尾，徽标朗读待处理篇数。',
      reducedMotion: '圆钮直接落在当前页签，图标不再被指针吸引，面板内容直接替换。'
    },
    tokensUsed: ['semantic.color.popover', 'semantic.color.popover-foreground', 'semantic.color.border', 'semantic.surface.shadow.lg', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.muted-foreground', 'semantic.color.destructive', 'semantic.color.destructive-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div role="tablist" aria-label="审稿台" style="background:var(--popover);color:var(--popover-foreground);border-color:var(--border);box-shadow:var(--surface-shadow-lg)"><button type="button" role="tab" aria-selected="true" style="background:var(--primary);color:var(--primary-foreground)">定稿</button><button type="button" role="tab" aria-selected="false" tabindex="-1" style="color:var(--muted-foreground)">待审<span style="background:var(--destructive);color:var(--destructive-foreground)">3</span></button></div>'
  },
  {
    id: 'popular-glass-prism-card',
    name: '棱镜玻璃折射展示卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '规格为带 aria-pressed 的原生按钮，切换后由状态文字播报焦距、高度与用途；透镜图与高光对读屏隐藏。',
      reducedMotion: '高光停在玻璃正中，光束水平铺满，不随指针偏折；换规格直接到位。'
    },
    tokensUsed: ['semantic.color.muted', 'semantic.color.foreground', 'semantic.color.border', 'semantic.surface.radius', 'semantic.surface.shadow.lg', 'semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.warning', 'semantic.color.chart-1', 'semantic.color.chart-2', 'semantic.color.chart-3'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<article aria-label="三等灯塔透镜" style="background:var(--muted);color:var(--foreground);border-color:var(--border);border-radius:var(--radius);box-shadow:var(--surface-shadow-lg)"><span aria-hidden="true" style="background:var(--warning)"></span><span aria-hidden="true" style="background:var(--chart-1)"></span><span aria-hidden="true" style="background:var(--chart-2)"></span><span aria-hidden="true" style="background:var(--chart-3)"></span><div style="background:var(--card);color:var(--card-foreground)"><h4>三等灯塔透镜</h4><p>焦距 500 毫米</p></div></article>'
  },
  {
    id: 'popular-ai-voice-waveform',
    name: 'AI 实时语音波形条',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '开始、暂停与三个阶段均为原生按钮，当前阶段用 aria-pressed 标记；读屏只在阶段切换和播报结束时收到整句，不逐段打断。',
      reducedMotion: '波形停在各阶段自己的静态轮廓，字幕仍逐段出现但不淡入。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.info', 'semantic.color.muted', 'semantic.color.foreground', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="语音对话" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><button type="button" style="background:var(--primary);color:var(--primary-foreground)">暂停</button><span aria-hidden="true" style="background:var(--info)"></span><div role="group" aria-label="对话阶段" style="background:var(--muted);color:var(--foreground)"><button type="button" aria-pressed="true">播报</button></div><p style="color:var(--muted-foreground)">助手</p><p>来得及。</p></section>'
  },
  {
    id: 'popular-spring-number-counter',
    name: '弹性计数仪与里程碑',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '增量与清零均为原生按钮并读出完整数量；跳动中的数字对读屏隐藏，状态文字只播报稳定后的数值与目标差距。',
      reducedMotion: '数字、弹簧长度与指针直接到终值，里程碑盖章不回弹。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.success', 'semantic.color.success-foreground', 'semantic.color.muted-foreground', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><p role="status">已捡 86 公斤，离今天的目标还差 34 公斤</p><ol><li><span aria-hidden="true" style="background:var(--success);color:var(--success-foreground)"></span>装满第二车</li><li style="color:var(--muted-foreground)">今天的目标</li></ol><button type="button" aria-label="增加 5 公斤" style="background:var(--primary);color:var(--primary-foreground)">5</button></div>'
  },
  {
    id: 'popular-spotlight-command-hero',
    name: '聚光灯 AI 命令首屏',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '遵循 combobox 模式，焦点留在输入框；上下方向键循环选择建议，Enter 执行，Esc 清空，输入法选词时不误触发，结果由状态区播报。',
      reducedMotion: '光圈固定照着海图上的灯塔，不追随指针；结果直接出现。'
    },
    tokensUsed: ['semantic.color.background', 'semantic.color.foreground', 'semantic.color.border', 'semantic.color.popover', 'semantic.color.popover-foreground', 'semantic.color.input', 'semantic.surface.shadow.lg', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="AI 命令搜索" style="background:var(--background);color:var(--foreground);border-color:var(--border)"><h3>先做哪件？</h3><div style="background:var(--popover);color:var(--popover-foreground);border-color:var(--input);box-shadow:var(--surface-shadow-lg)"><input type="text" aria-label="输入命令或问题"><p style="background:var(--primary);color:var(--primary-foreground)">找出冬季号还没配图的稿子</p><p role="status" style="color:var(--muted-foreground)">选一条执行，结果会显示在这里。</p></div></section>'
  },
  {
    id: 'popular-ai-diff-suggestion-card',
    name: 'AI 审校建议采纳卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '每条建议的接受与拒绝是带 aria-pressed 的原生按钮，再按一次撤回；修改用 del 与 ins 元素并配删除线、下划线，不只靠颜色，剩余条数由状态文字播报。',
      reducedMotion: '裁决后的文字直接替换，不落下也不淡入。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.destructive', 'semantic.color.success', 'semantic.color.success-foreground', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<section aria-label="审校建议" style="background:var(--card);color:var(--card-foreground);border-color:var(--border)"><p>每周只有一班补给船<del style="text-decoration-color:var(--destructive)">靠崖</del><ins style="text-decoration-color:var(--success)">靠岸</ins></p><p style="color:var(--muted-foreground)">船停到码头用“靠岸”。</p><button type="button" aria-pressed="true" style="background:var(--success);color:var(--success-foreground)">接受</button><button type="button" style="background:var(--primary);color:var(--primary-foreground)">全部采纳</button></section>'
  },
  {
    id: 'popular-floating-reaction-bar',
    name: '悬浮互动回应条',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '遵循 toolbar 模式，整条占一个 Tab 位；左右方向键循环移动，Home 与 End 到首尾，数字键 1 至 5 直接切换，每项读出名称、人数与是否已选。',
      reducedMotion: '图标不飞起、不回弹，已选只以底色和字重区分，数字直接更新。'
    },
    tokensUsed: ['semantic.color.popover', 'semantic.color.popover-foreground', 'semantic.color.border', 'semantic.surface.shadow.lg', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div role="toolbar" aria-label="回应这段文字" style="background:var(--popover);color:var(--popover-foreground);border-color:var(--border);box-shadow:var(--surface-shadow-lg)"><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)">喜欢 129</button><button type="button" aria-pressed="false" tabindex="-1">抱抱 46</button></div>'
  }
]
