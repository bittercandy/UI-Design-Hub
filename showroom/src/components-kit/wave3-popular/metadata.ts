// 三期热门动效与 AI 组件的注册表元数据。除 showpiece 外，字段与 registry/components-registry.json 一致；
// 注册表 schema 不接受额外字段，接入 JSON 时去掉 showpiece 即可（tier 已表达同一信息）。
export type Wave3PopularMeta = {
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

export const wave3PopularMetadata: Wave3PopularMeta[] = [
  {
    id: 'popular-meteor-card',
    name: '流星背景卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '流星与星点对读屏隐藏，提醒和重播均为原生按钮，提醒状态由 aria-pressed 表达。',
      reducedMotion: '流星停在半空形成静帧，重播按钮隐藏，文字与提醒功能不变。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.color.primary-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<article style="border-color:var(--border);background:var(--card);color:var(--card-foreground)"><h4>双子座流星雨</h4><button type="button" aria-pressed="false" style="background:var(--primary);color:var(--primary-foreground)">到时提醒我</button></article>'
  },
  {
    id: 'popular-typewriter-stream',
    name: '流式打字机响应卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '速度、暂停、继续与复制均为原生按钮；只播报阶段变化和复制结果，不逐字播报。',
      reducedMotion: '跳过逐字输出，直接显示完整回答。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.primary', 'semantic.color.secondary', 'semantic.color.secondary-foreground', 'semantic.color.muted-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<article aria-busy="true" style="background:var(--card);color:var(--card-foreground)"><p role="status" style="color:var(--muted-foreground)">正在写导语</p><p>铺子开在菜市场后门<span aria-hidden="true" style="color:var(--primary)">|</span></p><button type="button" aria-pressed="true" style="background:var(--secondary);color:var(--secondary-foreground)">正常</button></article>'
  },
  {
    id: 'popular-glow-bento-grid',
    name: '边缘辉光 Bento 网格',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '每格都是原生按钮，Tab 聚焦时光斑移到该格中心并点亮整圈边框，Enter 或空格切换选中。',
      reducedMotion: '取消跟随光斑，悬停与聚焦的格子直接点亮整圈边框。'
    },
    tokensUsed: ['semantic.color.border', 'semantic.color.primary', 'semantic.color.card', 'semantic.color.card-foreground', 'semantic.surface.radius'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<ul aria-label="早报版块"><li style="background:var(--border);border-radius:var(--radius)"><button type="button" aria-pressed="true" style="background:var(--card);color:var(--card-foreground);outline-color:var(--primary)">最后一家修笔铺下月关门</button></li></ul>'
  },
  {
    id: 'popular-morphing-dialog',
    name: '变形展开详情卡',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '使用原生模态 dialog，焦点限制在卡内；Esc、关闭按钮或点按遮罩均可关闭，焦点回到原缩略卡。',
      reducedMotion: '取消变形与淡入，详情直接出现和消失。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.overlay', 'semantic.surface.shadow.lg'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<button type="button" aria-haspopup="dialog" style="background:var(--card);color:var(--card-foreground)">最后一家修笔铺</button><div style="background:var(--overlay)"><dialog open aria-label="最后一家修笔铺" style="background:var(--card);color:var(--card-foreground);box-shadow:var(--surface-shadow-lg)"><p style="background:var(--primary);color:var(--primary-foreground)">人物，3,200 字</p><button type="button">关闭</button></dialog></div>'
  },
  {
    id: 'popular-stacked-cards',
    name: '立体卡片堆叠',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '上一张、下一张与复位均为原生按钮，焦点在组件内时可用左右方向键切牌，切换后播报当前卡片。',
      reducedMotion: '取消滑出与推进动画，卡片直接切换，堆叠层次保留。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.color.card-foreground', 'semantic.color.border', 'semantic.color.primary', 'semantic.surface.shadow.md'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div role="group" aria-label="采访提问卡"><ol><li style="background:var(--card);color:var(--card-foreground);border-color:var(--border);box-shadow:var(--surface-shadow-md)">为什么每天只修三支？</li></ol><progress value="2" max="5" aria-label="进度" style="accent-color:var(--primary)"></progress><button type="button">下一张</button></div>'
  },
  {
    id: 'popular-text-shimmer',
    name: '思考流光与推理胶囊',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '胶囊是带 aria-expanded 的原生按钮，Enter 或空格展开推理步骤；流光层对读屏隐藏，换步时播报一次。',
      reducedMotion: '停用流光与展开动画，当前步骤由文字和圆点说明。'
    },
    tokensUsed: ['semantic.color.muted-foreground', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.border', 'semantic.color.card'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<button type="button" aria-expanded="true" style="background:var(--card);border-color:var(--border);color:var(--muted-foreground)">正在核对开店年份</button><ol><li><span aria-hidden="true" style="background:var(--primary);color:var(--primary-foreground)">1</span>通读采访录音</li></ol>'
  },
  {
    id: 'popular-dock-command-bar',
    name: '悬浮快捷命令栏',
    kind: 'component',
    category: 'popular-motion',
    tier: 'showpiece',
    showpiece: true,
    a11y: {
      keyboard: '指针或焦点在工作台内时按 / 聚焦搜索，上下键选择，Enter 执行，Esc 先清空再收起；结果遵循 combobox 模式。',
      reducedMotion: '命令栏与结果面板直接出现，高亮条不滑动。'
    },
    tokensUsed: ['semantic.color.card', 'semantic.surface.shadow.lg', 'semantic.color.primary', 'semantic.color.primary-foreground', 'semantic.color.popover', 'semantic.color.popover-foreground'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<div role="search" style="background:var(--card);box-shadow:var(--surface-shadow-lg)"><ul aria-label="匹配结果" style="background:var(--popover);color:var(--popover-foreground)"><li>潮间带观察笔记</li></ul><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)">稿件</button><input type="text" aria-label="快捷命令"></div>'
  },
  {
    id: 'popular-agent-tool-trace',
    name: 'Agent 工具调用时间线',
    kind: 'component',
    category: 'popular-motion',
    tier: 'standard',
    showpiece: false,
    a11y: {
      keyboard: '每一步都是带 aria-expanded 的原生按钮；重试后焦点移到该步的展开按钮，整体进度由状态文字播报。',
      reducedMotion: '停用旋转、弹入与展开动画，各步状态由图标形状和文字说明。'
    },
    tokensUsed: ['semantic.color.success', 'semantic.color.success-foreground', 'semantic.color.destructive', 'semantic.color.destructive-foreground', 'semantic.color.muted', 'semantic.color.foreground', 'semantic.typo.family.mono'],
    compatiblePresets: ALL_PRESETS,
    snippet: '<ol aria-label="工具调用过程"><li><span style="background:var(--success);color:var(--success-foreground)">成功</span><pre style="background:var(--muted);color:var(--foreground);font-family:var(--typo-mono)">{ "total": 2 }</pre></li><li><span style="background:var(--destructive);color:var(--destructive-foreground)">失败</span><button type="button">重试</button></li></ol>'
  }
]
