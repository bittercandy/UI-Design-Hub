import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, Info, TriangleAlert, Upload, X } from 'lucide-react'

type UploadItem = { id: number, name: string, status: '上传中' | '已完成' | '失败' }
export const examples: UploadItem[] = [
  { id: 1, name: '目录.md', status: '已完成' },
  { id: 2, name: '封面.pdf', status: '失败' },
]

export function updateQueue(items: UploadItem[], id: number, action: 'remove' | 'retry' | 'finish') {
  if (action === 'remove') return items.filter(item => item.id !== id)
  return items.map((item): UploadItem => {
    if (item.id !== id) return item
    if (action === 'retry' && item.status === '失败') return { ...item, status: '上传中' }
    if (action === 'finish' && item.status === '上传中') return { ...item, status: '已完成' }
    return item
  })
}

function UploadRow({ item, change }: {
  item: UploadItem, change: (id: number, action: 'retry' | 'finish' | 'remove') => void
}) {
  const remove = useRef<HTMLButtonElement>(null)
  const { id, name, status } = item
  useEffect(() => {
    if (status !== '上传中') return
    const timer = window.setTimeout(() => change(id, 'finish'), 1200)
    return () => window.clearTimeout(timer)
  }, [change, id, status])

  return <li className="w2-row">
    <div className="w2-filename">{name}<p role="status">{status}</p></div>
    {status === '失败' && <button type="button" aria-label={'重试 ' + name}
      onClick={() => { remove.current?.focus(); change(id, 'retry') }}>重试</button>}
    <button type="button" ref={remove} aria-label={'移除 ' + name}
      onClick={() => change(id, 'remove')}><X aria-hidden="true" /></button>
  </li>
}

export function FileDropzone() {
  const [items, setItems] = useState(examples)
  const [dragging, setDragging] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const nextId = useRef(examples.length + 1)
  const hint = useId()

  const change = useCallback((id: number, action: 'retry' | 'finish' | 'remove') => {
    if (action === 'remove') addButton.current?.focus()
    setItems(prev => updateQueue(prev, id, action))
  }, [])

  function add(names: string[]) {
    const added = names.map((name): UploadItem => ({ id: nextId.current++, name, status: '上传中' }))
    setItems(prev => [...prev, ...added])
  }

  return <div className="w2-data">
    <div className="w2-drop" data-dragging={dragging}
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={e => { if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setDragging(false) }}
      onDrop={e => {
        e.preventDefault()
        setDragging(false)
        add(Array.from(e.dataTransfer.files, file => file.name))
      }}>
      <Upload aria-hidden="true" />
      <p id={hint}>拖放文件到这里，仅模拟上传</p>
      <input type="file" multiple hidden ref={picker} aria-label="本地文件"
        onChange={e => {
          add(Array.from(e.target.files ?? [], file => file.name))
          e.target.value = ''
        }} />
      <div className="w2-row">
        <button type="button" ref={addButton} aria-describedby={hint}
          onClick={() => picker.current?.click()}>选择文件</button>
        <button type="button" onClick={() => add(['样张-' + nextId.current + '.jpg'])}>模拟添加</button>
      </div>
    </div>
    <output>上传队列 · 已完成 {items.filter(item => item.status === '已完成').length} / {items.length}</output>
    <ul className="w2-queue" aria-label="上传队列">
      {items.map(item => <UploadRow key={item.id} item={item} change={change} />)}
    </ul>
  </div>
}

export const alerts = {
  info: { label: '信息', title: '春季特刊正在校对', detail: '可在预览中添加批注。', Icon: Info },
  success: { label: '成功', title: '春季特刊已发布', detail: '分享链接已生成。', Icon: CircleCheck },
  warning: { label: '警告', title: '还有两处批注待确认', detail: '发布前请检查封面和目录。', Icon: TriangleAlert },
  error: { label: '错误', title: '发布失败', detail: '封面上传失败，请重试。', Icon: CircleAlert },
}
type Tone = keyof typeof alerts
export function alertState(action: Tone | 'close' | 'reset') {
  const tone = action === 'reset' || action === 'close' ? 'info' : action
  return { tone, open: action !== 'close', role: tone === 'error' ? 'alert' : 'status' } as const
}

export function AlertBanner() {
  const [state, setState] = useState(alertState('info'))
  const reset = useRef<HTMLButtonElement>(null)
  const { tone, open, role } = state
  const { Icon, title, detail } = alerts[tone]
  const hint = useId()
  return <div className="w2-data">
    <div className="w2-row" role="group" aria-label="提示类型">
      {(Object.keys(alerts) as Tone[]).map(key => <button key={key} type="button"
        aria-pressed={open && tone === key} onClick={() => setState(alertState(key))}>
        {alerts[key].label}
      </button>)}
      <button type="button" ref={reset} onClick={() => setState(alertState('reset'))}>重置</button>
    </div>
    {open && <div className="w2-notice" data-tone={tone}>
      <div className="w2-row">
        <Icon aria-hidden="true" /><strong role={role} aria-describedby={hint}>{title}</strong>
        <button type="button" aria-label="关闭公告" onClick={() => {
          reset.current?.focus()
          setState(alertState('close'))
        }}><X aria-hidden="true" /></button>
      </div>
      <p id={hint}>{detail}</p>
    </div>}
  </div>
}
