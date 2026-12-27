import { useId, useState } from 'react'

function useDisclosureList(initial: string[]) {
  const [open, setOpen] = useState(initial)
  function toggle(key: string) {
    setOpen(keys => keys.includes(key) ? keys.filter(k => k !== key) : [...keys, key])
  }
  return { open, setOpen, toggle }
}

const orders = [
  { code: 'P-201', title: '沿岸手记', copies: 800, state: '装订中', detail: '锁线精装，附折页地图。周三核对书脊文字。' },
  { code: 'P-202', title: '潮汐图谱', copies: 450, state: '待签样', detail: '四色样张已寄出，等待插画师确认海水色阶。' },
  { code: 'P-203', title: '灯塔夜航', copies: 320, state: '已入库', detail: '共 16 箱，存放于东区二层。' },
]

export function ExpandableRowTable() {
  const prefix = useId()
  const { open, setOpen, toggle } = useDisclosureList([])
  const all = open.length === orders.length
  return <section className="w8d" aria-label="印单详情">
    <div className="w8d-row">
      <strong>春季印单</strong>
      <button type="button" onClick={() => setOpen(all ? [] : orders.map(o => o.code))}>
        {all ? '全部收起' : '全部展开'}
      </button>
    </div>
    <div className="w8d-scroll" role="region" tabIndex={0} aria-label="印单明细">
      <table aria-label="印单列表">
        <thead><tr><th scope="col">书名</th><th scope="col">印量</th><th scope="col">进度</th></tr></thead>
        {orders.map(order => {
          const expanded = open.includes(order.code)
          const id = prefix + order.code
          return <tbody key={order.code}>
            <tr>
              <th scope="row">
                <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => toggle(order.code)}>
                  {order.title}<span aria-hidden="true">{expanded ? ' −' : ' +'}</span>
                </button>
              </th>
              <td>{order.copies} 册</td><td>{order.state}</td>
            </tr>
            <tr id={id} hidden={!expanded}>
              <td className="w8d-detail" colSpan={3}><b>{order.code}</b> · {order.detail}</td>
            </tr>
          </tbody>
        })}
      </table>
    </div>
    <output aria-live="polite">已展开 {open.length} / {orders.length} 单</output>
  </section>
}

const milestones = [
  { date: '03-06', name: '初稿入编', state: '已完成', key: false, detail: '收齐 12 篇海岸田野笔记。' },
  { date: '03-12', name: '封面定稿', state: '已完成', key: true, detail: '选定南港灯塔的长曝光照片，已确认授权。' },
  { date: '03-19', name: '联合校样', state: '进行中', key: true, detail: '美术与编辑共同复核跨页图注。' },
  { date: '03-26', name: '首批发运', state: '待开始', key: false, detail: '优先发往沿海 8 家独立书店。' },
]

export function TimelineMilestoneFeed() {
  const prefix = useId()
  const [filter, setFilter] = useState('全部')
  const { open, toggle } = useDisclosureList([])
  const visible = milestones.filter(m => filter === '全部' || filter === m.state)
  return <section className="w8d" aria-label="出版里程碑">
    <div className="w8d-row">
      <strong>沿岸手记 · 三月</strong>
      <label>状态<select value={filter} onChange={e => setFilter(e.currentTarget.value)}>
        {['全部', '已完成', '进行中', '待开始'].map(s => <option key={s}>{s}</option>)}
      </select></label>
    </div>
    <ol className="w8d-feed">
      {visible.map(m => {
        const expanded = open.includes(m.name)
        return <li key={m.name} data-key={m.key}>
          <div className="w8d-row">
            <time dateTime={m.date}>{m.date}</time>
            <span>{m.state}</span>
          </div>
          <button type="button" className="w8d-row" aria-expanded={expanded} aria-controls={prefix + m.date}
            onClick={() => toggle(m.name)}>
            <b>{m.name}</b>{m.key && <span className="w8d-badge">关键节点</span>}
            <span>{expanded ? '收起' : '详情'}</span>
          </button>
          <p hidden={!expanded} id={prefix + m.date}>{m.detail}</p>
        </li>
      })}
    </ol>
    <output aria-live="polite">{filter} · {visible.length} 个节点</output>
  </section>
}

const plans = ['个人', '工作室', '机构']
const categories = [
  { name: '团队协作', rows: [
    { label: '编辑席位', values: ['1', '8', '30'] },
    { label: '共享批注', values: ['支持', '支持', '支持'] },
    { label: '审稿流程', values: ['手动', '两级', '自定义'] },
  ] },
  { name: '内容管理', rows: [
    { label: '版本留存', values: ['7 天', '90 天', '不限'] },
    { label: '全文搜索', values: ['支持', '支持', '支持'] },
  ] },
]

export function ComparisonMatrixCard() {
  const prefix = useId()
  const [diffOnly, setDiffOnly] = useState(false)
  const { open, toggle } = useDisclosureList(categories.map(c => c.name))
  return <section className="w8d" aria-label="方案能力对比">
    <div className="w8d-row">
      <strong>编辑部方案</strong>
      <label><input type="checkbox" checked={diffOnly} onChange={() => setDiffOnly(v => !v)} />仅看差异</label>
    </div>
    <div className="w8d-scroll" role="region" tabIndex={0} aria-label="方案对比矩阵">
      <table aria-label="各方案支持的能力">
        <thead><tr><th scope="col">能力</th>{plans.map(plan =>
          <th key={plan} scope="col" data-recommended={plan === '工作室'}>
            {plan}{plan === '工作室' && <span className="w8d-badge">推荐</span>}
          </th>)}</tr></thead>
        {categories.map((group, index) => {
          const expanded = open.includes(group.name)
          const rows = group.rows.filter(row => !diffOnly || new Set(row.values).size > 1)
          const id = prefix + index
          return <tbody key={group.name}>
            <tr><th colSpan={plans.length + 1} scope="rowgroup">
              <button type="button" className="w8d-row" aria-expanded={expanded}
                aria-controls={rows.map((_, i) => id + '-' + i).join(' ')} onClick={() => toggle(group.name)}>
                {group.name}<span>{rows.length} 项 · {expanded ? '收起' : '展开'}</span>
              </button>
            </th></tr>
            {rows.map((row, i) => <tr key={row.label} hidden={!expanded} id={id + '-' + i}>
              <th scope="row">{row.label}</th>
              {row.values.map((value, col) =>
                <td key={plans[col]} data-recommended={plans[col] === '工作室'}>{value}</td>)}
            </tr>)}
          </tbody>
        })}
      </table>
    </div>
  </section>
}

const folders = [
  { name: '文字稿', leaves: ['序言', '港口访谈', '后记'] },
  { name: '图版', leaves: ['航线图', '灯塔照片'] },
]
const allLeaves = folders.flatMap(folder => folder.leaves)

export function TreeCheckboxSelector() {
  const prefix = useId()
  const { open, toggle } = useDisclosureList(folders.map(f => f.name))
  const [selected, setSelected] = useState<string[]>([])
  function checkbox(name: string, leaves: string[]) {
    const count = leaves.filter(leaf => selected.includes(leaf)).length
    const checked = count === leaves.length
    const mixed = count > 0 && !checked
    return <label>
      <input type="checkbox" checked={checked} aria-checked={mixed ? 'mixed' : checked}
        ref={input => { if (input) input.indeterminate = mixed }}
        onChange={() => setSelected(allLeaves.filter(leaf => leaves.includes(leaf) ? !checked : selected.includes(leaf)))} />
      {name}
    </label>
  }

  return <section className="w8d" aria-label="稿件级联选择">
    <div className="w8d-row">
      {checkbox('全部稿件', allLeaves)}
      <strong>{selected.length} / {allLeaves.length}</strong>
    </div>
    <ul className="w8d-tree">
      {folders.map((folder, index) => {
        const expanded = open.includes(folder.name)
        return <li key={folder.name}>
          <div className="w8d-row">
            {checkbox(folder.name, folder.leaves)}
            <button type="button" aria-label={(expanded ? '收起' : '展开') + folder.name}
              aria-expanded={expanded} aria-controls={prefix + index} onClick={() => toggle(folder.name)}>
              {expanded ? '收起' : '展开'}
            </button>
          </div>
          <ul hidden={!expanded} id={prefix + index}>
            {folder.leaves.map(leaf => <li key={leaf}>{checkbox(leaf, [leaf])}</li>)}
          </ul>
        </li>
      })}
    </ul>
    <output aria-live="polite">已选 {selected.length} 项 · {selected.join('、') || '暂无稿件'}</output>
  </section>
}
