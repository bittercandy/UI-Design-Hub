import type { FC } from 'react'
import { catalog } from '../../lib/catalog'
import { ComboboxAsyncSearch, InlineTagAutocomplete } from './Suggestions'
import { DateTimeTzPicker, SegmentedPillSwitch, SliderDualBounds } from './Controls'
import { FileUploadQueue } from './Queue'
import { FormDirtyGuardBar, MaskedSecretInput } from './Editing'
import './wave8-classic-forms.css'

function component(id: string, name: string, Demo: FC, keyboard: string, snippet: string) {
  const tokensUsed = [...new Set(Array.from(snippet.matchAll(/var\(--([\w-]+)\)/g),
    match => 'semantic.color.' + match[1]))]
  const metadata = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    a11y: { keyboard, reducedMotion: '减弱动态效果时关闭过渡与动画，保留焦点轮廓和文字反馈。' },
    tokensUsed, compatiblePresets: catalog.presets.map(p => p.id), snippet, showpiece: false as const,
  }
  // v1 仅序列化 schema 内的字段。
  Object.defineProperty(metadata, 'showpiece', { enumerable: false })
  return { metadata, implementation: { id, Demo, codeSnippet: snippet } }
}

const entries = [
  component('classic-combobox-async-search', '异步联想下拉选择器', ComboboxAsyncSearch, '输入关键词筛选工作区，上下键浏览，Enter 确认，Esc 收起。',
    '<label>所属工作区<input role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="workspace-options" style="border-color:var(--input)"></label><ul id="workspace-options" role="listbox" aria-label="工作区建议"><li role="option" aria-selected="true">设计部 · 上海</li></ul><span role="status">找到 1 个工作区</span>'),
  component('classic-date-time-tz-picker', '日期时间与时区选择器', DateTimeTzPicker, 'Tab 依次调整日期、时间和固定偏移时区，实时读取 UTC 预览。',
    '<label>日期<input type="date" value="2026-12-28"></label><label>当地时间<input type="time" value="09:30"></label><label>时区<select><option>上海 · UTC+08:00</option><option>UTC</option></select></label><output style="color:var(--foreground)">UTC 2026-12-28 01:30</output>'),
  component('classic-slider-dual-bounds', '双滑块数值区间选择器', SliderDualBounds, 'Tab 切换上下限，方向键或加减按钮逐步调整，两个端点不能交叉。',
    '<label>最小值<input type="range" min="0" max="80" step="5" value="20"></label><label>最大值<input type="range" min="20" max="100" step="5" value="80"></label><output style="color:var(--foreground)">20 至 80 分</output>'),
  component('classic-segmented-pill-switch', '多段式胶囊切换器', SegmentedPillSwitch, '左右键循环选择，Home 和 End 跳至首尾，空格或回车选中。',
    '<div role="group" aria-label="筛选稿件"><button type="button" aria-pressed="true" style="background:var(--primary);color:var(--primary-foreground)">全部 <span>24</span></button><button type="button" aria-pressed="false">待审 <span>6</span></button><button type="button" aria-pressed="false">已发布 <span>18</span></button></div>'),
  component('classic-inline-tag-autocomplete', '行内标签自动补全输入框', InlineTagAutocomplete, '上下键浏览建议，回车添加，Esc 收起，空输入时按 Backspace 移除末项。',
    '<button type="button" aria-label="移除 摄影" style="background:var(--muted);color:var(--foreground)">摄影 ×</button><label>添加标签<input list="topic-options"></label><datalist id="topic-options"><option value="专栏"></option></datalist><span role="status">已添加 摄影</span>'),
  component('classic-file-upload-queue', '多文件上传队列卡', FileUploadQueue, 'Tab 到添加或各文件操作，回车暂停、继续、重试或移除。',
    '<button type="button">添加示例文件</button><p style="color:var(--foreground)">封面.pdf <span role="status">上传中</span></p><progress aria-label="封面.pdf 上传进度" value="40" max="100"></progress><button type="button">暂停</button><button type="button">移除</button>'),
  component('classic-form-dirty-guard-bar', '表单未保存变更保护条', FormDirtyGuardBar, '编辑后 Tab 到保护条，回车还原或保存更改，焦点返回名称框。',
    '<label>刊物名称<input value="冬季刊" required></label><span role="status">有未保存的更改</span><button type="button">还原更改</button><button type="button" style="background:var(--primary);color:var(--primary-foreground)">保存更改</button>'),
  component('classic-masked-secret-input', '敏感密钥掩码输入框', MaskedSecretInput, 'Tab 到密钥框输入，回车或空格切换显隐、重新生成或复制，读取复制回执。',
    '<label>示例密钥<input type="password" placeholder="demo_••••••••" style="border-color:var(--input)"></label><button type="button" aria-pressed="false">显示</button><button type="button">重新生成</button><button type="button">复制密钥</button><span role="status">已复制密钥</span>'),
]

export const wave8ClassicFormsMetadata = entries.map(entry => entry.metadata)
export const wave8ClassicFormsComponents: Record<string, { id: string; Demo: FC; codeSnippet: string }> =
  Object.fromEntries(entries.map(({ implementation }) => [implementation.id, implementation]))
