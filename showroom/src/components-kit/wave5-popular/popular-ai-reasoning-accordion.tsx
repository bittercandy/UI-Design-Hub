import { useId, useState } from 'react'
import { ChevronDown, Highlighter } from 'lucide-react'
import './popular-ai-reasoning-accordion.css'

export type Reason = { id: string; title: string; seconds: number; confidence: number; detail: string; conclusion: string }

export const QUESTION = '周六早上能带六岁的孩子去北礁赶海吗？'
export const REASONS: Reason[] = [
  { id: 'tide', title: '查潮汐表', seconds: 1.8, confidence: 98, detail: '北礁站周六低潮 05:40，潮高 0.4 米；高潮 11:52，潮高 3.1 米。', conclusion: '礁石区 07:30 前都露在水面上。' },
  { id: 'weather', title: '看天气预报', seconds: 2.4, confidence: 81, detail: '三家预报都说多云，风力从 3 级到 5 级不等，没有降雨。', conclusion: '风可能偏大，要带防风外套。' },
  { id: 'route', title: '估算路上时间', seconds: 3.1, confidence: 64, detail: '从停车场到礁石区 900 米，成人走 12 分钟。没有找到儿童步行的数据，按一半速度估算。', conclusion: '单程约 25 分钟，06:50 就要往回走。' },
  { id: 'safety', title: '核对安全提示', seconds: 1.2, confidence: 95, detail: '景区公告：北侧礁石有青苔，学龄前儿童须由成人牵手通行，栈桥 05:00 开放。', conclusion: '走南侧，全程牵着手。' }
]
export const ANSWER = '可以去。05:30 到，走南侧礁石，06:50 开始往回走。'

export const totalSeconds = (reasons: Reason[]) => Math.round(reasons.reduce((sum, { seconds }) => sum + seconds, 0) * 10) / 10

/** 把握程度同时用文字和颜色表达；低于 70 的步骤提示读者自行核实。 */
export function confidenceLevel(score: number) {
  if (score >= 90) return { text: '很有把握', tone: 'border-success' }
  if (score >= 70) return { text: '较有把握', tone: 'border-info' }
  return { text: '建议核实', tone: 'border-warning' }
}

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'

function ReasonStep({ reason, total, open, marked, onToggle }: { reason: Reason; total: number; open: boolean; marked: boolean; onToggle: () => void }) {
  const uid = useId()
  const { title, seconds, confidence, detail, conclusion } = reason
  const { text, tone } = confidenceLevel(confidence)
  return (
    <li className="border-t border-border">
      <button type="button" aria-expanded={open} aria-controls={`${uid}-detail`} onClick={onToggle} className={`grid min-h-touch w-full grid-cols-1 gap-2 rounded-md py-3 text-start ${FOCUS}`}>
        <span className="flex items-center gap-2">
          <ChevronDown aria-hidden data-open={open} className="par-chevron size-icon shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">{title}</span>
          <span className={`shrink-0 rounded-full border-2 px-2 text-xs ${tone}`}>{text} {confidence}%</span>
        </span>
        {/* 耗时条按总时长的比例画，一眼看出时间花在哪一步 */}
        <span className="flex items-center gap-2 ps-6">
          <span aria-hidden className="h-1 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round(seconds / total * 100)}%` }} /></span>
          <span className="w-12 shrink-0 text-end font-numeric text-xs tabular-nums text-muted-foreground"><span className="sr-only">用时 </span>{seconds.toFixed(1)} 秒</span>
        </span>
      </button>
      <div id={`${uid}-detail`} hidden={!open} className="par-panel ps-6 pb-4 text-sm">
        <p className="text-muted-foreground">{detail}</p>
        <p className="mt-2">{marked ? <mark className="par-mark">{conclusion}</mark> : conclusion}</p>
      </div>
    </li>
  )
}

export function PopularAiReasoningAccordionDemo({ initialShown = true, initialOpen = ['tide'], initialMarked = false }: {
  initialShown?: boolean
  initialOpen?: string[]
  initialMarked?: boolean
}) {
  const uid = useId()
  const [shown, setShown] = useState(initialShown)
  const [open, setOpen] = useState(initialOpen)
  const [marked, setMarked] = useState(initialMarked)
  const total = totalSeconds(REASONS)

  // 打开高亮时一并展开全部步骤，否则标出的结论看不见
  function toggleMarks() {
    if (!marked) {
      setShown(true)
      setOpen(REASONS.map(({ id }) => id))
    }
    setMarked(!marked)
  }

  return (
    <section aria-label="思考过程" className="rounded-lg border border-border bg-card p-5 text-card-foreground">
      <h4 className="font-heading text-lg">{QUESTION}</h4>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button type="button" aria-expanded={shown} aria-controls={`${uid}-steps`} onClick={() => setShown(!shown)} className={`inline-flex min-h-touch items-center gap-2 rounded-md text-sm text-muted-foreground hover:text-foreground ${FOCUS}`}>
          <ChevronDown aria-hidden data-open={shown} className="par-chevron size-icon" />想了 {total.toFixed(1)} 秒，共 {REASONS.length} 步
        </button>
        <button type="button" aria-pressed={marked} onClick={toggleMarks} className={`inline-flex min-h-touch items-center gap-2 rounded-md border px-3 text-sm ${marked ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card hover:bg-accent hover:text-accent-foreground'} ${FOCUS}`}>
          <Highlighter aria-hidden className="size-icon" />标出结论
        </button>
      </div>
      <ol id={`${uid}-steps`} hidden={!shown} className="par-panel mt-2">
        {REASONS.map(reason => (
          <ReasonStep
            key={reason.id}
            reason={reason}
            total={total}
            open={open.includes(reason.id)}
            marked={marked}
            onToggle={() => setOpen(open.includes(reason.id) ? open.filter(id => id !== reason.id) : [...open, reason.id])}
          />
        ))}
      </ol>
      <p className="mt-2 border-t-2 border-primary pt-4 font-strong">{ANSWER}</p>
    </section>
  )
}
