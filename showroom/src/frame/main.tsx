import { StrictMode, useEffect, useState, type JSX } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/index.css'
import Dashboard from '../samples/Dashboard'
import FormSample from '../samples/Form'
import Reading from '../samples/Reading'
import Bento from '../samples/Bento'
import Mobile from '../samples/Mobile'
import Datawall from '../samples/Datawall'
import States from '../samples/States'
import { applyTheme, type FromFrame, type ToFrame } from '../lib/protocol'
import { decodeState, PAGES, type Page } from '../lib/url'

const SAMPLES: Record<Page, () => JSX.Element> = {
  dashboard: Dashboard,
  states: States,
  form: FormSample,
  reading: Reading,
  bento: Bento,
  mobile: Mobile,
  datawall: Datawall
}

// 首帧前同步写入主题属性，避免闪烁；iframe 地址本身即可独立复现
const initial = decodeState(location.search)
const pageParam = new URLSearchParams(location.search).get('page')
applyTheme(document.documentElement, initial.look.dims, initial.mode)

const post = (msg: FromFrame) => { if (window.parent !== window) window.parent.postMessage(msg, location.origin) }

let syncing = false
function Frame() {
  const [page, setPage] = useState<Page>(PAGES.find(p => p === pageParam) ?? 'dashboard')
  useEffect(() => {
    const onMessage = (e: MessageEvent<ToFrame>) => {
      if (e.origin !== location.origin || !e.data || typeof e.data !== 'object') return
      if (e.data.type === 'hub:theme') {
        const t0 = performance.now()
        applyTheme(document.documentElement, e.data.dims, e.data.mode)
        // 强制一次样式重算 + 布局，测量“只改属性”的真实换肤成本（不受后台标签页 rAF 节流影响）
        void document.body.offsetHeight
        post({ type: 'hub:applied', ms: performance.now() - t0 })
        setPage(e.data.page)
      } else if (e.data.type === 'hub:scrollTo') {
        const max = document.documentElement.scrollHeight - innerHeight
        syncing = true
        scrollTo({ top: e.data.ratio * max })
        setTimeout(() => { syncing = false }, 50)
      }
    }
    const onScroll = () => {
      if (syncing) return
      const max = document.documentElement.scrollHeight - innerHeight
      post({ type: 'hub:scroll', ratio: max > 0 ? scrollY / max : 0 })
    }
    // iframe 拿到焦点时，把外壳快捷键转发给父页面
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      if (['ArrowLeft', 'ArrowRight', 'd', 'D', 'v', 'V', 'b', 'B', 'c', 'C', 'e', 'E', 'r', 'R', 'l', 'L'].includes(e.key)) {
        post({ type: 'hub:key', key: e.key, shift: e.shiftKey })
      }
    }
    addEventListener('message', onMessage)
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('keydown', onKey)
    post({ type: 'hub:ready' })
    return () => { removeEventListener('message', onMessage); removeEventListener('scroll', onScroll); removeEventListener('keydown', onKey) }
  }, [])
  const Sample = SAMPLES[page]
  return <Sample />
}

createRoot(document.getElementById('root')!).render(<StrictMode><Frame /></StrictMode>)
