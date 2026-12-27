import { useRef, useState } from 'react'
import { Choices } from './Choices'

// 以周一为每列起点，采用固定的 UTC 日期，保证 SSR 与客户端的日期一致。
const weeks = 12
const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const counts = [1, 0, 4, 6, 8, 2, 0, 3, 5, 9, 4, 1, 0, 2, 7, 5, 1, 8, 6, 0, 0]
export const days = Array.from({ length: weeks * 7 }, (_, index) => {
  const date = new Date(Date.UTC(2026, 0, 5 + index))
  const count = counts[(index + Math.floor(index / counts.length) * 4) % counts.length]
  const level = count === 0 ? 0 : count <= 3 ? 1 : count <= 6 ? 2 : 3
  const label = (date.getUTCMonth() + 1) + '月' + date.getUTCDate() + '日，周' + weekdays[index % 7] + '，' + count + ' 次编辑'
  return { level, label }
})

export function moveDay(index: number, key: string) {
  switch (key) {
    case 'ArrowUp': return index % 7 === 0 ? index : index - 1
    case 'ArrowDown': return index % 7 === 6 ? index : index + 1
    case 'ArrowLeft': return index < 7 ? index : index - 7
    case 'ArrowRight': return index + 7 >= days.length ? index : index + 7
    case 'Home': return index % 7
    case 'End': return days.length - 7 + index % 7
  }
}

export function CalendarHeatmap() {
  const [active, setActive] = useState(days.length - 1)
  const cells = useRef<(HTMLButtonElement | null)[]>([])
  return <div className="w3-nav">
    <div className="w3-row">
      <strong>编辑记录 · 2026</strong>
      <output aria-live="polite" aria-atomic="true">{days[active].label}</output>
    </div>
    <div className="w3-heat" role="grid" aria-label="12 周编辑次数，方向键浏览">
      {weekdays.map((name, row) => <div key={name} role="row">
        <span role="rowheader">周{name}</span>
        {Array.from({ length: weeks }, (_, week) => {
          const index = week * 7 + row
          const day = days[index]
          return <div role="gridcell" key={index} aria-selected={index === active}>
            <button type="button" ref={el => { cells.current[index] = el }}
              tabIndex={index === active ? 0 : -1} aria-label={day.label} title={day.label}
              data-level={day.level} onFocus={() => setActive(index)} onClick={() => setActive(index)}
              onKeyDown={event => {
                const next = moveDay(index, event.key)
                if (next === undefined) return
                event.preventDefault()
                cells.current[next]?.focus()
              }} />
          </div>
        })}
      </div>)}
    </div>
    <div className="w3-legend" aria-label="编辑次数图例" role="group">
      {['0', '1–3', '4–6', '7+'].map((range, i) => <span key={range}><i data-level={i} />{range}</span>)}
    </div>
  </div>
}

const modes = ['Unified', 'Split'] as const
// 每对文本对应同一个视觉行。空侧表示只在另一个版本中出现。
type Line = { number: number, text: string, kind: 'same' | 'remove' | 'add' }
const source = [
  ['export const issue = {', 'export const issue = {'],
  ['  title: "海岸",', '  title: "海岸",'],
  ['  pages: 48,', '  pages: 64,'],
  [null, '  cover: "夜航",'],
  ['  draft: true,', null],
  ['}', '}'],
]

export function diffRows(mode: typeof modes[number]) {
  let before = 0
  let after = 0
  const rows: { left: Line | null, right: Line | null }[] = []
  for (const [oldText, newText] of source) {
    const same = oldText === newText
    const left: Line | null = oldText === null ? null :
      { number: ++before, text: oldText, kind: same ? 'same' : 'remove' }
    const right: Line | null = newText === null ? null :
      { number: ++after, text: newText, kind: same ? 'same' : 'add' }
    if (mode === 'Unified' && left && right && !same) {
      rows.push({ left, right: null }, { left: null, right })
    } else rows.push({ left, right })
  }
  return rows
}

function CodeLine({ line }: { line: Line | null }) {
  if (!line) return null
  const symbol = { add: '+', remove: '−', same: ' ' }[line.kind]
  return <code><span aria-label={{ add: '新增', remove: '删除', same: '不变' }[line.kind]}>{symbol}</span> {line.text}</code>
}

export function CodeDiffViewer() {
  const [mode, setMode] = useState<typeof modes[number]>('Unified')
  const split = mode === 'Split'
  return <div className="w3-nav">
    <div className="w3-row">
      <strong>issue.ts</strong>
      <Choices label="对比方式" options={modes} value={mode} onChange={setMode} />
    </div>
    <div className="w3-scroll" tabIndex={0} role="region" aria-label="代码差异">
      <table data-mode={mode}>
        <thead><tr>{split ? <><th colSpan={2}>修改前</th><th colSpan={2}>修改后</th></> :
          <><th>旧</th><th>新</th><th>变更内容</th></>}</tr></thead>
        <tbody>{diffRows(mode).map(({ left, right }, index) => split ?
          <tr key={index}>
            <td data-kind={left?.kind}>{left?.number}</td><td data-kind={left?.kind}><CodeLine line={left} /></td>
            <td data-kind={right?.kind}>{right?.number}</td><td data-kind={right?.kind}><CodeLine line={right} /></td>
          </tr> :
          <tr key={index} data-kind={(left ?? right)?.kind}>
            <td>{left?.number}</td><td>{right?.number}</td><td><CodeLine line={left ?? right} /></td>
          </tr>)}</tbody>
      </table>
    </div>
  </div>
}
