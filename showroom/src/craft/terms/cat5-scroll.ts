import type { Term } from '../types'

// 滚动 · Scroll（10 项）
// 锁定字段：id / cat / zh / en / scenes / showpiece —— 不得修改；仅填写 hint / principle / params / avoid
export const TERMS_CAT5: Term[] = [
  {
    id: 'parallax', cat: 'scroll', zh: '视差滚动', en: 'Parallax', scenes: ['展示官网'], showpiece: true,
    hint: '滚动',
    principle: '不同图层随滚动按不同速率位移，远景慢、近景快，制造景深错觉。',
    params: 'translateY = scrollTop × factor；远景 0.08 / 中景 0.18 / 近景 0.35 / 前景 1.0；transform: translate3d 走合成层',
    avoid: '正文阅读页、低端设备与前庭敏感用户；须尊重减少动效设置。'
  },
  {
    id: 'scroll-reveal', cat: 'scroll', zh: '滚动显现', en: 'Scroll Reveal', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '滚动',
    principle: '元素进入视口时由隐到显，用 IntersectionObserver 触发一次性入场过渡。',
    params: 'threshold: 0.4; opacity 0→1; translateY 16px→0; duration 420–520ms; stagger 80ms; once: true',
    avoid: '首屏关键内容、数据表格与需快速扫读的列表；勿每次往返都重播。'
  },
  {
    id: 'scroll-snap', cat: 'scroll', zh: '滚动吸附', en: 'Scroll Snap', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '滚动',
    principle: '滚动结束时浏览器把视口对齐到最近的吸附点，形成整页翻页的手感。',
    params: 'scroll-snap-type: y mandatory; scroll-snap-align: start; scroll-snap-stop: always',
    avoid: '单页内容高于视口的长段落；mandatory 会让中间内容无法停留查看。'
  },
  {
    id: 'scroll-driven', cat: 'scroll', zh: '滚动驱动动画', en: 'Scroll-Driven Animation', scenes: ['展示官网'], showpiece: false,
    hint: '滚动',
    principle: '把动画时间轴从时间换成滚动进度，进度即关键帧位置，无需 JS 监听。',
    params: 'animation-timeline: view(); animation-range: entry 0% cover 40%; 圆环 animation-timeline: scroll(nearest block)',
    avoid: '需兼容旧浏览器却无回退，或动画承载关键信息时。'
  },
  {
    id: 'sticky-scroll', cat: 'scroll', zh: '粘性滚动', en: 'Sticky Scroll', scenes: ['展示官网'], showpiece: false,
    hint: '滚动',
    principle: '元素在所属区块内滚到阈值后吸附，直到区块末端被下一个吸附头推走。',
    params: 'position: sticky; top: 0; z-index: 1; backdrop-filter: blur(8px); 祖先不可 overflow: hidden',
    avoid: '小屏上叠加多层吸附头会挤占大量可视空间。'
  },
  {
    id: 'horizontal-scroll', cat: 'scroll', zh: '横向滚动', en: 'Horizontal Scroll', scenes: ['展示官网'], showpiece: false,
    hint: '滚动',
    principle: '用纵向滚动距离映射横向位移，sticky 舞台里的轨道随进度水平平移。',
    params: '外层高度 = H + (trackW − W)；舞台 position: sticky; top: 0; translateX = −p × (trackW − W)',
    avoid: '移动端主流程与表单；方向反直觉，缺少进度指示时用户会迷路。'
  },
  {
    id: 'scroll-progress', cat: 'scroll', zh: '滚动进度', en: 'Scroll Progress', scenes: ['通用产品'], showpiece: false,
    hint: '滚动',
    principle: '以 scrollTop ÷ (scrollHeight − clientHeight) 计算阅读进度并可视化。',
    params: 'transform: scaleX(p); transform-origin: left; 圆环 stroke-dashoffset = C × (1 − p); p > 0.3 显示回顶按钮',
    avoid: '短页面或总长不确定的无限流，进度没有意义。'
  },
  {
    id: 'scroll-scrubbing', cat: 'scroll', zh: '滚动逐帧控制', en: 'Scroll Scrubbing', scenes: ['展示官网'], showpiece: true,
    hint: '滚动',
    principle: '把滚动进度量化为帧号逐帧绘制序列，向下滚正放、向上滚倒放。',
    params: 'frame = clamp(floor(p × 24), 0, 23)；容器内容高 400%，sticky 舞台高 25%；仅帧号变化时重绘',
    avoid: '帧资源很重的移动端页面，或用户需要快速跳过内容时。'
  },
  {
    id: 'scrollytelling', cat: 'scroll', zh: '滚动叙事', en: 'Scrollytelling', scenes: ['展示官网'], showpiece: false,
    hint: '滚动',
    principle: '叙事文字随滚动分步进入，触发图形在多个状态间过渡来讲述故事。',
    params: '激活线 = 容器中线（step.offsetTop ≤ scrollTop + H/2）；图形 transition: 500ms cubic-bezier(.2,.8,.2,1)',
    avoid: '需要反复对照查阅的数据报表；步骤绑定会妨碍自由浏览。'
  },
  {
    id: 'infinite-scroll', cat: 'scroll', zh: '无限滚动', en: 'Infinite Scroll', scenes: ['通用产品'], showpiece: false,
    hint: '滚动',
    principle: '底部哨兵进入视口即异步加载下一页，持续追加内容直到没有更多。',
    params: 'IntersectionObserver rootMargin: "0px 0px 24px 0px"; pageSize: 6; maxPages: 4; 加载中显示骨架屏',
    avoid: '需要页脚、回访定位或明确检索目标的结果页，宜用分页。'
  }
]
