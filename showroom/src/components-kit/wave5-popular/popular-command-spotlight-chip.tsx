import { useEffect, useId, useReducer, type SyntheticEvent } from 'react'
import { Check, CornerDownLeft, Heading, ListChecks, MessageCircle, SpellCheck, Square, type LucideIcon } from 'lucide-react'
import './popular-command-spotlight-chip.css'

/** 与样式中扫光、进度的时长一致。 */
export const RUN_MS = 1600

export type SpotCommand = { id: string; label: string; Icon: LucideIcon; prompt: string; result: string }
export type RunState = { phase: 'idle' | 'running' | 'done'; id: string | null; text: string; run: number }
export type RunAction = { type: 'fill'; command: SpotCommand } | { type: 'edit'; text: string } | { type: 'submit' } | { type: 'finish' } | { type: 'stop' }

export const SOURCE = '十一月以后，岛上只剩下老韩和一只不太理人的猫。补给船每周靠崖一次，这是他守塔的最后一个冬天。'
export const COMMANDS: SpotCommand[] = [
  { id: 'points', label: '提炼要点', Icon: ListChecks, prompt: '用一句话概括这段稿子', result: '老韩独自守塔，靠每周一班补给船与岸上往来，今年是最后一个冬天。' },
  { id: 'spoken', label: '改成口语', Icon: MessageCircle, prompt: '把这段稿子改成说话的语气', result: '入冬以后啊，岛上就剩老韩，还有一只不爱搭理人的猫。船一周才来一趟。守完这个冬天，他就下岛了。' },
  { id: 'typo', label: '查错别字', Icon: SpellCheck, prompt: '检查这段稿子里的错别字', result: '发现 1 处：“每周靠崖一次”应为“每周靠岸一次”。' },
  { id: 'title', label: '拟标题', Icon: Heading, prompt: '给这段稿子拟三个标题', result: '《最后一班岗》《老韩与猫》《灯还亮着》' }
]
export const CUSTOM_RESULT = '这是一条自定义指令，接入模型后结果会显示在这里。'

/** 点胶囊即填入并执行；改动文字后回到待执行，旧结果不再对应新文字，因此一并清除。 */
export function runReducer(state: RunState, action: RunAction): RunState {
  switch (action.type) {
    case 'fill': return { phase: 'running', id: action.command.id, text: action.command.prompt, run: state.run + 1 }
    case 'edit': return { ...state, phase: 'idle', id: null, text: action.text }
    case 'submit': {
      const text = state.text.trim()
      if (!text || state.phase === 'running') return state
      return { phase: 'running', id: COMMANDS.find(({ prompt }) => prompt === text)?.id ?? null, text, run: state.run + 1 }
    }
    case 'finish': return state.phase === 'running' ? { ...state, phase: 'done' } : state
    case 'stop': return state.phase === 'running' ? { ...state, phase: 'idle' } : state
  }
}

export function SpotlightChip({ command: { label, Icon }, phase, run, onRun }: { command: SpotCommand; phase: RunState['phase']; run: number; onRun: () => void }) {
  const active = phase !== 'idle'
  const Lead = phase === 'done' ? Check : Icon
  return (
    <button
      type="button"
      onClick={onRun}
      className={`relative inline-flex min-h-touch cursor-pointer items-center gap-2 overflow-hidden rounded-full border bg-card px-4 text-sm text-card-foreground outline-offset-2 outline-ring focus-visible:outline-2 ${active ? 'border-primary' : 'border-input hover:border-primary'}`}
    >
      {phase === 'running' && (
        <span aria-hidden key={run} className="absolute inset-0">
          <span className="pch-lamp" />
          <span className="pch-bar" />
        </span>
      )}
      <Lead aria-hidden className={`relative size-icon shrink-0 ${active ? 'text-primary' : 'text-muted-foreground'}`} />
      <span className="relative">{label}</span>
    </button>
  )
}

const IDLE: RunState = { phase: 'idle', id: null, text: '', run: 0 }

export function PopularCommandSpotlightChipDemo({ initialState = IDLE }: { initialState?: RunState }) {
  const uid = useId()
  const [state, dispatch] = useReducer(runReducer, initialState)
  const { phase, id, text, run } = state
  const running = phase === 'running'
  const command = COMMANDS.find(item => item.id === id)

  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => dispatch({ type: 'finish' }), RUN_MS)
    return () => clearTimeout(timer)
  }, [running, run])

  function submit(event: SyntheticEvent) {
    event.preventDefault()
    dispatch({ type: running ? 'stop' : 'submit' })
  }

  const Icon = running ? Square : CornerDownLeft
  return (
    <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <p className="text-sm text-muted-foreground">{SOURCE}</p>
      <div role="group" aria-label="快捷指令" className="flex flex-wrap gap-2">
        {COMMANDS.map(item => (
          <SpotlightChip key={item.id} command={item} phase={item.id === id ? phase : 'idle'} run={run} onRun={() => dispatch({ type: 'fill', command: item })} />
        ))}
      </div>
      <form onSubmit={submit} className="relative flex items-center gap-2 rounded-lg border border-input bg-background p-1 text-foreground">
        {run > 0 && <span aria-hidden key={run} className="pch-flash rounded-lg border-2 border-primary" />}
        <label htmlFor={`${uid}-text`} className="sr-only">指令</label>
        <input
          id={`${uid}-text`}
          type="text"
          autoComplete="off"
          placeholder="选一个胶囊，或自己写"
          value={text}
          onChange={event => dispatch({ type: 'edit', text: event.target.value })}
          className="min-h-touch min-w-0 flex-1 rounded-md bg-transparent px-2 text-sm outline-offset-0 outline-ring placeholder:text-muted-foreground focus-visible:outline-2"
        />
        <button type="button" onClick={submit} aria-disabled={!running && !text.trim()} aria-label={running ? '停止' : '执行'} className="relative inline-flex size-touch shrink-0 cursor-pointer items-center justify-center rounded-md bg-primary text-primary-foreground outline-offset-2 outline-ring focus-visible:outline-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-40">
          <Icon aria-hidden className="size-icon" />
        </button>
      </form>
      <div role="status" className="min-h-20 text-sm">
        {phase === 'idle' && <p className="text-muted-foreground">结果会显示在这里。</p>}
        {running && <p className="text-muted-foreground">正在{command ? command.label : '执行'}…</p>}
        {phase === 'done' && <p key={run} className="pch-result">{command ? command.result : CUSTOM_RESULT}</p>}
      </div>
    </div>
  )
}
