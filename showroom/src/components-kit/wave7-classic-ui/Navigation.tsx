import { useId, useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Ellipsis, Folder, Search } from 'lucide-react'

const questions = [
  ['如何邀请成员？', '在团队设置中输入对方的邮箱，选择角色后发送邀请。'],
  ['可以导出哪些格式？', '图稿支持 PNG、SVG 和 PDF，评论可单独导出为表格。'],
  ['怎样恢复历史版本？', '打开版本记录，选中快照后点击「恢复为副本」，原稿会保留。'],
  ['分享链接多久失效？', '默认有效期为 7 天。可随时在分享设置中停用链接。'],
]

export function AccordionFaqSearch() {
  const prefix = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState([questions[0][0]])
  const visible = questions.filter(pair => pair.join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const expanded = visible.length > 0 && visible.every(([q]) => open.includes(q))

  function toggle(items: string[], close: boolean) {
    setOpen(previous => close ? previous.filter(q => !items.includes(q)) : [...new Set([...previous, ...items])])
  }

  return <div className="w7u">
    <label className="w7u-search">
      <Search aria-hidden size="1.2em" />
      <input type="search" aria-label="搜索常见问题" placeholder="搜索问题或答案" value={query}
        onChange={e => setQuery(e.currentTarget.value)} />
    </label>
    <div className="w7u-row">
      <span role="status">{visible.length ? '常见问题 · ' + visible.length : '没有匹配的问题'}</span>
      <button type="button" className="w7u-end" disabled={!visible.length}
        onClick={() => toggle(visible.map(([q]) => q), expanded)}>{expanded ? '全部收起' : '全部展开'}</button>
    </div>
    {visible.map(pair => {
      const [question, answer] = pair
      const id = prefix + '-' + questions.indexOf(pair)
      const shown = open.includes(question)
      return <div className="w7u-line" key={question}>
        <h4><button type="button" className="w7u-question" aria-expanded={shown} aria-controls={id}
          onClick={() => toggle([question], shown)}>
          {question}<ChevronDown aria-hidden size="1.2em" />
        </button></h4>
        <p id={id} hidden={!shown} className="w7u-note">{answer}</p>
      </div>
    })}
  </div>
}

const path = ['团队空间', '设计部', '品牌档案', '摄影', '冬季刊', '封面', '定稿']

export function BreadcrumbOverflowMenu() {
  const [depth, setDepth] = useState(path.length)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const current = useRef<HTMLSpanElement>(null)
  const id = useId()
  const folded = depth > 4
  const middle = path.slice(1, depth - 2)

  const pending = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (pending.current === null) return
    if (pending.current === -1) current.current?.focus()
    else focusItem(pending.current)
    pending.current = null
  })

  function visit(index: number) {
    setDepth(index + 1)
    setOpen(false)
    pending.current = -1
  }

  function focusItem(index: number) {
    menu.current?.querySelectorAll('button')[index]?.focus()
  }

  function expand(index: number) {
    pending.current = index
    setOpen(true)
  }

  return <div className="w7u">
    <nav aria-label="面包屑"><ol className="w7u-row">
      {path.slice(0, depth).map((label, index) => {
        if (folded && index > 1 && index < depth - 2) return null
        return <li className="w7u-row" key={label}>
          {index > 0 && <ChevronRight aria-hidden size="1em" />}
          {folded && index === 1
            ? <div className="w7u-overflow" onBlur={e => {
              if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
            }} onKeyDown={e => {
              if (open && e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                setOpen(false)
                trigger.current?.focus()
              }
            }}>
              <button type="button" ref={trigger} aria-label="中间层级" aria-controls={id}
                aria-expanded={open} aria-haspopup="menu" onClick={() => open ? setOpen(false) : expand(0)}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault()
                    expand(e.key === 'ArrowDown' ? 0 : middle.length - 1)
                  }
                }}><Ellipsis aria-hidden size="1.2em" /></button>
              <div ref={menu} hidden={!open} id={id} role="menu" aria-label="上级目录">
                {middle.map((name, i) => <button key={name} role="menuitem" type="button" tabIndex={-1}
                  onClick={() => visit(i + 1)} onKeyDown={e => {
                    const count = middle.length
                    const target = { ArrowDown: (i + 1) % count, ArrowUp: (i + count - 1) % count,
                      Home: 0, End: count - 1 }[e.key]
                    if (target !== undefined) {
                      e.preventDefault()
                      focusItem(target)
                    }
                  }}><Folder size="1em" aria-hidden />{name}</button>)}
              </div>
            </div>
            : index === depth - 1
              ? <span ref={current} aria-current="page" tabIndex={-1}>{label}</span>
              : <button type="button" onClick={() => visit(index)}>{label}</button>}
        </li>
      })}
    </ol></nav>
    <div className="w7u-row w7u-note">
      <span role="status">{depth} 层 · {path[depth - 1]}</span>
      {depth < path.length && <button type="button" className="w7u-end"
        onClick={() => visit(path.length - 1)}>恢复完整路径</button>}
    </div>
  </div>
}

const commands = [
  { group: '导航', title: '打开命令面板', keys: ['Mod', 'K'] },
  { group: '导航', title: '全局搜索', keys: ['Mod', 'Shift', 'F'] },
  { group: '编辑', title: '撤销', keys: ['Mod', 'Z'] },
  { group: '编辑', title: '复制为纯文本', keys: ['Mod', 'Shift', 'C'] },
  { group: '视图', title: '切换侧栏', keys: ['Mod', 'B'] },
  { group: '视图', title: '放大画布', keys: ['Mod', '+'] },
]
const groups = [...new Set(commands.map(item => item.group))]

export function KbdCommandHints() {
  const [category, setCategory] = useState('全部')
  const [mac, setMac] = useState(true)
  const names: Record<string, string> = mac ? { Mod: '⌘', Shift: '⇧' } : { Mod: 'Ctrl' }

  return <div className="w7u">
    <div className="w7u-row">
      <strong>全局快捷键</strong>
      <div className="w7u-row w7u-end" role="group" aria-label="键盘平台">
        <button type="button" aria-pressed={mac} onClick={() => setMac(true)}>macOS</button>
        <button type="button" aria-pressed={!mac} onClick={() => setMac(false)}>Windows</button>
      </div>
    </div>
    <div className="w7u-row" role="group" aria-label="命令分类">
      {['全部', ...groups].map(group => <button type="button" key={group} aria-pressed={category === group}
        onClick={() => setCategory(group)}>{group}</button>)}
    </div>
    {groups.filter(g => category === '全部' || category === g).map(group =>
      <section key={group} className="w7u-line">
        <h4 className="w7u-note">{group}</h4>
        {commands.filter(item => item.group === group).map(({ title, keys }) =>
          <div className="w7u-row w7u-command" key={title}>{title}
            <span className="w7u-end">{keys.map(key => <kbd key={key}
              aria-label={key === 'Mod' && mac ? 'Command' : key === 'Shift' ? 'Shift' : undefined}>
              {names[key] ?? key}</kbd>)}</span>
          </div>)}
      </section>)}
  </div>
}
