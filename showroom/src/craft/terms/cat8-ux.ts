import type { Term } from '../types'

// UX 模式 · UX Patterns（14 项）
// 锁定字段：id / cat / zh / en / scenes / showpiece —— 不得修改；仅填写 hint / principle / params / avoid
export const TERMS_CAT8: Term[] = [
  {
    id: 'command-palette', cat: 'ux', zh: '命令面板', en: 'Command Palette (⌘K)', scenes: ['通用产品', 'AI 原生'], showpiece: false,
    hint: '按键',
    principle: '全局快捷键唤起可搜索的命令列表，键盘输入即过滤、上下选择、回车执行，免去层层菜单。',
    params: 'trigger: (e.metaKey||e.ctrlKey)&&e.key==="k"; fuzzy: subsequence; role="combobox" + aria-activedescendant; maxH: 320px',
    avoid: '命令少于 5 个或用户主要用触屏时，直接放按钮更快。'
  },
  {
    id: 'drag-drop', cat: 'ux', zh: '拖放', en: 'Drag & Drop', scenes: ['通用产品'], showpiece: false,
    hint: '拖动',
    principle: '指针捕获后让元素跟随手指，按位置实时计算插入槽位，松手时提交顺序或归属变更。',
    params: 'pointerdown → setPointerCapture; touch-action: none; slot = round((y - top) / 32); ghost: rotate(-2deg) scale(1.04)',
    avoid: '精确排序或无障碍要求高时，务必同时提供键盘/菜单替代方案。'
  },
  {
    id: 'autocomplete', cat: 'ux', zh: '自动补全', en: 'Autocomplete', scenes: ['通用产品', 'AI 原生'], showpiece: false,
    hint: '输入',
    principle: '边输入边给出前缀匹配建议，行内幽灵文本预示补全结果，Tab 或回车一键采纳。',
    params: 'debounce: 120ms; maxItems: 5; accept: Tab / ArrowRight; aria-autocomplete="both"; 前缀优先 + 包含次之',
    avoid: '自由文本（如密码、正文）或候选集极大且无排序时不要强推建议。'
  },
  {
    id: 'debounce', cat: 'ux', zh: '防抖', en: 'Debounce', scenes: ['通用产品'], showpiece: false,
    hint: '输入',
    principle: '连续触发时不断重置计时器，只有停止输入达到延迟才执行一次，用于削减请求量。',
    params: 'delay: 300ms（搜索 250–400ms）; clearTimeout(t); t = setTimeout(fn, delay); 卸载时 clearTimeout',
    avoid: '需要实时连续反馈（拖动、滚动跟随）时用节流 throttle 而非防抖。'
  },
  {
    id: 'inline-edit', cat: 'ux', zh: '内联编辑', en: 'Inline Edit', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '点击文本原位切换为输入框，Enter 保存、Esc 取消、失焦提交，校验失败就地提示。',
    params: 'display ↔ input 同尺寸; onFocus: select(); Enter=save, Esc=cancel, blur=save; aria-invalid + shake 360ms',
    avoid: '多字段联动、需整体校验或改动风险高时，应使用完整表单。'
  },
  {
    id: 'progressive-disclosure', cat: 'ux', zh: '渐进式披露', en: 'Progressive Disclosure', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '默认只露出高频选项，低频细节折叠在“高级”后按需展开，降低初次认知负担。',
    params: 'grid-template-rows: 0fr → 1fr; transition: 300ms ease-out; aria-expanded + aria-controls; 折叠区 inert',
    avoid: '关键信息或必填项不能藏起来；多数用户都要用到的设置应直接展示。'
  },
  {
    id: 'undo-pattern', cat: 'ux', zh: '撤销模式', en: 'Undo Pattern', scenes: ['通用产品'], showpiece: false,
    hint: '点击',
    principle: '删除立即生效但延迟真正提交，倒计时 toast 内可撤销，用可逆替代确认弹窗。',
    params: 'undoWindow: 5000ms; hover/focus 暂停计时; ⌘Z 撤销; 新删除提交上一条; role="status"',
    avoid: '不可逆的外部副作用（已发送邮件、支付）无法真正撤销时不要假装可撤。'
  },
  {
    id: 'long-press', cat: 'ux', zh: '长按', en: 'Long Press', scenes: ['通用产品'], showpiece: false,
    hint: '长按',
    principle: '按住持续计时，环形进度给出剩余时间，满时触发，提前松手则回退取消。',
    params: 'duration: 500–800ms; stroke-dashoffset = C × (1 − p); retract: 220ms; contextmenu: preventDefault',
    avoid: '唯一入口不要只靠长按，用户难以发现；高频操作也会显得拖沓。'
  },
  {
    id: 'swipe-actions', cat: 'ux', zh: '滑动操作', en: 'Swipe Actions', scenes: ['通用产品'], showpiece: false,
    hint: '拖动',
    principle: '列表项横向滑动露出背后操作，超过半宽吸附打开，滑到底直接执行主操作。',
    params: 'actionW: 112px; snap: x < −56 → open; fullSwipe: x < −60% width; transition: 240ms cubic-bezier(.2,.8,.2,1)',
    avoid: '桌面端鼠标为主或操作具破坏性且无撤销时，应提供可见按钮。'
  },
  {
    id: 'rubber-banding', cat: 'ux', zh: '橡皮筋效果', en: 'Rubber Banding', scenes: ['通用产品'], showpiece: false,
    hint: '拖动',
    principle: '越过边界后位移按阻尼公式递减，手指越拉越费力，松手弹簧回到边界。',
    params: 'offset = (1 − 1 / (d × c / dim + 1)) × dim; c: 0.55; spring: stiffness 320, damping 30',
    avoid: '有明确硬边界语义（如进度、音量）的控件不该“拉过头”。'
  },
  {
    id: 'coyote-time', cat: 'ux', zh: '土狼时间', en: 'Coyote Time', scenes: ['游戏手感'], showpiece: false,
    hint: '按键',
    principle: '角色离开平台边缘后仍保留短暂起跳窗口，补偿人眼与按键延迟，让操作“感觉公平”。',
    params: 'coyoteMs: 80–150; canJump = grounded || (t − leftGroundAt ≤ coyoteMs && !jumped); 常与 jumpBuffer 100ms 搭配',
    avoid: '竞技精确判定或以“跳得准”为核心挑战的关卡，宽限会削弱难度设计。'
  },
  {
    id: 'optimistic-ui', cat: 'ux', zh: '乐观 UI', en: 'Optimistic UI', scenes: ['通用产品', 'AI 原生'], showpiece: false,
    hint: '点击',
    principle: '操作先按成功更新界面，请求在后台进行，失败时回滚到服务端确认状态并提示。',
    params: 'apply(next) → request → ok ? commit : rollback(serverState); 仅最新请求可回滚; toast 提示失败',
    avoid: '支付、删除账号等失败代价高或成功率低的操作，应等服务端确认。'
  },
  {
    id: 'perceived-latency', cat: 'ux', zh: '感知延迟', en: 'Perceived Latency', scenes: ['通用产品', 'AI 原生'], showpiece: false,
    hint: '点击',
    principle: '实际耗时不变，用即时反馈、骨架与先快后慢的假进度占据注意力，主观等待更短。',
    params: 'progress: 0 → 88% (cubic-bezier(.1,.7,.2,1)) 后等待; 乐观占位 opacity: .55; 反馈应在 100ms 内出现',
    avoid: '真实延迟已低于 100ms 时，额外的加载动画反而显得更慢。'
  },
  {
    id: 'shimmer-skeleton', cat: 'ux', zh: '骨架屏扫光', en: 'Shimmer Skeleton', scenes: ['通用产品', 'AI 原生'], showpiece: false,
    hint: '自动',
    principle: '用与真实内容同尺寸的占位块和扫光暗示正在加载，加载后原位替换不跳动。',
    params: '::after translateX(-100% → 100%) 1.4s infinite; highlight: color-mix(in oklch, white 38%, transparent)',
    avoid: '加载 < 300ms 时会闪烁；内容结构未知时骨架会与实际不符。'
  }
]
