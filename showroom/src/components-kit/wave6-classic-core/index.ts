import type { FC } from 'react'
import { catalog } from '../../lib/catalog'
import { ConfirmInlinePopover, CopyFieldRow } from './Access'
import { KeyValueEditor } from './KeyValue'
import { CountdownTimerPill, MultiStepProgressBar } from './Progress'
import { SearchHighlightList } from './Search'
import { ShortcutsCheatStrip } from './Shortcuts'
import { PinTabsBar } from './Tabs'
import './wave6-classic-core.css'

function component(id: string, name: string, Demo: FC, keyboard: string, snippet: string) {
  const tokensUsed = [...new Set(Array.from(snippet.matchAll(/var\(--([\w-]+)\)/g),
    match => 'semantic.color.' + match[1]))]
  const metadata = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时关闭过渡，状态仍由文字、图标和焦点轮廓表达。' },
    tokensUsed, compatiblePresets: catalog.presets.map(p => p.id), snippet, showpiece: false as const,
  }
  // 预览标记不写入 v1 的闭合字段集合。
  Object.defineProperty(metadata, 'showpiece', { enumerable: false })
  return { metadata, implementation: { id, Demo, codeSnippet: snippet } }
}

const entries = [
  component('classic-copy-field-row', '凭据复制行', CopyFieldRow, 'Tab 到字段自动全选，再到显隐或复制按钮，按回车或空格执行并播报结果。',
    '<div style="display:flex;align-items:end;gap:.5em;color:var(--foreground)"><label>访问令牌<input readonly value="••••••••••••7f3a" style="background:var(--background);border-color:var(--input)"></label><button type="button">显示</button><button type="button">复制</button><span role="status"></span></div>'),
  component('classic-confirm-inline-popover', '行内二次确认浮层', ConfirmInlinePopover, '回车打开浮层并聚焦取消按钮，Tab 到确认按钮，Esc 取消并把焦点还给触发按钮。',
    '<button type="button" aria-haspopup="dialog" aria-expanded="true">停用</button><div role="dialog" aria-label="确认停用密钥" style="background:var(--popover);color:var(--popover-foreground)"><p>停用后，2 个服务会立即断开。</p><button type="button">取消</button><button type="button" style="background:var(--destructive);color:var(--destructive-foreground)">确认停用</button></div>'),
  component('classic-pin-tabs-bar', '可固定多页签栏', PinTabsBar, '左右方向键切换页签，Home 和 End 到两端，Delete 关闭并移焦到相邻页签，Tab 到固定与恢复按钮。',
    '<div role="tablist" aria-label="打开的页面" style="border-bottom:1px solid var(--border)"><button type="button" role="tab" aria-selected="false" tabindex="-1" style="color:var(--muted-foreground)">航线总览（已固定）</button><button type="button" role="tab" aria-selected="true" style="color:var(--foreground);border-bottom:2px solid var(--primary)">潮汐表</button></div><button type="button">恢复页签</button>'),
  component('classic-search-highlight-list', '搜索高亮列表', SearchHighlightList, '输入关键词实时筛选，上下方向键循环选中结果，Esc 清空搜索。',
    '<label>搜索帮助文档<input type="search" value="API" style="border-color:var(--input)"></label><ul style="color:var(--foreground)"><li>轮换 <mark style="background:var(--accent);color:var(--accent-foreground)">API</mark> 密钥</li></ul><span role="status">1 篇文档</span>'),
  component('classic-key-value-editor', '键值对编辑器', KeyValueEditor, 'Tab 依次经过键名、值和删除按钮，添加后聚焦新键名，删除后聚焦相邻项。',
    '<div style="color:var(--foreground)"><input aria-label="键名" value="LOG_LEVEL" style="border-color:var(--input)"><input aria-label="值" value="info"><button type="button" aria-label="删除 LOG_LEVEL">删除</button></div><button type="button">添加一项</button><pre style="background:var(--muted)">{ "LOG_LEVEL": "info" }</pre>'),
  component('classic-countdown-timer-pill', '倒计时提醒胶囊', CountdownTimerPill, 'Tab 到开始、暂停或重置按钮，回车或空格执行，跨过 1 分钟和 15 秒时播报。',
    '<div style="display:inline-flex;gap:.5em;padding:.25em 1em;background:var(--warning);color:var(--warning-foreground)">座位保留 <strong role="timer">0:48</strong></div><button type="button">暂停</button><button type="button">重置</button><span role="status">剩余不足 1 分钟</span>'),
  component('classic-multi-step-progress-bar', '子任务阶段进度条', MultiStepProgressBar, 'Tab 到阶段按钮，回车展开子任务，空格勾选后总进度随之更新。',
    '<div role="progressbar" aria-label="开店筹备总进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" style="background:var(--muted)"><div style="width:50%;height:.5em;background:var(--primary)"></div></div><details open style="color:var(--foreground)"><summary>场地 1 / 2</summary><label><input type="checkbox" checked>签订租约</label><label><input type="checkbox">办理营业执照</label></details>'),
  component('classic-shortcuts-cheat-strip', '快捷键速查条', ShortcutsCheatStrip, 'Tab 到视图筛选或快捷键，回车或空格筛选、播报说明，再按一次收起说明。',
    '<div style="color:var(--foreground)"><button type="button" aria-pressed="true"><kbd style="background:var(--muted);border-color:var(--border)">Ctrl</kbd> <kbd style="background:var(--muted);border-color:var(--border)">K</kbd> 命令面板</button><span role="status">搜索页面、成员和操作，按 Enter 直接执行。</span></div>'),
]

export const wave6ClassicCoreMetadata = entries.map(entry => entry.metadata)
export const wave6ClassicCoreComponents: Record<string, { id: string; Demo: FC; codeSnippet: string }> =
  Object.fromEntries(entries.map(({ implementation }) => [implementation.id, implementation]))
