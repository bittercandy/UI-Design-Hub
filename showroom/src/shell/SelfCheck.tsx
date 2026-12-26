import { useEffect, useState } from 'react'
import { BookmarkPlus, Check, CircleAlert, CircleCheck, Copy, Download, Timer, Trash2 } from 'lucide-react'
import { AXES, AXIS_LABEL, lookTitle, type Look, type Mode } from '../lib/catalog'
import { CORE_PAIRS, contrastReport, type ContrastRow } from '../lib/contrast'
import { distinctness } from '../lib/distance'
import { draftPreset } from '../lib/exporters'
import { ruleText } from '../lib/rules'
import { cn } from '../lib/cn'
import { copyText, download, type Draft } from './state'
import type { Rule } from '../lib/catalog'

interface Violation { rule: Rule; mode: Mode }

const MODE_CN: Record<Mode, string> = { light: '浅色', dark: '深色' }
const grade = (row: ContrastRow) => !row.pass ? '不达标' : row.ratio >= 7 ? 'AAA' : row.required >= 4.5 ? 'AA' : '≥3'
const coreRow = (rows: ContrastRow[], pair: (typeof CORE_PAIRS)[number]) =>
  rows.find(r => r.foreground === pair.foreground && r.background === pair.background)

/** 自检摘要（Markdown）：对比度固定列出浅 / 深两种模式；合法性只对 modes 里正在检查的模式下结论 */
export function formatSelfCheckMarkdown({ look, modes, violation }: { look: Look; modes: readonly Mode[]; violation?: Violation }) {
  const { ok, closest } = distinctness(look.dims)
  const { diff, preset } = closest
  const light = contrastReport(look.dims.palette, 'light'), dark = contrastReport(look.dims.palette, 'dark')
  const cell = (row?: ContrastRow) => row ? `${row.ratio.toFixed(2)}:1 ${grade(row)}` : '无数据'
  return [
    `## 组合自检 · ${lookTitle(look)}`,
    '',
    `- 四维：${AXES.map(a => `${AXIS_LABEL[a]} \`${look.dims[a]}\``).join('、')}`,
    `- R1–R4 合法性：${violation ? `不合法，${ruleText(violation.rule)}（${MODE_CN[violation.mode]}模式）` : `合法（已检查${modes.map(m => MODE_CN[m]).join('、')}模式）`}`,
    `- 最近预设：${preset.id} ${preset.name}，${diff.length ? `相差 ${diff.length} 维（${diff.map(a => AXIS_LABEL[a]).join('、')}），${ok ? '满足' : '未达'}区分度门槛` : '完全一致'}`,
    '',
    '| 核心对比度 | 浅色 | 深色 |',
    '| --- | --- | --- |',
    ...CORE_PAIRS.map(pair => `| ${pair.label} | ${cell(coreRow(light, pair))} | ${cell(coreRow(dark, pair))} |`),
    ''
  ].join('\n')
}

function CopySummary({ text }: { text: string }) {
  const [status, setStatus] = useState<'ok' | 'fail' | null>(null)
  useEffect(() => {
    if (!status) return
    const id = setTimeout(() => setStatus(null), 1600)
    return () => clearTimeout(id)
  }, [status])
  return (
    <button type="button" onClick={async () => setStatus(await copyText(text) ? 'ok' : 'fail')}
      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border text-sm hover:bg-accent max-md:h-11">
      {status === 'ok' ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
      <span aria-live="polite">{status === 'ok' ? '已复制' : status === 'fail' ? '复制失败' : '复制自检摘要'}</span>
    </button>
  )
}

export function SelfCheck({ look, modes, violation, appliedMs, drafts, onSaveDraft, onApplyDraft, onDeleteDraft }: {
  look: Look; modes: Mode[]; violation?: Violation; appliedMs: number | null
  drafts: Draft[]; onSaveDraft: () => void; onApplyDraft: (d: Draft) => void; onDeleteDraft: (id: string) => void
}) {
  const dist = distinctness(look.dims)
  const [showAll, setShowAll] = useState(false)
  const reports = modes.map(mode => ({ mode, rows: contrastReport(look.dims.palette, mode) }))
  const failed = reports.flatMap(r => r.rows.filter(x => !x.pass))
  const total = reports.reduce((n, r) => n + r.rows.length, 0)

  return (
    <section aria-label="组合自检" className="flex flex-col gap-3 text-sm">
      <div className={cn('flex items-start gap-2 rounded-md px-3 py-2', violation ? 'bg-destructive/8 text-destructive' : 'bg-success/8')}>
        {violation ? <CircleAlert className="mt-0.5 size-4 shrink-0" /> : <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" />}
        <div>
          <p className="font-strong">{violation ? '组合不合法' : '组合合法'}</p>
          <p className={cn('text-xs', violation ? '' : 'text-muted-foreground')}>
            {violation ? `${ruleText(violation.rule)}${violation.mode === 'light' ? '（浅色模式）' : '（深色模式）'}。导出已停用。` : 'R1–R4 剪枝规则全部通过'}
          </p>
        </div>
      </div>

      <div className="rounded-md border border-border px-3 py-2">
        <p className="flex items-center justify-between">
          <span className="text-muted-foreground">最近预设</span>
          <span className="font-strong">{dist.closest.preset.id} {dist.closest.preset.name}</span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {dist.closest.diff.length === 0 ? '与该预设完全一致' :
            `相差 ${dist.closest.diff.length} 维：${dist.closest.diff.map(a => AXIS_LABEL[a]).join('、')}`}
          {dist.closest.diff.length > 0 && (dist.ok ? '。满足区分度门槛，可提议入库。' : '。不足 2 维，入库前需再调整。')}
        </p>
      </div>

      <div className="rounded-md border border-border px-3 py-2">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">实时对比度</span>
          <button type="button" className="text-xs text-primary hover:underline max-md:-my-3 max-md:min-h-11" onClick={() => setShowAll(v => !v)}>
            {failed.length ? `${failed.length} 项不达标` : `${total} 项全部达标`} · {showAll ? '收起' : '明细'}
          </button>
        </div>
        <ul className="mt-1.5 flex flex-col gap-1">
          {reports.map(({ mode, rows }) => CORE_PAIRS.map(pair => {
            const row = coreRow(rows, pair)
            if (!row) return null
            return (
              <li key={mode + pair.label} className="flex items-center gap-2 text-xs">
                <span className="w-16 text-muted-foreground">{pair.label}{modes.length > 1 && (mode === 'light' ? '·浅' : '·深')}</span>
                <span className="flex-1 font-mono tabular-nums">{row.ratio.toFixed(2)}:1</span>
                <span className={cn('rounded-sm px-1.5 font-strong', row.pass ? 'bg-success/12 text-success' : 'bg-destructive/12 text-destructive')}>
                  {grade(row)}
                </span>
              </li>
            )
          }))}
        </ul>
        {showAll && (
          <ul className="mt-2 max-h-48 overflow-y-auto border-t border-border pt-2 font-mono text-xs leading-5 text-muted-foreground">
            {reports.flatMap(({ mode, rows }) => rows.map((r, i) => (
              <li key={mode + i} className={cn(!r.pass && 'text-destructive')}>
                {modes.length > 1 && (mode === 'light' ? '浅 ' : '深 ')}{r.foreground.slice(2)} / {r.background.slice(2)} {r.ratio.toFixed(2)} ≥ {r.required}
              </li>
            )))}
          </ul>
        )}
      </div>

      {appliedMs != null && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Timer className="size-3.5" />最近一次换肤：样式重算 + 布局 {appliedMs.toFixed(1)} ms（只改 data-* 属性，零重建）
        </p>
      )}

      <CopySummary text={formatSelfCheckMarkdown({ look, modes, violation })} />

      <div className="flex gap-2">
        <button type="button" onClick={onSaveDraft}
          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-border text-sm hover:bg-accent max-md:h-11">
          <BookmarkPlus className="size-4" />收藏为草稿
        </button>
        <button type="button" disabled={!!violation} title="下载当前组合的 preset.json 草稿"
          onClick={() => download(`DRAFT-${look.base}.preset.json`, JSON.stringify(draftPreset({ id: `DRAFT-${Date.now().toString(36).toUpperCase()}`, name: lookTitle(look), look, mode: modes[0] }), null, 2) + '\n', 'application/json')}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border px-3 text-sm hover:bg-accent disabled:opacity-40 max-md:h-11">
          <Download className="size-4" />preset.json
        </button>
      </div>

      {drafts.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs text-muted-foreground">我的草稿（保存在本浏览器）</p>
          <ul className="flex flex-col gap-1">
            {drafts.map(d => (
              <li key={d.id} className="group flex items-center gap-1 rounded-md hover:bg-accent">
                <button type="button" onClick={() => onApplyDraft(d)} className="min-w-0 flex-1 truncate px-2 py-1.5 text-left text-xs max-md:min-h-11">
                  <span className="font-strong">{d.id}</span> <span className="text-muted-foreground">{d.name}{d.mode === 'dark' ? ' · 深色' : ''}</span>
                </button>
                <button type="button" aria-label={`删除草稿 ${d.id}`} onClick={() => onDeleteDraft(d.id)}
                  className="rounded-sm p-1.5 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100 max-md:size-11 max-md:opacity-100">
                  <Trash2 className="mx-auto size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
