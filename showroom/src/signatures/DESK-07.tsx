import { useMemo, useState } from 'react'
import {
  ChevronLeft, ChevronRight, Clock, Cloud, Download, File, FileCode, FileImage, FileText, Folder,
  HardDrive, LayoutGrid, List, Monitor, Search, Star, Tag
} from 'lucide-react'
import { Input } from '../components/ui/form'
import { cn } from '../lib/cn'

type Kind = 'folder' | 'image' | 'doc' | 'code' | 'archive'
interface Entry { name: string; kind: Kind; size: number; modified: string; tag?: 'tag-a' | 'tag-b' }

const FS: Record<string, Entry[]> = {
  '~/项目': [
    { name: '品牌手册 2027', kind: 'folder', size: 0, modified: '今天 10:24', tag: 'tag-a' },
    { name: 'tauri-app', kind: 'folder', size: 0, modified: '昨天 21:08' },
    { name: '季度复盘.pages', kind: 'doc', size: 2_410_000, modified: '12月12日' },
    { name: '首页主视觉.png', kind: 'image', size: 8_920_000, modified: '12月10日', tag: 'tag-b' },
    { name: 'release-v1.4.0.zip', kind: 'archive', size: 184_300_000, modified: '12月03日' }
  ],
  '~/项目/品牌手册 2027': [
    { name: '标志规范.pdf', kind: 'doc', size: 14_200_000, modified: '今天 10:24' },
    { name: '色彩样张.png', kind: 'image', size: 3_100_000, modified: '今天 09:51' },
    { name: '字体授权.txt', kind: 'doc', size: 4_200, modified: '12月11日' }
  ],
  '~/项目/tauri-app': [
    { name: 'src-tauri', kind: 'folder', size: 0, modified: '昨天 21:08' },
    { name: 'main.ts', kind: 'code', size: 6_800, modified: '昨天 21:02' },
    { name: 'tauri.conf.json', kind: 'code', size: 2_100, modified: '昨天 20:47' }
  ],
  '~/项目/tauri-app/src-tauri': [
    { name: 'main.rs', kind: 'code', size: 3_400, modified: '昨天 21:08' },
    { name: 'Cargo.toml', kind: 'code', size: 900, modified: '12月14日' }
  ]
}

const SIDEBAR = [
  { group: '个人收藏', items: [{ icon: Star, label: '项目', path: '~/项目' }, { icon: Download, label: '下载', path: '' }, { icon: Clock, label: '最近使用', path: '' }] },
  { group: '位置', items: [{ icon: Monitor, label: 'MacBook', path: '' }, { icon: Cloud, label: 'iCloud 云盘', path: '' }, { icon: HardDrive, label: '外置 SSD', path: '' }] }
]

const kindIcon: Record<Kind, typeof File> = { folder: Folder, image: FileImage, doc: FileText, code: FileCode, archive: File }
const kindName: Record<Kind, string> = { folder: '文件夹', image: 'PNG 图像', doc: '文稿', code: '源代码', archive: 'ZIP 归档' }
const tagDot = { 'tag-a': 'bg-chart-1', 'tag-b': 'bg-chart-3' } as const

const fmtSize = (n: number) => (n === 0 ? '—' : n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1e3 ? `${(n / 1e3).toFixed(1)} KB` : `${n} 字节`)

export default function NativeFileManager() {
  const [history, setHistory] = useState(['~/项目'])
  const [idx, setIdx] = useState(0)
  const [sel, setSel] = useState<string | null>('首页主视觉.png')
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [q, setQ] = useState('')
  const path = history[idx]
  const entries = useMemo(() => (FS[path] ?? []).filter(e => !q || e.name.toLowerCase().includes(q.toLowerCase())), [path, q])
  const picked = entries.find(e => e.name === sel)

  const enter = (e: Entry) => {
    if (e.kind !== 'folder') return
    const next = `${path}/${e.name}`
    setHistory(h => [...h.slice(0, idx + 1), next])
    setIdx(i => i + 1)
    setSel(null)
  }
  const crumbs = path.split('/')

  return (
    <div className="mx-auto w-full max-w-[1680px] bg-background p-3 text-foreground lg:p-6">
      <div className="sr-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
          <div className="mr-2 flex gap-1.5" aria-hidden>
            <span className="size-3 rounded-full bg-destructive" /><span className="size-3 rounded-full bg-warning" /><span className="size-3 rounded-full bg-success" />
          </div>
          <button type="button" aria-label="后退" disabled={idx === 0} onClick={() => { setIdx(i => i - 1); setSel(null) }} className="rounded-md p-1 hover:bg-muted disabled:opacity-40"><ChevronLeft className="size-4" aria-hidden /></button>
          <button type="button" aria-label="前进" disabled={idx === history.length - 1} onClick={() => { setIdx(i => i + 1); setSel(null) }} className="rounded-md p-1 hover:bg-muted disabled:opacity-40"><ChevronRight className="size-4" aria-hidden /></button>
          <nav className="flex min-w-0 items-center gap-1 text-sm" aria-label="路径">
            {crumbs.map((c, i) => (
              <span key={i} className="flex items-center gap-1 truncate">
                {i > 0 && <ChevronRight className="size-3 text-muted-foreground" aria-hidden />}
                <span className={cn(i === crumbs.length - 1 ? 'font-strong' : 'text-muted-foreground')}>{c === '~' ? '个人' : c}</span>
              </span>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <div className="sr-well flex p-0.5">
              {([['list', List], ['grid', LayoutGrid]] as const).map(([k, Icon]) => (
                <button key={k} type="button" aria-label={k === 'list' ? '列表视图' : '图标视图'} aria-pressed={view === k} onClick={() => setView(k)}
                  className={cn('rounded-sm px-2 py-0.5', view === k ? 'bg-card text-foreground' : 'text-muted-foreground')}><Icon className="size-4" aria-hidden /></button>
              ))}
            </div>
            <div className="relative w-40 sm:w-52">
              <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={q} onChange={e => setQ(e.target.value)} placeholder="搜索" className="h-control-sm pl-7" aria-label="搜索文件" />
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)_280px]">
          <aside className="sr-sidebar hidden flex-col gap-4 p-3 md:flex">
            {SIDEBAR.map(g => (
              <div key={g.group}>
                <div className="mb-1 px-2 text-xs font-strong text-muted-foreground">{g.group}</div>
                {g.items.map(it => (
                  <button key={it.label} type="button" onClick={() => { if (it.path) { setHistory([it.path]); setIdx(0); setSel(null) } }}
                    className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1 text-sm', it.path && path.startsWith(it.path) ? 'bg-sidebar-primary text-sidebar-primary-foreground' : 'hover:bg-sidebar-accent')}>
                    <it.icon className="size-4" aria-hidden />{it.label}
                  </button>
                ))}
              </div>
            ))}
            <div>
              <div className="mb-1 px-2 text-xs font-strong text-muted-foreground">标签</div>
              {[['bg-chart-1', '进行中'], ['bg-chart-3', '待交付']].map(([c, l]) => (
                <div key={l} className="flex items-center gap-2 px-2 py-1 text-sm"><span className={cn('size-2.5 rounded-full', c)} />{l}</div>
              ))}
            </div>
            <div className="mt-auto px-2">
              <div className="mb-1 flex justify-between text-xs"><span>Macintosh HD</span><span className="sr-num text-muted-foreground">412 / 994 GB</span></div>
              <div className="sr-well flex h-2 overflow-hidden p-0">
                <span className="bg-chart-1" style={{ width: '22%' }} /><span className="bg-chart-2" style={{ width: '12%' }} /><span className="bg-chart-4" style={{ width: '7.5%' }} />
              </div>
              <div className="mt-1 flex gap-2 text-xs text-muted-foreground"><span>应用</span><span>文稿</span><span>系统</span></div>
            </div>
          </aside>

          <section className="min-w-0 p-2" onClick={() => setSel(null)}>
            {view === 'list' ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr className="border-b border-border"><th className="px-3 py-1.5 font-normal">名称</th><th className="px-3 py-1.5 font-normal">修改日期</th><th className="px-3 py-1.5 text-right font-normal">大小</th><th className="px-3 py-1.5 font-normal">种类</th></tr>
                  </thead>
                  <tbody>
                    {entries.map((e, i) => {
                      const Icon = kindIcon[e.kind]
                      return (
                        <tr key={e.name} onClick={ev => { ev.stopPropagation(); setSel(e.name) }} onDoubleClick={() => enter(e)}
                          className={cn('cursor-default select-none', sel === e.name ? 'bg-primary text-primary-foreground' : i % 2 ? 'bg-muted/50' : '')}>
                          <td className="flex items-center gap-2 rounded-l-md px-3 py-1">
                            <Icon className={cn('size-4', e.kind === 'folder' && sel !== e.name && 'text-primary')} aria-hidden />{e.name}
                            {e.tag && <span className={cn('size-2 rounded-full', tagDot[e.tag])} aria-hidden />}
                          </td>
                          <td className={cn('px-3 py-1', sel !== e.name && 'text-muted-foreground')}>{e.modified}</td>
                          <td className={cn('px-3 py-1 text-right sr-num', sel !== e.name && 'text-muted-foreground')}>{fmtSize(e.size)}</td>
                          <td className={cn('rounded-r-md px-3 py-1', sel !== e.name && 'text-muted-foreground')}>{kindName[e.kind]}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 p-2 sm:grid-cols-4 lg:grid-cols-6">
                {entries.map(e => {
                  const Icon = kindIcon[e.kind]
                  return (
                    <button key={e.name} type="button" onClick={ev => { ev.stopPropagation(); setSel(e.name) }} onDoubleClick={() => enter(e)}
                      className="flex flex-col items-center gap-1 rounded-md p-2 text-center">
                      <span className={cn('rounded-md p-2', sel === e.name && 'bg-muted')}><Icon className={cn('size-10', e.kind === 'folder' ? 'text-primary' : 'text-muted-foreground')} aria-hidden /></span>
                      <span className={cn('line-clamp-2 rounded-sm px-1 text-xs', sel === e.name && 'bg-primary text-primary-foreground')}>{e.name}</span>
                    </button>
                  )
                })}
              </div>
            )}
            {entries.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">没有找到匹配的项目</p>}
            <p className="mt-2 px-3 text-xs text-muted-foreground">{entries.length} 项 · 双击文件夹进入</p>
          </section>

          <aside className="hidden border-l border-border p-4 xl:block" aria-label="简介">
            {picked ? (
              <>
                <div className="sr-well mb-4 grid aspect-square place-items-center">
                  {(() => { const Icon = kindIcon[picked.kind]; return <Icon className="size-16 text-muted-foreground" aria-hidden /> })()}
                </div>
                <div className="mb-3 break-all text-sm font-strong">{picked.name}</div>
                <dl className="grid grid-cols-[72px_1fr] gap-y-1.5 text-xs">
                  <dt className="text-muted-foreground">种类</dt><dd>{kindName[picked.kind]}</dd>
                  <dt className="text-muted-foreground">大小</dt><dd className="sr-num">{fmtSize(picked.size)}</dd>
                  <dt className="text-muted-foreground">位置</dt><dd className="break-all">{path}</dd>
                  <dt className="text-muted-foreground">修改</dt><dd>{picked.modified}</dd>
                  <dt className="text-muted-foreground">标签</dt><dd className="flex items-center gap-1"><Tag className="size-3" aria-hidden />{picked.tag === 'tag-a' ? '进行中' : picked.tag === 'tag-b' ? '待交付' : '无'}</dd>
                </dl>
              </>
            ) : (
              <p className="pt-10 text-center text-sm text-muted-foreground">选择一个项目以查看简介</p>
            )}
          </aside>
        </div>
      </div>
    </div>
  )
}
