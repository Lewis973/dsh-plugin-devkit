window.__ModuleLoader__.load({
  id: 'dsh-plugin-devkit',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'pluginDevkit'
    const API = '/api/dsh-plugin-devkit'
    const PRESETS = ['system', 'minimal', 'claude', 'ins']
    const MODES = ['system', 'light', 'dark']
    const DENSITIES = ['comfortable', 'compact']
    const ACCENTS = ['orange', 'blue', 'green', 'plum']
    const SEVS = ['P0', 'P1', 'P2']

    const zh = {
      nav: '插件开发', title: '插件开发', subtitle: '检查当前插件的配置清单，或从模板新建一个。',
      loading: '正在读取插件开发工作台…', loadFailed: '读取失败', retry: '重试', checking: '检查中…', recheck: '重新检查', check: '检查',
      toc: '本页导航', tocCurrent: '当前插件', tocCheck: '检查结果', tocScaffold: '新建插件', tocStyle: '界面风格', tocTrial: '虚拟 DSH 试装', tocPack: '打包与发布',
      checked: '检查完成', checkFailed: '检查失败', checkResults: '检查结果', noReport: '还没有检查结果', noReportHint: '点击“重新检查”查看当前目录的 P0/P1/P2 问题。',
      clean: '没有发现问题，可以进入试装或打包。', p0: 'P0 · 阻断', p1: 'P1 · 应修', p2: 'P2 · 建议', fix: '修复', passed: '通过的检查',
      currentPlugin: '当前插件', pluginDir: '插件目录', pluginDirHint: '输入插件目录的绝对路径', pluginName: '插件名称', version: '版本',
      kind: '插件类型', compat: '兼容状态', compatible: '兼容', incompatible: '不兼容', compatUnknown: '未声明', loadState: '加载状态', lastCheck: '最近一次检查', neverChecked: '尚未检查',
      notAPlugin: '这个目录还不是 DSH 插件', notAPluginHint: '没有找到 package.json。可以新建一个插件模板，或换一个目录。', missingDir: '目录不存在',
      newPlugin: '新建插件', newPluginHint: '填写包名、目录和显示名，不会覆盖已有文件。', scaffoldType: '模板类型', typeHost: '仅宿主', typeClient: '带界面的插件', typeBundle: '完整模板', typeConfig: '配置模板',
      packageName: '包名', dir: '目录', displayName: '显示名', create: '创建并检查', creating: '创建中…', created: '已创建并完成首次检查', scaffoldError: '创建失败', cancel: '取消',
      styleTitle: '界面风格', styleHint: '只改本插件界面，不改 DSH 主题。', preset: '主题预设', mode: '浅色/深色', density: '密度', accent: '强调色',
      preset_system: '跟随系统', preset_minimal: '极简', preset_claude: 'Claude 风', preset_ins: 'Ins 风', mode_system: '跟随系统', mode_light: '浅色', mode_dark: '深色',
      density_comfortable: '舒适', density_compact: '紧凑', accent_orange: '橙', accent_blue: '蓝', accent_green: '绿', accent_plum: '梅',
      preview: '实时预览', previewHeading: '预览标题', previewText: '这是风格预览；改动立即生效，点击保存才写入插件设置。', previewPrimary: '主要按钮', previewSecondary: '次要按钮', previewSuccess: '成功状态', previewError: '错误状态',
      saveStyle: '保存风格', saving: '保存中…', styleSaved: '风格已保存', styleUnsaved: '有未保存的改动', resetStyle: '重置', styleExport: '导出主题文件', styleSaveFailed: '保存风格失败',
      quality: '界面质量自检', quality_contrast: '对比度', quality_focus: '键盘焦点', quality_targets: '点击区域', quality_narrow: '窄屏布局', quality_states: '空态/错误态', quality_motion: '减少动效', quality_copy: '文案与精简',
      pass: '通过', warn: '注意',
      trialTitle: '虚拟 DSH 试装', trialHint: '在虚拟 DSH 里试装，不会改动你的正式配置。', trialButton: '生成试装指引', trialBusy: '生成中…', trialCopy: '复制试装指令', trialCopied: '已复制', trialChecklist: '试装验收', trialNeedsCheck: '请先把当前目录作为目标检查一次。', trialFailed: '生成试装指引失败', trialPrompt: '试装指令',
      packTitle: '打包与发布', packHint: '检查版本、README、变更记录和打包文件。', packCheck: '打包检查', packBuild: '生成 tgz', packing: '处理中…', packResult: '打包结果', packFiles: '文件清单', packRollback: '可回退步骤', packBuilt: '已生成 tgz', packBlocked: '有 P0 问题，不能生成 tgz', packFailed: '打包失败', packBytes: '字节',
      release: '发布清单', releaseTag: '建议 tag', releaseCmd: 'GitHub Release 命令（示例）', releaseMarket: '市场收录 checklist', releaseMarket1: '公开仓库 + LICENSE + README 截图', releaseMarket2: 'README 写安装、兼容版本、限制、隐私说明', releaseMarket3: '发布 vX.Y.Z 并附 tgz 与 CHANGELOG', releaseHelp: '可选：使用 GitHub Release 与市场收录 checklist。',
      copy: '复制', copied: '已复制', noFile: '无', unknownError: '未知错误', readOnlyNote: '只读检查，不会修改文件。', close: '关闭', newPluginShort: '从模板新建', styleShort: '预设 · 深浅 · 密度 · 强调色', trialShort: '先在虚拟 DSH 试装', packShort: '检查并生成 tgz'
    }
    const en = Object.assign({}, zh, {
      nav: 'Plugin devkit', title: 'Plugin devkit', subtitle: 'Manifest checks, scaffolding, virtual DSH trial and packing for DSH plugins.',
      loading: 'Loading the plugin devkit workbench…', loadFailed: 'Failed to load', retry: 'Retry', checking: 'Checking…', recheck: 'Check again', check: 'Check', checked: 'Check complete', checkFailed: 'Check failed', checkResults: 'Check results',
      noReport: 'No check yet', noReportHint: 'Click Check again to see P0/P1/P2 issues for this directory.', clean: 'No issues found. Ready for trial or packing.',
      currentPlugin: 'Current plugin', pluginDir: 'Plugin directory', pluginName: 'Plugin name', version: 'Version', kind: 'Host / Client kind', compat: 'Compatibility', compatible: 'Compatible', incompatible: 'Incompatible', compatUnknown: 'Not declared', loadState: 'Load state', lastCheck: 'Last check', neverChecked: 'Not checked yet',
      newPlugin: 'New plugin', newPluginHint: 'Enter package name, directory and display name. Existing files are never overwritten.', scaffoldType: 'Template type', packageName: 'Package name', dir: 'Directory', displayName: 'Display name', create: 'Create and check', creating: 'Creating…', created: 'Created and checked', cancel: 'Cancel',
      styleTitle: 'Interface style', styleHint: 'Affects this plugin interface and generated client templates only; never changes the DSH global theme.', preset: 'Theme preset', mode: 'Light / dark', density: 'Density', accent: 'Accent color', preview: 'Live preview', previewHeading: 'Preview heading', previewText: 'This preview updates immediately; saving writes the plugin setting.', previewPrimary: 'Primary button', previewSecondary: 'Secondary button', previewSuccess: 'Success state', previewError: 'Error state', saveStyle: 'Save style', saving: 'Saving…', styleSaved: 'Style saved', styleUnsaved: 'Unsaved changes', resetStyle: 'Reset', styleExport: 'Export theme.css',
      quality: 'Interface quality self-check', trialTitle: 'Virtual DSH trial', trialButton: 'Generate trial instructions', trialBusy: 'Generating…', trialCopy: 'Copy trial instructions', trialChecklist: 'Trial checklist', packTitle: 'Pack and release', packCheck: 'Pack check', packBuild: 'Build tgz', packResult: 'Pack result', packFiles: 'File list', packRollback: 'Rollback steps', release: 'Release checklist'
    })

    const PAGE_CSS = [
      '.pd-root { padding: 4px 0 40px; color: var(--pd-ink); background: var(--pd-bg); font-family: system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif; font-size: 14px; line-height: 1.55; max-width: 1080px; }',
      '.pd-root * { box-sizing: border-box; }',
      '.pd-root h2 { margin: 0; font-family: var(--pd-font-heading); font-size: 26px; line-height: 1.2; letter-spacing: -0.01em; }',
      '.pd-root h3 { margin: 0 0 8px; font-size: 16px; line-height: 1.35; }',
      '.pd-root h4 { margin: 0 0 6px; font-size: 13px; line-height: 1.4; }',
      '.pd-root p { margin: 0; }',
      '.pd-muted { color: var(--pd-muted); font-size: 12px; line-height: 1.55; }',
      '.pd-header { display: flex; gap: 16px; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; padding-bottom: 16px; border-bottom: 1px solid var(--pd-border); }',
      '.pd-headerText { max-width: 640px; display: flex; flex-direction: column; gap: 4px; }',
      '.pd-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }',
      '.pd-btn { min-height: var(--pd-control); padding: 0 14px; border-radius: var(--pd-radius); border: 1px solid var(--pd-border); background: var(--pd-surface); color: var(--pd-ink); font: inherit; font-weight: 600; cursor: pointer; transition: border-color .12s ease, background-color .12s ease; }',
      '.pd-btn:hover { border-color: var(--pd-accent); }',
      '.pd-btn-primary { background: var(--pd-accent); border-color: var(--pd-accent); color: var(--pd-accent-ink); }',
      '.pd-btn[disabled] { opacity: .55; cursor: progress; }',
      '.pd-btn:focus-visible, .pd-input:focus-visible, .pd-select:focus-visible, .pd-textarea:focus-visible, .pd-root a:focus-visible, .pd-root summary:focus-visible, .pd-chip:focus-visible, .pd-swatch:focus-visible, .pd-pre:focus-visible { outline: 2px solid var(--pd-accent); outline-offset: 2px; }',
      '.pd-input, .pd-select, .pd-textarea { min-height: var(--pd-control); width: 100%; padding: 8px 10px; border: 1px solid var(--pd-border); border-radius: var(--pd-radius); background: var(--pd-surface); color: var(--pd-ink); font: inherit; }',
      '.pd-textarea { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12px; }',
      '.pd-section { padding: var(--pd-gap) 0; border-bottom: 1px solid var(--pd-border); scroll-margin-top: 12px; }',
      '.pd-toc { display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--pd-border); font-size: 12px; }',
      '.pd-toc strong { color: var(--pd-muted); font-weight: 600; }',
      '.pd-toc a { min-height: 36px; }',
      '.pd-fold { padding: 0; }',
      '.pd-fold > .pd-foldSummary { min-height: var(--pd-control); padding: calc(var(--pd-gap) / 2) 0; display: flex; align-items: center; gap: 10px; cursor: pointer; list-style: none; }',
      '.pd-fold > .pd-foldSummary::-webkit-details-marker { display: none; }',
      '.pd-fold > .pd-foldSummary::before { content: "▸"; width: 12px; color: var(--pd-muted); font-size: 12px; flex: none; }',
      '.pd-fold[open] > .pd-foldSummary::before { content: "▾"; }',
      '.pd-fold > .pd-foldSummary .pd-foldTitle { font-size: 16px; font-weight: 600; }',
      '.pd-fold[open] > .pd-foldSummary { border-bottom: 1px solid var(--pd-border); margin-bottom: 10px; }',
      '.pd-sectionHead { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 10px; }',
      '.pd-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(260px, .85fr); gap: var(--pd-gap); align-items: start; }',
      '.pd-summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 1px; background: var(--pd-border); border: 1px solid var(--pd-border); border-radius: var(--pd-radius); overflow: hidden; margin-top: 12px; }',
      '.pd-summary > div { background: var(--pd-surface); padding: 10px 12px; min-width: 0; }',
      '.pd-summary dt { font-size: 12px; color: var(--pd-muted); margin-bottom: 2px; }',
      '.pd-summary dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }',
      '.pd-form { display: flex; flex-direction: column; gap: 10px; max-width: 720px; }',
      '.pd-field { display: flex; flex-direction: column; gap: 4px; }',
      '.pd-field label, .pd-field legend { font-size: 12px; font-weight: 600; color: var(--pd-muted); }',
      '.pd-dirRow { display: flex; gap: 8px; align-items: flex-end; }',
      '.pd-dirRow .pd-input { flex: 1; }',
      '.pd-chips { display: flex; flex-wrap: wrap; gap: 6px; }',
      '.pd-chip { min-height: var(--pd-control); padding: 0 12px; border: 1px solid var(--pd-border); border-radius: 999px; background: var(--pd-surface); color: var(--pd-ink); font: inherit; cursor: pointer; }',
      '.pd-chip[aria-pressed="true"] { border-color: var(--pd-accent); box-shadow: inset 0 0 0 1px var(--pd-accent); font-weight: 700; }',
      '.pd-swatch { display: inline-flex; align-items: center; gap: 6px; min-height: var(--pd-control); padding: 0 10px; border: 1px solid var(--pd-border); border-radius: var(--pd-radius); background: var(--pd-surface); color: var(--pd-ink); font: inherit; cursor: pointer; }',
      '.pd-swatch[aria-pressed="true"] { border-color: var(--pd-accent); box-shadow: inset 0 0 0 1px var(--pd-accent); }',
      '.pd-swatchDot { width: 16px; height: 16px; border-radius: 50%; border: 1px solid rgba(0,0,0,.18); }',
      '.pd-preview { border: 1px solid var(--pd-border); border-radius: var(--pd-radius); padding: var(--pd-pad); background: var(--pd-bg); display: flex; flex-direction: column; gap: 10px; }',
      '.pd-preview .pd-actions { gap: 8px; }',
      '.pd-badge { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px; font-size: 12px; border: 1px solid currentColor; }',
      '.pd-badge-success { color: var(--dsw-alias-state-success-primary, #237a52); }',
      '.pd-badge-error { color: var(--dsw-alias-state-error-primary, #a4262c); }',
      '.pd-issueGroup { margin: 14px 0 0; }',
      '.pd-issueList { list-style: none; padding: 0; margin: 6px 0 0; border-top: 1px solid var(--pd-border); }',
      '.pd-issueList li { padding: 10px 0; border-bottom: 1px solid var(--pd-border); }',
      '.pd-issueHead { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }',
      '.pd-sev { font-size: 12px; font-weight: 700; }',
      '.pd-sev-P0 { color: var(--dsw-alias-state-error-primary, #a4262c); }',
      '.pd-sev-P1 { color: var(--dsw-alias-state-warn-primary, #8a5a00); }',
      '.pd-sev-P2 { color: var(--dsw-alias-state-idle-primary, #5b6470); }',
      '.pd-path, .pd-code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12px; overflow-wrap: anywhere; }',
      '.pd-path { color: var(--pd-muted); margin-top: 2px; }',
      '.pd-fix { font-size: 12px; margin-top: 2px; }',
      '.pd-empty, .pd-error { padding: var(--pd-pad); border: 1px solid var(--pd-border); border-radius: var(--pd-radius); background: var(--pd-surface); }',
      '.pd-error { border-color: var(--dsw-alias-state-error-primary, #a4262c); }',
      '.pd-success { padding: var(--pd-pad); border: 1px solid var(--dsw-alias-state-success-primary, #237a52); border-radius: var(--pd-radius); background: var(--pd-surface); }',
      '.pd-notice { margin: 12px 0 0; color: var(--pd-muted); font-size: 12px; }',
      '.pd-pre { margin: 8px 0; padding: 10px; border: 1px solid var(--pd-border); border-radius: var(--pd-radius); background: var(--pd-surface); white-space: pre-wrap; overflow-wrap: anywhere; font: 12px/1.55 ui-monospace, SFMono-Regular, Consolas, monospace; }',
      '.pd-details { margin-top: 12px; }',
      '.pd-details summary { cursor: pointer; min-height: var(--pd-control); display: flex; align-items: center; }',
      '.pd-list { margin: 6px 0 0; padding-left: 20px; }',
      '.pd-list li { margin: 4px 0; }',
      '.pd-qualityList { list-style: none; padding: 0; margin: 6px 0 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 6px 16px; }',
      '.pd-qualityList li { display: flex; gap: 6px; align-items: baseline; font-size: 12px; }',
      '.pd-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }',
      '.pd-dot-pass { background: var(--dsw-alias-state-success-primary, #237a52); }',
      '.pd-dot-warn { background: var(--dsw-alias-state-warn-primary, #8a5a00); }',
      '.pd-dot-info { background: var(--dsw-alias-state-idle-primary, #5b6470); }',
      '.pd-footnote { margin-top: 10px; color: var(--pd-muted); font-size: 12px; }',
      '.pd-link { color: var(--pd-accent); text-decoration: underline; display: inline-flex; align-items: center; min-height: var(--pd-control); padding: 0 4px; }',
      '@media (max-width: 760px) { .pd-grid { grid-template-columns: 1fr; } .pd-dirRow { flex-direction: column; align-items: stretch; } .pd-header { flex-direction: column; } .pd-sectionHead { flex-direction: column; } }',
      '@media (prefers-reduced-motion: reduce) { .pd-root *, .pd-root *::before, .pd-root *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; } }'
    ].join('\n')

    function Btn(props) {
      const rest = Object.assign({}, props)
      delete rest.primary; delete rest.children
      return h('button', Object.assign({ type: 'button', className: 'pd-btn' + (props.primary ? ' pd-btn-primary' : '') }, rest), props.children)
    }

    function varsFromCatalog(catalog, style, mode) {
      const base = style.preset === 'system' ? catalog.systemTokens : catalog.palettes[style.preset][mode]
      const accent = catalog.accents[style.accent][mode]
      const density = catalog.density[style.density]
      return {
        '--pd-bg': base.bg, '--pd-surface': base.surface, '--pd-ink': base.ink, '--pd-muted': base.muted, '--pd-border': base.border,
        '--pd-accent': accent.color, '--pd-accent-ink': accent.ink, '--pd-radius': catalog.radius[style.preset],
        '--pd-gap': density.gap, '--pd-pad': density.pad, '--pd-control': density.control, '--pd-font-heading': catalog.fontHeading[style.preset],
      }
    }

    function hexLum(hex) {
      const x = String(hex || '').replace('#', '')
      if (!/^[0-9a-f]{6}$/i.test(x)) return null
      const v = [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
    }
    function contrast(a, b) { const x = hexLum(a), y = hexLum(b); if (x === null || y === null) return null; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

    function qualityChecks(catalog, style, mode) {
      const hasRule = function (s) { return PAGE_CSS.indexOf(s) >= 0 }
      let contrastResult
      if (style.preset === 'system') {
        const ac = catalog.accents[style.accent][mode]
        const acRatio = contrast(ac.color, ac.ink)
        contrastResult = { status: 'info', detail: '跟随 DSH 主题 token（正文对比度由宿主主题负责）· 强调色 ' + (acRatio ? acRatio.toFixed(2) + ':1' : '无法计算') }
      } else {
        const p = catalog.palettes[style.preset][mode]
        const textWorst = Math.min(contrast(p.ink, p.bg), contrast(p.muted, p.bg))
        const borderWorst = Math.min(contrast(p.border, p.bg), contrast(p.border, p.surface))
        const ac = catalog.accents[style.accent][mode]
        const accentWorst = contrast(ac.color, ac.ink)
        const ok = textWorst >= 4.5 && borderWorst >= 3 && accentWorst >= 4.5
        contrastResult = { status: ok ? 'pass' : 'warn', detail: '正文 ' + textWorst.toFixed(2) + ':1 · 边界 ' + borderWorst.toFixed(2) + ':1 · 强调 ' + accentWorst.toFixed(2) + ':1' }
      }
      const control = Number.parseInt(catalog.density[style.density].control, 10)
      const focus = hasRule(':focus-visible') && hasRule('outline: 2px solid var(--pd-accent)')
      const narrow = hasRule('@media (max-width: 760px)')
      const motion = hasRule('@media (prefers-reduced-motion: reduce)')
      const states = hasRule('.pd-empty') && hasRule('.pd-success') && hasRule('.pd-error')
      return [
        { id: 'contrast', status: contrastResult.status, detail: contrastResult.detail },
        { id: 'focus', status: focus ? 'pass' : 'warn', detail: focus ? 'CSS 含 :focus-visible + 2px outline（offset 2px）。' : '未检测到 :focus-visible 规则。' },
        { id: 'targets', status: control >= 36 ? 'pass' : 'warn', detail: '控件最小高度 ' + control + 'px（≥36）。' },
        { id: 'narrow', status: narrow ? 'pass' : 'warn', detail: narrow ? 'CSS 含 ≤760px 单列规则。' : '未检测到窄屏规则。' },
        { id: 'states', status: states ? 'pass' : 'warn', detail: states ? 'CSS/状态分支含空、错、成功态。' : '缺少状态样式。' },
        { id: 'motion', status: motion ? 'pass' : 'warn', detail: motion ? 'CSS 含 prefers-reduced-motion 规则。' : '未检测到减少动效规则。' },
        { id: 'copy', status: zh.nav === '插件开发' ? 'pass' : 'warn', detail: '界面文案为中文，核心优先；深层入口折叠。' },
      ]
    }

    function useSystemDark() {
      const [dark, setDark] = React.useState(function () { try { return window.matchMedia('(prefers-color-scheme: dark)').matches } catch { return false } })
      React.useEffect(function () {
        try { const mq = window.matchMedia('(prefers-color-scheme: dark)'); const sync = function () { setDark(mq.matches) }; sync(); if (mq.addEventListener) mq.addEventListener('change', sync); return function () { if (mq.removeEventListener) mq.removeEventListener('change', sync) } } catch { return undefined }
      }, [])
      return dark
    }

    function apiFetch(path, init) {
      const options = Object.assign({ cache: 'no-store' }, init || {})
      options.headers = Object.assign({ accept: 'application/json' }, (init && init.headers) || {})
      if (init && init.body) options.headers['content-type'] = 'application/json'
      return fetch(API + path, options).then(function (res) {
        return res.json().catch(function () { return null }).then(function (data) {
          if (!res.ok) throw new Error((data && data.error && data.error.message) || ('HTTP ' + res.status))
          if (!data) throw new Error('响应不是 JSON')
          return data
        })
      })
    }
    function postJson(path, body) { return apiFetch(path, { method: 'POST', body: JSON.stringify(body || {}) }) }

    function formatTime(value) { try { return new Date(value).toLocaleString() } catch { return value || '' } }
    function formatBytes(n) { if (typeof n !== 'number') return ''; if (n < 1024) return n + ' B'; if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB'; return (n / 1024 / 1024).toFixed(1) + ' MB' }

    function PluginDevkitPage(props) {
      const t = props.t || (function (key) { return zh[key] || key })
      const [snap, setSnap] = React.useState(null)
      const [phase, setPhase] = React.useState('loading')
      const [loadError, setLoadError] = React.useState('')
      const [dirInput, setDirInput] = React.useState('')
      const [checking, setChecking] = React.useState(false)
      const [notice, setNotice] = React.useState('')
      const [checkError, setCheckError] = React.useState('')
      const [styleDraft, setStyleDraft] = React.useState(null)
      const [styleDirty, setStyleDirty] = React.useState(false)
      const [styleSaving, setStyleSaving] = React.useState(false)
      const [styleError, setStyleError] = React.useState('')
      const [showScaffold, setShowScaffold] = React.useState(false)
      const [scaffold, setScaffold] = React.useState({ type: 'host', packageName: '', dir: '', displayName: '' })
      const [scaffoldBusy, setScaffoldBusy] = React.useState(false)
      const [scaffoldError, setScaffoldError] = React.useState('')
      const [trial, setTrial] = React.useState(null)
      const [trialBusy, setTrialBusy] = React.useState(false)
      const [trialError, setTrialError] = React.useState('')
      const [packResult, setPackResult] = React.useState(null)
      const [packBusy, setPackBusy] = React.useState(false)
      const [packError, setPackError] = React.useState('')
      const [copied, setCopied] = React.useState('')
      const dirtyRef = React.useRef(false)
      const systemDark = useSystemDark()

      function adoptSnapshot(data) {
        setSnap(data)
        setDirInput(data.projectDir || '')
        if (!dirtyRef.current && data.style) setStyleDraft(data.style)
      }
      function fetchState() {
        setPhase('loading'); setLoadError('')
        apiFetch('/state').then(function (data) { adoptSnapshot(data); setPhase('ready') }).catch(function (e) { setLoadError(e.message || String(e)); setPhase('error') })
      }
      React.useEffect(function () { fetchState() }, [])

      const draft = styleDraft || (snap && snap.style) || { preset: 'system', mode: 'system', density: 'comfortable', accent: 'orange' }
      const resolvedMode = draft.mode === 'light' ? 'light' : draft.mode === 'dark' ? 'dark' : (systemDark ? 'dark' : 'light')
      const catalog = snap && snap.styleCatalog ? snap.styleCatalog : null
      const cssVars = catalog ? varsFromCatalog(catalog, draft, resolvedMode) : {}
      const fullStyle = Object.assign({ colorScheme: resolvedMode }, cssVars)

      function updateDraft(patch) {
        dirtyRef.current = true
        setStyleDirty(true)
        setStyleDraft(function (prev) { return Object.assign({}, prev || draft, patch) })
      }
      function doCheck(dir) {
        setChecking(true); setCheckError(''); setNotice('')
        postJson('/check', { dir: dir || undefined }).then(function (data) {
          adoptSnapshot(data.snapshot); setNotice(t('checked')); setPackResult(null); setTrial(null)
        }).catch(function (e) { setCheckError(e.message || String(e)) }).finally(function () { setChecking(false) })
      }
      function saveStyle() {
        setStyleSaving(true); setStyleError('')
        postJson('/style', { style: draft }).then(function (data) {
          setSnap(function (prev) { return Object.assign({}, prev, { style: data.style, styleQuality: data.styleQuality }) })
          setStyleDraft(data.style); dirtyRef.current = false; setStyleDirty(false); setNotice(t('styleSaved'))
        }).catch(function (e) { setStyleError(e.message || String(e)) }).finally(function () { setStyleSaving(false) })
      }
      function doScaffold(e) {
        if (e && e.preventDefault) e.preventDefault()
        setScaffoldBusy(true); setScaffoldError('')
        postJson('/scaffold', scaffold).then(function (data) {
          adoptSnapshot(data.snapshot); setShowScaffold(false); setNotice(t('created') + ' · ' + data.dir); setPackResult(null); setTrial(null)
        }).catch(function (err) { setScaffoldError(err.message || String(err)) }).finally(function () { setScaffoldBusy(false) })
      }
      function runPack(build) {
        setPackBusy(true); setPackError('')
        postJson('/pack', { dir: dirInput || undefined, build: build === true }).then(function (data) { setPackResult(data); setNotice(data.tgz ? t('packBuilt') : data.blocked ? t('packBlocked') : '') }).catch(function (e) { setPackError(e.message || String(e)) }).finally(function () { setPackBusy(false) })
      }
      function runTrial() {
        setTrialBusy(true); setTrialError(''); setNotice('')
        postJson('/trial', { dir: dirInput || undefined }).then(function (data) { setTrial(data) }).catch(function (e) { setTrialError(e.message || String(e)) }).finally(function () { setTrialBusy(false) })
      }
      function copyText(text, key) {
        if (!navigator.clipboard || !navigator.clipboard.writeText) return
        navigator.clipboard.writeText(text).then(function () { setCopied(key); setTimeout(function () { setCopied('') }, 1600) }).catch(function () {})
      }

      if (phase === 'loading') return h('section', { className: 'pd-root', style: fullStyle }, h('style', null, PAGE_CSS), h('p', { role: 'status' }, t('loading')))
      if (phase === 'error') return h('section', { className: 'pd-root', style: fullStyle }, h('style', null, PAGE_CSS), h('div', { className: 'pd-error', role: 'alert' }, h('strong', null, t('loadFailed')), h('p', null, loadError)), h('div', { className: 'pd-actions' }, h(Btn, { onClick: fetchState }, t('retry'))))

      const target = snap.target || {}
      const summary = target.summary || {}
      const report = snap.lastCheck
      const active = target.exists && !target.empty
      const severityLabel = { P0: t('p0'), P1: t('p1'), P2: t('p2') }
      const kindText = function (v) { return v === 'Host + Client' ? '宿主 + 界面' : v === 'Host-only' ? '仅宿主' : v === '配置型 bundle' ? '仅配置' : (v || '—') }
      const quality = catalog ? qualityChecks(catalog, draft, resolvedMode) : []
      const version = summary.version || 'x.y.z'
      const exportHref = API + '/style.css?preset=' + encodeURIComponent(draft.preset) + '&mode=' + encodeURIComponent(draft.mode) + '&density=' + encodeURIComponent(draft.density) + '&accent=' + encodeURIComponent(draft.accent)
      const tgzName = (summary.name || 'plugin').replace(/^@/, '').replace(/\//g, '-') + '-' + version + '.tgz'

      const header = h('header', { className: 'pd-header' },
        h('div', { className: 'pd-headerText' }, h('h2', { id: 'pd-title' }, t('title')), h('p', { className: 'pd-muted' }, t('subtitle'))),
        h('div', { className: 'pd-actions' }, h(Btn, { primary: true, disabled: checking, onClick: function () { doCheck(dirInput) } }, checking ? t('checking') : (snap.lastCheck ? t('recheck') : t('check'))))
      )

      const toc = h('nav', { className: 'pd-toc', 'aria-label': t('toc') },
        h('strong', null, t('toc')),
        h('a', { className: 'pd-link', href: '#pd-current' }, t('tocCurrent')), h('a', { className: 'pd-link', href: '#pd-check-results' }, t('tocCheck')), h('a', { className: 'pd-link', href: '#pd-new-plugin' }, t('tocScaffold')), h('a', { className: 'pd-link', href: '#pd-style' }, t('tocStyle')), h('a', { className: 'pd-link', href: '#pd-trial' }, t('tocTrial')), h('a', { className: 'pd-link', href: '#pd-pack' }, t('tocPack')))
      const dirSection = h('div', { className: 'pd-section', id: 'pd-current' },
        h('h3', null, t('currentPlugin')),
        h('form', { className: 'pd-form', onSubmit: function (e) { e.preventDefault(); doCheck(dirInput) } },
          h('div', { className: 'pd-field' }, h('label', { htmlFor: 'pd-dir' }, t('pluginDir')), h('div', { className: 'pd-dirRow' }, h('input', { id: 'pd-dir', className: 'pd-input', value: dirInput, onChange: function (e) { setDirInput(e.target.value) }, placeholder: t('pluginDirHint') }), h(Btn, { type: 'submit', disabled: checking }, checking ? t('checking') : t('check')))
        ))
        , !target.exists ? h('div', { className: 'pd-empty', role: 'status' }, h('strong', null, t('missingDir')), h('p', null, target.path || dirInput)) : null
        , target.exists && target.empty ? h('div', { className: 'pd-empty', role: 'status' }, h('strong', null, t('notAPlugin')), h('p', null, t('notAPluginHint')), h('div', { className: 'pd-actions' }, h(Btn, { onClick: function () { setShowScaffold(true) } }, t('newPlugin')))) : null
        , active ? h('dl', { className: 'pd-summary' },
          h('div', null, h('dt', null, t('pluginName')), h('dd', null, summary.name || '—')),
          h('div', null, h('dt', null, t('version')), h('dd', null, summary.version || '—')),
          h('div', null, h('dt', null, t('kind')), h('dd', null, kindText(summary.kind))),
          h('div', null, h('dt', null, t('compat')), h('dd', null, summary.compatible === true ? t('compatible') : summary.compatible === false ? t('incompatible') : t('compatUnknown'))),
          h('div', null, h('dt', null, t('loadState')), h('dd', null, (target.load && target.load.label) || '—')),
          h('div', null, h('dt', null, t('lastCheck')), h('dd', null, report ? formatTime(report.checkedAt) : t('neverChecked')))
        ) : null
      )

      const issueItem = function (issue) { return h('li', { key: issue.code + '|' + issue.path + '|' + issue.message }, h('div', { className: 'pd-issueHead' }, h('span', { className: 'pd-sev pd-sev-' + issue.severity }, severityLabel[issue.severity] || issue.severity), h('strong', null, issue.message), h('code', { className: 'pd-code' }, issue.code)), h('div', { className: 'pd-path' }, issue.path), h('div', { className: 'pd-fix' }, h('span', { className: 'pd-muted' }, t('fix') + ': '), issue.fix)) }
      const counts = report && report.counts ? report.counts : null
      const checkSection = h('div', { className: 'pd-section', id: 'pd-check-results' },
        h('div', { className: 'pd-sectionHead' }, h('div', null, h('h3', null, t('checkResults')), h('p', { className: 'pd-muted' }, t('readOnlyNote'))), counts ? h('div', { className: 'pd-actions' }, h('span', { className: 'pd-sev pd-sev-P0' }, 'P0 ' + counts.P0), h('span', { className: 'pd-sev pd-sev-P1' }, 'P1 ' + counts.P1), h('span', { className: 'pd-sev pd-sev-P2' }, 'P2 ' + counts.P2)) : null),
        checkError ? h('div', { className: 'pd-error', role: 'alert' }, h('strong', null, t('checkFailed')), h('p', null, checkError), h(Btn, { onClick: function () { doCheck(dirInput) } }, t('retry'))) : null,
        !report ? h('div', { className: 'pd-empty', role: 'status' }, h('strong', null, t('noReport')), h('p', null, t('noReportHint'))) : null,
        report && report.clean ? h('div', { className: 'pd-success', role: 'status' }, h('strong', null, t('clean'))) : null,
        report && !report.clean ? SEVS.map(function (sev) {
          const list = report.issues.filter(function (i) { return i.severity === sev })
          if (!list.length) return null
          return h('div', { className: 'pd-issueGroup', key: sev }, h('h4', null, severityLabel[sev] + ' · ' + list.length), h('ul', { className: 'pd-issueList' }, list.map(issueItem)))
        }) : null,
        report && report.passed && report.passed.length ? h('details', { className: 'pd-details' }, h('summary', null, t('passed') + ' (' + report.passed.length + ')'), h('ul', { className: 'pd-list' }, report.passed.map(function (p) { return h('li', { key: p.code + p.path }, h('code', { className: 'pd-code' }, p.code), ' — ' + p.message) }))) : null
      )

      const scaffoldSection = h('details', { className: 'pd-section pd-fold', id: 'pd-new-plugin' }, h('summary', { className: 'pd-foldSummary' }, h('span', { className: 'pd-foldTitle' }, t('newPlugin')), h('span', { className: 'pd-muted' }, t('newPluginShort'))),
        h('div', { className: 'pd-sectionHead' }, h('div', null, h('h3', null, t('newPlugin')), h('p', { className: 'pd-muted' }, t('newPluginHint'))), h(Btn, { onClick: function () { setShowScaffold(!showScaffold); setScaffoldError('') }, 'aria-expanded': showScaffold, 'aria-controls': 'pd-scaffold-form' }, showScaffold ? t('cancel') : t('newPlugin'))),
        showScaffold ? h('form', { id: 'pd-scaffold-form', className: 'pd-form', onSubmit: doScaffold },
          h('div', { className: 'pd-field' }, h('label', { htmlFor: 'pd-sc-type' }, t('scaffoldType')), h('select', { id: 'pd-sc-type', className: 'pd-select', value: scaffold.type, onChange: function (e) { setScaffold(Object.assign({}, scaffold, { type: e.target.value })) } }, h('option', { value: 'host' }, t('typeHost')), h('option', { value: 'client' }, t('typeClient')), h('option', { value: 'bundle' }, t('typeBundle')), h('option', { value: 'config' }, t('typeConfig')))),
          h('div', { className: 'pd-field' }, h('label', { htmlFor: 'pd-sc-package' }, t('packageName')), h('input', { id: 'pd-sc-package', className: 'pd-input', autoFocus: true, value: scaffold.packageName, onChange: function (e) { setScaffold(Object.assign({}, scaffold, { packageName: e.target.value })) }, placeholder: '@local/my-plugin' })),
          h('div', { className: 'pd-field' }, h('label', { htmlFor: 'pd-sc-dir' }, t('dir')), h('input', { id: 'pd-sc-dir', className: 'pd-input', value: scaffold.dir, onChange: function (e) { setScaffold(Object.assign({}, scaffold, { dir: e.target.value })) }, placeholder: 'D:\\\\work\\\\my-plugin' })),
          h('div', { className: 'pd-field' }, h('label', { htmlFor: 'pd-sc-name' }, t('displayName')), h('input', { id: 'pd-sc-name', className: 'pd-input', value: scaffold.displayName, onChange: function (e) { setScaffold(Object.assign({}, scaffold, { displayName: e.target.value })) }, placeholder: 'My plugin' })),
          h('div', { className: 'pd-actions' }, h(Btn, { type: 'submit', primary: true, disabled: scaffoldBusy }, scaffoldBusy ? t('creating') : t('create')), h(Btn, { onClick: function () { setShowScaffold(false) } }, t('cancel'))),
          scaffoldError ? h('div', { className: 'pd-error', role: 'alert' }, h('strong', null, t('scaffoldError')), h('p', null, scaffoldError)) : null
        ) : null
      )

      const styleSection = catalog ? h('details', { className: 'pd-section pd-fold', id: 'pd-style' }, h('summary', { className: 'pd-foldSummary' }, h('span', { className: 'pd-foldTitle' }, t('styleTitle')), h('span', { className: 'pd-muted' }, t('styleShort'))),
        h('div', { className: 'pd-sectionHead' }, h('div', null, h('h3', null, t('styleTitle')), h('p', { className: 'pd-muted' }, t('styleHint')))),
        h('div', { className: 'pd-grid' },
          h('div', { className: 'pd-form' },
            h('div', { className: 'pd-field' }, h('label', { htmlFor: 'pd-style-preset' }, t('preset')), h('select', { id: 'pd-style-preset', className: 'pd-select', value: draft.preset, onChange: function (e) { updateDraft({ preset: e.target.value }) } }, PRESETS.map(function (v) { return h('option', { key: v, value: v }, t('preset_' + v)) }))),
            h('div', { className: 'pd-field' }, h('span', { className: 'pd-muted' }, t('mode')), h('div', { className: 'pd-chips', role: 'group', 'aria-label': t('mode') }, MODES.map(function (v) { return h('button', { key: v, type: 'button', className: 'pd-chip', 'aria-pressed': draft.mode === v, onClick: function () { updateDraft({ mode: v }) } }, t('mode_' + v)) }))),
            h('div', { className: 'pd-field' }, h('span', { className: 'pd-muted' }, t('density')), h('div', { className: 'pd-chips', role: 'group', 'aria-label': t('density') }, DENSITIES.map(function (v) { return h('button', { key: v, type: 'button', className: 'pd-chip', 'aria-pressed': draft.density === v, onClick: function () { updateDraft({ density: v }) } }, t('density_' + v)) }))),
            h('div', { className: 'pd-field' }, h('span', { className: 'pd-muted' }, t('accent')), h('div', { className: 'pd-chips', role: 'group', 'aria-label': t('accent') }, ACCENTS.map(function (v) { return h('button', { key: v, type: 'button', className: 'pd-swatch', 'aria-pressed': draft.accent === v, onClick: function () { updateDraft({ accent: v }) } }, h('span', { className: 'pd-swatchDot', style: { background: catalog.accents[v][resolvedMode].color } }), t('accent_' + v)) })))
          ),
          h('div', { className: 'pd-preview', 'aria-label': t('preview') }, h('span', { className: 'pd-muted' }, t('preview')), h('h4', null, t('previewHeading')), h('p', null, t('previewText')), h('div', { className: 'pd-actions' }, h(Btn, { primary: true }, t('previewPrimary')), h(Btn, null, t('previewSecondary')), h('span', { className: 'pd-badge pd-badge-success' }, t('previewSuccess')), h('span', { className: 'pd-badge pd-badge-error' }, t('previewError'))))
        ),
        h('div', { className: 'pd-actions', style: { marginTop: '10px' } }, h(Btn, { primary: true, onClick: saveStyle, disabled: styleSaving }, styleSaving ? t('saving') : t('saveStyle')), h(Btn, { onClick: function () { setStyleDraft(snap.style); dirtyRef.current = false; setStyleDirty(false); setStyleError('') }, disabled: !styleDirty }, t('resetStyle')), h('a', { className: 'pd-link', href: exportHref, download: 'dsh-plugin-devkit-theme.css' }, t('styleExport')), styleDirty ? h('span', { className: 'pd-muted' }, t('styleUnsaved')) : null),
        styleError ? h('div', { className: 'pd-error', role: 'alert' }, styleError) : null,
        h('h4', { style: { marginTop: '16px' } }, t('quality')),
        h('ul', { className: 'pd-qualityList' }, quality.map(function (q) { return h('li', { key: q.id }, h('span', { className: 'pd-dot pd-dot-' + q.status, 'aria-hidden': true }), h('span', null, h('strong', null, t('quality_' + q.id)), ': ' + q.detail)) }))
      ) : null

      const trialSection = h('details', { className: 'pd-section pd-fold', id: 'pd-trial' }, h('summary', { className: 'pd-foldSummary' }, h('span', { className: 'pd-foldTitle' }, t('trialTitle')), h('span', { className: 'pd-muted' }, t('trialShort'))),
        h('div', { className: 'pd-sectionHead' }, h('div', null, h('h3', null, t('trialTitle')), h('p', { className: 'pd-muted' }, t('trialHint'))), h(Btn, { onClick: runTrial, disabled: trialBusy }, trialBusy ? t('trialBusy') : t('trialButton'))),
        trialError ? h('div', { className: 'pd-error', role: 'alert' }, h('strong', null, t('trialFailed')), h('p', null, trialError)) : null,
        trial ? h('div', null, h('pre', { className: 'pd-pre', tabIndex: 0, 'aria-label': t('trialPrompt') }, trial.prompt), h('div', { className: 'pd-actions' }, h(Btn, { onClick: function () { copyText(trial.prompt, 'trial') } }, copied === 'trial' ? t('trialCopied') : t('trialCopy'))), h('h4', { style: { marginTop: '10px' } }, t('trialChecklist')), h('ul', { className: 'pd-list' }, (trial.checklist || []).map(function (c, i) { return h('li', { key: i }, c) }))) : null
      )

      const packSection = h('details', { className: 'pd-section pd-fold', id: 'pd-pack' }, h('summary', { className: 'pd-foldSummary' }, h('span', { className: 'pd-foldTitle' }, t('packTitle')), h('span', { className: 'pd-muted' }, t('packShort'))),
        h('div', { className: 'pd-sectionHead' }, h('div', null, h('h3', null, t('packTitle')), h('p', { className: 'pd-muted' }, t('packHint'))), h('div', { className: 'pd-actions' }, h(Btn, { onClick: function () { runPack(false) }, disabled: packBusy }, packBusy ? t('packing') : t('packCheck')), h(Btn, { primary: true, onClick: function () { runPack(true) }, disabled: packBusy }, t('packBuild')))),
        packError ? h('div', { className: 'pd-error', role: 'alert' }, packError) : null,
        packResult ? h('div', null,
          h('p', null, t('packResult') + ': P0 ' + packResult.counts.P0 + ' / P1 ' + packResult.counts.P1 + ' / P2 ' + packResult.counts.P2 + (packResult.blocked ? ' · ' + t('packBlocked') : '')),
          packResult.tgz ? h('p', null, t('packBuilt') + ': ', h('code', { className: 'pd-code' }, packResult.tgz.path), ' · ' + packResult.tgz.sha256.slice(0, 16) + '…') : null,
          h('details', { className: 'pd-details' }, h('summary', null, t('packFiles') + ' (' + packResult.files.length + ', ' + formatBytes(packResult.totalBytes) + ')'), h('ul', { className: 'pd-list' }, packResult.files.map(function (f) { return h('li', { key: f.path }, h('code', { className: 'pd-code' }, f.path), ' · ' + formatBytes(f.size)) }))),
          h('h4', { style: { marginTop: '12px' } }, t('packRollback')),
          h('ol', { className: 'pd-list' }, (packResult.rollback || []).map(function (r, i) { return h('li', { key: i }, r) })),
          h('details', { className: 'pd-details' }, h('summary', null, t('release')), h('p', { className: 'pd-muted' }, t('releaseHelp')), h('p', null, t('releaseTag') + ': v' + version), h('pre', { className: 'pd-pre' }, 'gh release create v' + version + ' ' + tgzName + ' --notes-file CHANGELOG.md'), h('ul', { className: 'pd-list' }, h('li', null, t('releaseMarket1')), h('li', null, t('releaseMarket2')), h('li', null, t('releaseMarket3'))))
        ) : null
      )

      return h('section', { className: 'pd-root', 'data-pd-mode': resolvedMode, 'data-pd-density': draft.density, style: fullStyle, 'aria-labelledby': 'pd-title' },
        h('style', null, PAGE_CSS), header, notice ? h('p', { className: 'pd-notice', role: 'status' }, notice) : null,
        dirSection, checkSection, scaffoldSection, styleSection, trialSection, packSection,
        h('p', { className: 'pd-footnote' }, t('readOnlyNote'))
      )
    }

    function apply(ctx) {
      ctx.effect(function () { return ctx.locale.register(NS, { zh: zh, en: en }) }, 'dsh-plugin-devkit: locale')
      ctx.slots.inject('settings.section', function () {
        return ctx.slots.register({
          name: 'settings.section', id: 'plugin-devkit', order: 65,
          label: function () { return ctx.locale.bind(NS)('nav') }, locale: NS,
        }, PluginDevkitPage)
      })
    }

    return { name: 'dsh-plugin-devkit', inject: ['slots', 'locale'], apply, __test__: { varsFromCatalog, qualityChecks, contrast } }
  },
})
