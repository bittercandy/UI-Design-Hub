import { useState } from 'react'
import { Check, ChevronLeft, FileText, Lock, UploadCloud, X } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Separator } from '../components/ui/card'
import { Alert } from '../components/ui/feedback'
import { Checkbox, Field, Input, Radio, Select, Switch, Textarea } from '../components/ui/form'
import { industries, invoiceTypes, scopes, steps } from '../fixtures/form'
import { cn } from '../lib/cn'

function Stepper({ current }: { current: number }) {
  return (
    <ol className="flex items-start gap-2 max-md:gap-1" aria-label="申请进度">
      {steps.map((s, i) => {
        const done = i < current, active = i === current
        return (
          <li key={s.title} className="flex flex-1 flex-col gap-2" aria-current={active ? 'step' : undefined}>
            <div className="flex items-center gap-2">
              <span className={cn('inline-flex size-7 shrink-0 items-center justify-center rounded-full border text-sm font-strong',
                done ? 'border-primary bg-primary text-primary-foreground' : active ? 'border-primary text-primary' : 'border-border text-muted-foreground')}>
                {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
              </span>
              {i < steps.length - 1 && <span className={cn('h-0.5 flex-1 rounded-full', done ? 'bg-primary' : 'bg-border')} />}
            </div>
            <div className="max-md:hidden">
              <p className={cn('text-sm', active ? 'font-strong text-foreground' : 'text-muted-foreground')}>{s.title}</p>
              <p className="text-xs text-muted-foreground">{s.note}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default function FormSample() {
  const [industry, setIndustry] = useState(industries[0])
  const [invoice, setInvoice] = useState(invoiceTypes[0])
  const [scope, setScope] = useState<Record<string, boolean>>({ store: true, pick: true, cold: false, return: false })
  const [esign, setEsign] = useState(true)
  const [notify, setNotify] = useState(false)
  const [code, setCode] = useState('91330402MA2B7K')
  const codeError = code.length !== 18 ? `统一社会信用代码应为 18 位，当前 ${code.length} 位` : undefined

  return (
    <div className="sr-page min-h-screen">
      <div className="mx-auto flex max-w-4xl flex-col gap-6 p-6 max-md:gap-4 max-md:p-3">
        <header className="flex flex-col gap-1">
          <a href="#" onClick={e => e.preventDefault()} className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground max-md:min-h-touch"><ChevronLeft className="size-4" />返回供应商列表</a>
          <h1 className="text-2xl">供应商入驻申请</h1>
          <p className="text-sm text-muted-foreground">申请编号 SR-2026-1215-042 · 提交后 2 个工作日内完成审核</p>
        </header>

        <Card className="px-6 py-5 max-md:px-4"><Stepper current={1} /></Card>

        <Alert tone="warning" title="营业执照即将到期">系统识别到执照有效期至 2027 年 1 月 3 日，入驻审核通过后请尽快上传新版。</Alert>

        <Card>
          <CardHeader><div><CardTitle>企业与资质</CardTitle><CardDescription>带 * 的为必填项，信息将用于合同与开票。</CardDescription></div></CardHeader>
          <CardContent className="grid grid-cols-2 gap-x-5 gap-y-5 max-md:grid-cols-1">
            <Field id="f-name" label="企业名称" required hint="与营业执照完全一致">
              <Input id="f-name" defaultValue="嘉兴禾川供应链管理有限公司" aria-describedby="f-name-msg" />
            </Field>
            <Field id="f-code" label="统一社会信用代码" required error={codeError} hint="18 位，含数字与大写字母">
              <Input id="f-code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} invalid={!!codeError} aria-describedby="f-code-msg" className="sr-num" />
            </Field>
            <Field id="f-industry" label="所属行业" required>
              <Select id="f-industry" value={industry} onChange={e => setIndustry(e.target.value)}>
                {industries.map(i => <option key={i}>{i}</option>)}
              </Select>
            </Field>
            <Field id="f-date" label="成立日期" required>
              <Input id="f-date" type="date" defaultValue="2019-04-18" />
            </Field>
            <Field id="f-contact" label="业务联系人" required>
              <Input id="f-contact" defaultValue="沈知微" />
            </Field>
            <Field id="f-phone" label="联系电话" hint="已实名认证，如需更换请联系客户经理">
              <div className="relative">
                <Input id="f-phone" defaultValue="138 **** 6021" disabled aria-describedby="f-phone-msg" />
                <Lock className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
              </div>
            </Field>
            <div className="col-span-2 max-md:col-span-1">
              <Field id="f-addr" label="经营地址" required hint="需与仓库实际地址一致，用于上门核验">
                <Textarea id="f-addr" defaultValue="浙江省嘉兴市南湖区大桥镇亚太路 1052 号 3 号库" rows={2} />
              </Field>
            </div>
          </CardContent>
          <Separator />
          <CardContent className="grid grid-cols-2 gap-x-5 gap-y-5 pt-5 max-md:grid-cols-1">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-strong">开票类型 <span className="text-destructive">*</span></legend>
              {invoiceTypes.map(t => <Radio key={t} name="invoice" label={t} checked={invoice === t} onChange={() => setInvoice(t)} />)}
              <Radio name="invoice" label="电子专票（暂未开放）" checked={false} disabled />
            </fieldset>
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-2 text-sm font-strong">申请服务范围 <span className="text-destructive">*</span></legend>
              {scopes.map(s => (
                <Checkbox key={s.id} label={s.label} description={s.description} checked={!!scope[s.id]}
                  disabled={s.id === 'cold'} onChange={v => setScope(p => ({ ...p, [s.id]: v }))} />
              ))}
            </fieldset>
            <div className="col-span-2 flex flex-col gap-3 max-md:col-span-1">
              <Switch label="开通电子合同签署" checked={esign} onChange={setEsign} />
              <Switch label="审核结果短信通知（需先绑定手机）" checked={notify} onChange={setNotify} disabled />
            </div>
          </CardContent>
          <Separator />
          <CardContent className="pt-5">
            <p className="mb-2 text-sm font-strong">资质文件 <span className="text-destructive">*</span></p>
            <div className="sr-well flex flex-col items-center gap-2 border-dashed px-4 py-7 text-center">
              <UploadCloud className="size-8 text-muted-foreground" />
              <p className="text-sm">拖拽文件到这里，或 <button type="button" className="text-primary underline-offset-4 hover:underline max-md:inline-flex max-md:min-h-touch max-md:min-w-touch max-md:items-center max-md:justify-center">选择文件</button></p>
              <p className="text-xs text-muted-foreground">支持 PDF、JPG，单个不超过 20 MB</p>
            </div>
            <ul className="mt-3 flex flex-col gap-2">
              {[{ n: '营业执照（副本）.pdf', s: '2.4 MB', ok: true }, { n: '食品经营许可证.jpg', s: '23.1 MB', ok: false }].map(f => (
                <li key={f.n} className={cn('flex items-center gap-3 rounded-md border px-3 py-2 text-sm', f.ok ? 'border-border' : 'border-destructive/50')}>
                  <FileText className={cn('size-4 shrink-0', f.ok ? 'text-muted-foreground' : 'text-destructive')} />
                  <span className="flex-1 truncate">{f.n}</span>
                  <span className={cn('sr-num text-xs', f.ok ? 'text-muted-foreground' : 'text-destructive')}>{f.ok ? f.s : `${f.s}，超过 20 MB 上限`}</span>
                  <button type="button" aria-label={`移除 ${f.n}`} className="rounded-sm p-1 text-muted-foreground hover:bg-accent max-md:min-h-touch max-md:min-w-touch"><X className="size-4" /></button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="sr-topbar sticky bottom-0 -mx-6 flex flex-wrap items-center justify-between gap-3 px-6 py-4 max-md:-mx-3 max-md:px-3">
          <Button variant="destructive" size="md">撤回申请</Button>
          <div className="flex gap-2 max-md:w-full max-md:[&>*]:flex-1">
            <Button variant="outline">保存草稿</Button>
            <Button disabled={!!codeError}>下一步：结算账户</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
