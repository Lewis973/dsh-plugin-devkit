import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkPlugin, satisfiesRange, parseSemver, extractPatchRows, renderCheckReport, packPlugin, listTgzEntries, cleanPlugin, findCleanupCandidates } from './lib/check.mjs'
import { normalizeStyle, styleToCss, styleVars, assessStyle, contrastRatio, styleCatalogView, scaffoldPlugin, SCAFFOLD_TYPES, ScaffoldError, slugOf } from './lib/scaffold.mjs'
import { apply, name, SKILL_NAME, TOOL_NAMES } from './index.js'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const RT = '0.3.0-rc.2'
function tmp(tag) { return fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-plugin-devkit-' + tag + '-')) }
function rm(p) { fs.rmSync(p, { recursive: true, force: true }) }
function makeCtx() {
  const skills = [], tools = []
  const ctx = {
    inject(names, cb) {
      if (names.includes('skills')) cb({ skills: { register(s) { skills.push(s); return () => {} } } })
      if (names.includes('tools')) cb({ tools: { register(t) { tools.push(t); return () => {} } } })
    },
    get(name) { if (name === 'clientModules') return { graph: () => ({ release: { version: RT } }) } },
    logger: { warn() {} },
  }
  return { ctx, skills, tools }
}

test('semver: caret with prerelease matches the running rc version', () => {
  assert.deepEqual(parseSemver('0.3.0-rc.2'), { major: 0, minor: 3, patch: 0, pre: ['rc', '2'] })
  assert.equal(satisfiesRange('0.3.0-rc.2', '^0.3.0-rc.2'), true)
  assert.equal(satisfiesRange('0.3.0', '^0.3.0-rc.2'), true)
  assert.equal(satisfiesRange('0.2.9', '^0.3.0-rc.2'), false)
})

test('extractPatchRows reads id/name without a YAML dependency', () => {
  const rows = extractPatchRows('- insert:\n    - id: dsh-plugin-devkit\n      name: dsh-plugin-devkit\n')
  assert.deepEqual(rows, [{ id: 'dsh-plugin-devkit', name: 'dsh-plugin-devkit' }])
})

test('the devkit repository is clean under plugin_check', () => {
  const r = checkPlugin(ROOT, { runtimeVersion: RT })
  assert.equal(r.clean, true)
  assert.equal(r.summary.name, 'dsh-plugin-devkit')
  assert.ok(renderCheckReport(r).includes('plugin_check'))
})

test('plugin_check catches an empty directory and invalid package.json with paths and fixes', () => {
  const dir = tmp('empty')
  try {
    let r = checkPlugin(dir, { runtimeVersion: RT })
    assert.equal(r.counts.P0 > 0, true)
    assert.ok(r.issues.some(i => i.code === 'missing-package-json' && i.path === 'package.json'))
    fs.writeFileSync(path.join(dir, 'package.json'), '{ bad json')
    r = checkPlugin(dir, { runtimeVersion: RT })
    assert.ok(r.issues.some(i => i.code === 'invalid-package-json'))
  } finally { rm(dir) }
})

test('plugin_check catches missing manifest in a real scaffold and is read-only', () => {
  const dir = tmp('missing')
  try {
    scaffoldPlugin({ type: 'host', packageName: '@local/missing-test', displayName: 'Missing Test', dir, runtimeVersion: RT })
    const pkgFile = path.join(dir, 'package.json')
    const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'))
    delete pkg.dsh.bundle.patch
    fs.writeFileSync(pkgFile, JSON.stringify(pkg))
    const before = fs.statSync(pkgFile).mtimeMs
    const r = checkPlugin(dir, { runtimeVersion: RT })
    assert.ok(r.issues.some(i => i.code === 'missing-bundle-patch'))
    assert.equal(fs.statSync(pkgFile).mtimeMs, before)
  } finally { rm(dir) }
})

test('all four scaffolds are complete and clean', () => {
  for (const type of SCAFFOLD_TYPES) {
    const dir = tmp('scaffold-' + type)
    try {
      const out = scaffoldPlugin({ type, packageName: '@local/plugin-' + type, displayName: 'Plugin ' + type, dir, style: { preset: 'claude' }, runtimeVersion: RT })
      assert.equal(out.dir, dir)
      assert.ok(out.files.includes('package.json'))
      assert.ok(out.files.includes('README.md'))
      assert.ok(fs.existsSync(path.join(dir, 'package.json')))
      const r = checkPlugin(dir, { runtimeVersion: RT })
      assert.equal(r.counts.P0, 0, type + ': ' + JSON.stringify(r.issues))
      assert.equal(r.clean, true, type + ': ' + JSON.stringify(r.issues))
    } finally { rm(dir) }
  }
})

test('scaffold refuses to overwrite a non-empty directory', () => {
  const dir = tmp('nonempty')
  try {
    fs.writeFileSync(path.join(dir, 'keep.txt'), 'x')
    assert.throws(() => scaffoldPlugin({ type: 'host', packageName: '@local/nonempty', displayName: 'Nonempty', dir, runtimeVersion: RT }), ScaffoldError)
  } finally { rm(dir) }
})

test('pack builds a tgz whose entries all live under package/', () => {
  const dir = tmp('pack')
  try {
    scaffoldPlugin({ type: 'host', packageName: '@local/pack-test', displayName: 'Pack Test', dir, runtimeVersion: RT })
    const out = packPlugin(dir, { runtimeVersion: RT, build: true, outDir: path.join(dir, '..', 'out-' + Date.now()) })
    assert.equal(out.ok, true)
    assert.ok(out.tgz && out.tgz.size > 0)
    const names = listTgzEntries(fs.readFileSync(out.tgz.path))
    assert.ok(names.length > 0)
    assert.ok(names.every(n => n.path.startsWith('package/')))
  } finally { rm(dir) }
})

test('pack check flags a missing CHANGELOG and blocks build on P0', () => {
  const dir = tmp('packbad')
  try {
    scaffoldPlugin({ type: 'host', packageName: '@local/pack-bad', displayName: 'Pack Bad', dir, runtimeVersion: RT })
    fs.rmSync(path.join(dir, 'CHANGELOG.md'))
    const out = packPlugin(dir, { runtimeVersion: RT, build: false })
    assert.equal(out.ok, true)
    assert.ok(out.issues.some(i => i.code === 'missing-changelog'))
  } finally { rm(dir) }
})

test('style: normalize, vars, css, contrast quality', () => {
  const s = normalizeStyle({ preset: 'claude', mode: 'dark', density: 'compact', accent: '#d97757' })
  assert.equal(s.preset, 'claude'); assert.equal(s.mode, 'dark'); assert.equal(s.density, 'compact'); assert.equal(s.accent, 'orange')
  assert.ok(styleVars(s)['--pd-accent'])
  assert.ok(styleToCss(s).includes('.dsh-plugin-devkit'))
  const q = assessStyle(s)
  assert.ok(q.length >= 3)
  assert.ok(typeof contrastRatio('#000000', '#ffffff') === 'number')
  assert.ok(styleCatalogView() && typeof styleCatalogView() === 'object')
})

test('Host apply registers the skill and five direct-callable tools', () => {
  const { ctx, skills, tools } = makeCtx()
  apply(ctx, { runtimeVersion: RT })
  assert.equal(name, 'dsh-plugin-devkit')
  assert.equal(skills.length, 1)
  assert.equal(skills[0].name, SKILL_NAME)
  assert.ok(skills[0].content.includes('plugin_scaffold'))
  assert.deepEqual(tools.map(t => t.name).sort(), [...TOOL_NAMES].sort())
  assert.equal(tools.length, 5)
})

test('plugin_check tool executes and reports the repository clean', async () => {
  const { ctx, tools } = makeCtx(); apply(ctx, { runtimeVersion: RT })
  const tool = tools.find(t => t.name === 'plugin_check')
  const r = await tool.execute({ path: ROOT }, { signal: new AbortController().signal })
  assert.equal(r.clean, true)
  assert.ok(tool.output.render({ path: ROOT }, r)[0].text.includes('plugin_check'))
})

test('plugin_scaffold tool creates a clean plugin', async () => {
  const base = tmp('tool-scaffold'); const dir = path.join(base, 'my-plugin')
  try {
    const { ctx, tools } = makeCtx(); apply(ctx, { runtimeVersion: RT })
    const tool = tools.find(t => t.name === 'plugin_scaffold')
    const r = await tool.execute({ type: 'bundle', package_name: '@local/tool-plugin', directory: dir, display_name: 'Tool Plugin' }, { signal: new AbortController().signal })
    assert.equal(r.ok, true); assert.ok(r.fileCount > 5); assert.equal(r.report.clean, true)
    assert.ok(tool.output.render({}, r)[0].text.includes('已创建'))
  } finally { rm(base) }
})

test('plugin_pack and plugin_trial tools execute', async () => {
  const base = tmp('tool-pack'); const dir = path.join(base, 'plugin')
  try {
    scaffoldPlugin({ type: 'host', packageName: '@local/tool-pack', displayName: 'Tool Pack', dir, runtimeVersion: RT })
    const { ctx, tools } = makeCtx(); apply(ctx, { runtimeVersion: RT })
    const pack = tools.find(t => t.name === 'plugin_pack')
    const pr = await pack.execute({ directory: dir, build: false }, { signal: new AbortController().signal })
    assert.equal(pr.ok, true); assert.ok(pack.output.render({}, pr)[0].text.includes('plugin_pack'))
    const trial = tools.find(t => t.name === 'plugin_trial')
    const tr = await trial.execute({ directory: dir }, { signal: new AbortController().signal })
    assert.ok(tr.prompt.includes('virtual_dsh')); assert.ok(tr.checklist.length >= 3)
  } finally { rm(base) }
})

test('plugin_clean only touches its own plugin and keeps a trash copy', () => {
  const base = tmp('clean'); const dir = path.join(base, 'plugin'); const outside = path.join(base, 'keep.txt')
  try {
    scaffoldPlugin({ type: 'host', packageName: '@local/clean-test', displayName: 'Clean Test', dir, runtimeVersion: RT })
    fs.mkdirSync(path.join(dir, 'lib')); fs.writeFileSync(path.join(dir, 'lib', 'orphan.mjs'), 'export const orphan = true\n'); fs.writeFileSync(path.join(dir, 'junk.log'), 'junk'); fs.writeFileSync(path.join(dir, 'old.bak'), 'old'); fs.writeFileSync(outside, 'keep')
    const scan = findCleanupCandidates(dir)
    assert.equal(scan.candidates.length, 2)
    assert.ok(scan.unreferencedFiles.includes('lib/orphan.mjs'))
    const cr = checkPlugin(dir, { runtimeVersion: RT })
    assert.ok(cr.issues.some(i => i.code === 'unreferenced-file'))
    const dry = cleanPlugin(dir, { confirm: false })
    assert.equal(dry.deleted.length, 0)
    assert.ok(fs.existsSync(path.join(dir, 'junk.log')))
    const done = cleanPlugin(dir, { confirm: true })
    assert.equal(done.deleted.length, 2)
    assert.ok(!fs.existsSync(path.join(dir, 'junk.log')))
    assert.ok(fs.existsSync(outside))
    assert.ok(fs.existsSync(path.join(done.trash, 'junk.log')))
    assert.ok(fs.existsSync(path.join(dir, 'lib', 'orphan.mjs')))
    assert.ok(done.restore)
  } finally { rm(base) }
})

test('plugin_check flags duplicate files as P2', () => {
  const dir = tmp('dup')
  try {
    scaffoldPlugin({ type: 'host', packageName: '@local/dup-test', displayName: 'Dup Test', dir, runtimeVersion: RT })
    fs.writeFileSync(path.join(dir, 'a.txt'), 'same content'); fs.writeFileSync(path.join(dir, 'b.txt'), 'same content')
    const r = checkPlugin(dir, { runtimeVersion: RT })
    assert.ok(r.issues.some(i => i.code === 'duplicate-files' && i.severity === 'P2'))
  } finally { rm(dir) }
})

test('SKILL teaches frontend, backend, publish last and cleanup rules', () => {
  const sk = fs.readFileSync(path.join(ROOT, 'skills/dsh-plugin-dev/SKILL.md'), 'utf8')
  for (const word of ['前端', '后端', 'plugin_scaffold', 'plugin_clean', 'plugin_pack', 'GitHub', '插件市场', '合并', '精简', 'ctx.slots']) assert.ok(sk.includes(word), word)
  const ui = fs.readFileSync(path.join(ROOT, 'skills/dsh-plugin-dev/references/ui-design.md'), 'utf8')
  for (const word of ['设置页', '使用页', 'prefers-reduced-motion', '来源']) assert.ok(ui.includes(word), word)
  assert.ok(sk.includes('references/ui-design.md'))
  assert.equal(fs.existsSync(path.join(ROOT, 'skills/dsh-plugin-dev/references/ui-guidelines.md')), false)
})

test('plugin_check flags UI anti-patterns for client plugins', () => {
  const dir = tmp('ui')
  try {
    scaffoldPlugin({ type: 'client', packageName: '@local/ui-test', displayName: 'UI Test', dir, runtimeVersion: RT })
    const f = path.join(dir, 'client.js')
    let text = fs.readFileSync(f, 'utf8')
    text = text.replaceAll(':focus-visible', ':notfocus').replaceAll('prefers-reduced-motion', 'no-preference')
    text += "\nconst bad = 'transition: all; outline: none; <iframe>';\nimport x from '@deepseek-ai/dsh-client-ui-primitives'\n"
    fs.writeFileSync(f, text)
    const r = checkPlugin(dir, { runtimeVersion: RT })
    const codes = new Set(r.issues.map(i => i.code))
    for (const c of ['ui-transition-all', 'ui-reduced-motion', 'ui-focus-visible', 'ui-iframe', 'ui-primitives-import']) assert.ok(codes.has(c), c + ': ' + JSON.stringify(r.issues))
    assert.equal(r.issues.find(i => i.code === 'ui-primitives-import').severity, 'P1')
    assert.equal(r.issues.find(i => i.code === 'ui-transition-all').severity, 'P2')
    assert.equal(r.counts.P0, 0)
  } finally { rm(dir) }
})

test('package is Host-only: no dsh.client and no client export', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
  assert.equal(pkg.version, '0.3.3')
  assert.equal(Boolean(pkg.dsh && pkg.dsh.client), false)
  assert.equal(Boolean(pkg.exports && pkg.exports['./client']), false)
  assert.equal(fs.existsSync(path.join(ROOT, 'client.js')), false)
})
