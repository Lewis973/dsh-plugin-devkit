import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { checkPlugin } from './check.mjs'
import { normalizeStyle, assessStyle, styleToCss, styleCatalogView } from './style.mjs'
import { scaffoldPlugin, ScaffoldError } from './scaffold.mjs'
import { packPlugin } from './pack.mjs'

export class DevkitError extends Error {
  constructor(code, message, status = 400) { super(message); this.name = 'DevkitError'; this.code = code; this.status = status }
}

function defaultStateFile() {
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(home, 'storages', 'dsh-plugin-devkit', 'state.json')
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return null }
}

function asDir(value, fieldName) {
  if (typeof value !== 'string' || !value.trim()) throw new DevkitError('missing-dir', '缺少目录参数 ' + fieldName + '。')
  if (!path.isAbsolute(value)) throw new DevkitError('dir-not-absolute', '请使用绝对路径：' + value)
  return path.resolve(value)
}

export function createDevkit(options = {}) {
  const ctx = options.ctx || null
  const rootDir = path.resolve(options.rootDir || process.cwd())
  const stateFile = options.stateFile || defaultStateFile()
  const packDir = path.join(path.dirname(stateFile), 'packs')
  const selfPkg = readJson(path.join(rootDir, 'package.json')) || {}
  const self = { name: selfPkg.name || 'dsh-plugin-devkit', version: selfPkg.version || '0.0.0', description: selfPkg.description || '', rootDir }
  const fixedRuntimeVersion = typeof options.runtimeVersion === 'string' ? options.runtimeVersion : null

  let state = null
  let loaded = false
  let saveChain = Promise.resolve()

  function detectRuntimeVersion() {
    if (fixedRuntimeVersion) return fixedRuntimeVersion
    try {
      const graph = ctx && typeof ctx.get === 'function' ? ctx.get('clientModules')?.graph?.() : null
      if (graph?.release?.version) return graph.release.version
    } catch {}
    try {
      const dir = process.env.DSH_INSTALL_DIR
      if (dir) { const pkg = readJson(path.join(dir, 'package.json')); if (pkg?.version) return pkg.version }
    } catch {}
    return process.env.DSH_VERSION || null
  }

  function blankState() {
    return { version: 1, projectDir: null, style: normalizeStyle({}), lastCheck: null }
  }

  async function loadState() {
    if (loaded) return state
    try {
      const raw = JSON.parse(await fsp.readFile(stateFile, 'utf8'))
      state = {
        version: 1,
        projectDir: typeof raw.projectDir === 'string' && path.isAbsolute(raw.projectDir) ? raw.projectDir : null,
        style: normalizeStyle(raw.style || {}),
        lastCheck: raw.lastCheck && typeof raw.lastCheck === 'object' ? raw.lastCheck : null,
      }
    } catch { state = blankState() }
    loaded = true
    return state
  }

  function saveState() {
    const text = JSON.stringify(state, null, 2) + '\n'
    saveChain = saveChain.catch(() => {}).then(async () => {
      await fsp.mkdir(path.dirname(stateFile), { recursive: true })
      const tmp = stateFile + '.tmp'
      await fsp.writeFile(tmp, text, 'utf8')
      await fsp.rename(tmp, stateFile)
    })
    return saveChain
  }

  function effectiveDir() { return state.projectDir || rootDir }

  async function getLoadState(pkgName) {
    const base = { state: 'unknown', label: '未知', installed: false, enabled: false, clientLoaded: false, isSelf: pkgName === self.name, version: null }
    if (!pkgName) return base
    if (pkgName === self.name) return { ...base, state: 'loaded', label: '已加载（当前插件）', installed: true, enabled: true, clientLoaded: true }
    try {
      const pm = ctx && typeof ctx.get === 'function' ? ctx.get('pluginManager') : null
      if (pm && typeof pm.listBundles === 'function') {
        const list = await pm.listBundles({ names: [pkgName] })
        const b = Array.isArray(list) ? list.find(x => x && x.name === pkgName) : null
        if (b) {
          base.installed = b.installed === true
          base.enabled = b.enabled === true
          base.version = b.version || null
          if (b.enabled === true && b.installed !== false) { base.state = 'enabled'; base.label = '已安装 · 已启用' }
          else if (b.installed === true) { base.state = 'disabled'; base.label = '已安装 · 未启用' }
          else base.label = '未安装'
        } else base.label = '未安装'
      }
    } catch { base.label = '未知（无法读取插件管理列表）' }
    try {
      const graph = ctx && typeof ctx.get === 'function' ? ctx.get('clientModules')?.graph?.() : null
      if (graph && Array.isArray(graph.entries)) base.clientLoaded = graph.entries.some(e => e && e.id === pkgName)
    } catch {}
    return base
  }

  function simpleSummary(dir, report) {
    return {
      path: dir,
      exists: (() => { try { return fs.statSync(dir).isDirectory() } catch { return false } })(),
      empty: !report.summary?.name,
      summary: report.summary,
      counts: report.counts,
      load: null,
    }
  }

  async function buildSnapshot(dirOverride, reportOverride) {
    await loadState()
    const dir = dirOverride ? path.resolve(dirOverride) : effectiveDir()
    const report = reportOverride || checkPlugin(dir, { runtimeVersion: detectRuntimeVersion() || '' })
    const target = simpleSummary(dir, report)
    target.load = await getLoadState(report.summary?.name)
    const sameDir = state.lastCheck && state.lastCheck.path && path.resolve(state.lastCheck.path) === path.resolve(dir)
    return {
      ok: true,
      runtimeVersion: detectRuntimeVersion(),
      self,
      projectDir: dir,
      style: state.style,
      styleQuality: assessStyle(state.style),
      styleCatalog: styleCatalogView(),
      lastCheck: sameDir ? state.lastCheck : null,
      target,
    }
  }

  async function getState() { return buildSnapshot() }

  async function check(dirValue) {
    await loadState()
    const dir = dirValue === undefined ? effectiveDir() : asDir(dirValue, 'dir')
    const report = checkPlugin(dir, { runtimeVersion: detectRuntimeVersion() || '' })
    state.projectDir = dir
    state.lastCheck = report
    await saveState()
    return { ok: true, report, snapshot: await buildSnapshot(dir, report) }
  }

  async function setProject(dirValue) {
    await loadState()
    const dir = asDir(dirValue, 'dir')
    try { if (!fs.statSync(dir).isDirectory()) throw new Error('not dir') } catch { throw new DevkitError('dir-not-found', '目录不存在：' + dir) }
    if (state.projectDir !== dir) state.lastCheck = null
    state.projectDir = dir
    await saveState()
    return buildSnapshot(dir)
  }

  async function saveStyle(patch) {
    await loadState()
    const next = normalizeStyle({ ...state.style, ...(patch && typeof patch === 'object' ? patch : {}) })
    state.style = next
    await saveState()
    return { ok: true, style: next, styleQuality: assessStyle(next) }
  }

  async function scaffold(input) {
    await loadState()
    try {
      const result = scaffoldPlugin({ ...input, style: state.style, runtimeVersion: detectRuntimeVersion() || '0.3.0-rc.2' })
      const report = checkPlugin(result.dir, { runtimeVersion: detectRuntimeVersion() || '' })
      state.projectDir = result.dir
      state.lastCheck = report
      await saveState()
      return { ok: true, dir: result.dir, type: result.type, packageName: result.packageName, displayName: result.displayName, files: result.files, report, snapshot: await buildSnapshot(result.dir, report) }
    } catch (error) {
      if (error instanceof ScaffoldError) throw new DevkitError(error.code, error.message)
      throw error
    }
  }

  async function pack(dirValue, build) {
    await loadState()
    const dir = dirValue === undefined ? effectiveDir() : asDir(dirValue, 'dir')
    return packPlugin(dir, { runtimeVersion: detectRuntimeVersion() || '', build: build === true, outDir: packDir })
  }

  async function trial(dirValue) {
    await loadState()
    const dir = dirValue === undefined ? effectiveDir() : asDir(dirValue, 'dir')
    const report = checkPlugin(dir, { runtimeVersion: detectRuntimeVersion() || '' })
    const name = report.summary?.title || report.summary?.name || 'target'
    const prompt = [
      '请用虚拟 DSH 验证这个 DSH 插件（不要修改用户 profile）：',
      '1. 调用 virtual_dsh action=start，package 使用 ' + JSON.stringify(dir) + '。',
      '2. 用 virtual_dsh logs 查看加载是否成功，确认没有 problems，也没有 slot entry crashed。',
      '3. 打开设置 → ' + name + '（若为 Client UI 模板）；确认页面可打开、按钮可操作。',
      '4. 截图并记录结果：加载状态、设置页截图、日志摘要。',
      '5. 验证完成后 virtual_dsh action=stop。',
    ].join('\n')
    return {
      ok: true,
      dir,
      prompt,
      checklist: ['加载 problems 为空', '日志没有 slot entry crashed', '目标设置在设置页可见并可操作', '已保存 UI 截图', '验证后已 stop 虚拟 DSH'],
      report,
    }
  }

  async function exportStyleCss(styleOverride) {
    await loadState()
    const chosen = styleOverride && typeof styleOverride === 'object' ? { ...state.style, ...styleOverride } : state.style
    return styleToCss(normalizeStyle(chosen), '.dsh-plugin-devkit')
  }

  return { rootDir, stateFile, self, getState, check, setProject, saveStyle, scaffold, pack, trial, exportStyleCss, detectRuntimeVersion, _getState: () => state }
}

export function resolveApiDir(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value !== 'string') throw new DevkitError('invalid-dir', '目录必须是字符串。')
  return path.resolve(value)
}

// ── HTTP API (merged from api.mjs) ──
export const API_BASE = '/api/dsh-plugin-devkit'

export const API_ROUTES = [
  { path: API_BASE + '/state', methods: ['GET'] },
  { path: API_BASE + '/check', methods: ['POST'] },
  { path: API_BASE + '/project', methods: ['POST'] },
  { path: API_BASE + '/style', methods: ['POST'] },
  { path: API_BASE + '/scaffold', methods: ['POST'] },
  { path: API_BASE + '/pack', methods: ['POST'] },
  { path: API_BASE + '/trial', methods: ['POST'] },
  { path: API_BASE + '/style.css', methods: ['GET'] },
].map(route => ({ ...route, requestBody: 'buffered' }))

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
}

async function readBody(request) {
  const text = await request.text()
  if (text.length > 128 * 1024) throw new DevkitError('body-too-large', '请求体过大。', 413)
  if (!text.trim()) return {}
  let value
  try { value = JSON.parse(text) } catch { throw new DevkitError('invalid-json', '请求体不是有效的 JSON。', 400) }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new DevkitError('invalid-json', '请求体必须是 JSON 对象。', 400)
  return value
}

export function createApi(devkit) {
  async function handle(request) {
    const url = new URL(request.url)
    const route = API_ROUTES.find(item => item.path === url.pathname)
    try {
      if (!route) return json({ ok: false, error: { code: 'not-found', message: '未知的 dsh-plugin-devkit API：' + url.pathname } }, 404)
      if (!route.methods.includes(request.method)) return json({ ok: false, error: { code: 'method-not-allowed', message: request.method + ' 不允许。' } }, 405)

      if (route.path === API_BASE + '/state') {
        const snapshot = await devkit.getState()
        return json(snapshot)
      }
      if (route.path === API_BASE + '/style.css') {
        const override = {}
        for (const key of ['preset', 'mode', 'density', 'accent']) { const value = url.searchParams.get(key); if (value !== null) override[key] = value }
        const text = await devkit.exportStyleCss(Object.keys(override).length ? override : undefined)
        return new Response(text, { status: 200, headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'no-store' } })
      }

      const body = await readBody(request)
      if (route.path === API_BASE + '/check') return json(await devkit.check(body.dir || undefined))
      if (route.path === API_BASE + '/project') return json(await devkit.setProject(body.dir))
      if (route.path === API_BASE + '/style') return json(await devkit.saveStyle(body.style || body))
      if (route.path === API_BASE + '/scaffold') return json(await devkit.scaffold(body))
      if (route.path === API_BASE + '/pack') return json(await devkit.pack(body.dir || undefined, body.build === true))
      if (route.path === API_BASE + '/trial') return json(await devkit.trial(body.dir || undefined))
      return json({ ok: false, error: { code: 'unhandled', message: '未处理的 API 路由。' } }, 500)
    } catch (error) {
      const status = error instanceof DevkitError ? error.status : 500
      const code = error instanceof DevkitError ? error.code : 'internal-error'
      const message = error && error.message ? error.message : String(error)
      return json({ ok: false, error: { code, message } }, status)
    }
  }
  return { routes: API_ROUTES, fetch: handle }
}
