const axes = { palette: '配色', surface: '表面', density: '密度', typography: '排版' }
const swatches = {
  background: '背景', foreground: '正文', primary: '主色', accent: '强调',
  success: '成功', warning: '警告', destructive: '危险', info: '信息'
}

function escapeHtml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

// Keep the compiled sheet separate from the sample rules. A data URL preserves
// its bytes (including embedded textures) and works offline with JS disabled.
export function renderStarterHtml({ preset, mode, tokensCss, hubMeta }) {
  if (mode !== 'light' && mode !== 'dark') throw new Error('Unknown mode ' + mode)
  const dims = hubMeta?.dims ?? preset.dims
  const id = escapeHtml(preset.id)
  const name = escapeHtml(preset.name)
  const attrs = Object.keys(axes).map(axis =>
    `data-${axis === 'typography' ? 'typo' : axis}="${escapeHtml(dims[axis])}"`).join(' ')
  const labels = Object.entries(axes).map(([axis, label]) =>
    `<div><dt>${label}</dt><dd>${escapeHtml(dims[axis])}</dd></div>`).join('')
  const colors = Object.entries(swatches).map(([token, label]) =>
    `<li><span style="background:var(--${token})"></span>${label}<code>--${token}</code></li>`).join('')
  const sheet = Buffer.from(tokensCss, 'utf8').toString('base64')
  return `<!doctype html>
<html lang="zh-CN" class="${mode}" data-mode="${mode}" data-preset="${id}" ${attrs}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${id} ${name} · 主题样张</title>
<link rel="stylesheet" href="data:text/css;base64,${sheet}">
<style>
* { box-sizing: border-box; }
html.light { color-scheme: light; }
html.dark { color-scheme: dark; }
body {
  margin: 0; color: var(--foreground); background: var(--background) var(--surface-texture);
  font: var(--typo-weight-body) var(--density-text-base)/var(--density-leading) var(--typo-body);
  overflow-wrap: anywhere;
}
main { max-width: 72rem; margin: auto; padding: 3em 5%; }
h1, h2, p, dl, dd, ul { margin: 0; }
h1, h2 {
  font-family: var(--typo-heading); font-weight: var(--typo-weight-heading);
  letter-spacing: var(--typo-tracking-heading); line-height: 1.2;
}
h1 { font-size: calc(3 * var(--density-text-base) * var(--typo-scale-ratio)); margin: .3em 0 .6em; }
h2 { font-size: calc(var(--density-text-base) * var(--typo-scale-ratio)); margin-bottom: 1em; }
code, dt, small { color: var(--muted-foreground); }
code, dd { font-family: var(--typo-mono); }
dl, .row { display: flex; align-items: center; flex-wrap: wrap; gap: 1em 3em; }
.row { justify-content: space-between; }
dd { font-weight: var(--typo-weight-strong); }
section { border-top: 1px solid var(--border); margin-top: 2.5em; padding-top: 1.5em; }
ul { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1em; list-style: none; padding: 0; }
li span { display: block; height: 4em; border: 1px solid var(--border); border-radius: var(--radius); margin-bottom: .5em; }
li code { display: block; }
.samples { display: grid; grid-template-columns: 1.2fr 1fr; gap: 3em; }
article { padding-block: 1em; }
article h2 { font-size: calc(1.7 * var(--density-text-base) * var(--typo-scale-ratio)); margin: .5em 0; }
article p { max-width: 36em; margin-bottom: 1em; }
form {
  padding: calc(6 * var(--density-unit)); color: var(--card-foreground); background: var(--card);
  border: var(--surface-border-width) solid var(--border); border-radius: var(--radius);
  ${dims.surface === 'flat' ? '' : 'box-shadow: var(--surface-shadow-md);'}
}
.badge { padding: .2em .7em; border-radius: var(--radius); background: var(--secondary); color: var(--secondary-foreground); }
label { display: block; margin: 1em 0; }
input, button {
  font: inherit; border-radius: var(--radius); padding: .45em .85em;
  min-height: max(var(--base-touch-min), var(--density-control-md));
}
input {
  display: block; width: 100%; margin-top: .3em; border: 1px solid var(--input);
  background: var(--background); color: var(--foreground);
}
button {
  background: var(--primary); color: var(--primary-foreground); border: 0; cursor: pointer;
  transition: transform var(--base-duration-press) var(--base-ease-out);
}
button:hover { text-decoration: underline; }
button:active { transform: translateY(.1em); }
:focus-visible { outline: 2px solid var(--ring); outline-offset: .2em; }
@media (max-width: 44rem) {
  .samples { grid-template-columns: 1fr; gap: 0; }
  ul { grid-template-columns: repeat(2, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  button, button:active { transition: none; transform: none; }
}
</style>
</head>
<body>
<main>
  <header>
    <div class="row">
      <code>${id} / 主题样张</code>
      <button type="button" id="toggle-mode" aria-pressed="${mode === 'dark'}">深色模式</button>
    </div>
    <h1>${name}</h1>
    <dl>${labels}</dl>
  </header>
  <section>
    <h2>语义色板</h2>
    <ul>${colors}</ul>
  </section>
  <div class="samples">
    <section>
      <article>
        <small>渡口手记 · No. 07</small>
        <h2>城市的第一班渡轮</h2>
        <p>清晨六点，码头的灯还亮着。船头推开一层薄雾，沿岸的屋檐和桥墩慢慢显出轮廓。有人摊开报纸，有人靠着窗，等第一束阳光落到江面上。</p>
        <small>林舟 · 06:15</small>
      </article>
    </section>
    <section>
      <form autocomplete="off">
        <div class="row"><strong>编辑手记</strong><span class="badge">草稿</span></div>
        <label>标题<input type="text" value="城市的第一班渡轮"></label>
        <label>作者<input type="text" value="林舟"></label>
        <button type="reset">恢复原文</button>
      </form>
    </section>
  </div>
</main>
<script>
const root = document.documentElement
const toggle = document.getElementById('toggle-mode')
toggle.addEventListener('click', () => {
  const dark = root.dataset.mode !== 'dark'
  root.dataset.mode = dark ? 'dark' : 'light'
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
  toggle.setAttribute('aria-pressed', String(dark))
})
</script>
</body>
</html>
`
}
