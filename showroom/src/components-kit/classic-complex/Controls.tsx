import { useId, useRef, useState, type KeyboardEvent } from 'react'

const topics = [
  { label: '语义变量', summary: '预设决定配色，组件跟随主题。', example: '切换预设时，选中线随 var(--primary) 更新。' },
  { label: '键盘操作', summary: '每组控件只有一个 Tab 入口。', example: '按左右方向键切换标签，按 Home 或 End 直达首尾。' },
  { label: '动效降级', summary: '减少动态效果时保留选中标记。', example: '开启系统的减少动态效果选项，下划线即时切换。' },
]

export function tabTarget(index: number, key: string, count: number) {
  if (count < 1) return
  switch (key) {
    case 'Home': return 0
    case 'End': return count - 1
    case 'ArrowLeft': return (index + count - 1) % count
    case 'ArrowRight': return (index + 1) % count
  }
}

export function TabsSegmented() {
  const id = useId()
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const [tab, setTab] = useState(0)
  const [example, setExample] = useState(false)

  function move(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const next = tabTarget(i, e.key, topics.length)
    if (next === undefined) return
    e.preventDefault()
    setTab(next)
    tabs.current[next]?.focus()
  }

  return <div className="cc-kit">
    <div role="tablist" aria-label="组件规范">
      {topics.map(({ label }, i) =>
        <button type="button" key={label} role="tab" data-craft-switch-item="" data-active={tab === i}
          id={id + '-tab' + i} aria-selected={tab === i} aria-controls={id + '-panel' + i}
          ref={node => { tabs.current[i] = node }} tabIndex={tab === i ? 0 : -1}
          onClick={() => setTab(i)} onKeyDown={e => move(e, i)}>{label}</button>)}
    </div>
    <fieldset aria-label="说明方式">
      {['概要', '示例'].map((label, i) =>
        <label key={label}>
          <input type="radio" name={id} value={label} checked={example === Boolean(i)}
            onChange={() => setExample(Boolean(i))} />
          <span>{label}</span>
        </label>)}
    </fieldset>
    {topics.map((topic, i) =>
      <div key={topic.label} role="tabpanel" id={id + '-panel' + i} tabIndex={0}
        aria-labelledby={id + '-tab' + i} hidden={tab !== i}>
        {example ? topic.example : topic.summary}
      </div>)}
  </div>
}

const questions = [
  ['切换主题需要改组件吗？', '无需修改。文字、边框与背景会自动读取当前预设的语义变量。'],
  ['怎样用键盘选取命令？', '在命令面板中输入关键词，用上下键浏览，按 Enter 执行。'],
  ['能否同时展开多个问题？', '可以。再按一次标题即可单独收起这一段。'],
]

export function togglePanel(open: number[], index: number) {
  return open.includes(index) ? open.filter(item => item !== index) : [...open, index]
}

export function AccordionCollapsible() {
  const id = useId()
  const [open, setOpen] = useState([0])
  return <div className="cc-kit">
    <div className="cc-accordion">
      {questions.map(([question, answer], i) => {
        const expanded = open.includes(i)
        return <section key={question}>
          <h3>
            <button type="button" id={id + '-heading' + i} aria-expanded={expanded}
              aria-controls={id + '-answer' + i} onClick={() => setOpen(prev => togglePanel(prev, i))}>
              {question}<span aria-hidden="true">{expanded ? '−' : '+'}</span>
            </button>
          </h3>
          <div id={id + '-answer' + i} role="region" aria-labelledby={id + '-heading' + i}
            hidden={!expanded}>{answer}</div>
        </section>
      })}
    </div>
  </div>
}

const pages = ['按钮组 · 输入框 · 下拉选择', '模态对话框 · 命令面板 · 标签页', '数据表格 · 轻量提醒 · 状态徽章', '提示浮层 · 折叠面板 · 分页器']
const steps = [
  ['选品', '浏览组件，选取需要的交互模式。'],
  ['预览', '检查深浅主题与键盘操作。'],
  ['导出', '复制片段或导出组件清单。'],
]

export function pageNumber(requested: number, total: number) {
  return Math.min(total, Math.max(1, requested))
}

export function PaginationStepper() {
  const [page, setPage] = useState(1)
  const [step, setStep] = useState(0)
  return <div className="cc-kit">
    <ol aria-label="选品进度" className="cc-row cc-steps">
      {steps.map(([label], i) => <li key={label}>
        <button type="button" aria-current={step === i ? 'step' : undefined} onClick={() => setStep(i)}>
          {i + 1} {label}
        </button>
      </li>)}
    </ol>
    <p role="status">{steps[step][1]}</p>
    <div className="cc-page" role="status">第 {page} 页 · {pages[page - 1]}</div>
    <nav aria-label="组件分页" className="cc-row">
      <button type="button" disabled={page === 1} aria-label="上一页"
        onClick={() => setPage(p => pageNumber(p - 1, pages.length))}>←</button>
      {pages.map((name, i) =>
        <button type="button" key={name} aria-label={`第 ${i + 1} 页`}
          aria-current={page === i + 1 ? 'page' : undefined} onClick={() => setPage(i + 1)}>{i + 1}</button>)}
      <button type="button" disabled={page === pages.length} aria-label="下一页"
        onClick={() => setPage(p => pageNumber(p + 1, pages.length))}>→</button>
    </nav>
  </div>
}
