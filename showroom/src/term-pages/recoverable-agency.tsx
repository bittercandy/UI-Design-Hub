import { useEffect, useState } from 'react'
import { FileAudio, FolderOpen, Undo2 } from 'lucide-react'

const recordings = [
  ['REC_013.wav', '清晨渡口', '03:18'],
  ['街头收音_2.wav', '雨棚下', '02:44'],
  ['B008.wav', '列车离站', '05:20'],
  ['新录音 7.wav', '夜间虫鸣', '01:52']
]

export default function RecoverableAgency() {
  const [names, setNames] = useState(() => recordings.map(r => r[0]))
  const [before, setBefore] = useState<string[] | null>(null)
  const [notice, setNotice] = useState('文件尚未更名')
  const changed = names.filter((name, i) => before && name !== before[i]).length
  function undo() {
    if (!before) return
    setNames(before)
    setBefore(null)
    setNotice('已撤销整批修改')
  }

  useEffect(() => {
    if (!before) return
    function shortcut(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable]')) return
      e.preventDefault()
      undo()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [before])

  function apply() {
    setBefore([...names])
    setNames(recordings.map(([, label], i) => `0${i + 1}_${label}.wav`))
    setNotice('已保存快照并完成重命名')
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-6 bg-background px-4 pb-8 text-foreground sm:px-8 lg:gap-9 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-5">
        <div className="flex items-center gap-3 font-heading font-strong tracking-tight">
          <FolderOpen className="size-6 text-primary" aria-hidden />田野录音 / 整理助手
        </div>
        <span className="font-mono text-sm text-muted-foreground">本地模拟 · AGENT / 06</span>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-heading text-3xl font-strong tracking-tight sm:text-4xl">给环境录音重新命名</h1>
          <p className="mt-2 leading-relaxed text-muted-foreground">助理将按录制顺序加上序号和场景名。可以单独还原，也能用 Ctrl 或 ⌘ + Z 整批撤销。</p>
        </div>
        <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2 font-strong text-primary-foreground hover:opacity-90 disabled:opacity-50" disabled={!!changed} onClick={apply}>批量重命名</button>
      </div>
      <section className="flex-1">
        <div className="flex items-center justify-between gap-3 pb-4 text-sm text-muted-foreground">
          <h2>采样库 / 四月 · {names.length} 段录音</h2><span>已修改 {changed} 项</span>
        </div>
        <ul className="divide-y divide-border border-y border-border">
          {names.map((name, i) => {
            const dirty = before && name !== before[i]
            return (
              <li key={recordings[i][0]} className={`flex flex-wrap items-center gap-4 px-4 py-6 ${dirty ? 'bg-primary/10' : ''}`}>
                <FileAudio className="size-7 text-primary" />
                <div className="min-w-0 flex-1 wrap-anywhere">
                  <p className="text-lg font-strong">{name}</p>
                  {dirty ? <del className="text-sm text-muted-foreground">{before[i]}</del> : <p className="text-sm text-muted-foreground">{recordings[i][1]}</p>}
                </div>
                <span className="font-mono text-sm">{recordings[i][2]}</span>
                <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={!dirty} aria-label={`还原 ${name}`} onClick={() => {
                  if (!before) return
                  setNames(names.map((v, j) => i === j ? before[i] : v))
                  if (changed === 1) setBefore(null)
                  setNotice(`已还原 ${before[i]}`)
                }}>还原</button>
              </li>
            )
          })}
        </ul>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5 text-sm">
        <span role="status">{notice}</span>
        <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm hover:bg-accent disabled:opacity-50" disabled={!changed} onClick={undo}><Undo2 size={16} />撤销全部</button>
      </footer>
    </main>
  )
}
