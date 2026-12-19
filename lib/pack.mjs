import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import { checkPlugin } from './check.mjs'
import { collectPackFiles } from './files.mjs'

const SEV_RANK = { P0: 0, P1: 1, P2: 2 }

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
