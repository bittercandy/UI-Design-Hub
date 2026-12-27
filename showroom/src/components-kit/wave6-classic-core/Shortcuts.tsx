import { useState } from 'react'

const shortcuts = [
  { view: '全局', name: '命令面板', keys: ['Ctrl', 'K'], detail: '搜索页面、成员和操作，按 Enter 直接执行。' },
  { view: '全局', name: '切换侧栏', keys: ['Ctrl', 'B'], detail: '收起或展开左侧导航，保留当前页面。' },
  { view: '列表', name: '下一项', keys: ['J'], detail: '选中下一条记录，不会打开详情。' },
  { view: '列表', name: '归档', keys: ['E'], detail: '归档选中的记录，可在 30 天内恢复。' },
  { view: '编辑', name: '保存版本', keys: ['Ctrl', 'S'], detail: '保存一个可回退的版本，并保留在编辑页。' },
  { view: '编辑', name: '添加评论', keys: ['Ctrl', 'Alt', 'M'], detail: '为选中的文字添加评论。' },
]
const views = ['全部', ...new Set(shortcuts.map(item => item.view))]

export function ShortcutsCheatStrip() {
  const [view, setView] = useState('全部')
  const [picked, setPicked] = useState<string | null>(null)
  const visible = shortcuts.filter(item => view === '全部' || item.view === view)
  const current = visible.find(item => item.name === picked)

  return <div className="w6c">
    <div className="w6c-row" role="group" aria-label="按视图筛选">
      {views.map(name => <button type="button" key={name} aria-pressed={view === name} onClick={() => {
        setView(name)
        setPicked(null)
      }}>{name}</button>)}
    </div>
    <ul className="w6c-strip" aria-label={view + '快捷键'}>
      {visible.map(({ name, keys }) => <li key={name}>
        <button type="button" aria-label={name + '，' + keys.join(' 加 ')} aria-pressed={picked === name}
          onClick={() => setPicked(picked === name ? null : name)}>
          <span className="w6c-keys">{keys.map(key => <kbd key={key}>{key}</kbd>)}</span>{name}
        </button>
      </li>)}
    </ul>
    <span role="status" className="w6c-note">
      {current ? current.name + '：' + current.detail : visible.length + ' 个快捷键，点击查看说明'}
    </span>
  </div>
}
