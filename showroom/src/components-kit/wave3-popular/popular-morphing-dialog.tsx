import { useId, useRef, type ReactNode } from 'react'
import { PenTool, Soup, Waves, X, type LucideIcon } from 'lucide-react'
import './popular-morphing-dialog.css'

type Box = { left: number; top: number; width: number; height: number }

/** 把 target 摆到 source 的位置和大小所需的变换（原点在左上角）；尺寸为零时不变换。 */
export function morphTransform(source: Box, target: Box) {
  if (!target.width || !target.height) return 'none'
  return `translate(${source.left - target.left}px, ${source.top - target.top}px) scale(${source.width / target.width}, ${source.height / target.height})`
}

const FOCUS = 'cursor-pointer outline-offset-2 outline-ring focus-visible:outline-2'

/**
 * 只有卡片底和封面色块参与变形，文字单独淡入，过程中不会被拉伸。
 * 使用原生 dialog：焦点限制、背景不可操作和 Esc 都由浏览器提供。
 */
export function MorphingDialog({ title, note, Icon, children }: {
  title: string
  note: string
  Icon: LucideIcon
  children: ReactNode
}) {
  const uid = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const shape = useRef<HTMLSpanElement>(null)
  const cover = useRef<HTMLSpanElement>(null)

  /** 变形层摆回缩略图的位置；用布局尺寸计算，动画中途打断也不会算错。 */
  function moveToThumb() {
    const base = frame.current!.getBoundingClientRect()
    for (const [layer, source] of [[shape.current!, trigger.current!], [cover.current!, thumb.current!]]) {
      layer.style.transform = morphTransform(source.getBoundingClientRect(), {
        left: base.left + layer.offsetLeft, top: base.top + layer.offsetTop, width: layer.offsetWidth, height: layer.offsetHeight
      })
    }
  }

  function open() {
    dialog.current!.showModal()
    const layers = [shape.current!, cover.current!]
    for (const layer of layers) layer.style.transition = 'none'
    moveToThumb()
    frame.current!.getBoundingClientRect()
    for (const layer of layers) {
      layer.style.removeProperty('transition')
      layer.style.removeProperty('transform')
    }
    trigger.current!.dataset.away = 'true'
  }

  // 等回缩结束再真正关闭；关闭动画时没有过渡可等，立即关闭
  async function close() {
    if (dialog.current!.dataset.closing) return dialog.current!.close()
    dialog.current!.dataset.closing = 'true'
    moveToThumb()
    await Promise.allSettled(shape.current!.getAnimations().map(({ finished }) => finished))
    dialog.current?.close()
  }

  // 所有关闭途径都会走到这里，统一清理并还焦
  function onClose() {
    delete dialog.current!.dataset.closing
    delete trigger.current!.dataset.away
    shape.current!.style.removeProperty('transform')
    cover.current!.style.removeProperty('transform')
    trigger.current!.focus()
  }

  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="dialog" onClick={open} className={`pmd-trigger flex w-full items-center gap-4 rounded-lg border border-border bg-card p-3 text-start text-card-foreground hover:bg-accent hover:text-accent-foreground ${FOCUS}`}>
        <span ref={thumb} aria-hidden className="inline-flex size-16 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"><Icon className="size-6" /></span>
        <span className="min-w-0"><span className="block truncate font-strong">{title}</span><span className="block truncate text-sm">{note}</span></span>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${uid}-title`}
        onCancel={event => {
          event.preventDefault()
          close()
        }}
        onClose={onClose}
        onClick={event => { if (event.target === dialog.current) close() }}
        className="pmd-dialog text-card-foreground"
      >
        <div ref={frame} className="relative">
          <span ref={shape} aria-hidden className="pmd-shape" />
          <span ref={cover} aria-hidden className="pmd-cover h-40" />
          <div className="pmd-body">
            <div className="flex h-40 items-center justify-center text-primary-foreground"><Icon aria-hidden className="size-16" /></div>
            <button type="button" aria-label={`关闭《${title}》`} onClick={close} className={`absolute top-3 right-3 inline-flex size-touch items-center justify-center rounded-full bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground ${FOCUS}`}><X aria-hidden className="size-icon" /></button>
            <div className="grid gap-3 p-5">
              <h4 id={`${uid}-title`} className="text-2xl">{title}</h4>
              <p className="text-sm text-muted-foreground">{note}</p>
              {children}
            </div>
          </div>
        </div>
      </dialog>
    </>
  )
}

const FEATURES = [
  { id: 'pen', title: '最后一家修笔铺', note: '人物，3,200 字', Icon: PenTool, body: '铺子开在菜市场后门，四十一年没有换过招牌。店主每天只修三支笔，剩下的时间用来磨笔尖、听收音机，和路过的老主顾说几句话。' },
  { id: 'tide', title: '潮间带观察笔记', note: '自然，1,800 字', Icon: Waves, body: '退潮后的两个小时里，礁石缝中能找到寄居蟹、藤壶和一种会喷水的海鞘。作者记录了同一块礁石一整个冬天的变化。' },
  { id: 'noodle', title: '一碗面的二十四小时', note: '城市，2,600 字', Icon: Soup, body: '凌晨三点和面，五点开火，最后一碗在夜里十一点端给下晚班的护士。这是一家面馆完整的一天。' }
]

export function PopularMorphingDialogDemo() {
  return (
    <ul aria-label="本期专题" className="grid grid-cols-1 gap-2 text-foreground">
      {FEATURES.map(({ id, body, ...feature }) => <li key={id}><MorphingDialog {...feature}><p>{body}</p></MorphingDialog></li>)}
    </ul>
  )
}
