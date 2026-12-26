import type React from 'react'
import registry from '../../../../registry/components-registry.json'
import { DialogDrawer, CommandPalette } from './Overlays'
import { TabsSegmented, AccordionCollapsible, PaginationStepper } from './Controls'
import { DataTable } from './DataTable'
import '../../../../primitives/craft/active-switch.css'
import './classic-complex.css'

const demos = {
  'dialog-drawer': DialogDrawer,
  'command-palette': CommandPalette,
  'tabs-segmented': TabsSegmented,
  'data-table': DataTable,
  'accordion-collapsible': AccordionCollapsible,
  'pagination-stepper': PaginationStepper,
}

// 展厅复制与 CLI 导出共享注册表片段，避免两份示例漂移。
export const classicComplexComponents: Record<string, {
  id: string
  Demo: React.FC
  codeSnippet: string
}> = Object.fromEntries(Object.entries(demos).map(([id, Demo]) => {
  const item = registry.items.find(entry => entry.id === id && entry.category === 'classic-core')
  if (!item) throw new Error(`未注册的经典组件 ${id}`)
  return [id, { id, Demo, codeSnippet: item.snippet }]
}))
