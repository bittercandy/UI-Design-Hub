import type { FC } from 'react'
import { catalog } from '../../lib/catalog'
import { NumberStepper, OtpInput, TagInput } from './Inputs'
import { ColorSwatchPicker, ToggleGroup } from './Choices'
import { ContextMenu, SplitButton } from './Menus'
import { TransferList } from './TransferList'
import './wave3-classic-forms.css'

function component(id: string, name: string, Demo: FC, keyboard: string, snippet: string) {
  const tokensUsed = [...new Set(Array.from(snippet.matchAll(/var\(--([\w-]+)\)/g),
    match => 'semantic.color.' + match[1]))]
  const metadata = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时关闭过渡，保留焦点轮廓和选中标记。' },
    tokensUsed, compatiblePresets: catalog.presets.map(p => p.id), snippet, showpiece: false as const,
  }
  // 与 Wave 2 一致，预览属性不进入 v1 注册表。
  Object.defineProperty(metadata, 'showpiece', { enumerable: false })
  return { metadata, implementation: { id, Demo, codeSnippet: snippet } }
}

const entries = [
  component('classic-otp-input', '分段验证码输入', OtpInput, '输入数字自动跳格，左右键移动，空白格按退格键回退，支持粘贴整串验证码。',
    '<fieldset style="border-color:var(--border);color:var(--foreground)"><legend>输入 6 位验证码</legend>' +
    Array.from({ length: 6 }, (_, i) => '<input type="text" size="1" maxlength="1" inputmode="numeric" aria-label="第 ' + (i + 1) + ' 位">').join('') + '</fieldset>'),
  component('classic-tag-input', '可编辑标签输入', TagInput, '回车或逗号添加，空输入退格删除末项，点击标签后回车保存或 Esc 取消。',
    '<div role="group" aria-label="文稿标签"><button type="button" aria-label="移除城市" style="background:var(--secondary);color:var(--secondary-foreground)">城市 ×</button><input aria-label="新增标签" placeholder="输入标签"></div>'),
  component('classic-color-swatch-picker', '语义色板选择器', ColorSwatchPicker, '方向键在网格中选色，Home 和 End 到行首行尾，实时播报文字对比度。',
    '<fieldset style="border-color:var(--border)"><legend>标记颜色</legend><label style="background:var(--primary);color:var(--primary-foreground)"><input type="radio" name="tone" checked>主色</label><label style="background:var(--success);color:var(--success-foreground)"><input type="radio" name="tone">成功</label></fieldset>'),
  component('classic-number-stepper', '数值微调器', NumberStepper, '上下键每次调整 1，PageUp 和 PageDown 每次调整 10，回车确认。',
    '<label>印刷份数 <input type="number" min="1" max="50" step="1" value="5" style="background:var(--background);color:var(--foreground);border-color:var(--input)"></label>'),
  component('classic-split-button', '分隔组合按钮', SplitButton, '回车执行主操作，副按钮用上下键展开，方向键导航，Esc 返回副按钮。',
    '<div role="group" aria-label="交付文稿"><button type="button" style="background:var(--primary);color:var(--primary-foreground)">发送定稿</button><button type="button" popovertarget="send-menu" aria-label="更多发送方式">▾</button></div><div id="send-menu" popover><button type="button">发送校样</button></div>'),
  component('classic-toggle-group', '文字排版按钮组', ToggleGroup, '左右键及 Home 和 End 移动焦点，空格或回车切换多种样式或单一对齐方式。',
    '<div role="toolbar" aria-label="文字排版"><button type="button" aria-label="粗体" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)"><b>B</b></button><button type="button" aria-label="斜体" aria-pressed="false"><i>I</i></button></div>'),
  component('classic-transfer-list', '双栏穿梭框', TransferList, 'Tab 遍历搜索、全选、文稿及移动按钮，空格勾选，回车移动筛选范围内的勾选项。',
    '<div role="group" aria-label="文稿分配" style="color:var(--foreground);background:var(--background)"><fieldset><legend>待选</legend><label><input type="checkbox">旧车站</label><button type="button">加入 →</button></fieldset><fieldset><legend>已选</legend><label><input type="checkbox">后记</label><button type="button">← 移出</button></fieldset></div>'),
  component('classic-context-menu', '右键上下文菜单', ContextMenu, '右键或 Shift+F10 打开，上下键跳过禁用项，回车执行，Esc 关闭并还焦。',
    '<button type="button" popovertarget="proof-actions" aria-keyshortcuts="Shift+F10">城市漫步 · 校样稿</button><div popover id="proof-actions" style="background:var(--popover);color:var(--popover-foreground)"><button type="button">打开预览 <kbd>↵</kbd></button><hr><button type="button" disabled>移至废纸篓</button></div>'),
]

export const wave3ClassicFormsMetadata = entries.map(entry => entry.metadata)
export const wave3ClassicFormsComponents: Record<string, { id: string; Demo: FC; codeSnippet: string }> =
  Object.fromEntries(entries.map(({ implementation }) => [implementation.id, implementation]))
