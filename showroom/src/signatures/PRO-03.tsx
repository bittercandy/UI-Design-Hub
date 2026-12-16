import { useMemo, useState } from 'react'
import { AlertTriangle, Download, Filter, Lock, Plus, Search, Sigma } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/form'
import { cn } from '../lib/cn'

type Status = '正常' | '低库存' | '缺货' | '冻结'
interface Row { sku: string; name: string; loc: string; spec: string; open: number; inQty: number; outQty: number; safe: number; frozen?: boolean }

const ROWS: Row[] = [
  { sku: 'SKU-10021', name: '无酸档案盒 A4', loc: 'A-01-03', spec: '80mm / 箱 20', open: 420, inQty: 200, outQty: 388, safe: 150 },
  { sku: 'SKU-10022', name: '牛皮纸文件袋', loc: 'A-01-04', spec: '加厚 / 包 50', open: 96, inQty: 0, outQty: 61, safe: 80 },
  { sku: 'SKU-10037', name: '中性笔芯 0.5', loc: 'A-02-01', spec: '黑 / 盒 100', open: 1200, inQty: 600, outQty: 912, safe: 500 },
  { sku: 'SKU-10045', name: '标签打印纸', loc: 'A-02-06', spec: '60×40 / 卷', open: 38, inQty: 0, outQty: 38, safe: 30 },
  { sku: 'SKU-10058', name: '订书钉 24/6', loc: 'B-03-02', spec: '盒 1000', open: 310, inQty: 120, outQty: 94, safe: 100 },
  { sku: 'SKU-10063', name: '碳带 110mm', loc: 'B-03-05', spec: '卷 300m', open: 64, inQty: 40, outQty: 22, safe: 40, frozen: true },
  { sku: 'SKU-10071', name: '复印纸 A4 70g', loc: 'C-01-01', spec: '箱 5 包', open: 180, inQty: 300, outQty: 402, safe: 120 },
  { sku: 'SKU-10079', name: '硒鼓 CF259A', loc: 'C-02-03', spec: '支', open: 22, inQty: 6, outQty: 19, safe: 12 },
  { sku: 'SKU-10084', name: '白板笔 黑', loc: 'C-02-07', spec: '盒 10', open: 75, inQty: 30, outQty: 28, safe: 30 },
  { sku: 'SKU-10092', name: '密封胶带 48mm', loc: 'D-01-02', spec: '卷', open: 540, inQty: 0, outQty: 216, safe: 200 },
  { sku: 'SKU-10095', name: '防静电袋 20×30', loc: 'D-01-05', spec: '包 100', open: 12, inQty: 0, outQty: 12, safe: 20 },
  { sku: 'SKU-10103', name: '电池 AA 碱性', loc: 'D-02-01', spec: '板 4 粒', open: 260, inQty: 100, outQty: 141, safe: 80 }
]

const COLS = ['SKU', '品名', '仓位', '规格', '期初', '入库', '出库', '结存', '安全库存', '状态'] as const
const LETTERS = 'ABCDEFGHIJ'
const balanceOf = (r: Row) => r.open + r.inQty - r.outQty
const statusOf = (r: Row): Status => (r.frozen ? '冻结' : balanceOf(r) <= 0 ? '缺货' : balanceOf(r) < r.safe ? '低库存' : '正常')
const cellOf = (r: Row, c: number): string | number => [r.sku, r.name, r.loc, r.spec, r.open, r.inQty, r.outQty, balanceOf(r), r.safe, statusOf(r)][c]

export default function MonoInventoryLedger() {
  const [filter, setFilter] = useState<Status | '全部'>('全部')
  const [q, setQ] = useState('')
  const [cell, setCell] = useState<[number, number]>([0, 7])
  const rows = useMemo(() => ROWS.filter(r => (filter === '全部' || statusOf(r) === filter) && (!q || r.name.includes(q) || r.sku.includes(q.toUpperCase()))), [filter, q])
  const counts = useMemo(() => {
    const c: Record<string, number> = { 全部: ROWS.length }
    for (const r of ROWS) c[statusOf(r)] = (c[statusOf(r)] ?? 0) + 1
    return c
  }, [])
  const selRow = rows[cell[0]]
  const sum = (k: 'open' | 'inQty' | 'outQty') => rows.reduce((n, r) => n + r[k], 0)

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background p-4 text-foreground lg:p-6">
      <header className="mb-3 flex flex-wrap items-end gap-3">
        <div>
          <h1 className="sr-h text-xl">耗材库存台账</h1>
          <p className="text-sm text-muted-foreground">2026 年 12 月 · 综合仓 · 截至 15 日 18:00</p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm"><Download className="size-4" aria-hidden />导出</Button>
          <Button size="sm"><Plus className="size-4" aria-hidden />入库登记</Button>
        </div>
      </header>

      <div className="mb-3 flex flex-wrap items-center gap-2 border-y border-foreground py-2">
        <Filter className="size-4 text-muted-foreground" aria-hidden />
        {(['全部', '正常', '低库存', '缺货', '冻结'] as const).map(s => (
          <button key={s} type="button" aria-pressed={filter === s} onClick={() => { setFilter(s); setCell([0, 7]) }}
            className={cn('border px-2.5 py-0.5 text-sm', filter === s ? 'border-foreground bg-foreground text-background' : 'border-border hover:border-foreground')}>
            {s} <span className="sr-num opacity-70">{counts[s] ?? 0}</span>
          </button>
        ))}
        <div className="relative ml-auto w-full sm:w-60">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="品名 / SKU" className="pl-8" aria-label="搜索库存" />
        </div>
      </div>

      <div className="mb-2 flex items-stretch border border-border text-sm">
        <span className="sr-num w-16 shrink-0 border-r border-border bg-muted px-2 py-1 text-center">{LETTERS[cell[1]]}{cell[0] + 1}</span>
        <Sigma className="mx-2 size-4 self-center text-muted-foreground" aria-hidden />
        <span className="truncate px-1 py-1 font-mono">
          {selRow ? (cell[1] === 7 ? `=E${cell[0] + 1}+F${cell[0] + 1}-G${cell[0] + 1}  → ${balanceOf(selRow)}` : String(cellOf(selRow, cell[1]))) : '—'}
        </span>
      </div>

      <div className="overflow-auto border border-foreground">
        <table className="w-full min-w-[980px] border-collapse text-sm">
          <thead className="sticky top-0">
            <tr className="bg-muted text-xs text-muted-foreground">
              <th className="sticky left-0 w-10 border border-border bg-muted" />
              {LETTERS.split('').map((l, i) => <th key={l} className={cn('border border-border py-0.5 font-normal', cell[1] === i && 'bg-foreground text-background')}>{l}</th>)}
            </tr>
            <tr className="bg-background text-left">
              <th className="sticky left-0 border border-border bg-background" />
              {COLS.map((c, i) => <th key={c} className={cn('border border-border px-2 py-1 font-strong', i >= 4 && i <= 8 && 'text-right')}>{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => {
              const st = statusOf(r)
              return (
                <tr key={r.sku}>
                  <td className={cn('sticky left-0 border border-border bg-muted text-center text-xs sr-num', cell[0] === ri ? 'bg-foreground text-background' : 'text-muted-foreground')}>{ri + 1}</td>
                  {COLS.map((_, ci) => {
                    const v = cellOf(r, ci)
                    const active = cell[0] === ri && cell[1] === ci
                    return (
                      <td key={ci} onClick={() => setCell([ri, ci])}
                        className={cn('cursor-cell whitespace-nowrap border border-border px-2 py-1',
                          ci === 0 && 'sticky left-10 bg-background font-mono text-xs',
                          ci >= 4 && ci <= 8 && 'text-right sr-num',
                          ci === 7 && st !== '正常' && st !== '冻结' && 'font-strong',
                          active && 'outline-2 -outline-offset-2 outline-foreground')}>
                        {ci === 9 ? (
                          st === '低库存' || st === '缺货'
                            ? <span className="inline-flex items-center gap-1 bg-warning px-1.5 text-xs font-strong text-warning-foreground"><AlertTriangle className="size-3" aria-hidden />{st}</span>
                            : st === '冻结'
                              ? <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Lock className="size-3" aria-hidden />冻结</span>
                              : <span className="text-xs text-muted-foreground">正常</span>
                        ) : v}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
            {rows.length === 0 && <tr><td colSpan={11} className="border border-border py-8 text-center text-muted-foreground">无匹配记录</td></tr>}
          </tbody>
          <tfoot>
            <tr className="bg-muted font-strong">
              <td className="sticky left-0 border border-border bg-muted" />
              <td className="sticky left-10 border border-border bg-muted px-2 py-1 text-xs">合计</td>
              <td colSpan={3} className="border border-border px-2 py-1 text-xs text-muted-foreground">{rows.length} 个品项</td>
              <td className="border border-border px-2 py-1 text-right sr-num">{sum('open')}</td>
              <td className="border border-border px-2 py-1 text-right sr-num">{sum('inQty')}</td>
              <td className="border border-border px-2 py-1 text-right sr-num">{sum('outQty')}</td>
              <td className="border border-border px-2 py-1 text-right sr-num">{sum('open') + sum('inQty') - sum('outQty')}</td>
              <td colSpan={2} className="border border-border" />
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">点击任意单元格查看取值 · 黄色标记仅用于低库存与缺货</p>
    </div>
  )
}
