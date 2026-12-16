import type { Term } from '../types'

// 字体排印 · Typography（10 项）
// 锁定字段：id / cat / zh / en / scenes / showpiece —— 不得修改；仅填写 hint / principle / params / avoid
export const TERMS_CAT6: Term[] = [
  {
    id: 'kinetic-type', cat: 'type', zh: '动态字体', en: 'Kinetic Typography', scenes: ['展示官网'], showpiece: true,
    hint: '悬停',
    principle: '逐字拆成 inline-block，按指针距离或时间相位驱动位移/缩放/旋转，让字形本身承载节奏与情绪。',
    params: 'per-char transform; influence = exp(-d²/2.4); scale 1→1.6, translateY -10~-30px; spring stiffness: 260, damping: 18',
    avoid: '正文、导航与需快速扫读的信息；屏幕阅读器需保留整词 aria-label。'
  },
  {
    id: 'typewriter', cat: 'type', zh: '打字机效果', en: 'Typewriter', scenes: ['展示官网', 'AI 原生'], showpiece: false,
    hint: '自动',
    principle: '按字符逐个追加文本并配闪烁光标，标点与换行处加长停顿，模拟真人输入节奏。',
    params: 'delay: 68ms ±40% per char, 标点 ×5, 换行 ×6; caret: animation 1s steps(1) infinite; font-family: var(--typo-mono)',
    avoid: '长段落或关键操作信息，用户需等待才能读完；减少动效时应直接给全文。'
  },
  {
    id: 'text-scramble', cat: 'type', zh: '文字乱码', en: 'Text Scramble', scenes: ['展示官网'], showpiece: true,
    hint: '悬停',
    principle: '各字符随机起止帧内用乱码字形替换，到期后锁定为目标字，形成逐位解码的视觉。',
    params: 'start: rand(0,12)f, end: start+rand(10,32)f; 换字概率 0.28/帧; glyphs: !<>-_/[]{}=+*^?#; 等宽字体防抖',
    avoid: '需即时识别的按钮/价格；频繁触发会干扰阅读，且需保留真实文本给读屏。'
  },
  {
    id: 'gradient-text', cat: 'type', zh: '渐变文字', en: 'Gradient Text', scenes: ['展示官网', 'AI 原生'], showpiece: true,
    hint: '拖动',
    principle: '渐变作背景并用 background-clip:text 裁进字形，平移背景位置让色带流动。',
    params: 'linear-gradient(120deg, var(--chart-1), var(--chart-5), var(--chart-1)); background-size: 300%; background-clip: text',
    avoid: '小字号正文或低对比色带，可读性差；同屏多处渐变字会显廉价。'
  },
  {
    id: 'text-mask-reveal', cat: 'type', zh: '文字显现', en: 'Text Mask Reveal', scenes: ['展示官网'], showpiece: false,
    hint: '拖动',
    principle: '每行包 overflow:hidden 遮罩，文字自下方平移进入或用 clip-path 擦除显现，逐行错峰。',
    params: 'translateY(110%)→0 + skewY(6deg)→0; overflow: hidden; stagger 0.2; 1600ms easeOutCubic; 或 clip-path: inset(0 100% 0 0)',
    avoid: '用户急需读取的内容或反复出现的列表项；动画结束前文字不可读。'
  },
  {
    id: 'marquee', cat: 'type', zh: '文字跑马灯', en: 'Marquee', scenes: ['展示官网'], showpiece: false,
    hint: '悬停',
    principle: '内容复制两份放入同一轨道，用 transform 从 0 平移到 -50% 线性无限循环，首尾无缝衔接。',
    params: 'transform: translateX(0→-50%) 18s linear infinite; :hover { animation-play-state: paused }; mask-image 两端渐隐',
    avoid: '承载需点击或必须读完的关键信息；减少动效时应停用并改为可滚动行。'
  },
  {
    id: 'count-up', cat: 'type', zh: '数字递增动画', en: 'Count-Up', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '点击',
    principle: '数值从起点按缓出曲线插值到目标，配合等宽数字 tabular-nums 让位数变化时宽度稳定不抖。',
    params: 'duration: 1600ms, easing: easeOutExpo, stagger: 140ms; font-variant-numeric: tabular-nums; Intl.NumberFormat 千分位',
    avoid: '实时高频刷新的数据或精确核对场景；滚动中途的值会被误读。'
  },
  {
    id: 'variable-font', cat: 'type', zh: '可变字体动画', en: 'Variable Font Animation', scenes: ['展示官网'], showpiece: false,
    hint: '拖动',
    principle: '可变字体在 wght 轴上连续插值，随指针或滑块实时改变 font-variation-settings 形成粗细流动。',
    params: 'font-variation-settings: "wght" 100→900; transition: 140ms ease-out; 需可变字体文件如 @fontsource-variable/inter，此处用 system-ui',
    avoid: '未加载可变字体（只会离散跳档）；大段正文动画字重会引发重排与卡顿。'
  },
  {
    id: 'text-stroke', cat: 'type', zh: '文字描边', en: 'Text Stroke', scenes: ['展示官网'], showpiece: false,
    hint: '悬停',
    principle: '以 -webkit-text-stroke 绘制空心轮廓，再用 clip-path 叠一层实心字按指针位置从左到右填充。',
    params: 'color: transparent; -webkit-text-stroke: 1.5px var(--foreground); 填充层 clip-path: inset(0 X% 0 0); 420ms',
    avoid: '小字号或细笔画字体（描边会糊）；正文与长文本可读性差。'
  },
  {
    id: 'glitch', cat: 'type', zh: '故障效果', en: 'Glitch', scenes: ['展示官网'], showpiece: true,
    hint: '悬停',
    principle: '用两层伪元素复制文字并换色，按步进关键帧随机切片 clip-path 并错位，模拟信号色散撕裂。',
    params: '::before/::after { content: attr(data-text); clip-path: inset(a 0 b 0) } steps(3) 0.4s; translate ±(amp×3)px; 仅悬停/爆发时运行',
    avoid: '严肃品牌、无障碍敏感页面；持续闪烁可能诱发光敏不适，务必支持减少动效。'
  }
]
