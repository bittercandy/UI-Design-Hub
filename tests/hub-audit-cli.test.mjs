import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

const hub = join(import.meta.dirname, '../scripts/hub.mjs')

function run(cwd, status, ...args) {
  const result = spawnSync(process.execPath, [hub, ...args], { cwd, encoding: 'utf8', timeout: 10000 })
  assert.ifError(result.error)
  assert.equal(result.status, status, args.join(' ') + '\n' + result.stderr + result.stdout)
  if (status !== 2 || args.includes('--json')) assert.equal(result.stderr, '')
  return result
}

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'hub-audit-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, 'src'))
  writeFileSync(join(cwd, 'page.html'), '<main><h1>案件列表</h1></main>')
  writeFileSync(join(cwd, 'motion.css'), '@keyframes fade {}')
  writeFileSync(join(cwd, 'src', 'panel.tsx'), '<Card><Card /></Card>')
  return (status, ...args) => run(cwd, status, 'audit', ...args)
}

test('audit resolves clean files from the caller directory and exits 0', t => {
  const { stdout } = fixture(t)(0, '--files', 'page.html')
  assert.match(stdout, /审美健康分 100\/100/)
})

test('audit --dir reports nested cards and exits 1 without --strict', t => {
  const { stdout } = fixture(t)(1, '--dir', 'src', '--json')
  const report = JSON.parse(stdout)
  assert.deepEqual(report.summary, { filesScanned: 1, errors: 1, warnings: 0 })
  assert.equal(report.issues[0].ruleId, 'AP-02')
  assert.equal(report.issues[0].file, join('src', 'panel.tsx'))
})

test('audit --strict changes only the exit code for warning-only file lists', t => {
  const audit = fixture(t)
  const args = ['--files', 'page.html,motion.css', '--json']
  const report = JSON.parse(audit(0, ...args).stdout)
  assert.deepEqual(report.summary, { filesScanned: 2, errors: 0, warnings: 1 })
  assert.deepEqual(JSON.parse(audit(1, ...args, '--strict').stdout), report)
})

test('audit --preset includes the aesthetic contract in JSON', t => {
  const { stdout } = fixture(t)(0, '--files', 'page.html', '--preset', 'GOV-01', '--json')
  const { preset } = JSON.parse(stdout)
  assert.equal(preset.id, 'GOV-01')
  assert.equal(preset.maxShowpiecePerPage, 0)
  assert.ok(preset.densityRhythm.whitespace)
  assert.ok(preset.antiPatterns.length > 0)
})

test('audit preserves exit 2 and diagnostic channels for invalid options and paths', t => {
  const audit = fixture(t)
  const invalid = audit(2, '--files', 'page.html', '--dir', 'src')
  assert.equal(invalid.stdout, '')
  assert.match(invalid.stderr, /taste-audit: .*二选一/)
  const missing = audit(2, '--files', 'missing.css', '--json')
  assert.match(JSON.parse(missing.stdout).error, /missing\.css/)
})

test('hub --help documents audit examples for files and directories', () => {
  const { stdout } = run(import.meta.dirname, 0, '--help')
  assert.match(stdout, /hub\.mjs audit --files .*--preset/)
  assert.match(stdout, /hub\.mjs audit --dir .*--json --strict/)
})
