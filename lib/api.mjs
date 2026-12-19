import { DevkitError } from './devkit.mjs'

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
