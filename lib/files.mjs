import fs from 'node:fs'
import path from 'node:path'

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
