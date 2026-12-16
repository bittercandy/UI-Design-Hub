import { useState } from 'react'
import {
  ArrowLeft, ArrowRight, Check, CircleHelp, CreditCard, FileCheck2, Hospital, IdCard, MapPinned,
  Printer, Volume2, VolumeX
} from 'lucide-react'
import { cn } from '../lib/cn'

const STEPS = ['身份核验', '选择业务', '确认信息', '办理完成'] as const
const SERVICES = [
  { id: 'query', icon: CreditCard, title: '医保缴费查询', desc: '查看近 12 个月缴费记录' },
  { id: 'claim', icon: Hospital, title: '门诊费用报销', desc: '提交门诊票据，3 个工作日到账' },
  { id: 'remote', icon: MapPinned, title: '异地就医备案', desc: '长期居住或临时外出就医' },
  { id: 'print', icon: Printer, title: '打印参保凭证', desc: '盖章凭证，可用于办理入学' }
] as const
const SCALES = [
  { label: '标准', body: 'text-lg', h: 'text-3xl', btn: 'text-xl' },
  { label: '大字', body: 'text-xl', h: 'text-4xl', btn: 'text-2xl' },
  { label: '特大', body: 'text-2xl', h: 'text-5xl', btn: 'text-3xl' }
] as const

const FOCUS = 'focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ring'

export default function HighContrastKiosk() {
  const [step, setStep] = useState(0)
  const [scale, setScale] = useState(1)
  const [voice, setVoice] = useState(true)
  const [service, setService] = useState<(typeof SERVICES)[number]['id'] | null>(null)
  const [helpCalled, setHelpCalled] = useState(false)
  const s = SCALES[scale]
  const svc = SERVICES.find(x => x.id === service)

  const next = () => setStep(v => Math.min(STEPS.length - 1, v + 1))
  const back = () => setStep(v => Math.max(0, v - 1))
  const restart = () => { setStep(0); setService(null) }

  return (
    <div className={cn('mx-auto flex w-full max-w-[1680px] flex-col bg-background text-foreground', s.body)}>
      <header className="flex flex-wrap items-center gap-4 border-b-4 border-foreground px-4 py-4 lg:px-10">
        <IdCard className="size-10 text-primary" aria-hidden />
        <div className="mr-auto">
          <h1 className={cn('sr-h', s.h)}>医保自助服务终端</h1>
          <p className="text-muted-foreground">市医疗保障局 · 第 3 号机 · 社区服务中心一楼</p>
        </div>
        <div className="flex flex-wrap gap-3" role="group" aria-label="字号">
          {SCALES.map((x, i) => (
            <button key={x.label} type="button" onClick={() => setScale(i)} aria-pressed={scale === i}
              className={cn('min-h-14 min-w-20 rounded-md border-4 px-4 font-strong', FOCUS, scale === i ? 'border-foreground bg-foreground text-background' : 'border-foreground bg-background')}>
              {x.label}
            </button>
          ))}
          <button type="button" onClick={() => setVoice(v => !v)} aria-pressed={voice}
            className={cn('flex min-h-14 items-center gap-2 rounded-md border-4 border-foreground px-4 font-strong', FOCUS)}>
            {voice ? <Volume2 className="size-7" aria-hidden /> : <VolumeX className="size-7" aria-hidden />}语音{voice ? '开' : '关'}
          </button>
        </div>
      </header>

      <nav aria-label="办理步骤" className="px-4 py-6 lg:px-10">
        <ol className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {STEPS.map((t, i) => (
            <li key={t} aria-current={i === step ? 'step' : undefined}
              className={cn('flex items-center gap-3 rounded-md border-4 p-3 font-strong',
                i === step ? 'border-primary bg-primary text-primary-foreground' : i < step ? 'border-foreground' : 'border-border text-muted-foreground')}>
              <span className={cn('grid size-12 shrink-0 place-items-center rounded-full border-4', i === step ? 'border-primary-foreground' : 'border-current')}>
                {i < step ? <Check className="size-6" strokeWidth={3} aria-hidden /> : <span className="sr-num">{i + 1}</span>}
              </span>
              {t}
            </li>
          ))}
        </ol>
      </nav>

      <main className="flex-1 px-4 pb-6 lg:px-10" aria-live="polite">
        {step === 0 && (
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-md border-4 border-foreground p-8">
              <h2 className={cn('sr-h mb-4', s.h)}>请刷社保卡或身份证</h2>
              <p className="mb-6">将卡片平放在屏幕下方的感应区，听到“滴”声后即可。</p>
              <div className="grid place-items-center rounded-md border-4 border-dashed border-foreground py-12">
                <IdCard className="size-24" aria-hidden />
              </div>
            </div>
            <div className="flex flex-col gap-4">
              <button type="button" onClick={next} className={cn('flex min-h-24 items-center justify-center gap-3 rounded-md bg-primary px-6 font-strong text-primary-foreground', s.btn, FOCUS)}>
                <IdCard className="size-9" aria-hidden />模拟刷卡成功
              </button>
              <button type="button" onClick={next} className={cn('flex min-h-24 items-center justify-center gap-3 rounded-md border-4 border-foreground bg-background px-6 font-strong', s.btn, FOCUS)}>
                <FileCheck2 className="size-9" aria-hidden />使用医保电子凭证扫码
              </button>
            </div>
          </section>
        )}

        {step === 1 && (
          <section>
            <h2 className={cn('sr-h mb-6', s.h)}>您好，张建国。请选择要办理的业务</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {SERVICES.map(x => (
                <button key={x.id} type="button" onClick={() => { setService(x.id); next() }}
                  className={cn('flex min-h-32 items-center gap-5 rounded-md border-4 border-foreground bg-background p-6 text-left hover:bg-foreground hover:text-background', FOCUS)}>
                  <x.icon className="size-14 shrink-0" aria-hidden />
                  <span>
                    <span className={cn('block font-strong', s.btn)}>{x.title}</span>
                    <span className="mt-1 block">{x.desc}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {step === 2 && svc && (
          <section className="rounded-md border-4 border-foreground p-8">
            <h2 className={cn('sr-h mb-6', s.h)}>请核对以下信息</h2>
            <dl className="grid gap-x-8 gap-y-4 md:grid-cols-[auto_1fr]">
              <dt className="font-strong">办理业务</dt><dd>{svc.title}</dd>
              <dt className="font-strong">参保人</dt><dd>张建国（身份证尾号 4418）</dd>
              <dt className="font-strong">参保类型</dt><dd>城镇职工基本医疗保险</dd>
              <dt className="font-strong">账户余额</dt><dd className="sr-num font-strong">3,286.40 元</dd>
            </dl>
          </section>
        )}

        {step === 3 && svc && (
          <section className="rounded-md border-4 border-success p-8 text-center">
            <Check className="mx-auto size-20 rounded-full bg-success p-3 text-success-foreground" strokeWidth={3} aria-hidden />
            <h2 className={cn('sr-h mt-6', s.h)}>{svc.title} 已办理完成</h2>
            <p className="mt-3">回执编号 <span className="sr-num font-strong">YB-20261215-0937</span>，凭证已从右侧出纸口打印。</p>
            <button type="button" onClick={restart} className={cn('mx-auto mt-8 flex min-h-20 items-center justify-center gap-3 rounded-md bg-primary px-10 font-strong text-primary-foreground', s.btn, FOCUS)}>
              返回首页
            </button>
          </section>
        )}
      </main>

      <footer className="flex flex-wrap items-center gap-4 border-t-4 border-foreground px-4 py-4 lg:px-10">
        <button type="button" disabled={step === 0 || step === 3} onClick={back}
          className={cn('flex min-h-16 items-center gap-2 rounded-md border-4 border-foreground bg-background px-8 font-strong disabled:opacity-40', s.btn, FOCUS)}>
          <ArrowLeft className="size-8" aria-hidden />上一步
        </button>
        <button type="button" onClick={() => setHelpCalled(true)}
          className={cn('flex min-h-16 items-center gap-2 rounded-md border-4 border-warning bg-warning px-6 font-strong text-warning-foreground', s.btn, FOCUS)}>
          <CircleHelp className="size-8" aria-hidden />{helpCalled ? '工作人员正在赶来' : '呼叫工作人员'}
        </button>
        {step === 2 && (
          <button type="button" onClick={next} className={cn('ml-auto flex min-h-16 items-center gap-2 rounded-md bg-primary px-10 font-strong text-primary-foreground', s.btn, FOCUS)}>
            确认办理<ArrowRight className="size-8" aria-hidden />
          </button>
        )}
      </footer>
    </div>
  )
}
