import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import './popular-stacked-cards.css'

/** 切牌后的下标，首尾处停住不循环。 */
export const stepCard = (index: number, step: number, count: number) => Math.max(0, Math.min(count - 1, index + step))

/** 牌在堆叠中的层级：0 为最上面，-1 已翻走，3 及以后完全隐入牌堆。 */
export const cardDepth = (position: number, index: number) => Math.max(-1, Math.min(3, position - index))

/** 左右键对应的方向；其他按键返回 0。 */
export const keyStep = (key: string) => key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0

/** 点击牌面是给指针的捷径，键盘与读屏用户使用外部提供的按钮。 */
export function StackedCards({ label, index, cards, onAdvance }: {
  label: string
  index: number
  cards: { id: string; content: ReactNode }[]
  onAdvance: () => void
}) {
  return (
    <ol aria-label={label} onClick={onAdvance} className="psc-stage grid grid-cols-1 cursor-pointer">
      {cards.map(({ id, content }, i) => {
        const depth = cardDepth(i, index)
        return (
          <li key={id} aria-hidden={depth !== 0} data-depth={depth} style={{ zIndex: cards.length - i }} className="psc-card col-start-1 row-start-1 rounded-lg border border-border bg-card p-5 text-card-foreground shadow-md">
            {content}
          </li>
        )
      })}
    </ol>
  )
}

export const QUESTIONS = [
  { id: 'first', title: '第一支修好的笔，后来去了哪里？', note: '从具体的物件开始，比问“为什么入行”更容易打开话题。' },
  { id: 'three', title: '为什么每天只修三支？', note: '这条规矩是他自己定的，背后可能有一件事。' },
  { id: 'refuse', title: '有没有哪支笔，您不肯修？', note: '问拒绝过什么，能看出一个人在意什么。' },
  { id: 'radio', title: '收音机里常听哪个台？', note: '留给气氛变沉的时候，换口气再继续。' },
  { id: 'last', title: '关门那天，您打算几点锁门？', note: '放在最后问。问完就停，等他自己说下去。' }
]
const LAST = QUESTIONS.length - 1
const BUTTON = 'inline-flex min-h-touch min-w-touch cursor-pointer items-center justify-center gap-2 rounded-md border border-input bg-card text-sm text-card-foreground outline-offset-2 outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-40'

export function PopularStackedCardsDemo({ initialIndex = 0 }: { initialIndex?: number }) {
  const [index, setIndex] = useState(initialIndex)
  const go = (step: number) => setIndex(stepCard(index, step, QUESTIONS.length))

  // 到头时也拦下方向键，避免触发页面自己的左右键快捷操作
  function onKeyDown(event: KeyboardEvent) {
    const step = keyStep(event.key)
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    go(step)
  }

  return (
    <div role="group" aria-label="采访提问卡" onKeyDown={onKeyDown} className="grid grid-cols-1 gap-3 text-foreground">
      <StackedCards
        label="提问"
        index={index}
        onAdvance={() => go(1)}
        cards={QUESTIONS.map(({ id, title, note }) => ({
          id,
          content: <><p className="font-heading text-xl">{title}</p><p className="mt-3 text-sm text-muted-foreground">{note}</p></>
        }))}
      />
      <div aria-hidden className="flex gap-1">
        {QUESTIONS.map(({ id }, i) => <span key={id} className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-primary' : 'bg-border'}`} />)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {/* 到头的按钮仍可聚焦，连续切牌时焦点不会丢失 */}
        <button type="button" aria-label="上一张" aria-disabled={index === 0} onClick={() => go(-1)} className={BUTTON}><ChevronLeft aria-hidden className="size-icon" /></button>
        <button type="button" aria-label="下一张" aria-disabled={index === LAST} onClick={() => go(1)} className={BUTTON}><ChevronRight aria-hidden className="size-icon" /></button>
        <span aria-hidden className="ms-1 font-numeric text-sm tabular-nums text-muted-foreground">{index + 1} / {QUESTIONS.length}</span>
        <button type="button" aria-disabled={index === 0} onClick={() => setIndex(0)} className={`ms-auto px-4 ${BUTTON}`}><RotateCcw aria-hidden className="size-icon" />回到第一张</button>
      </div>
      <p className="text-sm text-muted-foreground">{index === LAST ? '这是最后一张' : '点击卡片，或在按钮上按左右方向键切换'}</p>
      <p role="status" className="sr-only">{`第 ${index + 1} 张，共 ${QUESTIONS.length} 张：${QUESTIONS[index].title}`}</p>
    </div>
  )
}
