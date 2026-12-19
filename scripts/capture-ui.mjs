#!/usr/bin/env node
// Host only. --root showroom/dist [--case GOV-01] --out <run-dir>
// Or --review path/to/review.html --out <run-dir> [--playwright <module path>].
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { release } from 'node:os'
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import pilot from '../tests/fixtures/taste/pilot.json' with { type: 'json' }

const origin = 'https://hub.invalid'
const wrapper = '/__capture__.html'
const timeout = 8000
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const elapsed = start => Math.round(performance.now() - start)
const mime = new Map(Object.entries({
  html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', ico: 'image/x-icon'
}))

// Validate the raw spelling before URL parsers can silently discard dot segments.
// Requests only select preloaded bytes. No request path ever reaches the filesystem.
export function assetPath(url) {
  if (!url.startsWith(origin + '/')) return null
  const raw = url.slice(origin.length).split(/[?#]/, 1)[0]
  if (raw === '/') return '/index.html'
  if (/[\x00-\x1f\\]|%2f|%5c/i.test(raw)) return null
  try {
    const path = decodeURIComponent(raw)
    if (/[\x00-\x1f\\%:?#]/.test(path) || path.slice(1).split('/').some(s => !s || s.startsWith('.'))) return null
    return path
  } catch {
    return null
  }
}

export function readAssets(root, review = false) {
  if (lstatSync(root).isSymbolicLink()) throw new Error('Symlink root refused')
  const base = realpathSync(root)
  const assets = new Map()
  function visit(dir) {
    for (const name of review ? ['review.html'] : readdirSync(dir).sort()) {
      if (name.startsWith('.')) continue
      const file = join(dir, name)
      const stat = lstatSync(file)
      if (stat.isSymbolicLink() || realpathSync(file) !== file) throw new Error('Unsafe asset path: ' + file)
      if (!review && stat.isDirectory()) { visit(file); continue }
      const contentType = mime.get(extname(name).slice(1).toLowerCase())
      if (!stat.isFile() || !contentType) continue
      const key = '/' + relative(base, file).split(sep).join('/')
      const body = readFileSync(file)
      assets.set(key, { body, contentType })
    }
  }
  visit(base)
  if (!assets.has(review ? '/review.html' : '/index.html')) throw new Error('Missing capture entry in ' + root)
  return assets
}

export function cacheKey({ assets, fixture = pilot, environment, script, locks, plan }) {
  const files = [...assets.keys()].sort().map(name => [name, sha256(assets.get(name).body)])
  // Keep array order (the action plan), but canonicalize named inputs such as lock digests.
  return sha256(JSON.stringify({ files, fixture, environment, script, locks, plan }, (_, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
  }))
}

export function matrix(id, review = false) {
  if (id !== undefined && !Object.hasOwn(pilot.cases, id)) throw new Error('Unknown --case ' + id)
  const jobs = []
  for (const preset of id ? [id] : Object.keys(pilot.cases)) {
    function add(kind, scene, viewport = pilot.viewports[0], theme = 'light', reverseAt) {
      const route = review ? '/review.html' : '/?view=signature&preset=' + preset + '&mode=' + theme
        + (kind === 'shell' ? '' : '&signatureFrame=1')
      jobs.push({ preset, route, viewport, theme, scene, kind, reverseAt })
    }
    for (const viewport of pilot.viewports) {
      for (const theme of pilot.themes) for (const scene of pilot.scenes) add('static', scene, viewport, theme)
    }
    if (review) {
      for (const scene of pilot.reviewExtras) add('preview', scene)
    } else {
      add('shell', 'default')
      for (const ratio of pilot.reverseAt) add('reverse', 'default', undefined, undefined, ratio)
    }
    add('reduced', review ? 'pressed' : 'default')
  }
  return jobs
}

function frameHTML({ viewport: { width, height }, route }) {
  return '<!doctype html><style>body{margin:0}iframe{display:block;border:none}</style>' +
    '<iframe name="canvas" width="' + width + '" height="' + height + '" src="' +
    route.replaceAll('&', '&amp;') + '"></iframe>'
}

export async function isolate(context, assets, job, errors) {
  const framed = job.route.endsWith('&signatureFrame=1')
  await context.route('**/*', async route => {
    const req = route.request()
    const key = assetPath(req.url())
    const asset = framed && key === wrapper
      ? { contentType: 'text/html', body: frameHTML(job) } : assets.get(key)
    if (req.method() !== 'GET' || !asset) {
      errors.push('Blocked request: ' + req.method() + ' ' + (key ?? 'external or unsafe URL'))
      return route.abort('blockedbyclient')
    }
    return route.fulfill(asset)
  })
  await context.routeWebSocket(/.*/, ws => {
    errors.push('Blocked WebSocket')
    return ws.close()
  })
  await context.addInitScript(freeze => {
    let seed = 15
    Math.random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
    if (freeze) {
      // GOV-01 decrements its own counter independently of Date.now().
      const interval = window.setInterval.bind(window)
      window.setInterval = (fn, ms, ...args) => interval(fn, ms === 1000 ? 2147483647 : ms, ...args)
    }
  }, job.kind === 'static' && framed && job.preset === 'GOV-01')
  const page = await context.newPage()
  context.on('page', popup => {
    errors.push('Blocked popup')
    return popup.close()
  })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('requestfailed', req => errors.push(req.failure()?.errorText ?? 'Failed request'))
  page.setDefaultTimeout(timeout)
  if (job.kind === 'static') await page.clock.setFixedTime(new Date('2026-12-19T08:00:00Z'))
  await page.goto(origin + (framed ? wrapper : job.route), { waitUntil: 'load' })
  const frame = framed ? page.frame({ name: 'canvas' }) : page
  if (!frame) throw new Error('Missing signature iframe')
  return { page, frame }
}

// These functions run in the selected document, never in the iframe wrapper.
async function setReview(patch) {
  const api = window.review
  if (!api || !['setState', 'ready', 'snapshot'].every(k => typeof api[k] === 'function')) return null
  await api.setState(patch)
  if (await api.ready() === false) throw new Error('review.ready() returned false')
  return api.snapshot()
}

async function measure(selector) {
  const target = selector === 'body' ? document.documentElement : document.querySelector(selector)
  await document.fonts.ready
  await Promise.all([...document.images].map(img => img.decode()))
  let previous
  for (let i = 0; i < 60; i++) {
    await new Promise(requestAnimationFrame)
    const { x, y, width, height } = target.getBoundingClientRect()
    const rect = [x, y, width, height].join(',')
    if (previous === rect && width > 0 && height > 0) break
    if (i === 59) throw new Error('Layout did not stabilize')
    previous = rect
  }
  return {
    width: innerWidth, height: innerHeight, overflow: document.documentElement.scrollWidth - innerWidth,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    theme: document.querySelector('#root > [data-surface]')?.style.colorScheme,
    heading: selector === 'body' ? null : target.innerText.replace(/[\s/]+/g, '').toLowerCase(),
    shell: !!document.querySelector('[aria-label="检查器"]')
  }
}

// React updates aria-pressed on a microtask. Sample the real animation timeline
// when present. For instant switches report a timed rapid toggle, never fake progress.
async function reverse({ choices, initial, alternate, ratio }) {
  const buttons = [...document.querySelectorAll(choices)]
  const selected = () => buttons.flatMap((el, i) => el.getAttribute('aria-pressed') === 'true' ? [i] : [])
  const a = buttons[initial], b = buttons[alternate]
  const start = selected()
  b.scrollIntoView({ block: 'center', behavior: 'instant' })
  b.click()
  await Promise.resolve()
  const middle = selected()
  const animations = () => [a, b].flatMap(el => el.getAnimations({ subtree: true }))
    .filter(anim => Number.isFinite(anim.effect.getComputedTiming().endTime))
  const active = animations().sort((x, y) => y.effect.getComputedTiming().endTime - x.effect.getComputedTiming().endTime)[0]
  const duration = active?.effect.getComputedTiming().endTime || 180
  const before = performance.now()
  await new Promise(done => setTimeout(done, duration * ratio))
  const progress = active?.effect.getComputedTiming().progress ?? null
  const delayMs = performance.now() - before
  a.click()
  await Promise.resolve()
  await Promise.allSettled(animations().map(anim => anim.finished))
  return { start, middle, end: selected(), progress, delayMs, animated: !!active }
}

async function inspect(frame, job, row) {
  const { preset, theme, scene, viewport, kind } = job
  const config = pilot.cases[preset]
  const review = job.route === '/review.html'
  const check = (name, actual, expected) => row.assertions.push({
    name, actual: actual ?? null, expected, pass: JSON.stringify(actual) === JSON.stringify(expected)
  })
  if (review) {
    const patch = { preset, viewport, theme, mode: theme, scene, reducedMotion: kind === 'reduced' }
    const snapshot = await frame.evaluate(setReview, patch)
    const state = snapshot?.state ?? snapshot
    if (!state || !(state.theme ?? state.mode) || !state.scene) throw new CoverageError('Missing review contract or theme/scene')
    row.snapshot = snapshot
    check('scene', state.scene, scene)
    check('theme', state.theme ?? state.mode, theme)
    if (state.preset != null) check('preset', state.preset, preset)
    if (state.viewport?.width != null) {
      check('snapshot viewport', [state.viewport.width, state.viewport.height], [viewport.width, viewport.height])
    }
    if (snapshot.errors != null) check('review errors', snapshot.errors, [])
  } else {
    await frame.locator('h1').filter({ hasText: new RegExp(config.title.replaceAll(' ', '[\\s/]*'), 'i') }).first().waitFor()
    if (kind === 'static' && scene !== 'default') {
      const { selector, value, result } = config[scene]
      const field = frame.locator(selector)
      await field.fill(value)
      check('field', await field.inputValue(), value)
      const focus = result ? frame.locator(result) : field
      await focus.scrollIntoViewIfNeeded()
      check('scene visible', await focus.isVisible(), true)
    }
    if (kind === 'reverse') {
      const motion = await frame.evaluate(reverse, { ...config, ratio: job.reverseAt })
      row.motion = motion
      check('A → B → A', [motion.start, motion.middle, motion.end],
        [[config.initial], [config.alternate], [config.initial]])
    }
    if (kind === 'reduced') {
      const choices = frame.locator(config.choices)
      for (const index of [config.alternate, config.initial]) {
        const button = choices.nth(index)
        await button.press('Enter')
        check('keyboard ' + index, await button.getAttribute('aria-pressed'), 'true')
        const moving = await button.evaluate(el => el.getAnimations({ subtree: true }).some(anim =>
          anim.effect.getComputedTiming().endTime > 16 &&
          anim.effect.getKeyframes().some(k => ['transform', 'translate', 'scale', 'rotate'].some(key => key in k))))
        check('reduced motion ' + index, moving, false)
      }
    }
    if (kind === 'shell') await frame.locator(config.primary).click({ trial: true })
  }
  const metrics = await frame.evaluate(measure, review ? 'body' : 'h1')
  check('viewport', [metrics.width, metrics.height], [viewport.width, viewport.height])
  check('reducedMotion', metrics.reduced, kind === 'reduced')
  check('no document overflow', metrics.overflow, 0)
  if (!review) {
    check('title', metrics.heading, config.title.replace(/[\s/]+/g, '').toLowerCase())
    check('shell', metrics.shell, kind === 'shell')
    if (kind !== 'shell') check('theme', metrics.theme, theme)
  }
}

class CoverageError extends Error {}

async function bounded(promise) {
  let timer
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Capture deadline exceeded')), timeout * 2)
    })])
  } finally {
    clearTimeout(timer)
  }
}

const settings = {
  serviceWorkers: 'block', offline: true, deviceScaleFactor: 1, locale: 'zh-CN', timezoneId: 'Asia/Shanghai'
}

async function capture(browser, assets, job, out) {
  const start = performance.now()
  const row = { ...job, assertions: [], exceptions: [], image: null, exitCode: 2 }
  let context
  try {
    context = await browser.newContext({
      ...settings, viewport: job.viewport, colorScheme: job.theme,
      reducedMotion: job.kind === 'reduced' ? 'reduce' : 'no-preference'
    })
    const { page, frame } = await isolate(context, assets, job, row.exceptions)
    try {
      await bounded(inspect(frame, job, row))
      if (!row.assertions.length) throw new CoverageError('No assertions')
      row.exitCode = row.assertions.every(a => a.pass) ? 0 : 1
    } catch (error) {
      row.exceptions.push(error.message)
      row.exitCode = error instanceof CoverageError || !browser.isConnected() ? 2 : 1
    }
    if (job.kind === 'static') {
      const file = [job.preset, job.viewport.width, job.theme, job.scene].join('-') + '.png'
      const png = await page.screenshot({ type: 'png', animations: 'disabled', timeout })
      writeFileSync(join(out, file), png, { flag: 'wx' })
      row.image = { file, sha256: sha256(png) }
    }
  } catch (error) {
    row.exceptions.push(error.message)
    row.exitCode = 2
  } finally {
    try { await context?.close() } catch (error) {
      row.exceptions.push(error.message)
      row.exitCode = 2
    }
  }
  if (row.exceptions.length && row.exitCode === 0) row.exitCode = 1
  row.elapsedMs = elapsed(start)
  return row
}

export async function loadPlaywright(spec = process.env.PLAYWRIGHT_MODULE) {
  try {
    const require = createRequire(import.meta.url)
    const file = require.resolve(spec && spec !== 'playwright' ? resolve(spec) : 'playwright')
    const module = await import(pathToFileURL(file).href)
    const chromium = module.chromium ?? module.default?.chromium
    if (typeof chromium?.launch !== 'function') throw new Error('Missing chromium.launch')
    const pkg = join(dirname(file), 'package.json')
    const version = existsSync(pkg) ? JSON.parse(readFileSync(pkg, 'utf8')).version : 'unknown'
    return { chromium, version }
  } catch (error) {
    throw new Error('Playwright unavailable. Set --playwright or PLAYWRIGHT_MODULE to an installed Playwright module. ' +
      error.message.split('\n')[0])
  }
}

export async function run(argv, load = loadPlaywright) {
  const start = performance.now()
  const report = {
    schemaVersion: 1, task: pilot.task, exitCode: 2, inputSha256: null,
    environment: { node: process.version, os: process.platform, release: release(), arch: process.arch, settings },
    results: [], exceptions: []
  }
  let browser, output
  try {
    const options = Object.fromEntries(['root', 'review', 'case', 'out', 'task', 'playwright'].map(k => [k, { type: 'string' }]))
    const { values } = parseArgs({ args: argv, options })
    if (!values.out || (values.review && values.root) || (values.review && basename(values.review) !== 'review.html')) {
      throw new Error('Usage: --out DIR [--root showroom/dist | --review path/to/review.html] [--case GOV-01|CRE-09]')
    }
    const out = resolve(values.out)
    const root = resolve(values.review ? dirname(values.review) : values.root ?? 'showroom/dist')
    const review = !!values.review || (!existsSync(join(root, 'index.html')) && existsSync(join(root, 'review.html')))
    report.task = values.task ?? pilot.task
    report.target = review ? 'review' : 'signature'
    const plan = matrix(values.case, review)
    report.expected = plan.length
    if (out === root || (!review && out.startsWith(root + sep))) throw new Error('Keep output outside the build root')
    mkdirSync(out, { recursive: true })
    if (readdirSync(out).length) throw new Error('Use an empty output directory to avoid stale evidence')
    output = join(out, 'evidence.json')
    const { chromium, version } = await load(values.playwright)
    report.environment.playwright = version
    const assets = readAssets(root, review)
    browser = await chromium.launch({ headless: true })
    report.environment.chromium = browser.version()
    const locks = {}
    for (const path of ['hub-lock.json', 'design/hub-lock.json']) {
      const file = join(root, path)
      if (existsSync(file)) {
        if (realpathSync(file) !== join(realpathSync(root), path)) throw new Error('Unsafe lock path')
        locks[path] = sha256(readFileSync(file))
      }
    }
    report.inputSha256 = cacheKey({
      assets, plan, environment: report.environment, script: sha256(readFileSync(import.meta.filename)), locks
    })
    for (const job of plan) {
      const row = await capture(browser, assets, job, out)
      report.results.push(row)
      if (row.exitCode === 2) break
    }
    if (report.results.length === plan.length && plan.length) {
      report.exitCode = Math.max(...report.results.map(row => row.exitCode))
    }
  } catch (error) {
    report.exceptions.push(error.message)
    report.exitCode = 2
  } finally {
    try { await browser?.close() } catch (error) {
      report.exceptions.push(error.message)
      report.exitCode = 2
    }
    report.elapsedMs = elapsed(start)
  }
  if (output) {
    try { writeFileSync(output, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' }) }
    catch (error) { report.exceptions.push(error.message); report.exitCode = 2 }
  }
  return report
}

if (import.meta.main) {
  const result = await run(process.argv.slice(2))
  const { results, ...summary } = result
  const failures = results.filter(r => r.exitCode !== 0)
  console.log(JSON.stringify({ ...summary, captured: results.length, failed: failures.length, firstFailure: failures[0] }))
  process.exitCode = result.exitCode
}
