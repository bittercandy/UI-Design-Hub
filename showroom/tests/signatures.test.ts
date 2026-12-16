import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement, type ComponentType } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

const root = resolve(import.meta.dirname, '..', '..')
const presetIds = readdirSync(resolve(root, 'presets'))
  .filter(f => f.endsWith('.preset.json'))
  .map(f => JSON.parse(readFileSync(resolve(root, 'presets', f), 'utf8')).id as string)
  .sort()

const modules = import.meta.glob<{ default: unknown }>('../src/signatures/*.tsx')
const idOf = (path: string) => path.split('/').pop()!.replace(/\.tsx$/, '')

describe('Signature Showcase Pages', () => {
  it('15 套基准预设齐全', () => {
    expect(presetIds).toHaveLength(15)
  })

  it('signatures 目录与预设 ID 一一对应（不多不少）', () => {
    expect(Object.keys(modules).map(idOf).sort()).toEqual(presetIds)
  })

  it.each(presetIds)('%s 默认导出无参函数组件', async id => {
    const load = modules[`../src/signatures/${id}.tsx`]
    expect(load, `缺少 src/signatures/${id}.tsx`).toBeTypeOf('function')
    const mod = await load()
    expect(mod.default).toBeTypeOf('function')
    expect((mod.default as (...a: unknown[]) => unknown).length).toBe(0)
  })

  it.each(presetIds)('%s 首屏可渲染（SSR 冒烟，零运行时异常）', async id => {
    const mod = await modules[`../src/signatures/${id}.tsx`]()
    const html = renderToString(createElement(mod.default as ComponentType))
    expect(html).toContain('max-w-[1680px]')
  })
})
