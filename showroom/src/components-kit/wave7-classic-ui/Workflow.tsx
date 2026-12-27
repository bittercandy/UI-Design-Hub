import { useEffect, useId, useRef, useState } from 'react'
import { Check, FileArchive, FileImage, FileSpreadsheet, FileText, Lock, Trash2 } from 'lucide-react'

const attachments = [
  {
    name: '冬季刊.pdf', type: 'PDF', size: '2.4 MB', detail: '12 页', icon: FileText,
    preview: <article className="w7u-paper">
      <strong>冬季刊 · 目录</strong>
      <p>01　封面故事</p><p>04　山间行记</p><p>09　摄影手记</p>
    </article>,
  },
  {
    name: '远山.png', type: '图片', size: '860 KB', detail: '1920 × 1080', icon: FileImage,
    preview: <svg viewBox="0 0 192 108" role="img" aria-label="远山与落日" className="w7u-photo">
      <circle cx="140" cy="31" r="17" fill="var(--chart-3)" />
      <path d="M0 89 52 24 97 78 119 55 192 108H0Z" fill="var(--chart-2)" />
      <path d="M0 108 49 69 81 95 143 42 192 86V108Z" fill="var(--chart-1)" />
    </svg>,
  },
  {
    name: '印量.xlsx', type: '表格', size: '36 KB', detail: '2 张工作表', icon: FileSpreadsheet,
    preview: <table aria-label="印量摘要">
      <thead><tr><th>刊期</th><th>首印</th><th>加印</th></tr></thead>
      <tbody>
        <tr><th>秋季刊</th><td>1,200</td><td>400</td></tr>
        <tr><th>冬季刊</th><td>1,500</td><td>300</td></tr>
      </tbody>
    </table>,
  },
  {
    name: '源稿.zip', type: '压缩包', size: '18 MB', detail: '3 个文件', icon: FileArchive,
    preview: <ul className="w7u-paper"><li>封面.svg</li><li>内页.pdf</li><li>版权说明.txt</li></ul>,
  },
]

export function FilePreviewCard() {
  const [files, setFiles] = useState(attachments)
  const [selected, setSelected] = useState(attachments[0])
  const [confirming, setConfirming] = useState(false)
  const [notice, setNotice] = useState('')
  const remove = useRef<HTMLButtonElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const empty = useRef<HTMLButtonElement>(null)
  const { name, type, size, detail, preview } = selected

  function close() {
    setConfirming(false)
    remove.current?.focus()
  }

  function discard() {
    const remaining = files.filter(file => file !== selected)
    const next = remaining[Math.min(files.indexOf(selected), remaining.length - 1)]
    setFiles(remaining)
    setNotice('已移除 ' + name)
    if (next) setSelected(next)
    close()
  }

  useEffect(() => {
    if (confirming) cancel.current?.focus()
    if (!files.length) empty.current?.focus()
  }, [confirming, files])

  return <div className="w7u">
    <div className="w7u-row" role="group" aria-label="选择附件">
      {files.map(file => <button type="button" key={file.name} aria-pressed={selected === file}
        onClick={() => {
          setConfirming(false)
          setSelected(file)
          setNotice('')
        }}><file.icon size="1em" aria-hidden />{file.type}</button>)}
    </div>
    {files.length > 0 ? <>
      <div className="w7u-preview">{preview}</div>
      <div className="w7u-row">
        <div aria-live="polite"><strong>{name}</strong>
          <p className="w7u-note">{type} · {size} · {detail}</p>
        </div>
        <button type="button" className="w7u-end" ref={remove} aria-expanded={confirming}
          onClick={() => setConfirming(!confirming)}><Trash2 size="1em" aria-hidden />移除</button>
      </div>
      {confirming && <div role="group" className="w7u-row w7u-line" aria-label="移除确认" onKeyDown={e => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          close()
        }
      }}>
        确认移除 {name}？
        <button type="button" className="w7u-end" ref={cancel} onClick={close}>取消</button>
        <button type="button" className="w7u-danger" onClick={discard}>确认移除</button>
      </div>}
    </> : <button type="button" ref={empty} onClick={() => {
      setFiles(attachments)
      setSelected(attachments[0])
      setNotice('')
    }}>恢复示例附件</button>}
    <span role="status" className="w7u-note">{notice}</span>
  </div>
}

const steps = [
  { title: '创建项目', label: '项目名称', hint: '如「冬季刊」', error: '请输入项目名称' },
  { title: '指定负责人', label: '负责人邮箱', hint: 'name@example.com', error: '请输入有效的邮箱地址' },
  { title: '提交审核', label: '交付说明', hint: '说明本次交付的内容', error: '请填写交付说明' },
]

export function StepperVerticalChecklist() {
  const prefix = useId()
  const [values, setValues] = useState(steps.map(() => ''))
  const [done, setDone] = useState(0)
  const [open, setOpen] = useState(0)
  const [invalid, setInvalid] = useState(-1)
  const fields = useRef<(HTMLInputElement | null)[]>([])
  const summary = useRef<HTMLSpanElement>(null)
  const advancing = useRef(false)

  useEffect(() => {
    if (!advancing.current) return
    advancing.current = false
    if (open < 0) summary.current?.focus()
    else fields.current[open]?.focus()
  }, [open])

  function complete(index: number) {
    if (index > done) return
    const value = values[index].trim()
    if (!value || (index === 1 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value))) {
      setInvalid(index)
      fields.current[index]?.focus()
      return
    }
    setInvalid(-1)
    setDone(Math.max(done, index + 1))
    advancing.current = true
    setOpen(index + 1 < steps.length ? index + 1 : -1)
  }

  return <div className="w7u">
    <span ref={summary} role="status" tabIndex={-1}>
      {done === steps.length ? '全部完成' : '已完成'} · {done} / {steps.length}
    </span>
    <ol className="w7u-steps">
      {steps.map(({ title, label, hint, error }, i) => {
        const id = prefix + '-' + i
        const locked = i > done
        return <li key={title}>
          <button type="button" className="w7u-step" aria-controls={id} aria-expanded={open === i}
            disabled={locked} aria-current={done === i ? 'step' : undefined}
            onClick={() => setOpen(open === i ? -1 : i)}>
            <span aria-hidden>{locked ? <Lock size="1em" /> : i < done ? <Check size="1em" /> : i + 1}</span>
            {title}<span className="w7u-end">{locked ? '待解锁' : i < done ? '已完成' : '待填写'}</span>
          </button>
          <div id={id} hidden={open !== i} className="w7u-field">
            <label>{label}
              <input ref={element => { fields.current[i] = element }} type={i === 1 ? 'email' : 'text'}
                disabled={locked} placeholder={hint} value={values[i]} aria-invalid={invalid === i}
                aria-describedby={invalid === i ? id + '-error' : undefined}
                onChange={e => {
                  const value = e.currentTarget.value
                  setValues(values.map((previous, j) => j === i ? value : previous))
                  setDone(Math.min(done, i))
                  setInvalid(-1)
                }} onKeyDown={e => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    complete(i)
                  }
                }} />
            </label>
            {invalid === i && <p role="alert" id={id + '-error'}>{error}</p>}
            <button type="button" className="w7u-primary" disabled={locked}
              onClick={() => complete(i)}>标记完成</button>
          </div>
        </li>
      })}
    </ol>
  </div>
}
