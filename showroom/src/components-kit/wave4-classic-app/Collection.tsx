import { useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

const works = [
  { title: '潮汐手册', category: '图册', status: '已发布', date: '06/18' },
  { title: '海岸线', category: '海报', status: '待审核', date: '06/15' },
  { title: '灯塔来信', category: '图册', status: '待审核', date: '06/12' },
  { title: '沿岸漫步', category: '海报', status: '已发布', date: '06/09' },
  { title: '海上电台', category: '音频', status: '已发布', date: '06/05' },
]
const filters = [
  { key: 'category', label: '分类', options: ['全部分类', '图册', '海报', '音频'] },
  { key: 'status', label: '状态', options: ['全部状态', '已发布', '待审核'] },
  { key: 'sort', label: '排序', options: ['最新优先', '最早优先'] },
] as const
const defaults = { category: '', status: '', sort: '' }

export function FilterBar() {
  const [selected, setSelected] = useState({ ...defaults, category: '图册' })
  const active = filters.filter(({ key }) => selected[key])
  const results = works.filter(item => (!selected.category || item.category === selected.category)
    && (!selected.status || item.status === selected.status))
  if (selected.sort) results.reverse()

  return <div className="w4a">
    <div className="w4a-row">
      {filters.map(({ key, label, options }) =>
        <label key={key} className="w4a-field">{label}
          <select aria-label={label} value={selected[key]}
            onChange={e => setSelected({ ...selected, [key]: e.currentTarget.value })}>
            {options.map((option, i) => <option key={option} value={i ? option : ''}>{option}</option>)}
          </select>
        </label>)}
    </div>
    <div className="w4a-row">
      {active.map(({ key, label }) =>
        <button type="button" key={key} className="w4a-pill" aria-label={'移除' + label + '筛选 ' + selected[key]}
          onClick={() => setSelected({ ...selected, [key]: '' })}>
          {selected[key]}<X aria-hidden="true" />
        </button>)}
      <button type="button" disabled={!active.length} onClick={() => setSelected(defaults)}>清空全部</button>
      <span className="w4a-end" role="status" aria-live="polite">共 {results.length} 项</span>
    </div>
    <ul className="w4a-results">
      {results.map(item => <li className="w4a-row" key={item.title}>
        <strong>{item.title}</strong><span>{item.category}</span><span className="w4a-end">{item.status}</span>
        <span>{item.date}</span>
      </li>)}
    </ul>
    {!results.length && <span>暂无匹配作品，请调整筛选条件。</span>}
  </div>
}

const slides = [
  { title: '晨雾入湾', sun: 104, ridge: 'M0 42 90 83 198 53 272 86 400 30V160H0Z', shore: 'M0 86Q88 98 132 138Q239 71 400 82V160H0Z' },
  { title: '午后沙洲', sun: 296, ridge: 'M0 75Q132 10 260 102Q350 57 400 67V160H0Z', shore: 'M0 131Q94 56 209 107T400 92V160H0Z' },
  { title: '落日山脊', sun: 202, ridge: 'M0 92 68 35 170 92 269 58 318 83 400 48V160H0Z', shore: 'M0 122 106 78 217 139 353 84 400 101V160H0Z' },
]

export function CarouselSlider() {
  const [index, setIndex] = useState(0)
  const slide = slides[index]
  function move(delta: number) {
    setIndex(i => (i + delta + slides.length) % slides.length)
  }

  return <div className="w4a" role="region" aria-roledescription="轮播" aria-label="海岸画廊" tabIndex={0}
    onKeyDown={e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      e.preventDefault()
      e.stopPropagation()
      move(e.key === 'ArrowLeft' ? -1 : 1)
    }}>
    <div className="w4a-frame">
      <svg key={index} className="w4a-landscape" viewBox="0 0 400 160" role="img" aria-label={slide.title}>
        <circle cx={slide.sun} cy={index === 2 ? 76 : 46} r="29" />
        <path d={slide.ridge} />
        <path d={slide.shore} />
        <path d="M0 147Q135 112 236 144T400 120V160H0Z" />
      </svg>
    </div>
    <div className="w4a-row">
      <button type="button" aria-label="上一张" onClick={() => move(-1)}><ChevronLeft aria-hidden="true" /></button>
      <span role="status" aria-atomic="true">{index + 1} / {slides.length} · {slide.title}</span>
      <div role="group" className="w4a-end" aria-label="选择画面">
        {slides.map(({ title }, i) =>
          <button type="button" className="w4a-dot" key={title} aria-label={'第 ' + (i + 1) + ' 张 ' + title}
            aria-pressed={i === index} onClick={() => setIndex(i)} />)}
      </div>
      <button type="button" aria-label="下一张" onClick={() => move(1)}><ChevronRight aria-hidden="true" /></button>
    </div>
  </div>
}
