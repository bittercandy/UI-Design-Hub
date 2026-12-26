import { useEffect, useId, useRef, useState } from 'react'
import { FilePlus, FileQuestionMark, FileText, Lock, RotateCw, WifiOff } from 'lucide-react'

export type EmptyKind = 'empty' | 'missing' | 'denied' | 'failed'
/** idle 等待操作；busy 正在处理；done 已处理 */
export type EmptyPhase = 'idle' | 'busy' | 'done'

const RETRY_MS = 900
const STATES = {
  empty: {
    tab: '空列表', icon: FilePlus, title: '还没有文稿',
    body: '新建一篇，或把 Word 文件拖进来。写下的每一版都会自动保存。', action: '新建文稿', result: '已新建“未命名文稿”'
  },
  missing: {
    tab: '找不到', icon: FileQuestionMark, title: '找不到这篇文稿',
    body: '它可能已被移动或归档，也可能是链接少了几个字符。', action: '返回文稿列表', result: '已回到文稿列表'
  },
  denied: {
    tab: '没有权限', icon: Lock, title: '你还不能查看这篇文稿',
    body: '《夏季刊封面文案》只对封面组开放。主编林知夏可以给你开通权限。', action: '申请查看权限', result: '申请已发给林知夏，通过后会通知你'
  },
  failed: {
    tab: '加载失败', icon: WifiOff, title: '文稿列表没有加载出来',
    body: '连接服务器超时。没同步的改动还在本机，不会丢。', action: '重试', result: '已重新加载，共 3 篇文稿'
  }
} as const
const KINDS = Object.keys(STATES) as EmptyKind[]
const LIST: Record<Exclude<EmptyKind, 'denied'>, string[]> = {
  empty: ['未命名文稿'],
  missing: ['早市', '老城改造采访提纲', '读者来信选编'],
  failed: ['早市', '老城改造采访提纲', '读者来信选编']
}

/** 只有重新加载需要等待，其余操作立即完成 */
export const nextPhase = (kind: EmptyKind, phase: EmptyPhase): EmptyPhase =>
  phase === 'idle' ? (kind === 'failed' ? 'busy' : 'done') : phase === 'busy' ? 'done' : 'idle'

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function EmptyError({ defaultKind = 'empty', defaultPhase = 'idle' }: { defaultKind?: EmptyKind; defaultPhase?: EmptyPhase }) {
  const id = useId()
  const [kind, setKind] = useState<EmptyKind>(defaultKind)
  const [phase, setPhase] = useState<EmptyPhase>(defaultPhase)
  const result = useRef<HTMLHeadingElement>(null)
  const acted = useRef(false)
  const state = STATES[kind]
  const Icon = state.icon

  useEffect(() => {
    if (phase !== 'busy') return
    const timer = setTimeout(() => setPhase(p => nextPhase(kind, p)), RETRY_MS)
    return () => clearTimeout(timer)
  }, [kind, phase])
  // 操作后原按钮会消失，把焦点接到新标题
  useEffect(() => {
    if (phase === 'busy' || !acted.current) return
    acted.current = false
    result.current?.focus({ preventScroll: true })
  }, [phase])

  const act = () => { acted.current = true; setPhase(p => nextPhase(kind, p)) }
  const pick = (next: EmptyKind) => { acted.current = false; setKind(next); setPhase('idle') }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <fieldset className="min-w-0 border-b border-border px-5 py-3 @2xl:px-8">
        <legend className="sr-only">选择要预览的状态</legend>
        <div className="flex flex-wrap gap-1">
          {KINDS.map(k => (
            <label key={k} className="relative inline-flex h-control-sm cursor-pointer items-center rounded-md px-3 text-sm font-strong text-muted-foreground transition-colors not-has-checked:hover:text-foreground has-checked:bg-secondary has-checked:text-secondary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring motion-reduce:transition-none max-md:min-h-touch">
              <input type="radio" name={`${id}-kind`} value={k} checked={kind === k} onChange={() => pick(k)} className="absolute inset-0 cursor-pointer opacity-0" />
              {STATES[k].tab}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex min-h-96 flex-col justify-center px-5 py-10 @2xl:px-8">
        {phase === 'done' && kind !== 'denied' ? (
          <div className="w-full max-w-xl self-center">
            <h2 ref={result} id={`${id}-title`} tabIndex={-1} className="text-xl outline-none" style={HEADING}>{state.result}</h2>
            <ul className="mt-4 divide-y divide-border border-y border-border">
              {LIST[kind].map(title => (
                <li key={title} className="flex items-center gap-3 py-3"><FileText aria-hidden className="size-icon shrink-0 text-muted-foreground" />{title}</li>
              ))}
            </ul>
            <button type="button" onClick={act}
              className={`mt-5 cursor-pointer rounded-sm text-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>
              再看一次“{state.tab}”
            </button>
          </div>
        ) : (
          <div className="grid w-full max-w-xl gap-x-8 gap-y-5 self-center @2xl:grid-cols-[auto_minmax(0,1fr)]">
            <Icon aria-hidden className={`size-16 ${kind === 'failed' ? 'text-destructive' : 'text-muted-foreground'}`} strokeWidth={1.25} />
            <div>
              <h2 ref={result} id={`${id}-title`} tabIndex={-1} className="text-2xl text-balance outline-none" style={HEADING}>{state.title}</h2>
              <p className="mt-2 text-pretty text-muted-foreground">{state.body}</p>
              {phase === 'done'
                ? <p role="status" className="mt-6 font-strong">{state.result}。</p>
                : (
                  <button type="button" aria-disabled={phase === 'busy'} onClick={() => { if (phase === 'idle') act() }}
                    className={`mt-6 inline-flex h-control-lg cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-6 text-base font-strong text-primary-foreground transition-colors hover:bg-primary/88 aria-disabled:cursor-progress motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                    {kind === 'failed' && <RotateCw aria-hidden className={`size-icon ${phase === 'busy' ? 'motion-safe:animate-spin' : ''}`} />}
                    {phase === 'busy' ? '正在重新加载' : state.action}
                  </button>
                )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
