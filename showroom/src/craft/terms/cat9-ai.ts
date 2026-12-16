import type { Term } from '../types'

// AI 原生 UX · AI-Native UX（8 项）
// 锁定字段：id / cat / zh / en / scenes / showpiece —— 不得修改；仅填写 hint / principle / params / avoid
export const TERMS_CAT9: Term[] = [
  {
    id: 'prompt-bar', cat: 'ai', zh: '提示栏 + 意图芯片', en: 'Prompt Bar & Action Chips', scenes: ['AI 原生'], showpiece: false,
    hint: '点击',
    principle: '输入框旁按上下文给出意图芯片：空白时给起手建议，有内容时给改写动作，降低提示词门槛。',
    params: 'chips ≤ 4 个, h: 24px, gap: 4px；空输入 → starter，有内容 → action；Enter 发送，空输入 Backspace 删除意图 pill',
    avoid: '意图高度开放或专业用户偏好自由输入时，芯片会干扰并限制表达。'
  },
  {
    id: 'streaming-thinking', cat: 'ai', zh: '流式响应与思考态', en: 'Streaming & Thinking State', scenes: ['AI 原生'], showpiece: false,
    hint: '点击',
    principle: '先显示带计时的思考态与可折叠推理摘要，再逐字流式输出，全程可停止，缩短感知等待。',
    params: 'thinking 计时 100ms 步进；stream: 1 char / 32ms；caret: animation 1s steps(1) infinite；停止后保留已生成内容',
    avoid: '答案极短（<1s 返回）或必须整体校验后才能展示（如执行结果）时。'
  },
  {
    id: 'hitl-approval', cat: 'ai', zh: '人机审批卡', en: 'Human-in-the-Loop Approval Card', scenes: ['AI 原生'], showpiece: false,
    hint: '点击',
    principle: 'Agent 执行高影响操作前展示 diff 与影响范围，由人批准、拒绝或编辑参数后再执行。',
    params: 'risk ≥ medium 才拦截；diff 行: color-mix(in oklch, var(--destructive|--success) 12%, transparent)；主按钮「批准并执行」置右，Esc 取消编辑',
    avoid: '低风险、可逆的高频小操作，每次都弹审批会造成审批疲劳。'
  },
  {
    id: 'tool-chips-plan', cat: 'ai', zh: '工具调用芯片与可见计划', en: 'Tool Chips & Visible Plan', scenes: ['AI 原生'], showpiece: false,
    hint: '点击',
    principle: '先公开多步计划，再逐步执行并用芯片显示每次工具调用的状态与耗时，失败可就地重试。',
    params: 'status: todo | running | ok | fail；chip: font-mono 10px rounded-full；progress: scaleX(ok / total)；失败步显示错误码 + 重试',
    avoid: '单步即时完成的任务，展示计划与工具细节只会增加噪音。'
  },
  {
    id: 'inline-citations', cat: 'ai', zh: '内联来源与不确定性标注', en: 'Inline Citations & Uncertainty', scenes: ['AI 原生'], showpiece: false,
    hint: '悬停',
    principle: '论断旁放上标来源，悬停显示来源卡片；低置信度片段用虚下划线标出并解释原因。',
    params: 'text-decoration: underline dotted var(--warning); text-underline-offset: 3px；sup: 9px；悬停高亮被引句 bg primary 12%',
    avoid: '闲聊或创意写作等无事实断言的回复，处处标注会显得冗赘。'
  },
  {
    id: 'recoverable-agency', cat: 'ai', zh: 'AI 一键撤销', en: 'Recoverable Agency', scenes: ['AI 原生'], showpiece: false,
    hint: '点击',
    principle: 'AI 批量修改前保存原值快照，提供一键全部撤销与逐项还原，让用户敢于放手授权。',
    params: 'snapshot: before[]；Ctrl/⌘+Z 撤销全部；逐项「还原」按钮；改动行 bg primary 8% + 旧值 line-through',
    avoid: '已发出的邮件、付款等不可逆外部副作用，应改用事前审批。'
  },
  {
    id: 'memory-boundary', cat: 'ai', zh: '记忆边界指示器', en: 'Memory Boundary Indicator', scenes: ['AI 原生'], showpiece: false,
    hint: '点击',
    principle: '明确展示本次对话会 / 不会记住什么，可一键切换临时对话并逐条删除记忆，建立信任。',
    params: '开关 role="switch" aria-checked；临时对话 border-style: dashed + 记忆列表 opacity: .45；删除即时生效并 toast',
    avoid: '产品本身没有跨会话记忆时，不要展示指示器以免误导。'
  },
  {
    id: 'graceful-fallback', cat: 'ai', zh: '优雅降级', en: 'Graceful Fallback', scenes: ['AI 原生'], showpiece: false,
    hint: '点击',
    principle: '模型超时或失败时保留用户输入，降级到缓存答案或手动路径，并提供一键重试。',
    params: 'timeout: 2500ms；失败 → 缓存答案（标注时间戳）或手动路径；banner bg warning 15%；保留 input 值；一键重试并计次',
    avoid: '缓存答案可能过时且涉及金额、医疗等高风险结论时，不应静默降级。'
  }
]
