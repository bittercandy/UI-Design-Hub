import { useId, useRef, useState } from 'react'

const INDUSTRIES = [
  { id: 'news', label: '报刊' },
  { id: 'book', label: '图书出版' },
  { id: 'campus', label: '高校' },
  { id: 'brand', label: '企业内刊' }
] as const
const ROLES = [
  { id: 'lead', label: '主编' },
  { id: 'reporter', label: '记者' },
  { id: 'editor', label: '编辑' }
] as const
export type Industry = (typeof INDUSTRIES)[number]['id'] | 'all'
export type ReviewerRole = (typeof ROLES)[number]['id'] | 'all'
export type Testimonial = { id: string; name: string; org: string; industry: Exclude<Industry, 'all'>; role: Exclude<ReviewerRole, 'all'>; quote: string; featured?: boolean }

// 演示内容，人物与机构均为虚构。上线前换成真实评价，并先征得本人同意。
export const TESTIMONIALS: Testimonial[] = [
  { id: 't1', name: '顾闻', org: '江城晚报', industry: 'news', role: 'lead', featured: true, quote: '以前截稿日要在三个群里追稿子，现在打开一页就知道卡在谁那里。' },
  { id: 't2', name: '沈青禾', org: '江城晚报', industry: 'news', role: 'reporter', quote: '在县里采访经常没信号。稿子照写，回到旅馆连上网就自己传上去了，没丢过一个字。' },
  { id: 't3', name: '陆一鸣', org: '半山书局', industry: 'book', role: 'editor', quote: '四十万字的译稿，三个人同时校。谁改了哪一处、为什么改，翻记录就能查到。' },
  { id: 't4', name: '何曼', org: '半山书局', industry: 'book', role: 'lead', quote: '作者只看得到该看的批注，内部讨论留在内部。' },
  { id: 't5', name: '方以宁', org: '南湖大学校报', industry: 'campus', role: 'lead', quote: '学生记者每年换一批，新人半天就能上手，不用再写操作手册。' },
  { id: 't6', name: '秦朗', org: '南湖大学校报', industry: 'campus', role: 'reporter', quote: '退稿会写清楚改哪里。第一次被退也不慌，照着批注一条条改就行。' },
  { id: 't7', name: '白露', org: '远洋物流内刊', industry: 'brand', role: 'editor', quote: '各地分公司的来稿格式不一，导入后样式统一，每期排版省下两天。' },
  { id: 't8', name: '宋予安', org: '晨报周末版', industry: 'news', role: 'editor', quote: '“退回到二稿”这个功能救过我两次。' }
]
const ORGS = [...new Set(TESTIMONIALS.map(t => t.org))]

export const filterTestimonials = (industry: Industry, role: ReviewerRole) =>
  TESTIMONIALS.filter(t => (industry === 'all' || t.industry === industry) && (role === 'all' || t.role === role))

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
const HEADING = { fontFamily: 'var(--typo-heading)', fontWeight: 'var(--typo-weight-heading)', letterSpacing: 'var(--typo-tracking-heading)' }

function Chips<T extends string>({ name, legend, options, value, count, onChange }: {
  name: string; legend: string; options: readonly { id: T; label: string }[]; value: T; count: (id: T) => number; onChange: (id: T) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="float-left mr-3 flex h-control-sm items-center text-sm text-muted-foreground max-md:min-h-touch">{legend}</legend>
      <div className="flex flex-wrap gap-1">
        {options.map(o => (
          <label key={o.id} className="relative inline-flex h-control-sm cursor-pointer items-center gap-1.5 rounded-md px-3 text-sm transition-colors not-has-checked:hover:bg-accent not-has-checked:hover:text-accent-foreground has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring motion-reduce:transition-none max-md:min-h-touch">
            <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="absolute inset-0 cursor-pointer opacity-0" />
            {o.label}<span className="font-numeric tabular-nums">{count(o.id)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function TestimonialWall({ defaultIndustry = 'all', defaultRole = 'all' }: { defaultIndustry?: Industry; defaultRole?: ReviewerRole }) {
  const id = useId()
  const [industry, setIndustry] = useState<Industry>(defaultIndustry)
  const [role, setRole] = useState<ReviewerRole>(defaultRole)
  const title = useRef<HTMLHeadingElement>(null)
  const results = filterTestimonials(industry, role)
  const reset = () => { setIndustry('all'); setRole('all'); title.current?.focus() }

  return (
    <section aria-labelledby={`${id}-title`} className="@container bg-background text-foreground">
      <div className="px-5 py-10 @3xl:px-8 @3xl:py-14">
        <h2 ref={title} id={`${id}-title`} tabIndex={-1} className="max-w-xl text-2xl text-balance outline-none @3xl:text-3xl" style={HEADING}>编辑部的人怎么说</h2>
        <ul aria-label="正在使用的机构" className="mt-5 flex flex-wrap gap-x-8 gap-y-2 border-y border-border py-4 text-lg text-muted-foreground" style={HEADING}>
          {ORGS.map(o => <li key={o}>{o}</li>)}
        </ul>

        <div className="mt-6 flex flex-col gap-3">
          <Chips<Industry> name={`${id}-industry`} legend="行业" options={[{ id: 'all', label: '全部' }, ...INDUSTRIES]} value={industry} count={i => filterTestimonials(i, role).length} onChange={setIndustry} />
          <Chips<ReviewerRole> name={`${id}-role`} legend="角色" options={[{ id: 'all', label: '全部' }, ...ROLES]} value={role} count={r => filterTestimonials(industry, r).length} onChange={setRole} />
        </div>
        <p role="status" className="sr-only">显示 {results.length} 条评价</p>

        {results.length === 0 ? (
          <div className="mt-8 border-y border-border py-10">
            <p>这个行业和角色的组合还没有评价。</p>
            <button type="button" onClick={reset} className={`mt-3 cursor-pointer rounded-sm font-strong text-primary underline underline-offset-4 max-md:min-h-touch ${FOCUS}`}>查看全部评价</button>
          </div>
        ) : (
          <ul className="mt-8 gap-4 @2xl:columns-2 @5xl:columns-3">
            {results.map(t => (
              <li key={t.id} className="mb-4 break-inside-avoid">
                <figure className={`rounded-lg p-6 ${t.featured ? 'bg-primary text-primary-foreground' : 'border-(length:--surface-border-width) border-border bg-card text-card-foreground'}`}>
                  <blockquote className={t.featured ? 'text-xl text-pretty' : 'text-pretty'} style={t.featured ? HEADING : undefined}>{t.quote}</blockquote>
                  <figcaption className="mt-5 text-sm">
                    <span className="block font-strong">{t.name}</span>
                    <span className={t.featured ? '' : 'text-muted-foreground'}>{t.org}{ROLES.find(r => r.id === t.role)!.label}</span>
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
