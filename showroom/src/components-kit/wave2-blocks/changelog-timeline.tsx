import { useId, useState } from 'react'
import { ChevronRight } from 'lucide-react'

export type ChangeType = 'added' | 'fixed' | 'breaking'
export type ChangeFilter = 'all' | ChangeType
type Change = { type: ChangeType; text: string; migration?: string }
type Release = { version: string; date: string; day: string; title: string; changes: Change[] }

const TYPES: Record<ChangeType, { label: string; tone: string }> = {
  added: { label: '新增', tone: 'bg-success text-success-foreground' },
  fixed: { label: '修复', tone: 'bg-info text-info-foreground' },
  breaking: { label: '破坏性变更', tone: 'bg-destructive text-destructive-foreground' }
}
const FILTERS: ChangeFilter[] = ['all', 'added', 'fixed', 'breaking']

export const RELEASES: Release[] = [
  {
    version: '3.0', date: '2026-12-15', day: '12 月 15 日', title: '批注改为按段落保存',
    changes: [
      { type: 'breaking', text: '批注接口不再返回行号，改为返回段落编号。', migration: '把读取 line 的地方换成 paragraphId。旧字段保留到 2027 年 3 月 31 日，之后请求会报错。' },
      { type: 'added', text: '审稿时可以把一条批注指派给具体的人。' },
      { type: 'fixed', text: '删掉一段文字后，后面的批注不再错位。' }
    ]
  },
  {
    version: '2.9', date: '2026-11-20', day: '11 月 20 日', title: '断网时也能审稿',
    changes: [
      { type: 'added', text: '断网时写下的批注会先存在本机，联网后自动补发。' },
      { type: 'added', text: '导出 PDF 时可以带上修订痕迹。' },
      { type: 'fixed', text: '超过 5 万字的稿子打开时不再卡住。' }
    ]
  },
  {
    version: '2.8.1', date: '2026-10-28', day: '10 月 28 日', title: '修复导出问题',
    changes: [
      { type: 'fixed', text: '导出 Word 后，脚注编号与正文一致。' },
      { type: 'fixed', text: '邮件通知里的稿件链接可以正常打开。' }
    ]
  },
  {
    version: '2.8', date: '2026-10-12', day: '10 月 12 日', title: '权限按栏目划分',
    changes: [
      { type: 'breaking', text: '“只读成员”角色取消，改为按栏目设置查看权限。', migration: '原来的只读成员已自动获得全部栏目的查看权限。如需收窄范围，请到“成员”页逐个调整。' },
      { type: 'added', text: '每个栏目可以单独指定审稿人。' }
    ]
  }
]

/** 只保留含有该类变更的版本，版本内也只留匹配的条目 */
export function filterReleases(filter: ChangeFilter, releases = RELEASES) {
  if (filter === 'all') return releases
  return releases.map(r => ({ ...r, changes: r.changes.filter(c => c.type === filter) })).filter(r => r.changes.length > 0)
}
export const countChanges = (filter: ChangeFilter) => filterReleases(filter).reduce((n, r) => n + r.changes.length, 0)

const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function ChangelogTimeline({ defaultFilter = 'all' }: { defaultFilter?: ChangeFilter }) {
  const id = useId()
  const [filter, setFilter] = useState<ChangeFilter>(defaultFilter)
  const releases = filterReleases(filter)

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-10 @3xl:px-8 @3xl:py-12">
        <h2 id={`${id}-title`} className="text-2xl @3xl:text-3xl" style={HEADING}>稿库更新日志</h2>
        <fieldset className="mt-5 min-w-0">
          <legend className="sr-only">按变更类型筛选</legend>
          <div className="flex flex-wrap gap-2">
            {FILTERS.map(f => (
              <label key={f} className="relative inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm font-strong transition-colors not-has-checked:hover:bg-accent not-has-checked:hover:text-accent-foreground has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring motion-reduce:transition-none max-md:min-h-touch">
                <input type="radio" name={`${id}-type`} value={f} checked={filter === f} onChange={() => setFilter(f)} className="absolute inset-0 cursor-pointer opacity-0" />
                {f === 'all' ? '全部' : TYPES[f].label}
                <span className="font-numeric tabular-nums">{countChanges(f)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p role="status" className="sr-only">显示 {releases.length} 个版本，共 {countChanges(filter)} 条变更</p>

        <ol className="mt-8 @3xl:mt-10">
          {releases.map(r => (
            <li key={r.version} className="group grid @3xl:grid-cols-4">
              <div className="relative flex flex-wrap items-baseline gap-x-3 border-l-2 border-border pl-6 @3xl:col-span-1 @3xl:block @3xl:border-l-0 @3xl:pr-8 @3xl:pl-0 @3xl:text-right">
                <p className="font-numeric text-2xl tabular-nums" style={HEADING}>{r.version}</p>
                <time dateTime={r.date} className="text-sm text-muted-foreground">{r.day}</time>
              </div>
              <article aria-labelledby={`${id}-${r.version}`} className="relative border-l-2 border-border pb-10 pl-6 group-last:pb-0 @3xl:col-span-3 @3xl:pl-8">
                <span aria-hidden className="absolute top-2 -left-2 hidden size-3.5 rounded-full border-2 border-primary bg-background @3xl:block" />
                <h3 id={`${id}-${r.version}`} className="pt-1 text-lg" style={HEADING}>{r.title}</h3>
                <ul className="mt-3 flex max-w-prose flex-col gap-3">
                  {r.changes.map(c => (
                    <li key={c.text} className="flex flex-col items-start gap-1.5 @xl:flex-row @xl:gap-3">
                      <span className={`shrink-0 rounded-sm px-2 py-0.5 text-sm font-strong @xl:w-24 @xl:text-center ${TYPES[c.type].tone}`}>{TYPES[c.type].label}</span>
                      <div className="min-w-0">
                        <p>{c.text}</p>
                        {c.migration && (
                          <details className="group/fix mt-1">
                            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-sm text-sm font-strong text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-md:min-h-touch">
                              <ChevronRight aria-hidden className="size-4 transition-transform group-open/fix:rotate-90 motion-reduce:transition-none" />需要做什么
                            </summary>
                            <p className="mt-1 border-l-2 border-destructive pl-3 text-sm text-muted-foreground">{c.migration}</p>
                          </details>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </article>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
