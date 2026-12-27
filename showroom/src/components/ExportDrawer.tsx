import { createContext, useContext } from 'react'
import { X } from 'lucide-react'
import registry from '../generated/components-catalog.json'
import type { Look, Mode } from '../lib/catalog'
import { cliCommand, exportFiles, sha256 } from '../lib/exporters'

export const SELECTION_KEY = 'ui-design-hub.showroom.components.v1'
const byId = new Map(registry.items.map(item => [item.id, item]))

export interface Selection {
  ids: readonly string[]
  toggle: (id: string) => void
  clear: () => void
}

export const SelectionContext = createContext<Selection>({ ids: [], toggle: () => {}, clear: () => {} })
export const useSelection = () => useContext(SelectionContext)

// localStorage 可能来自旧版本或被手动改写。仅允许注册表内的 ID 进入终端命令。
export function normalizeSelection(raw: unknown): string[] {
  return Array.isArray(raw) ? [...new Set(raw.filter(id => typeof id === 'string' && byId.has(id)))] : []
}

export function toggleSelection(raw: unknown, id: string) {
  const ids = normalizeSelection(raw)
  if (!byId.has(id)) return ids
  return ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id]
}

function selectedGroups(raw: readonly string[]) {
  const items = normalizeSelection(raw).map(id => byId.get(id)!)
  return [
    { flag: 'components', label: '组件', items: items.filter(item => item.kind === 'component') },
    { flag: 'blocks', label: '页面区块', items: items.filter(item => item.kind === 'block') }
  ].filter(group => group.items.length)
}

export function selectionCommand(look: Look, mode: Mode, to: string, ids: readonly string[] = []) {
  const flags = selectedGroups(ids).map(({ flag, items }) => '--' + flag + ' ' + items.map(item => item.id).join(','))
  const path = /^[a-zA-Z0-9_./-]+$/.test(to) ? to : "'" + to.replaceAll("'", "'\\''") + "'"
  return [cliCommand(look, mode, path), ...flags].join(' ')
}

function renderSelections(groups: { label: string; entries: string[] }[], availableLines: number) {
  const budget = availableLines - 2 * groups.length
  if (budget < groups.length) throw new Error('DESIGN.md 超出 250 行')
  let perLine = 1
  while (groups.reduce((n, group) => n + Math.ceil(group.entries.length / perLine), 0) > budget) perLine++
  const lines: string[] = []
  for (const { label, entries } of groups) {
    lines.push('', '## 选用' + label)
    for (let i = 0; i < entries.length; i += perLine) {
      lines.push('- ' + entries.slice(i, i + perLine).join('、'))
    }
  }
  return lines.join('\n') + '\n'
}

// 与 hub.mjs selectItems / renderSelections 保持分组、顺序、换行和锁文件字段一致。空选完全复用旧导出。
export async function selectionFiles(look: Look, mode: Mode, recipe: readonly string[], ids: readonly string[] = []) {
  const files = await exportFiles(look, mode, undefined, undefined, { recipe })
  const groups = selectedGroups(ids)
  if (!groups.length) return files
  const { sha256: hashes, ...meta } = JSON.parse(files['hub-lock.json'])
  const packedGroups = groups.map(({ flag, label, items }) => {
    meta[flag] = items.map(item => item.id)
    const entries = items.map(item => {
      if (!item.compatiblePresets.includes(look.base)) throw new Error(item.id + ' 与当前预设不兼容')
      return '`' + item.id + '` ' + item.name + (item.tier === 'showpiece' ? ' ★' : '')
    })
    return { label, entries }
  })
  const remaining = 250 - files['DESIGN.md'].trimEnd().split('\n').length
  files['DESIGN.md'] += renderSelections(packedGroups, remaining)
  if (files['DESIGN.md'].trimEnd().split('\n').length > 250) throw new Error('DESIGN.md 超出 250 行')
  hashes['DESIGN.md'] = await sha256(files['DESIGN.md'])
  files['hub-lock.json'] = JSON.stringify({ ...meta, sha256: hashes }, null, 2) + '\n'
  return files
}

export function ExportSelection({ selection }: { selection: Selection }) {
  const groups = selectedGroups(selection.ids)
  return <section aria-label="组件与区块导出清单" className="gallery-selection border-b border-border px-5 py-3 text-sm">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-strong">组件与区块 · 已选 {selection.ids.length}</h3>
      {groups.length > 0 && <button type="button" onClick={selection.clear} className="text-primary">清空清单</button>}
    </div>
    {groups.map(({ flag, label, items }) => <div key={flag} className="mt-2 flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      {items.map(item => <button type="button" key={item.id} onClick={() => selection.toggle(item.id)}
        aria-label={'移除' + item.name} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs hover:bg-accent">
        {item.name}{item.tier === 'showpiece' && ' ★'}<X className="size-3" />
      </button>)}
    </div>)}
  </section>
}
