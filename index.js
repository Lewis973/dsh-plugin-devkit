/**
 * dsh-plugin-devkit — DSH 插件开发助手（Host half）.
 *
 * Host: bundled dsh-plugin-dev skill, read-only plugin_check tool, and the
 * /api/dsh-plugin-devkit/* state API consumed by the Client settings section.
 * Everything here is DSH plugin-authoring specific; generic UX stays in dsh-ux-boost.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDevkit } from './lib/devkit.mjs'
import { createApi } from './lib/api.mjs'
import { checkPlugin, renderCheckReport } from './lib/check.mjs'

export const name = 'dsh-plugin-devkit'

export const SKILL_NAME = 'dsh-plugin-dev'
export const SKILL_DESCRIPTION = 'DSH 插件开发与审查入口：读 dsh-doc 哪份 reference、Host-only / Client UI / 完整 bundle 类型、manifest 检查、plugin_check、脚手架、虚拟 DSH 验证与打包。'
export const SKILL_WHEN_TO_USE = '写、改、审查、安装、调试、打包或发布 DSH 插件/bundle 时使用；manifests、dsh.bundle.patch、dsh.client、slots、plugin_check、插件脚手架、虚拟 DSH 验证都走这里。触发词：DSH 插件开发、plugin_check、插件脚手架、dsh.bundle.patch、dsh.client、虚拟 DSH、plugin manifest。'
export const SKILL_TRIGGERS = ['dsh 插件', 'dsh插件', '插件开发', 'plugin development', 'plugin_check', '插件检查', '插件脚手架', '插件模板', 'dsh.bundle.patch', 'dsh.client', 'plugin manifest', '虚拟 dsh', 'virtual dsh', '插件打包', '插件发布', 'host plugin', 'ui plugin']

export const PLUGIN_CHECK_TOOL = 'plugin_check'
export const PLUGIN_CHECK_DESCRIPTION = 'Read-only DSH plugin manifest check for one directory. Returns P0/P1/P2 issues with file paths, messages and fixes; never edits files. Omit path to check the current session working directory.'

const SKILL_DIR = new URL('./skills/dsh-plugin-dev/', import.meta.url)
const SKILL_FILE = new URL('SKILL.md', SKILL_DIR)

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

async function currentDir(ctx, exec) {
  try {
    const wd = ctx.get('workingDirectory')
    if (exec && exec.agent && wd && typeof wd.ensure === 'function') {
      return await wd.ensure(exec.agent, exec.signal)
    }
  } catch {}
  try {
    const fromAgent = exec && exec.agent && exec.agent.session && exec.agent.session.workingDirectory
    if (typeof fromAgent === 'string' && fromAgent) return fromAgent
  } catch {}
  return process.cwd()
}

function registerCheckTool(ctx, devkit) {
  ctx.inject(['tools'], child => {
    child.tools.register({
      name: PLUGIN_CHECK_TOOL,
      description: PLUGIN_CHECK_DESCRIPTION,
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Plugin directory. Absolute, or relative to the session working directory. Omit to check the session working directory.' },
        },
        additionalProperties: false,
      },
      output: {
        schema: { type: 'object', description: 'plugin_check report: ok, clean, counts, issues (severity/code/path/message/fix), passed, summary.' },
        render: (_args, value) => [{ type: 'text', text: renderCheckReport(value) }],
      },
      async execute(args, exec) {
        const input = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
        if (input.path !== undefined && typeof input.path !== 'string') throw new Error('plugin_check: path must be a string')
        const cwd = await currentDir(ctx, exec)
        const dir = input.path ? (path.isAbsolute(input.path) ? input.path : path.resolve(cwd, input.path)) : cwd
        return checkPlugin(path.resolve(dir), { runtimeVersion: devkit.detectRuntimeVersion() || '' })
      },
    })
  })
}

function registerApi(ctx, devkit) {
  const api = createApi(devkit)
  ctx.inject(['connection'], host => {
    const fetchFace = host.connection && host.connection.fetch
    if (!fetchFace || typeof fetchFace.register !== 'function') {
      ctx.logger?.warn?.('[dsh-plugin-devkit] host has no connection.fetch; the settings workbench API is unavailable')
      return
    }
    host.effect(() => {
      const disposers = api.routes.map(route => fetchFace.register({
        ...route,
        fetch: request => api.fetch(request),
      }))
      return () => { for (const dispose of disposers) { try { void Promise.resolve(dispose()).catch(() => {}) } catch {} } }
    }, 'dsh-plugin-devkit: settings workbench API')
  })
}

export function apply(ctx, config = {}) {
  const rootDir = path.resolve(fileURLToPath(new URL('.', import.meta.url)))
  const devkit = createDevkit({ ctx, rootDir, stateFile: config.stateFile, runtimeVersion: config.runtimeVersion })
  registerSkill(ctx)
  registerCheckTool(ctx, devkit)
  registerApi(ctx, devkit)
}
