import type { Term } from '../types'

// 动画 · Motion（13 项）
// 锁定字段：id / cat / zh / en / scenes / showpiece —— 不得修改；仅填写 hint / principle / params / avoid
export const TERMS_CAT3: Term[] = [
  {
    id: 'stagger', cat: 'motion', zh: '交错动画', en: 'Stagger', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '点击',
    principle: '让一组元素按固定间隔依次入场，引导视线按顺序阅读，形成节奏感。',
    params: 'transition-delay: calc(var(--i) * 60ms)；单步 30–80ms，整组总时长 ≤ 500ms，opacity + translateY(14px)',
    avoid: '长列表或高频刷新的数据表，累积延迟会拖慢内容可用时间。'
  },
  {
    id: 'spring', cat: 'motion', zh: '弹簧动画', en: 'Spring', scenes: ['通用产品'], showpiece: false,
    hint: '拖动',
    principle: '以胡克定律加阻尼积分位置，速度连续、可随时打断，手感比固定时长更自然。',
    params: 'stiffness: 380, damping: 28, mass: 1；阻尼比 ζ = c / (2√(k·m)) ≈ 0.7 柔和无明显过冲',
    avoid: '需要精确时长与其他元素同步编排的动画（如视频对齐、进度条）。'
  },
  {
    id: 'easing', cat: 'motion', zh: '缓动', en: 'Easing', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '用缓动曲线改变速度分布：入场用 ease-out 先快后慢，离场用 ease-in 加速退出。',
    params: 'ease-out: cubic-bezier(0.16, 1, 0.3, 1)；in-out: cubic-bezier(0.65, 0, 0.35, 1)；UI 时长 200–400ms',
    avoid: 'UI 入场忌用 ease-in 与 linear，起步迟缓会被感知为卡顿。'
  },
  {
    id: 'fade-in', cat: 'motion', zh: '淡入', en: 'Fade In', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '透明度从 0 过渡到 1，以最小干扰让新内容出现，弱化硬切带来的闪跳。',
    params: 'transition: opacity 240ms cubic-bezier(0.16, 1, 0.3, 1)；入场 150–300ms，离场约为入场的 60%',
    avoid: '高频切换内容（如边输入边刷新的搜索结果）淡入会产生拖影和迟滞感。'
  },
  {
    id: 'slide-in', cat: 'motion', zh: '滑入', en: 'Slide In', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '元素从其来源方向平移入场，暗示空间位置与层级关系。',
    params: 'transform: translateX(-100%) → none，380ms cubic-bezier(0.16, 1, 0.3, 1)；离场 200ms ease-in；短距版 16px + 淡入',
    avoid: '滑入方向与触发来源不一致（右侧按钮弹出左侧抽屉）会破坏空间记忆。'
  },
  {
    id: 'scale', cat: 'motion', zh: '缩放动画', en: 'Scale', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '以触发点为原点从约 0.9 放大并淡入，建立弹层与触发源的因果联系。',
    params: 'transform-origin: 触发点；scale(0.9) → 1 + opacity，240ms cubic-bezier(0.16, 1, 0.3, 1)；按压 scale(0.96)',
    avoid: '从 scale(0) 起步或以中心为原点弹出锚定菜单，显得突兀廉价。'
  },
  {
    id: 'morphing', cat: 'motion', zh: '变形', en: 'Morphing', scenes: ['展示官网'], showpiece: false,
    hint: '点击',
    principle: '把两个形状重采样为同数量、同起点的点，再逐点插值使轮廓连续变形。',
    params: 'N = 96 点等弧长重采样，从正上方顺时针；d = lerp(A, B, easeInOut(t))，650ms',
    avoid: '拓扑不同（带洞）或差异过大的形状插值会扭曲，应改用交叉淡化。'
  },
  {
    id: 'shared-element', cat: 'motion', zh: '共享元素转场', en: 'Shared Element Transition', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '点击',
    principle: '同一对象在两个视图间测量首末位置并插值过渡，保持对象恒常性。',
    params: 'view-transition-name: cover（startViewTransition）；回退 FLIP：translate(dx,dy) scale(sx,sy) → none，440ms',
    avoid: '两视图中并无语义对应的元素，强行关联飞行会误导用户。'
  },
  {
    id: 'flip', cat: 'motion', zh: 'FLIP 动画', en: 'FLIP Animation', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '先测 First/Last 位置，Invert 逆向位移后 Play 归零，用 transform 低成本动画布局变化。',
    params: 'el.animate([{transform:\'translate(dx,dy)\'},{transform:\'none\'}], {duration: 460, easing: \'cubic-bezier(.2,.9,.25,1)\'})',
    avoid: '元素成百上千或布局持续抖动时，批量测量会引发强制同步布局。'
  },
  {
    id: 'overshoot', cat: 'motion', zh: '过冲', en: 'Overshoot', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '点击',
    principle: '到达终点前冲过目标再回弹，模拟惯性，让状态切换更有弹性。',
    params: 'cubic-bezier(0.34, 1.56, 0.64, 1)；过冲量 5–10%，时长 300–500ms',
    avoid: '严肃数据、金额读数或高频操作控件，过冲显得轻浮且干扰判读。'
  },
  {
    id: 'hitstop', cat: 'motion', zh: '顿帧', en: 'Hitstop', scenes: ['游戏手感'], showpiece: false,
    hint: '点击',
    principle: '命中瞬间让攻守双方冻结数十毫秒，强调打击分量并给玩家确认反馈的窗口。',
    params: 'hitstop: 60–120ms（轻击 60、重击 120）；冻结期游戏时钟暂停，目标 ±3px 高频抖动',
    avoid: '高频多段连击每段都停顿会拖垮节奏；非打击类 UI 反馈不要使用。'
  },
  {
    id: 'impact-frame', cat: 'motion', zh: '冲击帧', en: 'Impact Frame', scenes: ['游戏手感'], showpiece: true,
    hint: '点击',
    principle: '命中瞬间插入 1–3 帧高对比反色与放射线，再叠加衰减震屏，强化冲击感。',
    params: '闪帧 1–3 帧（16–50ms），深浅交替；放射线 repeating-conic-gradient；震屏 7px·e^(-t/70ms)，260ms',
    avoid: '频繁触发或有光敏风险的场景；减少动效时必须关闭闪烁与震屏。'
  },
  {
    id: 'clip-path-reveal', cat: 'motion', zh: 'clip-path 遮罩微交互', en: 'Clip-Path Reveal', scenes: ['展示官网'], showpiece: false,
    hint: '悬停',
    principle: '用 clip-path 的 circle()/inset() 动态裁剪上层，跟随指针揭示下方图层。',
    params: 'clip-path: circle(var(--r) at var(--x) var(--y))；@property --r 过渡 360ms；inset(0 100% 0 0) → inset(0)',
    avoid: '承载大段可读文本的区域，裁剪边缘会切断阅读并影响可访问性。'
  }
]
