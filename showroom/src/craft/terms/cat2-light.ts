import type { Term } from '../types'

// 光影与纹理 · Light & Texture（13 项）
// 锁定字段：id / cat / zh / en / scenes / showpiece —— 不得修改；仅填写 hint / principle / params / avoid
export const TERMS_CAT2: Term[] = [
  {
    id: 'glow', cat: 'light', zh: '发光效果', en: 'Glow', scenes: ['展示官网', 'AI 原生'], showpiece: true,
    hint: '悬停',
    principle: '以主色多层 box-shadow 扩散叠加外发光，强度随距离或状态变化，模拟自发光体。',
    params: 'box-shadow: 0 0 0 1px var(--primary), 0 0 24px 6px color-mix(in oklch, var(--primary) 60%, transparent)；外圈 80px brand',
    avoid: '信息密集的表格/表单；同屏多处发光会互相抢焦点、造成光污染。'
  },
  {
    id: 'inner-shadow', cat: 'light', zh: '内阴影', en: 'Inner Shadow', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: 'inset 阴影让表面看起来下凹，用于表达按下、输入槽、凹槽等“被压入”的状态。',
    params: 'box-shadow: inset 0 2px 5px var(--shade-ink), inset 0 -1px 0 color-mix(in oklch, white 22%, transparent)',
    avoid: '深色模式下对比不足时勿单靠内阴影表达状态；大面积使用会显脏。'
  },
  {
    id: 'layered-shadow', cat: 'light', zh: '多层阴影', en: 'Layered Shadow', scenes: ['通用产品'], showpiece: false,
    hint: '拖动',
    principle: '把一个阴影拆成 4–6 层几何递增的偏移与模糊，近处锐利远处柔和，更接近真实光照。',
    params: '0 1px 2px var(--shade-ink), 0 2px 4px var(--shade-ink), 0 4px 8px var(--shade-soft), 0 8px 16px var(--shade-soft)',
    avoid: '极简扁平或 Brutal 风格；滚动列表中大量元素逐个叠加会拖慢绘制。'
  },
  {
    id: 'ambient-shadow', cat: 'light', zh: '环境阴影', en: 'Ambient Shadow', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '环境光无方向，在物体四周与正下方形成均匀柔和的遮蔽，与主光方向阴影叠加更立体。',
    params: 'ambient: 0 8px 28px var(--shade-ink), 0 0 40px var(--shade-soft)；key: 14px 18px 4px var(--shade-ink)',
    avoid: '需要强烈方向感的戏剧化场景；纸张/扁平风格中会显得发灰发脏。'
  },
  {
    id: 'backdrop-blur', cat: 'light', zh: '背景模糊', en: 'Backdrop Blur', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '拖动',
    principle: 'backdrop-filter 对元素背后的已绘制内容做模糊与提饱和，形成磨砂玻璃层级。',
    params: 'backdrop-filter: blur(16px) saturate(1.4); background: color-mix(in oklch, var(--card) 35%, transparent)',
    avoid: '背景本身很平或低端设备长列表；文字压在低对比模糊层上会可读性差。'
  },
  {
    id: 'spotlight', cat: 'light', zh: '聚光灯效果', en: 'Spotlight', scenes: ['展示官网'], showpiece: true,
    hint: '悬停',
    principle: '以指针坐标为圆心的 radial-gradient 照亮卡片边框与表面，CSS 变量驱动零重渲染。',
    params: 'background: radial-gradient(140px circle at var(--x) var(--y), var(--primary), transparent 70%); gap: 1px',
    avoid: '触屏为主的移动端（无悬停）；内容密集页面全局开启会分散注意力。'
  },
  {
    id: 'gradient-border', cat: 'light', zh: '渐变边框', en: 'Gradient Border', scenes: ['展示官网', 'AI 原生'], showpiece: true,
    hint: '悬停',
    principle: '双背景 padding-box 纯色 + border-box conic 渐变，透明边框露出渐变，角度可随指针转动。',
    params: 'background: linear-gradient(var(--card) 0 0) padding-box, conic-gradient(var(--brand), var(--primary)) border-box',
    avoid: '普通列表卡片或表单输入框；同屏多个渐变边框会失去强调意义。'
  },
  {
    id: 'specular-highlight', cat: 'light', zh: '高光', en: 'Specular Highlight', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '拖动',
    principle: '镜面高光是光源在光滑表面的反射亮斑，位置朝向光源，投影落在反方向。',
    params: 'radial-gradient(circle at hx% hy%, color-mix(in oklch, white 90%, transparent), transparent 22%) 叠在球面渐变上',
    avoid: '哑光/纸张风格界面；高光位置与全局光源方向不一致会显得假。'
  },
  {
    id: 'chromatic-aberration', cat: 'light', zh: '色差', en: 'Chromatic Aberration', scenes: ['展示官网'], showpiece: true,
    hint: '悬停',
    principle: '模拟镜头色散：红蓝通道反向偏移，偏移量随指针离中心距离增大。',
    params: 'text-shadow: 3px 2px 0 var(--destructive), -3px -2px 0 var(--info)；偏移量 = 6px × 指针离中心距离(0–1)',
    avoid: '正文与小字号；对晕动敏感用户需关闭，偏移持续抖动会引起不适。'
  },
  {
    id: 'liquid-glass', cat: 'light', zh: '液态玻璃', en: 'Liquid Glass', scenes: ['展示官网'], showpiece: true,
    hint: '拖动',
    principle: '透镜内放大并经 SVG feTurbulence+feDisplacementMap 扭曲背景，再叠亮边反光模拟折射。',
    params: 'feDisplacementMap scale=18 + scale(1.12)；backdrop-filter: url(#lg) 仅 Chromium，其他回退 blur(6px) + 高光层',
    avoid: 'Safari/Firefox 不支持 backdrop-filter:url()，跨浏览器场景勿依赖；大面积耗 GPU。'
  },
  {
    id: 'progressive-blur', cat: 'light', zh: '渐进式模糊', en: 'Progressive Blur', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '滚动',
    principle: '叠多层兄弟 backdrop-filter，模糊值倍增、mask 线性渐变各露一段，形成由清到糊的连续边缘。',
    params: '6 层 blur .5→16px 倍增；层 i mask-image: linear-gradient(transparent 17i%, black +17%, black +33%, transparent +50%)',
    avoid: '低端设备上长滚动区域（多层 backdrop 开销大）；底部有关键操作时会被糊掉。'
  },
  {
    id: 'dot-grid-pattern', cat: 'light', zh: '点阵/网格底纹', en: 'Dot & Grid Pattern', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '悬停',
    principle: '用 radial/linear-gradient 平铺点阵或网格作底纹，再以指针处 radial mask 露出高亮层。',
    params: '点: radial-gradient(c 1.2px, transparent 1.7px) / 16px 16px；网格: 两条 1px linear-gradient；mask: radial 90px',
    avoid: '内容本身已很复杂的区域；高对比底纹会与正文、图表网格线混淆。'
  },
  {
    id: 'border-beam', cat: 'light', zh: '边框流光', en: 'Border Beam', scenes: ['展示官网', 'AI 原生'], showpiece: true,
    hint: '点击',
    principle: '光点沿 offset-path 圆角矩形匀速跑一圈，内层卡片遮住中心，只在边框缝隙露出流光。',
    params: 'offset-path: rect(0 auto auto 0 round var(--radius)); offset-rotate: auto; to { offset-distance: 100% } 3s linear',
    avoid: '静态信息卡或同屏多处；持续动画干扰阅读，减少动效时应静止。'
  }
]
