import { useEffect, useRef, useState } from 'react'

const messages = [
  { level: 'INFO', message: '导入书目完成' },
  { level: 'WARN', message: '封面图分辨率偏低' },
  { level: 'INFO', message: '生成试读页' },
  { level: 'ERROR', message: '封面图上传超时' },
  { level: 'INFO', message: '重试上传成功' },
  { level: 'WARN', message: '缓存空间不足' },
] as const

function entry(sequence: number) {
  const { level, message } = messages[sequence % messages.length]
  const number = String(sequence + 1).padStart(4, '0')
  return { sequence, number, level, message, line: [number, level, message].join(' ') }
}

export function LogStreamViewer() {
  const [paused, setPaused] = useState(false)
  const [logs, setLogs] = useState(() => messages.map((_, i) => entry(i)))
  const [level, setLevel] = useState('全部')
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const viewport = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const visible = logs.filter(log => (level === '全部' || log.level === level)
    && log.line.toLowerCase().includes(query.trim().toLowerCase()))

  useEffect(() => {
    if (paused) return
    const timer = setInterval(() => {
      setLogs(rows => [...rows.slice(-59), entry(rows[rows.length - 1].sequence + 1)])
    }, 2000)
    return () => clearInterval(timer)
  }, [paused])

  // 浏览旧行时不抢回滚动位置。直接定位，不使用滚动动画。
  useEffect(() => {
    const box = viewport.current
    if (box && follow.current) box.scrollTop = box.scrollHeight
  }, [logs, level, query])

  async function copyVisible() {
    try {
      await navigator.clipboard.writeText(visible.map(log => log.line).join('\n'))
      setNotice('已复制 ' + visible.length + ' 条')
    } catch {
      setNotice('无法访问剪贴板，请选中日志手动复制')
    }
  }

  return <section className="w8d" aria-label="发布日志流">
    <div className="w8d-row">
      <strong>发布队列 · {paused ? '已暂停' : '接收中'}</strong>
      <div className="w8d-group">
        <button type="button" onClick={() => setPaused(v => !v)}>{paused ? '恢复追加' : '暂停追加'}</button>
        <button type="button" onClick={copyVisible} disabled={!visible.length}>复制结果</button>
      </div>
    </div>
    <div className="w8d-group">
      <select aria-label="日志级别" value={level} onChange={e => {
        setLevel(e.currentTarget.value)
        setNotice('')
      }}>
        {['全部', 'INFO', 'WARN', 'ERROR'].map(s => <option key={s}>{s}</option>)}
      </select>
      <input type="search" aria-label="搜索日志" placeholder="输入关键词" value={query} onChange={e => {
        setQuery(e.currentTarget.value)
        setNotice('')
      }} />
    </div>
    <div className="w8d-log" role="log" aria-label="匹配的日志" aria-relevant="additions" tabIndex={0}
      ref={viewport} onScroll={e => {
        const box = e.currentTarget
        follow.current = box.scrollHeight - box.clientHeight - box.scrollTop <= 1
      }}>
      {visible.map(log => <div key={log.number}>
        <span>{log.number}</span>{' '}
        <b data-tone={log.level === 'ERROR' ? 'destructive' : log.level === 'WARN' ? 'warning' : 'info'}>{log.level}</b>
        {' '}{log.message}
      </div>)}
      {!visible.length && <p>没有匹配的日志</p>}
    </div>
    <div className="w8d-row">
      <small>匹配 {visible.length} / {logs.length} 条 · 保留最近 60 条</small>
      <output aria-live="polite">{notice}</output>
    </div>
  </section>
}
