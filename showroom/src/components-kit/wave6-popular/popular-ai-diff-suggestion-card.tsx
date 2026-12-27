import { useReducer } from 'react'
import { Check, CheckCheck, RotateCcw, X } from 'lucide-react'
import './popular-ai-diff-suggestion-card.css'

export type Suggestion = { id: string; kind: string; before: string; after: string; reason: string }
export type Verdict = 'accepted' | 'rejected'
export type Verdicts = Record<string, Verdict | undefined>

export const SUGGESTIONS: Suggestion[] = [
  { id: 'dock', kind: '错别字', before: '靠崖', after: '靠岸', reason: '船停到码头用“靠岸”。' },
  { id: 'years', kind: '事实', before: '四十年', after: '四十一年', reason: '第二段写他 1985 年上岛，到今年是四十一年。' },
  { id: 'both', kind: '错别字', before: '即不怕风', after: '既不怕风', reason: '与后半句的“也”搭配，应为“既”。' },
  { id: 'fear', kind: '精简', before: '最怕的是收音机没电', after: '只怕收音机没电', reason: '前面刚说完两个“不怕”，用“只怕”接得更紧。' }
]
/** 字符串是不改动的正文，对象引用一条建议。 */
export const DRAFT: (string | { ref: string })[] = [
  '冬天的北礁，每周只有一班补给船', { ref: 'dock' }, '。老韩守塔已经', { ref: 'years' }, '，他说自己', { ref: 'both' }, '，也不怕黑，', { ref: 'fear' }, '。'
]

export type ReviewAction = { type: 'judge'; id: string; verdict: Verdict } | { type: 'accept-all' } | { type: 'reset' }

/** 再点一次同样的裁决即撤回；全部采纳只处理尚未裁决的建议，已拒绝的保持拒绝。 */
export function reviewReducer(state: Verdicts, action: ReviewAction): Verdicts {
  switch (action.type) {
    case 'judge': return { ...state, [action.id]: state[action.id] === action.verdict ? undefined : action.verdict }
    case 'accept-all': return Object.fromEntries(SUGGESTIONS.map(({ id }) => [id, state[id] ?? 'accepted']))
    case 'reset': return {}
  }
}
export const pendingCount = (state: Verdicts) => SUGGESTIONS.filter(({ id }) => !state[id]).length

/** 按当前裁决拼出成稿；未裁决的建议先按原文算。 */
export const finalText = (state: Verdicts) => DRAFT.map(part => {
  if (typeof part === 'string') return part
  const { before, after } = SUGGESTIONS.find(({ id }) => id === part.ref)!
  return state[part.ref] === 'accepted' ? after : before
}).join('')

const DEL = 'pds-mark bg-destructive/15 line-through decoration-destructive'
const INS = 'pds-mark bg-success/15 underline decoration-success underline-offset-4'

/** 待定时新旧并列；裁决后只留下一种文字，并播放一次落定。 */
function InlineChange({ suggestion: { before, after }, verdict }: { suggestion: Suggestion; verdict?: Verdict }) {
  if (verdict === 'accepted') return <span key="accepted" className="pds-settle underline decoration-success decoration-2 underline-offset-4">{after}</span>
  if (verdict === 'rejected') return <span key="rejected" className="pds-settle">{before}</span>
  return <><del className={DEL}>{before}</del><ins className={INS}>{after}</ins></>
}

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'
const PLAIN = 'border-input bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground'

function SuggestionRow({ suggestion, verdict, onJudge }: { suggestion: Suggestion; verdict?: Verdict; onJudge: (verdict: Verdict) => void }) {
  const { kind, before, after, reason } = suggestion
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border py-3">
      <div className="min-w-48 flex-1 text-sm">
        <p>
          <span className="sr-only">原文</span><del className={DEL}>{before}</del>
          <span className="sr-only">，改为</span><ins className={`ms-2 ${INS}`}>{after}</ins>
        </p>
        <p className="mt-1 text-muted-foreground">{kind}：{reason}</p>
      </div>
      <div role="group" aria-label={`“${before}”改为“${after}”`} className="flex gap-2">
        <button type="button" aria-pressed={verdict === 'accepted'} onClick={() => onJudge('accepted')} className={`inline-flex min-h-touch items-center gap-1 rounded-md border px-3 text-sm ${verdict === 'accepted' ? 'border-success bg-success text-success-foreground' : PLAIN} ${FOCUS}`}>
          <Check aria-hidden className="size-icon" />接受
        </button>
        <button type="button" aria-pressed={verdict === 'rejected'} onClick={() => onJudge('rejected')} className={`inline-flex min-h-touch items-center gap-1 rounded-md border px-3 text-sm ${verdict === 'rejected' ? 'border-foreground bg-foreground text-background' : PLAIN} ${FOCUS}`}>
          <X aria-hidden className="size-icon" />拒绝
        </button>
      </div>
    </li>
  )
}

export function PopularAiDiffSuggestionCardDemo({ initialVerdicts = {} }: { initialVerdicts?: Verdicts }) {
  const [verdicts, dispatch] = useReducer(reviewReducer, initialVerdicts)
  const pending = pendingCount(verdicts)
  const accepted = SUGGESTIONS.filter(({ id }) => verdicts[id] === 'accepted').length
  const Icon = pending ? CheckCheck : RotateCcw
  return (
    <section aria-label="审校建议" className="rounded-lg border border-border bg-card p-5 text-card-foreground">
      <p className="text-lg leading-loose">
        {DRAFT.map(part => typeof part === 'string'
          ? <span key={part}>{part}</span>
          : <InlineChange key={part.ref} suggestion={SUGGESTIONS.find(({ id }) => id === part.ref)!} verdict={verdicts[part.ref]} />)}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 pb-3">
        <p role="status" className="text-sm">{pending ? `还有 ${pending} 处建议待处理` : `审完了，采纳 ${accepted} 处，保留原文 ${SUGGESTIONS.length - accepted} 处`}</p>
        {/* 同一个按钮在审完后改为重来，键盘焦点不会丢 */}
        <button type="button" onClick={() => dispatch({ type: pending ? 'accept-all' : 'reset' })} className={`inline-flex min-h-touch items-center gap-2 rounded-md border px-4 text-sm ${pending ? 'border-primary bg-primary text-primary-foreground' : PLAIN} ${FOCUS}`}>
          <Icon aria-hidden className="size-icon" />{pending ? '全部采纳' : '重新审一遍'}
        </button>
      </div>
      <ul>
        {SUGGESTIONS.map(item => (
          <SuggestionRow key={item.id} suggestion={item} verdict={verdicts[item.id]} onJudge={verdict => dispatch({ type: 'judge', id: item.id, verdict })} />
        ))}
      </ul>
    </section>
  )
}
