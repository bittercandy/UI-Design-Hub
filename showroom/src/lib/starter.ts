import registry from '../generated/components-catalog.json'
import { AXES, AXIS_CN, MODES, findPreset, option, type Dims, type Look, type Mode } from './catalog'
import { kit } from './exporters'
import { check } from './rules'
import { PARAM } from './url'

export function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

// 同步复用 exportFiles 的编译数据，不触发整包导出和摘要计算。测试逐字节核对 tokens.css。
function tokensCss(dims: Dims, mode: Mode): string {
  const { base, palette, surface, density, typography } = kit.sets
  const block = (selector: string, variant: Mode) => {
    const vars = {
      ...palette[dims.palette][variant].vars, ...base.vars, ...surface[dims.surface].vars,
      ...density[dims.density].vars, ...typography[dims.typography].vars
    }
    const lines = Object.entries(vars).map(([key, value]) => `  ${key}: ${value};`)
    return `${selector} {\n${lines.join('\n')}\n}\n`
  }
  const dark = mode === 'dark' ? ':root:where(:not(.light)),\n.dark' : '.dark'
  // style 是原始文本，保留字体引号和内嵌纹理，用 CSS 转义阻断结束标签。
  return (block(':root', 'light') + '\n' + block(dark, 'dark')).replaceAll('<', '\\3c ')
}

const swatches = [
  ['background', '背景'], ['foreground', '正文'], ['primary', '主色'], ['accent', '强调'],
  ['success', '成功'], ['warning', '警告'], ['destructive', '危险'], ['info', '信息']
] as const

const byId = new Map(registry.items.map(item => [item.id, item]))

function selectionHtml(ids: readonly string[]): string {
  const rows = [...new Set(ids)].map(id => {
    const item = byId.get(id)
    if (!item) return ''
    const kind = item.kind === 'block' ? '页面区块' : '组件'
    return `<li><span>${kind} · ${escapeHtml(item.name)}</span><code>${escapeHtml(item.id)}</code></li>`
  }).join('')
  return rows ? `<ul class="selection">${rows}</ul>` : '<p>尚未选择组件或区块。请在组件画廊中加入清单后重新导出。</p>'
}

const styles = `
* { box-sizing: border-box; }
html.light { color-scheme: light; }
html.dark { color-scheme: dark; }
body {
  margin: 0; color: var(--foreground); background: var(--background) var(--surface-texture);
  font: var(--typo-weight-body) var(--density-text-base)/var(--density-leading) var(--typo-body);
  overflow-wrap: anywhere;
}
main { max-width: 72rem; margin: auto; padding: 4em 5%; }
h1, h2, h3, p, ul, dl, dd { margin: 0; }
ul { list-style: none; padding: 0; }
h1, h2, h3 {
  font-family: var(--typo-heading); font-weight: var(--typo-weight-heading);
  letter-spacing: var(--typo-tracking-heading); line-height: 1.2;
}
h1 { font-size: calc(3em * var(--typo-scale-ratio)); margin: .3em 0 .55em; }
h2 { font-size: calc(1em * var(--typo-scale-ratio)); margin-bottom: 1em; }
h3 { font-size: calc(1.65em * var(--typo-scale-ratio)); margin-bottom: .5em; }
code, small, dt { color: var(--muted-foreground); font-size: .9em; }
code { font-family: var(--typo-mono); }
dl, .selection li, .row { display: flex; flex-wrap: wrap; align-items: center; gap: 1em; }
dl { column-gap: 3em; }
dd { font-weight: var(--typo-weight-strong); }
section { margin-top: 2.5em; border-top: 1px solid var(--border); padding-top: 1.5em; }
.palette { display: grid; grid-template-columns: repeat(4, 1fr); gap: .6em; }
.palette li { min-width: 0; }
.palette span {
  display: block; height: 4em; border: 1px solid var(--border);
  border-radius: var(--radius); margin-bottom: .5em;
}
.palette code { display: block; }
.samples { display: grid; grid-template-columns: 1.2fr 1fr; gap: 3em; }
article { padding-block: 1em; }
article p { margin-bottom: 1.25em; max-width: 36em; }
.card {
  padding: calc(6 * var(--density-unit)); background: var(--card); color: var(--card-foreground);
  border: var(--surface-border-width) solid var(--border); border-radius: var(--radius);
  box-shadow: var(--surface-shadow-md);
}
.row, .selection li { justify-content: space-between; }
.badge { background: var(--secondary); color: var(--secondary-foreground); padding: .2em .7em; border-radius: var(--radius); }
label { display: block; margin: 1em 0; }
input, button {
  font: inherit; border-radius: var(--radius); padding: .45em .85em;
  min-height: max(var(--base-touch-min), var(--density-control-md));
}
input {
  display: block; width: 100%; background: var(--background); color: var(--foreground);
  border: 1px solid var(--input); margin-top: .3em;
}
button {
  background: var(--primary); color: var(--primary-foreground); cursor: pointer; border: 0;
  transition: transform var(--base-duration-press) var(--base-ease-out);
}
button:hover { text-decoration: underline; }
button:active { transform: translateY(.1em); }
:focus-visible { outline: 2px solid var(--ring); outline-offset: .2em; }
.selection li { padding: .8em 0; border-bottom: 1px solid var(--border); }
@media (max-width: 44rem) {
  .samples { grid-template-columns: 1fr; gap: 0; }
  .palette { grid-template-columns: repeat(2, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  button, button:active { transition: none; transform: none; }
}
`

export function generateStarterHtml(look: Look, mode: Mode, selectedIds: readonly string[] = []): string {
  const preset = findPreset(look.base)
  if (!preset || !MODES.includes(mode)) throw new Error('无效预设或模式')
  const { dims } = look
  const labels = AXES.map(axis => {
    const entry = option(axis, dims[axis])
    if (!entry) throw new Error('无效维度 ' + axis)
    return `<div><dt>${escapeHtml(AXIS_CN[axis])}</dt><dd>${escapeHtml(entry.name)}</dd></div>`
  }).join('')
  const broken = check(dims, [mode])
  if (broken) throw new Error(broken.rule.id + ' ' + broken.rule.reason)

  const attrs = AXES.map(axis => `data-${PARAM[axis]}="${escapeHtml(dims[axis])}"`).join(' ')
  const palette = swatches.map(([token, name]) =>
    `<li><span style="background:var(--${escapeHtml(token)})"></span>${escapeHtml(name)}<code>--${escapeHtml(token)}</code></li>`
  ).join('')
  const id = escapeHtml(preset.id)
  const title = escapeHtml(preset.name)
  return `<!doctype html>
<html lang="zh-CN" class="${escapeHtml(mode)}" data-mode="${escapeHtml(mode)}" data-preset="${id}" ${attrs}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${id} ${title} · 主题样张</title>
<style>${tokensCss(dims, mode)}</style>
<style>${styles}</style>
</head>
<body>
<main>
  <header>
    <code>${id} / ${mode === 'dark' ? '深色' : '浅色'}</code>
    <h1>${title}</h1>
    <dl>${labels}</dl>
  </header>
  <section>
    <h2>语义色板</h2>
    <ul class="palette">${palette}</ul>
  </section>
  <div class="samples">
    <section>
      <h2>字阶与正文</h2>
      <article>
        <h3>城市的第一班渡轮</h3>
        <p>清晨六点，码头的灯还亮着。船头推开一层薄雾，沿岸的屋檐和桥墩慢慢显出轮廓。有人摊开报纸，有人靠着窗，等第一束阳光落到江面上。</p>
        <small>渡口手记 · No. 07 / 06:15</small>
      </article>
    </section>
    <section>
      <h2>交互预览</h2>
      <form class="card" autocomplete="off">
        <div class="row"><strong>编辑手记</strong><span class="badge">草稿</span></div>
        <label>标题<input type="text" value="城市的第一班渡轮"></label>
        <label>作者<input type="text" value="林舟"></label>
        <button type="reset">恢复原文</button>
      </form>
    </section>
  </div>
  <section>
    <h2>已选组件与区块</h2>
    ${selectionHtml(selectedIds)}
  </section>
</main>
</body>
</html>
`
}
