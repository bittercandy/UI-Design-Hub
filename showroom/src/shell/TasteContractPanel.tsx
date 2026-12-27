import { useEffect, useId, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Copy, X } from 'lucide-react'
import { findPreset, option } from '../lib/catalog'
import { cn } from '../lib/cn'
import {
  GLOBAL_ANTI_PATTERNS,
  formatPreflightBrief,
  getTasteContract,
  showpieceLimit
} from '../lib/taste-contracts'
import { copyText } from './state'

const INTENT_LABEL: Record<string, string> = {
  ops: '操作与管理界面',
  editor: '阅读与写作界面',
  showcase: '展示型页面'
}

const WHITESPACE_LABEL: Record<string, string> = {
  tight: '收紧',
  balanced: '均衡',
  generous: '宽松'
}

function SceneList({ title, scenes, suitable }: { title: string; scenes: string[]; suitable: boolean }) {
  const id = useId()
  const Icon = suitable ? Check : X
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h4 id={id} className="text-sm font-strong">{title}</h4>
      <ul className="mt-2.5 flex flex-col gap-2">
        {scenes.map(scene => (
          <li key={scene} className="flex gap-2 text-sm leading-relaxed">
            <Icon
              className={cn('mt-1 size-3.5 shrink-0', suitable ? 'text-success' : 'text-destructive')}
              aria-hidden="true"
            />
            <span className="min-w-0">{scene}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Anchor({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 text-sm leading-relaxed">
      <dt className="w-20 shrink-0 text-muted-foreground">{term}</dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  )
}

export interface TasteContractPanelProps {
  presetId: string
  /** 当前组合偏离基准预设的维数；大于 0 时说明契约仍以基准为准 */
  diffFromBase?: number
  /** 复制结果交给宿主弹窗唯一的 aria-live 区播报 */
  onAnnounce: (message: string) => void
}

export function TasteContractPanel({ presetId, diffFromBase = 0, onAnnounce }: TasteContractPanelProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [globalOpen, setGlobalOpen] = useState(false)
  const baseId = useId()

  useEffect(() => {
    if (copyState !== 'copied') return
    const timer = setTimeout(() => setCopyState('idle'), 1800)
    return () => clearTimeout(timer)
  }, [copyState])

  const contract = getTasteContract(presetId)
  const brief = formatPreflightBrief(presetId)

  if (!contract || !brief) {
    return (
      <p className="py-10 text-sm text-muted-foreground">
        {presetId} 还没有审美契约。在“令牌”视图右侧选一套预设后再查看。
      </p>
    )
  }

  const { densityRhythm, typeAndContrastAnchors: anchors } = contract

  const handleCopy = async () => {
    const ok = await copyText(brief)
    setCopyState(ok ? 'copied' : 'failed')
    onAnnounce(ok
      ? `已复制 ${presetId} 的 4 行定调`
      : '复制失败，请从面板中选中 4 行定调手动复制')
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby={`${baseId}-focus`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id={`${baseId}-focus`} className="text-sm text-muted-foreground">
            {presetId} {findPreset(presetId)?.name}
          </h3>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-strong text-primary-foreground transition-colors hover:bg-primary/90 motion-reduce:transition-none max-md:h-11"
          >
            {copyState === 'copied'
              ? <Check className="size-3.5" aria-hidden="true" />
              : <Copy className="size-3.5" aria-hidden="true" />}
            {copyState === 'copied' ? '已复制' : '复制 4 行定调'}
          </button>
        </div>
        <p className="mt-3 max-w-prose text-lg leading-relaxed font-strong">{densityRhythm.singleScreenFocus}</p>
        {diffFromBase > 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            当前组合改了 {diffFromBase} 个维度，以下契约仍按基准预设 {presetId} 给出。
          </p>
        ) : null}
        {copyState === 'failed' ? (
          <pre
            tabIndex={0}
            aria-label="4 行定调全文"
            className="mt-3 bg-muted px-3.5 py-3 font-mono text-xs leading-5 whitespace-pre-wrap text-foreground select-all"
          >
            {brief}
          </pre>
        ) : null}
      </section>

      <div className="grid gap-6 border-t border-border pt-5 md:grid-cols-2 md:gap-8">
        <SceneList title="适合" scenes={contract.suitableScenes} suitable />
        <SceneList title="不适合" scenes={contract.unsuitableScenes} suitable={false} />
      </div>

      <div className="grid gap-6 border-t border-border pt-5 md:grid-cols-2 md:gap-8">
        <section aria-labelledby={`${baseId}-anchors`} className="min-w-0">
          <h4 id={`${baseId}-anchors`} className="text-sm font-strong">节奏与字号</h4>
          <dl className="mt-2.5 flex flex-col gap-2">
            <Anchor term="用途">{INTENT_LABEL[contract.intent] ?? contract.intent}</Anchor>
            <Anchor term="密度">{option('density', densityRhythm.level)?.name ?? densityRhythm.level}</Anchor>
            <Anchor term="留白">{WHITESPACE_LABEL[densityRhythm.whitespace] ?? densityRhythm.whitespace}</Anchor>
            <Anchor term="L1 字号">{anchors.l1Scale}</Anchor>
            <Anchor term="正文">{anchors.bodyScale}</Anchor>
            <Anchor term="对比度">不低于 {anchors.minContrastAA}:1</Anchor>
            <Anchor term="特效">{showpieceLimit(anchors.maxShowpiecePerPage)}</Anchor>
          </dl>
        </section>

        <section aria-labelledby={`${baseId}-avoid`} className="min-w-0">
          <h4 id={`${baseId}-avoid`} className="text-sm font-strong">这套预设不要做</h4>
          <ul className="mt-2.5 flex list-disc flex-col gap-2 pl-4 text-sm leading-relaxed marker:text-muted-foreground">
            {contract.antiPatterns.map(rule => <li key={rule}>{rule}</li>)}
          </ul>
        </section>
      </div>

      <section className="border-t border-border pt-2">
        <h4>
          <button
            type="button"
            aria-expanded={globalOpen}
            aria-controls={`${baseId}-global`}
            onClick={() => setGlobalOpen(open => !open)}
            className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-sm font-strong"
          >
            所有预设通用的 {GLOBAL_ANTI_PATTERNS.length} 条禁忌
            <ChevronDown
              className={cn('size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none', globalOpen && 'rotate-180')}
              aria-hidden="true"
            />
          </button>
        </h4>
        <ul
          id={`${baseId}-global`}
          hidden={!globalOpen}
          className="list-disc gap-x-8 pb-2 pl-4 text-sm leading-relaxed marker:text-muted-foreground md:columns-2"
        >
          {GLOBAL_ANTI_PATTERNS.map(item => (
            <li key={item.id} className="mb-2 break-inside-avoid">{item.rule}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
