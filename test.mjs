import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { checkPlugin, satisfiesRange, parseSemver, compareSemver, extractPatchRows, renderCheckReport } from './lib/check.mjs'
import { normalizeStyle, styleToCss, styleVars, assessStyle, contrastRatio, styleCatalogView } from './lib/style.mjs'
import { scaffoldPlugin, SCAFFOLD_TYPES, ScaffoldError, slugOf } from './lib/scaffold.mjs'
import { packPlugin, listTgzEntries } from './lib/pack.mjs'
import { createDevkit } from './lib/devkit.mjs'
import { createApi, API_ROUTES } from './lib/api.mjs'
import { apply, name, SKILL_NAME, SKILL_DESCRIPTION, SKILL_WHEN_TO_USE, SKILL_TRIGGERS, PLUGIN_CHECK_TOOL } from './index.js'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const RUNTIME = '0.3.0-rc.2'

function tmp(prefix = 'pd-test-') { return fs.mkdtempSync(path.join(os.tmpdir(), prefix)) }
function cleanup(dir) { try { fs.rmSync(dir, { recursive: true, force: true }) } catch {} }
function scaffoldToTemp(type, name = '@local/pd-' + type) {
  const dir = path.join(tmp(), type)
  scaffoldPlugin({ type, packageName: name, displayName: 'PD ' + type, dir, runtimeVersion: RUNTIME, style: { preset: 'claude', mode: 'light', density: 'compact', accent: 'orange' } })
  return dir
}

test('semver: engines.dsh caret with prerelease matches the running rc version', () => {
  assert.ok(satisfiesRange('0.3.0-rc.2', '^0.3.0-rc.2'))
  assert.ok(satisfiesRange('0.3.0', '^0.3.0-rc.2'))
  assert.ok(satisfiesRange('0.3.9', '^0.3.0-rc.2'))
  assert.equal(satisfiesRange('0.3.0-rc.1', '^0.3.0-rc.2'), false)
  assert.equal(satisfiesRange('0.4.0', '^0.3.0-rc.2'), false)
  assert.equal(satisfiesRange('0.3.0-rc.2', '^0.2.0'), false)
  assert.ok(satisfiesRange('1.2.3', '>=1.0.0 <2.0.0'))
  assert.equal(satisfiesRange('0.3.0', 'workspace:*'), false)
  assert.ok(compareSemver('0.3.0-rc.2', '0.3.0-rc.10') < 0)
  assert.equal(parseSemver('0.3.0-rc.2').pre.join('.'), 'rc.2')
})

test('extractPatchRows reads id/name without a YAML dependency', () => {
  const text = ['- insert:', '    - id: my-plugin', '      name: "@local/my-plugin"', '      config:', '        name: inner-value', ''].join('\n')
  assert.deepEqual(extractPatchRows(text), [{ id: 'my-plugin', name: '@local/my-plugin' }])
})

test('the devkit repository is clean under plugin_check', () => {
  const report = checkPlugin(ROOT, { runtimeVersion: RUNTIME })
  assert.equal(report.clean, true, JSON.stringify(report.issues.slice(0, 10)))
  assert.equal(report.counts.P0, 0)
  assert.equal(report.summary.name, 'dsh-plugin-devkit')
  assert.equal(report.summary.version, '0.2.3')
  assert.equal(report.summary.kind, 'Host + Client')
  assert.equal(report.summary.compatible, true)
  assert.ok(report.summary.client)
})

test('plugin_check catches an empty directory and invalid package.json with paths and fixes', () => {
  const d = tmp()
  try {
    const a = checkPlugin(d, { runtimeVersion: RUNTIME })
    assert.ok(a.counts.P0 > 0)
    assert.ok(a.issues.some(i => i.code === 'missing-package-json' && i.path === 'package.json' && i.fix))
    assert.ok(renderCheckReport(a).includes('P0'))
    fs.writeFileSync(path.join(d, 'package.json'), '{not json')
    const b = checkPlugin(d, { runtimeVersion: RUNTIME })
    assert.ok(b.issues.some(i => i.code === 'invalid-package-json' && i.path === 'package.json'))
  } finally { cleanup(d) }
})

test('plugin_check catches obvious missing manifest fields in a real scaffold', () => {
  const dirs = []
  try {
    const a = scaffoldToTemp('host'); dirs.push(path.dirname(a))
    const pkgFile = path.join(a, 'package.json')
    const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'))
    delete pkg.engines
    fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2))
    let r = checkPlugin(a, { runtimeVersion: RUNTIME })
    assert.ok(r.issues.some(i => i.code === 'missing-engines-dsh' && i.severity === 'P1'))
    pkg.engines = { dsh: '^0.2.0' }; fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2))
    r = checkPlugin(a, { runtimeVersion: RUNTIME })
    assert.ok(r.issues.some(i => i.code === 'incompatible-engines-dsh' && i.severity === 'P0'))

    const b = scaffoldToTemp('client'); dirs.push(path.dirname(b))
    const pkgB = JSON.parse(fs.readFileSync(path.join(b, 'package.json'), 'utf8'))
    delete pkgB.exports['./client']; fs.writeFileSync(path.join(b, 'package.json'), JSON.stringify(pkgB, null, 2))
    r = checkPlugin(b, { runtimeVersion: RUNTIME })
    assert.ok(r.issues.some(i => i.code === 'missing-client-export' && i.severity === 'P0'))

    const c = scaffoldToTemp('host'); dirs.push(path.dirname(c))
    fs.unlinkSync(path.join(c, 'README.md')); fs.unlinkSync(path.join(c, 'icon.svg'))
    r = checkPlugin(c, { runtimeVersion: RUNTIME })
    assert.ok(r.issues.some(i => i.code === 'missing-readme'))
    assert.ok(r.issues.some(i => i.code === 'missing-icon-file'))
  } finally { for (const d of dirs) cleanup(d) }
})

test('plugin_check is read-only: file names and mtimes do not change', () => {
  const d = scaffoldToTemp('host')
  try {
    const snap = () => fs.readdirSync(d, { recursive: true }).map(String).sort().map(rel => {
      const st = fs.statSync(path.join(d, rel)); return rel + ':' + st.size + ':' + st.mtimeMs
    }).join('|')
    const before = snap()
    const r = checkPlugin(d, { runtimeVersion: RUNTIME })
    assert.equal(r.clean, true)
    assert.equal(snap(), before)
  } finally { cleanup(path.dirname(d)) }
})

test('all four scaffolds are complete and clean', () => {
  const base = tmp()
  try {
    for (const type of SCAFFOLD_TYPES) {
      const dir = path.join(base, 'pd-' + type)
      const out = scaffoldPlugin({ type, packageName: '@local/pd-' + type, displayName: 'PD ' + type, dir, runtimeVersion: RUNTIME, style: { preset: 'claude', mode: 'light', density: 'compact', accent: 'orange' } })
      assert.ok(out.files.includes('package.json'))
      assert.ok(fs.existsSync(path.join(dir, 'README.md')))
      assert.ok(fs.readFileSync(path.join(dir, 'README.md'), 'utf8').includes('## 界面约定'))
      assert.ok(fs.existsSync(path.join(dir, 'CHANGELOG.md')))
      assert.ok(fs.existsSync(path.join(dir, 'icon.svg')))
      const report = checkPlugin(dir, { runtimeVersion: RUNTIME })
      assert.equal(report.clean, true, type + ': ' + JSON.stringify(report.issues.slice(0, 5)))
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
      assert.equal(pkg.engines.dsh, '^' + RUNTIME)
      assert.equal(out.style.preset, 'claude')
      if (type === 'client' || type === 'bundle') {
        assert.equal(pkg.dsh.client.platform, 'web')
        assert.ok(pkg.exports['./client'])
        const client = fs.readFileSync(path.join(dir, 'client.js'), 'utf8')
        assert.ok(client.includes('settings.section'))
        assert.ok(client.includes('--pd-bg'))
      }
      if (type === 'bundle') assert.ok(fs.readFileSync(path.join(dir, 'index.js'), 'utf8').includes('_hello'))
      if (type === 'config') assert.equal(fs.existsSync(path.join(dir, 'index.js')), false)
      if (type === 'host') assert.equal(fs.existsSync(path.join(dir, 'client.js')), false)
    }
  } finally { cleanup(base) }
})

test('scaffold refuses to overwrite a non-empty directory', () => {
  const d = tmp()
  try {
    const keep = path.join(d, 'keep.txt'); fs.writeFileSync(keep, 'keep me')
    assert.throws(() => scaffoldPlugin({ type: 'host', packageName: '@local/x', displayName: 'X', dir: d, runtimeVersion: RUNTIME }), (e) => e instanceof ScaffoldError && e.code === 'target-not-empty')
    assert.equal(fs.readFileSync(keep, 'utf8'), 'keep me')
    const okDir = path.join(d, 'made')
    scaffoldPlugin({ type: 'host', packageName: '@local/made', displayName: 'Made', dir: okDir, runtimeVersion: RUNTIME })
    assert.throws(() => scaffoldPlugin({ type: 'host', packageName: '@local/made', displayName: 'Made', dir: okDir, runtimeVersion: RUNTIME }), (e) => e.code === 'target-not-empty')
  } finally { cleanup(d) }
})

test('pack builds a tgz whose entries all live under package/', () => {
  const d = scaffoldToTemp('host'); const out = tmp('pd-out-')
  try {
    const r = packPlugin(d, { runtimeVersion: RUNTIME, build: true, outDir: out })
    assert.equal(r.ok, true); assert.equal(r.blocked, false); assert.ok(r.tgz)
    const entries = listTgzEntries(fs.readFileSync(r.tgz.path))
    assert.ok(entries.length >= 8)
    assert.ok(entries.every(e => e.path.startsWith('package/')))
    assert.ok(entries.some(e => e.path === 'package/package.json'))
    assert.ok(entries.some(e => e.path === 'package/index.js'))
    assert.ok(entries.some(e => e.path === 'package/cordis.patch.yml'))
    assert.ok(r.files.some(f => f.path === 'package.json' && f.size > 0))
    assert.ok(r.rollback.length >= 3)
  } finally { cleanup(d); cleanup(out) }
})

test('pack check flags a missing CHANGELOG and blocks build on P0', () => {
  const d = scaffoldToTemp('host')
  try {
    fs.unlinkSync(path.join(d, 'CHANGELOG.md'))
    const r = packPlugin(d, { runtimeVersion: RUNTIME })
    assert.ok(r.issues.some(i => i.code === 'missing-changelog' && i.severity === 'P1'))
    const pkgFile = path.join(d, 'package.json')
    const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8')); pkg.engines.dsh = '^0.2.0'; fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2))
    const out = tmp('pd-block-')
    const blocked = packPlugin(d, { runtimeVersion: RUNTIME, build: true, outDir: out })
    assert.equal(blocked.blocked, true); assert.equal(blocked.tgz, null)
    cleanup(out)
  } finally { cleanup(path.dirname(d)) }
})

test('style: normalize, vars, css, contrast quality', () => {
  assert.equal(normalizeStyle({ preset: 'bogus' }).preset, 'system')
  const s = normalizeStyle({ preset: 'claude', mode: 'light', density: 'compact', accent: 'blue' })
  const v = styleVars(s, 'light')
  assert.equal(v['--pd-bg'], '#faf9f5'); assert.equal(v['--pd-accent'], '#2f5fb3'); assert.equal(v['--pd-control'], '36px')
  const css = styleToCss(s, '.x')
  assert.ok(css.includes('.x[data-pd-mode="light"]')); assert.ok(css.includes('.x[data-pd-mode="dark"]')); assert.ok(css.includes('--pd-accent'))
  assert.ok(Math.abs(contrastRatio('#000000', '#ffffff') - 21) < 0.1)
  const q = assessStyle(s)
  assert.equal(q.find(i => i.id === 'contrast').status, 'pass')
  assert.ok(q.every(i => i.status === 'pass'))
  assert.ok(styleCatalogView().palettes.claude.light.bg === '#faf9f5')
  const cc = styleCatalogView()
  assert.ok(contrastRatio(cc.palettes.claude.light.border, cc.palettes.claude.light.bg) >= 3)
  assert.match(q.find(i => i.id === 'contrast').detail, /边界 3\.\d+:1/)
  assert.equal(assessStyle({ preset: 'system' }).find(i => i.id === 'contrast').status, 'info')
  assert.equal(styleVars({ preset: 'system' }, 'dark')['--pd-bg'], 'transparent')
  assert.ok(styleVars({ preset: 'system' }, 'dark')['--pd-surface'].includes('--dsw-alias-bg-layer-2'))
})

test('devkit API: state -> style save -> check -> scaffold round-trip', async () => {
  const base = tmp('pd-api-')
  try {
    const stateFile = path.join(base, 'state.json')
    const devkit = createDevkit({ rootDir: ROOT, stateFile, runtimeVersion: RUNTIME })
    const api = createApi(devkit)
    let res = await api.fetch(new Request('http://local/api/dsh-plugin-devkit/state'))
    assert.equal(res.status, 200)
    let data = await res.json()
    assert.equal(data.ok, true); assert.equal(data.runtimeVersion, RUNTIME)
    assert.equal(data.target.summary.name, 'dsh-plugin-devkit'); assert.equal(data.target.load.state, 'loaded')
    assert.ok(data.styleCatalog.accents.orange.light.color)

    res = await api.fetch(new Request('http://local/api/dsh-plugin-devkit/style', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ style: { preset: 'claude', mode: 'dark', density: 'compact', accent: 'blue' } }) }))
    data = await res.json(); assert.equal(data.style.preset, 'claude'); assert.ok(data.styleQuality.find(i => i.id === 'contrast'))
    assert.equal((await devkit.getState()).style.accent, 'blue')

    res = await api.fetch(new Request('http://local/api/dsh-plugin-devkit/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dir: ROOT }) }))
    data = await res.json(); assert.equal(data.ok, true); assert.equal(data.report.clean, true); assert.equal(data.snapshot.lastCheck.path, ROOT)

    const made = path.join(base, 'made-plugin')
    res = await api.fetch(new Request('http://local/api/dsh-plugin-devkit/scaffold', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'client', packageName: '@local/api-made', displayName: 'API made', dir: made }) }))
    data = await res.json(); assert.equal(data.ok, true); assert.equal(data.snapshot.projectDir, made); assert.ok(fs.existsSync(path.join(made, 'client.js'))); assert.equal(data.report.clean, true)

    res = await api.fetch(new Request('http://local/api/dsh-plugin-devkit/style.css')); assert.equal(res.status, 200); assert.ok((await res.text()).includes('--pd-accent'))
    res = await api.fetch(new Request('http://local/api/dsh-plugin-devkit/style.css?preset=claude&mode=light&density=comfortable&accent=orange')); assert.equal(res.status, 200); const cssOverride = await res.text(); assert.ok(cssOverride.includes('#b5522d')); assert.ok(cssOverride.includes('--pd-control: 40px'))
    res = await api.fetch(new Request('http://local/api/dsh-plugin-devkit/nope')); assert.equal(res.status, 404)
    assert.equal(API_ROUTES.length, 8)
  } finally { cleanup(base) }
})

test('Host apply registers the skill, plugin_check and 8 API routes', async () => {
  const base = tmp('pd-apply-')
  try {
    const stateFile = path.join(base, 'state.json')
    const skills = []; const tools = []; const routes = []; const effects = []
    const ctx = {
      inject(names, cb) {
        if (names.includes('skills')) cb({ skills: { register(s) { skills.push(s); return () => {} } } })
        else if (names.includes('tools')) cb({ tools: { register(t) { tools.push(t); return () => {} } } })
        else if (names.includes('connection')) cb({ connection: { fetch: { register(route) { routes.push(route); return async () => {} } } }, effect(fn) { effects.push(fn()); return () => {} } })
      },
      get() { return undefined },
      logger: { warn() {} },
    }
    apply(ctx, { stateFile, runtimeVersion: RUNTIME })
    assert.equal(skills.length, 1); assert.equal(skills[0].name, SKILL_NAME); assert.equal(skills[0].description, SKILL_DESCRIPTION); assert.equal(skills[0].whenToUse, SKILL_WHEN_TO_USE); assert.deepEqual(skills[0].metadata.triggers, SKILL_TRIGGERS)
    assert.ok(skills[0].content.includes('plugin_check'))
    assert.equal(tools.length, 1); assert.equal(tools[0].name, PLUGIN_CHECK_TOOL)
    assert.equal(routes.length, 8)
    assert.ok(routes.some(r => r.path.endsWith('/state') && r.methods.includes('GET')))
    const report = await tools[0].execute({ path: ROOT }, { signal: new AbortController().signal })
    assert.equal(report.clean, true); assert.equal(report.summary.name, 'dsh-plugin-devkit')
    assert.ok(tools[0].output.render({}, report)[0].text.includes('plugin_check'))
  } finally { cleanup(base) }
})

test('UI copy guideline is shipped in the skill', () => {
  const guide = fs.readFileSync(path.join(ROOT, 'skills/dsh-plugin-dev/references/ui-guidelines.md'), 'utf8')
  assert.match(guide, /中文/); assert.match(guide, /核心/); assert.match(guide, /Primer/)
  assert.ok(fs.readFileSync(path.join(ROOT, 'skills/dsh-plugin-dev/SKILL.md'), 'utf8').includes('ui-guidelines.md'))
})

test('client module loads through the host module loader and registers settings.section', async () => {
  let captured = null
  globalThis.window = { __ModuleLoader__: { load(def) { captured = def } } }
  try {
    await import(pathToFileURL(path.join(ROOT, 'client.js')).href + '?test=' + Date.now())
  } finally { delete globalThis.window }
  assert.ok(captured); assert.equal(captured.id, 'dsh-plugin-devkit')
  const fakeReact = { createElement: (...args) => args, useState: (v) => [v, () => {}], useEffect() {}, useRef: (v) => ({ current: v }) }
  const mod = captured.factory((id) => { if (id === 'react') return fakeReact; throw new Error('unexpected require ' + id) })
  assert.equal(mod.name, 'dsh-plugin-devkit'); assert.ok(mod.inject.includes('slots')); assert.ok(mod.inject.includes('locale')); assert.equal(typeof mod.apply, 'function')
  const effects = []; const slots = []
  const ctx = { effect(fn) { effects.push(fn()); return () => {} }, locale: { register(ns, dicts) { assert.equal(ns, 'pluginDevkit'); assert.ok(dicts.zh.nav); return () => {} }, bind() { return (k) => k } }, slots: { inject(name, fn) { assert.equal(name, 'settings.section'); return fn() }, register(opts, comp) { slots.push({ opts, comp }); return () => {} } } }
  mod.apply(ctx)
  assert.equal(effects.length, 1); assert.equal(slots.length, 1); assert.equal(slots[0].opts.id, 'plugin-devkit'); assert.equal(slots[0].opts.name, 'settings.section')
  assert.ok(fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8').includes('/api/dsh-plugin-devkit'))
  assert.ok(fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8').includes('pd-toc'))
  const qc = mod.__test__.qualityChecks(styleCatalogView(), { preset: 'claude', mode: 'light', density: 'comfortable', accent: 'blue' }, 'light')
  assert.match(qc.find(x => x.id === 'contrast').detail, /边界 3\.\d+:1/)
  assert.ok(qc.every(x => x.status === 'pass'))
  assert.equal(mod.__test__.qualityChecks(styleCatalogView(), { preset: 'system', mode: 'system', density: 'comfortable', accent: 'orange' }, 'light').find(x => x.id === 'contrast').status, 'info')
})
