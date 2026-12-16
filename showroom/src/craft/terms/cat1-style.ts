import type { Term } from '../types'

// 视觉风格 · Visual Style（11 项）
// 锁定字段：id / cat / zh / en / scenes / showpiece —— 不得修改；仅填写 hint / principle / params / avoid
export const TERMS_CAT1: Term[] = [
  {
    id: 'bento-grid', cat: 'style', zh: '便当网格', en: 'Bento Grid', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '点击',
    principle: '用大小不一的模块拼成规整网格，以面积表达信息权重，一屏并列讲清多个卖点。',
    params: 'grid-template-columns: repeat(4, 1fr); grid-auto-rows: 1fr; gap: 12px; 主卡 span 2×2; FLIP 420ms cubic-bezier(.2,0,0,1)',
    avoid: '内容同等重要、需线性阅读或数据密集的表格场景不宜用，会割裂阅读顺序。'
  },
  {
    id: 'glassmorphism', cat: 'style', zh: '玻璃拟态', en: 'Glassmorphism', scenes: ['展示官网'], showpiece: true,
    hint: '拖动',
    principle: '半透明表面对背后内容做背景模糊与提饱和，再加细高光描边，形成磨砂玻璃层次。',
    params: 'backdrop-filter: blur(16px) saturate(1.5); background: color-mix(in oklch, var(--card) 32%, transparent); 1px 白 38% 描边',
    avoid: '背景平淡无内容可磨、正文需高对比，或低端设备大面积叠加时避免。'
  },
  {
    id: 'neumorphism', cat: 'style', zh: '新拟物化', en: 'Neumorphism', scenes: ['展示官网'], showpiece: true,
    hint: '点击',
    principle: '元素与背景同色，靠一亮一暗两道反向阴影塑造凸起，按下改为内阴影呈现内凹。',
    params: 'box-shadow: 6px 6px 12px var(--lo), -6px -6px 12px var(--hi); 按下改 inset; lo/hi 由 --background 混黑/白推导',
    avoid: '对比度低、可点击状态难辨，不宜用于主按钮、表单及无障碍要求高的界面。'
  },
  {
    id: 'claymorphism', cat: 'style', zh: '黏土拟态', en: 'Claymorphism', scenes: ['展示官网'], showpiece: true,
    hint: '长按',
    principle: '饱和柔色大圆角体块，外投影叠加亮暗双内阴影，模拟可捏压回弹的黏土软胶。',
    params: 'border-radius: 28px; box-shadow: 0 14px 22px -8px drop, inset -6px -8px 14px 黑16%, inset 6px 8px 14px 白48%; 回弹 k=520 c=9',
    avoid: '严肃的企业、金融或信息密集界面不宜用，童趣感会削弱专业与可信度。'
  },
  {
    id: 'neo-brutalism', cat: 'style', zh: '新粗野主义', en: 'Neo-Brutalism', scenes: ['展示官网'], showpiece: true,
    hint: '点击',
    principle: '粗描边、零模糊硬投影与高饱和平涂色，按下时位移抵消阴影，直白有力。',
    params: 'border: 2px solid var(--foreground); box-shadow: 4px 4px 0 var(--foreground); :active translate 4px 4px + shadow none',
    avoid: '高端奢侈、沉静阅读或需要细腻层级的产品不宜用，视觉噪声大。'
  },
  {
    id: 'mesh-gradient', cat: 'style', zh: '网格渐变', en: 'Mesh Gradient', scenes: ['展示官网'], showpiece: true,
    hint: '拖动',
    principle: '多个径向渐变色点自由分布并相互融合，叠出有机流动的多色背景。',
    params: 'background: radial-gradient(circle at 16% 22%, var(--chart-1) 0, transparent 62%) ×4 叠加 + 底色; 控制点 3–5 个',
    avoid: '承载大段正文或需文字高对比时避免；色点过多或互补色相邻会显脏。'
  },
  {
    id: 'aurora-gradient', cat: 'style', zh: '极光渐变', en: 'Aurora Gradient', scenes: ['展示官网', 'AI 原生'], showpiece: true,
    hint: '悬停',
    principle: '多层柔边椭圆色带缓慢漂移并随指针视差错动，模拟极光流动的光幕。',
    params: 'radial-gradient(ellipse 50% 38%, color-mix(in oklch, var(--chart-3) 72%, transparent), transparent) ×3; 16–23s; 视差≤64px',
    avoid: '信息型后台或低性能设备避免常驻动画；减少动效模式下应保持静止。'
  },
  {
    id: 'film-grain', cat: 'style', zh: '胶片颗粒', en: 'Film Grain', scenes: ['展示官网'], showpiece: true,
    hint: '拖动',
    principle: '叠加 feTurbulence 生成的单色噪声并以 overlay 混合，打散渐变色带、增添胶片质感。',
    params: 'feTurbulence fractalNoise baseFrequency=.85 numOctaves=2 + 去饱和; mix-blend-mode: overlay; opacity .2–.5; steps(1) 抖动',
    avoid: '小字号正文或精细数据图表上避免，噪点会降低清晰度与可读性。'
  },
  {
    id: 'halftone', cat: 'style', zh: '半调', en: 'Halftone', scenes: ['展示官网'], showpiece: true,
    hint: '拖动',
    principle: '用规则点阵中网点大小的变化表达明暗，复刻印刷半调网屏的复古质感。',
    params: 'radial-gradient(circle, var(--primary) r, transparent r+.75px) / 10px 10px; 多层叠加，遮罩半径递增、网点 r 递减',
    avoid: '需要还原照片细节或小尺寸图标时避免，点阵会丢失细节并产生摩尔纹。'
  },
  {
    id: 'duotone', cat: 'style', zh: '双色调', en: 'Duotone', scenes: ['展示官网'], showpiece: true,
    hint: '拖动',
    principle: '先去色取明度，再把暗部映射到深色、亮部映射到浅色，统一图片的品牌色调。',
    params: '浅色底 + 图片 filter: grayscale(1) + mix-blend-mode: multiply；再叠深色层 mix-blend-mode: lighten',
    avoid: '商品图、人像肤色或必须真实还原颜色的照片不宜用。'
  },
  {
    id: 'squircle', cat: 'style', zh: '超椭圆连续曲率', en: 'Squircle', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '拖动',
    principle: '超椭圆 |x|ⁿ+|y|ⁿ=1 曲率连续变化，比圆角矩形的直线接圆弧更顺滑无折点。',
    params: 'n≈4–5; x=a·sgn(cos t)|cos t|^(2/n), y=b·sgn(sin t)|sin t|^(2/n); 或 SVG path / clip-path',
    avoid: '尺寸很小（<24px）或像素风界面差异不可见，徒增 SVG 与维护成本。'
  }
]
