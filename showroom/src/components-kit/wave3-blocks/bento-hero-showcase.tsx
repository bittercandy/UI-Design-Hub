import { useId, useReducer } from 'react'
import { ArrowRight, CheckCircle2, Layers, Play, ShieldCheck, Terminal } from 'lucide-react'

export type PreviewModeId = 'review' | 'gate' | 'release'

export type PreviewMode = {
  id: PreviewModeId
  label: string
  summary: string
  command: string
  duration: string
  checks: { label: string; detail: string; status: 'passed' | 'active' }[]
}

export const PREVIEW_MODES: PreviewMode[] = [
  {
    id: 'review',
    label: '代码审查',
    summary: '自动比对变更边界与类型契约，定位高风险路径。',
    command: 'hub check --scope=diff --strict',
    duration: '1.8s',
    checks: [
      { label: '接口类型一致性', detail: '42 处导出签名全部通过', status: 'passed' },
      { label: '权限边界静态审计', detail: '无未授权跨模块写入', status: 'passed' },
      { label: '变更摘要生成', detail: '已关联 3 条需求验收点', status: 'active' }
    ]
  },
  {
    id: 'gate',
    label: '视觉门禁',
    summary: '校验语义变量映射、对比度与容器响应式断点。',
    command: 'hub verify --tokens=strict --contrast=aa',
    duration: '0.9s',
    checks: [
      { label: '零裸色静态扫描', detail: '100% 命中语义色板变量', status: 'passed' },
      { label: 'WCAG AA 对比度核验', detail: '27 组前景与背景配对达标', status: 'passed' },
      { label: '动态降级声明', detail: '全部过渡已绑定减弱动效', status: 'active' }
    ]
  },
  {
    id: 'release',
    label: '灰度发布',
    summary: '分批次切流并监控核心指标，异常时秒级回滚。',
    command: 'hub deploy --canary=10% --rollback=auto',
    duration: '4.2s',
    checks: [
      { label: '构建产物摘要校验', detail: 'SHA-256 指纹与锁文件一致', status: 'passed' },
      { label: '边缘节点预热', detail: '18 个区域节点响应正常', status: 'passed' },
      { label: '错误率护栏监听', detail: '当前 0.01%，低于阈值 0.5%', status: 'active' }
    ]
  }
]

export const HERO_METRICS = [
  { id: 'latency', label: '门禁中位耗时', value: '1.4s', delta: '较上月缩短 32%' },
  { id: 'builds', label: '日均验证次数', value: '18,420', delta: '全链路零漂移' },
  { id: 'teams', label: '活跃协作席位', value: '312', delta: '覆盖 14 个产品线' }
] as const

export type HeroState = {
  mode: PreviewModeId
  sandboxActive: boolean
  showArch: boolean
  runCount: number
  lastStatus: string
}

export type HeroAction =
  | { type: 'mode'; value: PreviewModeId }
  | { type: 'toggle-sandbox' }
  | { type: 'toggle-arch' }
  | { type: 'run-check' }

export const initialHeroState: HeroState = {
  mode: 'gate',
  sandboxActive: false,
  showArch: false,
  runCount: 1,
  lastStatus: ''
}

export function heroReducer(s: HeroState, a: HeroAction): HeroState {
  switch (a.type) {
    case 'mode': {
      const target = PREVIEW_MODES.find(m => m.id === a.value)
      if (!target || s.mode === a.value) return s
      return { ...s, mode: a.value, lastStatus: `已切换至「${target.label}」预览视图` }
    }
    case 'toggle-sandbox': {
      const next = !s.sandboxActive
      return {
        ...s,
        sandboxActive: next,
        lastStatus: next ? '交互沙箱已就绪，可直接试跑当前检查项' : '已退出沙箱试跑模式'
      }
    }
    case 'toggle-arch':
      return {
        ...s,
        showArch: !s.showArch,
        lastStatus: !s.showArch ? '已展开三层交付架构摘要' : '已收起架构摘要'
      }
    case 'run-check': {
      const current = PREVIEW_MODES.find(m => m.id === s.mode)!
      const runCount = s.runCount + 1
      return {
        ...s,
        runCount,
        lastStatus: `已完成第 ${runCount} 次「${current.label}」检查，耗时 ${current.duration}`
      }
    }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function BentoHeroShowcase({ defaultState = initialHeroState }: { defaultState?: HeroState }) {
  const id = useId()
  const [s, dispatch] = useReducer(heroReducer, defaultState)
  const activeMode = PREVIEW_MODES.find(m => m.id === s.mode)!

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="grid grid-cols-1 gap-4 @4xl:grid-cols-12">
          <div className="flex flex-col justify-between gap-6 rounded-xl border-(length:--surface-border-width) border-border bg-card p-6 text-card-foreground @4xl:col-span-7 @3xl:p-8">
            <div>
              <p className="inline-flex items-center gap-2 rounded-md bg-secondary px-3 py-1 text-sm font-strong text-secondary-foreground">
                <ShieldCheck aria-hidden className="size-icon shrink-0" />
                磐石交付工作台 2026
              </p>
              <h2 id={`${id}-title`} className="mt-4 max-w-2xl text-3xl @3xl:text-4xl" style={HEADING}>
                把设计基准、代码门禁与灰度发布收进同一块画布
              </h2>
              <p className="mt-3 max-w-xl text-base text-muted-foreground">
                从多主题语义变量锁定到自动化回归验证，让每一次界面迭代在合并前就有可复现的实证结果。
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  aria-pressed={s.sandboxActive}
                  onClick={() => dispatch({ type: 'toggle-sandbox' })}
                  className={`inline-flex h-control-lg cursor-pointer items-center gap-2 rounded-md bg-primary px-5 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                >
                  <Play aria-hidden className="size-4 shrink-0" />
                  {s.sandboxActive ? '沙箱运行中' : '启动沙箱体验'}
                </button>
                <button
                  type="button"
                  aria-expanded={s.showArch}
                  aria-controls={`${id}-arch`}
                  onClick={() => dispatch({ type: 'toggle-arch' })}
                  className={`inline-flex h-control-lg cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-5 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                >
                  <Layers aria-hidden className="size-4 shrink-0" />
                  {s.showArch ? '收起架构说明' : '查看架构说明'}
                  <ArrowRight aria-hidden className="size-4 shrink-0" />
                </button>
              </div>

              <div
                id={`${id}-arch`}
                hidden={!s.showArch}
                className="mt-5 rounded-lg border-(length:--surface-border-width) border-border bg-surface-sunken p-4 text-sm"
              >
                <p className="font-strong text-foreground">三层确定性交付链路</p>
                <ol className="mt-2 grid grid-cols-1 gap-2 text-muted-foreground @xl:grid-cols-3">
                  <li>1. 令牌锁层：统一导出变量与对比度清单</li>
                  <li>2. 静态门禁层：阻断裸色与未授权样式覆盖</li>
                  <li>3. 渐进发布层：按流量比例自动观测与回退</li>
                </ol>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-3 border-t border-border pt-5 @xl:grid-cols-3">
              {HERO_METRICS.map(m => (
                <div key={m.id} className="rounded-lg bg-surface-sunken px-4 py-3">
                  <dt className="text-sm text-muted-foreground">{m.label}</dt>
                  <dd className="mt-1 font-numeric text-2xl font-strong tabular-nums text-foreground">{m.value}</dd>
                  <dd className="mt-0.5 text-xs text-muted-foreground">{m.delta}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="flex flex-col justify-between gap-5 rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-6 @4xl:col-span-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg" style={HEADING}>实时交互预览</h3>
                <span className="rounded-md bg-secondary px-2.5 py-1 font-numeric text-xs font-strong text-secondary-foreground tabular-nums">
                  已执行 {s.runCount} 次
                </span>
              </div>

              <fieldset className="mt-4">
                <legend className="sr-only">选择预览工作流</legend>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg border-(length:--surface-border-width) border-border bg-background p-1">
                  {PREVIEW_MODES.map(m => {
                    const checked = s.mode === m.id
                    return (
                      <label
                        key={m.id}
                        className={`flex h-control-md cursor-pointer items-center justify-center rounded-md px-2 text-center text-sm font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                          checked
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`${id}-mode`}
                          value={m.id}
                          checked={checked}
                          onChange={() => dispatch({ type: 'mode', value: m.id })}
                          className="sr-only"
                        />
                        {m.label}
                      </label>
                    )
                  })}
                </div>
              </fieldset>

              <p className="mt-4 text-sm text-muted-foreground">{activeMode.summary}</p>

              <div className="mt-4 rounded-lg border-(length:--surface-border-width) border-border bg-card p-3.5 text-card-foreground">
                <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-mono text-foreground">
                    <Terminal aria-hidden className="size-4 shrink-0 text-primary" />
                    {activeMode.command}
                  </span>
                  <span className="font-numeric tabular-nums">{activeMode.duration}</span>
                </div>

                <ul className="mt-3 flex flex-col gap-2.5" data-preview-mode={activeMode.id}>
                  {activeMode.checks.map(item => (
                    <li key={item.label} className="flex items-start justify-between gap-3 text-sm">
                      <span className="flex min-w-0 items-start gap-2">
                        <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                        <span className="min-w-0">
                          <span className="block font-strong text-foreground">{item.label}</span>
                          <span className="block text-xs text-muted-foreground">{item.detail}</span>
                        </span>
                      </span>
                      <span className={`shrink-0 rounded-sm px-2 py-0.5 text-xs font-strong ${
                        item.status === 'passed'
                          ? 'bg-success text-success-foreground'
                          : 'bg-info text-info-foreground'
                      }`}>
                        {item.status === 'passed' ? '通过' : '实时监测'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p role="status" className="min-h-5 min-w-0 flex-1 text-sm text-muted-foreground">
                {s.lastStatus || '切换上方标签或点击右侧按钮试跑门禁。'}
              </p>
              <button
                type="button"
                onClick={() => dispatch({ type: 'run-check' })}
                className={`inline-flex h-control-md shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-card px-3.5 text-sm font-strong text-card-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
              >
                <Play aria-hidden className="size-3.5 shrink-0" />
                运行一次检查
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
