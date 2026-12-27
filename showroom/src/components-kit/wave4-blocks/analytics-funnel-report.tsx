import { useId, useReducer } from 'react'
import { ArrowDownWideNarrow, BarChart3, Filter, TrendingDown, TrendingUp } from 'lucide-react'

export type FunnelPeriod = '7d' | '30d' | 'quarter'
export type ChannelSortKey = 'visitors' | 'conversion' | 'd7' | 'd30'

export type FunnelStep = {
  id: string
  label: string
  users: number
  medianSeconds: number
  insight: string
}

export type ChannelRow = {
  id: string
  channel: string
  visitors: number
  paidUsers: number
  d7Retention: number
  d30Retention: number
}

export const FUNNEL_BY_PERIOD: Record<FunnelPeriod, FunnelStep[]> = {
  '7d': [
    { id: 'visit', label: '访问官网着陆页', users: 18400, medianSeconds: 24, insight: '技术博客与开源仓库引流占比达到 54%，首屏跳出率环比下降 2.1%。' },
    { id: 'signup', label: '完成工作区注册', users: 5152, medianSeconds: 48, insight: '支持单点登录后注册耗时缩短 19 秒，移动端表单完成度提升明显。' },
    { id: 'onboard', label: '导入首个设计预设', users: 3194, medianSeconds: 135, insight: '约 38% 流失集中在选择主题色板步骤，建议增加默认推荐一键跳过。' },
    { id: 'activate', label: '导出令牌并跑通门禁', users: 1756, medianSeconds: 290, insight: 'CLI 导出链路成功率 96.4%，首次校验通过后 7 日留存提升 2.3 倍。' },
    { id: 'paid', label: '升级团队付费订阅', users: 421, medianSeconds: 410, insight: '邀请第 3 位协作者触发套餐升级占全部成交的 67%。' }
  ],
  '30d': [
    { id: 'visit', label: '访问官网着陆页', users: 74200, medianSeconds: 26, insight: '本月自然搜索流量稳步增长，核心文档页贡献 31% 首次访问。' },
    { id: 'signup', label: '完成工作区注册', users: 21518, medianSeconds: 51, insight: '企业邮箱注册占比升至 62%，团队版试用意愿显著高于个人账号。' },
    { id: 'onboard', label: '导入首个设计预设', users: 13771, medianSeconds: 128, insight: '预置模板预览交互将引导完成率推高至 64.0%。' },
    { id: 'activate', label: '导出令牌并跑通门禁', users: 7987, medianSeconds: 274, insight: '多端同步文档更新后，门禁首次接入耗时环比减少 14%。' },
    { id: 'paid', label: '升级团队付费订阅', users: 2076, medianSeconds: 392, insight: '按年订阅占比达到 71%，平均团队初始席位 6.4 席。' }
  ],
  quarter: [
    { id: 'visit', label: '访问官网着陆页', users: 216800, medianSeconds: 25, insight: '季度累计触达开发者与设计团队超过 21 万，复访率维持在 42%。' },
    { id: 'signup', label: '完成工作区注册', users: 65040, medianSeconds: 49, insight: '季度注册转化稳定在 30.0%，主要得益于交互式沙箱体验前置。' },
    { id: 'onboard', label: '导入首个设计预设', users: 42926, medianSeconds: 120, insight: '行业预设矩阵上线后，从注册到首套预设导入转化提升 4.8 个百分点。' },
    { id: 'activate', label: '导出令牌并跑通门禁', users: 26185, medianSeconds: 258, insight: '超过六成团队在 48 小时内完成 CI 门禁接入。' },
    { id: 'paid', label: '升级团队付费订阅', users: 6939, medianSeconds: 365, insight: '季度整体付费转化率达 3.2%，净收入留存保持高位。' }
  ]
}

export const CHANNELS_BY_PERIOD: Record<FunnelPeriod, ChannelRow[]> = {
  '7d': [
    { id: 'organic', channel: '技术文档与搜索', visitors: 7420, paidUsers: 193, d7Retention: 56, d30Retention: 38 },
    { id: 'github', channel: 'GitHub 开源引流', visitors: 5180, paidUsers: 134, d7Retention: 61, d30Retention: 43 },
    { id: 'referral', channel: '团队成员口碑推荐', visitors: 2890, paidUsers: 72, d7Retention: 68, d30Retention: 51 },
    { id: 'social', channel: '社区专栏与社媒', visitors: 2910, paidUsers: 22, d7Retention: 34, d30Retention: 19 }
  ],
  '30d': [
    { id: 'organic', channel: '技术文档与搜索', visitors: 29680, paidUsers: 890, d7Retention: 58, d30Retention: 41 },
    { id: 'github', channel: 'GitHub 开源引流', visitors: 20740, paidUsers: 664, d7Retention: 63, d30Retention: 46 },
    { id: 'referral', channel: '团队成员口碑推荐', visitors: 12180, paidUsers: 414, d7Retention: 71, d30Retention: 54 },
    { id: 'social', channel: '社区专栏与社媒', visitors: 11600, paidUsers: 108, d7Retention: 36, d30Retention: 21 }
  ],
  quarter: [
    { id: 'organic', channel: '技术文档与搜索', visitors: 86720, paidUsers: 2948, d7Retention: 60, d30Retention: 43 },
    { id: 'github', channel: 'GitHub 开源引流', visitors: 61900, paidUsers: 2166, d7Retention: 65, d30Retention: 48 },
    { id: 'referral', channel: '团队成员口碑推荐', visitors: 37480, paidUsers: 1461, d7Retention: 73, d30Retention: 57 },
    { id: 'social', channel: '社区专栏与社媒', visitors: 30700, paidUsers: 364, d7Retention: 38, d30Retention: 23 }
  ]
}

const STEP_BAR_TONES = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5']

export type FunnelState = {
  period: FunnelPeriod
  activeStepId: string
  sortBy: ChannelSortKey
  onlyAboveTarget: boolean
  notice: string
}

export type FunnelAction =
  | { type: 'period'; value: FunnelPeriod }
  | { type: 'select-step'; id: string }
  | { type: 'sort'; value: ChannelSortKey }
  | { type: 'toggle-target' }

export const initialFunnelState: FunnelState = {
  period: '30d',
  activeStepId: 'onboard',
  sortBy: 'conversion',
  onlyAboveTarget: false,
  notice: ''
}

export function stepConversionRate(steps: FunnelStep[], index: number) {
  if (index <= 0) return 100
  const prev = steps[index - 1]?.users ?? 0
  if (prev === 0) return 0
  return Math.round((steps[index].users / prev) * 1000) / 10
}

export function overallConversionRate(steps: FunnelStep[]) {
  if (steps.length === 0 || steps[0].users === 0) return 0
  return Math.round((steps[steps.length - 1].users / steps[0].users) * 1000) / 10
}

export function channelConversion(row: ChannelRow) {
  if (row.visitors === 0) return 0
  return Math.round((row.paidUsers / row.visitors) * 1000) / 10
}

export function sortChannels(rows: ChannelRow[], sortBy: ChannelSortKey, onlyAboveTarget: boolean) {
  const filtered = onlyAboveTarget ? rows.filter(r => channelConversion(r) >= 2.5) : rows
  return [...filtered].sort((a, b) => {
    if (sortBy === 'visitors') return b.visitors - a.visitors
    if (sortBy === 'd7') return b.d7Retention - a.d7Retention
    if (sortBy === 'd30') return b.d30Retention - a.d30Retention
    return channelConversion(b) - channelConversion(a)
  })
}

export function funnelReducer(s: FunnelState, a: FunnelAction): FunnelState {
  switch (a.type) {
    case 'period': {
      const label = a.value === '7d' ? '近 7 天' : a.value === '30d' ? '近 30 天' : '本季度'
      return s.period === a.value ? s : { ...s, period: a.value, notice: `漏斗与留存口径已切换为「${label}」` }
    }
    case 'select-step': {
      const step = FUNNEL_BY_PERIOD[s.period].find(item => item.id === a.id)
      if (!step) return s
      return { ...s, activeStepId: a.id, notice: `已下钻查看环节「${step.label}」` }
    }
    case 'sort':
      return { ...s, sortBy: a.value, notice: '已重新排序渠道转化对比表' }
    case 'toggle-target':
      return {
        ...s,
        onlyAboveTarget: !s.onlyAboveTarget,
        notice: !s.onlyAboveTarget ? '仅展示转化率达到 2.5% 基准的渠道' : '已恢复显示全部获客渠道'
      }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function AnalyticsFunnelReport({ defaultState = initialFunnelState }: { defaultState?: FunnelState }) {
  const id = useId()
  const [s, dispatch] = useReducer(funnelReducer, defaultState)
  const steps = FUNNEL_BY_PERIOD[s.period]
  const channels = sortChannels(CHANNELS_BY_PERIOD[s.period], s.sortBy, s.onlyAboveTarget)
  const topUsers = steps[0].users
  const totalConv = overallConversionRate(steps)
  const activeIndex = Math.max(0, steps.findIndex(step => step.id === s.activeStepId))
  const activeStep = steps[activeIndex]
  const avgD30 = Math.round(
    CHANNELS_BY_PERIOD[s.period].reduce((acc, row) => acc + row.d30Retention, 0) / CHANNELS_BY_PERIOD[s.period].length
  )

  let worstDropIndex = 1
  let worstRate = 101
  for (let i = 1; i < steps.length; i++) {
    const rate = stepConversionRate(steps, i)
    if (rate < worstRate) {
      worstRate = rate
      worstDropIndex = i
    }
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-2xl" style={HEADING}>
              <BarChart3 aria-hidden className="size-icon shrink-0 text-primary" />
              转化漏斗与留存分析
            </h2>
            <p role="status" className="mt-1 min-h-5 text-sm text-muted-foreground">
              {s.notice || '追踪从首次访问到团队付费的五步转化表现，并横向对比各获客渠道留存。'}
            </p>
          </div>

          <fieldset>
            <legend className="sr-only">选择统计周期</legend>
            <div className="inline-flex rounded-md border border-border bg-surface-sunken p-0.5">
              {([
                ['7d', '近 7 天'],
                ['30d', '近 30 天'],
                ['quarter', '本季度']
              ] as const).map(([val, label]) => (
                <label
                  key={val}
                  className={`inline-flex h-control-sm cursor-pointer items-center rounded-sm px-3 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                    s.period === val
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}
                >
                  <input
                    type="radio"
                    name={`${id}-period`}
                    value={val}
                    checked={s.period === val}
                    onChange={() => dispatch({ type: 'period', value: val })}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 @xl:grid-cols-2 @4xl:grid-cols-4">
          <div className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-4 text-card-foreground">
            <dt className="text-xs text-muted-foreground">首步触达访客</dt>
            <dd className="mt-1.5 font-numeric text-2xl font-strong tabular-nums text-foreground" data-metric-visitors>
              {topUsers.toLocaleString('zh-CN')}
            </dd>
          </div>
          <div className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-4 text-card-foreground">
            <dt className="text-xs text-muted-foreground">端到端付费转化率</dt>
            <dd className="mt-1.5 flex items-baseline gap-2 font-numeric text-2xl font-strong tabular-nums text-foreground" data-metric-overall>
              {totalConv}%
              <span className="inline-flex items-center gap-0.5 text-xs text-success">
                <TrendingUp aria-hidden className="size-3.5" />
                达标
              </span>
            </dd>
          </div>
          <div className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-4 text-card-foreground">
            <dt className="text-xs text-muted-foreground">最大流失节点</dt>
            <dd className="mt-1.5 flex items-baseline gap-2 text-base font-strong text-foreground">
              {steps[worstDropIndex].label}
              <span className="inline-flex items-center gap-0.5 font-numeric text-xs text-destructive tabular-nums">
                <TrendingDown aria-hidden className="size-3.5" />
                {worstRate}%
              </span>
            </dd>
          </div>
          <div className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-4 text-card-foreground">
            <dt className="text-xs text-muted-foreground">渠道均值 D30 留存</dt>
            <dd className="mt-1.5 font-numeric text-2xl font-strong tabular-nums text-foreground">{avgD30}%</dd>
          </div>
        </dl>

        <div className="mt-6 grid grid-cols-1 gap-6 @4xl:grid-cols-12">
          <div className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground @4xl:col-span-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg" style={HEADING}>五步转化漏斗</h3>
              <span className="text-xs text-muted-foreground">点击任意环节查看流失下钻说明</span>
            </div>

            <ol className="mt-4 flex flex-col gap-3">
              {steps.map((step, index) => {
                const shareOfTop = Math.max(4, Math.round((step.users / topUsers) * 100))
                const stepRate = stepConversionRate(steps, index)
                const isSelected = step.id === activeStep.id
                const barTone = STEP_BAR_TONES[index % STEP_BAR_TONES.length]
                return (
                  <li key={step.id} data-funnel-step={step.id}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => dispatch({ type: 'select-step', id: step.id })}
                      className={`w-full cursor-pointer rounded-lg border-(length:--surface-border-width) p-3.5 text-left transition-colors motion-reduce:transition-none ${
                        isSelected
                          ? 'border-primary bg-surface-sunken'
                          : 'border-border bg-background hover:bg-accent hover:text-accent-foreground'
                      } ${FOCUS}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="inline-flex items-center gap-2 font-strong text-foreground">
                          <span className="inline-flex size-6 items-center justify-center rounded-sm bg-secondary font-numeric text-xs text-secondary-foreground tabular-nums">
                            0{index + 1}
                          </span>
                          {step.label}
                        </span>
                        <span className="flex flex-wrap items-center gap-3 font-numeric text-xs tabular-nums">
                          <span className="font-strong text-foreground">{step.users.toLocaleString('zh-CN')} 人</span>
                          <span className="text-muted-foreground">占首步 {Math.round((step.users / topUsers) * 1000) / 10}%</span>
                          {index > 0 && (
                            <span className={`rounded-sm px-2 py-0.5 font-strong ${
                              stepRate < 35
                                ? 'bg-warning text-warning-foreground'
                                : 'bg-secondary text-secondary-foreground'
                            }`}>
                              环节转化 {stepRate}%
                            </span>
                          )}
                        </span>
                      </div>

                      <div
                        role="progressbar"
                        aria-label={`${step.label} 占首步比例`}
                        aria-valuenow={Math.round((step.users / topUsers) * 100)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-muted"
                      >
                        <div className={`h-full rounded-full ${barTone}`} style={{ width: `${shareOfTop}%` }} />
                      </div>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>

          <aside
            aria-label="漏斗环节洞察"
            data-active-step={activeStep.id}
            className="flex flex-col justify-between rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-5 @4xl:col-span-4"
          >
            <div>
              <span className="rounded-sm bg-secondary px-2 py-0.5 font-numeric text-xs font-strong text-secondary-foreground tabular-nums">
                步骤 0{activeIndex + 1} 下钻
              </span>
              <h3 className="mt-3 text-lg" style={HEADING}>{activeStep.label}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{activeStep.insight}</p>

              <dl className="mt-5 flex flex-col gap-3 border-t border-border pt-4 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">当前步触达</dt>
                  <dd className="font-numeric font-strong tabular-nums text-foreground">
                    {activeStep.users.toLocaleString('zh-CN')} 人
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">较上一步留存</dt>
                  <dd className="font-numeric font-strong tabular-nums text-foreground">
                    {stepConversionRate(steps, activeIndex)}%
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">中位停留耗时</dt>
                  <dd className="font-numeric font-strong tabular-nums text-foreground">
                    {activeStep.medianSeconds} 秒
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 rounded-lg border border-border bg-card p-3.5 text-xs text-muted-foreground">
              建议优先优化上一步转化低于 50% 的节点，配合灰度实验验证改动收益。
            </div>
          </aside>
        </div>

        <div className="mt-6 rounded-xl border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg" style={HEADING}>获客渠道转化与留存对比</h3>
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2">
                <ArrowDownWideNarrow aria-hidden className="size-4 text-muted-foreground" />
                <label htmlFor={`${id}-sort`} className="text-xs font-strong text-muted-foreground">排序依据</label>
                <select
                  id={`${id}-sort`}
                  value={s.sortBy}
                  onChange={e => dispatch({ type: 'sort', value: e.target.value as ChannelSortKey })}
                  className={`h-control-sm cursor-pointer rounded-md border border-input bg-background px-2.5 text-xs text-foreground max-md:min-h-touch ${FOCUS}`}
                >
                  <option value="conversion">整体转化率</option>
                  <option value="visitors">访问人数</option>
                  <option value="d7">D7 留存率</option>
                  <option value="d30">D30 留存率</option>
                </select>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-strong text-foreground">
                <Filter aria-hidden className="size-3.5 text-muted-foreground" />
                <input
                  type="checkbox"
                  checked={s.onlyAboveTarget}
                  onChange={() => dispatch({ type: 'toggle-target' })}
                  className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
                />
                仅看转化率 ≥ 2.5%
              </label>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">不同获客渠道的转化率与留存对比表</caption>
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th scope="col" className="py-2.5 pr-4 font-strong">渠道来源</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-strong">访客数</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-strong">付费转化数</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-strong">整体转化率</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-strong">D7 留存</th>
                  <th scope="col" className="py-2.5 pl-3 text-right font-strong">D30 留存</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {channels.map(row => {
                  const conv = channelConversion(row)
                  const strong = conv >= 2.5
                  return (
                    <tr key={row.id} data-channel-row={row.id}>
                      <th scope="row" className="py-3 pr-4 font-strong text-foreground">{row.channel}</th>
                      <td className="px-3 py-3 text-right font-numeric tabular-nums text-muted-foreground">
                        {row.visitors.toLocaleString('zh-CN')}
                      </td>
                      <td className="px-3 py-3 text-right font-numeric tabular-nums text-foreground">
                        {row.paidUsers.toLocaleString('zh-CN')}
                      </td>
                      <td className="px-3 py-3 text-right font-numeric tabular-nums">
                        <span className={`rounded-sm px-2 py-0.5 text-xs font-strong ${
                          strong ? 'bg-success text-success-foreground' : 'bg-muted text-muted-foreground'
                        }`}>
                          {conv}%
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-numeric tabular-nums text-foreground">{row.d7Retention}%</td>
                      <td className="py-3 pl-3 text-right font-numeric tabular-nums font-strong text-foreground">{row.d30Retention}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}
