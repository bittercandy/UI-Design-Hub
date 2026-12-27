import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Bold, Check, Italic, TextAlignCenter, TextAlignEnd, TextAlignStart, Underline } from 'lucide-react'
import { contrast, parseOklch } from '../../lib/contrast'

const swatches = [
  ['primary', '主色'], ['secondary', '辅助'], ['info', '信息'],
  ['success', '成功'], ['warning', '警告'], ['destructive', '危险'],
] as const

// 读取局部主题，避免多个预设并排展示时取到外层壳的配色。
export function swatchContrast(style: Pick<CSSStyleDeclaration, 'getPropertyValue'>, tone: string) {
  const bg = parseOklch(style.getPropertyValue('--' + tone))
  const fg = parseOklch(style.getPropertyValue('--' + tone + '-foreground'))
  return bg && fg ? contrast(fg, bg).toFixed(2) + '∶1' : '—'
}

export function ColorSwatchPicker() {
  const [selected, setSelected] = useState(0)
  const [tone, label] = swatches[selected]
  const [ratio, setRatio] = useState('—')
  const preview = useRef<HTMLDivElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  useEffect(() => {
    const node = preview.current
    if (!node) return
    const refresh = () => setRatio(swatchContrast(getComputedStyle(node), tone))
    refresh()
    const observer = new MutationObserver(refresh)
    for (let el: HTMLElement | null = node; el; el = el.parentElement) {
      observer.observe(el, { attributeFilter: ['class', 'style', 'data-palette', 'data-mode'] })
    }
    return () => observer.disconnect()
  }, [tone])

  function navigate(e: KeyboardEvent, index: number) {
    const start = index - index % 3
    let next = index
    switch (e.key) {
      case 'ArrowLeft': next = Math.max(start, index - 1); break
      case 'ArrowRight': next = Math.min(start + 2, index + 1); break
      case 'ArrowUp': next = index % 3; break
      case 'ArrowDown': next = index % 3 + 3; break
      case 'Home': next = e.ctrlKey ? 0 : start; break
      case 'End': next = e.ctrlKey ? swatches.length - 1 : start + 2; break
      default: return
    }
    e.preventDefault()
    setSelected(next)
    buttons.current[next]?.focus()
  }

  return <div className="w3f">
    <div className="w3f-row w3f-between"><strong>标记颜色</strong><span role="status">{label} · 对比度 {ratio}</span></div>
    <div role="grid" aria-label="语义色板">
      {[0, 3].map(start => <div key={start} role="row">
        {swatches.slice(start, start + 3).map(([key, name], offset) => {
          const i = start + offset
          return <div role="gridcell" key={key} aria-selected={selected === i}>
            <button type="button" data-tone={key} ref={node => { buttons.current[i] = node }}
              aria-label={name} tabIndex={selected === i ? 0 : -1} onClick={() => setSelected(i)}
              onKeyDown={e => navigate(e, i)}>{selected === i && <Check aria-hidden="true" />}{name}</button>
          </div>
        })}
      </div>)}
    </div>
    <div ref={preview} className="w3f-preview" data-tone={tone}>Aa　城市漫步 · {label}</div>
  </div>
}

const tools = [
  ['粗体', Bold], ['斜体', Italic], ['下划线', Underline],
  ['左对齐', TextAlignStart], ['居中', TextAlignCenter], ['右对齐', TextAlignEnd],
] as const

export function ToggleGroup() {
  const [styles, setStyles] = useState([0])
  const [align, setAlign] = useState(3)
  const [active, setActive] = useState(0)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  function navigate(e: KeyboardEvent, index: number) {
    let next: number
    switch (e.key) {
      case 'ArrowLeft': next = (index + tools.length - 1) % tools.length; break
      case 'ArrowRight': next = (index + 1) % tools.length; break
      case 'Home': next = 0; break
      case 'End': next = tools.length - 1; break
      default: return
    }
    e.preventDefault()
    setActive(next)
    buttons.current[next]?.focus()
  }

  return <div className="w3f">
    <div role="toolbar" aria-label="文字排版" className="w3f-row">
      {['文字样式', '段落对齐'].map((label, group) =>
        <div role="group" className="w3f-row" key={label} aria-label={label}>
          {tools.slice(group * 3, group * 3 + 3).map(([name, Icon], offset) => {
            const index = group * 3 + offset
            const pressed = group ? align === index : styles.includes(index)
            return <button type="button" key={name} ref={node => { buttons.current[index] = node }}
              title={name} aria-label={name} aria-pressed={pressed} tabIndex={active === index ? 0 : -1}
              onFocus={() => setActive(index)} onKeyDown={e => navigate(e, index)}
              onClick={() => {
                setActive(index)
                if (group) setAlign(index)
                else setStyles(pressed ? styles.filter(i => i !== index) : [...styles, index])
              }}><Icon aria-hidden="true" /></button>
          })}
        </div>)}
    </div>
    <div className="w3f-preview" data-align={['left', 'center', 'right'][align - 3]}
      data-bold={styles.includes(0)} data-italic={styles.includes(1)} data-underline={styles.includes(2)}>
      沿着河岸，走到旧车站。
    </div>
  </div>
}
