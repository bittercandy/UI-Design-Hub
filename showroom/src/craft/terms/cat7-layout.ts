import type { Term } from '../types'

// 布局 · Layout（11 项）
// 锁定字段：id / cat / zh / en / scenes / showpiece —— 不得修改；仅填写 hint / principle / params / avoid
export const TERMS_CAT7: Term[] = [
  {
    id: 'masonry', cat: 'layout', zh: '瀑布流布局', en: 'Masonry', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '点击',
    principle: '等宽列按“最短列优先”逐张放置卡片，高度各异也不留空洞，适合图片与灵感流。',
    params: 'columns: 3; gap: 6px; 或 JS 最短列放置 + transform 过渡 320ms; grid-template-rows: masonry 需降级',
    avoid: '内容有阅读顺序或需逐行横向比对时忌用，扫读顺序会被打乱。'
  },
  {
    id: 'split-screen', cat: 'layout', zh: '分屏', en: 'Split Screen', scenes: ['展示官网'], showpiece: false,
    hint: '拖动',
    principle: '视口一分为二并列两类内容，分隔条可拖动调整占比，两侧各自排版与滚动。',
    params: 'width: var(--split, 50%); 分隔条 role="separator" + setPointerCapture; clamp(20%, 80%); 双击复位 50%',
    avoid: '窄屏（<640px）应改为上下堆叠；两侧主次不清时忌用。'
  },
  {
    id: 'asymmetric-layout', cat: 'layout', zh: '非对称布局', en: 'Asymmetric Layout', scenes: ['展示官网'], showpiece: false,
    hint: '点击',
    principle: '刻意让两侧体量失衡（如 1.618:1）并错位排布，制造视觉重心与节奏张力。',
    params: 'grid-template-columns: 1.618fr 1fr; 次栏 translateY(14px); transition: grid-template-columns 450ms',
    avoid: '表单、数据表等需要规整对齐与高效扫读的界面忌用。'
  },
  {
    id: 'hero-section', cat: 'layout', zh: '首屏区域', en: 'Hero Section', scenes: ['展示官网'], showpiece: false,
    hint: '点击',
    principle: '首屏用一句主张、一段副文案与唯一主 CTA 抓住注意力，3 秒内讲清价值。',
    params: 'min-height: 80svh; h1: clamp(2rem, 5vw, 4rem); 1 主 CTA + 1 次按钮; 背景 radial-gradient 品牌光晕 22%',
    avoid: '后台工具与高频操作页忌用大首屏，会把核心功能挤到首屏以下。'
  },
  {
    id: 'sticky-nav', cat: 'layout', zh: '粘性导航', en: 'Sticky Nav', scenes: ['通用产品'], showpiece: false,
    hint: '滚动',
    principle: '导航 position: sticky 吸顶，滚动后补背景模糊与阴影，并按当前章节高亮。',
    params: 'position: sticky; top: 0; scrollTop > 20 时加 backdrop-filter: blur(12px) + shadow-sm; scroll-margin-top: 32px',
    avoid: '小屏忌用过高吸顶栏挤占内容，可改为下滑隐藏、上滑出现。'
  },
  {
    id: 'responsive-grid', cat: 'layout', zh: '响应式网格', en: 'Responsive Grid', scenes: ['通用产品'], showpiece: false,
    hint: '拖动',
    principle: 'auto-fill + minmax 让网格按容器宽度自动增减列数，无需手写断点。',
    params: 'grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: 6px; 组件级配 container-type: inline-size',
    avoid: '需固定列数对齐的看板、或要求严格行序的数据表忌用自动列。'
  },
  {
    id: 'fab', cat: 'layout', zh: '悬浮操作按钮', en: 'FAB', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '悬浮在内容之上的圆形主操作，点击展开速拨菜单，滚动时收起文字只留图标。',
    params: 'size: 56px; right/bottom: 16px; 展开 rotate(45deg); 子项 stagger 40ms; 遮罩 overlay 30%',
    avoid: '页面没有唯一主操作，或桌面端已有显眼主按钮时忌用。'
  },
  {
    id: 'bottom-sheet', cat: 'layout', zh: '底部面板', en: 'Bottom Sheet', scenes: ['通用产品'], showpiece: false,
    hint: '拖动',
    principle: '从底部拉起的面板，按释放速度投射落点，并弹簧吸附到收起/半屏/全屏档位。',
    params: '可见高度 snaps: [48px, 55%, 100% - 34px]; 落点 = y + v × 150ms; spring stiffness: 420, damping: 36; 越界阻尼 0.3',
    avoid: '桌面宽屏或需长期并排参考内容时忌用，改用侧栏或对话框。'
  },
  {
    id: 'drawer', cat: 'layout', zh: '抽屉', en: 'Drawer', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '从侧边滑出的导航面板，配遮罩聚焦；Esc、点遮罩或反向拖动即可关闭。',
    params: 'width: min(66%, 320px); translateX(-100%) → 0; 280ms cubic-bezier(.32,.72,0,1); 遮罩 overlay 45%; 拖过 35% 关闭',
    avoid: '桌面端主导航宜常驻侧栏；关键入口不要藏进抽屉。'
  },
  {
    id: 'lightbox', cat: 'layout', zh: '灯箱', en: 'Lightbox', scenes: ['通用产品', '展示官网'], showpiece: false,
    hint: '点击',
    principle: '点缩略图以 FLIP 从原位放大到遮罩中央，支持左右切换、滑动与 Esc 关闭。',
    params: 'FLIP: translate(dx, dy) scale(sx, sy) → none, 340ms cubic-bezier(.2,.8,.2,1); 遮罩 overlay 80% + blur(4px); 滑动阈值 40px',
    avoid: '图片本身很小或需同时对比多张时忌用，直接内联放大更好。'
  },
  {
    id: 'floating-dock', cat: 'layout', zh: '悬浮胶囊/灵动岛', en: 'Floating Dock / Morphing Pill', scenes: ['通用产品', 'AI 原生'], showpiece: false,
    hint: '悬停',
    principle: 'Dock 按指针距离余弦衰减放大邻近图标；胶囊用弹性尺寸过渡形变出更多内容。',
    params: 'scale = 1 + 0.6·cos(d / 76px · π/2); 胶囊 width/height 440ms cubic-bezier(.34,1.4,.64,1)',
    avoid: '图标超过 8 个或以触屏为主时忌用，放大难以命中且易误触。'
  }
]
