import type React from 'react'
import registry from '../../../../registry/components-registry.json'
import { ButtonGroup } from './ButtonGroup'
import { InputField, SelectCombobox } from './Fields'
import { BadgeStatus, ToastAlert, TooltipPopover } from './Feedback'
import './classic-base.css'

// 与 CLI 共用可复制的 HTML 片段，交互预览由 React 实现。
function component(id: string, Demo: React.FC) {
  const item = registry.items.find(entry => entry.category === 'classic-core' && entry.id === id)
  if (!item) throw new Error(`Missing classic-core component: ${id}`)
  return { id, Demo, codeSnippet: item.snippet }
}

export const classicBaseComponents: Record<string, { id: string; Demo: React.FC; codeSnippet: string }> =
  Object.fromEntries([
    component('button-group', ButtonGroup),
    component('input-field', InputField),
    component('select-combobox', SelectCombobox),
    component('toast-alert', ToastAlert),
    component('badge-status', BadgeStatus),
    component('tooltip-popover', TooltipPopover),
  ].map(entry => [entry.id, entry]))
