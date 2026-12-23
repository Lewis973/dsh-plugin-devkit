import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import os from 'node:os'

export const SEVERITIES = ['P0', 'P1', 'P2']
const SEV_RANK = { P0: 0, P1: 1, P2: 2 }

export function parseSemver(value) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(String(value ?? '').trim())
  if (!m) return null
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), pre: m[4] ? m[4].split('.') : [] }
}

function cmpPre(a, b) {
  if (!a.length && !b.length) return 0
  if (!a.length) return 1
  if (!b.length) return -1
  const n = Math.max(a.length, b.length)
  for (let i = 0; i < n; i++) {
    if (a[i] === undefined) return -1
    if (b[i] === undefined) return 1
    const an = /^\d+$/.test(a[i]); const bn = /^\d+$/.test(b[i])
    if (an && bn) { const d = Number(a[i]) - Number(b[i]); if (d) return d < 0 ? -1 : 1 }
    else if (an !== bn) return an ? -1 : 1
    else { const d = a[i].localeCompare(b[i]); if (d) return d < 0 ? -1 : 1 }
  }
  return 0
}

export function compareSemver(a, b) {
  const x = typeof a === 'string' ? parseSemver(a) : a
  const y = typeof b === 'string' ? parseSemver(b) : b
  if (!x || !y) throw new Error('invalid semver')
  if (x.major !== y.major) return x.major < y.major ? -1 : 1
  if (x.minor !== y.minor) return x.minor < y.minor ? -1 : 1
  if (x.patch !== y.patch) return x.patch < y.patch ? -1 : 1
  return cmpPre(x.pre, y.pre)
}

function upperFor(lo, op) {
  if (op === '^') {
    if (lo.major > 0) return { major: lo.major + 1, minor: 0, patch: 0, pre: [] }
    if (lo.minor > 0) return { major: 0, minor: lo.minor + 1, patch: 0, pre: [] }
    return { major: 0, minor: 0, patch: lo.patch + 1, pre: [] }
  }
  return { major: lo.major, minor: lo.minor + 1, patch: 0, pre: [] }
}

/** Small SemVer range checker for the common npm forms: caret, tilde, comparisons, exact, AND and OR. */
export function satisfiesRange(version, range) {
  const v = parseSemver(version)
  const raw = String(range ?? '').trim()
  if (!v || !raw || raw.startsWith('workspace:') || raw.includes('://')) return false
  for (const alt of raw.split('||')) {
    const tokens = alt.trim().split(/\s+/).filter(Boolean)
    if (!tokens.length) continue
    let ok = true
    let prereleaseAllowed = v.pre.length === 0
    for (const token of tokens) {
      if (token === '*' || token === 'x' || token === 'X') continue
      let op = ''
      let body = token
      const m = /^(>=|<=|>|<|=|\^|~)/.exec(token)
      if (m) { op = m[1]; body = token.slice(op.length) }
      const lo = parseSemver(body)
      if (!lo) { ok = false; break }
      if (v.pre.length && lo.pre.length && lo.major === v.major && lo.minor === v.minor && lo.patch === v.patch) prereleaseAllowed = true
      if (op === '^' || op === '~') {
        if (compareSemver(v, lo) < 0 || compareSemver(v, upperFor(lo, op)) >= 0) { ok = false; break }
      } else if (op === '>=') { if (compareSemver(v, lo) < 0) ok = false }
      else if (op === '<=') { if (compareSemver(v, lo) > 0) ok = false }
      else if (op === '>') { if (compareSemver(v, lo) <= 0) ok = false }
      else if (op === '<') { if (compareSemver(v, lo) >= 0) ok = false }
      else if (compareSemver(v, lo) !== 0) ok = false
      if (!ok) break
    }
    if (ok && prereleaseAllowed) return true
  }
  return false
}

function unquote(value) {
  return String(value ?? '').trim().replace(/^['"]|['"]$/g, '').trim()
}

/** Read the common insert id and name rows without a YAML dependency. */
export function extractPatchRows(text) {
  const lines = String(text ?? '').split(/\r?\n/)
  const rows = []
  let active = false
  let insertIndent = -1
  let rowIndent = -1
  let current = null
  for (const raw of lines) {
    const line = raw.replace(/(^|\s)#.*$/, '')
    if (!line.trim()) continue
    const indent = line.search(/\S/)
    if (/^\s*-\s*insert\s*:\s*$/.test(line)) { active = true; insertIndent = indent; rowIndent = -1; current = null; continue }
    if (!active) continue
    if (indent <= insertIndent && !/^\s*-\s+/.test(line)) { active = false; current = null; continue }
    const start = /^\s*-\s+(id|name)\s*:\s*(.+?)\s*$/.exec(line)
    if (start && (rowIndent < 0 || indent === rowIndent)) {
      if (rowIndent < 0) rowIndent = indent
      current = {}
      current[start[1]] = unquote(start[2])
      rows.push(current)
      continue
    }
    if (current) {
      const prop = /^\s+(id|name)\s*:\s*(.+?)\s*$/.exec(line)
      if (prop && indent > rowIndent && indent <= rowIndent + 4 && current[prop[1]] === undefined) current[prop[1]] = unquote(prop[2])
    }
  }
  return rows.filter(row => row.id || row.name).map(row => ({ id: row.id || '', name: row.name || '' }))
}

function exportTarget(exportsField, key) {
  if (typeof exportsField === 'string') return key === '.' ? exportsField : null
  if (!exportsField || typeof exportsField !== 'object') return null
  const value = exportsField[key]
  if (typeof value === 'string') return value
  if (value && typeof value === 'object') return value.default || value.import || value.require || null
  return null
}

function inside(root, rel) {
  if (typeof rel !== 'string' || !rel) return null
  const abs = path.resolve(root, rel)
  const r = path.relative(root, abs)
  if (!r || r.startsWith('..') || path.isAbsolute(r)) return null
  return abs
}

function safeReadText(file, max = 512 * 1024) {
  try {
    const st = fs.statSync(file)
    if (!st.isFile() || st.size > max) return null
    return fs.readFileSync(file, 'utf8')
  } catch { return null }
}

function readJsonText(text) {
  try { return { ok: true, value: JSON.parse(text) } } catch (error) { return { ok: false, error: String(error.message || error) } }
}

function findUiDesignFindings(abs, files, clientRel) {
  const uiFiles = files.filter(rel => rel === clientRel || /\.(css|scss|less)$/i.test(rel) || (/\.(?:js|mjs|cjs|jsx|tsx)$/i.test(rel) && !/(^|\/)(tests?|__tests__)\//i.test(rel) && !/\.(?:test|spec)\./i.test(rel)))
  const sources = []
  for (const rel of uiFiles) {
    const text = safeReadText(path.join(abs, rel))
    if (text) sources.push({ rel, text })
  }
  if (!sources.length) return []
  const joined = sources.map(s => s.text).join('\n')
  const firstWith = re => (sources.find(s => re.test(s.text)) || sources[0]).rel
  const found = []
  const push = (severity, code, re, message, fix) => found.push({ severity, code, path: firstWith(re), message, fix })
  if (/\btransition\s*:\s*all\b/i.test(joined) || /\btransitionProperty\s*:\s*['"]all['"]/i.test(joined))
    push('P2', 'ui-transition-all', /\btransition(?:Property)?\s*[:=]\s*['"]?all\b/i, 'UI 源码含 transition: all，会无意过渡布局属性。', '只列需要动画的属性，例如 opacity、transform。')
  if (/(?:@keyframes\b|\banimation\s*:|\btransition\s*:)/i.test(joined) && !/prefers-reduced-motion/i.test(joined))
    push('P2', 'ui-reduced-motion', /(?:@keyframes\b|\banimation\s*:|\btransition\s*:)/i, '检测到动画/过渡，但没有 prefers-reduced-motion 处理。', '为动画/过渡加 @media (prefers-reduced-motion: reduce) 关闭或缩短。')
  if (/\boutline\s*:\s*(?:none|0)\b/i.test(joined) && !/:focus(?:-visible|-within)?(?![-\w])|focus-visible:/i.test(joined))
    push('P2', 'ui-focus-visible', /\boutline\s*:\s*(?:none|0)\b/i, '移除了 outline 但未发现 :focus-visible 替代焦点样式。', '用 :focus-visible 加回可见焦点环，并确保不被 sticky 头遮住。')
  if (/<iframe\b|\bcreateElement\(\s*['"]iframe['"]/i.test(joined))
    push('P2', 'ui-iframe', /<iframe\b|\bcreateElement\(\s*['"]iframe['"]/i, '插件 UI 含 iframe：整页 iframe 拿不到宿主主题、明暗与 ctx.locale。', '在 slot 内用 React 渲染；若只是外部内容嵌入，确认其必要性与可访问性。')
  if (/(?:from\s*|require\s*\(|import\s*\()\s*['"]@deepseek-ai\/dsh-client-ui-primitives['"]/i.test(joined))
    push('P1', 'ui-primitives-import', /@deepseek-ai\/dsh-client-ui-primitives/i, '直接 import 宿主 Client UI 包，DSH 升级时可能破坏 slot 渲染。', '不要作为模块 import；参考宿主控件的标记与行为，用自己的前缀重写。')
  return found
}

export const NAME_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/

export function checkPlugin(dir, options = {}) {
  const abs = path.resolve(String(dir ?? '.'))
  const runtimeVersion = typeof options.runtimeVersion === 'string' ? options.runtimeVersion : ''
  const checkedAt = options.now || new Date().toISOString()
  const issues = []
  const passed = []
  const add = (severity, code, file, message, fix) => issues.push({ severity, code, path: file, message, fix })
  const pass = (code, file, message) => passed.push({ code, path: file, message })

  const makeReport = (summary) => {
    issues.sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || a.path.localeCompare(b.path) || a.code.localeCompare(b.code))
    const counts = { P0: 0, P1: 0, P2: 0 }
    for (const issue of issues) counts[issue.severity] += 1
    return { ok: counts.P0 === 0, clean: issues.length === 0, checkedAt, path: abs, runtimeVersion, summary, counts, issues, passed }
  }

  let exists = false
  try { exists = fs.statSync(abs).isDirectory() } catch {}
  if (!exists) {
    add('P0', 'missing-directory', '.', '目录不存在或不是目录：' + abs, '传入一个存在的插件包目录。')
    return makeReport({ name: null, version: null, description: null, title: null, kind: '未知', host: false, client: false, configOnly: false, compatible: null, engines: null, runtimeVersion: runtimeVersion || null })
  }

  const pkgFile = path.join(abs, 'package.json')
  const pkgText = safeReadText(pkgFile)
  if (pkgText === null) {
    add('P0', 'missing-package-json', 'package.json', '缺少可读的 package.json。', '在插件根目录添加 package.json，并声明 name / version / type / exports / dsh。')
    return makeReport({ name: null, version: null, description: null, title: null, kind: '未知', host: false, client: false, configOnly: false, compatible: null, engines: null, runtimeVersion: runtimeVersion || null })
  }
  const parsed = readJsonText(pkgText)
  if (!parsed.ok || !parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
    add('P0', 'invalid-package-json', 'package.json', 'package.json 不是有效的 JSON 对象。' + (parsed.ok ? '' : ' ' + parsed.error), '修正 JSON 语法后重新检查。')
    return makeReport({ name: null, version: null, description: null, title: null, kind: '未知', host: false, client: false, configOnly: false, compatible: null, engines: null, runtimeVersion: runtimeVersion || null })
  }
  const pkg = parsed.value

  if (typeof pkg.name !== 'string' || !pkg.name) add('P0', 'missing-name', 'package.json', 'package.json 缺少 name。', '写入与 cordis.patch.yml 中 name 一致的包名。')
  else if (!NAME_RE.test(pkg.name)) add('P0', 'invalid-name', 'package.json', '包名不合法：' + pkg.name, '使用小写字母、数字、- . _，可带 @scope/。')
  else pass('name', 'package.json', '包名有效：' + pkg.name)

  if (typeof pkg.version !== 'string' || !parseSemver(pkg.version)) add('P0', 'missing-version', 'package.json', 'version 缺失或不是 SemVer。', '写入 x.y.z 格式的版本号。')
  else pass('version', 'package.json', '版本号有效：' + pkg.version)

  if (pkg.type !== 'module') add('P1', 'type-module', 'package.json', '建议 "type": "module"，与官方模板和 ESM 入口一致。', '在 package.json 中加入 "type": "module"。')
  if (typeof pkg.description !== 'string' || !pkg.description.trim()) add('P2', 'missing-description', 'package.json', 'package.json 缺少 description。', '用一句话说明插件做什么。')

  const enginesRange = typeof pkg.engines?.dsh === 'string' ? pkg.engines.dsh : null
  let compatible = null
  if (pkg.engines?.dsh === undefined) add('P1', 'missing-engines-dsh', 'package.json', '未声明 engines.dsh，安装时无法校验 DSH 兼容性。', '声明 engines.dsh，一般写 ^' + (runtimeVersion || '0.3.0-rc.2') + '。')
  else if (typeof pkg.engines.dsh !== 'string' || !pkg.engines.dsh.trim()) add('P0', 'invalid-engines-dsh', 'package.json', 'engines.dsh 必须是有效的 SemVer 范围字符串。', '改为 ^' + (runtimeVersion || '0.3.0-rc.2') + ' 这类范围。')
  else if (runtimeVersion && !satisfiesRange(runtimeVersion, pkg.engines.dsh)) add('P0', 'incompatible-engines-dsh', 'package.json', 'engines.dsh ' + pkg.engines.dsh + ' 不包含运行版本 ' + runtimeVersion + '。', '把下界写成当前运行版本并带 prerelease：^' + runtimeVersion + '。')
  else if (runtimeVersion) { compatible = true; pass('engines-dsh', 'package.json', 'engines.dsh 兼容 ' + runtimeVersion) }
  else compatible = null

  const dsh = pkg.dsh && typeof pkg.dsh === 'object' ? pkg.dsh : {}
  const patchField = dsh.bundle?.patch
  let patchRel = null
  let patchRows = []
  if (typeof patchField !== 'string' || !patchField.trim()) {
    add('P0', 'missing-bundle-patch', 'package.json', '未声明 dsh.bundle.patch，DSH 不会把此包当作 bundle。', '加入 "dsh": { "bundle": { "patch": "./cordis.patch.yml" } } 和对应文件。')
  } else {
    const patchAbs = inside(abs, patchField)
    if (!patchAbs) add('P0', 'patch-outside-package', 'package.json', 'dsh.bundle.patch 必须指向包目录内的文件：' + patchField, '改为包内相对路径，例如 ./cordis.patch.yml。')
    else {
      const patchText = safeReadText(patchAbs)
      if (patchText === null) add('P0', 'missing-patch-file', patchField.replace(/^\.\//, ''), 'dsh.bundle.patch 指向的文件不存在：' + patchField, '创建该文件并写入 - insert: 条目。')
      else {
        patchRel = path.relative(abs, patchAbs).replaceAll('\\', '/')
        patchRows = extractPatchRows(patchText)
        if (!patchRows.length) add('P0', 'empty-patch', patchRel, 'cordis.patch.yml 没有可识别的 - insert: 行。', '按 - insert: - id: ... name: ... 的格式插入插件行。')
        for (const row of patchRows) if (!row.id) add('P0', 'patch-missing-id', patchRel, 'insert 行缺少 id。', '为这一行补上唯一 id。')
        if (patchRows.length) pass('bundle-patch', patchRel, 'bundle patch 可读，含 ' + patchRows.length + ' 条 insert 行')
      }
    }
  }

  const exportsField = pkg.exports
  const rootTarget = exportTarget(exportsField, '.')
  const clientField = dsh.client && typeof dsh.client === 'object' ? dsh.client : null
  const hasClient = Boolean(clientField)
  let hostFileRel = null
  let hostFileOk = false
  if (rootTarget) {
    const hostAbs = inside(abs, rootTarget)
    if (!hostAbs) add('P0', 'export-outside-package', 'package.json', 'exports["."] 指向包外：' + rootTarget, '改为包内相对路径。')
    else if (!fs.existsSync(hostAbs) || !fs.statSync(hostAbs).isFile()) add('P0', 'missing-host-entry', rootTarget.replace(/^\.\//, ''), 'exports["."] 指向的入口文件不存在：' + rootTarget, '创建入口文件，或修正 exports["."]。')
    else { hostFileOk = true; hostFileRel = path.relative(abs, hostAbs).replaceAll('\\', '/') }
  }

  let clientRel = null
  let clientOk = false
  if (hasClient) {
    if (clientField.platform !== 'web') add('P0', 'client-platform', 'package.json', 'dsh.client.platform 应为 "web"。', '在 dsh.client 中设置 platform: "web"。')
    if (clientField.inject !== undefined && !Array.isArray(clientField.inject)) add('P1', 'client-inject', 'package.json', 'dsh.client.inject 应是包名字符串数组。', '例如 ["@deepseek-ai/dsh-client-locale"]。')
    const clientTarget = exportTarget(exportsField, './client')
    if (!clientTarget) add('P0', 'missing-client-export', 'package.json', '有 dsh.client 但没有 exports["./client"]。', '加入 "./client": "./client.js" 并在 files 中包含 client.js。')
    else {
      const clientAbs = inside(abs, clientTarget)
      if (!clientAbs) add('P0', 'client-outside-package', 'package.json', 'exports["./client"] 指向包外：' + clientTarget, '改为包内相对路径。')
      else if (!fs.existsSync(clientAbs) || !fs.statSync(clientAbs).isFile()) add('P0', 'missing-client-file', clientTarget.replace(/^\.\//, ''), 'exports["./client"] 指向的文件不存在：' + clientTarget, '创建 client.js 或修正 exports["./client"]。')
      else { clientOk = true; clientRel = path.relative(abs, clientAbs).replaceAll('\\', '/') }
    }
  }

  const configOnly = !rootTarget && patchRows.length > 0 && !patchRows.some(row => row.name === pkg.name)
  if (!rootTarget && !configOnly) add('P0', 'missing-root-export', 'package.json', 'exports 缺少 "."，找不到 Host 入口。', '加入 "exports": { ".": "./index.js" }；纯配置型 bundle 可没有 Host 入口。')
  if (!configOnly && patchRows.length && !patchRows.some(row => row.name === pkg.name)) add('P0', 'patch-name-mismatch', patchRel || 'cordis.patch.yml', 'cordis.patch.yml 的 insert 行没有 name 为 ' + (pkg.name || '<package name>') + ' 的行。', '把 insert 的 name 写成包名：' + (pkg.name || '<package name>') + '。')

  if (hostFileOk && hostFileRel) {
    const hostText = safeReadText(path.join(abs, hostFileRel)) || ''
    const hasApply = /\bexport\s+(?:async\s+)?function\s+apply\b|\bexport\s+(?:const|let|var)\s+apply\b/.test(hostText)
    const hasName = /\bexport\s+(?:const|let|var)\s+name\b/.test(hostText)
    if (!hasApply) add('P0', 'missing-apply-export', hostFileRel, 'Host 入口没有导出 apply(ctx, config)。', '导出 export function apply(ctx, config) { }。')
    if (!hasName) add('P1', 'missing-name-export', hostFileRel, 'Host 入口没有导出 name。', '导出 export const name = "' + (pkg.name || 'my-plugin') + '"。')
  }

  const topFiles = (() => { try { return fs.readdirSync(abs, { withFileTypes: true }) } catch { return [] } })()
  const localeFiles = {}
  for (const loc of ['zh', 'en']) {
    const file = path.join(abs, 'locale', loc + '.json')
    const text = safeReadText(file)
    if (text === null) { add('P1', 'missing-locale-' + loc, 'locale/' + loc + '.json', '缺少 locale/' + loc + '.json。', '添加包含 meta.title 与 meta.description 的语言文件。'); continue }
    const parsedLocale = readJsonText(text)
    const meta = parsedLocale.ok ? parsedLocale.value?.meta : null
    if (!parsedLocale.ok || !meta || typeof meta.title !== 'string' || !meta.title.trim() || typeof meta.description !== 'string' || !meta.description.trim()) {
      add('P1', 'invalid-locale-' + loc, 'locale/' + loc + '.json', 'locale/' + loc + '.json 缺少 meta.title 或 meta.description。', '补上 meta.title 与 meta.description。')
    } else localeFiles[loc] = meta
  }
  const localeExport = exportTarget(exportsField, './locale/*.json')
  if (localeFiles.zh || localeFiles.en) {
    if (!localeExport) add('P1', 'missing-locale-export', 'package.json', '有 locale 但没有 exports["./locale/*.json"] 导出。', '加入 "./locale/*.json": "./locale/*.json"。')
  }
  const title = localeFiles.zh?.title || localeFiles.en?.title || null
  const description = localeFiles.zh?.description || localeFiles.en?.description || null

  let iconRel = null
  const declaredIcon = typeof pkg.icon === 'string' ? pkg.icon : null
  const exportedIcon = exportTarget(exportsField, './icon')
  if (!declaredIcon && !exportedIcon) add('P1', 'missing-icon', 'package.json', '没有图标：package.json icon 或 exports["./icon"] 都未声明。', '添加 icon.svg 并声明 icon 与 exports["./icon"]。')
  else {
    const iconField = declaredIcon || exportedIcon
    const iconAbs = inside(abs, iconField)
    if (!iconAbs) add('P0', 'icon-outside-package', 'package.json', '图标路径在包外：' + iconField, '使用包内相对路径。')
    else if (!fs.existsSync(iconAbs) || !fs.statSync(iconAbs).isFile()) add('P1', 'missing-icon-file', iconField.replace(/^\.\//, ''), '图标文件不存在：' + iconField, '创建 icon.svg 或修正路径。')
    else if (fs.statSync(iconAbs).size > 256 * 1024) add('P1', 'icon-too-large', path.relative(abs, iconAbs).replaceAll('\\', '/'), '图标超过 256 KiB。', '压缩到 256 KiB 以下。')
    else { iconRel = path.relative(abs, iconAbs).replaceAll('\\', '/'); pass('icon', iconRel, '图标存在') }
  }
  if (!exportedIcon) add('P1', 'missing-icon-export', 'package.json', 'exports 缺少 "./icon"（或 package.json 顶层 icon 仅用于优先路径）。', '加入 "./icon": "./icon.svg" 并放进 files。')

  const readmeEntry = topFiles.find(entry => entry.isFile() && /^readme(?:\..+)?$/i.test(entry.name))
  if (!readmeEntry) add('P1', 'missing-readme', 'README.md', '缺少 README。', '添加 README.md：做什么、怎么装、怎么用、限制。')
  else {
    const readmeText = safeReadText(path.join(abs, readmeEntry.name)) || ''
    if (readmeText.trim().length < 80) add('P1', 'readme-too-short', readmeEntry.name, 'README 内容太短。', '至少写清做什么、怎么装、怎么用、限制。')
    else {
      if (!/(install|安装)/i.test(readmeText)) add('P2', 'readme-install', readmeEntry.name, 'README 没有安装说明。', '补一节“安装”。')
      if (!/(usage|使用|怎么用)/i.test(readmeText)) add('P2', 'readme-usage', readmeEntry.name, 'README 没有使用说明。', '补一节“使用”。')
      pass('readme', readmeEntry.name, 'README 存在')
    }
  }
  const changelogEntry = topFiles.find(entry => entry.isFile() && /^changelog(?:\..+)?$/i.test(entry.name))
  if (!changelogEntry) add('P2', 'missing-changelog', 'CHANGELOG.md', '缺少 CHANGELOG.md。', '发布前记录版本变更。')

  const allFiles = walkFiles(abs)
  if (clientOk && clientRel) {
    for (const f of findUiDesignFindings(abs, allFiles, clientRel)) add(f.severity, f.code, f.path, f.message, f.fix)
  }
  for (const group of duplicateFileGroups(abs)) add('P2', 'duplicate-files', group.paths[0], '重复文件：' + group.paths.join('、') + ' 内容相同，考虑合并。', '保留一个，合并引用后删除其余。')
  for (const rel of findUnreferencedFiles(abs)) add('P2', 'unreferenced-file', rel, '未引用文件：没有被 JS import/require 引用，确认无用后可删除或合并。', '先确认没有动态引用，再删除或合并。')
  const testLike = allFiles.filter(rel => /(^|\/)(tests?|__tests__)\//i.test(rel) || /\.(test|spec)\.[cm]?[jt]sx?$/i.test(rel) || /^test\.[cm]?js$/i.test(rel))
  const scriptsTest = typeof pkg.scripts?.test === 'string' && pkg.scripts.test.trim()
  if (!testLike.length && !scriptsTest) add('P1', 'missing-tests', 'test.mjs', '没有找到测试文件，也没有 scripts.test。', '加一个 node --test 的 test.mjs，并在 package.json scripts.test 中引用。')
  else if (testLike.length && !scriptsTest) add('P2', 'missing-test-script', 'package.json', '有测试文件但 package.json 没有 scripts.test。', '加入 "scripts": { "test": "node --test test.mjs" }。')
  else if (!testLike.length && scriptsTest) add('P2', 'missing-test-file', 'test.mjs', 'scripts.test 存在但没找到常见测试文件。', '把测试文件加入仓库（如 test.mjs）。')
  else pass('tests', 'test.mjs', '找到测试文件')

  if (!Array.isArray(pkg.files) || !pkg.files.length) add('P2', 'missing-files', 'package.json', '没有声明 files，npm pack 会带入多余文件。', '把运行所需文件列入 files：index.js、client.js、cordis.patch.yml、locale、icon.svg、README.md。')
  else {
    const critical = []
    if (patchRel) critical.push(patchRel)
    if (hostFileRel) critical.push(hostFileRel)
    if (clientRel) critical.push(clientRel)
    if (iconRel) critical.push(iconRel)
    for (const loc of ['zh', 'en']) if (localeFiles[loc]) critical.push('locale/' + loc + '.json')
    for (const rel of [...new Set(critical)]) if (!filesPatternCovers(pkg.files, rel)) add('P1', 'files-missing', 'package.json', 'files 未包含 ' + rel + '，npm pack 后会缺失。', '把 "' + rel + '" 或其所在目录加入 files。')
  }

  const kind = configOnly ? '配置型 bundle' : hasClient ? 'Host + Client' : 'Host-only'
  const summary = {
    name: typeof pkg.name === 'string' ? pkg.name : null,
    version: typeof pkg.version === 'string' ? pkg.version : null,
    description: typeof pkg.description === 'string' ? pkg.description : description,
    title,
    kind,
    host: !configOnly && Boolean(rootTarget),
    client: hasClient,
    configOnly,
    compatible,
    engines: enginesRange,
    runtimeVersion: runtimeVersion || null,
  }
  return makeReport(summary)
}

export function renderCheckReport(report) {
  const summary = report.summary || {}
  const head = 'plugin_check: ' + (summary.name || '(no package.json)') + (summary.version ? '@' + summary.version : '') + ' — ' + report.path
  const meta = '类型: ' + (summary.kind || '未知') + ' · 兼容: ' + (summary.compatible === null ? '未验证' : summary.compatible ? '兼容' : '不兼容') + ' · P0 ' + report.counts.P0 + ' / P1 ' + report.counts.P1 + ' / P2 ' + report.counts.P2
  if (!report.issues.length) return [head, meta, '通过：没有发现问题。'].join('\n')
  const lines = [head, meta]
  for (const issue of report.issues.slice(0, 80)) lines.push(issue.severity + ' [' + issue.code + '] ' + issue.path + ' — ' + issue.message + ' → ' + issue.fix)
  if (report.issues.length > 80) lines.push('... 还有 ' + (report.issues.length - 80) + ' 条')
  return lines.join('\n')
}

// ── file selection helpers (merged from files.mjs) ──
const IGNORED_DIRS = new Set(['node_modules', '.git', '.hg', '.svn'])
const ALWAYS_TOP = /^(readme|changelog|license)(\.|$)/i

export function toPosix(p) { return String(p).replaceAll('\\', '/') }

export function globToRegExp(pattern) {
  const src = toPosix(pattern).replace(/^\.\//, '')
  let out = ''
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (ch === '*') {
      if (src[i + 1] === '*') { out += '.*'; i++ } else out += '[^/]*'
    } else if (ch === '?') out += '[^/]'
    else out += ch.replace(/[|\\{}()[\]^$+.]/g, '\\$&')
  }
  return new RegExp('^' + out + '$')
}

export function filesPatternCovers(patterns, rel) {
  if (!Array.isArray(patterns)) return true
  const target = toPosix(rel).replace(/^\.\//, '')
  return patterns.some((raw) => {
    if (typeof raw !== 'string' || !raw.trim()) return false
    const pattern = toPosix(raw.trim()).replace(/^\.\//, '').replace(/\/+$/, '')
    if (!pattern) return false
    if (!/[*?]/.test(pattern)) return target === pattern || target.startsWith(pattern + '/')
    return globToRegExp(pattern).test(target)
  })
}

export function walkFiles(root, options = {}) {
  const maxFiles = options.maxFiles ?? 5000
  const out = []
  function walk(dir, rel) {
    let entries = []
    try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      if (out.length >= maxFiles) return
      const relPath = rel ? rel + '/' + entry.name : entry.name
      if (entry.isSymbolicLink()) continue
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue
        walk(path.join(dir, entry.name), relPath)
      } else if (entry.isFile()) out.push(relPath)
    }
  }
  walk(root, '')
  return out.sort((a, b) => a.localeCompare(b))
}

export function collectPackFiles(root, pkg) {
  const all = walkFiles(root)
  const patterns = Array.isArray(pkg?.files) ? pkg.files : null
  const selected = new Set()
  for (const rel of all) {
    if (/\.tgz$/i.test(rel) || /\.log$/i.test(rel) || /(^|\/)\.DS_Store$/.test(rel)) continue
    if (patterns === null || filesPatternCovers(patterns, rel)) selected.add(rel)
  }
  for (const rel of all) {
    if (!rel.includes('/') && ALWAYS_TOP.test(rel)) selected.add(rel)
  }
  if (all.includes('package.json')) selected.add('package.json')
  return [...selected].sort((a, b) => a.localeCompare(b))
}

// ── pack and tgz (merged from pack.mjs) ──

function padEndBuffer(buf, str, offset, length) {
  const bytes = Buffer.from(String(str), 'utf8')
  bytes.copy(buf, offset, 0, Math.min(bytes.length, length))
}

function writeOctal(buf, value, offset, length) {
  const text = Math.max(0, Math.floor(value)).toString(8).padStart(length - 1, '0')
  buf.write(text.slice(-(length - 1)) + '\0', offset, length, 'ascii')
}

function splitTarName(name) {
  const bytes = Buffer.byteLength(name)
  if (bytes <= 100) return { name, prefix: '' }
  const idx = name.lastIndexOf('/')
  if (idx < 0) throw new Error('tar path too long: ' + name)
  const prefix = name.slice(0, idx)
  const base = name.slice(idx + 1)
  if (Buffer.byteLength(prefix) > 155 || Buffer.byteLength(base) > 100) throw new Error('tar path too long: ' + name)
  return { name: base, prefix }
}

function tarHeader(name, size, mtime) {
  const parts = splitTarName(name)
  const buf = Buffer.alloc(512, 0)
  padEndBuffer(buf, parts.name, 0, 100)
  writeOctal(buf, 0o644, 100, 8)
  writeOctal(buf, 0, 108, 8)
  writeOctal(buf, 0, 116, 8)
  writeOctal(buf, size, 124, 12)
  writeOctal(buf, mtime, 136, 12)
  buf.fill(0x20, 148, 156)
  buf.write('0', 156, 1, 'ascii')
  buf.write('ustar\0', 257, 6, 'ascii')
  buf.write('00', 263, 2, 'ascii')
  padEndBuffer(buf, 'dsh-plugin-devkit', 265, 32)
  padEndBuffer(buf, 'dsh-plugin-devkit', 297, 32)
  writeOctal(buf, 0, 329, 8)
  writeOctal(buf, 0, 337, 8)
  if (parts.prefix) padEndBuffer(buf, parts.prefix, 345, 155)
  let sum = 0
  for (const b of buf) sum += b
  buf.write((sum.toString(8).padStart(6, '0') + '\0 ').slice(0, 8), 148, 8, 'ascii')
  return buf
}

export function buildTgzBuffer(root, relativeFiles, options = {}) {
  const chunks = []
  const mtime = options.mtime ?? Math.floor(Date.now() / 1000)
  for (const rel of relativeFiles) {
    const abs = path.resolve(root, rel)
    const stat = fs.statSync(abs)
    if (!stat.isFile()) continue
    const data = fs.readFileSync(abs)
    const name = 'package/' + rel.replaceAll('\\', '/')
    chunks.push(tarHeader(name, data.length, mtime))
    chunks.push(data)
    const padding = (512 - (data.length % 512)) % 512
    if (padding) chunks.push(Buffer.alloc(padding))
  }
  chunks.push(Buffer.alloc(1024))
  return zlib.gzipSync(Buffer.concat(chunks))
}

export function listTgzEntries(buffer) {
  const data = zlib.gunzipSync(buffer)
  const out = []
  let offset = 0
  while (offset + 512 <= data.length) {
    const header = data.subarray(offset, offset + 512)
    if (header.every(b => b === 0)) break
    const rawName = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '')
    const prefix = header.subarray(345, 500).toString('utf8').replace(/\0.*$/, '')
    const sizeText = header.subarray(124, 136).toString('ascii').replace(/[^0-7]/g, '')
    const size = Number.parseInt(sizeText || '0', 8) || 0
    out.push({ path: (prefix ? prefix + '/' : '') + rawName, size })
    offset += 512 + Math.ceil(size / 512) * 512
  }
  return out
}

function tgzName(pkgName, version) {
  const base = String(pkgName).replace(/^@/, '').replaceAll('/', '-')
  return base + '-' + version + '.tgz'
}

function hasTopFile(dir, pattern) {
  try { return fs.readdirSync(dir, { withFileTypes: true }).some(entry => entry.isFile() && pattern.test(entry.name)) } catch { return false }
}

export function packPlugin(dir, options = {}) {
  const abs = path.resolve(String(dir ?? '.'))
  const report = checkPlugin(abs, { runtimeVersion: options.runtimeVersion || '' })
  const issues = report.issues.filter(issue => issue.code !== 'missing-changelog')
  const add = (severity, code, file, message, fix) => issues.push({ severity, code, path: file, message, fix })
  const changelog = hasTopFile(abs, /^changelog(?:\..+)?$/i)
  if (!changelog) add('P1', 'missing-changelog', 'CHANGELOG.md', '打包前缺少 CHANGELOG，无法说明版本变更。', '添加 CHANGELOG.md，记录当前版本的改动。')
  else if (report.summary?.version) {
    const text = fs.readFileSync(path.join(abs, fs.readdirSync(abs).find(x => /^changelog(?:\..+)?$/i.test(x))), 'utf8')
    if (!text.includes(report.summary.version)) add('P2', 'changelog-version', 'CHANGELOG.md', 'CHANGELOG 里没有当前版本 ' + report.summary.version + '。', '在 CHANGELOG 中记录 ' + report.summary.version + '。')
  }

  let files = []
  try { files = collectPackFiles(abs, JSON.parse(fs.readFileSync(path.join(abs, 'package.json'), 'utf8'))) } catch {}
  if (!files.length) add('P0', 'empty-pack-list', 'package.json', 'npm pack 文件清单为空。', '检查 package.json 的 files 字段。')

  issues.sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || a.path.localeCompare(b.path) || a.code.localeCompare(b.code))
  const counts = { P0: 0, P1: 0, P2: 0 }
  for (const issue of issues) counts[issue.severity] += 1

  const fileEntries = files.map(rel => ({ path: rel, size: fs.statSync(path.join(abs, rel)).size }))
  const totalBytes = fileEntries.reduce((sum, entry) => sum + entry.size, 0)
  const blocked = counts.P0 > 0
  let tgz = null
  if (options.build === true && !blocked && report.summary?.name && report.summary?.version) {
    const outDir = options.outDir || path.join(abs, '..', '.dsh-plugin-devkit-packs')
    fs.mkdirSync(outDir, { recursive: true })
    const outPath = path.join(outDir, tgzName(report.summary.name, report.summary.version))
    const buffer = buildTgzBuffer(abs, files)
    fs.writeFileSync(outPath, buffer)
    tgz = { path: outPath, size: buffer.length, sha256: crypto.createHash('sha256').update(buffer).digest('hex'), entries: listTgzEntries(buffer).map(i => i.path) }
  }

  const name = report.summary?.name || '<package>'
  const rollback = [
    '当前 ' + name + '@' + (report.summary?.version || '<version>') + ' 的 tgz 在 ' + (tgz ? tgz.path : options.outDir || '（尚未生成）') + '。',
    '回退第一步：在 DSH 里停用或移除这个 bundle（plugin_manager action=remove_bundle，target="' + name + '"；或在 设置 → 插件 中移除）。',
    '回退第二步：重新安装上一个已知可用的 tgz 或目录（plugin_manager action=install_bundle，target="<旧版本 tgz 的绝对路径>"）。',
    '本地目录安装时：把源码恢复到旧版本，再在 设置 → 插件 里开关该插件以触发重载。',
  ]
  return {
    ok: counts.P0 === 0,
    blocked,
    checkedAt: report.checkedAt,
    path: abs,
    packageName: report.summary?.name || null,
    version: report.summary?.version || null,
    counts,
    issues,
    files: fileEntries,
    totalBytes,
    tgz,
    rollback,
  }
}

// ── cleanup / duplicate helpers ──
export function duplicateFileGroups(dir) {
  const abs = path.resolve(dir)
  const bySize = new Map()
  for (const rel of walkFiles(abs)) {
    if (rel.startsWith('docs/')) continue
    if (/\.(?:png|jpe?g|webp|gif|ico)$/i.test(rel)) continue
    let st; try { st = fs.statSync(path.join(abs, rel)) } catch { continue }
    if (st.size === 0 || st.size > 2 * 1024 * 1024) continue
    if (!bySize.has(st.size)) bySize.set(st.size, [])
    bySize.get(st.size).push(rel)
  }
  const groups = []
  for (const [size, rels] of bySize) {
    if (rels.length < 2) continue
    const byHash = new Map()
    for (const rel of rels) { try { const h = crypto.createHash('sha1').update(fs.readFileSync(path.join(abs, rel))).digest('hex'); if (!byHash.has(h)) byHash.set(h, []); byHash.get(h).push(rel) } catch {} }
    for (const [hash, paths] of byHash) if (paths.length > 1) groups.push({ hash, size, paths })
  }
  return groups
}

const JUNK_FILE = /(?:^|\/)(?:\.DS_Store|Thumbs\.db|.*\.(?:log|tmp|bak|orig|rej|swp)|.*~)$/i

function referencedRelSet(dir) {
  const set = new Set()
  for (const rel of walkFiles(dir)) {
    if (!/\.(?:mjs|cjs|js)$/i.test(rel)) continue
    let text = ''; try { text = fs.readFileSync(path.join(dir, rel), 'utf8') } catch { continue }
    for (const m of text.matchAll(/(?:from\s*|import\s*\()\s*['"](\.[^'"]*)['"]/g)) {
      const base = path.resolve(path.dirname(path.join(dir, rel)), m[1])
      for (const ext of ['', '.mjs', '.cjs', '.js', '/index.mjs', '/index.js']) {
        const abs = base + ext
        const rr = path.relative(dir, abs)
        if (rr && !rr.startsWith('..') && fs.existsSync(abs) && fs.statSync(abs).isFile()) set.add(toPosix(rr))
      }
    }
  }
  return set
}
export function findUnreferencedFiles(dir) {
  const abs = path.resolve(dir); const refs = referencedRelSet(abs)
  return walkFiles(abs).filter(rel => /^(?:lib|src)\//.test(rel) && /\.(?:mjs|cjs|js)$/i.test(rel) && !refs.has(rel) && !/^lib\/index\.(?:mjs|js)$/i.test(rel))
}

export function findCleanupCandidates(dir) {
  const abs = path.resolve(dir)
  if (!fs.existsSync(path.join(abs, 'package.json'))) throw new Error('plugin_clean: not a DSH plugin directory (package.json missing): ' + abs)
  const candidates = []
  for (const rel of walkFiles(abs)) {
    if (!JUNK_FILE.test(rel)) continue
    try { candidates.push({ path: rel, reason: 'junk-file', size: fs.statSync(path.join(abs, rel)).size }) } catch {}
  }
  const duplicateGroups = duplicateFileGroups(abs)
  const unreferencedFiles = findUnreferencedFiles(abs)
  return { ok: true, dir: abs, candidates, duplicateGroups, unreferencedFiles, note: (duplicateGroups.length || unreferencedFiles.length) ? '重复和未引用文件只提示，不自动删；请先确认引用再合并。' : '' }
}

export function cleanPlugin(dir, options = {}) {
  const scan = findCleanupCandidates(dir)
  if (options.confirm !== true) return { ...scan, confirmed: false, deleted: [], trash: null }
  if (!scan.candidates.length) return { ...scan, confirmed: true, deleted: [], trash: null }
  const stamp = Date.now() + '-' + path.basename(path.resolve(dir))
  const trash = path.join(os.tmpdir(), 'dsh-plugin-devkit-trash', stamp)
  const deleted = []
  for (const c of scan.candidates) {
    const src = path.join(scan.dir, c.path); const dst = path.join(trash, c.path)
    fs.mkdirSync(path.dirname(dst), { recursive: true })
    fs.copyFileSync(src, dst); fs.unlinkSync(src); deleted.push(c.path)
  }
  return { ...scan, confirmed: true, deleted, trash, restore: '把 trash 里的文件按原相对路径复制回插件目录即可回退。' }
}
