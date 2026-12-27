import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { exportTheme, loadHub } from '../scripts/hub.mjs'

const root = resolve(import.meta.dirname, '..')
const json = file => JSON.parse(readFileSync(join(root, file), 'utf8'))
const schema = json('schemas/components-registry.v1.schema.json')
const registry = json('registry/components-registry.json')
const { items } = registry
const hub = loadHub()
const byCategory = category => items.filter(item => item.category === category).map(item => item.id)
const stars = ['spotlight-card', 'shimmer-button', 'popular-border-beam', 'popular-dynamic-island',
  'popular-glow-bento-grid', 'popular-dock-command-bar', 'popular-spotlight-pricing-card', 'popular-expandable-bento-tile',
  'popular-holographic-id-card', 'popular-liquid-glass-pill-nav', 'popular-glass-prism-card', 'popular-spotlight-command-hero',
  'popular-3d-flip-product-card', 'popular-cursor-spotlight-list', 'popular-chromatic-border-cta', 'popular-spotlight-feature-matrix']

// Evaluate the v1 schema directly, without installing a validator. Fail on new keywords.
function matches(value, rule) {
  return Object.entries(rule).every(([key, constraint]) => {
    switch (key) {
      case '$schema': case 'title': case 'description': return true
      case 'type':
        if (constraint === 'array') return Array.isArray(value)
        if (constraint === 'object') return !!value && typeof value === 'object' && !Array.isArray(value)
        return typeof value === constraint
      case 'const': return value === constraint
      case 'enum': return constraint.includes(value)
      case 'pattern': return new RegExp(constraint, 'u').test(value)
      case 'minItems': return value.length >= constraint
      case 'uniqueItems': return !constraint || new Set(value).size === value.length
      case 'items': return value.every(entry => matches(entry, constraint))
      case 'required': return constraint.every(k => Object.hasOwn(value, k))
      case 'additionalProperties': return constraint || Object.keys(value).every(k => Object.hasOwn(rule.properties, k))
      case 'properties':
        return Object.entries(constraint).every(([k, child]) => !Object.hasOwn(value, k) || matches(value[k], child))
      case 'oneOf': return constraint.filter(branch => matches(value, branch)).length === 1
      default: assert.fail('Unsupported schema keyword: ' + key)
    }
  })
}

test('registry and every entry satisfy the closed v1 schema', () => {
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema')
  assert.equal(registry.schemaVersion, 1)
  assert.ok(matches(registry, schema))
  for (const item of items) assert.ok(matches(item, schema.properties.items.items), item.id)
})

test('schema rejects missing fields, mismatched kinds, invalid IDs and incomplete metadata', () => {
  const valid = items[0]
  const accepts = item => matches({ schemaVersion: 1, items: [item] }, schema)
  for (const key of ['id', 'name', 'kind', 'category', 'tier', 'a11y', 'tokensUsed', 'compatiblePresets', 'snippet']) {
    const copy = { ...valid }
    delete copy[key]
    assert.equal(accepts(copy), false, key)
  }
  for (const patch of [
    { id: '../button' }, { kind: 'block' }, { category: 'page-block' }, { category: 'custom' },
    { tier: 'gold' }, { a11y: { keyboard: 'Tab' } }, { a11y: { reducedMotion: '静态' } },
    { tokensUsed: [] }, { tokensUsed: ['--primary'] }, { compatiblePresets: ['PRO-02', 'PRO-02'] },
    { snippet: ' ' }, { extra: true }
  ]) assert.equal(accepts({ ...valid, ...patch }), false, JSON.stringify(patch))
})

test('registry has exactly 124 classic and 64 motion components plus 64 blocks with globally unique IDs', () => {
  const planned = {
    'classic-core': 'button-group input-field select-combobox dialog-drawer command-palette tabs-segmented data-table toast-alert badge-status tooltip-popover accordion-collapsible pagination-stepper ' +
      'classic-drawer classic-popover classic-combobox classic-date-picker classic-dropdown-menu classic-breadcrumb classic-stepper classic-segmented-control ' +
      'classic-timeline classic-tree-view classic-progress-ring classic-avatar-group classic-slider-range classic-file-dropzone classic-rating-stars classic-alert-banner ' +
      'classic-otp-input classic-tag-input classic-color-swatch-picker classic-number-stepper classic-split-button classic-toggle-group classic-transfer-list classic-context-menu ' +
      'classic-empty-state classic-skeleton-pack classic-metric-stat-card classic-description-list classic-notification-center classic-resizable-split classic-calendar-heatmap classic-code-diff-viewer ' +
      'classic-filter-bar classic-carousel-slider classic-collapsible-sidebar classic-status-badge-matrix classic-copy-code-block classic-currency-input classic-keyboard-shortcut-bar classic-inline-editable-field ' +
      'classic-sparkline-bar classic-segmented-progress classic-comparison-meter classic-audit-log-list classic-pivot-summary-table classic-step-timeline-horizontal classic-tag-cloud-filter classic-json-tree-inspector ' +
      'classic-image-compare-slider classic-audio-mini-player classic-credit-card-input classic-password-strength-meter classic-phone-country-input classic-rich-text-toolbar classic-mention-textarea classic-verification-banner ' +
      'classic-org-chart-tree classic-gantt-mini-bar classic-cron-schedule-picker classic-permission-matrix classic-diff-stat-pill classic-keyboard-macro-recorder classic-multi-currency-switcher classic-sla-uptime-strip ' +
      'classic-copy-field-row classic-confirm-inline-popover classic-pin-tabs-bar classic-search-highlight-list classic-key-value-editor classic-countdown-timer-pill classic-multi-step-progress-bar classic-shortcuts-cheat-strip ' +
      'classic-virtual-list-window classic-column-visibility-table classic-split-pane-drawer classic-filter-chips-bar classic-stat-sparkline-grid classic-step-form-footer classic-inline-diff-badge classic-empty-filtered-banner ' +
      'classic-accordion-faq-search classic-dual-month-range classic-breadcrumb-overflow-menu classic-toast-stack-preview classic-rating-distribution-card classic-file-preview-card classic-stepper-vertical-checklist classic-kbd-command-hints ' +
      'classic-sortable-kanban-list classic-treemap-summary-grid classic-diff-comparison-table classic-metric-goal-tracker classic-pivot-filter-drawer classic-activity-heatmap-strip classic-batch-action-bar classic-saved-views-switcher ' +
      'classic-combobox-async-search classic-date-time-tz-picker classic-slider-dual-bounds classic-segmented-pill-switch classic-inline-tag-autocomplete classic-file-upload-queue classic-form-dirty-guard-bar classic-masked-secret-input ' +
      'classic-expandable-row-table classic-kpi-delta-ticker-row classic-log-stream-viewer classic-timeline-milestone-feed classic-funnel-stage-bars classic-resource-quota-meters classic-comparison-matrix-card classic-tree-checkbox-selector',
    'popular-motion': 'bento-card spotlight-card shimmer-button number-ticker infinite-marquee floating-dock animated-tabs ai-thinking-skeleton ' +
      'popular-animated-beam popular-border-beam popular-magnetic-button popular-tilt-card popular-word-rotate popular-dynamic-island popular-sortable-stack popular-ai-citation-diff ' +
      'popular-meteor-card popular-typewriter-stream popular-glow-bento-grid popular-morphing-dialog popular-stacked-cards popular-text-shimmer popular-dock-command-bar popular-agent-tool-trace ' +
      'popular-aurora-banner popular-flip-words-hero popular-spotlight-pricing-card popular-elastic-tabs popular-ai-prompt-enhancer popular-expandable-bento-tile popular-live-pulse-feed popular-ai-model-selector ' +
      'popular-parallax-tilt-gallery popular-command-spotlight-chip popular-holographic-id-card popular-text-reveal-mask popular-ai-reasoning-accordion popular-liquid-glass-pill-nav popular-confetti-milestone-badge popular-ai-canvas-toolbar ' +
      'popular-scroll-velocity-strip popular-magnetic-dock-tabs popular-glass-prism-card popular-ai-voice-waveform popular-spring-number-counter popular-spotlight-command-hero popular-ai-diff-suggestion-card popular-floating-reaction-bar ' +
      'popular-beam-grid-background popular-kinetic-marquee-tags popular-3d-flip-product-card popular-ai-context-pill-bar popular-morph-status-pill popular-cursor-spotlight-list popular-ai-multi-agent-status popular-pull-quote-reveal ' +
      'popular-magnetic-cursor-cards popular-scroll-story-stepper popular-chromatic-border-cta popular-ai-structured-output-card popular-kinetic-counter-odometer popular-spotlight-feature-matrix popular-ai-source-grounding-bar popular-dock-floating-toolbar',
    'page-block': 'block-hero-cta block-feature-bento block-pricing-tiers block-auth-card block-app-shell block-dashboard-kpi block-empty-error block-ai-composer ' +
      'block-settings-split block-checkout-summary block-onboarding-wizard block-changelog-timeline block-faq-help-center block-testimonial-wall block-kanban-board block-ai-chat-workspace ' +
      'block-bento-hero-showcase block-pricing-comparison-matrix block-team-members-rbac block-api-keys-audit block-billing-invoices block-product-detail-gallery block-blog-editorial-reader block-command-dashboard-grid ' +
      'block-saas-integrations-hub block-analytics-funnel-report block-project-roadmap-board block-customer-support-inbox block-file-manager-browser block-calendar-schedule-week block-profile-account-security block-ai-workflow-builder ' +
      'block-developer-docs-hub block-ecommerce-cart-drawer-page block-social-community-feed block-course-learning-player block-deployment-pipeline-console block-crm-deal-detail-panel block-data-import-mapper block-ai-eval-benchmark-board ' +
      'block-incident-status-page block-marketplace-plugin-grid block-feature-flags-console block-webhook-events-debugger block-multi-step-survey-form block-recruitment-ats-pipeline block-invoice-editor-preview block-ai-knowledge-base-rag ' +
      'block-analytics-cohort-retention block-email-campaign-builder block-order-tracking-timeline block-saas-usage-quota-panel block-docs-api-reference-split block-team-activity-audit-feed block-feedback-feature-voting block-ai-prompt-library-gallery ' +
      'block-observability-traces-panel block-subscription-upgrade-flow block-release-notes-changelog block-help-center-ticket-form block-design-tokens-inspector block-org-sso-security-settings block-data-export-scheduler block-ai-agent-playground-split'
  }
  assert.equal(items.length, 252)
  assert.equal(new Set(items.map(item => item.id)).size, 252)
  for (const [category, ids] of Object.entries(planned)) {
    assert.deepEqual(byCategory(category).sort(), ids.split(' ').sort())
  }
  assert.equal(items.filter(item => item.kind === 'component').length, 188)
  assert.equal(items.filter(item => item.kind === 'block').length, 64)
})

test('only the sixteen planned motion components carry the showpiece tier', () => {
  for (const item of items) assert.equal(item.tier, stars.includes(item.id) ? 'showpiece' : 'standard', item.id)
})

test('snippets reference exactly their declared semantic tokens and cover all 20 presets', () => {
  const tokens = new Map(json('registry/token-registry.json').tokens.map(t => [t.path, t.css]))
  const presets = hub.catalog.presets.map(p => p.id).sort()
  assert.equal(presets.length, 20)
  for (const item of items) {
    assert.deepEqual(item.compatiblePresets.toSorted(), presets, item.id)
    const declared = item.tokensUsed.map(path => {
      assert.ok(tokens.get(path), item.id + ': ' + path)
      return tokens.get(path)
    })
    const used = Array.from(item.snippet.matchAll(/var\((--[\w-]+)\)/g), match => match[1])
    assert.deepEqual(new Set(used), new Set(declared), item.id)
    assert.doesNotMatch(item.snippet, /#[\da-f]{3,8}\b|(?:rgba?|hsla?|oklch)\(/i)
  }
})

function sandbox(t) {
  const dir = mkdtempSync(join(import.meta.dirname, '.components-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return join(dir, 'design')
}

function cli(...args) {
  return spawnSync(process.execPath, ['scripts/hub.mjs', 'export', '--preset', 'PRO-02', ...args],
    { cwd: root, encoding: 'utf8' })
}

function readExport(dir) {
  return Object.fromEntries(readdirSync(dir).map(name => [name, readFileSync(join(dir, name), 'utf8')]))
}

test('CLI exports the task selection via --out, with matching DESIGN digest and unchanged theme files', t => {
  const dir = sandbox(t)
  const flags = ['--components', 'button-group,command-palette', '--blocks', 'block-hero-cta']
  const result = cli(...flags, '--out', dir)
  assert.equal(result.status, 0, result.stderr)
  const files = readExport(dir)
  const lock = JSON.parse(files['hub-lock.json'])
  const design = files['DESIGN.md']
  assert.deepEqual(lock.components, ['button-group', 'command-palette'])
  assert.deepEqual(lock.blocks, ['block-hero-cta'])
  for (const id of [...lock.components, ...lock.blocks]) assert.ok(design.includes('`' + id + '`'))
  assert.doesNotMatch(design, /spotlight-card|block-auth-card/)
  assert.equal(lock.sha256['DESIGN.md'], createHash('sha256').update(design).digest('hex'))
  const original = exportTheme(hub, { preset: 'PRO-02' })
  for (const name of ['tokens.css', 'theme.css', 'tokens.json']) assert.equal(files[name], original[name])
  assert.equal(cli(...flags, '--to', dir).status, 0)
  assert.deepEqual(readExport(dir), files)
})

test('CLI preserves first selection order, omits unused groups and clears previous choices on plain export', t => {
  const dir = sandbox(t)
  for (const [flag, list, omitted] of [
    ['components', ['shimmer-button', 'spotlight-card'], 'blocks'],
    ['blocks', ['block-ai-composer', 'block-app-shell'], 'components']
  ]) {
    const result = cli('--to', dir, '--' + flag, [...list, list[0]].join(', '))
    assert.equal(result.status, 0, result.stderr)
    const files = readExport(dir)
    const lock = JSON.parse(files['hub-lock.json'])
    assert.deepEqual(lock[flag], list)
    assert.ok(!Object.hasOwn(lock, omitted))
    const design = files['DESIGN.md']
    assert.ok(design.indexOf(list[0]) < design.indexOf(list[1]))
    for (const id of list) assert.equal(design.split(id).length, 2)
    if (flag === 'components') assert.match(design, /shimmer-button.*★\n.*spotlight-card.*★/)
  }
  assert.equal(cli('--to', dir).status, 0)
  const plain = readExport(dir)
  assert.deepEqual(plain, exportTheme(hub, { preset: 'PRO-02' }))
  assert.deepEqual(Object.keys(JSON.parse(plain['hub-lock.json'])),
    ['hub', 'hubVersion', 'registryVersion', 'preset', 'dims', 'defaultMode', 'sha256'])
  assert.doesNotMatch(plain['DESIGN.md'], /选用组件|选用页面区块/)
})

test('CLI rejects unknown, empty and swapped IDs or conflicting destinations before writing', t => {
  const dir = sandbox(t)
  for (const args of [
    ['--components', 'button-group,missing'], ['--blocks', 'block-hero-cta,'],
    ['--components', ' '], ['--components', 'block-app-shell'], ['--blocks', 'button-group'],
    ['--components', 'input-field', '--blocks', 'unknown'], ['--out', dir]
  ]) {
    const result = cli('--to', dir, ...args)
    assert.equal(result.status, 2, result.stderr)
    assert.match(result.stderr, /--components|--blocks|--out/)
    assert.equal(existsSync(dir), false)
  }
})
