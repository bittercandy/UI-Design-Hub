import { useId, useState } from 'react'
import { Check, Copy, Sparkles } from 'lucide-react'
import './popular-ai-prompt-enhancer.css'

export type DiffPart = { kind: 'same' | 'add' | 'cut'; text: string }

/** 按短语求最长公共子序列，得到保留、新增与删去的片段；相邻的同类片段合并，高亮不会碎成小块。 */
export function diffPhrases(from: string[], to: string[]): DiffPart[] {
  const common = Array.from({ length: from.length + 1 }, () => Array<number>(to.length + 1).fill(0))
  for (let i = from.length - 1; i >= 0; i--) {
    for (let j = to.length - 1; j >= 0; j--) {
      common[i][j] = from[i] === to[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1])
    }
  }
  const parts: DiffPart[] = []
  const push = (kind: DiffPart['kind'], text: string) => {
    const last = parts.at(-1)
    if (last?.kind === kind) last.text += text
    else parts.push({ kind, text })
  }
  let i = 0
  let j = 0
  while (i < from.length || j < to.length) {
    if (i < from.length && j < to.length && from[i] === to[j]) {
      push('same', from[i++])
      j++
    } else if (i < from.length && (j === to.length || common[i + 1][j] >= common[i][j + 1])) push('cut', from[i++])
    else push('add', to[j++])
  }
  return parts
}

export type StyleId = 'raw' | 'pro' | 'lite'
export const STYLES: { id: StyleId; name: string; note: string; phrases: string[] }[] = [
  { id: 'raw', name: '原始', note: '你写下的原话', phrases: ['帮我', '写一篇', '灯塔', '的', '文章，', '要感人一点，', '别太长', '。'] },
  { id: 'pro', name: '专业', note: '补上身份、篇幅和写法', phrases: ['你是海岸专题的撰稿人。', '写一篇', '灯塔', '守塔人', '的', '人物稿，', '800 字以内', '。', '从一个具体的夜班写起，', '用细节打动读者，不用形容词', '。'] },
  { id: 'lite', name: '精简', note: '只留必要条件', phrases: ['写一篇', '灯塔', '短文，', '300 字，', '只讲一个夜班', '。'] }
]
const RAW = STYLES[0]

/** side 决定保留哪一类改动：原文一侧显示删去的，润色一侧显示新增的。 */
function DiffText({ parts, side }: { parts: DiffPart[]; side: 'cut' | 'add' }) {
  return parts.map(({ kind, text }, i) => {
    if (kind === 'same') return <span key={i}>{text}</span>
    if (kind !== side) return null
    return side === 'cut'
      ? <del key={i} className="text-destructive line-through">{text}</del>
      : <ins key={i} className="ppe-add underline decoration-success decoration-2 underline-offset-4">{text}</ins>
  })
}

const BUTTON = 'inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-md px-4 text-sm outline-offset-2 outline-ring focus-visible:outline-2'

export function PopularAiPromptEnhancerDemo({ initialStyle = 'pro' }: { initialStyle?: StyleId }) {
  const uid = useId()
  const [styleId, setStyleId] = useState(initialStyle)
  const [copied, setCopied] = useState<'' | 'done' | 'failed'>('')
  const style = STYLES.find(({ id }) => id === styleId)!
  const raw = styleId === 'raw'
  const parts = diffPhrases(RAW.phrases, style.phrases)
  const total = (kind: DiffPart['kind']) => parts.filter(part => part.kind === kind).length

  function choose(id: StyleId) {
    setStyleId(id)
    setCopied('')
  }
  async function act() {
    if (raw) return choose('pro')
    try {
      await navigator.clipboard.writeText(style.phrases.join(''))
      setCopied('done')
    } catch {
      setCopied('failed')
    }
  }

  const Icon = raw ? Sparkles : copied === 'done' ? Check : Copy
  const summary = raw ? '还没有润色' : `新增 ${total('add')} 处，删去 ${total('cut')} 处`
  return (
    <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-5 text-card-foreground">
      <fieldset>
        <legend className="sr-only">润色风格</legend>
        <div className="grid grid-cols-3 rounded-md border border-input">
          {STYLES.map(({ id, name }) => (
            <label key={id} className={`relative flex min-h-touch cursor-pointer items-center justify-center rounded-md text-sm outline-offset-2 outline-ring has-focus-visible:outline-2 ${id === styleId ? 'bg-primary font-strong text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
              <input type="radio" name={`${uid}-style`} checked={id === styleId} onChange={() => choose(id)} className="sr-only" />{name}
            </label>
          ))}
        </div>
      </fieldset>
      <section aria-labelledby={`${uid}-before`}>
        <h4 id={`${uid}-before`} className="text-sm text-muted-foreground">原话</h4>
        <p className="mt-1"><DiffText parts={parts} side="cut" /></p>
      </section>
      <section aria-labelledby={`${uid}-after`} className="rounded-md border border-border p-4">
        <h4 id={`${uid}-after`} className="text-sm text-muted-foreground">{raw ? '润色后' : `${style.name}版，${style.note}`}</h4>
        <p key={styleId} className="ppe-result mt-1 min-h-24">
          {raw ? <span className="text-muted-foreground">选一种风格，这里会标出每一处改动。</span> : <DiffText parts={parts} side="add" />}
        </p>
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={act} className={`bg-primary font-strong text-primary-foreground ${BUTTON}`}>
          <Icon aria-hidden className="size-icon" />{raw ? '一键润色' : '复制这一版'}
        </button>
        <p role="status" className="text-sm text-muted-foreground">
          {copied === 'done' ? '已复制到剪贴板' : copied === 'failed' ? '复制失败，请选中文字手动复制' : summary}
        </p>
      </div>
    </div>
  )
}
