import { useId, useState } from 'react'
import { CloudOff, RotateCw, Search } from 'lucide-react'

const DOCS = ['春季选题会纪要', '早市人物稿', '老城改造采访提纲', '夏季刊封面文案', '读者来信选编', '早市摄影图说']
const VERSIONS = [
  { name: '定稿', note: '改写结尾一句' },
  { name: '三稿', note: '补充采访原话' },
  { name: '二稿', note: '调整开头顺序' },
  { name: '初稿', note: '新建文稿' }
]
const FORMATS = [
  { id: 'docx', label: 'Word', note: '保留批注和修订痕迹' },
  { id: 'pdf', label: 'PDF', note: '按刊物版式排好页' },
  { id: 'md', label: 'Markdown', note: '纯文本，图片单独打包' }
]

export const searchDocs = (query: string) => {
  const q = query.trim().toLowerCase()
  return q ? DOCS.filter(d => d.toLowerCase().includes(q)) : DOCS.slice(0, 3)
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const PANEL = 'rounded-lg border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground @3xl:p-6'
const LIFT = { boxShadow: 'var(--surface-shadow-sm)' }
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim()
  const at = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1
  if (at < 0) return text
  return <>{text.slice(0, at)}<mark className="rounded-sm bg-primary px-0.5 text-primary-foreground">{text.slice(at, at + q.length)}</mark>{text.slice(at + q.length)}</>
}

export function FeatureBento({ defaultOffline = true, defaultQuery = '早市' }: { defaultOffline?: boolean; defaultQuery?: string }) {
  const id = useId()
  const [offline, setOffline] = useState(defaultOffline)
  const [pending, setPending] = useState(defaultOffline ? 2 : 0)
  const [version, setVersion] = useState(0)
  const [query, setQuery] = useState(defaultQuery)
  const [format, setFormat] = useState(FORMATS[0].id)
  const results = searchDocs(query)

  const toggleOffline = () => {
    if (offline) setPending(0)
    setOffline(!offline)
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-10 @3xl:px-8 @3xl:py-14">
        <h2 id={`${id}-title`} className="max-w-xl text-2xl text-balance @3xl:text-3xl" style={HEADING}>写稿时少操心的四件事</h2>
        <div className="mt-7 grid gap-4 @3xl:grid-cols-6">

          <article className={`${PANEL} flex flex-col @3xl:col-span-4`} style={LIFT}>
            <h3 className="text-xl" style={HEADING}>断网时继续写</h3>
            <p className="mt-1 max-w-md text-muted-foreground">改动先存在本机，网络恢复后按顺序合并，不会盖掉同事的修改。</p>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
              <button type="button" role="switch" aria-checked={offline} onClick={toggleOffline}
                className={`inline-flex cursor-pointer items-center gap-3 rounded-md text-sm font-strong max-md:min-h-touch ${FOCUS}`}>
                <span aria-hidden className={`inline-flex h-6 w-11 items-center rounded-full border p-0.5 transition-colors motion-reduce:transition-none ${offline ? 'border-primary bg-primary' : 'border-input bg-muted'}`}>
                  <span className={`size-4 rounded-full transition-transform motion-reduce:transition-none ${offline ? 'translate-x-5 bg-primary-foreground' : 'bg-muted-foreground'}`} />
                </span>
                模拟断网
              </button>
              <div className="flex flex-wrap items-center gap-3">
                <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
                  {offline ? <CloudOff aria-hidden className="size-icon" /> : <RotateCw aria-hidden className="size-icon" />}
                  {offline ? `${pending} 处改动等待同步` : '全部改动已同步'}
                </p>
                <button type="button" disabled={!offline} onClick={() => setPending(n => n + 1)}
                  className={`inline-flex h-control-sm cursor-pointer items-center rounded-md border border-input px-3 text-sm font-strong hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50 max-md:min-h-touch ${FOCUS}`}>
                  再改一处
                </button>
              </div>
            </div>
          </article>

          <article className="rounded-lg bg-surface-sunken p-5 text-foreground @3xl:col-span-2 @3xl:row-span-2 @3xl:p-6">
            <h3 className="text-xl" style={HEADING}>退回任意一版</h3>
            <p className="mt-1 text-muted-foreground">选中一版即可恢复，后面的版本仍然保留。</p>
            <ol className="mt-5 border-l-2 border-border" aria-label="版本记录">
              {VERSIONS.map((v, i) => (
                <li key={v.name}>
                  <button type="button" aria-pressed={i === version} onClick={() => setVersion(i)}
                    className={`-ml-0.5 block w-full cursor-pointer border-l-2 py-2 pl-4 text-left max-md:min-h-touch ${FOCUS} ${i === version ? 'border-primary' : 'border-transparent hover:border-foreground'}`}>
                    <span className="block font-strong">{v.name}{i === version && <span className="ml-2 text-sm text-muted-foreground">当前</span>}</span>
                    <span className="block text-sm text-muted-foreground">{v.note}</span>
                  </button>
                </li>
              ))}
            </ol>
          </article>

          <article className={`${PANEL} @3xl:col-span-2`} style={LIFT}>
            <h3 className="text-lg" style={HEADING}><label htmlFor={`${id}-search`}>搜全部文稿</label></h3>
            <div className="relative mt-3">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-icon -translate-y-1/2 text-muted-foreground" />
              <input id={`${id}-search`} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="输入标题里的字"
                className={`h-control-md w-full rounded-md border border-input bg-background pr-3 pl-9 text-base text-foreground placeholder:text-muted-foreground max-md:min-h-touch ${FOCUS}`} />
            </div>
            <ul className="mt-3 flex min-h-24 flex-col gap-1.5 text-sm" aria-live="polite">
              {results.map(d => <li key={d}><Highlight text={d} query={query} /></li>)}
              {results.length === 0 && <li className="text-muted-foreground">没有标题包含“{query.trim()}”的文稿，换个词试试。</li>}
            </ul>
          </article>

          <article className={`${PANEL} @3xl:col-span-2`} style={LIFT}>
            <h3 className="text-lg" style={HEADING}>交稿格式随你选</h3>
            <fieldset className="mt-3 flex min-w-0 flex-col">
              <legend className="sr-only">导出格式</legend>
              {FORMATS.map(f => (
                <label key={f.id} className="flex cursor-pointer items-start gap-2.5 py-1.5 max-md:min-h-touch">
                  <input type="radio" name={`${id}-format`} checked={format === f.id} onChange={() => setFormat(f.id)}
                    className={`mt-1 size-4 shrink-0 cursor-pointer accent-primary ${FOCUS}`} />
                  <span>
                    <span className="block text-sm font-strong">{f.label}</span>
                    {format === f.id && <span className="block text-sm text-muted-foreground">{f.note}</span>}
                  </span>
                </label>
              ))}
            </fieldset>
          </article>
        </div>
      </div>
    </section>
  )
}
