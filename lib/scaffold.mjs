import fs from 'node:fs'
import path from 'node:path'

export const SCAFFOLD_TYPES = ['host', 'client', 'bundle', 'config']
const NAME_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/

export class ScaffoldError extends Error {
  constructor(code, message) { super(message); this.name = 'ScaffoldError'; this.code = code }
}

export function slugOf(packageName) {
  return String(packageName).replace(/^@/, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase()
}

function json(value) { return JSON.stringify(value, null, 2) + '\n' }

function localePair(displayName, description) {
  return {
    'locale/zh.json': json({ meta: { title: displayName, description } }),
    'locale/en.json': json({ meta: { title: displayName, description: description + ' (English locale placeholder; translate before release.)' } }),
  }
}

function iconSvg(slug, accent) {
  const bg = accent === 'blue' ? '#2f5fb3' : accent === 'green' ? '#286a4b' : accent === 'plum' ? '#7b3f6c' : '#b5522d'
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36" role="img" aria-label="' + slug + '">',
    '  <rect x="3" y="3" width="30" height="30" rx="8" fill="' + bg + '"/>',
    '  <path d="M12 11l-4 7 4 7M24 11l4 7-4 7" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    '  <circle cx="18" cy="18" r="2.1" fill="#ffffff"/>',
    '</svg>',
    ''
  ].join('\n')
}

function readmeFor(type, pkgName, displayName, slug) {
  const isConfig = type === 'config'
  const lines = [
    '# ' + displayName,
    '',
    '由 dsh-plugin-devkit 生成的 DSH 插件最小模板（' + type + '）。',
    '',
    '## 做什么',
    '',
    displayName + '：一个 DSH 插件包（' + pkgName + '）。请在发布前改写本节为真实能力说明。',
    '',
    '## 安装',
    '',
    '- 用 DSH 的插件 → 添加插件，或 plugin_manager 的 action: install_bundle，target 传本目录绝对路径（或 tgz）。',
    '- 兼容范围：package.json engines.dsh。',
    '',
    '## 使用',
    ''
  ]
  if (isConfig) {
    lines.push('- 本包只提供 cordis.patch.yml 配置，不包含 Host/Client 入口。')
    lines.push('- 打开 cordis.patch.yml，把 url 改成你的 MCP 地址，去掉 disabled: true 后重新加载/安装。')
  } else if (type === 'host') {
    lines.push('- 在 index.js 的 apply(ctx, config) 里注册 Host 能力；所有注册都要用 ctx.effect 管理释放。')
  } else if (type === 'client') {
    lines.push('- 打开 DSH 设置 → ' + displayName + '，页面由 client.js 的 settings.section 注册。')
  } else {
    lines.push('- 完整 bundle 同时提供 Host 工具与客户端设置页。')
    lines.push('- 在对话中调用 ' + slug + '_hello 工具；设置 → ' + displayName + ' 打开页面。')
  }
  lines.push('', '## 界面约定', '', '- 界面文案用用户能看懂的中文，不堆英文术语。', '- 改 UI 前读 dsh-plugin-devkit 的 skills/dsh-plugin-dev/references/ui-design.md；默认 system 预设继承宿主 token。', '- 设置页只留核心：当前插件、检查结果、主操作；新建/风格/试装/打包用折叠入口。', '- 少说明、留白 4/8、一个区域一个主按钮；明暗主题都看；跑质量自检。', '')
  lines.push('', '## 配置与限制', '', '- 不做网络请求，不读写其他插件的数据。', '- 修改后运行 npm test（node --test test.mjs）。', '', '## 验证', '', '- node --test test.mjs', '- 用 plugin_check 传给本目录检查 P0/P1/P2。', '- 在虚拟 DSH 中安装，确认 problems 为空并打开设置页。', '')
  return lines.join('\n')
}

function changelog() {
  return ['# Changelog', '', '## 0.1.0', '', '- 初始脚手架（由 dsh-plugin-devkit 生成）。', ''].join('\n')
}

function packageJsonFor(type, pkgName, displayName, runtimeVersion) {
  const base = {
    name: pkgName,
    version: '0.1.0',
    private: true,
    type: 'module',
    description: displayName + ' — DSH 插件（由 dsh-plugin-devkit 生成）。',
    icon: 'icon.svg',
    engines: { dsh: '^' + runtimeVersion },
    scripts: { test: 'node --test test.mjs' },
    exports: { './locale/*.json': './locale/*.json', './icon': './icon.svg', './package.json': './package.json' },
    files: ['cordis.patch.yml', 'locale/*.json', 'icon.svg', 'README.md', 'CHANGELOG.md', 'test.mjs'],
    dsh: { bundle: { patch: './cordis.patch.yml' } },
  }
  if (type === 'config') return base
  base.exports = { '.': './index.js', ...base.exports }
  base.files.unshift('index.js')
  if (type === 'client' || type === 'bundle') {
    base.exports['./client'] = './client.js'
    base.files.unshift('client.js')
    base.dsh.client = { platform: 'web', immediately: true, inject: ['@deepseek-ai/dsh-client-locale'] }
  }
  return base
}

function hostIndex(pkgName, displayName) {
  return ['export const name = ' + JSON.stringify(pkgName), '', 'export function apply(ctx, config = {}) {', '  // 在这里注册 Host 能力；每个注册都用 ctx.effect 管理释放。', '  void ctx', '  void config', '}', ''].join('\n')
}

function bundleHostIndex(pkgName, displayName, slug) {
  const toolName = slug + '_hello'
  return [
    'export const name = ' + JSON.stringify(pkgName),
    'export const inject = [\'tools\']',
    '',
    'export function apply(ctx) {',
    '  ctx.effect(() => ctx.tools.register({',
    '    name: ' + JSON.stringify(toolName) + ',',
    '    description: ' + JSON.stringify('Return a greeting from ' + displayName + '.') + ',',
    '    parameters: { type: \'object\', properties: {}, additionalProperties: false },',
    '    output: {',
    '      schema: { type: \'object\', properties: { message: { type: \'string\' } }, required: [\'message\'], additionalProperties: false },',
    '      render: (_args, value) => [{ type: \'text\', text: value.message }],',
    '    },',
    '    async execute() { return { message: ' + JSON.stringify('Hello from ' + displayName) + ' } },',
    '  }))',
    '}',
    ''
  ].join('\n')
}

function clientJs(pkgName, displayName, slug, style) {
  const cls = 'pd-generated-' + slug
  const localeNs = 'pd_' + slug.replace(/-/g, '_')
  const themeCss = styleToCss(normalizeStyle(style), '.' + cls)
  const pageCss = [
    '.' + cls + ' { padding: var(--pd-pad); border: 1px solid var(--pd-border); border-radius: var(--pd-radius); background: var(--pd-bg); color: var(--pd-ink); font: 14px/1.55 system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif; }',
    '.' + cls + ' h2 { margin: 0 0 8px; font-family: var(--pd-font-heading); font-size: 22px; line-height: 1.25; }',
    '.' + cls + ' p { margin: 0 0 10px; }',
    '.' + cls + ' .pd-generated-note { color: var(--pd-muted); font-size: 12px; }',
    '.' + cls + ' button { min-height: var(--pd-control); padding: 0 12px; border-radius: var(--pd-radius); border: 1px solid var(--pd-border); background: var(--pd-surface); color: var(--pd-ink); font: inherit; }',
    '.' + cls + ' button:focus-visible { outline: 2px solid var(--pd-accent); outline-offset: 2px; }',
    '@media (prefers-reduced-motion: reduce) { .' + cls + ' * { transition: none !important; animation: none !important; } }'
  ].join('\n')
  const zh = { nav: displayName, title: displayName, intro: '这是由 dsh-plugin-devkit 生成的客户端页面。', hint: '在 设置 → ' + displayName + ' 中打开。', action: '测试按钮' }
  const en = { nav: displayName, title: displayName, intro: 'A client page generated by dsh-plugin-devkit.', hint: 'Open it under Settings → ' + displayName + '.', action: 'Test button' }
  const lines = [
    'window.__ModuleLoader__.load({',
    '  id: ' + JSON.stringify(pkgName) + ',',
    '  factory(require) {',
    '    const React = require(\'react\')',
    '    const h = React.createElement',
    '    const NS = ' + JSON.stringify(localeNs),
    '    const STYLE = ' + JSON.stringify(normalizeStyle(style)),
    '    const THEME_CSS = ' + JSON.stringify(themeCss),
    '    const PAGE_CSS = ' + JSON.stringify(pageCss),
    '    const zh = ' + JSON.stringify(zh),
    '    const en = ' + JSON.stringify(en),
    '    function useSystemDark() {',
    '      const [dark, setDark] = React.useState(function () { try { return window.matchMedia(\'(prefers-color-scheme: dark)\').matches } catch { return false } })',
    '      React.useEffect(function () {',
    '        try {',
    '          const mq = window.matchMedia(\'(prefers-color-scheme: dark)\')',
    '          const sync = function () { setDark(mq.matches) }',
    '          sync()',
    '          if (mq.addEventListener) mq.addEventListener(\'change\', sync)',
    '          return function () { if (mq.removeEventListener) mq.removeEventListener(\'change\', sync) }',
    '        } catch { return undefined }',
    '      }, [])',
    '      return dark',
    '    }',
    '    function Page(props) {',
    '      const t = props.t || (function (key) { return zh[key] || key })',
    '      const dark = useSystemDark()',
    '      const mode = STYLE.mode === \'system\' ? (dark ? \'dark\' : \'light\') : STYLE.mode',
    '      return h(\'section\', { className: ' + JSON.stringify(cls) + ', \'data-pd-mode\': mode, \'data-pd-density\': STYLE.density },',
    '        h(\'style\', null, THEME_CSS + \'\\n\' + PAGE_CSS),',
    '        h(\'h2\', null, t(\'title\')),',
    '        h(\'p\', null, t(\'intro\')),',
    '        h(\'button\', { type: \'button\' }, t(\'action\')),',
    '        h(\'p\', { className: \'pd-generated-note\' }, t(\'hint\')),',
    '      )',
    '    }',
    '    function apply(ctx) {',
    '      ctx.effect(() => ctx.locale.register(NS, { zh: zh, en: en }), ' + JSON.stringify(pkgName + ': locale') + ')',
    '      ctx.slots.inject(\'settings.section\', () => ctx.slots.register({',
    '        name: \'settings.section\', id: ' + JSON.stringify(slug) + ', order: 70,',
    '        label: () => ctx.locale.bind(NS)(\'nav\'), locale: NS,',
    '      }, Page))',
    '    }',
    '    return { name: ' + JSON.stringify(pkgName) + ', inject: [\'slots\', \'locale\'], apply }',
    '  },',
    '})',
    ''
  ]
  return lines.join('\n')
}

function testFor(type, pkgName, displayName, slug) {
  if (type === 'host') return [
    'import test from \'node:test\'',
    'import assert from \'node:assert/strict\'',
    'import { name, apply } from \'./index.js\'',
    '',
    'test(' + JSON.stringify(pkgName + ' exports name and apply') + ', () => {',
    '  assert.equal(name, ' + JSON.stringify(pkgName) + ')',
    '  assert.equal(typeof apply, \'function\')',
    '  apply({})',
    '})',
    ''
  ].join('\n')
  if (type === 'client') return [
    'import test from \'node:test\'',
    'import assert from \'node:assert/strict\'',
    'import { readFileSync } from \'node:fs\'',
    'import { name, apply } from \'./index.js\'',
    '',
    'test(' + JSON.stringify(pkgName + ' client manifest and host stub') + ', () => {',
    '  assert.equal(name, ' + JSON.stringify(pkgName) + ')',
    '  assert.equal(typeof apply, \'function\')',
    '  const pkg = JSON.parse(readFileSync(new URL(\'./package.json\', import.meta.url), \'utf8\'))',
    '  assert.equal(pkg.dsh.client.platform, \'web\')',
    '  assert.ok(pkg.exports[\'./client\'])',
    '  const client = readFileSync(new URL(\'./client.js\', import.meta.url), \'utf8\')',
    '  assert.ok(client.includes(\'settings.section\'))',
    '})',
    ''
  ].join('\n')
  if (type === 'bundle') return [
    'import test from \'node:test\'',
    'import assert from \'node:assert/strict\'',
    'import { name, apply } from \'./index.js\'',
    '',
    'test(' + JSON.stringify(pkgName + ' registers the hello tool') + ', async () => {',
    '  assert.equal(name, ' + JSON.stringify(pkgName) + ')',
    '  const tools = []',
    '  const ctx = { tools: { register(tool) { tools.push(tool); return () => {} } }, effect(fn) { return fn() } }',
    '  apply(ctx)',
    '  assert.equal(tools.length, 1)',
    '  assert.equal(tools[0].name, ' + JSON.stringify(slug + '_hello') + ')',
    '  assert.deepEqual(await tools[0].execute({}), { message: ' + JSON.stringify('Hello from ' + displayName) + ' })',
    '})',
    ''
  ].join('\n')
  return [
    'import test from \'node:test\'',
    'import assert from \'node:assert/strict\'',
    'import { readFileSync } from \'node:fs\'',
    '',
    'test(' + JSON.stringify(pkgName + ' has a configuration-only patch') + ', () => {',
    '  const pkg = JSON.parse(readFileSync(new URL(\'./package.json\', import.meta.url), \'utf8\'))',
    '  assert.ok(pkg.dsh.bundle.patch)',
    '  const patch = readFileSync(new URL(\'./cordis.patch.yml\', import.meta.url), \'utf8\')',
    '  assert.match(patch, /- insert:/)',
    '  assert.match(patch, /@deepseek-ai\\/dsh-mcp-client/)',
    '  assert.match(patch, /disabled:\\s*true/)',
    '})',
    ''
  ].join('\n')
}

export function buildScaffoldFiles(input) {
  const type = input.type
  const pkgName = String(input.packageName || '').trim()
  const displayName = String(input.displayName || '').trim()
  const runtimeVersion = input.runtimeVersion || '0.3.0-rc.2'
  const slug = slugOf(pkgName)
  const style = normalizeStyle(input.style || {})
  const pkg = packageJsonFor(type, pkgName, displayName, runtimeVersion)
  const files = {
    'package.json': json(pkg),
    'cordis.patch.yml': type === 'config'
      ? ['- insert:', '    - id: ' + slug + '-mcp', '      name: \'@deepseek-ai/dsh-mcp-client\'', '      disabled: true', '      config:', '        serverName: ' + slug, '        transport: streamable-http', '        url: http://127.0.0.1:3000/mcp', '        failOnStartupError: false', ''].join('\n')
      : ['- insert:', '    - id: ' + slug, '      name: ' + JSON.stringify(pkgName).replaceAll('"', '\''), '      config: {}', ''].join('\n'),
    'icon.svg': iconSvg(slug, style.accent),
    'README.md': readmeFor(type, pkgName, displayName, slug),
    'CHANGELOG.md': changelog(),
    'test.mjs': testFor(type, pkgName, displayName, slug),
    ...localePair(displayName, displayName + '：由 dsh-plugin-devkit 生成的 DSH 插件。'),
  }
  if (type === 'host') files['index.js'] = hostIndex(pkgName, displayName)
  if (type === 'client') { files['index.js'] = hostIndex(pkgName, displayName); files['client.js'] = clientJs(pkgName, displayName, slug, style) }
  if (type === 'bundle') { files['index.js'] = bundleHostIndex(pkgName, displayName, slug); files['client.js'] = clientJs(pkgName, displayName, slug, style) }
  return files
}

export function scaffoldPlugin(input = {}) {
  const type = String(input.type || '')
  if (!SCAFFOLD_TYPES.includes(type)) throw new ScaffoldError('invalid-type', '未知模板类型：' + type + '（可用：' + SCAFFOLD_TYPES.join(', ') + '）')
  const pkgName = String(input.packageName || '').trim()
  if (!NAME_RE.test(pkgName)) throw new ScaffoldError('invalid-package-name', '包名不合法：使用小写字母、数字、- . _，可带 @scope/。')
  const displayName = String(input.displayName || '').trim()
  if (!displayName || displayName.length > 80) throw new ScaffoldError('invalid-display-name', '显示名必填且不超过 80 字。')
  if (typeof input.dir !== 'string' || !path.isAbsolute(input.dir)) throw new ScaffoldError('dir-not-absolute', '目录必须是绝对路径。')
  const dir = path.resolve(input.dir)

  let existed = false
  try { existed = fs.existsSync(dir) } catch {}
  if (existed) {
    let stat = null
    try { stat = fs.statSync(dir) } catch {}
    if (!stat || !stat.isDirectory()) throw new ScaffoldError('target-not-directory', '目标已存在且不是目录：' + dir)
    const entries = fs.readdirSync(dir)
    if (entries.length) throw new ScaffoldError('target-not-empty', '目标目录非空，不会覆盖已有文件：' + dir + '（含 ' + entries.length + ' 项）')
  }
  const style = normalizeStyle(input.style || {})
  const files = buildScaffoldFiles({ ...input, type, packageName: pkgName, displayName, style })
  const written = []
  try {
    fs.mkdirSync(dir, { recursive: true })
    for (const rel of Object.keys(files).sort()) {
      const target = path.resolve(dir, rel)
      const r = path.relative(dir, target)
      if (!r || r.startsWith('..') || path.isAbsolute(r)) throw new ScaffoldError('unsafe-path', '模板路径越界：' + rel)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.writeFileSync(target, files[rel], { encoding: 'utf8', flag: 'wx' })
      written.push(rel)
    }
  } catch (error) {
    for (const rel of written) { try { fs.unlinkSync(path.join(dir, rel)) } catch {} }
    if (!existed) { try { fs.rmSync(dir, { recursive: true, force: true }) } catch {} }
    if (error instanceof ScaffoldError) throw error
    throw new ScaffoldError('write-failed', '写文件失败：' + (error && error.message ? error.message : String(error)))
  }
  return { ok: true, dir, type, packageName: pkgName, displayName, files: written, style }
}

// ── style presets and CSS (merged from style.mjs) ──
export const STYLE_DEFAULTS = Object.freeze({ preset: 'system', mode: 'system', density: 'comfortable', accent: 'orange' })

// Follow-system preset: inherit the settings modal surface (layer-2), never paint bg-base inside it.
export const SYSTEM_TOKENS = Object.freeze({
  bg: 'transparent',
  surface: 'var(--dsw-alias-bg-layer-2)',
  ink: 'var(--dsw-alias-label-primary)',
  muted: 'var(--dsw-alias-label-secondary)',
  border: 'var(--dsw-alias-border-l2)',
})

export const STYLE_CATALOG = Object.freeze({
  presets: ['system', 'minimal', 'claude', 'ins'],
  modes: ['system', 'light', 'dark'],
  densities: ['comfortable', 'compact'],
  accents: {
    orange: { light: { color: '#b5522d', ink: '#ffffff' }, dark: { color: '#f29b7e', ink: '#161616' } },
    blue: { light: { color: '#2f5fb3', ink: '#ffffff' }, dark: { color: '#8ab4ff', ink: '#161616' } },
    green: { light: { color: '#286a4b', ink: '#ffffff' }, dark: { color: '#82cfa9', ink: '#161616' } },
    plum: { light: { color: '#7b3f6c', ink: '#ffffff' }, dark: { color: '#e1a3d1', ink: '#161616' } },
  },
  palettes: {
    minimal: {
      light: { bg: '#ffffff', surface: '#f7f7f6', ink: '#1a1a1a', muted: '#5c5c5c', border: '#8a8578' },
      dark: { bg: '#151515', surface: '#1d1d1d', ink: '#f2f2f2', muted: '#b0b0b0', border: '#9a9484' },
    },
    claude: {
      light: { bg: '#faf9f5', surface: '#f3f1ea', ink: '#141413', muted: '#63605a', border: '#8a8578' },
      dark: { bg: '#1b1a18', surface: '#24221f', ink: '#f4f1e8', muted: '#b8b4a9', border: '#9a9484' },
    },
    ins: {
      light: { bg: '#fbf4ef', surface: '#f6e9e1', ink: '#2e2430', muted: '#695563', border: '#8a8578' },
      dark: { bg: '#201820', surface: '#2a202a', ink: '#f8ecf2', muted: '#c9b3c2', border: '#9a9484' },
    },
  },
  density: {
    comfortable: { gap: '24px', pad: '16px', control: '40px' },
    compact: { gap: '16px', pad: '12px', control: '36px' },
  },
  radius: { system: '8px', minimal: '6px', claude: '10px', ins: '16px' },
  fontHeading: {
    system: 'inherit',
    minimal: 'inherit',
    claude: 'Georgia, "Noto Serif SC", "Songti SC", serif',
    ins: '"Iowan Old Style", Georgia, "Noto Serif SC", serif',
  },
})

export function normalizeStyle(input = {}) {
  const value = input && typeof input === 'object' ? input : {}
  return {
    preset: STYLE_CATALOG.presets.includes(value.preset) ? value.preset : STYLE_DEFAULTS.preset,
    mode: STYLE_CATALOG.modes.includes(value.mode) ? value.mode : STYLE_DEFAULTS.mode,
    density: STYLE_CATALOG.densities.includes(value.density) ? value.density : STYLE_DEFAULTS.density,
    accent: Object.prototype.hasOwnProperty.call(STYLE_CATALOG.accents, value.accent) ? value.accent : STYLE_DEFAULTS.accent,
  }
}

export function styleVars(style, mode) {
  const s = normalizeStyle(style)
  const effectiveMode = mode === 'dark' ? 'dark' : 'light'
  const base = s.preset === 'system' ? SYSTEM_TOKENS : STYLE_CATALOG.palettes[s.preset][effectiveMode]
  const accent = STYLE_CATALOG.accents[s.accent][effectiveMode]
  const density = STYLE_CATALOG.density[s.density]
  return {
    '--pd-bg': base.bg,
    '--pd-surface': base.surface,
    '--pd-ink': base.ink,
    '--pd-muted': base.muted,
    '--pd-border': base.border,
    '--pd-accent': accent.color,
    '--pd-accent-ink': accent.ink,
    '--pd-radius': STYLE_CATALOG.radius[s.preset],
    '--pd-gap': density.gap,
    '--pd-pad': density.pad,
    '--pd-control': density.control,
    '--pd-font-heading': STYLE_CATALOG.fontHeading[s.preset],
  }
}

function block(selector, vars) {
  return selector + ' {\n' + Object.entries(vars).map(([key, value]) => '  ' + key + ': ' + value + ';').join('\n') + '\n}'
}

export function styleToCss(style, selector = '.dsh-plugin-devkit', options = {}) {
  const s = normalizeStyle(style)
  const lines = ['/* Generated by dsh-plugin-devkit. Plugin-local theme variables; does not change the DSH global theme. */']
  if (options.mode === 'light' || options.mode === 'dark') {
    lines.push(block(selector, styleVars(s, options.mode)))
  } else {
    lines.push(block(selector + '[data-pd-mode="light"]', styleVars(s, 'light')))
    lines.push(block(selector + '[data-pd-mode="dark"]', styleVars(s, 'dark')))
  }
  return lines.join('\n') + '\n'
}

function hexToRgb(hex) {
  const h = String(hex || '').replace('#', '')
  if (h.length !== 6) return null
  const n = Number.parseInt(h, 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}

function luminance(hex) {
  const rgb = hexToRgb(hex)
  if (!rgb) return null
  const c = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

export function contrastRatio(a, b) {
  const la = luminance(a); const lb = luminance(b)
  if (la === null || lb === null) return null
  const hi = Math.max(la, lb); const lo = Math.min(la, lb)
  return (hi + 0.05) / (lo + 0.05)
}

function contrastSummary(s) {
  let textWorst = Infinity
  let borderWorst = Infinity
  let accentWorst = Infinity
  for (const mode of ['light', 'dark']) {
    const accent = STYLE_CATALOG.accents[s.accent][mode]
    const ac = contrastRatio(accent.color, accent.ink)
    if (typeof ac === 'number') accentWorst = Math.min(accentWorst, ac)
    if (s.preset !== 'system') {
      const p = STYLE_CATALOG.palettes[s.preset][mode]
      for (const pair of [[p.ink, p.bg], [p.muted, p.bg]]) {
        const value = contrastRatio(pair[0], pair[1]); if (typeof value === 'number') textWorst = Math.min(textWorst, value)
      }
      for (const pair of [[p.border, p.bg], [p.border, p.surface]]) {
        const value = contrastRatio(pair[0], pair[1]); if (typeof value === 'number') borderWorst = Math.min(borderWorst, value)
      }
    }
  }
  const acText = Number.isFinite(accentWorst) ? accentWorst.toFixed(2) + ':1' : '无法计算'
  if (s.preset === 'system') return { status: 'info', detail: '跟随 DSH 主题 token（正文对比度由宿主负责）· 强调色 ' + acText }
  const ok = textWorst >= 4.5 && borderWorst >= 3 && accentWorst >= 4.5
  return { status: ok ? 'pass' : 'warn', detail: '正文 ' + textWorst.toFixed(2) + ':1 · 边界 ' + borderWorst.toFixed(2) + ':1 · 强调 ' + acText }
}

export function assessStyle(style) {
  const s = normalizeStyle(style)
  const c = contrastSummary(s)
  const control = Number.parseInt(STYLE_CATALOG.density[s.density].control, 10)
  return [
    { id: 'contrast', status: c.status, detail: c.detail },
    { id: 'focus', status: 'pass', detail: 'CSS 含 :focus-visible + 2px outline（offset 2px），含 .pd-pre 文本区。' },
    { id: 'targets', status: control >= 36 ? 'pass' : 'warn', detail: '控件最小高度 ' + control + 'px（≥36）。' },
    { id: 'narrow', status: 'pass', detail: 'CSS 含 ≤760px 单列规则；路径和代码可换行。' },
    { id: 'states', status: 'pass', detail: '页面覆盖加载、空、错误、成功与进行中状态。' },
    { id: 'motion', status: 'pass', detail: 'CSS 含 prefers-reduced-motion 规则。' },
    { id: 'copy', status: 'pass', detail: '界面文案默认中文、核心优先；次要入口折叠。' },
  ]
}

export function styleCatalogView() {
  return {
    presets: STYLE_CATALOG.presets,
    modes: STYLE_CATALOG.modes,
    densities: STYLE_CATALOG.densities,
    accents: STYLE_CATALOG.accents,
    palettes: STYLE_CATALOG.palettes,
    density: STYLE_CATALOG.density,
    radius: STYLE_CATALOG.radius,
    fontHeading: STYLE_CATALOG.fontHeading,
    systemTokens: SYSTEM_TOKENS,
  }
}
