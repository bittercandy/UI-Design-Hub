import { Fragment, useId, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { Check, ChevronRight, CircleAlert, Clock, FileCheck2, Lock, Undo2 } from 'lucide-react'
import { Badge, type Tone } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Progress } from '../../components/ui/feedback'
import { Checkbox, Select } from '../../components/ui/form'
import { Kbd } from '../../components/ui/misc'
import { cn } from '../../lib/cn'

// 金额一律用整数“分”运算，避免浮点误差。
type Currency = 'CNY' | 'USD' | 'EUR' | 'HKD'
type Status = '已对平' | '金额不符' | '未达账项'
type Decision = '已批准' | '已退回'

const CURRENCIES: { id: Currency; name: string; rate: number }[] = [
  { id: 'CNY', name: '人民币', rate: 1 },
  { id: 'USD', name: '美元', rate: 7.05 },
  { id: 'EUR', name: '欧元', rate: 8.19 },
  { id: 'HKD', name: '港币', rate: 0.905 }
]
const RATE = Object.fromEntries(CURRENCIES.map(c => [c.id, c.rate])) as Record<Currency, number>

interface Account { id: string; name: string; tail: string; currency: Currency; opening: number }
const ACCOUNTS: Account[] = [
  { id: 'basic', name: '人民币基本户', tail: '3371', currency: 'CNY', opening: 846020000 },
  { id: 'margin', name: '人民币保证金户', tail: '8820', currency: 'CNY', opening: 120000000 },
  { id: 'usd', name: '美元经常项目户', tail: '0417', currency: 'USD', opening: 124000000 },
  { id: 'eur', name: '欧元经常项目户', tail: '0425', currency: 'EUR', opening: 31800000 },
  { id: 'hkd', name: '港币结算户', tail: '5096', currency: 'HKD', opening: 90500000 }
]

/** book / bank：企业账与银行流水的带符号金额，收入为正（借方）、付出为负（贷方），null 表示这一侧还没有记录 */
interface Entry {
  id: string; date: string; voucher: string; account: string; party: string; memo: string
  book: number | null; bank: number | null
  /** 未对平的原因，以及处理按钮和处理后的说明 */
  reason?: string; action?: string; done?: string
}
const ENTRIES: Entry[] = [
  { id: 'e01', date: '11-03', voucher: '银收-0014', account: 'basic', party: '杭州澜石精密机械有限公司', memo: '10 月批次销售回款', book: 128640000, bank: 128640000 },
  { id: 'e02', date: '11-05', voucher: '银付-0021', account: 'basic', party: '城东供电营业部', memo: '10 月生产用电', book: -4821637, bank: -4821637 },
  { id: 'e03', date: '11-07', voucher: '银收-0019', account: 'usd', party: 'Northvale Instruments Inc.', memo: '出口货款，发票 INV-2209', book: 18250000, bank: 18246500,
    reason: '银行实收比发票少 35.00 美元，与中间行扣费标准一致。', action: '补记手续费', done: '35.00 美元已记入财务费用，凭证银付-0043。' },
  { id: 'e04', date: '11-10', voucher: '银付-0026', account: 'basic', party: '代发工资专户', memo: '10 月工资，共 214 人', book: -86294018, bank: -86294018 },
  { id: 'e05', date: '11-12', voucher: '银付-0029', account: 'eur', party: 'Hallmann Optik GmbH', memo: '镜组采购款，合同 HO-118', book: -6432000, bank: -6432000 },
  { id: 'e06', date: '11-14', voucher: '银付-0031', account: 'basic', party: '苏州启衡电子有限公司', memo: '控制板采购款', book: -21568000, bank: -21586000,
    reason: '差额 180.00 能被 9 整除，像是录入时把 860 写成了 680。回单金额为 215,860.00。', action: '按回单更正', done: '已按回单更正为 215,860.00，凭证转-0057。' },
  { id: 'e07', date: '11-18', voucher: '银付-0034', account: 'hkd', party: '维港联运物流有限公司', memo: '10 月仓储与拖车费', book: -3745050, bank: -3745050 },
  { id: 'e08', date: '11-20', voucher: '银收-0027', account: 'margin', party: '市公共资源交易中心', memo: '投标保证金退回', book: 30000000, bank: 30000000 },
  { id: 'e09', date: '11-24', voucher: '银付-0038', account: 'usd', party: 'Pacific Crane Freight LLC', memo: '海运费，提单 PCF-7741', book: -987000, bank: -987000 },
  { id: 'e10', date: '11-26', voucher: '待补凭证', account: 'basic', party: '开户行结息', memo: '第四季度活期利息', book: null, bank: 341862,
    reason: '银行已入账，企业账没有对应凭证。', action: '补记利息收入', done: '利息收入已入账，凭证银收-0033。' },
  { id: 'e11', date: '11-28', voucher: '银付-0041', account: 'basic', party: '宁波致远包装有限公司', memo: '转账支票，票号 20931', book: -5600000, bank: null,
    reason: '支票已开出，对方还没有到银行兑付。', action: '列入调节表', done: '已列入 11 月余额调节表，下月兑付后自动勾销。' },
  { id: 'e12', date: '11-29', voucher: '银收-0030', account: 'eur', party: 'Studio Verlinden BV', memo: '样机尾款', book: 2890000, bank: 2890000 },
  { id: 'e13', date: '11-30', voucher: '银收-0031', account: 'hkd', party: '香港恒裕贸易有限公司', memo: '11 月分销回款', book: 12600000, bank: 12600000 }
]
const accountOf = (e: Entry) => ACCOUNTS.find(a => a.id === e.account)!

const LIMITS: { currency: Currency; limit: number }[] = [
  { currency: 'USD', limit: 150000000 },
  { currency: 'EUR', limit: 50000000 },
  { currency: 'HKD', limit: 120000000 }
]

interface Approval { id: string; party: string; purpose: string; currency: Currency; amount: number; note: string; check?: string }
const APPROVALS: Approval[] = [
  { id: 'p1', party: 'Kestrel Components Ltd.', purpose: '贴片设备尾款', currency: 'USD', amount: 28600000, note: '合同、发票、报关单齐全，金额一致。' },
  { id: 'p2', party: 'Hallmann Optik GmbH', purpose: '镜组第二批预付款', currency: 'EUR', amount: 4150000, note: '收款账号在 11 月 21 日变更过。', check: '已回拨预留电话，核实新账号' },
  { id: 'p3', party: '宁波致远包装有限公司', purpose: '年度包材框架结算', currency: 'CNY', amount: 62000000, note: '关联方付款，已附董事会授权。' }
]

const split = (cents: number) => {
  const abs = Math.abs(cents)
  return [String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+$)/g, ','), String(abs % 100).padStart(2, '0')]
}
const money = (cents: number) => split(cents).join('.')
const signed = (cents: number) => (cents < 0 ? '−' : cents > 0 ? '+' : '') + money(cents)
const toCny = (cents: number, c: Currency) => Math.round(cents * RATE[c])
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)

const NUM = 'sr-num tabular-nums whitespace-nowrap'

/** 分位降一级颜色，元位成为视觉重心；未平金额（warn）整数与分位同色 */
function Amount({ cents, sign, warn, className }: { cents: number; sign?: boolean; warn?: boolean; className?: string }) {
  const [yuan, fen] = split(cents)
  return (
    <span className={cn(NUM, warn && 'text-warning', className)}>
      {sign && cents !== 0 && (cents < 0 ? '−' : '+')}{yuan}<span className={cn(!warn && 'text-muted-foreground')}>.{fen}</span>
    </span>
  )
}

const STATUS: Record<Status, { tone: Tone; icon: typeof Check }> = {
  已对平: { tone: 'outline', icon: Check },
  金额不符: { tone: 'warning', icon: CircleAlert },
  未达账项: { tone: 'info', icon: Clock }
}
const FILTERS: ('全部' | Status)[] = ['全部', '金额不符', '未达账项', '已对平']

export default function Fin17() {
  const uid = useId()
  const [resolved, setResolved] = useState<string[]>([])
  const [filter, setFilter] = useState<'全部' | Status>('全部')
  const [currency, setCurrency] = useState<'全部' | Currency>('全部')
  /** 在当前筛选下刚处理过的行先留在原位，换筛选时再归位 */
  const [kept, setKept] = useState<string[]>([])
  const [open, setOpen] = useState<string | null>('e03')
  const [decisions, setDecisions] = useState<Record<string, Decision | undefined>>({})
  const [checked, setChecked] = useState<string[]>([])
  const [submitted, setSubmitted] = useState(false)
  const [message, setMessage] = useState('')

  // 除“列入调节表”外，处理动作都会把企业账更正为银行金额；未达支票的企业账本身是对的。
  const rows = ENTRIES.map(e => {
    const handled = resolved.includes(e.id)
    const book = handled && e.bank !== null ? e.bank : e.book
    const diff = handled ? 0 : (book ?? 0) - (e.bank ?? 0)
    const status: Status = diff === 0 ? '已对平' : e.book === null || e.bank === null ? '未达账项' : '金额不符'
    return { ...e, book, diff, status, handled, currency: accountOf(e).currency }
  })
  const openRows = rows.filter(r => r.diff !== 0)
  const accounts = ACCOUNTS.map(a => {
    const own = rows.filter(r => r.account === a.id)
    return { ...a, balance: a.opening + sum(own.map(r => r.book ?? 0)), diff: sum(own.map(r => r.diff)) }
  })
  const total = sum(accounts.map(a => toCny(a.balance, a.currency)))
  const debit = sum(rows.map(r => toCny(Math.max(r.book ?? 0, 0), r.currency)))
  const credit = sum(rows.map(r => toCny(Math.max(-(r.book ?? 0), 0), r.currency)))
  const gap = sum(openRows.map(r => toCny(r.diff, r.currency)))

  const inCurrency = rows.filter(r => currency === '全部' || r.currency === currency)
  const visible = inCurrency.filter(r => filter === '全部' || r.status === filter || kept.includes(r.id))
  const pending = APPROVALS.filter(a => !decisions[a.id]).length

  const changeFilter = (next: '全部' | Status, cur = currency) => { setFilter(next); setCurrency(cur); setKept([]) }

  const locate = (id: string) => {
    flushSync(() => { changeFilter('全部', '全部'); setOpen(id) })
    document.getElementById(`${uid}-toggle-${id}`)?.focus()
  }

  const resolve = (row: (typeof rows)[number]) => {
    setKept(k => [...k, row.id])
    setResolved(r => (row.handled ? r.filter(id => id !== row.id) : [...r, row.id]))
    setMessage(row.handled ? `已撤销对“${row.party}”的处理，差额重新计入。` : `${row.party}：${row.done}`)
  }

  const decide = (a: Approval, next: Decision | undefined, e: MouseEvent<HTMLButtonElement>) => {
    const group = e.currentTarget.parentElement
    flushSync(() => {
      setDecisions(d => ({ ...d, [a.id]: next }))
      setMessage(next ? `${next}：${a.party} ${a.currency} ${money(a.amount)}。` : `已撤销对“${a.party}”的审批决定。`)
    })
    // “退回”按钮会随决定消失，把焦点交给同组的“撤销”
    group?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
  }

  const moveRow = (e: KeyboardEvent<HTMLElement>) => {
    const toggles = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-row]')]
    const at = toggles.indexOf(e.target as HTMLButtonElement)
    if (at < 0) return
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: toggles.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    toggles[Math.min(Math.max(to, 0), toggles.length - 1)].focus()
  }

  return (
    <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-4 bg-background p-4 text-foreground lg:p-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="text-2xl">11月银行对账</h1>
          <p className="mt-1 text-muted-foreground">华东结算中心，账期 2026-11-01 至 2026-11-30，12 月 3 日 18:00 前提交复核</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p id={uid + '-submit'} className="text-muted-foreground">
            {submitted ? '已交给复核岗，账面已锁定' : openRows.length ? `还有 ${openRows.length} 笔未平，平账后可提交` : '所有差额都已处理'}
          </p>
          <Button variant={submitted ? 'outline' : 'default'} disabled={openRows.length > 0} aria-describedby={uid + '-submit'}
            onClick={() => { setSubmitted(!submitted); setMessage(submitted ? '已撤回提交，可以继续修改。' : '11 月对账已提交复核。') }}>
            {submitted ? <Undo2 className="size-icon" aria-hidden /> : <FileCheck2 className="size-icon" aria-hidden />}
            {submitted ? '撤回提交' : '提交复核'}
          </Button>
        </div>
      </header>

      <section className="sr-card overflow-hidden" aria-label="多账户资金总览">
        <dl className="grid grid-cols-2 gap-px bg-border md:grid-cols-3 xl:grid-cols-6">
          <div className="bg-card p-4">
            <dt className="text-muted-foreground">资金总额，折人民币</dt>
            <dd className="mt-1"><Amount cents={total} className="text-lg font-strong" /></dd>
            <dd className="mt-1 text-sm text-muted-foreground">{accounts.length} 个账户，按月末记账汇率折算</dd>
          </div>
          {accounts.map(a => (
            <div key={a.id} className="bg-card p-4">
              <dt className="text-muted-foreground">{a.name}</dt>
              <dd className="mt-1"><Amount cents={a.balance} className="text-lg" /></dd>
              <dd className="mt-1 flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
                <span>{a.currency}，尾号 <span className={NUM}>{a.tail}</span></span>
                {a.diff === 0 ? <span>已对平</span> : <span className="font-strong text-warning">差 <Amount cents={a.diff} sign warn /></span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-label="差额栏" className="sr-card sr-raised z-10 flex flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 md:sticky md:top-19">
        <dl className="flex flex-wrap items-center gap-x-8 gap-y-2">
          <div><dt className="text-sm text-muted-foreground">借方合计</dt><dd><Amount cents={debit} /></dd></div>
          <div><dt className="text-sm text-muted-foreground">贷方合计</dt><dd><Amount cents={credit} /></dd></div>
          <div>
            <dt className="text-sm text-muted-foreground">未平差额，折人民币</dt>
            <dd><Amount cents={gap} sign warn={gap !== 0} className="text-xl font-strong" /></dd>
          </div>
        </dl>
        {openRows.length > 0 ? (
          <ul className="flex flex-wrap gap-2 lg:ml-auto" aria-label="未平明细，点击定位">
            {openRows.map(r => (
              <li key={r.id}>
                <Button variant="outline" onClick={() => locate(r.id)} aria-label={`定位 ${r.party}，差额 ${r.currency} ${signed(r.diff)}`}>
                  <span className="text-muted-foreground">{r.currency}</span><Amount cents={r.diff} sign warn />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 lg:ml-auto"><Check className="size-icon text-success" aria-hidden />借贷两边已对平</p>
        )}
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-12">
        <section className="sr-card min-w-0 xl:col-span-9" aria-labelledby={uid + '-ledger'}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border px-4 py-3">
            <h2 id={uid + '-ledger'} className="text-lg">对账流水</h2>
            <div role="group" aria-label="按状态筛选" className="flex flex-wrap gap-1">
              {FILTERS.map(f => (
                <Button key={f} size="sm" variant={filter === f ? 'secondary' : 'ghost'} aria-pressed={filter === f} onClick={() => changeFilter(f)}>
                  {f}<span className={cn(NUM, 'text-muted-foreground')}>{inCurrency.filter(r => f === '全部' || r.status === f).length}</span>
                </Button>
              ))}
            </div>
            <div className="w-40 sm:ml-auto">
              <Select aria-label="按币种筛选" value={currency} onChange={e => changeFilter(filter, e.target.value as '全部' | Currency)}>
                <option value="全部">全部币种</option>
                {CURRENCIES.map(c => <option key={c.id} value={c.id}>{c.name} {c.id}</option>)}
              </Select>
            </div>
          </div>

          <div className="overflow-x-auto" role="region" aria-label="对账流水表，可横向滚动" tabIndex={0}>
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border text-sm text-muted-foreground">
                  <th scope="col" className="py-2 pr-3 pl-4 font-body">对方与摘要</th>
                  <th scope="col" className="px-3 py-2 font-body max-md:hidden">日期与凭证</th>
                  <th scope="col" className="px-3 py-2 font-body">币种</th>
                  <th scope="col" className="px-3 py-2 text-right font-body">借方</th>
                  <th scope="col" className="px-3 py-2 text-right font-body">贷方</th>
                  <th scope="col" className="px-3 py-2 text-right font-body">银行流水</th>
                  <th scope="col" className="px-3 py-2 text-right font-body">差额</th>
                  <th scope="col" className="py-2 pr-4 pl-3 font-body">状态</th>
                </tr>
              </thead>
              <tbody onKeyDown={moveRow}>
                {visible.map(r => {
                  const expanded = open === r.id
                  const { tone, icon: Icon } = STATUS[r.status]
                  const detail = `${uid}-detail-${r.id}`
                  return (
                    <Fragment key={r.id}>
                      <tr className={cn('border-b border-border', expanded ? 'bg-muted/50' : 'hover:bg-muted/50')}>
                        <th scope="row" className="py-1 pr-3 pl-2 font-body">
                          <button type="button" data-row id={`${uid}-toggle-${r.id}`} aria-expanded={expanded} aria-controls={expanded ? detail : undefined}
                            onClick={() => setOpen(expanded ? null : r.id)}
                            className="flex w-full scroll-mt-64 items-center gap-2 rounded-sm px-1 py-1 text-left max-md:min-h-touch">
                            <ChevronRight className={cn('size-icon shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none', expanded && 'rotate-90')} aria-hidden />
                            <span className="min-w-40">
                              <span className="block">{r.party}</span>
                              <span className="block text-sm text-muted-foreground">{r.memo}</span>
                            </span>
                          </button>
                        </th>
                        <td className="px-3 whitespace-nowrap max-md:hidden">
                          <span className={cn(NUM, 'block')}>{r.date}</span>
                          <span className="block text-sm text-muted-foreground">{r.voucher}</span>
                        </td>
                        <td className="px-3 text-muted-foreground">{r.currency}</td>
                        <td className="px-3 text-right">{r.book !== null && r.book > 0 && <Amount cents={r.book} />}</td>
                        <td className="px-3 text-right">{r.book !== null && r.book < 0 && <Amount cents={r.book} />}</td>
                        <td className="px-3 text-right text-muted-foreground">{r.bank === null ? '无记录' : <Amount cents={r.bank} sign />}</td>
                        <td className="px-3 text-right">
                          <Amount cents={r.diff} sign warn={r.diff !== 0} className={r.diff === 0 ? 'text-muted-foreground' : 'font-strong'} />
                        </td>
                        <td className="py-1 pr-4 pl-3"><Badge tone={tone} subtle className="text-sm!"><Icon className="size-3.5" aria-hidden />{r.status}</Badge></td>
                      </tr>
                      {expanded && (
                        <tr id={detail} className="border-b border-border bg-muted/50">
                          <td colSpan={8} className="px-4 pt-1 pb-4">
                            <div className="flex flex-wrap items-start gap-x-10 gap-y-4 max-md:sticky max-md:left-4 max-md:max-w-xs md:pl-6">
                              <dl className="grid grid-cols-2 gap-y-1">
                                <dt className="text-muted-foreground">企业账</dt>
                                <dd className="text-right">{r.book === null ? '无记录' : <Amount cents={r.book} sign />}</dd>
                                <dt className="text-muted-foreground">银行流水</dt>
                                <dd className="text-right">{r.bank === null ? '无记录' : <Amount cents={r.bank} sign />}</dd>
                                <dt className="border-t border-border pt-1">待处理差额</dt>
                                <dd className="border-t border-border pt-1 text-right"><Amount cents={r.diff} sign warn={r.diff !== 0} className="font-strong" /></dd>
                              </dl>
                              <div className="max-w-md min-w-0 flex-1">
                                <p>{r.handled ? r.done : r.reason ?? '企业账与银行流水金额一致，系统已自动勾对。'}</p>
                                <p className="mt-1 text-sm text-muted-foreground">{accountOf(r).name}，尾号 {accountOf(r).tail}，{r.date} {r.voucher}</p>
                                {r.action && (
                                  <Button className="mt-3" variant={r.handled ? 'outline' : 'default'} disabled={submitted} onClick={() => resolve(r)}>
                                    {r.handled && <Undo2 className="size-icon" aria-hidden />}{r.handled ? '撤销处理' : r.action}
                                  </Button>
                                )}
                                {r.action && submitted && <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground"><Lock className="size-3.5" aria-hidden />撤回提交后才能修改</p>}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
            {visible.length === 0 && (
              <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
                <p>这个状态和币种下没有流水。</p>
                <Button variant="outline" onClick={() => changeFilter('全部', '全部')}>清除筛选</Button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 text-sm text-muted-foreground">
            <p role="status">{message || `显示 ${visible.length} 笔，差额等于企业账减银行流水`}</p>
            <p className="flex items-center gap-1.5 max-md:hidden"><Kbd>↑</Kbd><Kbd>↓</Kbd>换行<Kbd>Enter</Kbd>展开</p>
          </div>
        </section>

        <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:col-span-3 xl:grid-cols-1">
          <section className="sr-card p-4" aria-labelledby={uid + '-risk'}>
            <h2 id={uid + '-risk'} className="text-lg">外币风险敞口</h2>
            <p className="mt-1 text-sm text-muted-foreground">账面余额减去已批准的付款，超过限额八成时提示</p>
            <ul className="mt-4 flex flex-col gap-4">
              {LIMITS.map(({ currency: c, limit }) => {
                const approved = sum(APPROVALS.filter(a => a.currency === c && decisions[a.id] === '已批准').map(a => a.amount))
                const exposure = sum(accounts.filter(a => a.currency === c).map(a => a.balance)) - approved
                const used = Math.round((exposure / limit) * 100)
                const near = used >= 80
                const name = CURRENCIES.find(x => x.id === c)!.name
                return (
                  <li key={c}>
                    <div className="mb-1 flex items-baseline justify-between gap-3">
                      <span>{name}</span>
                      <span className={cn(NUM, near && 'font-strong text-warning')}>{used}%</span>
                    </div>
                    <Progress value={used} tone={near ? 'warning' : 'primary'} label={`${name}敞口占限额比例`} />
                    <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
                      <Amount cents={exposure} /><span>限额 <Amount cents={limit} /></span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="sr-card" aria-labelledby={uid + '-approval'}>
            <div className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-1">
              <h2 id={uid + '-approval'} className="text-lg">付款合规审批</h2>
              <span className="text-sm text-muted-foreground">{pending ? `${pending} 单待审` : '全部审完'}</span>
            </div>
            <ul className="divide-y divide-border">
              {APPROVALS.map(a => {
                const decision = decisions[a.id]
                const blocked = !!a.check && !checked.includes(a.id)
                return (
                  <li key={a.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="font-strong">{a.party}</span>
                      <span className={NUM}><span className="text-muted-foreground">{a.currency}</span> <Amount cents={a.amount} /></span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{a.purpose}。{a.note}</p>
                    {a.check && !decision && (
                      <div className="mt-2">
                        <Checkbox label={a.check} checked={!blocked} onChange={v => setChecked(ids => (v ? [...ids, a.id] : ids.filter(id => id !== a.id)))} />
                      </div>
                    )}
                    <div role="group" aria-label={`${a.party} 审批`} className="mt-3 flex items-center gap-2">
                      <Button size="sm" variant={decision ? 'ghost' : 'secondary'} disabled={!decision && blocked}
                        onClick={e => decide(a, decision ? undefined : '已批准', e)}>
                        {decision ? '撤销' : '批准'}
                      </Button>
                      {decision
                        ? <Badge tone={decision === '已批准' ? 'success' : 'secondary'} subtle className="text-sm!">{decision}</Badge>
                        : <Button size="sm" variant="outline" onClick={e => decide(a, '已退回', e)}>退回</Button>}
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
