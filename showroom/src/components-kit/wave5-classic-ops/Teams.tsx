import { useState, type ReactNode } from 'react'

type Team = { name: string, lead: string, staff: number, teams?: Team[] }
const org: Team = {
  name: '技术中心', lead: '林青', staff: 2, teams: [
    { name: '平台部', lead: '周舟', staff: 1, teams: [
      { name: '基础设施', lead: '许遇', staff: 8 },
      { name: '稳定性', lead: '叶舒', staff: 5 },
    ] },
    { name: '产品部', lead: '顾言', staff: 1, teams: [
      { name: '应用研发', lead: '方川', staff: 9 },
      { name: '体验设计', lead: '王乔', staff: 4 },
    ] },
  ],
}

function headcount(team: Team): number {
  return team.staff + (team.teams ?? []).reduce((sum, child) => sum + headcount(child), 0)
}

export function OrgChartTree() {
  const [open, setOpen] = useState(['技术中心', '平台部'])
  const [selection, select] = useState([org, org.teams![0]])
  const selected = selection[selection.length - 1]
  function branch(team: Team, ancestors: Team[]): ReactNode {
    const { name, lead, teams } = team
    const expanded = open.includes(name)
    const path = [...ancestors, team]
    return <li key={name}>
      <div className="ops-node">
        {teams && <button type="button" aria-label={name + '下属团队'} aria-expanded={expanded}
          onClick={() => {
            setOpen(expanded ? open.filter(n => n !== name) : [...open, name])
            if (expanded && selection.includes(team)) select(path)
          }}>{expanded ? '−' : '+'}</button>}
        <button type="button" aria-pressed={selected === team} onClick={() => select(path)}>
          <strong>{name}</strong><span>{lead}</span><span>{headcount(team)} 人</span>
        </button>
      </div>
      {teams && expanded && <ul>{teams.map(child => branch(child, path))}</ul>}
    </li>
  }
  return <section className="w5-ops" aria-label="组织架构">
    <div className="ops-row"><strong>汇报关系</strong><small>含下属团队 · 共 {headcount(org)} 人</small></div>
    <ul className="ops-tree">{branch(org, [])}</ul>
    <output>{selected.name} · 负责人 {selected.lead} · 直属 {selected.staff} 人 · 合计 {headcount(selected)} 人</output>
  </section>
}

const modules = ['发布', '监控', '账单', '审计']
const roles = ['管理员', '值班员', '观察员']
const initial = [[true, true, true, true], [true, true, false, false], [false, true, false, false]]

export function PermissionMatrix() {
  const [grants, setGrants] = useState(initial)
  const changes = grants.flatMap((row, i) => row.filter((value, j) => value !== initial[i][j]))
  // 行号或列号留空时，批量更新另一维的全部单元。
  function box(label: string, row?: number, column?: number) {
    const matches = (i: number, j: number) =>
      (row === undefined || row === i) && (column === undefined || column === j)
    const group = grants.flatMap((values, i) => values.filter((_, j) => matches(i, j)))
    const checked = group.every(Boolean)
    const mixed = !checked && group.some(Boolean)
    return <input type="checkbox" aria-label={label} checked={checked}
      aria-checked={mixed ? 'mixed' : checked}
      ref={node => { if (node) node.indeterminate = mixed }}
      onChange={() => setGrants(grants.map((values, i) =>
        values.map((v, j) => matches(i, j) ? !checked : v)))} />
  }
  return <section className="w5-ops" aria-label="角色权限矩阵">
    <div className="ops-row"><strong>模块访问权限</strong>
      <button type="button" disabled={!changes.length} onClick={() => setGrants(initial)}>撤销变更</button>
    </div>
    <table>
      <thead><tr><th scope="col">角色</th>{modules.map((name, j) =>
        <th key={name} scope="col"><label>{name}{box('全选' + name + '列', undefined, j)}</label></th>)}</tr></thead>
      <tbody>{roles.map((role, i) => <tr key={role}>
        <th scope="row"><label>{box('全选' + role + '行', i)}{role}</label></th>
        {modules.map((name, j) => <td key={name}>{box(role + ' · ' + name, i, j)}</td>)}
      </tr>)}</tbody>
    </table>
    <output>变更 {changes.length} 项 · 新增 {changes.filter(Boolean).length} · 撤销 {changes.filter(v => !v).length}</output>
  </section>
}
