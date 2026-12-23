# Changelog

## 0.3.3

- 清理旧验证截图；README 工具列表改指向 SKILL，SKILL 的 UI 摘要只留 references 链接。
- check/scaffold 共用 NAME_RE 单一来源；package files 去掉 test.mjs。

## 0.3.2

- 新增 `skills/dsh-plugin-dev/references/ui-design.md`：DSH 设置页 / 插件使用页（含自学出题场景）UI 规范，整合 DSH 官方、Vercel web-design-guidelines、Anthropic frontend-design、ui-ux-pro-max 与设计工坊规则。
- SKILL 与触发词加入 UI 规范入口；plugin_trial 提示改 UI 时按规范验收。
- plugin_check 为 client 插件新增低误报 `ui-*` 提示（transition: all、缺 reduced-motion、焦点、iframe、直接 import 宿主 UI 包）。
- 补测试；版本 0.3.2。
## 0.3.1

- plugin_check 新增未引用文件 P2 提示；plugin_clean 文本列出垃圾/重复/未引用与可回退 trash；补测试。
## 0.3.0

- 去设置页：删 client.js、devkit/API/state，纯 Host-only，其他会话可直接调用。
- 新工具 plugin_scaffold / plugin_pack / plugin_trial / plugin_clean；plugin_check 增加重复文件提示。
- SKILL 教其他会话做插件前后端、GitHub 优质内容任意参考、最后一步自动提交 GitHub+市场、完稿只清自己插件废文件。
- 合并: style→scaffold, pack→check；lib 仅 2 个模块。

## 0.2.4

- 合并同类：lib/files.mjs → lib/check.mjs，lib/api.mjs → lib/devkit.mjs，ui-guidelines.md → SKILL.md；模块与重复说明更少。

## 0.2.3

- 设置页中文可懂、核心优先：默认只有当前插件/检查结果/重新检查，其余入口折叠；删冗长说明、补清晰排版。
- 把界面文案与精简规范写进插件：dsh-plugin-dev/references/ui-guidelines.md、SKILL、脚手架 README、界面质量自检；参考 GitHub Primer Navigation。

## 0.2.2

- 修复「跟随系统」预设与 DSH 设置面板背景割裂：根背景改为透明，surface 继承设置弹层 `--dsw-alias-bg-layer-2`（不再把 `--dsw-alias-bg-base` 的深色块画进弹窗内）。

## 0.2.1

- 优化：主题导出按当前未保存草稿生成 theme.css；新增长页目录与锚点；质量自检与边界对比度修正沿用 0.2.0 收尾。

## 0.2.0

- 新增 Client「插件开发」设置分区：状态摘要、plugin_check 结果、新建插件、界面风格实时预览与质量自检、虚拟 DSH 试装指引、打包与发布清单。
- 新增 Host 工作台 API 与插件自有 state.json 存储（只写 storages/dsh-plugin-devkit）。
- 新增只读 plugin_check 工具与 lib/check.mjs（manifest / bundle patch / exports / engines.dsh / dsh.client / locale / icon / README / 测试）。
- 新增 Host-only、Client UI、完整 bundle、配置型 bundle 四种脚手架（独占写入，不覆盖已有文件）。
- 新增 lib/pack.mjs 打包检查与纯 Node tgz 生成、lib/style.mjs 风格目录与对比度自检。
- 强化 dsh-plugin-dev skill 的 whenToUse / 触发词与校验、打包流程。
- 根据 UI/UX 审查修正：界面质量自检按色板实测正文/边界/强调对比度（border 提到 ≥3:1），system 预设不再冒充全量通过；试装错误就地显示、保存提示更正、补齐焦点/链接点击区/aria。

## 0.1.0

- 第一步：最小可安装骨架 + dsh-plugin-dev skill。
