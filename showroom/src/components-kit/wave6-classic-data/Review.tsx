import { useState } from 'react'

const steps = ['报告名称', '负责人', '核对信息']
const lastStep = steps.length - 1

export function StepFormFooter() {
  const [step, setStep] = useState(0)
  const [fields, setFields] = useState(['', ''])
  const [draft, setDraft] = useState<{ step: number, fields: string[] }>()
  const [done, setDone] = useState(false)
  const valid = step === lastStep || !!fields[step].trim()
  const saved = draft?.step === step && draft.fields === fields

  return <section className="w6-data" aria-label="新建报告">
    <div className="wd-row">
      <strong>第 {step + 1} / {steps.length} 步</strong>
      <small>{steps[step]}</small>
    </div>
    {step === lastStep
      ? <div className="wd-banner">{fields.join(' · ')}</div>
      : <label className="wd-search">{steps[step]}
        <input required value={fields[step]} onChange={e => {
          const next = [...fields]
          next[step] = e.currentTarget.value
          setFields(next)
        }} />
      </label>}
    <div className="wd-footer">
      <output>{done ? '报告已确认' : valid ? '校验通过' : '请填写' + steps[step]}
        {!done && saved && ' · 草稿已保存（本次预览）'}
      </output>
      <div className="wd-row">
        <div className="wd-group">
          <button type="button" disabled={done} onClick={() => setDraft({ step, fields })}>保存草稿</button>
          {draft && !saved && !done && <button type="button" onClick={() => {
            setFields(draft.fields)
            setStep(draft.step)
          }}>恢复草稿</button>}
        </div>
        <div className="wd-group">
          <button type="button" disabled={!step} onClick={() => { setDone(false); setStep(step - 1) }}>上一步</button>
          <button type="button" className="wd-primary" disabled={!valid || done}
            onClick={() => step === lastStep ? setDone(true) : setStep(step + 1)}>
            {step === lastStep ? '确认完成' : '下一步'}
          </button>
        </div>
      </div>
    </div>
  </section>
}

const changes = [
  { label: '每日限额', before: '800 件', after: '960 件' },
  { label: '配送方式', before: '自提', after: '送货上门' },
  { label: '交接时间', before: '16:30', after: '17:00' },
]

export function InlineDiffBadge() {
  const [accepted, setAccepted] = useState<string[]>([])
  return <section className="w6-data" aria-label="配送规则变更">
    <div className="wd-row">
      <strong>规则变更</strong><output>已接受 {accepted.length} / {changes.length}</output>
    </div>
    {changes.map(({ label, before, after }) => {
      const applied = accepted.includes(label)
      return <div key={label} className="wd-row wd-diff">
        <div>
          <small>{label}</small>
          <div className="wd-group">
            {!applied && <><del>{before}</del><span aria-hidden="true">→</span></>}
            <ins>{after}</ins>
          </div>
        </div>
        <button type="button" aria-label={(applied ? '撤销' : '接受') + label + '变更'}
          onClick={() => setAccepted(applied ? accepted.filter(key => key !== label) : [...accepted, label])}>
          {applied ? '撤销' : '接受'}
        </button>
      </div>
    })}
  </section>
}
