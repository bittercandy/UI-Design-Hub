import type { FC } from 'react'
import { catalog } from '../../lib/catalog'
import { CarouselSlider, FilterBar } from './Collection'
import { CollapsibleSidebar, StatusBadgeMatrix } from './Workspace'
import { CopyCodeBlock, KeyboardShortcutBar } from './Tools'
import { CurrencyInput, InlineEditableField } from './Fields'
import './wave4-classic-app.css'

function component(id: string, name: string, Demo: FC, keyboard: string, snippet: string) {
  const tokensUsed = [...new Set(Array.from(snippet.matchAll(/var\(--([\w-]+)\)/g),
    match => 'semantic.color.' + match[1]))]
  const metadata = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时停用过渡和滑动，直接显示新状态，保留焦点轮廓。' },
    tokensUsed, compatiblePresets: catalog.presets.map(p => p.id), snippet, showpiece: false as const,
  }
  // 预览用标记不写入 v1 的闭合字段集合。
  Object.defineProperty(metadata, 'showpiece', { enumerable: false })
  return { metadata, implementation: { id, Demo, codeSnippet: snippet } }
}

const entries = [
  component('classic-filter-bar', '多维组合筛选栏', FilterBar, '用方向键选择分类、状态和排序，Tab 到条件按钮后回车移除或清空。',
    '<div role="group" aria-label="筛选作品" style="color:var(--foreground)"><label>分类<select><option>图册</option><option>海报</option></select></label><label>状态<select><option>全部状态</option><option>待审核</option></select></label><label>排序<select><option>最新优先</option><option>最早优先</option></select></label><button type="button" style="background:var(--secondary);color:var(--secondary-foreground)">图册 ×</button><button type="button">清空全部</button><span role="status">共 2 项</span></div>'),
  component('classic-carousel-slider', '经典轮播画廊', CarouselSlider, '聚焦画廊后按左右键循环切换，也可用回车激活前后按钮或圆点。',
    '<section aria-label="海岸画廊" aria-roledescription="轮播" tabindex="0" style="background:var(--muted);color:var(--foreground)"><button type="button" aria-label="上一张">←</button><span role="status">1 / 3 · 晨雾入湾</span><button type="button" aria-label="第 1 张" aria-pressed="true">●</button><button type="button" aria-label="第 2 张">○</button><button type="button" aria-label="第 3 张">○</button><button type="button" aria-label="下一张">→</button></section>'),
  component('classic-collapsible-sidebar', '可折叠多级侧栏', CollapsibleSidebar, 'Tab 遍历可见项，回车切换迷你模式、开合分组或选择当前页面。',
    '<nav aria-label="工作区导航" style="background:var(--sidebar);color:var(--sidebar-foreground)"><button type="button" aria-pressed="false">迷你图标模式</button><details open><summary>资料库</summary><button type="button" aria-current="page">收件箱</button><button type="button">最近访问</button></details></nav>'),
  component('classic-status-badge-matrix', '系统健康度徽章组', StatusBadgeMatrix, 'Tab 定位服务，空格或回车切换详情并播报状态。',
    '<div role="group" aria-label="系统健康度"><button type="button" aria-pressed="true"><span style="color:var(--success)">●</span> 文件同步 · 在线</button><button type="button" aria-pressed="false"><span style="color:var(--warning)">●</span> 全文检索 · 降级</button><div role="status">所有节点同步正常。</div></div>'),
  component('classic-copy-code-block', '可复制代码片段', CopyCodeBlock, '用空格切换行号与自动换行，回车复制原始代码并播报结果。',
    '<div><strong>TypeScript</strong><button type="button" aria-pressed="true">行号</button><button type="button" aria-pressed="false">自动换行</button><button type="button">复制</button><pre style="background:var(--muted);color:var(--foreground)"><code><span aria-hidden="true">1 </span>const title = "海岸线"</code></pre><span role="status"></span></div>'),
  component('classic-currency-input', '多币种金额输入框', CurrencyInput, '方向键选择币种，输入金额或回车选用快捷金额，即时检查小数位数。',
    '<label>币种<select><option>CNY</option><option>JPY</option></select></label><label>金额<input inputmode="decimal" value="1000" style="background:var(--background);color:var(--foreground);border-color:var(--input)"></label><button type="button">1000</button><output>¥1,000.00</output>'),
  component('classic-keyboard-shortcut-bar', '局部快捷键提示条', KeyboardShortcutBar, '输入操作名或按键过滤分组，Tab 选中后回车模拟操作，不接管全局快捷键。',
    '<input type="search" aria-label="过滤快捷键"><div role="group" aria-label="导航"><button type="button">快速查找 <kbd style="color:var(--foreground);background:var(--muted)">⌘</kbd> <kbd>K</kbd></button></div><span role="status"></span>'),
  component('classic-inline-editable-field', '行内即时编辑字段', InlineEditableField, '回车开始编辑，再次回车保存，Esc 还原上次保存值，空白名称会提示错误。',
    '<label>项目名称<input value="沿岸漫步" required></label><button type="button" style="background:var(--primary);color:var(--primary-foreground)">保存</button><button type="button">取消</button>'),
]

export const wave4ClassicAppMetadata = entries.map(entry => entry.metadata)
export const wave4ClassicAppComponents: Record<string, { id: string; Demo: FC; codeSnippet: string }> =
  Object.fromEntries(entries.map(({ implementation }) => [implementation.id, implementation]))
