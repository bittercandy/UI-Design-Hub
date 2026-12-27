import { useId, useReducer } from 'react'
import { ArrowDown, ArrowUp, Bot, Cpu, Play, RotateCcw, Send, Terminal, Trash2, Webhook } from 'lucide-react'

export type WorkflowNodeKind = 'trigger' | 'transform' | 'model' | 'output'

export type WorkflowNode = {
  id: string
  kind: WorkflowNodeKind
  title: string
  enabled: boolean
  summary: string
  config: {
    source?: 'webhook' | 'schedule' | 'ticket'
    topK?: number
    model?: 'gemini-2.5-pro' | 'gemini-2.5-flash' | 'claude-sonnet-4'
    temperature?: number
    maxTokens?: number
    channel?: 'feishu' | 'json-webhook' | 'email'
    strictJson?: boolean
  }
}

export type RunLogEntry = {
  id: string
  stepTitle: string
  kind: WorkflowNodeKind
  status: 'ok' | 'skipped' | 'error'
  latencyMs: number
  tokens: number
  detail: string
}

export const INITIAL_WORKFLOW_NODES: WorkflowNode[] = [
  {
    id: 'node-trigger',
    kind: 'trigger',
    title: '工单事件触发器',
    enabled: true,
    summary: '监听高优先级企业客户新工单进入队列',
    config: { source: 'ticket' }
  },
  {
    id: 'node-rag',
    kind: 'transform',
    title: '知识库片段召回',
    enabled: true,
    summary: '按工单正文检索历史排查文档与配置手册',
    config: { topK: 5 }
  },
  {
    id: 'node-model',
    kind: 'model',
    title: '大模型诊断与草拟',
    enabled: true,
    summary: '汇总日志上下文，生成根因判断与首响回复草案',
    config: { model: 'gemini-2.5-pro', temperature: 0.2, maxTokens: 1200 }
  },
  {
    id: 'node-output',
    kind: 'output',
    title: '结构化结果派发',
    enabled: true,
    summary: '校验 JSON 字段并将草案回填至客服收件箱与值班群',
    config: { channel: 'feishu', strictJson: true }
  }
]

const KIND_META: Record<WorkflowNodeKind, { label: string; tone: string }> = {
  trigger: { label: '触发器', tone: 'bg-brand text-brand-foreground' },
  transform: { label: '检索转换', tone: 'bg-secondary text-secondary-foreground' },
  model: { label: '模型推理', tone: 'bg-info text-info-foreground' },
  output: { label: '输出动作', tone: 'bg-success text-success-foreground' }
}

export type WorkflowState = {
  nodes: WorkflowNode[]
  selectedNodeId: string
  logs: RunLogEntry[]
  runCount: number
  logFilter: 'all' | 'ok' | 'skipped' | 'error'
  notice: string
}

export type WorkflowAction =
  | { type: 'select-node'; id: string }
  | { type: 'toggle-node'; id: string }
  | { type: 'move-node'; id: string; delta: -1 | 1 }
  | { type: 'update-config'; id: string; patch: Partial<WorkflowNode['config']> }
  | { type: 'run' }
  | { type: 'clear-logs' }
  | { type: 'log-filter'; value: 'all' | 'ok' | 'skipped' | 'error' }
  | { type: 'reset' }

export function simulateWorkflowRun(nodes: WorkflowNode[], runNumber: number): RunLogEntry[] {
  const triggerEnabled = nodes.some(n => n.kind === 'trigger' && n.enabled)
  if (!triggerEnabled) {
    return [
      {
        id: `log-${runNumber}-err`,
        stepTitle: '链路校验',
        kind: 'trigger',
        status: 'error',
        latencyMs: 6,
        tokens: 0,
        detail: '缺少启用中的触发器节点，无法启动模拟运行。'
      }
    ]
  }
  return nodes.map((node, index) => {
    if (!node.enabled) {
      return {
        id: `log-${runNumber}-${index}`,
        stepTitle: node.title,
        kind: node.kind,
        status: 'skipped',
        latencyMs: 0,
        tokens: 0,
        detail: '节点已禁用，已跳过执行。'
      }
    }
    if (node.kind === 'trigger') {
      const src = node.config.source ?? 'ticket'
      return {
        id: `log-${runNumber}-${index}`,
        stepTitle: node.title,
        kind: node.kind,
        status: 'ok',
        latencyMs: 18,
        tokens: 0,
        detail: `捕获输入源 ${src} 载荷（#EVT-${100 + runNumber}），校验签名通过。`
      }
    }
    if (node.kind === 'transform') {
      const topK = node.config.topK ?? 5
      return {
        id: `log-${runNumber}-${index}`,
        stepTitle: node.title,
        kind: node.kind,
        status: 'ok',
        latencyMs: 64 + topK * 8,
        tokens: topK * 110,
        detail: `召回 Top-${topK} 高相关文档片段，去重后注入上下文。`
      }
    }
    if (node.kind === 'model') {
      const model = node.config.model ?? 'gemini-2.5-pro'
      const temp = node.config.temperature ?? 0.2
      const maxTokens = node.config.maxTokens ?? 1200
      const baseLatency = model === 'gemini-2.5-flash' ? 310 : 680
      return {
        id: `log-${runNumber}-${index}`,
        stepTitle: node.title,
        kind: node.kind,
        status: 'ok',
        latencyMs: baseLatency + Math.round(maxTokens / 10),
        tokens: Math.min(maxTokens, 740),
        detail: `调用 ${model}（temperature=${temp.toFixed(1)}, maxTokens=${maxTokens}）生成结构化诊断草案。`
      }
    }
    const channel = node.config.channel ?? 'feishu'
    return {
      id: `log-${runNumber}-${index}`,
      stepTitle: node.title,
      kind: node.kind,
      status: 'ok',
      latencyMs: 42,
      tokens: 0,
      detail: `已通过 ${channel} 派发输出（${node.config.strictJson ? '严格 JSON Schema 已验证' : '自由文本模式'}）。`
    }
  })
}

export function summarizeRun(logs: RunLogEntry[]) {
  return logs.reduce(
    (acc, item) => ({
      totalMs: acc.totalMs + item.latencyMs,
      totalTokens: acc.totalTokens + item.tokens,
      errors: acc.errors + (item.status === 'error' ? 1 : 0)
    }),
    { totalMs: 0, totalTokens: 0, errors: 0 }
  )
}

export const initialWorkflowState: WorkflowState = {
  nodes: INITIAL_WORKFLOW_NODES,
  selectedNodeId: 'node-model',
  logs: simulateWorkflowRun(INITIAL_WORKFLOW_NODES, 1),
  runCount: 1,
  logFilter: 'all',
  notice: ''
}

export function workflowReducer(s: WorkflowState, a: WorkflowAction): WorkflowState {
  switch (a.type) {
    case 'select-node':
      return { ...s, selectedNodeId: a.id }
    case 'toggle-node': {
      const target = s.nodes.find(n => n.id === a.id)
      if (!target) return s
      const enabled = !target.enabled
      return {
        ...s,
        nodes: s.nodes.map(n => (n.id === a.id ? { ...n, enabled } : n)),
        notice: enabled ? `已启用节点「${target.title}」` : `已停用节点「${target.title}」`
      }
    }
    case 'move-node': {
      const idx = s.nodes.findIndex(n => n.id === a.id)
      const nextIdx = idx + a.delta
      if (idx < 0 || nextIdx < 0 || nextIdx >= s.nodes.length) return s
      const next = [...s.nodes]
      const [moved] = next.splice(idx, 1)
      next.splice(nextIdx, 0, moved)
      return {
        ...s,
        nodes: next,
        notice: `已将节点「${moved.title}」移至第 ${nextIdx + 1} 步`
      }
    }
    case 'update-config': {
      const target = s.nodes.find(n => n.id === a.id)
      if (!target) return s
      return {
        ...s,
        nodes: s.nodes.map(n => (n.id === a.id ? { ...n, config: { ...n.config, ...a.patch } } : n)),
        notice: `已更新节点「${target.title}」运行参数`
      }
    }
    case 'run': {
      const nextRun = s.runCount + 1
      const logs = simulateWorkflowRun(s.nodes, nextRun)
      const stats = summarizeRun(logs)
      return {
        ...s,
        runCount: nextRun,
        logs,
        notice:
          stats.errors > 0
            ? `第 ${nextRun} 次模拟运行中止：存在阻断错误`
            : `第 ${nextRun} 次模拟运行完成（总耗时 ${stats.totalMs}ms，消耗 ${stats.totalTokens} tokens）`
      }
    }
    case 'clear-logs':
      return { ...s, logs: [], notice: '已清空运行日志' }
    case 'log-filter':
      return { ...s, logFilter: a.value }
    case 'reset':
      return {
        ...initialWorkflowState,
        notice: '已恢复默认 AI 工作流节点与参数'
      }
  }
}

function renderNodeIcon(kind: WorkflowNodeKind) {
  switch (kind) {
    case 'trigger':
      return <Webhook aria-hidden className="size-4 shrink-0 text-primary" />
    case 'transform':
      return <Cpu aria-hidden className="size-4 shrink-0 text-primary" />
    case 'model':
      return <Bot aria-hidden className="size-4 shrink-0 text-primary" />
    case 'output':
      return <Send aria-hidden className="size-4 shrink-0 text-primary" />
  }
}

function formatNodeParams(node: WorkflowNode) {
  if (node.kind === 'trigger') return `来源：${node.config.source ?? 'ticket'}`
  if (node.kind === 'transform') return `召回数量：Top-${node.config.topK ?? 5}`
  if (node.kind === 'model') {
    return `${node.config.model ?? 'gemini-2.5-pro'} · T=${(node.config.temperature ?? 0.2).toFixed(1)} · ${node.config.maxTokens ?? 1200} tok`
  }
  return `派发通道：${node.config.channel ?? 'feishu'} · ${node.config.strictJson ? 'JSON 强校验' : '自由文本'}`
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function AiWorkflowBuilder({ defaultState = initialWorkflowState }: { defaultState?: WorkflowState }) {
  const id = useId()
  const [s, dispatch] = useReducer(workflowReducer, defaultState)
  const selected = s.nodes.find(n => n.id === s.selectedNodeId) ?? s.nodes[0]
  const stats = summarizeRun(s.logs)
  const visibleLogs = s.logFilter === 'all' ? s.logs : s.logs.filter(l => l.status === s.logFilter)

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 id={`${id}-title`} className="flex items-center gap-2 text-2xl" style={HEADING}>
              <Bot aria-hidden className="size-icon shrink-0 text-primary" />
              AI 工作流节点编排台
            </h2>
            <p role="status" className="mt-1 min-h-5 text-sm text-muted-foreground">
              {s.notice || '可视化编排触发器、检索增强、大模型推理与结构化输出链路，并实时试跑观测耗时。'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => dispatch({ type: 'reset' })}
              className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3.5 text-sm font-strong text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              <RotateCcw aria-hidden className="size-4" />
              重置编排
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'run' })}
              className={`inline-flex h-control-md cursor-pointer items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-strong text-primary-foreground transition-colors hover:bg-primary/88 motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
            >
              <Play aria-hidden className="size-4" />
              模拟运行（第 {s.runCount} 次）
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 @4xl:grid-cols-12">
          <div className="@4xl:col-span-7">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-lg" style={HEADING}>执行步骤链</h3>
              <span className="font-numeric text-xs text-muted-foreground tabular-nums">
                已启用 {s.nodes.filter(n => n.enabled).length} / {s.nodes.length} 节点
              </span>
            </div>

            <ol className="mt-3 flex flex-col gap-3" aria-label="工作流节点链路">
              {s.nodes.map((node, index) => {
                const isSelected = node.id === selected.id
                const meta = KIND_META[node.kind]
                return (
                  <li
                    key={node.id}
                    data-workflow-node={node.id}
                    className={`rounded-xl border-(length:--surface-border-width) bg-card p-4 text-card-foreground transition-colors motion-reduce:transition-none ${
                      isSelected ? 'border-primary' : 'border-border'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => dispatch({ type: 'select-node', id: node.id })}
                        className={`flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-left ${FOCUS}`}
                      >
                        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-sunken font-numeric text-xs font-strong text-foreground tabular-nums">
                          0{index + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2">
                            {renderNodeIcon(node.kind)}
                            <span className="text-sm font-strong text-foreground">{node.title}</span>
                            <span className={`rounded-sm px-2 py-0.5 text-xs font-strong ${meta.tone}`}>{meta.label}</span>
                            {!node.enabled && (
                              <span className="rounded-sm bg-muted px-2 py-0.5 text-xs text-muted-foreground">已停用</span>
                            )}
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">{node.summary}</span>
                          <span className="mt-2 inline-block rounded-sm border border-border bg-surface-sunken px-2 py-0.5 font-mono text-xs text-foreground">
                            {formatNodeParams(node)}
                          </span>
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-strong text-foreground">
                          <input
                            type="checkbox"
                            role="switch"
                            checked={node.enabled}
                            onChange={() => dispatch({ type: 'toggle-node', id: node.id })}
                            className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
                          />
                          <span className="sr-only">启用或停用 {node.title}</span>
                        </label>
                        <button
                          type="button"
                          aria-disabled={index === 0}
                          onClick={() => {
                            if (index > 0) dispatch({ type: 'move-node', id: node.id, delta: -1 })
                          }}
                          className={`inline-flex h-control-sm cursor-pointer items-center rounded-sm border border-input bg-background px-2 text-xs text-foreground transition-colors not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                        >
                          <ArrowUp aria-hidden className="size-3.5" />
                          <span className="sr-only">上移 {node.title}</span>
                        </button>
                        <button
                          type="button"
                          aria-disabled={index === s.nodes.length - 1}
                          onClick={() => {
                            if (index < s.nodes.length - 1) dispatch({ type: 'move-node', id: node.id, delta: 1 })
                          }}
                          className={`inline-flex h-control-sm cursor-pointer items-center rounded-sm border border-input bg-background px-2 text-xs text-foreground transition-colors not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                        >
                          <ArrowDown aria-hidden className="size-3.5" />
                          <span className="sr-only">下移 {node.title}</span>
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>

          <div className="flex flex-col gap-5 @4xl:col-span-5">
            <div
              data-node-inspector={selected.id}
              className="rounded-xl border-(length:--surface-border-width) border-border bg-surface-sunken p-5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <h3 className="text-base" style={HEADING}>节点参数配置 · {selected.title}</h3>
                <span className={`rounded-sm px-2 py-0.5 text-xs font-strong ${KIND_META[selected.kind].tone}`}>
                  {KIND_META[selected.kind].label}
                </span>
              </div>

              <div className="mt-4 flex flex-col gap-4">
                {selected.kind === 'trigger' && (
                  <div>
                    <label htmlFor={`${id}-trigger-src`} className="mb-1.5 block text-sm font-strong">触发事件源</label>
                    <select
                      id={`${id}-trigger-src`}
                      value={selected.config.source ?? 'ticket'}
                      onChange={e =>
                        dispatch({
                          type: 'update-config',
                          id: selected.id,
                          patch: { source: e.target.value as 'webhook' | 'schedule' | 'ticket' }
                        })
                      }
                      className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
                    >
                      <option value="ticket">客服工单入队事件</option>
                      <option value="webhook">外部 HTTP Webhook</option>
                      <option value="schedule">定时巡检调度</option>
                    </select>
                  </div>
                )}

                {selected.kind === 'transform' && (
                  <div>
                    <label htmlFor={`${id}-topk`} className="mb-1.5 flex items-center justify-between text-sm font-strong">
                      <span>检索召回条数（Top-K）</span>
                      <span className="font-numeric tabular-nums">{selected.config.topK ?? 5} 条</span>
                    </label>
                    <input
                      id={`${id}-topk`}
                      type="range"
                      min={2}
                      max={10}
                      step={1}
                      value={selected.config.topK ?? 5}
                      onChange={e =>
                        dispatch({
                          type: 'update-config',
                          id: selected.id,
                          patch: { topK: Number(e.target.value) }
                        })
                      }
                      className={`w-full cursor-pointer accent-primary ${FOCUS}`}
                    />
                  </div>
                )}

                {selected.kind === 'model' && (
                  <>
                    <div>
                      <label htmlFor={`${id}-model`} className="mb-1.5 block text-sm font-strong">推理模型</label>
                      <select
                        id={`${id}-model`}
                        value={selected.config.model ?? 'gemini-2.5-pro'}
                        onChange={e =>
                          dispatch({
                            type: 'update-config',
                            id: selected.id,
                            patch: {
                              model: e.target.value as 'gemini-2.5-pro' | 'gemini-2.5-flash' | 'claude-sonnet-4'
                            }
                          })
                        }
                        className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-3 font-mono text-xs text-foreground max-md:min-h-touch ${FOCUS}`}
                      >
                        <option value="gemini-2.5-pro">gemini-2.5-pro（高精度推理）</option>
                        <option value="gemini-2.5-flash">gemini-2.5-flash（低延迟响应）</option>
                        <option value="claude-sonnet-4">claude-sonnet-4（长文本归纳）</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor={`${id}-temp`} className="mb-1.5 flex items-center justify-between text-sm font-strong">
                        <span>采样温度（Temperature）</span>
                        <span className="font-numeric tabular-nums">{(selected.config.temperature ?? 0.2).toFixed(1)}</span>
                      </label>
                      <input
                        id={`${id}-temp`}
                        type="range"
                        min={0}
                        max={1}
                        step={0.1}
                        value={selected.config.temperature ?? 0.2}
                        onChange={e =>
                          dispatch({
                            type: 'update-config',
                            id: selected.id,
                            patch: { temperature: Number(e.target.value) }
                          })
                        }
                        className={`w-full cursor-pointer accent-primary ${FOCUS}`}
                      />
                    </div>

                    <div>
                      <label htmlFor={`${id}-max-tokens`} className="mb-1.5 block text-sm font-strong">最大输出 Token 上限</label>
                      <select
                        id={`${id}-max-tokens`}
                        value={selected.config.maxTokens ?? 1200}
                        onChange={e =>
                          dispatch({
                            type: 'update-config',
                            id: selected.id,
                            patch: { maxTokens: Number(e.target.value) }
                          })
                        }
                        className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-3 font-numeric text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
                      >
                        <option value={600}>600 tokens（简明摘要）</option>
                        <option value={1200}>1200 tokens（标准分析）</option>
                        <option value={2400}>2400 tokens（完整排查单）</option>
                      </select>
                    </div>
                  </>
                )}

                {selected.kind === 'output' && (
                  <>
                    <div>
                      <label htmlFor={`${id}-channel`} className="mb-1.5 block text-sm font-strong">派发目标通道</label>
                      <select
                        id={`${id}-channel`}
                        value={selected.config.channel ?? 'feishu'}
                        onChange={e =>
                          dispatch({
                            type: 'update-config',
                            id: selected.id,
                            patch: { channel: e.target.value as 'feishu' | 'json-webhook' | 'email' }
                          })
                        }
                        className={`h-control-md w-full cursor-pointer rounded-md border border-input bg-background px-3 text-sm text-foreground max-md:min-h-touch ${FOCUS}`}
                      >
                        <option value="feishu">飞书值班群卡片</option>
                        <option value="json-webhook">下游 JSON Webhook</option>
                        <option value="email">工单邮件草稿</option>
                      </select>
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={!!selected.config.strictJson}
                        onChange={() =>
                          dispatch({
                            type: 'update-config',
                            id: selected.id,
                            patch: { strictJson: !selected.config.strictJson }
                          })
                        }
                        className={`size-4 cursor-pointer accent-primary ${FOCUS}`}
                      />
                      启用严格 JSON Schema 输出校验
                    </label>
                  </>
                )}
              </div>
            </div>

            <div className="rounded-xl border-(length:--surface-border-width) border-border bg-card p-5 text-card-foreground">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-base" style={HEADING}>
                  <Terminal aria-hidden className="size-4 text-primary" />
                  模拟运行日志
                </h3>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'clear-logs' })}
                  className={`inline-flex h-control-sm cursor-pointer items-center gap-1 rounded-sm px-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                >
                  <Trash2 aria-hidden className="size-3.5" />
                  清空
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="font-numeric tabular-nums" data-run-summary>
                  总耗时 {stats.totalMs}ms · 消耗 {stats.totalTokens} tokens
                </span>
                <fieldset>
                  <legend className="sr-only">按日志状态筛选</legend>
                  <div className="inline-flex gap-1">
                    {([
                      ['all', '全部'],
                      ['ok', '通过'],
                      ['skipped', '跳过'],
                      ['error', '错误']
                    ] as const).map(([val, label]) => (
                      <label
                        key={val}
                        className={`inline-flex h-control-sm cursor-pointer items-center rounded-sm px-2 text-xs font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                          s.logFilter === val
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-surface-sunken text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`${id}-log-filter`}
                          value={val}
                          checked={s.logFilter === val}
                          onChange={() => dispatch({ type: 'log-filter', value: val })}
                          className="sr-only"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>

              {visibleLogs.length === 0 ? (
                <p className="mt-4 rounded-lg border border-border bg-surface-sunken py-6 text-center text-xs text-muted-foreground">
                  暂无运行日志，点击右上角「模拟运行」即可观测每步输出。
                </p>
              ) : (
                <ol className="mt-3 flex flex-col gap-2" aria-label="工作流执行日志">
                  {visibleLogs.map(entry => (
                    <li
                      key={entry.id}
                      data-log-status={entry.status}
                      className="rounded-lg border border-border bg-surface-sunken p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-strong text-foreground">
                          <span
                            className={`rounded-sm px-1.5 py-0.5 font-mono ${
                              entry.status === 'ok'
                                ? 'bg-success text-success-foreground'
                                : entry.status === 'skipped'
                                  ? 'bg-muted text-muted-foreground'
                                  : 'bg-destructive text-destructive-foreground'
                            }`}
                          >
                            {entry.status.toUpperCase()}
                          </span>
                          {entry.stepTitle}
                        </span>
                        <span className="font-numeric text-muted-foreground tabular-nums">
                          {entry.latencyMs}ms · {entry.tokens} tok
                        </span>
                      </div>
                      <p className="mt-1.5 font-mono text-muted-foreground">{entry.detail}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
