import { useId, useReducer } from 'react'
import { ArrowRight, Check, CircleAlert, FileSpreadsheet, TriangleAlert, WandSparkles } from 'lucide-react'

export type TargetId = 'company' | 'contact' | 'phone' | 'email' | 'amount' | 'signedAt'
export type TargetField = { id: TargetId; label: string; required: boolean; aliases: string[] }
export type ImportFile = { id: string; name: string; note: string; columns: string[]; rows: string[][] }
/** 下标与源列一一对应；空字符串表示不导入该列。 */
export type Mapping = (TargetId | '')[]

export const TARGETS: TargetField[] = [
  { id: 'company', label: '客户名称', required: true, aliases: ['客户名称', '公司', 'company'] },
  { id: 'contact', label: '联系人', required: false, aliases: ['联系人', '姓名', 'contact'] },
  { id: 'phone', label: '手机号', required: true, aliases: ['手机', '手机号', '电话', 'mobile', 'phone'] },
  { id: 'email', label: '邮箱', required: false, aliases: ['邮箱', '邮箱地址', 'email'] },
  { id: 'amount', label: '年费（元）', required: false, aliases: ['年费', '合同金额', 'amount'] },
  { id: 'signedAt', label: '签约日期', required: false, aliases: ['签约日期', '签约日', 'signed'] }
]

export const FILES: ImportFile[] = [
  {
    id: 'customers',
    name: '老客户名单.csv',
    note: '7 列，6 行',
    columns: ['客户名称', '联系人', '手机', '邮箱地址', '年费', '签约时间', '销售备注'],
    rows: [
      ['青禾乳业', '江听澜', '13800002107', 'jiang@qinghe.example', '36000', '2026-03-12', '续约意向强'],
      ['远山文具', '宋知微', '1390000553', 'song@yuanshan.example', '12800', '2026-04-02', ''],
      ['一间书房', '周牧野', '13600008841', 'zhou.yijian.example', '9600', '2026-04-18', '店主本人'],
      ['', '林疏影', '13700003326', 'lin@mingchuan.example', '24000', '2026-05-06', '公司名待补'],
      ['北岸物流', '傅长风', '13500006619', 'fu@beian.example', '五万', '2026-06-21', '需要开专票'],
      ['松果教育', '叶清嘉', '18800004470', 'ye@songguo.example', '18000', '2026-07-30', '']
    ]
  },
  {
    id: 'channel',
    name: '渠道报名.xlsx',
    note: '工作表“十二月”，5 列，4 行',
    columns: ['Company', 'Contact', 'Mobile', 'E-mail', 'Source'],
    rows: [
      ['微澜设计', '顾南枝', '13900007712', 'gu@weilan.example', '行业展会'],
      ['原野户外', '程予墨', '18600009035', 'cheng@yuanye.example', '老客户推荐'],
      ['三餐厨具', '陆星河', '13300001298', 'lu@sancan', '官网表单'],
      ['拾光影像', '苏晚晴', '15800006643', 'su@shiguang.example', '行业展会']
    ]
  }
]

const normalize = (text: string) => text.toLowerCase().replace(/[\s_-]/g, '')

/** 按列名别名精确匹配；每个目标字段最多分配给一列。 */
export function autoMap(columns: string[]): Mapping {
  const taken = new Set<TargetId>()
  return columns.map(column => {
    const match = TARGETS.find(t => !taken.has(t.id) && t.aliases.some(alias => normalize(alias) === normalize(column)))
    if (match) taken.add(match.id)
    return match?.id ?? ''
  })
}

const isRealDate = (value: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return false
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return date.toISOString().slice(0, 10) === value
}

export function cellError(target: TargetField, raw: string): string {
  const value = raw.trim()
  if (!value) return target.required ? '不能为空' : ''
  switch (target.id) {
    case 'phone':
      return /^1\d{10}$/.test(value) ? '' : '应为 11 位手机号'
    case 'email':
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : '邮箱格式不对'
    case 'amount':
      return /^\d+(\.\d{1,2})?$/.test(value) ? '' : '应为数字'
    case 'signedAt':
      return isRealDate(value) ? '' : '应为 2026-01-31 这样的日期'
    default:
      return ''
  }
}

export type ImportAnalysis = {
  mapped: TargetField[]
  missing: TargetField[]
  rows: { number: number; cells: Partial<Record<TargetId, { value: string; error: string }>>; errorCount: number }[]
  errorsByField: { target: TargetField; count: number }[]
  validCount: number
  invalidCount: number
}

export function analyzeImport(file: ImportFile, mapping: Mapping): ImportAnalysis {
  const mapped = TARGETS.filter(t => mapping.includes(t.id))
  const rows = file.rows.map((row, i) => {
    const cells = Object.fromEntries(mapped.map(t => {
      const value = row[mapping.indexOf(t.id)] ?? ''
      return [t.id, { value, error: cellError(t, value) }]
    })) as ImportAnalysis['rows'][number]['cells']
    // 第 1 行是表头，因此数据从第 2 行开始编号，与用户在表格软件里看到的一致
    return { number: i + 2, cells, errorCount: Object.values(cells).filter(c => c.error).length }
  })
  const invalidCount = rows.filter(r => r.errorCount > 0).length
  return {
    mapped,
    missing: TARGETS.filter(t => t.required && !mapping.includes(t.id)),
    rows,
    errorsByField: mapped.map(target => ({ target, count: rows.filter(r => r.cells[target.id]?.error).length })).filter(e => e.count > 0),
    validCount: rows.length - invalidCount,
    invalidCount
  }
}

export type ImportState = {
  fileId: string
  mapping: Mapping
  onlyErrors: boolean
  skipInvalid: boolean
  error: string
  result: { imported: number; skipped: number } | null
  notice: string
}

export type ImportAction =
  | { type: 'file'; id: string }
  | { type: 'map'; column: number; target: TargetId | '' }
  | { type: 'auto-map' }
  | { type: 'only-errors' }
  | { type: 'skip-invalid' }
  | { type: 'import' }

export const findFile = (id: string) => FILES.find(f => f.id === id) ?? FILES[0]

export const initialImportState: ImportState = {
  fileId: FILES[0].id,
  mapping: autoMap(FILES[0].columns),
  onlyErrors: false,
  skipInvalid: false,
  error: '',
  result: null,
  notice: ''
}

export function importReducer(s: ImportState, a: ImportAction): ImportState {
  const file = findFile(s.fileId)
  switch (a.type) {
    case 'file': {
      const next = findFile(a.id)
      return { ...initialImportState, fileId: next.id, mapping: autoMap(next.columns), notice: `已读取${next.name}，并按列名自动匹配` }
    }
    case 'map': {
      if (a.column < 0 || a.column >= s.mapping.length) return s
      const previous = a.target ? s.mapping.indexOf(a.target) : -1
      const moved = previous >= 0 && previous !== a.column
      const label = TARGETS.find(t => t.id === a.target)?.label
      return {
        ...s,
        // 一个目标字段只能有一个来源：改选时自动释放原来的列
        mapping: s.mapping.map((t, i) => (i === a.column ? a.target : moved && i === previous ? '' : t)),
        error: '',
        result: null,
        notice: moved ? `“${label}”改由“${file.columns[a.column]}”提供，“${file.columns[previous]}”不再导入` : ''
      }
    }
    case 'auto-map':
      return { ...s, mapping: autoMap(file.columns), error: '', result: null, notice: '已按列名重新匹配' }
    case 'only-errors':
      return { ...s, onlyErrors: !s.onlyErrors }
    case 'skip-invalid':
      return { ...s, skipInvalid: !s.skipInvalid, error: '', result: null }
    case 'import': {
      const x = analyzeImport(file, s.mapping)
      if (x.missing.length > 0) return { ...s, error: `请先为${x.missing.map(t => `“${t.label}”`).join('、')}选择来源列` }
      if (x.invalidCount > 0 && !s.skipInvalid) return { ...s, error: `有 ${x.invalidCount} 行需要修正。可以改好文件重新上传，或勾选“跳过有问题的行”` }
      if (x.validCount === 0) return { ...s, error: '没有可以导入的行' }
      return { ...s, error: '', result: { imported: x.validCount, skipped: x.invalidCount }, notice: '' }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const FOCUS_WITHIN = 'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function DataImportMapper({ defaultState = initialImportState }: { defaultState?: ImportState }) {
  const id = useId()
  const [s, dispatch] = useReducer(importReducer, defaultState)
  const file = findFile(s.fileId)
  const x = analyzeImport(file, s.mapping)
  const rows = s.onlyErrors ? x.rows.filter(r => r.errorCount > 0) : x.rows

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8">
        <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>导入客户</h2>
        <p role="status" className="mt-1 min-h-5 text-sm text-muted-foreground">{s.notice || '为表格里的每一列选择对应字段，确认预览无误后导入。'}</p>

        <fieldset className="mt-5">
          <legend className="sr-only">选择文件</legend>
          <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
            {FILES.map(f => (
              <label
                key={f.id}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border-2 px-4 py-3 transition-colors motion-reduce:transition-none ${FOCUS_WITHIN} ${
                  f.id === file.id ? 'border-primary bg-card text-card-foreground' : 'border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground'
                }`}
              >
                <input type="radio" name={`${id}-file`} value={f.id} checked={f.id === file.id} onChange={() => dispatch({ type: 'file', id: f.id })} className="sr-only" />
                <FileSpreadsheet aria-hidden strokeWidth={1.5} className="size-7 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-strong break-words">{f.name}</span>
                  <span className="block text-sm text-muted-foreground">{f.note}</span>
                </span>
                {f.id === file.id && <Check aria-hidden className="size-5 shrink-0 text-primary" />}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-8 grid grid-cols-1 gap-x-10 gap-y-8 @4xl:grid-cols-12">
          <div className="min-w-0 @4xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg" style={HEADING}>匹配字段</h3>
              <button type="button" onClick={() => dispatch({ type: 'auto-map' })} className={`inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 text-sm text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                <WandSparkles aria-hidden className="size-4" />
                重新自动匹配
              </button>
            </div>
            <ul aria-label="源列与目标字段" className="mt-3 border-t border-border">
              {file.columns.map((column, i) => {
                const target = s.mapping[i]
                const sample = file.rows.find(r => r[i])?.[i] ?? '空列'
                return (
                  <li key={column} data-column={column} data-target={target || 'ignored'} className="flex flex-col gap-2 border-b border-border py-3 @xl:flex-row @xl:items-center @xl:gap-0">
                    <div className="min-w-0 @xl:w-2/5">
                      <p className={`text-base ${target ? 'font-strong' : 'text-muted-foreground'}`}>{column}</p>
                      <p className="truncate text-sm text-muted-foreground">例如 {sample}</p>
                    </div>
                    <span aria-hidden className={`hidden flex-1 items-center px-4 @xl:flex ${target ? 'text-primary' : 'text-muted-foreground'}`}>
                      <span className={`h-0 flex-1 border-t-2 ${target ? 'border-primary' : 'border-dashed border-border'}`} />
                      {target && <ArrowRight className="-ml-1.5 size-4" />}
                    </span>
                    <div className="@xl:w-2/5">
                      <label htmlFor={`${id}-map-${i}`} className="sr-only">“{column}”导入到</label>
                      <select
                        id={`${id}-map-${i}`}
                        value={target}
                        onChange={e => dispatch({ type: 'map', column: i, target: e.target.value as TargetId | '' })}
                        className={`h-control-md w-full cursor-pointer rounded-md border bg-background px-3 text-sm max-md:min-h-touch ${FOCUS} ${target ? 'border-input text-foreground' : 'border-dashed border-input text-muted-foreground'}`}
                      >
                        <option value="">不导入这一列</option>
                        {TARGETS.map(t => {
                          const usedBy = s.mapping.indexOf(t.id)
                          return <option key={t.id} value={t.id}>{t.label}{t.required ? '，必填' : ''}{usedBy >= 0 && usedBy !== i ? `（现为“${file.columns[usedBy]}”）` : ''}</option>
                        })}
                      </select>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <aside aria-labelledby={`${id}-check`} className="rounded-lg bg-surface-sunken p-5 @4xl:col-span-4 @4xl:self-start">
            <h3 id={`${id}-check`} className="text-lg" style={HEADING}>检查结果</h3>
            <p className="mt-3 text-sm">
              <span data-valid={x.validCount} className="font-numeric text-4xl tabular-nums" style={{ fontWeight: 'var(--typo-weight-heading)' }}>{x.missing.length > 0 ? 0 : x.validCount}</span>
              <span className="ml-1.5">/ {x.rows.length} 行可以导入</span>
            </p>
            {x.missing.length > 0 && (
              <p data-missing={x.missing.length} className="mt-4 flex items-start gap-2 rounded-md bg-destructive px-3 py-2 text-sm text-destructive-foreground">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                必填字段还没有来源列：{x.missing.map(t => t.label).join('、')}
              </p>
            )}
            {x.errorsByField.length > 0 ? (
              <dl aria-label="按字段统计的错误" className="mt-4 divide-y divide-border border-y border-border text-sm">
                {x.errorsByField.map(e => (
                  <div key={e.target.id} data-field-errors={e.target.id} className="flex justify-between gap-3 py-2">
                    <dt>{e.target.label}</dt>
                    <dd className="font-numeric tabular-nums">{e.count} 处错误</dd>
                  </div>
                ))}
              </dl>
            ) : x.missing.length === 0 && (
              <p className="mt-3 flex items-center gap-2 text-sm"><Check aria-hidden className="size-4" />没有发现错误</p>
            )}

            {s.result ? (
              <p role="status" data-imported={s.result.imported} className="mt-5 flex items-start gap-2 rounded-md bg-success px-3 py-2.5 text-sm text-success-foreground">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0" />
                已导入 {s.result.imported} 位客户{s.result.skipped > 0 && `，跳过 ${s.result.skipped} 行`}
              </p>
            ) : (
              <>
                {x.invalidCount > 0 && (
                  <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm max-md:min-h-touch">
                    <input type="checkbox" checked={s.skipInvalid} onChange={() => dispatch({ type: 'skip-invalid' })} className={`size-4 cursor-pointer accent-primary ${FOCUS}`} />
                    跳过有问题的行
                  </label>
                )}
                <button type="button" onClick={() => dispatch({ type: 'import' })} className={`mt-4 h-control-lg w-full cursor-pointer rounded-md bg-primary px-4 text-base font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}>
                  {x.missing.length === 0 && x.validCount > 0 && (x.invalidCount === 0 || s.skipInvalid) ? `导入 ${x.validCount} 位客户` : '导入客户'}
                </button>
                {s.error && (
                  <p role="alert" className="mt-3 flex items-start gap-2 rounded-md bg-card px-3 py-2 text-sm text-destructive">
                    <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                    {s.error}
                  </p>
                )}
              </>
            )}
          </aside>
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-between gap-3">
          <h3 id={`${id}-preview`} className="text-lg" style={HEADING}>导入预览</h3>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm max-md:min-h-touch">
            <input type="checkbox" checked={s.onlyErrors} onChange={() => dispatch({ type: 'only-errors' })} className={`size-4 cursor-pointer accent-primary ${FOCUS}`} />
            只看有问题的 {x.invalidCount} 行
          </label>
        </div>
        {x.mapped.length === 0 || rows.length === 0 ? (
          <p className="mt-3 border-t border-border py-8 text-sm text-muted-foreground">{x.mapped.length === 0 ? '至少匹配一个字段后，这里会显示导入效果。' : '所有行都没有问题。'}</p>
        ) : (
          <div role="region" aria-labelledby={`${id}-preview`} tabIndex={0} className={`relative mt-3 overflow-x-auto rounded-lg border-(length:--surface-border-width) border-border bg-card text-card-foreground ${FOCUS}`}>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="px-4 py-2.5 font-strong whitespace-nowrap">行号</th>
                  {x.mapped.map(t => <th key={t.id} scope="col" className="px-4 py-2.5 font-strong whitespace-nowrap">{t.label}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map(r => (
                  <tr key={r.number} data-row={r.number} data-invalid={r.errorCount > 0} className="align-top">
                    <th scope="row" className="px-4 py-2.5 font-numeric text-muted-foreground tabular-nums">{r.number}</th>
                    {x.mapped.map(t => {
                      const cell = r.cells[t.id]
                      return (
                        <td key={t.id} className="px-4 py-2.5 whitespace-nowrap">
                          <span className={cell?.value ? '' : 'text-muted-foreground'}>{cell?.value || '空'}</span>
                          {cell?.error && (
                            <span className="mt-0.5 flex items-center gap-1 text-destructive">
                              <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
                              {cell.error}
                            </span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
