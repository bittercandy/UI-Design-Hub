import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, ChevronRight, FileText, Folder, FolderOpen } from 'lucide-react'

const events = [
  { time: '16:40', type: '审阅', status: '待处理', title: '林一提交了封面终稿' },
  { time: '15:20', type: '文件', status: '已完成', title: '陈禾上传了海岸组图' },
  { time: '13:05', type: '审阅', status: '已完成', title: '周言确认了目录版式' },
  { time: '09:30', type: '文件', status: '已完成', title: '苏雨创建了春季特刊' },
]

export function filterEvents(status: string, type: string) {
  return events.filter(event => (!status || event.status === status) && (!type || event.type === type))
}

export function Timeline() {
  const [status, setStatus] = useState('')
  const [type, setType] = useState('')
  const visible = filterEvents(status, type)
  return <div className="w2-data">
    <div className="w2-row">
      <select aria-label="活动状态" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">全部状态</option><option>待处理</option><option>已完成</option>
      </select>
      <select aria-label="活动类型" value={type} onChange={e => setType(e.target.value)}>
        <option value="">全部类型</option><option>文件</option><option>审阅</option>
      </select>
      <output>{visible.length ? visible.length + ' 条动态' : '暂无匹配动态'}</output>
    </div>
    <ol className="w2-feed" aria-label="今日动态">
      {visible.map(event => <li key={event.time} data-pending={event.status === '待处理'}>
        <time dateTime={event.time}>{event.time}</time>
        <div>{event.title}<p>{event.type} · {event.status}</p></div>
      </li>)}
    </ol>
  </div>
}

type FileNode = { name: string, children?: FileNode[] }
const files: FileNode[] = [
  { name: '春季特刊', children: [
    { name: '海岸组图', children: [{ name: '晨雾.jpg' }, { name: '灯塔.jpg' }] },
    { name: '目录.md' },
    { name: '封面.pdf' },
  ] },
  { name: '往期存档', children: [{ name: '冬季特刊.pdf' }] },
]

type TreeState = { open: string[], current: string, selected: string }
export const initialTree: TreeState = { open: ['春季特刊'], current: '春季特刊', selected: '春季特刊' }

// 与渲染共用同一棵树，折叠分支的后代不会进入键盘顺序。
function visibleNodes(open: string[], nodes = files, parent?: string): { node: FileNode, parent?: string }[] {
  return nodes.flatMap(node => [
    { node, parent },
    ...(node.children && open.includes(node.name) ? visibleNodes(open, node.children, node.name) : []),
  ])
}

export function treeAction(state: TreeState, key: string): TreeState | undefined {
  const rows = visibleNodes(state.open)
  const i = rows.findIndex(row => row.node.name === state.current)
  const { node, parent } = rows[i]
  const expanded = state.open.includes(node.name)
  const move = (current = node.name) => ({ ...state, current })
  const toggle = () => ({
    ...state,
    open: expanded ? state.open.filter(name => name !== node.name) : [...state.open, node.name],
  })
  switch (key) {
    case 'Home': return move(rows[0].node.name)
    case 'End': return move(rows.at(-1)?.node.name)
    case 'ArrowDown': return move(rows[i + 1]?.node.name)
    case 'ArrowUp': return move(rows[i - 1]?.node.name)
    case 'ArrowLeft': {
      if (!expanded) return move(parent)
      const next = toggle()
      // 收起已选节点的祖先时，将选中状态移回可见的父节点。
      if (!visibleNodes(next.open).some(row => row.node.name === next.selected)) next.selected = node.name
      return next
    }
    case 'ArrowRight': return node.children && !expanded ? toggle() : move(node.children?.[0].name)
    case 'Enter': return { ...(node.children ? toggle() : state), selected: node.name }
    case ' ': return { ...state, selected: node.name }
  }
}

export function TreeView() {
  const [tree, setTree] = useState(initialTree)
  const refs = useRef(new Map<string, HTMLLIElement>())

  function activate(name: string, key: string, event?: KeyboardEvent) {
    const next = treeAction({ ...tree, current: name }, key)
    if (!next) return
    event?.preventDefault()
    setTree(next)
    refs.current.get(next.current)?.focus()
  }

  function branch(node: FileNode) {
    const { name, children } = node
    const expanded = tree.open.includes(name)
    const Icon = !children ? FileText : expanded ? FolderOpen : Folder
    const Arrow = expanded ? ChevronDown : ChevronRight
    return <li role="treeitem" key={name} aria-label={name} aria-selected={tree.selected === name}
      aria-expanded={children ? expanded : undefined} tabIndex={tree.current === name ? 0 : -1}
      ref={el => { if (el) refs.current.set(name, el); else refs.current.delete(name) }}
      onKeyDown={e => {
        if (e.target === e.currentTarget && !e.altKey && !e.metaKey && !e.ctrlKey) activate(name, e.key, e)
      }}>
      <div className="w2-node" onClick={() => activate(name, 'Enter')}>
        {children && <Arrow aria-hidden="true" />}<Icon aria-hidden="true" />{name}
      </div>
      {children && expanded && <ul role="group">{children.map(branch)}</ul>}
    </li>
  }
  return <div className="w2-data">
    <ul role="tree" aria-label="编辑部文件">{files.map(branch)}</ul>
    <output>已选中 · {tree.selected}</output>
  </div>
}

const people = [
  ['林一', '在线'], ['周言', '忙碌'], ['陈禾', '在线'], ['苏雨', '在线'], ['唐诗', '忙碌'], ['许安', '在线'],
]
export function avatarStack(expanded: boolean) {
  const visible = expanded ? people : people.slice(0, 3)
  return { visible, overflow: people.length - visible.length }
}

export function AvatarGroup() {
  const id = useId()
  const [expanded, setExpanded] = useState(false)
  const [selected, setSelected] = useState(0)
  const { visible, overflow } = avatarStack(expanded)
  return <div className="w2-data">
    <div className="w2-row">
      <div className="w2-stack" role="group" aria-label="协作成员" id={id}>
        {visible.map(([name, status], i) => <button type="button" key={name} aria-label={name + '，' + status}
          aria-pressed={selected === i} onClick={() => setSelected(i)}>
          {name[0]}<span aria-hidden="true" data-busy={status === '忙碌'} />
        </button>)}
      </div>
      <button type="button" aria-controls={id} aria-expanded={expanded}
        aria-label={expanded ? '收起成员' : '显示其余 ' + overflow + ' 位成员'}
        onClick={() => {
          if (expanded && selected >= avatarStack(false).visible.length) setSelected(0)
          setExpanded(!expanded)
        }}>{expanded ? '收起' : '+' + overflow}</button>
    </div>
    <output>{people[selected].join(' · ')}　/　共 {people.length} 人</output>
  </div>
}
