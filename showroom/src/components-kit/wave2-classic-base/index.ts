import type { FC } from 'react'
import { catalog } from '../../lib/catalog'
import { Drawer, DropdownMenu, Popover } from './Overlays'
import { Combobox } from './Combobox'
import { DatePicker } from './DatePicker'
import { Breadcrumb, SegmentedControl, Stepper } from './Navigation'
import './wave2-classic-base.css'

function component(id: string, name: string, Demo: FC, keyboard: string, snippet: string) {
  // 片段只引用语义颜色，声明与可复制 HTML 保持同源。
  const tokensUsed = [...new Set(Array.from(snippet.matchAll(/var\(--([\w-]+)\)/g),
    match => 'semantic.color.' + match[1]))]
  const metadata = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时取消过渡，保留焦点轮廓与选中标记。' },
    tokensUsed, compatiblePresets: catalog.presets.map(preset => preset.id), snippet,
    showpiece: false as const,
  }
  // v1 禁止附加字段。保留预览端的布尔便捷属性，序列化时仅输出 tier。
  Object.defineProperty(metadata, 'showpiece', { enumerable: false })
  return { metadata, implementation: { id, Demo, codeSnippet: snippet } }
}

const entries = [
  component('classic-drawer', '侧边抽屉', Drawer, '选择左右入口，Tab 在抽屉中移动，Esc 关闭并返回入口。',
    '<button type="button" commandfor="issue-sheet" command="show-modal">文稿详情</button><dialog id="issue-sheet" aria-label="文稿详情" style="margin-inline-start:auto;background:var(--popover);color:var(--popover-foreground)"><p>冬季刊 · 城市漫步</p><form method="dialog"><button>关闭</button></form></dialog>'),
  component('classic-popover', '轻量浮层', Popover, 'Enter 或空格切换，Esc 关闭并回到触发按钮。',
    '<button type="button" popovertarget="proof-note">校对说明</button><div id="proof-note" popover style="background:var(--popover);color:var(--popover-foreground)">修改页码后请重新生成目录。</div>'),
  component('classic-combobox', '多选标签搜索框', Combobox, '输入筛选，上下键移动，Enter 切换标签，退格删除末项，Esc 收起。',
    '<label>标签 <input type="search" role="combobox" aria-expanded="true" aria-controls="issue-tags" style="border-color:var(--input);color:var(--foreground);background:var(--background)"></label><ul id="issue-tags" role="listbox" aria-label="标签" aria-multiselectable="true"><li role="option" aria-selected="true">城市</li><li role="option" aria-selected="false">建筑</li></ul>'),
  component('classic-date-picker', '日期与区间选择器', DatePicker, '方向键按日或周移动，Home/End 到周首尾，PageUp/PageDown 翻月，加 Shift 翻年，Enter 或空格选取。',
    '<fieldset style="border-color:var(--border);color:var(--foreground)"><legend>刊期</legend><label>开始 <input type="date" name="start"></label><label>结束 <input type="date" name="end"></label></fieldset>'),
  component('classic-dropdown-menu', '下拉与右键菜单', DropdownMenu, 'Enter 或 Shift+F10 打开，方向键循环，Home/End 跳转，Esc 关闭。',
    '<button type="button" popovertarget="issue-actions">文稿操作</button><div id="issue-actions" popover style="background:var(--popover);color:var(--popover-foreground)"><div role="group" aria-label="文稿"><button type="button">打开预览</button></div><hr><div role="group" aria-label="整理"><button type="button">归档</button></div></div>'),
  component('classic-breadcrumb', '面包屑导航', Breadcrumb, 'Tab 遍历路径，Enter 或空格展开中间路径，Esc 折叠。',
    '<nav aria-label="面包屑" style="color:var(--foreground)"><a href="#desk">编辑部</a><details><summary>中间路径</summary><a href="#issue">冬季刊</a></details><span aria-current="page">城市漫步</span></nav>'),
  component('classic-stepper', '多步步骤条', Stepper, 'Tab 定位上一步或下一步，Enter 或空格切换，播报进度。',
    '<ol aria-label="出版进度"><li>✓ 选稿</li><li aria-current="step" style="background:var(--primary);color:var(--primary-foreground)">校对</li><li>交付</li></ol>'),
  component('classic-segmented-control', '分段控制器与开关', SegmentedControl, '方向键切换视图，Home/End 到首尾，Tab 移到开关，空格切换。',
    '<div role="radiogroup" aria-label="文稿视图" style="background:var(--muted);color:var(--muted-foreground)"><label><input type="radio" name="view" checked>列表</label><label><input type="radio" name="view">网格</label></div><label><input type="checkbox" role="switch" checked>显示封面</label>'),
]

export const wave2ClassicBaseMetadata = entries.map(entry => entry.metadata)
export const wave2ClassicBaseComponents: Record<string, { id: string; Demo: FC; codeSnippet: string }> =
  Object.fromEntries(entries.map(({ implementation }) => [implementation.id, implementation]))
