import { useRef, useState } from 'react'
import { CircleAlert, CircleCheck, Info, Star, TriangleAlert, X } from 'lucide-react'

const tones = {
  success: { name: '成功', message: '修改已保存', icon: CircleCheck },
  warning: { name: '警告', message: '工作区容量仅剩 10%', icon: TriangleAlert },
  error: { name: '错误', message: '上传失败，请重试', icon: CircleAlert },
  info: { name: '信息', message: '收到一条新评论', icon: Info },
}
type Tone = keyof typeof tones
type Notice = { id: number; tone: Tone }

export function ToastStackPreview() {
  const next = useRef(1)
  const [notices, setNotices] = useState<Notice[]>([{ id: 0, tone: 'info' }])
  return <div className="w7u">
    <div role="group" aria-label="添加通知" className="w7u-row">
      {(Object.keys(tones) as Tone[]).map(tone => {
        const { name, icon: Icon } = tones[tone]
        return <button type="button" key={tone} data-tone={tone} onClick={() => {
          const notice = { id: next.current++, tone }
          setNotices(list => [notice, ...list])
        }}><Icon size="1em" aria-hidden />{name}</button>
      })}
    </div>
    <div className="w7u-row">
      <span role="status">{notices.length ? notices.length + ' 条通知' : '暂无通知'}</span>
      <button type="button" className="w7u-end" disabled={!notices.length}
        onClick={() => setNotices([])}>全部清空</button>
    </div>
    <ul className="w7u-stack" aria-label="通知列表" aria-live="polite" aria-relevant="additions">
      {notices.map(({ id, tone }) => {
        const { name, message, icon: Icon } = tones[tone]
        return <li className="w7u-row" key={id} data-tone={tone}>
          <Icon size="1.2em" aria-hidden /><strong>{name}</strong><span>{message}</span>
          <button type="button" className="w7u-end" aria-label={'关闭' + name + '通知 ' + (id + 1)}
            onClick={() => setNotices(list => list.filter(item => item.id !== id))}>
            <X size="1em" aria-hidden />
          </button>
        </li>
      })}
    </ul>
  </div>
}

const reviews = [
  { stars: 5, text: '纸张厚实，水彩没有透到背面。' },
  { stars: 5, text: '摊平书写很舒服。' },
  { stars: 5, text: '口袋大小，通勤随身带。' },
  { stars: 5, text: '封面手感很好。' },
  { stars: 5, text: '钢笔写起来很顺。' },
  { stars: 4, text: '点阵清晰，页数略少。' },
  { stars: 4, text: '装订牢固，想要更多配色。' },
  { stars: 3, text: '纸色比照片偏暖。' },
  { stars: 2, text: '松紧带有些松。' },
  { stars: 1, text: '收到时封面有折痕。' },
]
const average = reviews.reduce((sum, entry) => sum + entry.stars, 0) / reviews.length

export function RatingDistributionCard() {
  const [stars, setStars] = useState(0)
  const shown = reviews.filter(item => !stars || stars === item.stars)
  return <div className="w7u">
    <div className="w7u-row">
      <Star aria-hidden size="1.4em" /><strong className="w7u-score">{average.toFixed(1)}</strong>
      <span className="w7u-note">满分 5 星 · {reviews.length} 条评价</span>
      <button type="button" className="w7u-end" aria-pressed={!stars} onClick={() => setStars(0)}>全部</button>
    </div>
    <div role="group" aria-label="按星级筛选">
      {[5, 4, 3, 2, 1].map(level => {
        const count = reviews.filter(item => item.stars === level).length
        const percent = Math.round(count / reviews.length * 100)
        return <button type="button" className="w7u-rating" key={level} aria-pressed={level === stars}
          aria-label={level + ' 星，' + count + ' 条，占 ' + percent + '%'}
          onClick={() => setStars(level === stars ? 0 : level)}>
          <span>{level} 星</span>
          <span className="w7u-track"><span style={{ width: percent + '%' }} /></span>
          <span>{percent}%</span>
        </button>
      })}
    </div>
    <span role="status">{stars ? stars + ' 星' : '全部'} · {shown.length} 条评价</span>
    <ul aria-label="评价" className="w7u-stack">
      {shown.map(item => <li key={item.text} className="w7u-row w7u-line">
        <strong>{item.stars} 星</strong>{item.text}
      </li>)}
    </ul>
  </div>
}
