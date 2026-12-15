import { useCallback, useState, type ReactNode } from 'react'
import { ChevronDown, CloudOff, FileSearch, Inbox, Plus, RefreshCw, Settings2, Trash2 } from 'lucide-react'
import { Badge, type Tone } from '../components/ui/badge'
import { Button, type ButtonVariant } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Alert, Progress, Skeleton, ToastStack, type ToastItem } from '../components/ui/feedback'
import { Avatar, Tabs } from '../components/ui/misc'
import { Dialog, Menu, MenuItem, Tooltip } from '../components/ui/overlay'

const variants: { id: ButtonVariant; label: string }[] = [
  { id: 'default', label: '主要' }, { id: 'secondary', label: '次要' }, { id: 'outline', label: '描边' },
  { id: 'ghost', label: '幽灵' }, { id: 'destructive', label: '危险' }, { id: 'link', label: '链接' }
]
const states: { id: string; label: string }[] = [
  { id: 'default', label: '默认' }, { id: 'hover', label: '悬停' }, { id: 'pressed', label: '按下' },
  { id: 'focus', label: '焦点' }, { id: 'disabled', label: '禁用' }, { id: 'loading', label: '加载中' }
]
const badgeTones: { tone: Tone; label: string }[] = [
  { tone: 'default', label: '主要' }, { tone: 'secondary', label: '次要' }, { tone: 'outline', label: '描边' },
  { tone: 'brand', label: '品牌' }, { tone: 'success', label: '已通过' }, { tone: 'warning', label: '待复核' },
  { tone: 'info', label: '处理中' }, { tone: 'destructive', label: '已驳回' }
]
const toastPresets: Omit<ToastItem, 'id'>[] = [
  { tone: 'success', title: '已保存', body: '“华东仓 12 月盘点计划”已同步给 8 位成员。' },
  { tone: 'warning', title: '库存接近下限', body: 'SKU 6920-114 仅剩 42 件，建议今天发起补货。' },
  { tone: 'destructive', title: '导出失败', body: '报表超过 50,000 行，请缩小时间范围后重试。' },
  { tone: 'success', title: '已删除', body: '“12 月盘点计划”及其盘点记录已删除。' }
]

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader><div><CardTitle>{title}</CardTitle><CardDescription>{description}</CardDescription></div></CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

export default function States() {
  const [dialog, setDialog] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [tab, setTab] = useState<'all' | 'mine' | 'done'>('all')
  const [menu, setMenu] = useState(false)
  const [alertOpen, setAlertOpen] = useState(true)
  const pushToast = (i: number) => setToasts(t => [...t.slice(-2), { id: Date.now(), ...toastPresets[i % toastPresets.length] }])
  const closeToast = (id: number) => setToasts(t => t.filter(x => x.id !== id))
  const closeDialog = useCallback(() => setDialog(false), [])

  return (
    <div className="sr-page min-h-screen">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6 max-md:gap-4 max-md:p-3">
        <header>
          <h1 className="text-2xl">组件状态墙</h1>
          <p className="mt-1 text-sm text-muted-foreground">同一套语义 Token 下的全部按钮变体、反馈组件与空态。切换皮肤时，只有变量在变。</p>
        </header>

        <Section title="按钮变体 × 交互态" description="悬停、按下、焦点为强制展示态；每屏只出现一个主要按钮是落地时的约束，这里仅作对照。">
          <div className="overflow-x-auto">
            <table className="w-full min-w-3xl border-collapse">
              <thead>
                <tr>
                  <th className="w-16 py-2 text-left text-xs font-strong text-muted-foreground" scope="col">变体</th>
                  {states.map(s => <th key={s.id} scope="col" className="py-2 text-left text-xs font-strong text-muted-foreground">{s.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {variants.map(v => (
                  <tr key={v.id} className="border-t border-border">
                    <th scope="row" className="py-3 text-left text-sm font-body text-muted-foreground">{v.label}</th>
                    {states.map(s => (
                      <td key={s.id} className="py-3 pr-3">
                        <Button variant={v.id} size="sm"
                          force={s.id === 'hover' || s.id === 'pressed' || s.id === 'focus' ? s.id : undefined}
                          disabled={s.id === 'disabled'} loading={s.id === 'loading'}>
                          {s.id === 'loading' ? '提交中' : v.id === 'destructive' ? '删除' : '确认'}
                        </Button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button size="sm">小号</Button><Button>中号</Button><Button size="lg">大号</Button>
            <Tooltip label="刷新数据"><Button variant="outline" size="icon" aria-label="刷新数据"><RefreshCw className="size-4" /></Button></Tooltip>
            <Tooltip label="看板设置"><Button variant="ghost" size="icon" aria-label="看板设置"><Settings2 className="size-4" /></Button></Tooltip>
            <span className="relative">
              <Button variant="outline" onClick={() => setMenu(m => !m)} aria-expanded={menu}>批量操作<ChevronDown className="size-4" /></Button>
              <Menu open={menu} className="top-full left-0 mt-1">
                <MenuItem onClick={() => setMenu(false)}>标记为已处理</MenuItem>
                <MenuItem onClick={() => setMenu(false)}>分配给我</MenuItem>
                <MenuItem danger icon={<Trash2 className="size-4" />} onClick={() => setMenu(false)}>删除所选</MenuItem>
              </Menu>
            </span>
          </div>
        </Section>

        <div className="grid grid-cols-2 gap-6 max-lg:grid-cols-1 max-md:gap-4">
          <Section title="提示与通知" description="Alert 常驻页面，Toast 由操作触发并自动堆叠。">
            <div className="flex flex-col gap-3">
              {alertOpen && <Alert tone="info" title="系统将在今晚 23:00 维护" onClose={() => setAlertOpen(false)}>预计 30 分钟，期间无法提交出库单。</Alert>}
              <Alert tone="success" title="对账完成">新旧系统库存差异为 0。</Alert>
              <Alert tone="warning" title="3 个盘点任务即将逾期">请在 12 月 18 日前完成复盘确认。</Alert>
              <Alert tone="destructive" title="电子签章证书已过期">续期前无法签署新合同，请联系管理员。</Alert>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={() => pushToast(0)}>弹出成功通知</Button>
                <Button variant="outline" size="sm" onClick={() => pushToast(1)}>弹出警告通知</Button>
                <Button variant="outline" size="sm" onClick={() => pushToast(2)}>弹出错误通知</Button>
              </div>
            </div>
          </Section>

          <Section title="对话框、标签页与徽标" description="危险操作必须二次确认。">
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap gap-2">
                <Button variant="destructive" onClick={() => setDialog(true)}><Trash2 className="size-4" />删除盘点计划</Button>
              </div>
              <Tabs value={tab} onChange={setTab} items={[
                { id: 'all', label: '全部 128' }, { id: 'mine', label: '分配给我 12' }, { id: 'done', label: '已完成 96' }
              ]} />
              <p className="text-sm text-muted-foreground">
                {tab === 'all' ? '显示本周所有工单，按紧急程度排序。' : tab === 'mine' ? '你负责的 12 张工单里，有 2 张今天到期。' : '已完成的工单保留 90 天，可随时导出。'}
              </p>
              <div className="flex flex-wrap gap-2">{badgeTones.map(b => <Badge key={b.tone} tone={b.tone}>{b.label}</Badge>)}</div>
              <div className="flex flex-wrap gap-2">{badgeTones.map(b => <Badge key={b.tone} tone={b.tone} subtle>{b.label}</Badge>)}</div>
              <div className="flex items-center -space-x-2">
                {['周若宁', '陈一舟', '林溪', '顾北辰', '沈知微'].map((n, i) => <span key={n} className="rounded-full ring-2 ring-card"><Avatar name={n} tone={i} size="sm" /></span>)}
                <span className="pl-4 text-sm text-muted-foreground">5 位成员正在协作</span>
              </div>
            </div>
          </Section>
        </div>

        <div className="grid grid-cols-3 gap-6 max-lg:grid-cols-1 max-md:gap-4">
          <Section title="进度" description="任务与配额。">
            <div className="flex flex-col gap-4 text-sm">
              {[{ l: '波次 W-1214-07 拣货', v: 72, t: 'primary' as const }, { l: '月度存储配额', v: 91, t: 'warning' as const },
                { l: '盘点完成度', v: 100, t: 'success' as const }, { l: '异常处理 SLA', v: 38, t: 'destructive' as const }].map(p => (
                <div key={p.l} className="flex flex-col gap-1.5">
                  <div className="flex justify-between"><span>{p.l}</span><span className="sr-num text-muted-foreground">{p.v}%</span></div>
                  <Progress value={p.v} tone={p.t} label={p.l} />
                </div>
              ))}
            </div>
          </Section>
          <Section title="加载骨架" description="数据返回前的占位。">
            <div className="flex flex-col gap-3" aria-label="正在加载">
              <div className="flex items-center gap-3"><Skeleton className="size-9 rounded-full" /><div className="flex flex-1 flex-col gap-2"><Skeleton className="h-3 w-2/3" /><Skeleton className="h-3 w-1/3" /></div></div>
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-5/6" />
            </div>
          </Section>
          <Section title="空态与错误态" description="告诉用户下一步做什么。">
            <div className="flex flex-col gap-3">
              <div className="sr-well flex flex-col items-center gap-2 px-4 py-6 text-center">
                <Inbox className="size-8 text-muted-foreground" />
                <p className="font-strong">还没有入库预约</p>
                <p className="text-sm text-muted-foreground">供应商提交预约后会出现在这里。</p>
                <Button size="sm" variant="outline"><Plus className="size-4" />新建预约</Button>
              </div>
              <div className="flex items-start gap-3 rounded-md border border-destructive/45 px-4 py-3">
                <CloudOff className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div className="flex-1">
                  <p className="font-strong">库存数据加载失败</p>
                  <p className="text-sm text-muted-foreground">网关 30 秒无响应。检查网络后重试，问题持续请联系值班工程师。</p>
                  <Button size="sm" variant="link" className="mt-1"><RefreshCw className="size-3.5" />重新加载</Button>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><FileSearch className="size-4" />搜索“冷链”无结果，试试“温控”。</div>
            </div>
          </Section>
        </div>
      </div>

      <Dialog open={dialog} onClose={closeDialog} title="删除“12 月盘点计划”？"
        description="删除后 8 位成员将无法查看计划和已提交的盘点记录，此操作不可撤销。"
        footer={<><Button variant="outline" onClick={closeDialog}>取消</Button><Button variant="destructive" onClick={() => { closeDialog(); pushToast(3) }}>确认删除</Button></>}>
        <div className="sr-well px-3 py-2 text-sm text-muted-foreground">关联数据：3 个库区、1,206 条盘点明细</div>
      </Dialog>
      <ToastStack items={toasts} onClose={closeToast} />
    </div>
  )
}
