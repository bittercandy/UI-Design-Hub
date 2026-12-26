import { useEffect, useId, useReducer, useRef, useState, type DragEvent } from 'react'

const COLUMNS = [
  { id: 'todo', label: '待办' },
  { id: 'doing', label: '进行中' },
  { id: 'done', label: '已完成' }
] as const
export type ColumnId = (typeof COLUMNS)[number]['id']
export type Task = { id: string; title: string; desk: string; owner: string; due: string; column: ColumnId }

export const initialTasks: Task[] = [
  { id: 'k1', title: '约早市摊主补拍肖像', desk: '摄影', owner: '许禾', due: '12 月 29 日', column: 'todo' },
  { id: 'k2', title: '核对老城改造的三处数据', desk: '特稿', owner: '周牧', due: '12 月 30 日', column: 'todo' },
  { id: 'k3', title: '读者来信选编', desk: '专栏', owner: '林知夏', due: '1 月 4 日', column: 'todo' },
  { id: 'k4', title: '早市人物稿三稿', desk: '特稿', owner: '周牧', due: '12 月 27 日', column: 'doing' },
  { id: 'k5', title: '夏季刊封面文案', desk: '封面', owner: '林知夏', due: '12 月 28 日', column: 'doing' },
  { id: 'k6', title: '春季选题会纪要', desk: '编务', owner: '许禾', due: '12 月 22 日', column: 'done' }
]
/** 每一列的卡片能用按钮移到哪里；拖动可以直接到任意列 */
const MOVES: Record<ColumnId, { to: ColumnId; label: string }[]> = {
  todo: [{ to: 'doing', label: '开始' }, { to: 'done', label: '完成' }],
  doing: [{ to: 'done', label: '完成' }, { to: 'todo', label: '退回待办' }],
  done: [{ to: 'doing', label: '重新打开' }]
}

export type BoardState = { tasks: Task[]; moved: { id: string; count: number } | null }
export type BoardAction = { type: 'move'; id: string; to: ColumnId }

export const tasksIn = (tasks: Task[], column: ColumnId) => tasks.filter(t => t.column === column)

/** 移动后的卡片排到目标列末尾；目标列不变时返回原状态 */
export function boardReducer(s: BoardState, a: BoardAction): BoardState {
  const task = s.tasks.find(t => t.id === a.id)
  if (!task || task.column === a.to) return s
  return {
    tasks: [...s.tasks.filter(t => t.id !== a.id), { ...task, column: a.to }],
    moved: { id: a.id, count: (s.moved?.count ?? 0) + 1 }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function KanbanBoard({ defaultTasks = initialTasks }: { defaultTasks?: Task[] }) {
  const id = useId()
  const [{ tasks, moved }, dispatch] = useReducer(boardReducer, { tasks: defaultTasks, moved: null })
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<ColumnId | null>(null)
  const board = useRef<HTMLDivElement>(null)
  const movedTask = tasks.find(t => t.id === moved?.id)

  // 卡片换列后会重新挂载，把焦点接回同一张卡片，键盘用户可以继续操作
  useEffect(() => {
    if (moved) board.current?.querySelector<HTMLElement>(`[data-card="${moved.id}"]`)?.focus()
  }, [moved])

  const endDrag = () => { setDragging(null); setOver(null) }
  const drop = (e: DragEvent, to: ColumnId) => {
    if (!dragging) return
    e.preventDefault()
    dispatch({ type: 'move', id: dragging, to })
    endDrag()
  }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id={`${id}-title`} className="text-2xl" style={HEADING}>夏季刊进度</h2>
          <p className="text-muted-foreground">共 {tasks.length} 项，已完成 {tasksIn(tasks, 'done').length} 项</p>
        </div>
        {/* 每项任务一格，数量已在上方用文字写明 */}
        <div aria-hidden className="mt-3 flex gap-1">
          {tasks.map((t, i) => <span key={t.id} className={`h-1.5 flex-1 rounded-full ${i < tasksIn(tasks, 'done').length ? 'bg-primary' : 'bg-muted'}`} />)}
        </div>
        <p role="status" className="sr-only">{movedTask ? `“${movedTask.title}”已移到${COLUMNS.find(c => c.id === movedTask.column)!.label}` : ''}</p>

        <div ref={board} className="mt-6 grid items-stretch gap-4 @3xl:grid-cols-3">
          {COLUMNS.map(c => {
            const cards = tasksIn(tasks, c.id)
            const target = dragging !== null && over === c.id
            return (
              <div key={c.id} role="group" aria-labelledby={`${id}-${c.id}`} data-column={c.id}
                onDragOver={e => { if (dragging) { e.preventDefault(); if (over !== c.id) setOver(c.id) } }}
                onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null) }}
                onDrop={e => drop(e, c.id)}
                className={`flex min-w-0 flex-col rounded-lg border-2 bg-surface-sunken p-3 ${target ? 'border-primary' : 'border-transparent'}`}>
                <h3 id={`${id}-${c.id}`} className="flex items-baseline justify-between px-1 font-strong">
                  {c.label}<span className="font-numeric text-muted-foreground tabular-nums">{cards.length}<span className="sr-only"> 项</span></span>
                </h3>
                {cards.length === 0
                  ? <p className="flex min-h-24 flex-1 items-center px-1 text-sm text-muted-foreground">这一列是空的。把卡片拖过来，或用卡片上的按钮移动。</p>
                  : (
                    <ul className="mt-3 flex flex-col gap-2">
                      {cards.map(t => (
                        <li key={t.id} data-card={t.id} tabIndex={-1} draggable
                          onDragStart={e => { e.dataTransfer.setData('text/plain', t.title); e.dataTransfer.effectAllowed = 'move'; setDragging(t.id) }}
                          onDragEnd={endDrag}
                          className={`cursor-grab rounded-md border-(length:--surface-border-width) border-border bg-card p-4 text-card-foreground active:cursor-grabbing ${FOCUS} ${dragging === t.id ? 'opacity-50' : ''}`}>
                          <h4 id={`${id}-${t.id}`} className={`font-strong break-words ${t.column === 'done' ? 'text-muted-foreground line-through' : ''}`}>{t.title}</h4>
                          <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground"><span>{t.desk}</span><span>{t.owner}</span><span>{t.due}{t.column === 'done' ? '' : '前'}</span></p>
                          <div role="group" aria-labelledby={`${id}-${t.id}`} className="mt-3 flex flex-wrap gap-2">
                            {MOVES[t.column].map((m, i) => (
                              <button key={m.to} type="button" onClick={() => dispatch({ type: 'move', id: t.id, to: m.to })}
                                className={`inline-flex h-control-sm cursor-pointer items-center rounded-md px-3 text-sm font-strong transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS} ${i === 0 ? 'border border-input' : 'text-muted-foreground'}`}>
                                {m.label}
                              </button>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
