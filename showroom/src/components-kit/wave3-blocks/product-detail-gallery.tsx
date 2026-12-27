import { useId, useReducer } from 'react'
import { Check, ChevronLeft, ChevronRight, Heart, Minus, Plus, ShoppingBag, Star } from 'lucide-react'

export type GalleryImage = {
  id: string
  label: string
  caption: string
  angle: string
  surfaceTone: string
}

export type FinishId = 'fog' | 'sand' | 'ink'
export type EditionId = 'desk' | 'clamp' | 'wireless'

export const GALLERY_IMAGES: GalleryImage[] = [
  { id: 'front', label: '正面全貌', caption: '整块 CNC 阳极氧化铝灯臂与无眩光柔光漫射板', angle: '正视', surfaceTone: 'bg-surface-sunken' },
  { id: 'joint', label: '阻尼转轴', caption: '双轴不锈钢恒力铰链，单手悬停不回弹', angle: '细节', surfaceTone: 'bg-secondary' },
  { id: 'dial', label: '无级旋钮', caption: '2700K 至 5000K 色温与亮度一体微调刻度盘', angle: '交互', surfaceTone: 'bg-muted' },
  { id: 'scene', label: '桌面实景', caption: 'Ra98 显色指数，覆盖 120cm 宽工作桌面均匀照度', angle: '场景', surfaceTone: 'bg-card' }
]

export const FINISHES: { id: FinishId; label: string; swatchClass: string }[] = [
  { id: 'fog', label: '阳极雾灰', swatchClass: 'bg-muted-foreground' },
  { id: 'sand', label: '砂岩暖白', swatchClass: 'bg-secondary' },
  { id: 'ink', label: '曜石墨黑', swatchClass: 'bg-foreground' }
]

export const EDITIONS: { id: EditionId; label: string; spec: string; priceYuan: number; compareYuan: number; stock: number }[] = [
  { id: 'desk', label: '桌面底座款', spec: '配重防滑底座 · 12W', priceYuan: 699, compareYuan: 799, stock: 14 },
  { id: 'clamp', label: '桌沿夹持款', spec: '适配 15-60mm 桌板 · 省空间', priceYuan: 749, compareYuan: 849, stock: 3 },
  { id: 'wireless', label: '无线充底座款', spec: '集成 Qi2 15W 磁吸快充', priceYuan: 899, compareYuan: 999, stock: 0 }
]

export type ProductState = {
  imageIndex: number
  finish: FinishId
  edition: EditionId
  qty: number
  bagCount: number
  saved: boolean
  notice: string
}

export type ProductAction =
  | { type: 'image'; index: number }
  | { type: 'step-image'; delta: 1 | -1 }
  | { type: 'finish'; value: FinishId }
  | { type: 'edition'; value: EditionId }
  | { type: 'qty'; delta: 1 | -1 }
  | { type: 'add-to-bag' }
  | { type: 'toggle-save' }

export const initialProductState: ProductState = {
  imageIndex: 0,
  finish: 'fog',
  edition: 'desk',
  qty: 1,
  bagCount: 0,
  saved: false,
  notice: ''
}

export const editionOf = (id: EditionId) => EDITIONS.find(e => e.id === id)!
export const finishOf = (id: FinishId) => FINISHES.find(f => f.id === id)!

export function stockLabel(stock: number) {
  if (stock === 0) return '当前规格暂时缺货'
  if (stock <= 3) return `库存紧张，仅剩 ${stock} 件`
  return `现货充足（剩余 ${stock} 件）`
}

export function productReducer(s: ProductState, a: ProductAction): ProductState {
  switch (a.type) {
    case 'image':
      return a.index >= 0 && a.index < GALLERY_IMAGES.length ? { ...s, imageIndex: a.index } : s
    case 'step-image': {
      const next = (s.imageIndex + a.delta + GALLERY_IMAGES.length) % GALLERY_IMAGES.length
      return { ...s, imageIndex: next }
    }
    case 'finish':
      return s.finish === a.value ? s : { ...s, finish: a.value, notice: `已切换配色为「${finishOf(a.value).label}」` }
    case 'edition': {
      const ed = editionOf(a.value)
      const qty = ed.stock === 0 ? 1 : Math.min(s.qty, ed.stock)
      return { ...s, edition: a.value, qty, notice: `已切换规格为「${ed.label}」，¥${ed.priceYuan}` }
    }
    case 'qty': {
      const max = Math.max(1, editionOf(s.edition).stock)
      return { ...s, qty: Math.min(max, Math.max(1, s.qty + a.delta)) }
    }
    case 'add-to-bag': {
      const ed = editionOf(s.edition)
      if (ed.stock === 0) return s
      const bagCount = s.bagCount + s.qty
      return {
        ...s,
        bagCount,
        notice: `已将 ${s.qty} 件「${finishOf(s.finish).label} · ${ed.label}」加入购物袋（共 ${bagCount} 件）`
      }
    }
    case 'toggle-save':
      return {
        ...s,
        saved: !s.saved,
        notice: !s.saved ? '已加入心愿清单' : '已从心愿清单移除'
      }
  }
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

export function ProductDetailGallery({ defaultState = initialProductState }: { defaultState?: ProductState }) {
  const id = useId()
  const [s, dispatch] = useReducer(productReducer, defaultState)
  const image = GALLERY_IMAGES[s.imageIndex]
  const edition = editionOf(s.edition)
  const finish = finishOf(s.finish)
  const soldOut = edition.stock === 0

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-8 @3xl:px-8 @3xl:py-10">
        <div className="grid grid-cols-1 gap-8 @4xl:grid-cols-12">
          <div className="@4xl:col-span-7">
            <figure className={`relative flex aspect-4/3 flex-col justify-between rounded-xl border-(length:--surface-border-width) border-border p-6 ${image.surfaceTone}`}>
              <div className="flex items-center justify-between gap-2 text-xs font-strong text-muted-foreground">
                <span className="rounded-sm bg-background px-2.5 py-1 text-foreground">
                  {image.angle} · {finish.label}
                </span>
                <span className="font-numeric tabular-nums" data-image-counter>
                  {s.imageIndex + 1} / {GALLERY_IMAGES.length}
                </span>
              </div>

              <div aria-hidden className="mx-auto my-4 flex w-full max-w-xs flex-col items-center">
                <svg viewBox="0 0 240 150" className="h-36 w-full text-foreground" fill="none">
                  <rect x="28" y="122" width="184" height="10" rx="5" className="fill-border" />
                  <path d="M92 122 L126 52 L176 42" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
                  <rect x="148" y="34" width="60" height="12" rx="6" className="fill-primary" />
                  <circle cx="126" cy="52" r="6" className="fill-card stroke-foreground" strokeWidth="3" />
                </svg>
              </div>

              <div className="flex items-end justify-between gap-4">
                <figcaption className="min-w-0 text-sm text-foreground">
                  <span className="block font-strong">{image.label}</span>
                  <span className="block text-muted-foreground">{image.caption}</span>
                </figcaption>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'step-image', delta: -1 })}
                    className={`inline-flex size-control-md cursor-pointer items-center justify-center rounded-md border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}
                  >
                    <ChevronLeft aria-hidden className="size-4" />
                    <span className="sr-only">上一张商品图</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'step-image', delta: 1 })}
                    className={`inline-flex size-control-md cursor-pointer items-center justify-center rounded-md border border-input bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}
                  >
                    <ChevronRight aria-hidden className="size-4" />
                    <span className="sr-only">下一张商品图</span>
                  </button>
                </div>
              </div>
            </figure>

            <div role="group" aria-label="商品缩略图切换" className="mt-3 grid grid-cols-4 gap-2.5">
              {GALLERY_IMAGES.map((item, idx) => {
                const active = idx === s.imageIndex
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => dispatch({ type: 'image', index: idx })}
                    className={`flex cursor-pointer flex-col items-start rounded-lg border-(length:--surface-border-width) p-3 text-left transition-colors motion-reduce:transition-none max-md:min-h-touch ${FOCUS} ${
                      active
                        ? 'border-primary bg-secondary text-secondary-foreground'
                        : 'border-border bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground'
                    }`}
                  >
                    <span className="font-numeric text-xs text-muted-foreground tabular-nums">0{idx + 1}</span>
                    <span className="mt-1 text-sm font-strong">{item.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 @4xl:col-span-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                <span>山岚器物 · 桌面照明</span>
                <span className="inline-flex items-center gap-1 font-numeric tabular-nums text-foreground">
                  <Star aria-hidden className="size-4 fill-current text-warning" />
                  4.9（248 条评价）
                </span>
              </div>

              <h2 id={`${id}-title`} className="mt-2 text-2xl @3xl:text-3xl" style={HEADING}>
                Lumen 01 铝合金双轴台灯
              </h2>

              <div className="mt-3 flex flex-wrap items-baseline gap-3">
                <span className="font-numeric text-3xl font-strong tabular-nums text-foreground" data-sku-price>
                  ¥{edition.priceYuan}
                </span>
                <span className="font-numeric text-sm text-muted-foreground line-through tabular-nums">
                  ¥{edition.compareYuan}
                </span>
                <span className={`rounded-sm px-2 py-0.5 text-xs font-strong ${
                  soldOut
                    ? 'bg-destructive text-destructive-foreground'
                    : edition.stock <= 3
                      ? 'bg-warning text-warning-foreground'
                      : 'bg-success text-success-foreground'
                }`} data-stock-badge>
                  {stockLabel(edition.stock)}
                </span>
              </div>

              <fieldset className="mt-6">
                <legend className="text-sm font-strong">表面配色：{finish.label}</legend>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {FINISHES.map(item => {
                    const checked = s.finish === item.id
                    return (
                      <label
                        key={item.id}
                        className={`inline-flex h-control-md cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-strong transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none max-md:min-h-touch ${
                          checked
                            ? 'border-primary bg-secondary text-secondary-foreground'
                            : 'border-border bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`${id}-finish`}
                          value={item.id}
                          checked={checked}
                          onChange={() => dispatch({ type: 'finish', value: item.id })}
                          className="sr-only"
                        />
                        <span aria-hidden className={`size-3.5 rounded-full border border-border ${item.swatchClass}`} />
                        {item.label}
                      </label>
                    )
                  })}
                </div>
              </fieldset>

              <fieldset className="mt-5">
                <legend className="text-sm font-strong">安装与供电规格</legend>
                <div className="mt-2.5 flex flex-col gap-2">
                  {EDITIONS.map(ed => {
                    const checked = s.edition === ed.id
                    return (
                      <label
                        key={ed.id}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border-(length:--surface-border-width) px-3.5 py-3 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring motion-reduce:transition-none ${
                          checked
                            ? 'border-primary bg-secondary text-secondary-foreground'
                            : 'border-border bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground'
                        }`}
                      >
                        <span className="flex items-start gap-2.5">
                          <input
                            type="radio"
                            name={`${id}-edition`}
                            value={ed.id}
                            checked={checked}
                            onChange={() => dispatch({ type: 'edition', value: ed.id })}
                            className="mt-1 size-4 cursor-pointer accent-primary"
                          />
                          <span>
                            <span className="block font-strong">{ed.label}</span>
                            <span className="block text-xs text-muted-foreground">{ed.spec}</span>
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block font-numeric font-strong tabular-nums">¥{ed.priceYuan}</span>
                          <span className="block text-xs text-muted-foreground">
                            {ed.stock === 0 ? '缺货' : `余 ${ed.stock} 件`}
                          </span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            </div>

            <div className="border-t border-border pt-5">
              <div className="flex flex-wrap items-center gap-3">
                <div role="group" aria-label="购买数量" className="inline-flex items-center rounded-md border border-input bg-background">
                  <button
                    type="button"
                    aria-disabled={soldOut || s.qty <= 1}
                    onClick={() => dispatch({ type: 'qty', delta: -1 })}
                    className={`inline-flex size-control-lg cursor-pointer items-center justify-center rounded-l-md not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}
                  >
                    <Minus aria-hidden className="size-4" />
                    <span className="sr-only">减少数量</span>
                  </button>
                  <span className="min-w-10 text-center font-numeric font-strong tabular-nums" data-qty>{s.qty}</span>
                  <button
                    type="button"
                    aria-disabled={soldOut || s.qty >= edition.stock}
                    onClick={() => dispatch({ type: 'qty', delta: 1 })}
                    className={`inline-flex size-control-lg cursor-pointer items-center justify-center rounded-r-md not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-accent-foreground aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}
                  >
                    <Plus aria-hidden className="size-4" />
                    <span className="sr-only">增加数量</span>
                  </button>
                </div>

                <button
                  type="button"
                  aria-disabled={soldOut}
                  onClick={() => dispatch({ type: 'add-to-bag' })}
                  className={`inline-flex h-control-lg min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-strong text-primary-foreground transition-colors not-aria-disabled:hover:bg-primary/88 aria-disabled:cursor-not-allowed aria-disabled:bg-muted aria-disabled:text-muted-foreground motion-reduce:transition-none max-md:min-h-touch ${FOCUS}`}
                >
                  {s.bagCount > 0 ? <Check aria-hidden className="size-4 shrink-0" /> : <ShoppingBag aria-hidden className="size-4 shrink-0" />}
                  {soldOut ? '暂时缺货' : s.bagCount > 0 ? `加入购物袋（袋内 ${s.bagCount} 件）` : '加入购物袋'}
                </button>

                <button
                  type="button"
                  aria-pressed={s.saved}
                  onClick={() => dispatch({ type: 'toggle-save' })}
                  className={`inline-flex size-control-lg shrink-0 cursor-pointer items-center justify-center rounded-md border border-input transition-colors hover:bg-accent hover:text-accent-foreground aria-pressed:border-primary aria-pressed:bg-secondary aria-pressed:text-secondary-foreground motion-reduce:transition-none max-md:min-h-touch max-md:min-w-touch ${FOCUS}`}
                >
                  <Heart aria-hidden className={`size-4 ${s.saved ? 'fill-current' : ''}`} />
                  <span className="sr-only">{s.saved ? '取消收藏' : '收藏商品'}</span>
                </button>
              </div>

              <p role="status" className="mt-3 min-h-5 text-sm text-muted-foreground">
                {s.notice || '支持 7 天无理由退换，整机提供 2 年质保与顺丰包邮。'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
