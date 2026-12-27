import { useId, useRef, useState } from 'react'
import { Check, ChevronRight, Ellipsis } from 'lucide-react'

const path = ['编辑部', '期刊', '冬季刊', '专栏', '城市漫步']

export function Breadcrumb() {
  const [expanded, setExpanded] = useState(false)
  const [current, setCurrent] = useState(path.length - 1)
  const toggle = useRef<HTMLButtonElement>(null)
  const nav = useRef<HTMLElement>(null)
  const canFold = current > 2

  return <div className="w2c">
    <nav ref={nav} tabIndex={-1} aria-label="面包屑" onKeyDown={event => {
      if (event.key !== 'Escape' || !expanded) return
      event.preventDefault()
      event.stopPropagation()
      setExpanded(false)
      toggle.current?.focus()
    }}>
      <ol className="w2c-row">
        {path.slice(0, current + 1).map((name, index) => {
          const inner = canFold && index > 0 && index < current
          if (inner && !expanded && index !== 1) return null
          return <li className="w2c-row" key={name}>
            {index > 0 && <ChevronRight aria-hidden="true" />}
            {canFold && index === 1 &&
              <button type="button" ref={toggle} aria-expanded={expanded}
                aria-label={expanded ? '折叠中间路径' : '展开中间路径'} onClick={() => setExpanded(!expanded)}>
                <Ellipsis aria-hidden="true" />
              </button>}
            {index === current ? <strong aria-current="page">{name}</strong>
              : (!inner || expanded) &&
                <button type="button" onClick={() => {
                  setCurrent(index)
                  setExpanded(false)
                  nav.current?.focus()
                }}>{name}</button>}
          </li>
        })}
      </ol>
    </nav>
    {current !== path.length - 1 && <button type="button" onClick={() => {
      setCurrent(path.length - 1)
      nav.current?.focus()
    }}>返回《城市漫步》</button>}
  </div>
}

const steps = ['选稿', '校对', '交付']
const notes = ['已选《城市漫步》，下一步核对图文。', '封面署名与目录页码已核对。', '终校稿已就绪，可以交付。', '《城市漫步》已交付。']

export function Stepper() {
  const [step, setStep] = useState(0)
  const done = step === steps.length
  return <div className="w2c">
    <ol className="w2c-steps" aria-label="出版进度">
      {steps.map((name, index) =>
        <li key={name} aria-current={index === step ? 'step' : undefined} data-done={index < step}>
          <span>{index < step ? <Check aria-label="已完成" role="img" /> : index + 1}</span>
          {name}
        </li>)}
    </ol>
    <p role="status">{notes[step]}</p>
    <div className="w2c-row">
      <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)}>上一步</button>
      <button type="button" className="w2c-primary" onClick={() => setStep(done ? 0 : step + 1)}>
        {done ? '重新开始' : step === steps.length - 1 ? '完成' : '下一步'}
      </button>
    </div>
  </div>
}

const views = ['列表', '网格', '时间线']

export function SegmentedControl() {
  const id = useId()
  const [view, setView] = useState(0)
  const [cover, setCover] = useState(true)
  const radios = useRef<(HTMLButtonElement | null)[]>([])

  return <div className="w2c">
    <div className="w2c-segments" role="radiogroup" aria-label="文稿视图">
      {views.map((name, index) =>
        <button key={name} type="button" role="radio" aria-checked={view === index}
          ref={node => { radios.current[index] = node }} tabIndex={view === index ? 0 : -1}
          onClick={() => setView(index)} onKeyDown={event => {
            let next: number
            switch (event.key) {
              case 'ArrowLeft': case 'ArrowUp': next = (index + views.length - 1) % views.length; break
              case 'ArrowRight': case 'ArrowDown': next = (index + 1) % views.length; break
              case 'Home': next = 0; break
              case 'End': next = views.length - 1; break
              default: return
            }
            event.preventDefault()
            setView(next)
            radios.current[next]?.focus()
          }}>{name}</button>)}
    </div>
    <div className="w2c-row w2c-between">
      <span id={id}>显示封面</span>
      <button type="button" role="switch" aria-checked={cover} aria-labelledby={id}
        onClick={() => setCover(!cover)}><span /></button>
    </div>
    <span role="status">{views[view]}视图 · {cover ? '含封面' : '仅文字'}</span>
  </div>
}
