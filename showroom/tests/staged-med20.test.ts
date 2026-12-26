import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Med20, {
  assess, blockersOf, chartOf, DAYS, initialState, PATIENTS, reducer, slotTaken, TIMES, visibleOf, Workbench, type Action, type State
} from '../src/signatures/MED-20'

const root = resolve(import.meta.dirname, '..', '..')
const file = 'showroom/src/signatures/MED-20.tsx'
const source = readFileSync(resolve(root, file), 'utf8')

const run = (actions: Action[], from: State = initialState) => actions.reduce(reducer, from)
/** 用给定状态渲染真实界面，验证状态确实反映到标记上 */
const view = (state: State) => renderToString(createElement(Workbench, { state, dispatch: () => {} })).replace(/<!--.*?-->/g, '')
const textOf = (html: string) => html.replace(/<[^>]+>/g, '')
const count = (s: string, re: RegExp) => s.match(re)?.length ?? 0
const tag = (html: string, re: RegExp) => html.match(re)?.[0] ?? ''
const button = (html: string, label: string) => (html.match(/<button.*?<\/button>/gs) ?? []).find(b => textOf(b).startsWith(label)) ?? ''
const queue = (html: string) => [...html.matchAll(/data-patient="([^"]+)"/g)].map(m => m[1])

const first = PATIENTS[0]
/** 把当前患者处理到可以签署 */
const ready = (s: State, slot = 'd3 09:30') => {
  const p = PATIENTS.find(x => x.id === s.patient)!
  return run([...p.risks.map(r => ({ type: 'ack', id: r.id }) as const), ...p.orders.map(o => ({ type: 'check', id: o.id }) as const), { type: 'slot', id: slot }], s)
}

afterEach(() => vi.restoreAllMocks())

describe('MED-20 签名页 · 契约与 SSR', () => {
  it('默认导出零参函数组件，且已转正、暂存目录不再保留 MED-20', () => {
    expect(Med20).toBeTypeOf('function')
    expect(Med20.length).toBe(0)
    expect(existsSync(resolve(root, file))).toBe(true)
    expect(existsSync(resolve(root, 'showroom/src/signatures/staged/MED-20.tsx'))).toBe(false)
  })

  it('SSR 零异常、零 React 告警，最外层是契约容器', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const html = renderToString(createElement(Med20))
    expect(error).not.toHaveBeenCalled()
    expect(html).toMatch(/^<div class="[^"]*max-w-\[1680px\]/)
    expect(html).not.toMatch(/NaN|\[object Object\]|undefined|lorem ipsum/i)
  })

  it.each(['心率', '血压', '血氧', '体温', '分诊与随访', '用药风险', '问诊记录', '医嘱核对', '复诊时段', '病程对照', '均为虚构'])('首屏包含「%s」', word => {
    expect(textOf(view(initialState))).toContain(word)
  })

  it('每位患者的界面都能渲染，且医嘱引用的风险、建议复诊日真实存在', () => {
    for (const p of PATIENTS) {
      const html = view({ ...initialState, patient: p.id })
      expect(html).toContain(`>${p.name}</h2>`)
      for (const o of p.orders) if (o.risk) expect(p.risks.map(r => r.id)).toContain(o.risk)
      expect(DAYS.map(d => d.id)).toContain(p.due)
    }
  })
})

describe('MED-20 签名页 · 体征', () => {
  it('按参考区间判定，边界值算正常，血压看收缩压与舒张压两项', () => {
    const base = first.vitals
    expect(assess(base)).toEqual(['偏高', '正常', '偏低', '偏高'])
    expect(assess({ hr: [60, 0], sys: [139, 0], dia: [89, 0], spo2: [95, 0], temp: [37.2, 0] })).toEqual(['正常', '正常', '正常', '正常'])
    expect(assess({ ...base, sys: [120, 0], dia: [94, 0] })[1]).toBe('偏高')
    expect(assess({ ...base, sys: [86, 0], dia: [58, 0] })[1]).toBe('偏低')
  })

  it('异常以文字标出，不只靠颜色', () => {
    const strip = tag(view(initialState), /<dl[^>]*aria-label="基础体征".*?<\/dl>/s)
    expect(count(strip, /偏高/g)).toBe(2)
    expect(count(strip, /偏低/g)).toBe(1)
    expect(textOf(strip)).toContain('118/74')
  })
})

describe('MED-20 签名页 · 分诊队列', () => {
  it('按状态筛选', () => {
    expect(queue(view(initialState))).toEqual(PATIENTS.map(p => p.id))
    const html = view(run([{ type: 'filter', status: '随访' }]))
    expect(queue(html)).toEqual(['xu', 'gu', 'song'])
    expect(button(html, '随访')).toContain('aria-pressed="true"')
    expect(button(html, '全部')).toContain('aria-pressed="false"')
  })

  it('状态与紧急度叠加筛选，计数跟随紧急度', () => {
    const html = view(run([{ type: 'filter', urgency: '优先' }, { type: 'filter', status: '候诊' }]))
    expect(queue(html)).toEqual(['lu', 'he'])
    expect(textOf(button(html, '全部'))).toBe('全部3')
  })

  it('筛选不会偷换正在查看的患者，只提示其不在结果里', () => {
    const s = run([{ type: 'filter', status: '随访' }])
    expect(s.patient).toBe(first.id)
    expect(textOf(view(s))).toContain(`正在查看的${first.name}不在筛选结果里`)
  })

  it('无结果时给出清除筛选', () => {
    const s = run([{ type: 'filter', status: '已签署' }])
    expect(visibleOf(s)).toHaveLength(0)
    expect(button(view(s), '清除筛选')).not.toBe('')
  })

  it('切换患者后体征、病历、风险与医嘱一起更换，页签回到主诉', () => {
    const s = run([{ type: 'section', id: 'P' }, { type: 'select', id: 'he' }])
    const html = view(s), text = textOf(html)
    expect(s.section).toBe('S')
    expect(html).toMatch(/data-patient="he" aria-current="true"/)
    expect(count(html, /aria-current="true"/g)).toBe(1)
    for (const word of ['158/96', '晨起后枕部发胀', '缬沙坦与氯化钾', '两周后复查血钾与肌酐']) expect(text).toContain(word)
    expect(text).not.toContain('左氧氟沙星')
  })

  it('各患者的核对进度互不影响，切回后保留；未知患者被忽略', () => {
    const s = run([{ type: 'ack', id: 'pen' }, { type: 'select', id: 'lu' }])
    expect(chartOf(s).acked).toEqual([])
    expect(chartOf(run([{ type: 'select', id: 'zhou' }], s)).acked).toEqual(['pen'])
    expect(run([{ type: 'select', id: 'nobody' }], s)).toBe(s)
  })
})

describe('MED-20 签名页 · SOAP 与医嘱', () => {
  it('四个页签与面板互相关联，只有当前项可聚焦和可见', () => {
    for (const id of ['S', 'O', 'A', 'P'] as const) {
      const html = view(run([{ type: 'section', id }]))
      const tabs = html.match(/<button[^>]*role="tab"[^>]*>/g) ?? []
      const panels = html.match(/<div role="tabpanel"[^>]*>/g) ?? []
      expect(tabs).toHaveLength(4)
      expect(tabs.filter(t => t.includes('aria-selected="true"') && t.includes('tabindex="0"'))).toHaveLength(1)
      expect(tag(html, /<button[^>]*aria-selected="true"[^>]*>/)).toContain(`data-section="${id}"`)
      const shown = panels.filter(p => !/\binvisible\b/.test(p))
      expect(shown).toHaveLength(1)
      const panelId = tag(html, /<button[^>]*aria-selected="true"[^>]*>/).match(/aria-controls="([^"]+)"/)![1]
      expect(shown[0]).toContain(`id="${panelId}"`)
    }
  })

  it('医嘱可勾选也可取消，进度同步', () => {
    const on = run([{ type: 'check', id: 'spo2' }])
    expect(textOf(view(on))).toContain('已核对 1 / 4')
    expect(count(view(on), /type="checkbox"[^>]* checked=""/g)).toBe(1)
    expect(chartOf(run([{ type: 'check', id: 'spo2' }], on)).checked).toEqual([])
  })

  it('依赖用药风险的医嘱在确认前禁用', () => {
    expect(run([{ type: 'check', id: 'levo' }])).toBe(initialState)
    const html = view(initialState)
    expect(count(html, /type="checkbox"[^>]* disabled=""/g)).toBe(2)
    expect(count(textOf(html), /先确认用药风险/g)).toBe(2)
    expect(chartOf(run([{ type: 'ack', id: 'pen' }, { type: 'check', id: 'levo' }])).checked).toEqual(['levo'])
  })
})

describe('MED-20 签名页 · 风险、复诊与签署', () => {
  it('确认风险后按钮与徽标变化', () => {
    expect(count(view(initialState), /aria-label="确认风险：/g)).toBe(2)
    const html = view(run([{ type: 'ack', id: 'pen' }]))
    expect(html).toContain('aria-label="撤销确认：青霉素过敏"')
    expect(textOf(html)).toContain('过敏，已确认')
    expect(textOf(html)).toContain('相互作用，待确认')
  })

  it('撤销确认会清掉依赖它的医嘱勾选，其余保留', () => {
    const s = run([{ type: 'ack', id: 'pen' }, { type: 'check', id: 'levo' }, { type: 'check', id: 'warn' }, { type: 'ack', id: 'pen' }])
    expect(chartOf(s)).toMatchObject({ acked: [], checked: ['warn'] })
  })

  it('没有风险的患者显示明确的空状态', () => {
    expect(textOf(view(run([{ type: 'select', id: 'song' }])))).toContain('没有过敏记录')
  })

  it('复诊时段为单选组，约满与无效号源不可选', () => {
    const html = view(run([{ type: 'slot', id: 'd3 09:30' }, { type: 'slot', id: 'd3 14:00' }]))
    expect(count(html, /type="radio"/g)).toBe(DAYS.length * TIMES.length)
    expect(count(html, /type="radio"[^>]* checked=""/g)).toBe(1)
    expect(count(html, /aria-label="[^"]*，约满"/g)).toBe(4)
    expect(run([{ type: 'slot', id: 'd3 08:30' }])).toBe(initialState)
    expect(run([{ type: 'slot', id: 'd9 25:00' }])).toBe(initialState)
  })

  it('同一时段不会约给两位患者', () => {
    const s = run([{ type: 'slot', id: 'd3 09:30' }, { type: 'select', id: 'lu' }])
    expect(slotTaken(s, 'd3 09:30')).toBe(true)
    expect(run([{ type: 'slot', id: 'd3 09:30' }], s)).toBe(s)
  })

  it('风险、医嘱、复诊齐备后才能签署，并说明还差什么', () => {
    expect(blockersOf(initialState)).toEqual(['确认 2 项用药风险', '核对 4 条医嘱', '选定复诊时段'])
    expect(run([{ type: 'sign' }])).toBe(initialState)
    expect(tag(button(view(initialState), '签署病历'), /^<button[^>]*>/)).toContain('disabled=""')
    const s = ready(initialState)
    expect(blockersOf(s)).toEqual([])
    expect(tag(button(view(s), '签署病历'), /^<button[^>]*>/)).not.toContain('disabled=""')
  })

  it('签署后锁定并进入已签署队列，撤回后恢复编辑', () => {
    const signed = run([{ type: 'sign' }], ready(initialState))
    expect(run([{ type: 'ack', id: 'pen' }, { type: 'check', id: 'warn' }, { type: 'slot', id: 'd3 14:00' }], signed)).toBe(signed)
    expect(visibleOf(run([{ type: 'filter', status: '已签署' }], signed)).map(p => p.id)).toEqual([first.id])
    const html = view(signed)
    expect(count(html, /type="(?:checkbox|radio)"(?![^>]* disabled="")/g)).toBe(0)
    expect(button(html, '撤回签署')).not.toBe('')
    const back = run([{ type: 'sign' }, { type: 'check', id: 'warn' }], signed)
    expect(chartOf(back)).toMatchObject({ signed: false })
    expect(chartOf(back).checked).not.toContain('warn')
  })
})

describe('MED-20 签名页 · 无障碍与视觉红线', () => {
  const html = view(initialState)

  it('标题层级、状态播报与分组角色齐全', () => {
    expect(count(html, /<h1/g)).toBe(1)
    expect(html).toContain('role="status"')
    expect(html).toMatch(/role="radiogroup" aria-labelledby=/)
    expect(html).toMatch(/role="tablist" aria-labelledby=/)
    expect(html).toContain('aria-label="按状态筛选"')
    expect(html).toContain('aria-label="按紧急度筛选"')
  })

  it('id 不重复，aria 引用全部指向存在的元素', () => {
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
    expect(new Set(ids).size).toBe(ids.length)
    const refs = [...html.matchAll(/ aria-(?:controls|labelledby|describedby)="([^"]+)"/g)].flatMap(m => m[1].split(' '))
    expect(refs.length).toBeGreaterThan(10)
    for (const ref of refs) expect(ids).toContain(ref)
  })

  it('零裸色、零内联样式、零 dark: 改色，任意值仅限契约容器宽度', () => {
    expect(source).not.toMatch(/(?<![\w&])#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color-mix)\(/i)
    expect(source).not.toMatch(/\bstyle=|\bdark:/)
    expect(source.match(/[\w-]+-\[[^\]\s]+\]/g)).toEqual(['max-w-[1680px]'])
  })

  it('过渡声明 motion-reduce 退路，且没有循环动画', () => {
    const moving = source.split('\n').filter(l => /\btransition-/.test(l))
    expect(moving.length).toBeGreaterThan(0)
    for (const l of moving) expect(l).toContain('motion-reduce:transition-none')
    expect(source).not.toMatch(/\banimate-/)
  })

  it('通过仓库防漂移门禁，0 错误 0 警告', () => {
    const out = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', file], { cwd: root, encoding: 'utf8' })
    expect(out).toContain('PASS · errors=0 warnings=0 files=1')
  })
})
