# DSH 插件开发助手（dsh-plugin-dev）

写、改、审查、安装、调试、打包或发布 DeepSeek Harness（DSH）插件 / bundle 时先读这个 skill。它给流程、入口和检查清单；API 细节以 `dsh-doc` 的 reference 为准（用 skill 工具加载 dsh-doc 后按文件名读）。

## 什么时候读 dsh-doc 的哪份 reference

- 安装 / 调试流程、plugin_manager → `references/plugin-development.md`
- package.json 的 dsh manifest、bundle patch、locale、icon → `references/host-plugin.md`
- Web UI（slots、React 组件、client manifest）→ `references/ui-plugin.md`
- engines.dsh 版本范围 → `references/dsh-version.md`
- 写工具 / 工具 schema → `references/tool-design.md`
- 配置与凭据、configEditor → `references/configuration.md`
- 验证页面 / 面板 → `references/verification.md`
- 用户操作与 Agent 工具共用入口 → `references/user-actions.md`
- 改 agent preset → `references/compositions.md`
- 升级 / 兼容 → `references/upgrading.md`
- 图标 / 素材 → `references/artwork.md`
- 找安装版本的源码与文档 → `references/locate-docs.md`
- @deepseek-ai 包清单 → `references/packages.md`
- 扩展点怎么选 → `references/practices.md`
- 设置页/界面文案与精简 → `references/ui-guidelines.md`

## 工作流

1. 先读 dsh-doc 的 plugin-development / host-plugin / ui-plugin 和当前 DSH API（cordis_inspect）。
2. 选类型：Host-only、Client UI、完整 bundle、配置型 bundle（纯 cordis.patch.yml，无 Host/Client 入口）。
3. 写代码并做最小测试（node --test）。
4. 调 `plugin_check` 工具（只读）：检查当前目录的 manifest、bundle patch、exports、engines.dsh、dsh.client、locale、icon、README、测试，按 P0/P1/P2 返回文件路径与修复建议。
5. 用虚拟 DSH（virtual_dsh）或隔离 profile 试装：看 logs、problems 为空、设置页可打开；不要改用户 profile。
6. 打包前看版本号、npm pack/tgz 文件清单、manifest、README、changelog，并保留旧 tgz 以便回退。

也可以打开 设置 → 插件开发（本插件的工作台）：状态摘要、plugin_check 结果、新建插件、界面风格、虚拟 DSH 试装指引、打包与发布。

## 选类型

1. **Host-only**：dsh.bundle.patch + index.js（export const name、export function apply(ctx, config)）。没有 UI。
2. **Client UI**：再加 dsh.client（platform: "web"、inject）+ client.js（exports 里加 ./client）。
3. **完整 bundle**：Host + Client + locale/zh.json / locale/en.json + icon.svg + README（可选 docs）。
4. **配置型 bundle**：只有 dsh.bundle.patch + cordis.patch.yml + locale + icon + README，例如给 @deepseek-ai/dsh-mcp-client 填配置。

## 关键约束与常见坑

- 不要手写 profile 的 package.json / cordis.patch.yml；用 plugin_manager 的 action: install_bundle，target 传绝对路径的包目录（或 tgz）。
- engines.dsh 用当前运行版本作下界并带 prerelease 后缀，例如 "^0.3.0-rc.2"；空 / 非法 / workspace: 会拒绝所有版本。
- 注册要绑在 context 生命周期上：ctx.effect(() => dispose)；可选层用 ctx.inject(['service'], child => ...)。不要在 apply 顶层 await 服务。
- Host 入口：export const name / apply(ctx, config)。Client 入口：exports["./client"] → client.js，dsh.client.platform 为 web。
- Client 只能用宿主 React 与 ctx.slots；不要 require @deepseek-ai/dsh-client-ui-primitives 或任何 Harness Client 包。样式只用 --dsw-alias-* 主题 token，不要改 DSH 全局主题。
- Client 文本走 ctx.locale；slot 注册用 ctx.slots.inject(slot, () => ctx.slots.register(...))。
- cordis.patch.yml 的 insert 行要有 id；非配置型 bundle 的 name 要和 package name 一致。
- locale/zh.json 与 locale/en.json 要有 meta.title / meta.description；icon 用 icon.svg 且在 exports["./icon"]。
- package.json files 要包含 index.js / client.js / cordis.patch.yml / locale / icon.svg / README.md 等运行必需文件。
- 改行为就测：node --test + 用 module hook 打桩宿主依赖；再在虚拟 DSH 里验证。
- 打包检查（本插件工作台）：检查 version、npm pack/tgz 文件清单、manifest、README、CHANGELOG，并给出可回退步骤。

## 界面文案与精简（写进插件本身）

- 设置页/插件页面用用户能看懂的语言，默认中文；不堆英文术语，必要英文加中文解释。
- 默认只留核心（当前插件、检查结果、主操作）；新建/风格/试装/打包等入口折叠，点击再展开。
- 删冗长说明，正文一行 ≤65 字，留白 4/8，一个区域一个主按钮，不堆卡片。
- 明暗主题各看一遍；质量自检看对比度、焦点、点击区、窄屏、空/错态、减少动效。
- 参考 GitHub Primer Navigation「clarity and simplicity」，不照抄。

## 检查清单

- [ ] 独立目录，不放进别的插件目录里
- [ ] package.json：name / version / type: module / exports / files / dsh.bundle.patch / engines.dsh
- [ ] cordis.patch.yml insert id 与 name 对得上
- [ ] index.js 导出 name / apply(ctx, config)
- [ ] 有 UI 才加 dsh.client 与 client.js（./client export）
- [ ] locale/zh.json、locale/en.json 的 meta.title / meta.description
- [ ] icon.svg
- [ ] README：做什么、怎么装、配置、限制
- [ ] 测试通过；plugin_check 无 P0；虚拟 DSH 加载 problems:[]，skill / 工具确实出现
- [ ] 用 plugin_manager 安装，不直接改 profile 文件
