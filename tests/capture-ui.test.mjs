import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { runInNewContext } from 'node:vm'
import { assetPath, cacheKey, matrix, readAssets, run } from '../scripts/capture-ui.mjs'
import pilot from './fixtures/taste/pilot.json' with { type: 'json' }

const origin = 'https://hub.invalid'
const png = Buffer.from('fake PNG bytes')
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
function sandbox(t) {
  const dir = mkdtempSync(join(import.meta.dirname, '.capture-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const root = join(dir, 'dist'), out = join(dir, 'run')
  mkdirSync(join(root, 'assets'), { recursive: true })
  writeFileSync(join(root, 'index.html'), '<html></html>')
  writeFileSync(join(root, 'assets/demo.js'), 'void 0')
  writeFileSync(join(root, 'assets/font.woff2'), 'font')
  writeFileSync(join(root, 'private.env'), 'excluded')
  return { root, out, dir, args: ['--root', root, '--out', out] }
}

test('virtual origin rejects traversal before URL normalization and ambiguous encodings', () => {
  assert.equal(assetPath(origin + '/?view=signature'), '/index.html')
  assert.equal(assetPath(origin + '/assets/test%20name.js?v=1'), '/assets/test name.js')
  for (const path of ['/../secret', '/a/../../secret', '/a/%2e%2e/b', '/.%2e/b', '/%252e%252e/b',
    '/%2fetc', '/a%5Cb', '/a\\b', '/C:/x', '//evil', '/%00', '/.git/config', '/%GG']) {
    assert.equal(assetPath(origin + path), null, path)
  }
  for (const url of ['file:///etc/passwd', 'http://hub.invalid/', origin + '.evil/', origin + '@evil/', origin + ':88/']) {
    assert.equal(assetPath(url), null, url)
  }
})

test('build snapshot refuses symlinks including directory escapes and never serves arbitrary files', t => {
  const { root, dir } = sandbox(t)
  const assets = readAssets(root)
  assert.equal(assets.has('/private.env'), false)
  assert.equal(assets.get('/assets/font.woff2').contentType, 'font/woff2')
  assert.equal(assets.get('/assets/demo.js').contentType, 'text/javascript')
  writeFileSync(join(root, 'assets/demo.js'), 'changed after load')
  assert.equal(assets.get('/assets/demo.js').body.toString(), 'void 0')
  symlinkSync(dir, join(root, 'assets/escape'), 'dir')
  assert.throws(() => readAssets(root), /Unsafe asset/)
  symlinkSync(join(root, 'index.html'), join(dir, 'review.html'))
  assert.throws(() => readAssets(dir, true), /Unsafe asset/)
})

test('input hash orders resources, ignores output / time, includes assets, lock, fixture, runtime and plan', t => {
  const { root } = sandbox(t)
  const assets = readAssets(root)
  const input = { assets, plan: matrix('GOV-01'), script: 'v1', environment: { chromium: '123' }, locks: { lock: 'a' } }
  const key = cacheKey(input)
  assert.equal(key, cacheKey({ ...input, assets: new Map([...assets].reverse()), out: 'other', timestamp: 42 }))
  for (const diff of [{ script: 'v2' }, { fixture: {} }, { locks: { lock: 'b' } }, { environment: {} },
    { plan: matrix('CRE-09') }, { plan: [{ ...input.plan[0], viewport: { width: 300, height: 500 } }, ...input.plan.slice(1)] }]) {
    assert.notEqual(key, cacheKey({ ...input, ...diff }))
  }
  writeFileSync(join(root, 'assets/demo.js'), 'new')
  assert.notEqual(key, cacheKey({ ...input, assets: readAssets(root) }))
})

test('pilot has exactly 24 distinct static shots and separate shell, reverse and reduced jobs', () => {
  const jobs = matrix()
  const shots = jobs.filter(j => j.kind === 'static')
  assert.equal(shots.length, 24)
  assert.equal(new Set(shots.map(j => JSON.stringify([j.preset, j.viewport, j.theme, j.scene]))).size, 24)
  assert.deepEqual(jobs.filter(j => j.kind === 'reverse').map(j => j.reverseAt), [0.3, 0.7, 0.3, 0.7])
  assert.equal(jobs.filter(j => j.kind === 'shell').length, 2)
  assert.equal(jobs.filter(j => j.kind === 'reduced').length, 2)
  assert.throws(() => matrix('../other'), /Unknown/)
})

test('CLI reports unavailable explicit Playwright as JSON, exits 2 and never falls back', t => {
  const { dir, args, out } = sandbox(t)
  const cli = spawnSync(process.execPath, [join(import.meta.dirname, '../scripts/capture-ui.mjs'), ...args,
    '--playwright', join(dir, 'missing.mjs')], { encoding: 'utf8' })
  assert.equal(cli.status, 2, cli.stderr)
  const report = JSON.parse(cli.stdout)
  assert.equal(report.exitCode, 2)
  assert.match(report.exceptions[0], /Playwright unavailable.*PLAYWRIGHT_MODULE/)
  assert.deepEqual(JSON.parse(readFileSync(join(out, 'evidence.json'))).exceptions, report.exceptions)
})

async function request(handler, url, method = 'GET') {
  let reply
  await handler({
    request: () => ({ method: () => method, url: () => url }),
    abort: reason => { reply = { blocked: reason } },
    fulfill: response => { reply = response }
  })
  return reply
}

// Exercise the real routing, browser probes and report writer without a browser.
function mockHost({ overflow = 0, animated = false, missingReview = false, failLaunch = false, probeNetwork = false } = {}) {
  const contexts = []
  const browser = {
    version: () => 'mock-chromium', isConnected: () => true,
    close() { this.closed = true },
    newContext(options) {
      const log = { options, events: [], clicks: [], keys: [] }
      contexts.push(log)
      const { viewport, colorScheme, reducedMotion } = options
      const review = {
        setState(patch) { log.events.push('setState'); log.patch = patch },
        ready() { log.events.push('ready') },
        snapshot() { log.events.push('snapshot'); return { state: log.patch, errors: [] } }
      }
      const locator = {
        evaluate: fn => fn({ getAnimations: () => [] }),
        filter: () => locator, first: () => locator, waitFor() {},
        fill(value) { log.value = value }, inputValue: () => log.value,
        scrollIntoViewIfNeeded() {}, isVisible: () => true,
        nth: () => locator, press(key) { log.keys.push(key) }, getAttribute: () => 'true',
        click(options) { log.trial = options.trial }
      }
      const frame = {
        locator: () => locator,
        evaluate(fn, arg) {
          const config = pilot.cases[log.preset]
          const target = {
            innerText: config?.title ?? 'preview',
            getBoundingClientRect: () => ({ x: 0, y: 0, ...viewport })
          }
          const document = {
            fonts: { ready: Promise.resolve() }, images: [],
            documentElement: { ...target, scrollWidth: viewport.width + overflow },
            querySelector(selector) {
              if (selector.includes('检查器')) return log.shell
              if (selector.includes('data-surface')) return { style: { colorScheme } }
              return target
            },
            querySelectorAll() {
              let selected = config.initial
              return [0, 1].map(i => ({
                getAttribute: () => String(selected === i), getAnimations: () => animated ? [{
                  effect: { getComputedTiming: () => ({ endTime: 120, progress: log.delay / 120 }) },
                  finished: Promise.resolve()
                }] : [],
                click() { selected = i; log.clicks.push(i) }, scrollIntoView() {}
              }))
            }
          }
          return runInNewContext('(' + fn.toString() + ')(arg)', {
            arg, document, window: { review: missingReview ? undefined : review },
            innerWidth: viewport.width, innerHeight: viewport.height,
            matchMedia: () => ({ matches: reducedMotion === 'reduce' }),
            requestAnimationFrame: cb => cb(), setTimeout: (cb, delay) => { log.delay = delay; cb() }, performance
          })
        }
      }
      const page = {
        ...frame, on() {}, clock: { setFixedTime() { log.fixed = true } }, setDefaultTimeout() {},
        async goto(url) {
          const response = await request(log.handler, url)
          assert.equal(response.contentType.startsWith('text/html'), true)
          log.url = url
          if (url.endsWith('__capture__.html')) {
            log.html = response.body
            const path = log.html.match(/src="([^"]+)"/)[1].replaceAll('&amp;', '&')
            url = origin + path
            assert.ok((await request(log.handler, url)).body)
          } else log.shell = url.includes('view=signature')
          log.preset = new URL(url).searchParams.get('preset')
          if (probeNetwork) {
            log.replies = await Promise.all([
              request(log.handler, origin + '/assets/demo.js', 'POST'),
              request(log.handler, 'https://example.org/'),
              request(log.handler, origin + '/a/%2e%2e/assets/demo.js'),
              request(log.handler, origin + '/missing.css')
            ])
            await log.socket({ close() { log.wsClosed = true } })
            await log.popup({ close() { log.popupClosed = true } })
          }
        },
        frame: ({ name }) => name === 'canvas' ? frame : null,
        screenshot(opts) { log.shot = opts; return png }
      }
      return {
        route(pattern, handler) { assert.equal(pattern, '**/*'); log.handler = handler },
        routeWebSocket(pattern, handler) { log.socket = handler },
        on(event, cb) { if (event === 'page') log.popup = cb },
        addInitScript() {}, newPage: () => page, close() { log.closed = true }
      }
    }
  }
  const load = async () => ({ version: 'mock-playwright', chromium: {
    launch() { if (failLaunch) throw new Error('Missing Chromium'); return browser }
  } })
  return { contexts, browser, load }
}

test('exit 0 writes verifiable evidence and isolates every static, reverse and reduced context', async t => {
  const { args, out } = sandbox(t)
  const { contexts, browser, load } = mockHost()
  const report = await run([...args, '--task', 'TASK-015-R0'], load)
  assert.equal(report.exitCode, 0, JSON.stringify(report.results.find(row => row.exitCode)))
  const evidence = JSON.parse(readFileSync(join(out, 'evidence.json')))
  assert.equal(evidence.task, 'TASK-015-R0')
  assert.equal(evidence.environment.chromium, 'mock-chromium')
  assert.match(evidence.inputSha256, /^[0-9a-f]{64}$/)
  assert.equal(evidence.results.length, 32)
  assert.equal(contexts.length, 32)
  assert.ok(browser.closed && evidence.elapsedMs >= 0)
  for (const [i, row] of evidence.results.entries()) {
    const ctx = contexts[i]
    assert.equal(ctx.options.serviceWorkers, 'block')
    assert.equal(ctx.options.offline, true)
    assert.deepEqual(ctx.options.viewport, row.viewport)
    assert.equal(ctx.options.colorScheme, row.theme)
    assert.equal(ctx.options.reducedMotion, row.kind === 'reduced' ? 'reduce' : 'no-preference')
    assert.ok(ctx.closed && row.elapsedMs >= 0)
    assert.deepEqual(row.exceptions, [])
    assert.ok(row.assertions.length && row.assertions.every(a => a.pass && 'actual' in a))
    if (row.kind === 'shell') {
      assert.ok(ctx.trial && ctx.shell)
      assert.equal(ctx.url, origin + row.route)
    } else {
      assert.ok(ctx.html.includes('width="' + row.viewport.width + '" height="' + row.viewport.height + '"'))
      assert.ok(ctx.html.replaceAll('&amp;', '&').includes(row.route))
      assert.equal(row.route, '/?view=signature&preset=' + row.preset + '&mode=' + row.theme + '&signatureFrame=1')
    }
    if (row.kind === 'static') {
      assert.equal(ctx.shot.animations, 'disabled')
      assert.ok(ctx.fixed)
      assert.equal(row.image.sha256, digest(readFileSync(join(out, row.image.file))))
      if (row.scene !== 'default') assert.equal(ctx.value, pilot.cases[row.preset][row.scene].value)
    } else {
      assert.ok(!ctx.fixed && !ctx.shot)
      if (row.kind === 'reverse') {
        const { initial, alternate } = pilot.cases[row.preset]
        assert.deepEqual(ctx.clicks, [alternate, initial])
        assert.equal(row.motion.progress, null)
      }
      if (row.kind === 'reduced') assert.deepEqual(ctx.keys, ['Enter', 'Enter'])
    }
  }
  assert.equal((await run(args, load)).exitCode, 2, 'stale output must not be reused')
})

test('reversals use measured animation duration and preserve 30% / 70% progress', async t => {
  const { args } = sandbox(t)
  const { contexts, load } = mockHost({ animated: true })
  const report = await run([...args, '--case', 'CRE-09'], load)
  assert.equal(report.exitCode, 0)
  assert.deepEqual(contexts.filter(ctx => ctx.delay).map(ctx => ctx.delay), [36, 84])
  assert.deepEqual(report.results.filter(row => row.motion).map(row => row.motion.progress), [0.3, 0.7])
})

test('review.html calls setState, ready and snapshot in order and labels simulated states', async t => {
  const { dir, out } = sandbox(t)
  const file = join(dir, 'review.html')
  writeFileSync(file, '<body>pilot</body>')
  const { contexts, load } = mockHost()
  const report = await run(['--review', file, '--case', 'CRE-09', '--out', out], load)
  assert.equal(report.exitCode, 0, JSON.stringify(report.results.find(row => row.exitCode)))
  assert.equal(report.target, 'review')
  assert.equal(report.results.length, 16)
  for (const [i, ctx] of contexts.entries()) {
    assert.equal(ctx.url, origin + '/review.html')
    assert.deepEqual(ctx.events, ['setState', 'ready', 'snapshot'])
    assert.equal(ctx.patch.scene, report.results[i].scene)
    assert.equal(ctx.patch.mode, report.results[i].theme)
  }
})

test('exit 1 preserves actual page regression evidence', async t => {
  const { args } = sandbox(t)
  const report = await run([...args, '--case', 'GOV-01'], mockHost({ overflow: 12 }).load)
  assert.equal(report.exitCode, 1)
  assert.equal(report.results[0].assertions.find(a => !a.pass).actual, 12)
  assert.equal(report.results[0].image.sha256, digest(png))
})

test('non-GET, external, unsafe, absent assets, sockets and popups fail closed', async t => {
  const { args } = sandbox(t)
  const { contexts, load } = mockHost({ probeNetwork: true })
  const report = await run([...args, '--case', 'CRE-09'], load)
  assert.equal(report.exitCode, 1)
  const ctx = contexts[0]
  assert.ok(ctx.replies.every(r => r.blocked === 'blockedbyclient'))
  assert.ok(ctx.wsClosed && ctx.popupClosed)
  assert.equal(report.results[0].exceptions.length, 6)
})

test('exit 2 distinguishes missing coverage, environment and invalid parameters from page failures', async t => {
  const { dir, root, out, args } = sandbox(t)
  assert.equal((await run(['--bogus'], mockHost().load)).exitCode, 2)
  assert.equal((await run(['--root', root, '--out', join(root, 'shots')], mockHost().load)).exitCode, 2)
  const failed = await run(args, mockHost({ failLaunch: true }).load)
  assert.equal(failed.exitCode, 2)
  assert.match(failed.exceptions[0], /Missing Chromium/)
  writeFileSync(join(dir, 'review.html'), '<body>no API</body>')
  const missing = await run(['--root', dir, '--out', out + '-2'], mockHost({ missingReview: true }).load)
  assert.equal(missing.exitCode, 2)
  assert.match(missing.results[0].exceptions[0], /review contract/)
  assert.ok(missing.results.length < missing.expected)
})
