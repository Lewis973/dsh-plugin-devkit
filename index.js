/**
 * dsh-plugin-devkit — DSH 插件开发助手（Host-only）.
 *
 * All capabilities are directly callable by any session: one skill and five
 * tools. No Client half, no settings page, no API routes, no per-profile state.
 */
import { readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkPlugin, renderCheckReport, packPlugin, cleanPlugin, findCleanupCandidates } from './lib/check.mjs'
import { scaffoldPlugin } from './lib/scaffold.mjs'

export const name = 'dsh-plugin-devkit'

export const SKILL_NAME = 'dsh-plugin-dev'
export const SKILL_DESCRIPTION = 'DSH 插件开发全流程教学：前端 + 后端、UI 设计规范（设置页/使用页）、dsh-doc 参考速查、plugin_check / plugin_scaffold / plugin_pack / plugin_clean / plugin_trial、验证与 GitHub+市场发布最后一步。'
export const SKILL_WHEN_TO_USE = '写、改、审查、安装、调试、打包、清理或发布 DSH 插件/bundle 时使用；改插件 UI（设置页、插件使用页、设计规范）也走这里。讲插件前后端怎么做、manifest、dsh.bundle.patch、dsh.client、slots、plugin_check、插件脚手架、虚拟 DSH 验证。触发词：DSH 插件开发、plugin_check、plugin_scaffold、plugin_pack、plugin_clean、插件脚手架、dsh.bundle.patch、dsh.client、虚拟 DSH、plugin manifest、设置页、使用页、界面设计、UI 规范。'
export const SKILL_TRIGGERS = ['dsh 插件', 'dsh插件', '插件开发', 'plugin development', 'plugin_check', 'plugin_scaffold', 'plugin_pack', 'plugin_clean', 'plugin_trial', '插件检查', '插件脚手架', '插件模板', 'dsh.bundle.patch', 'dsh.client', 'plugin manifest', '虚拟 dsh', 'virtual dsh', '插件打包', '插件发布', 'host plugin', 'ui plugin', 'UI 设计', 'ui设计', '界面设计', '设计规范', '设置页', '使用页', '插件界面', 'focus-visible', 'prefers-reduced-motion']

export const PLUGIN_CHECK_TOOL = 'plugin_check'
export const PLUGIN_SCAFFOLD_TOOL = 'plugin_scaffold'
export const PLUGIN_PACK_TOOL = 'plugin_pack'
export const PLUGIN_TRIAL_TOOL = 'plugin_trial'
export const PLUGIN_CLEAN_TOOL = 'plugin_clean'
export const TOOL_NAMES = [PLUGIN_CHECK_TOOL, PLUGIN_SCAFFOLD_TOOL, PLUGIN_PACK_TOOL, PLUGIN_TRIAL_TOOL, PLUGIN_CLEAN_TOOL]

const SKILL_DIR = new URL('./skills/dsh-plugin-dev/', import.meta.url)
const SKILL_FILE = new URL('SKILL.md', SKILL_DIR)

function detectRuntimeVersion(ctx, config = {}) {
  if (typeof config.runtimeVersion === 'string' && config.runtimeVersion) return config.runtimeVersion
  try {
    const graph = ctx && typeof ctx.get === 'function' ? ctx.get('clientModules')?.graph?.() : null
    if (graph?.release?.version) return graph.release.version
  } catch {}
  try {
    const dir = process.env.DSH_INSTALL_DIR
    if (dir) {
      const pkg = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'))
      if (pkg?.version) return pkg.version
    }
  } catch {}
  return process.env.DSH_VERSION || null
}

async function currentDir(ctx, exec) {
  try {
    const wd = ctx.get('workingDirectory')
    if (exec && exec.agent && wd && typeof wd.ensure === 'function') return await wd.ensure(exec.agent, exec.signal)
  } catch {}
  try {
    const fromAgent = exec && exec.agent && exec.agent.session && exec.agent.session.workingDirectory
    if (typeof fromAgent === 'string' && fromAgent) return fromAgent
  } catch {}
  return process.cwd()
}

async function resolveDir(ctx, exec, input) {
  const cwd = await currentDir(ctx, exec)
  if (typeof input !== 'string' || !input.trim()) return cwd
  return path.isAbsolute(input) ? path.resolve(input) : path.resolve(cwd, input)
}

function registerSkill(ctx) {
  ctx.inject(['skills'], child => {
    child.skills.register({
      name: SKILL_NAME,
      description: SKILL_DESCRIPTION,
      whenToUse: SKILL_WHEN_TO_USE,
      content: readFileSync(SKILL_FILE, 'utf8'),
      source: 'runtime',
      path: fileURLToPath(SKILL_FILE),
      resourceBase: { kind: 'directory', path: fileURLToPath(SKILL_DIR) },
      metadata: { triggers: SKILL_TRIGGERS },
    })
  })
}

function checkTool(ctx, config) {
  return {
    name: PLUGIN_CHECK_TOOL,
    description: 'Read-only DSH plugin check for one directory: manifest, bundle patch, exports, engines.dsh, dsh.client, locale, icon, README, tests, duplicate-file hints, and low-false-positive UI hints for client plugins (transition: all, reduced-motion, focus, iframe, importing host UI primitives). Returns P0/P1/P2 with file paths and fixes; never edits files. Omit path to check the current session working directory.',
    parameters: { type: 'object', properties: { path: { type: 'string', description: 'Plugin directory (absolute, or relative to the session working directory). Omit for the current session working directory.' } }, additionalProperties: false },
    output: { schema: { type: 'object', description: 'plugin_check report: ok, clean, counts, issues (severity/code/path/message/fix), passed, summary.' }, render: (_args, value) => [{ type: 'text', text: renderCheckReport(value) }] },
    async execute(args, exec) {
      const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
      if (input.path !== undefined && typeof input.path !== 'string') throw new Error('plugin_check: path must be a string')
      return checkPlugin(await resolveDir(ctx, exec, input.path), { runtimeVersion: detectRuntimeVersion(ctx, config) || '' })
    },
  }
}

function scaffoldTool(ctx, config) {
  return {
    name: PLUGIN_SCAFFOLD_TOOL,
    description: 'Create a minimal DSH plugin scaffold (host | client | bundle | config) in an empty directory. Requires package_name, directory, display_name; never overwrites existing files. Optional style: system | minimal | claude | ins.',
    parameters: { type: 'object', properties: {
      type: { type: 'string', enum: ['host', 'client', 'bundle', 'config'], description: 'Template type' },
      package_name: { type: 'string', description: 'npm package name, e.g. @local/my-plugin' },
      directory: { type: 'string', description: 'Target directory (absolute or relative to session cwd); must be empty/absent' },
      display_name: { type: 'string', description: 'Human-facing plugin name' },
      style: { type: 'string', enum: ['system', 'minimal', 'claude', 'ins'], description: 'Optional interface style for client/bundle templates' },
    }, required: ['type', 'package_name', 'directory', 'display_name'], additionalProperties: false },
    output: { schema: { type: 'object', description: 'Scaffold result: ok, dir, type, files, report.' }, render: (_args, value) => {
      const c = value.report?.counts || { P0: 0, P1: 0, P2: 0 }
      return [{ type: 'text', text: '已创建 ' + value.dir + '（' + value.type + '，' + value.fileCount + ' 个文件）\nplugin_check: P0 ' + c.P0 + ' / P1 ' + c.P1 + ' / P2 ' + c.P2 + (value.report?.clean ? '（无问题）' : '') }]
    } },
    async execute(args, exec) {
      const a = args && typeof args === 'object' ? args : {}
      const dir = await resolveDir(ctx, exec, a.directory)
      const style = a.style ? { preset: a.style } : undefined
      const out = scaffoldPlugin({ type: a.type, packageName: a.package_name, displayName: a.display_name, dir, style, runtimeVersion: detectRuntimeVersion(ctx, config) || '0.3.0-rc.2' })
      const report = checkPlugin(out.dir, { runtimeVersion: detectRuntimeVersion(ctx, config) || '' })
      return { ok: true, dir: out.dir, type: out.type, fileCount: out.files.length, files: out.files, style: out.style, report }
    },
  }
}

function packTool(ctx, config) {
  return {
    name: PLUGIN_PACK_TOOL,
    description: 'Run the DSH plugin pack check (version, manifest, README, CHANGELOG, npm pack file list, rollback steps) and optionally build a .tgz. build:true writes a tgz; default is dry-run.',
    parameters: { type: 'object', properties: { directory: { type: 'string', description: 'Plugin directory (default: session cwd)' }, build: { type: 'boolean', description: 'true = build the .tgz; default false' } }, additionalProperties: false },
    output: { schema: { type: 'object', description: 'packPlugin result: ok, blocked, counts, issues, files, tgz, rollback' }, render: (_args, value) => {
      const c = value.counts || { P0: 0, P1: 0, P2: 0 }
      const lines = ['plugin_pack: P0 ' + c.P0 + ' / P1 ' + c.P1 + ' / P2 ' + c.P2 + (value.blocked ? ' · blocked' : '')]
      if (value.tgz) lines.push('tgz: ' + value.tgz.path + ' (' + value.tgz.size + ' bytes)')
      if (value.issues && value.issues.length) for (const i of value.issues.slice(0, 20)) lines.push(i.severity + ' [' + i.code + '] ' + i.path + ' — ' + i.message)
      if (value.rollback && value.rollback.length) lines.push('回退: ' + value.rollback.join(' | '))
      return [{ type: 'text', text: lines.join('\n') }]
    } },
    async execute(args, exec) {
      const a = args && typeof args === 'object' ? args : {}
      const dir = await resolveDir(ctx, exec, a.directory)
      return packPlugin(dir, { runtimeVersion: detectRuntimeVersion(ctx, config) || '', build: a.build === true, outDir: path.join(os.tmpdir(), 'dsh-plugin-devkit-packs') })
    },
  }
}

function trialTool(ctx, config) {
  return {
    name: PLUGIN_TRIAL_TOOL,
    description: 'Return a ready-to-use virtual_dsh trial prompt and checklist for a DSH plugin directory. Read-only.',
    parameters: { type: 'object', properties: { directory: { type: 'string', description: 'Plugin directory (default: session cwd)' } }, additionalProperties: false },
    output: { schema: { type: 'object', description: 'trial prompt and checklist' }, render: (_args, value) => [{ type: 'text', text: value.prompt + '\n\n' + value.checklist.join('\n') }] },
    async execute(args, exec) {
      const a = args && typeof args === 'object' ? args : {}
      const dir = await resolveDir(ctx, exec, a.directory)
      const report = checkPlugin(dir, { runtimeVersion: detectRuntimeVersion(ctx, config) || '' })
      const name = report.summary?.title || report.summary?.name || 'target'
      const prompt = ['请用虚拟 DSH 验证这个 DSH 插件（不要改用户 profile）：', '1. virtual_dsh action=start，package 用 ' + JSON.stringify(dir) + '。', '2. virtual_dsh logs 确认 problems 为空、无 slot crash。', '3. 如果插件有 UI，按 dsh-plugin-dev 的 references/ui-design.md 找到它注册的 slot / 面板，并检查 375/1280、明暗、键盘焦点、空/载/错态；Host-only 插件跳过此步。', '4. 调它注册的工具或 skill，确认返回符合预期。', '5. 截图并记录结果。', '6. virtual_dsh action=stop。'].join('\n')
      return { ok: true, dir, prompt, checklist: ['加载 problems 为空', '日志无 slot crash', '有 UI 时对应入口可打开', 'UI 通过 references/ui-design.md 的交付前检查', '工具或 skill 按预期工作', '已保存验证记录', '已 stop 虚拟 DSH'], counts: report.counts }
    },
  }
}

function cleanTool(ctx, config) {
  return {
    name: PLUGIN_CLEAN_TOOL,
    description: 'Clean only this plugin directory: dry-run lists junk files (log/tmp/bak/orig/rej/swp/~, .DS_Store, Thumbs.db) and duplicate files. confirm:true moves junk files to a trash folder and returns the restore path. Never touches other plugins or unrelated files.',
    parameters: { type: 'object', properties: { directory: { type: 'string', description: 'Plugin directory (default: session cwd)' }, confirm: { type: 'boolean', description: 'false/omitted = dry-run; true = actually move junk files to trash' } }, additionalProperties: false },
    output: { schema: { type: 'object', description: 'cleanup candidates, duplicate groups, deleted, trash path, restore' }, render: (_args, value) => [{ type: 'text', text: 'plugin_clean: ' + (value.confirmed ? '已确认' : 'dry-run') + ' · junk candidates ' + value.candidates.length + ' · duplicate groups ' + value.duplicateGroups.length + ' · unreferenced ' + (value.unreferencedFiles ? value.unreferencedFiles.length : 0) + (value.deleted?.length ? '\ndeleted: ' + value.deleted.join(', ') : '') + (value.trash ? '\ntrash: ' + value.trash : '') }] },
    async execute(args, exec) {
      const a = args && typeof args === 'object' ? args : {}
      return cleanPlugin(await resolveDir(ctx, exec, a.directory), { confirm: a.confirm === true })
    },
  }
}

function registerTools(ctx, config) {
  ctx.inject(['tools'], child => {
    for (const tool of [checkTool(ctx, config), scaffoldTool(ctx, config), packTool(ctx, config), trialTool(ctx, config), cleanTool(ctx, config)]) child.tools.register(tool)
  })
}

export function apply(ctx, config = {}) {
  registerSkill(ctx)
  registerTools(ctx, config)
}
