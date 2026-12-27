import { useState, type KeyboardEvent } from 'react'

const files = [
  { dir: 'src', name: 'worker.ts', plus: 48, minus: 12 },
  { dir: 'src', name: 'metrics.ts', plus: 36, minus: 0 },
  { dir: 'src', name: 'legacy.ts', plus: 0, minus: 54 },
  { dir: 'tests', name: 'worker.test.ts', plus: 21, minus: 4 },
  { dir: 'tests', name: 'metrics.test.ts', plus: 19, minus: 0 },
].map(file => ({ ...file, status: !file.plus ? '删除' : !file.minus ? '新增' : '修改' }))

export function DiffStatPill() {
  const [filter, setFilter] = useState('全部')
  const visible = files.filter(f => filter === '全部' || f.status === filter)
  const plus = visible.reduce((sum, f) => sum + f.plus, 0)
  const minus = visible.reduce((sum, f) => sum + f.minus, 0)
  const directories = [...new Set(visible.map(f => f.dir))]
  return <section className="w5-ops" aria-label="Git 文件变更">
    <div className="ops-row">
      <output>{visible.length} 个文件 · +{plus} / −{minus}</output>
      <div className="ops-diff" role="img" aria-label={'新增 ' + plus + ' 行，删除 ' + minus + ' 行'}>
        <i data-status="新增" style={{ flexGrow: plus }} />
        <i data-status="删除" style={{ flexGrow: minus }} />
      </div>
    </div>
    <div className="ops-group">{['全部', '修改', '新增', '删除'].map(status =>
      <button type="button" key={status} aria-pressed={filter === status}
        onClick={() => setFilter(status)}>{status}</button>)}</div>
    {directories.map(dir => <details key={dir} open>
      <summary>{dir}/</summary>
      <ul>{visible.filter(f => f.dir === dir).map(f => <li className="ops-row" key={f.name}>
        <span>{f.name}</span>
        <span className="ops-group">+{f.plus} −{f.minus}<small data-status={f.status}>{f.status}</small></span>
      </li>)}</ul>
    </details>)}
  </section>
}

const defaultBinding = 'Ctrl + Shift + R'
const reserved = new Map([
  ['Ctrl + K', '命令面板'], ['Meta + K', '命令面板'],
  ['Ctrl + S', '保存'], ['Meta + S', '保存'],
])

export function KeyboardMacroRecorder() {
  const [binding, bind] = useState(defaultBinding)
  const [recording, record] = useState(false)
  const [message, report] = useState('选择录制，再按下组合键。')

  function stop(text: string) {
    record(false)
    report(text)
  }
  function capture(event: KeyboardEvent<HTMLButtonElement>) {
    if (!recording || event.key === 'Tab') return
    event.preventDefault()
    event.stopPropagation()
    if (event.repeat || event.nativeEvent?.isComposing) return
    if (['Escape', 'Enter', ' '].includes(event.key)) return stop('已取消，保留原快捷键。')
    if (['Shift', 'Control', 'Meta', 'Alt'].includes(event.key)) return
    const modifiers = [event.ctrlKey && 'Ctrl', event.altKey && 'Alt', event.shiftKey && 'Shift',
      event.metaKey && 'Meta'].filter(Boolean)
    if (!modifiers.length || !/^[a-z0-9]$/i.test(event.key)) {
      report('请同时按修饰键和一个字母或数字。')
      return
    }
    const combination = [...modifiers, event.key.toUpperCase()].join(' + ')
    const conflict = reserved.get(combination)
    if (conflict) {
      report(combination + ' 与「' + conflict + '」冲突，请重试。')
      return
    }
    bind(combination)
    stop('已绑定 ' + combination)
  }
  return <section className="w5-ops" aria-label="快捷键录入">
    <div className="ops-row"><strong>重新运行任务</strong>
      <span className="ops-group" aria-label={binding}>{binding.split(' + ').map(key => <kbd key={key}>{key}</kbd>)}</span>
    </div>
    <div className="ops-group">
      <button type="button" aria-pressed={recording} onKeyDown={capture}
        onBlur={() => { if (recording) stop('录制结束，保留原快捷键。') }}
        onClick={event => {
          if (recording) return stop('已取消，保留原快捷键。')
          event.currentTarget.focus()
          record(true)
          report('等待组合键 · Esc 取消')
        }}>{recording ? '取消录制' : '录制快捷键'}</button>
      <button type="button" onClick={() => { bind(defaultBinding); stop('已恢复 ' + defaultBinding) }}>恢复默认</button>
    </div>
    <output aria-live="polite">{message}</output>
    <small>Ctrl、Alt、Shift 或 Meta 搭配字母或数字。Ctrl / Meta + K、S 已占用。</small>
  </section>
}
