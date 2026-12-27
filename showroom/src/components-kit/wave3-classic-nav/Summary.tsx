import { useId, useRef, useState } from 'react'
import { Copy, TrendingUp } from 'lucide-react'
import { Choices } from './Choices'

export function EmptyState() {
  const [view, setView] = useState<'empty' | 'draft' | 'all'>('empty')
  return <div className="w3-nav">
    <div className="w3-card w3-empty">
      <div role="status">
        {view === 'empty' ? <>
          <svg viewBox="0 0 128 88" role="img" aria-label="空文件夹与放大镜"
            fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round">
            <path d="M15 65V21q0-5 5-5h26l10 10h40q5 0 5 5v34Z" fill="var(--muted)" />
            <path d="M10 36h96l-9 35H19Z" fill="var(--card)" />
            <circle cx="88" cy="53" r="17" fill="var(--accent)" />
            <path d="m100 65 14 14M81 53h14M60 13l4-9m6 15 10-7" />
          </svg>
          <strong>没有找到「春季专访」</strong>
          <p>试试其他关键词，或从空白稿件开始。</p>
        </> : view === 'draft' ? <><strong>春季专访</strong><p>新建草稿 · 等待撰写</p></>
          : <><strong>全部稿件 · 2 篇</strong><p>海岸线纪行 · 灯塔守望者</p></>}
      </div>
      <div className="w3-row">
        <button type="button" className="w3-primary"
          onClick={() => setView(view === 'draft' ? 'empty' : 'draft')}>
          {view === 'draft' ? '放弃草稿' : '新建稿件'}
        </button>
        <button type="button" onClick={() => setView(view === 'all' ? 'empty' : 'all')}>
          {view === 'all' ? '恢复筛选' : '重置筛选'}
        </button>
      </div>
    </div>
  </div>
}

const shapes = ['文章', '表格', '卡片'] as const
export function SkeletonPack() {
  const [shape, setShape] = useState<typeof shapes[number]>('文章')
  return <div className="w3-nav">
    <div className="w3-row">
      <Choices label="骨架形态" options={shapes} value={shape} onChange={setShape} />
      <output>正在加载{shape}…</output>
    </div>
    <div className="w3-card" aria-busy="true" aria-label={shape + '预览'} role="group">
      <div className="w3-skeleton" aria-hidden="true" data-shape={shape}>
        {shape === '文章' ? <><i /><i /><i /><i /></> :
          shape === '表格' ? Array.from({ length: 5 }, (_, i) => <div key={i}><i /><i /><i /></div>) :
            [1, 2, 3].map(i => <div key={i}><i /><i /><i /></div>)}
      </div>
    </div>
  </div>
}

const densities = ['宽松', '紧凑'] as const
const readings = [['本月', 12600], ['去年同期', 11200]] as const
const current = readings[0][1]
const growth = (current / readings[1][1] - 1) * 100

export function MetricStatCard() {
  const [density, setDensity] = useState<typeof densities[number]>('宽松')
  return <div className="w3-nav">
    <div className="w3-card w3-metric" data-density={density}>
      <div className="w3-row">
        <strong>月度订阅人数</strong>
        <Choices label="指标密度" options={densities} value={density} onChange={setDensity} />
      </div>
      <div className="w3-row">
        <b>{current.toLocaleString('zh-CN')}</b>
        <span className="w3-gain"><TrendingUp aria-hidden="true" />同比 +{growth.toFixed(1)}%</span>
      </div>
      {readings.map(([label, count]) => <div className="w3-reading" key={label}>
        <span>{label}</span>
        <span aria-hidden="true"><i style={{ width: count / current * 100 + '%' }} /></span>
        <span>{count.toLocaleString('zh-CN')}</span>
      </div>)}
    </div>
  </div>
}

const columns = ['单列', '双列'] as const
const fields = [
  ['刊号', 'COAST-026'], ['负责人', '林一'], ['发行日', '2026-04-18'], ['版次', '第 3 版'],
  ['编者按', '沿海岸线向北，记录三座灯塔与守塔人的日常。从清晨第一班渡船到夜航信号亮起，用十二组影像讲述港湾的变迁。'],
]

export async function copyField(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

export function DescriptionList() {
  const [layout, setLayout] = useState<typeof columns[number]>('双列')
  const [expanded, setExpanded] = useState(false)
  const [notice, setNotice] = useState('')
  const request = useRef(0)
  const note = useId()
  async function copy(label: string, value: string) {
    const seq = ++request.current
    const ok = await copyField(value)
    if (seq !== request.current) return
    if (!ok && value.length > 24) setExpanded(true)
    setNotice(label + (ok ? '已复制' : '复制失败，请手动选择文本'))
  }
  return <div className="w3-nav">
    <div className="w3-row">
      <Choices label="详情布局" options={columns} value={layout} onChange={setLayout} />
      <output>{notice}</output>
    </div>
    <dl className="w3-fields" data-columns={layout}>
      {fields.map(([label, value]) => {
        const long = value.length > 24
        return <div key={label}>
          <dt>{label}</dt>
          <dd>
            <span id={long ? note : undefined}>{long && !expanded ? value.slice(0, 24) + '…' : value}</span>
            <button type="button" aria-label={'复制' + label} onClick={() => copy(label, value)}>
              <Copy aria-hidden="true" />
            </button>
            {long && <button type="button" aria-expanded={expanded} aria-controls={note}
              onClick={() => setExpanded(!expanded)}>{expanded ? '收起' : '展开全文'}</button>}
          </dd>
        </div>
      })}
    </dl>
  </div>
}
