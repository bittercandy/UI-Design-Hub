/**
 * 自由主题合成器（TASK-149，?view=synthesizer）。
 * 外壳只读 Showroom 语义 Token；合成出的变量只挂在预览容器的内联 style 上，不污染主外壳。
 * 色板、滑轨与对比度样例的颜色由合成引擎运行时算出，源码中不写色值。
 */
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Check, Copy, Dices } from 'lucide-react'
import { cn } from '../lib/cn'
import {
  buildCliCommand, CHROMAS, DEFAULT_INTENT, DENSITIES, MODES, RADII, SURFACE_TONES, synthesizeTheme, TYPOGRAPHIES,
  type Chroma, type ContrastAuditRow, type SurfaceTone, type SynthesizedTheme, type ThemeConfig, type ThemeDensity,
  type ThemeMode, type ThemeRadius, type Typography,
} from '../lib/synthesize-theme'
import { Segmented } from './controls'
import { copyText } from './state'
import './ThemeSynthesizerView.css'

export type SynthControls = Omit<ThemeConfig, 'maxShowpiece'>
export const DEFAULT_CONTROLS: SynthControls = {
  hue: 220, chroma: 'balanced', mode: 'light', surfaceTone: 'pure',
  density: 'comfortable', radius: 'balanced', typography: 'modern-sans', intent: '',
}

export const HUE_PICKS = [
  { hue: 3, label: '朱红' }, { hue: 24, label: '橙' }, { hue: 42, label: '琥珀' }, { hue: 148, label: '松绿' },
  { hue: 180, label: '青' }, { hue: 220, label: '蓝' }, { hue: 252, label: '靛' }, { hue: 290, label: '紫' }, { hue: 336, label: '玫红' },
]
export const INSPIRATIONS = [
  '让访客一眼找到预约入口', '值班员先看到异常订单', '读者安静读完一篇长文',
  '新成员十分钟完成首次部署', '店主收工前核对当天流水', '研究者对比两组实验结果',
]

const CHROMA_LABEL: Record<Chroma, string> = { muted: '克制', balanced: '适中', vivid: '鲜明' }
const MODE_LABEL: Record<ThemeMode, string> = { light: '浅色', dark: '深色' }
const TONE_LABEL: Record<SurfaceTone, string> = {
  pure: '纯净', 'warm-paper': '暖纸', 'cool-slate': '冷石板', 'deep-charcoal': '炭灰', 'deep-navy': '海军蓝',
}
const DENSITY_LABEL: Record<ThemeDensity, string> = { compact: '紧凑', comfortable: '舒适', spacious: '宽松' }
const RADIUS_LABEL: Record<ThemeRadius, string> = { sharp: '直角', balanced: '适中', soft: '柔和' }
const TYPE_LABEL: Record<Typography, string> = {
  'modern-sans': '现代无衬线', 'editorial-serif': '编辑衬线', 'technical-mono': '技术等宽', 'display-brand': '品牌展示',
}
const PAIR_LABEL: Record<string, string> = {
  '--foreground': '正文与页面底', '--card-foreground': '正文与卡片', '--primary-foreground': '主按钮文字',
  '--muted-foreground': '辅助文字', '--secondary-foreground': '次按钮文字',
}

/** 意图留空时交给引擎用默认值 */
export function themeOf(controls: SynthControls) {
  const { intent, ...rest } = controls
  return synthesizeTheme(intent.trim() ? { ...rest, intent } : rest)
}

const pick = <T,>(list: readonly T[], random: () => number) => list[Math.floor(random() * list.length)]

/** 随机灵感：换一组视觉参数；保留当前明暗模式与用户亲手写的意图 */
export function randomInspiration(current: SynthControls, random: () => number = Math.random): SynthControls {
  const typed = current.intent.trim() && !INSPIRATIONS.includes(current.intent)
  return {
    mode: current.mode,
    hue: Math.floor(random() * 360),
    chroma: pick(CHROMAS, random),
    surfaceTone: pick(SURFACE_TONES, random),
    density: pick(DENSITIES, random),
    radius: pick(RADII, random),
    typography: pick(TYPOGRAPHIES, random),
    intent: typed ? current.intent : pick(INSPIRATIONS.filter(item => item !== current.intent), random),
  }
}

export function SynthesizerControls({ controls, onChange }: { controls: SynthControls; onChange: (patch: Partial<SynthControls>) => void }) {
  const { hue, chroma, mode, surfaceTone } = controls
  const primaryAt = (h: number) => synthesizeTheme({ hue: h, chroma }).tokens.light['--primary']
  const hueTrack = `linear-gradient(to right, ${Array.from({ length: 13 }, (_, i) => primaryAt(i * 30)).join(', ')})`
  return (
    <section className="synth-controls" aria-label="主题参数">
      <div className="synth-field">
        <label htmlFor="synth-hue" className="synth-label">主色相 <output htmlFor="synth-hue">{hue}°</output></label>
        <input id="synth-hue" className="synth-hue" type="range" min={0} max={360} step={1} value={hue}
          aria-label="主色相" style={{ backgroundImage: hueTrack }}
          onChange={e => onChange({ hue: Number(e.target.value) })} />
        <div className="synth-swatches" role="group" aria-label="精选色相">
          {HUE_PICKS.map(p => (
            <button key={p.hue} type="button" className="synth-swatch" aria-pressed={hue === p.hue}
              aria-label={`${p.label} ${p.hue}°`} title={`${p.label} ${p.hue}°`} onClick={() => onChange({ hue: p.hue })}>
              <span style={{ backgroundColor: primaryAt(p.hue) }} />
            </button>
          ))}
        </div>
      </div>

      <div className="synth-field">
        <p className="synth-label">色度</p>
        <Segmented label="色度" size="sm" value={chroma} onChange={v => onChange({ chroma: v })}
          options={CHROMAS.map(id => ({ id, label: CHROMA_LABEL[id], title: id }))} />
      </div>

      <div className="synth-field">
        <p className="synth-label">基底材质</p>
        <div className="synth-options" role="group" aria-label="基底材质">
          {SURFACE_TONES.map(tone => (
            <button key={tone} type="button" className="synth-option" aria-pressed={surfaceTone === tone} title={tone}
              onClick={() => onChange({ surfaceTone: tone })}>
              <span className="synth-chip" style={{ backgroundColor: synthesizeTheme({ surfaceTone: tone }).tokens[mode]['--border'] }} />
              {TONE_LABEL[tone]}
            </button>
          ))}
        </div>
      </div>

      <div className="synth-field">
        <p className="synth-label">明暗模式</p>
        <Segmented label="明暗模式" size="sm" value={mode} onChange={v => onChange({ mode: v })}
          options={MODES.map(id => ({ id, label: MODE_LABEL[id] }))} />
      </div>

      <div className="synth-field">
        <p className="synth-label">排版密度</p>
        <Segmented label="排版密度" size="sm" value={controls.density} onChange={v => onChange({ density: v })}
          options={DENSITIES.map(id => ({ id, label: DENSITY_LABEL[id], title: id }))} />
      </div>

      <div className="synth-field">
        <p className="synth-label">圆角</p>
        <Segmented label="圆角" size="sm" value={controls.radius} onChange={v => onChange({ radius: v })}
          options={RADII.map(id => ({ id, label: RADIUS_LABEL[id], title: id }))} />
      </div>

      <div className="synth-field">
        <p className="synth-label">字体气质</p>
        <div className="synth-options" role="group" aria-label="字体气质">
          {TYPOGRAPHIES.map(type => (
            <button key={type} type="button" className="synth-option" aria-pressed={controls.typography === type} title={type}
              onClick={() => onChange({ typography: type })}>
              {TYPE_LABEL[type]}
            </button>
          ))}
        </div>
      </div>

      <div className="synth-field">
        <label htmlFor="synth-intent" className="synth-label">页面意图</label>
        <input id="synth-intent" className="synth-input" type="text" value={controls.intent} placeholder={DEFAULT_INTENT}
          onChange={e => onChange({ intent: e.target.value })} />
        <button type="button" className="synth-action" onClick={() => onChange(randomInspiration(controls))}>
          <Dices className="size-4" aria-hidden />随机灵感
        </button>
      </div>
    </section>
  )
}

const TICKETS = [
  { title: '通勤车换链条', note: '链条拉长超过 0.75%，建议连飞轮一起换。', tag: '排队中', tone: 'info' },
  { title: '山地车前叉漏油', note: '油封还在路上，预计周四到货。', tag: '等配件', tone: 'warning' },
  { title: '童车辅助轮松动', note: '修好 32 天了，今天再打一次电话。', tag: '超期未取', tone: 'destructive' },
]

export function ThemePreview({ theme }: { theme: SynthesizedTheme }) {
  const { mode, typography } = theme.options
  return (
    <div className="synth-preview" aria-label="主题实时预览" role="region"
      style={{ ...theme.tokens[mode], colorScheme: mode } as CSSProperties}>
      <header className="synth-preview-bar">
        <p className="font-strong">山脚车行</p>
        <span className="synth-tag" data-tone="success">营业中</span>
      </header>
      <div className="synth-preview-hero">
        <h2 className={cn('synth-title', typography === 'display-brand' ? 'text-5xl' : 'text-3xl')}>周五前送来，周六骑走</h2>
        <p className="synth-lede">常规保养当天完成。需要换件时先打电话报价，你点头我们再动手。</p>
        <p className="synth-cta">
          <span className="synth-button" data-variant="primary">预约送修</span>
          <span className="synth-button">查看价目</span>
        </p>
      </div>
      <h3 className="synth-title text-xl">今天的工单</h3>
      <ul className="synth-cards">
        {TICKETS.map(t => (
          <li key={t.title} className="synth-card">
            <span className="synth-tag" data-tone={t.tone}>{t.tag}</span>
            <p className="font-strong">{t.title}</p>
            <p className="text-sm text-muted-foreground">{t.note}</p>
          </li>
        ))}
      </ul>
      <p className="synth-foot">周一休息。取车请带上收据或手机尾号。</p>
    </div>
  )
}

/** 向下取一位小数：徽标不会把差一点的比值显示成达标值 */
export const formatRatio = (ratio: number) => `${(Math.floor(ratio * 10) / 10).toFixed(1)}:1`
export const wcagLevel = (ratio: number) => (ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : '未达标')

export function ContrastBadges({ theme }: { theme: SynthesizedTheme }) {
  const { mode } = theme.options
  const tokens = theme.tokens[mode]
  return (
    <section className="synth-panel" aria-labelledby="synth-contrast-title">
      <h2 id="synth-contrast-title" className="synth-heading">WCAG 2.1 对比度（{MODE_LABEL[mode]}）</h2>
      <ul className="synth-badges">
        {theme.contrastAudit[mode].map((row: ContrastAuditRow) => (
          <li key={row.foreground} data-pair={`${row.foreground}/${row.background}`} title={`${row.foreground} / ${row.background}`}>
            <span className="synth-sample" aria-hidden style={{ color: tokens[row.foreground], backgroundColor: tokens[row.background] }}>Aa</span>
            <span className="min-w-0 flex-1 truncate">{PAIR_LABEL[row.foreground]}</span>
            <span className="font-numeric">{formatRatio(row.ratio)}</span>
            <span className="synth-level">{wcagLevel(row.ratio)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export const COPY_ACTIONS = [
  { id: 'css', label: '复制 tokens.css', text: (theme: SynthesizedTheme) => theme.tokensCss },
  { id: 'brief', label: '复制 4 行定调', text: (theme: SynthesizedTheme) => theme.preflightBrief.markdown },
  { id: 'cli', label: '复制 CLI 命令', text: (theme: SynthesizedTheme) => buildCliCommand(theme.options) },
] as const
export type CopyId = (typeof COPY_ACTIONS)[number]['id']
export interface CopyStatus { id: CopyId; text: string; ok: boolean }

export async function copyOutput(id: CopyId, theme: SynthesizedTheme): Promise<CopyStatus> {
  const text = COPY_ACTIONS.find(a => a.id === id)!.text(theme)
  return { id, text, ok: await copyText(text) }
}

export function ExportActions({ theme, status, onCopy }: { theme: SynthesizedTheme; status: CopyStatus | null; onCopy: (id: CopyId) => void }) {
  return (
    <section className="synth-panel" aria-labelledby="synth-brief-title">
      <h2 id="synth-brief-title" className="synth-heading">开工定调</h2>
      <div className="synth-brief">
        {theme.preflightBrief.lines.map(line => <p key={line}>{line}</p>)}
      </div>
      <div className="synth-copies">
        {COPY_ACTIONS.map(action => {
          // 参数变化后旧内容已过期，不再显示“已复制”
          const current = status?.id === action.id && status.text === action.text(theme) ? status : null
          return (
            <button key={action.id} type="button" className="synth-action" onClick={() => onCopy(action.id)}>
              {current?.ok ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              <span aria-live="polite">{current ? (current.ok ? '已复制' : '复制失败，请重试') : action.label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export default function ThemeSynthesizerView({ initial }: { initial?: Partial<SynthControls> }) {
  const [controls, setControls] = useState<SynthControls>(() => ({ ...DEFAULT_CONTROLS, ...initial }))
  const theme = useMemo(() => themeOf(controls), [controls])
  const [status, setStatus] = useState<CopyStatus | null>(null)
  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(null), 1800)
    return () => clearTimeout(timer)
  }, [status])
  return (
    <div className="synth">
      <div className="synth-bench">
        <SynthesizerControls controls={controls} onChange={patch => setControls(c => ({ ...c, ...patch }))} />
        <div className="synth-stage">
          <ThemePreview theme={theme} />
          <div className="synth-results">
            <ContrastBadges theme={theme} />
            <ExportActions theme={theme} status={status} onCopy={id => { void copyOutput(id, theme).then(setStatus) }} />
          </div>
        </div>
      </div>
    </div>
  )
}
