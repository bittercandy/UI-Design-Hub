import type { FC } from 'react'
import { catalog } from '../../lib/catalog'
import { DualMonthRange } from './Calendar'
import { RatingDistributionCard, ToastStackPreview } from './Feedback'
import { AccordionFaqSearch, BreadcrumbOverflowMenu, KbdCommandHints } from './Navigation'
import { FilePreviewCard, StepperVerticalChecklist } from './Workflow'
import './wave7-classic-ui.css'

function component(id: string, name: string, Demo: FC, keyboard: string, snippet: string) {
  const tokensUsed = [...new Set(Array.from(snippet.matchAll(/var\(--([\w-]+)\)/g),
    match => 'semantic.color.' + match[1]))]
  const metadata = {
    id, name, kind: 'component' as const, category: 'classic-core' as const, tier: 'standard' as const,
    a11y: { keyboard, reducedMotion: '减少动态效果时关闭过渡，保留文字状态和焦点轮廓。' },
    tokensUsed, compatiblePresets: catalog.presets.map(p => p.id), snippet, showpiece: false as const,
  }
  // 预览标记仅在运行时可读，序列化时遵守 v1 的闭合字段集合。
  Object.defineProperty(metadata, 'showpiece', { enumerable: false })
  return { metadata, implementation: { id, Demo, codeSnippet: snippet } }
}

const entries = [
  component('classic-accordion-faq-search', '可搜索折叠手风琴', AccordionFaqSearch, '输入关键词过滤问题与答案，Tab 到标题或批量按钮，回车展开或收起。',
    '<label>搜索常见问题<input type="search" style="border-color:var(--input)"></label><button type="button">全部展开</button><details open style="color:var(--foreground)"><summary>如何邀请成员？</summary>在团队设置中发送邀请。</details>'),
  component('classic-dual-month-range', '双月历快捷区间选择器', DualMonthRange, 'Tab 选择快捷区间或进入日历，方向键按日或周移动，回车依次确定起止日期。',
    '<div role="group" aria-label="快捷区间"><button type="button" style="background:var(--primary);color:var(--primary-foreground)">近 7 天</button><button type="button">近 30 天</button><button type="button">本季度</button></div><label>开始<input type="date" value="2026-12-28"></label><label>结束<input type="date" value="2027-01-03"></label><output aria-live="polite">2026-12-28 至 2027-01-03 · 7 天</output>'),
  component('classic-breadcrumb-overflow-menu', '深层路径面包屑', BreadcrumbOverflowMenu, '回车、空格或上下键展开中间层级，上下键或 Home、End 选项，回车进入，Esc 收起并返回触发器。',
    '<nav aria-label="面包屑" style="color:var(--foreground)"><button type="button">团队空间</button> / <details><summary aria-label="中间层级">…</summary><button type="button">品牌档案</button><button type="button">冬季刊</button></details> / <span aria-current="page">定稿</span></nav>'),
  component('classic-toast-stack-preview', '多级通知堆叠管理器', ToastStackPreview, 'Tab 到通知类型、单条关闭或全部清空按钮，回车或空格执行。',
    '<button type="button">成功</button><button type="button">警告</button><button type="button">错误</button><button type="button">信息</button><ul aria-live="polite"><li style="background:var(--card);color:var(--card-foreground)">修改已保存<button type="button" aria-label="关闭成功通知">×</button></li></ul><button type="button">全部清空</button>'),
  component('classic-rating-distribution-card', '评分分布直方图卡', RatingDistributionCard, 'Tab 到星级条，回车筛选该星评价，再次按下或选择全部恢复列表。',
    '<div role="group" aria-label="按星级筛选" style="color:var(--foreground)"><button type="button" aria-pressed="true">5 星 <meter min="0" max="100" value="50">50%</meter> 50%</button><button type="button">全部</button></div><output>5 星 · 5 条评价</output>'),
  component('classic-file-preview-card', '多格式附件预览卡', FilePreviewCard, 'Tab 到附件，回车切换预览。选择移除后可确认、取消或按 Esc 返回。',
    '<div role="group" aria-label="选择附件"><button type="button" aria-pressed="true">PDF</button><button type="button">图片</button><button type="button">表格</button><button type="button">压缩包</button></div><figure style="background:var(--muted);color:var(--foreground)"><figcaption>冬季刊.pdf · 2.4 MB · 12 页</figcaption></figure><button type="button">移除</button>'),
  component('classic-stepper-vertical-checklist', '纵向校验步骤清单', StepperVerticalChecklist, '回车展开可用步骤，填写后回车校验，完成当前步才可进入下一步。',
    '<ol style="color:var(--foreground)"><li aria-current="step"><label>项目名称<input required style="border-color:var(--input)"></label><button type="button">标记完成</button></li><li><button type="button" disabled>指定负责人</button></li><li><button type="button" disabled>提交审核</button></li></ol>'),
  component('classic-kbd-command-hints', '全局快捷键分组对照表', KbdCommandHints, 'Tab 到分类或平台，回车或空格切换，按分组阅读命令和键帽。',
    '<div role="group" aria-label="键盘平台"><button type="button" aria-pressed="true">macOS</button><button type="button" aria-pressed="false">Windows</button></div><h4>导航</h4><p>打开命令面板 <kbd style="background:var(--muted);color:var(--foreground)">⌘</kbd> <kbd>K</kbd></p>'),
]

export const wave7ClassicUiMetadata = entries.map(entry => entry.metadata)
export const wave7ClassicUiComponents: Record<string, { id: string; Demo: FC; codeSnippet: string }> =
  Object.fromEntries(entries.map(({ implementation }) => [implementation.id, implementation]))
