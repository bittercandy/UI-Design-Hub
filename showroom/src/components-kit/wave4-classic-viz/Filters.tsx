import { useState } from 'react'

const milestones = [
  { name: '立项', detail: '已确认选题范围，交付采访提纲与拍摄清单。' },
  { name: '采编', detail: '已收齐 6 篇稿件与 24 张原图。' },
  { name: '校对', detail: '逐项核对图注和引用来源，交付签字校样。' },
  { name: '出版', detail: '校样通过后，交付印刷文件与电子刊。' },
]
const current = 2
const stage = (index: number) => index < current ? '已完成' : index === current ? '进行中' : '待开始'

export function StepTimelineHorizontal() {
  const [active, setActive] = useState(current)
  return <section className="w4-viz" aria-label="出版里程碑">
    <div className="v-row"><strong>冬季刊交付</strong><small>已完成 {current} / {milestones.length}</small></div>
    <ol className="v-steps">
      {milestones.map(({ name }, i) => <li key={name} data-stage={stage(i)}>
        <button type="button" aria-current={i === current ? 'step' : undefined}
          aria-pressed={active === i} onClick={() => setActive(i)}>
          <b aria-hidden="true">{i < current ? '✓' : i + 1}</b>
          <strong>{name}</strong><span>{stage(i)}</span>
        </button>
      </li>)}
    </ol>
    <output>{milestones[active].name} · {milestones[active].detail}</output>
  </section>
}

const stories = [
  { name: '凌晨四点的渔市', tags: ['纪实', '海岸', '人物'] },
  { name: '灯塔守望者', tags: ['人物', '海岸', '访谈'] },
  { name: '旧站台的夏天', tags: ['纪实', '城市'] },
  { name: '潮间带观察', tags: ['纪实', '海岸', '自然'] },
  { name: '街角照相馆', tags: ['纪实', '人物', '城市'] },
]
const cloud = [...new Set(stories.flatMap(story => story.tags))]
  .map(tag => ({ tag, count: stories.filter(story => story.tags.includes(tag)).length }))
  .sort((a, b) => b.count - a.count)

export function TagCloudFilter() {
  const [selected, setSelected] = useState<string[]>([])
  const matches = stories.filter(story => selected.every(tag => story.tags.includes(tag)))
  return <section className="w4-viz" aria-label="按标签筛选稿件">
    <div className="v-row"><strong>主题标签</strong>
      <button type="button" disabled={!selected.length} onClick={() => setSelected([])}>清空筛选</button>
    </div>
    <div className="v-group" role="group" aria-label="同时包含所选标签">
      {cloud.map(({ tag, count }) => <button key={tag} type="button" data-weight={count}
        aria-pressed={selected.includes(tag)} onClick={() => setSelected(prev =>
          prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag])}>
        {tag}<span>{count}</span>
      </button>)}
    </div>
    <output>同时匹配 {selected.length} 个标签 · {matches.length} 篇</output>
    <ul>{matches.map(story => <li className="v-row" key={story.name}>
      <span>{story.name}</span><small>{story.tags.join(' / ')}</small>
    </li>)}</ul>
    {!matches.length && <p>没有同时包含这些标签的稿件，请减少筛选条件。</p>}
  </section>
}
