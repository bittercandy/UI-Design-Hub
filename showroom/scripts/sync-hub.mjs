// 同步 Hub 构建产物到 showroom/src/generated/（只读消费，不复制手写数据）。
// 1. 运行 `node scripts/hub.mjs build` 生成 dist/catalog.json 与 dist/showroom-themes.css；
// 2. 原样拷贝这两个文件；
// 3. 从 templates/theme.css 去掉 @import 行，得到 Tailwind v4 的 @theme inline 映射；
// 4. 用 hub.mjs 的 loadHub() 导出浏览器端导出器所需的 Token 集合（export-kit.json）。
// 5. 原样同步组件与区块注册表（components-catalog.json）。
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const showroom = resolve(import.meta.dirname, '..')
const root = resolve(showroom, '..')
const out = join(showroom, 'src', 'generated')
mkdirSync(out, { recursive: true })

execFileSync(process.execPath, [join(root, 'scripts', 'hub.mjs'), 'build'], { cwd: root, stdio: 'inherit' })

for (const file of ['catalog.json', 'showroom-themes.css']) {
  copyFileSync(join(root, 'dist', file), join(out, file))
}

const themeTemplate = readFileSync(join(root, 'templates', 'theme.css'), 'utf8')
const themeInline = themeTemplate.split('\n').filter(line => !line.startsWith('@import')).join('\n')
writeFileSync(join(out, 'theme.css'),
  '/* generated from templates/theme.css by showroom/scripts/sync-hub.mjs · do not edit */\n' + themeInline.trimStart())

const { loadHub } = await import(pathToFileURL(join(root, 'scripts', 'hub.mjs')).href)
const { sets } = loadHub()
const registry = JSON.parse(readFileSync(join(root, 'registry', 'token-registry.json'), 'utf8'))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const kit = {
  hub: pkg.name,
  hubVersion: pkg.version,
  sets,
  contrastPairs: registry.contrastPairs,
  templates: {
    design: readFileSync(join(root, 'templates', 'DESIGN.md.tmpl'), 'utf8'),
    theme: themeTemplate
  }
}
writeFileSync(join(out, 'export-kit.json'), JSON.stringify(kit))
copyFileSync(join(root, 'registry', 'components-registry.json'), join(out, 'components-catalog.json'))
console.log('showroom: synced catalog.json, showroom-themes.css, theme.css, export-kit.json, components-catalog.json')
