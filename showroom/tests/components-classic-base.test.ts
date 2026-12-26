import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Children, createElement, isValidElement, useReducer, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import registry from '../../registry/components-registry.json'
import tokens from '../../registry/token-registry.json'
import { classicBaseComponents as kit } from '../src/components-kit/classic-base'

const ids = ['button-group', 'input-field', 'select-combobox', 'toast-alert', 'badge-status', 'tooltip-popover']
const dir = resolve(import.meta.dirname, '../src/components-kit/classic-base')
const css = readFileSync(resolve(dir, 'classic-base.css'), 'utf8')

type Control = {
  children?: ReactNode
  ref?: ((node: Pick<HTMLInputElement, 'select'>) => void) | { current: { focus: () => void } | null }
  role?: string
  type?: string
  id?: string
  value?: string
  hidden?: boolean
  'data-active'?: boolean
  'aria-label'?: string
  'aria-controls'?: string
  'aria-expanded'?: boolean
  'aria-describedby'?: string
  'aria-activedescendant'?: string
  'aria-invalid'?: boolean
  'aria-selected'?: boolean
  onClick?: () => void
  onFocus?: () => void
  onBlur?: () => void
  onChange?: (e: { currentTarget: { value: string } }) => void
  onPaste?: (e: { clipboardData: { getData: () => string }; preventDefault: () => void }) => void
  onKeyDown?: (e: ReturnType<typeof keyEvent>) => void
}

function keyEvent(key: string, isComposing = false) {
  return { key, nativeEvent: { isComposing }, preventDefault: vi.fn(), stopPropagation: vi.fn() }
}

function collect(tree: ReactNode): Control[] {
  return Children.toArray(tree).flatMap(child => isValidElement<Control>(child)
    ? [child.props, ...collect(child.props.children)] : [])
}

type Find = (name: string) => Control
type Step = (find: Find, nodes: Control[]) => void

// 与 showcase-shell 的 Node 探针一致，逐轮在 React SSR 中执行组件自身的处理器。
// 即使事件被忽略（例如输入法确认），也推进到下一轮检查状态。
function interact(id: string, ...steps: Step[]) {
  const { Demo } = kit[id]
  function Probe() {
    const [index, advance] = useReducer((n: number) => n + 1, 0)
    const tree = Demo({}) as ReactNode
    if (steps[index]) {
      const nodes = collect(tree)
      const find: Find = name => {
        const node = nodes.find(p => p['aria-label'] === name || p.role === name ||
          p.type === name || Children.toArray(p.children).includes(name))
        if (!node) throw new Error(`${id} 缺少控件 ${name}`)
        return node
      }
      steps[index](find, nodes)
      advance()
    }
    return tree
  }
  return renderToStaticMarkup(createElement(Probe))
}

const click = (name: string): Step => find => find(name).onClick!()
const change = (name: string, value: string): Step => find => find(name).onChange!({ currentTarget: { value } })
const press = (name: string, key: string): Step => find => {
  const event = keyEvent(key)
  find(name).onKeyDown!(event)
  expect(event.preventDefault).toHaveBeenCalled()
}
const bubble = (key: string): Step => (_, nodes) => {
  const event = keyEvent(key)
  nodes.find(node => node.onKeyDown)!.onKeyDown!(event)
  expect(event.preventDefault).toHaveBeenCalled()
}

describe('classic-base 契约', () => {
  it('仅导出指定的六个 classic-core ID', () => {
    expect(Object.keys(kit).sort()).toEqual([...ids].sort())
  })

  it.each(ids)('%s 与注册表、片段及语义变量一致，支持 SSR 和多实例', id => {
    const entries = registry.items.filter(item => item.id === id && item.category === 'classic-core')
    expect(entries).toHaveLength(1)
    const { Demo, codeSnippet } = kit[id]
    expect(kit[id].id).toBe(id)
    expect(codeSnippet).toBe(entries[0].snippet)
    expect(codeSnippet).toContain('var(--')
    for (const path of entries[0].tokensUsed) {
      const token = tokens.tokens.find(entry => entry.path === path)
      expect(css).toContain(`var(${token?.css})`)
    }
    const html = renderToStaticMarkup(createElement('main', null, createElement(Demo), createElement(Demo)))
    expect(html).toMatch(/<(button|input)\b/)
    const renderedIds = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
    expect(new Set(renderedIds).size).toBe(renderedIds.length)
    for (const [, target] of html.matchAll(/ (?:aria-controls|aria-describedby|for)="([^"]+)"/g)) {
      expect(renderedIds).toContain(target)
    }
    for (const [button] of html.matchAll(/<button\b[^>]*>/g)) expect(button).toContain('type="button"')
  })

  it('全目录及复制片段零裸色、零深色覆盖，所有变量已登记', () => {
    const sources = readdirSync(dir, { recursive: true, encoding: 'utf8' })
      .filter(file => /\.(?:[jt]sx?|css)$/.test(file)).map(file => readFileSync(resolve(dir, file), 'utf8'))
    const code = [...sources, ...Object.values(kit).map(item => item.codeSnippet)].join('\n')
    expect(code).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color)\s*\(|\bdark:/i)
    expect(code).not.toMatch(/\b(?:bg|text|border|ring|fill|stroke)-(?:white|black|\w+-\d{2,3})\b/)
    for (const [, value] of code.matchAll(/\b(?:color|background(?:-color)?|fill|stroke|border-color)\s*:\s*([^;}"]+)/g)) {
      expect(value.trim()).toMatch(/^(?:var\(--[\w-]+\)|none|inherit)$/)
    }
    const known = new Set(tokens.tokens.map(token => token.css))
    for (const [, name] of code.matchAll(/var\((--[\w-]+)/g)) expect(known.has(name), name).toBe(true)
  })

  it('减少动态效果时移除按压位移和过渡，保留焦点环', () => {
    const reduced = css.split('@media (prefers-reduced-motion: reduce)')[1]
    expect(reduced).toContain('translate: none')
    expect(reduced).toContain('transition: none')
    expect(css).toMatch(/:focus-visible\s*{[^}]*var\(--ring\)/)
  })
})

describe('按钮与拆分菜单', () => {
  it.each([['发布版本', '版本已发布'], ['保存草稿', '草稿已保存'], ['重置', '已恢复默认配置'],
    ['终止任务', '任务已终止'], ['构建并验证', '构建验证通过']])('%s 有反馈', (name, result) => {
    expect(interact('button-group', click(name))).toContain(result)
  })

  it('上下键循环、首尾跳转、执行和 Esc 收起', () => {
    const active = (label: string): Step => find => expect(find(label)['data-active']).toBe(true)
    const html = interact('button-group', bubble('ArrowUp'), active('重新构建'),
      bubble('ArrowDown'), active('仅检查类型'), bubble('End'), active('重新构建'),
      bubble('Home'), bubble('ArrowDown'), active('构建并导出'), click('构建并导出'),
      find => expect(find('更多构建选项')['aria-expanded']).toBe(false),
      click('更多构建选项'), bubble('Escape'))
    expect(html).toContain('构建并导出已完成')
    expect(html).toContain('aria-expanded="false"')
  })
})

describe('输入框与验证码', () => {
  it('失焦校验空白、实时纠错，搜索框状态独立', () => {
    const html = interact('input-field', find => find('text').onBlur!(),
      find => expect(find('text')['aria-invalid']).toBe(true),
      change('text', ' 文 '), (find, nodes) => {
        const field = find('text')
        expect(field['aria-invalid']).toBe(true)
        expect(nodes.find(p => p.id === field['aria-describedby'])?.children).toContain('至少 2 个字符')
      }, change('text', '周报'), change('search', '草稿'))
    expect(html).toContain('名称格式正确')
    expect(html).toContain('value="草稿"')
    expect(html).toContain('aria-invalid="false"')
  })

  const digit = (n: number) => `验证码第 ${n} 位`
  const values = (find: Find) => Array.from({ length: 6 }, (_, i) => find(digit(i + 1)).value)
  it('整串粘贴忽略分隔符、保留前导零、截断超长值', () => {
    const html = interact('input-field', find => {
      const preventDefault = vi.fn()
      find(digit(3)).onPaste!({ clipboardData: { getData: () => '01-23 45a6' }, preventDefault })
      expect(preventDefault).toHaveBeenCalled()
    }, find => expect(values(find)).toEqual([...'012345']))
    expect(html).toContain('验证码已填满')
  })

  it('输入、回退和左右键将选择移到对应格，首尾不越界', () => {
    const select = Array.from({ length: 6 }, () => vi.fn())
    interact('input-field', find => {
      select.forEach((spy, n) => {
        const ref = find(digit(n + 1)).ref
        if (typeof ref !== 'function') throw new Error('缺少 OTP 引用')
        ref({ select: spy })
      })
    }, press(digit(1), '0'), press(digit(2), 'Backspace'),
    press(digit(1), 'ArrowLeft'), press(digit(6), 'ArrowRight'))
    expect(select.map(spy => spy.mock.calls.length)).toEqual([2, 1, 0, 0, 0, 1])
  })

  it('拒绝非数字，方向键不改值，空格位退格清前一位，支持自动填充', () => {
    interact('input-field', press(digit(1), '4'), change(digit(2), 'x'),
      press(digit(1), 'ArrowLeft'), press(digit(6), 'ArrowRight'),
      find => expect(values(find)).toEqual(['4', '', '', '', '', '']),
      press(digit(2), 'Backspace'), find => expect(values(find)).toEqual(Array(6).fill('')),
      change(digit(1), '987654'), press(digit(4), 'Backspace'),
      find => expect(values(find)).toEqual(['9', '8', '7', '', '5', '4']))
  })
})

describe('可搜索下拉', () => {
  const key = (name: string) => press('combobox', name)
  const filter = (value: string) => change('combobox', value)
  const active = (label: string): Step => find => {
    expect(find('combobox')['aria-activedescendant']).toBe(find(label).id)
    expect(find(label)['data-active']).toBe(true)
  }

  it('关闭时上下键可打开，首尾循环，Enter 提交，Esc 或失焦恢复提交值', () => {
    const html = interact('select-combobox', key('ArrowDown'), active('研究报告'),
      key('ArrowUp'), active('设计规范'), key('Home'), active('研究报告'),
      key('End'), active('设计规范'), key('ArrowDown'), key('ArrowDown'), active('会议笔记'),
      key('Enter'), filter('设计'), key('Escape'), find => {
        expect(find('combobox').value).toBe('会议笔记')
        expect(find('combobox')['aria-expanded']).toBe(false)
        expect(find('combobox')['aria-activedescendant']).toBeUndefined()
      }, key('ArrowUp'), filter('报告'), find => find('combobox').onBlur!())
    expect(html).toContain('已选择：会议笔记')
  })

  it('关键词与拼音过滤，鼠标选择，输入法确认不误提交', () => {
    interact('select-combobox', filter('报'), key('ArrowDown'), active('项目周报'),
      filter(' BiJi '), active('会议笔记'), find => {
        const event = keyEvent('Enter', true)
        find('combobox').onKeyDown!(event)
        expect(event.preventDefault).not.toHaveBeenCalled()
      }, find => expect(find('combobox')['aria-expanded']).toBe(true),
      click('会议笔记'), find => expect(find('会议笔记')['aria-selected']).toBe(true))
  })

  it('无结果时不引用不存在的选项，回车不提交', () => {
    const html = interact('select-combobox', filter('zzz'), key('ArrowUp'), key('ArrowDown'), key('Enter'))
    expect(html).toContain('没有匹配的类型')
    expect(html).not.toContain('aria-activedescendant')
    expect(html).not.toContain('role="option"')
  })
})

describe('反馈与浮层', () => {
  it('Toast 可反复触发、关闭和 Esc 撤销，行内告警常驻', () => {
    const html = interact('toast-alert', click('保存草稿'), find => {
      expect(isValidElement(find('status').children)).toBe(true)
      expect(find('关闭通知').onClick).toBeTypeOf('function')
    }, click('关闭通知'), find => expect(find('status').children).toBe(false),
    click('保存草稿'), (_, nodes) => nodes[0].onKeyDown!(keyEvent('Escape')))
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('role="alert"')
    expect(html).not.toContain('草稿已保存')
    expect(interact('toast-alert', click('保存草稿'))).toContain('草稿已保存')
  })

  it.each([
    ['toast-alert', '保存草稿', '关闭通知'],
    ['tooltip-popover', '保存说明', '知道了'],
    ['button-group', '更多构建选项', '仅检查类型'],
  ])('%s 关闭时将焦点还给触发器', (id, label, close) => {
    const focus = vi.fn()
    interact(id, find => {
      const ref = find(label).ref
      if (!ref || typeof ref === 'function') throw new Error('缺少触发器引用')
      ref.current = { focus }
      find(label).onClick!()
    }, find => {
      expect(focus).not.toHaveBeenCalled()
      find(close).onClick!()
    })
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('纯展示徽章不占 Tab，计数转移到零后可重置', () => {
    const pass = click('通过一项')
    const html = interact('badge-status', pass, pass, pass)
    expect(html).toContain('待复核 0 项')
    expect(html).toContain('已通过 8 项')
    expect(html.match(/class="cb-badge"/g)).toHaveLength(4)
    expect(html).not.toMatch(/tabindex/i)
    expect(interact('badge-status', pass, pass, pass, click('重置计数'))).toContain('待复核 3 项')
  })

  it('Tooltip 聚焦显示并关联描述，Esc 保持收藏状态，失焦隐藏', () => {
    interact('tooltip-popover', find => find('收藏').onFocus!(), find => {
      expect(find('tooltip').hidden).toBe(false)
      expect(find('收藏')['aria-describedby']).toBe(find('tooltip').id)
    }, click('收藏'), find => find('已收藏').onKeyDown!(keyEvent('Escape')),
    find => expect(find('tooltip').hidden).toBe(true),
    find => find('已收藏').onFocus!(), find => find('已收藏').onBlur!(),
    find => expect(find('tooltip').hidden).toBe(true))
  })

  it('Popover 触发器关联对话框，Esc 与关闭按钮均可关闭', () => {
    const toggle: Step = (_, nodes) => nodes.find(n => n['aria-controls'])!.onClick!()
    interact('tooltip-popover', toggle, (find, nodes) => {
      const trigger = nodes.find(n => n['aria-controls'])!
      expect(trigger['aria-expanded']).toBe(true)
      expect(trigger['aria-controls']).toBe(find('dialog').id)
      expect(find('dialog').hidden).toBe(false)
      nodes.filter(n => n.onKeyDown).at(-1)!.onKeyDown!(keyEvent('Escape'))
    }, find => expect(find('dialog').hidden).toBe(true), toggle, click('知道了'),
    find => expect(find('dialog').hidden).toBe(true))
  })
})
