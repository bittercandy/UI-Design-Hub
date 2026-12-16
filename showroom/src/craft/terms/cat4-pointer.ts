import type { Term } from '../types'

// 鼠标交互 · Pointer Interaction（10 项）
// 锁定字段：id / cat / zh / en / scenes / showpiece —— 不得修改；仅填写 hint / principle / params / avoid
export const TERMS_CAT4: Term[] = [
  {
    id: 'magnetic-button', cat: 'pointer', zh: '磁性按钮', en: 'Magnetic Button', scenes: ['展示官网'], showpiece: false,
    hint: '悬停',
    principle: '指针进入吸附半径后按位移比例把按钮拉向指针，离开时以弹簧回弹归位，文字再叠一层视差。',
    params: 'radius: 90px; pull: 0.42×位移; label: 0.35×; spring stiffness: 260, damping: 18',
    avoid: '高频精确点击的工具栏、表单内；触屏无悬停，不能作唯一反馈。'
  },
  {
    id: 'tilt-3d', cat: 'pointer', zh: '3D 倾斜', en: '3D Tilt', scenes: ['展示官网'], showpiece: true,
    hint: '悬停',
    principle: 'perspective 下按指针位置映射 rotateX/Y，叠加跟随指针的高光与 translateZ 视差层。',
    params: 'perspective: 700px; max: 14deg; layer: translateZ(28px); glare: white 42% 径向; 回弹 .6s cubic-bezier(.2,.8,.2,1)',
    avoid: '大段文字卡与密集列表；角度超过 15° 易眩晕，影响阅读。'
  },
  {
    id: 'hover-reveal', cat: 'pointer', zh: '悬停显现', en: 'Hover Reveal', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '悬停',
    principle: '悬停列表项时用 clip-path 由中线展开预览浮层并跟随指针，离开即收起，保持列表本身简洁。',
    params: 'clip-path: inset(50% 0) → inset(0); .38s cubic-bezier(.2,.8,.2,1); follow: transform .18s; offset: 14px',
    avoid: '关键信息不能只藏在悬停里；触屏与键盘需提供点击或聚焦替代。'
  },
  {
    id: 'hover-lift', cat: 'pointer', zh: '悬停浮起', en: 'Hover Lift', scenes: ['通用产品'], showpiece: false,
    hint: '悬停',
    principle: '悬停时上移数像素并同步加深投影，模拟卡片离开桌面；按下回落，形成可点击的物理暗示。',
    params: 'translateY(-6px); shadow-sm → shadow-lg; transition: 200ms ease-out; :active translateY(0) + shadow-sm',
    avoid: '不可点击的静态卡片勿用；只位移不加阴影会显得发飘。'
  },
  {
    id: 'cursor-trail', cat: 'pointer', zh: '光标轨迹', en: 'Cursor Trail', scenes: ['展示官网'], showpiece: true,
    hint: '悬停',
    principle: '记录指针采样点并在 canvas 绘制随时间衰减的折线，线宽与透明度按点龄递减形成拖尾。',
    params: 'life: 260–650ms; lineWidth: 1→8px; lineCap: round; getCoalescedEvents(); 仅有存活点时运行 rAF',
    avoid: '生产力工具与长时间阅读页；遮挡内容且持续耗电。'
  },
  {
    id: 'custom-cursor', cat: 'pointer', zh: '自定义光标', en: 'Custom Cursor', scenes: ['展示官网'], showpiece: true,
    hint: '悬停',
    principle: '仅在容器内隐藏系统光标，用点与环两层元素跟随，环插值滞后，悬停按钮/文本时变形示意。',
    params: 'cursor: none（仅容器内）; ring lerp: 0.2/帧; button: 52px 半透明填充; text: 3×22px 竖线; :active scale .78',
    avoid: '表单、文本编辑与无障碍优先场景；切勿全局隐藏系统光标。'
  },
  {
    id: 'image-loupe', cat: 'pointer', zh: '图像放大镜', en: 'Image Loupe', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '悬停',
    principle: '在指针处叠圆形视窗，内放同一图形按倍率放大并反向平移，使指针所指点保持在视窗中心。',
    params: 'lens: 96px; inner: translate(R - x·z, R - y·z) scale(z); transform-origin: 0 0; z: 2–4×',
    avoid: '低分辨率素材放大即糊；移动端优先用双指缩放替代。'
  },
  {
    id: 'ripple', cat: 'pointer', zh: '涟漪效果', en: 'Ripple', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '按下时以按下点为圆心生成圆，半径取到最远角的距离，scale 0→1 同时淡出，反馈触点位置。',
    params: 'r = hypot(max(x, w-x), max(y, h-y)); 600ms cubic-bezier(.2,.7,.3,1); opacity 1→0; overflow: hidden',
    avoid: '与拟物/极简风格混用会突兀；高频连点处不要叠加过多层。'
  },
  {
    id: 'particle-trail', cat: 'pointer', zh: '粒子拖尾', en: 'Particle Trail', scenes: ['展示官网'], showpiece: true,
    hint: '悬停',
    principle: '指针移动按速度生成带初速度的粒子，经重力与阻尼积分逐帧衰减，按下时径向爆发。',
    params: 'emit: 1–5 个/次; life: 600–1100ms; gravity: 520px/s²; drag: 0.985; cap: 280; 仅有粒子存活时运行 rAF',
    avoid: '信息密集或需专注的界面；低端设备与省电模式应关闭。'
  },
  {
    id: 'cursor-gradient', cat: 'pointer', zh: '跟随光标的渐变', en: 'Cursor-Following Gradient', scenes: ['展示官网'], showpiece: true,
    hint: '悬停',
    principle: '把指针相对坐标写入 CSS 变量，radial-gradient 以其为圆心照亮卡片填充与描边，多卡共享光源。',
    params: 'radial-gradient(160px circle at var(--x) var(--y), primary 18%, transparent 70%); mask-composite: exclude; @property 过渡',
    avoid: '低对比主题中效果会消失；勿用来承载关键状态提示。'
  }
]
