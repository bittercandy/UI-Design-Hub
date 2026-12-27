import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import schema from '../../schemas/components-registry.v1.schema.json'
import registry from '../../registry/token-registry.json'
import { catalog } from '../src/lib/catalog'
import { wave5ClassicInputsComponents as kit, wave5ClassicInputsMetadata as metadata } from '../src/components-kit/wave5-classic-inputs'
import { validCard, validExpiry } from '../src/components-kit/wave5-classic-inputs/Fields'
import { surfWav } from '../src/components-kit/wave5-classic-inputs/Media'
import { startCooldown } from '../src/components-kit/wave5-classic-inputs/Verification'
import { preview } from '../src/components-kit/wave5-classic-inputs/Writing'

const ids = ['image-compare-slider', 'audio-mini-player', 'credit-card-input', 'password-strength-meter',
  'phone-country-input', 'rich-text-toolbar', 'mention-textarea', 'verification-banner'].map(id => 'classic-' + id)
const root = resolve(import.meta.dirname, '../..')
const dir = 'showroom/src/components-kit/wave5-classic-inputs'
const css = readFileSync(resolve(root, dir, 'wave5-classic-inputs.css'), 'utf8')

describe('媒体与高级输入组件包契约', () => {
  it('八项独立导出，覆盖 20 套预设', () => {
    expect(Object.keys(kit)).toEqual(ids)
    expect(metadata.map(item => item.id)).toEqual(ids)
    expect(new Set(catalog.presets.map(p => p.id)).size).toBe(20)
  })

  it.each(ids)('%s 序列化符合 v1 闭合字段，片段与 token 映射一致', id => {
    const item = metadata.find(entry => entry.id === id)!
    const spec = schema.properties.items.items
    expect(Object.keys(JSON.parse(JSON.stringify(item))).sort()).toEqual([...spec.required].sort())
    expect(item.id).toMatch(new RegExp(spec.properties.id.pattern))
    expect(item).toMatchObject({ kind: 'component', category: 'classic-core', tier: 'standard', showpiece: false })
    expect(Object.keys(item.a11y).sort()).toEqual(['keyboard', 'reducedMotion'])
    for (const text of [item.name, item.a11y.keyboard, item.a11y.reducedMotion]) expect(text.trim()).toBeTruthy()
    expect(item.compatiblePresets).toEqual(catalog.presets.map(p => p.id))
    expect(kit[id].id).toBe(id)
    expect(kit[id].codeSnippet).toBe(item.snippet)
    const vars = [...new Set(Array.from(item.snippet.matchAll(/var\((--[\w-]+)\)/g), m => m[1]))]
    expect(vars.length).toBeGreaterThan(0)
    expect(item.tokensUsed.map(path => registry.tokens.find(t => t.path === path)?.css)).toEqual(vars)
    for (const variable of vars) expect(css).toContain('var(' + variable + ')')
  })

  it.each(ids)('%s 多实例 SSR 不含 main、重复 ID 或悬空引用', id => {
    const { Demo } = kit[id]
    const html = renderToStaticMarkup(createElement('div', null, createElement(Demo), createElement(Demo)))
    expect(html).toContain('class="w5i"')
    expect(html + kit[id].codeSnippet).not.toMatch(/<main\b/i)
    const targets = Array.from(html.matchAll(/ id="([^"]+)"/g), m => m[1])
    expect(new Set(targets).size).toBe(targets.length)
    for (const [, ref] of html.matchAll(/ (?:for|aria-controls|aria-describedby)="([^"]+)"/g)) expect(targets).toContain(ref)
  })

  it('整个目录通过门禁，保留焦点轮廓，减少动态效果时禁用滑动和过渡', () => {
    const files = readdirSync(resolve(root, dir)).map(name => dir + '/' + name)
    const report = execFileSync(process.execPath, ['scripts/verify-invariants.mjs', '--target', '.', '--files', files.join(','), '--json'],
      { cwd: root, encoding: 'utf8' })
    expect(JSON.parse(report).summary).toMatchObject({ errors: 0, warnings: 0, filesScanned: files.length })
    for (const file of files) expect(readFileSync(resolve(root, file), 'utf8')).not.toMatch(/#[a-f0-9]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i)
    expect(css).toContain(':focus-visible')
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*transition: none; animation: none/)
  })
})

// 沿用 Wave 4 的内存探针，逐次调用组件的事件处理器并读取下一轮渲染结果。
function keyboard(key: string, isComposing = false) {
  return { key, nativeEvent: { isComposing }, preventDefault: vi.fn(), stopPropagation: vi.fn() }
}
type Control = {
  children?: ReactNode
  role?: string
  value?: string | number
  disabled?: boolean
  type?: string
  ref?: { current: unknown }
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-pressed'?: boolean
  'aria-selected'?: boolean
  'aria-valuenow'?: number
  onKeyDown?: (event: ReturnType<typeof keyboard>) => void
  onClick?: () => void
  onChange?: (event: { currentTarget: {
    value: string; selectionStart: number; selectionEnd: number; setSelectionRange: (a: number, b: number) => void
  } }) => void
  onPlay?: () => void
  onPause?: () => void
  onTimeUpdate?: (event: { currentTarget: { currentTime: number } }) => void
}

function flatten(tree: ReactNode): Control[] {
  return Children.toArray(tree).flatMap(node => isValidElement<Control>(node) ? [node.props, ...flatten(node.props.children)] : [])
}
type Step = (get: (label: string) => Control, nodes: Control[]) => void
function run(id: string, ...steps: Step[]) {
  const { Demo } = kit['classic-' + id]
  function Probe() {
    const [i, advance] = useReducer((n: number) => n + 1, 0)
    const tree = Demo({}) as ReactNode
    if (steps[i]) {
      const nodes = flatten(tree)
      steps[i](label => {
        const match = nodes.find(n => n['aria-label'] === label || n.role === label)
          ?? nodes.find(n => Children.toArray(n.children).includes(label))
        if (!match) throw new Error(id + ' 缺少 ' + label)
        return match
      }, nodes)
      advance()
    }
    return tree
  }
  return renderToStaticMarkup(createElement(Probe))
}
const click = (label: string): Step => get => get(label).onClick!()
const change = (label: string, value: string, pos = value.length): Step => get =>
  get(label).onChange!({ currentTarget: { value, selectionStart: pos, selectionEnd: pos, setSelectionRange: vi.fn() } })
const key = (value: string, composing = false): Step => get => {
  const event = keyboard(value, composing)
  get('留言').onKeyDown!(event)
  expect(event.preventDefault).toHaveBeenCalledTimes(composing ? 0 : 1)
}

it('原图占比驱动裁剪、播报与归中', () => {
  const html = run('image-compare-slider', change('原图占比', '82'))
  expect(html).toContain('clip-path:inset(0 18% 0 0)')
  expect(html).toContain('原图 82% · 调色后 18%')
  expect(run('image-compare-slider', change('原图占比', '0'), click('归中'))).toContain('原图 50%')
})

it('本地试听素材是有信号的 12 秒 PCM 音频', async () => {
  const data = new DataView(await surfWav().arrayBuffer())
  expect(data.getUint32(40, true)).toBe(data.byteLength - 44)
  expect((data.byteLength - 44) / data.getUint32(28, true)).toBe(12)
  expect(new Int16Array(data.buffer, 44).some(x => x !== 0)).toBe(true)
})

it('播放、跳转、时间更新、倍速、静音和暂停与媒体元素同步', () => {
  const player = { paused: true, play: vi.fn(), pause: vi.fn(), currentTime: 0, playbackRate: 1 }
  const html = run('audio-mini-player', (get, nodes) => {
    const media = nodes.find(n => n.onPlay)!
    media.ref!.current = player
    get('播放').onClick!()
    media.onPlay!()
    player.paused = false
  }, change('播放进度', '6'), click('切换倍速'), click('静音'), (get, nodes) => {
    expect(player).toMatchObject({ currentTime: 6, playbackRate: 1.25 })
    expect(get('静音')['aria-pressed']).toBe(true)
    const media = nodes.find(n => n.onPause)!
    media.onTimeUpdate!({ currentTarget: { currentTime: 8.1 } })
    get('暂停').onClick!()
    media.onPause!()
  })
  expect(player.play).toHaveBeenCalledOnce()
  expect(player.pause).toHaveBeenCalledOnce()
  expect(html).toContain('0:08 / 0:12')
  expect(html).toContain('aria-label="播放"')
})

it('卡号分组、末四位脱敏、恢复后仍能通过三段校验', () => {
  const html = run('credit-card-input', change('银行卡号', '4242424242424242'), get => {
    expect(get('银行卡号').value).toBe('4242 4242 4242 4242')
  }, click('隐藏卡号'), get => expect(get('银行卡号').value).toBe('•••• •••• •••• 4242'),
  click('显示卡号'), change('有效期', '1299'), change('CVC', '012'))
  expect(html).toContain('12/99')
  expect(html).toContain('卡片格式校验通过')
})

it('拒绝错误校验位、过期月份、无效月份和过短 CVC', () => {
  expect(validCard('0000000000000000')).toBe(false)
  const now = new Date(2026, 5, 30)
  expect(validExpiry('06/26', now)).toBe(true)
  expect(validExpiry('05/26', now)).toBe(false)
  const html = run('credit-card-input', change('银行卡号', '4242424242424243'), change('有效期', '1399'), change('CVC', '12'))
  expect(html.match(/aria-invalid="true"/g)).toHaveLength(3)
})

it('四档强度与规则勾选同步，短密码不能获得高分，可切换明文', () => {
  const score = (n: number): Step => get => expect(get('meter')['aria-valuenow']).toBe(n)
  const html = run('password-strength-meter', score(0), change('新密码', 'Ab1!'), score(1),
    change('新密码', 'abcdefgh2'), score(2), change('新密码', 'Abcdefgh2'), score(3),
    change('新密码', 'Abcdefgh2!'), score(4), click('显示密码'))
  expect(html).toContain('type="text"')
  expect(html.match(/data-pass="true"/g)).toHaveLength(4)
})

it('国家名、区号与空搜索结果，切换后按新规则重新校验号码', () => {
  const html = run('phone-country-input', change('本地号码', '8123 4567'), change('搜索区号', '无此地区'),
    get => expect(get('国家或地区').disabled).toBe(true), change('搜索区号', '+65'), get => {
      expect(get('本地号码')['aria-invalid']).toBe(true)
      expect(Children.toArray(get('国家或地区').children)).toHaveLength(2)
    }, change('国家或地区', '+65'), change('搜索区号', '新加坡'))
  expect(html).toContain('格式正确 · +65 81234567')
  expect(html).not.toContain('中国大陆')
})

it('选区加粗后预览保留结构和正文计数，返回编辑保留内容', () => {
  const selection: Step = get => { get('编辑正文').ref!.current = { selectionStart: 0, selectionEnd: 2 } }
  const steps = [change('编辑正文', '潮汐'), selection, click('加粗'), click('预览')]
  const html = run('rich-text-toolbar', ...steps)
  expect(html).toContain('<strong>潮汐</strong>')
  expect(html).toContain('2 字')
  expect(run('rich-text-toolbar', ...steps, click('编辑'))).toContain('**潮汐**')
})

it('多行列表与引用、标题、安全链接预览，不执行用户输入的 HTML', () => {
  const result = preview('## 近岸\n- 风\n- 浪\n> [预报](https://example.org)\n[坏](javascript:alert(1))<img>')
  const html = renderToStaticMarkup(createElement('article', null, result.blocks))
  expect(html).toContain('<h2>近岸</h2><ul><li>风</li><li>浪</li></ul><blockquote><a href="https://example.org"')
  expect(html).not.toContain('href="javascript:')
  expect(html).toContain('&lt;img&gt;')
})

it('光标中间插入成员，跳过输入法回车，方向键循环，统计去重', () => {
  const html = run('mention-textarea', change('留言', '@林晓 请@林确认', 7), key('Enter', true),
    key('ArrowDown'), key('ArrowUp'), key('Enter'))
  expect(html).toContain('@林晓 请@林晓 确认')
  expect(html).toContain('已提及 1 人')
  expect(html).not.toContain('role="listbox"')
})

it('标签候选支持回车与点击，Esc 收起且保留草稿', () => {
  expect(run('mention-textarea', change('留言', '#设'), key('ArrowDown'), key('Enter'))).toContain('#设计评审 ')
  expect(run('mention-textarea', change('留言', '#'), click('发布'))).toContain('#发布 ')
  const html = run('mention-textarea', change('留言', '@'), key('Escape'))
  expect(html).not.toContain('role="listbox"')
  expect(html).toContain('@</textarea>')
})

it('重发进入倒计时，切换风险、关闭还焦、再打开并验证通过', () => {
  const focus = vi.fn()
  const html = run('verification-banner', click('重新发送'), get => expect(get('30 秒后重发').disabled).toBe(true),
    change('模拟状态', 'risk'), get => {
      expect(get('alert').children).toBe('检测到异地登录')
      get('验证提示').ref!.current = { focus }
    }, click('关闭提示'), get => expect(get('验证提示')).toHaveProperty('aria-expanded', false),
    click('验证提示'), change('模拟状态', 'verified'))
  expect(focus).toHaveBeenCalledOnce()
  expect(html).toContain('验证通过')
  expect(html).not.toContain('重新发送')
})

it('重发按实际经过时间倒数，到零停止，切换状态或卸载可提前清理', () => {
  vi.useFakeTimers()
  try {
    const update = vi.fn()
    const cancel = startCooldown(update)
    vi.advanceTimersByTime(1000)
    expect(update).toHaveBeenLastCalledWith(29)
    vi.advanceTimersByTime(28000)
    expect(update).toHaveBeenLastCalledWith(1)
    vi.advanceTimersByTime(2000)
    expect(update).toHaveBeenLastCalledWith(0)
    expect(update).toHaveBeenCalledTimes(30)
    expect(vi.getTimerCount()).toBe(0)
    cancel()
    const stop = startCooldown(update)
    stop()
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})

it.each([
  ['标题', '## 潮汐', '<h2>潮汐</h2>'],
  ['引用', '> 潮汐', '<blockquote>潮汐</blockquote>'],
  ['列表', '- 潮汐', '<ul><li>潮汐</li></ul>'],
  ['链接', '[潮汐](https://)', 'href="https://example.org"'],
])('%s 工具作用于选区并渲染对应结构', (label, markup, expected) => {
  const steps: Step[] = [change('编辑正文', '潮汐'), get => {
    get('编辑正文').ref!.current = { selectionStart: 0, selectionEnd: 2 }
  }, click(label), get => expect(get('编辑正文').value).toBe(markup)]
  if (label === '链接') steps.push(change('编辑正文', '[潮汐](https://example.org)'))
  expect(run('rich-text-toolbar', ...steps, click('预览'))).toContain(expected)
})
