# dsh-plugin-devkit — DSH 插件开发助手

> 0.2.3：Host 检查/脚手架/打包/试装 API + Client 插件开发工作台 + 界面风格设置。

只在**写 DSH 插件**时才有用的东西放这里。DSH 通用体验（Skill 路由、全局约束提醒、答案先行、设置页折叠、侧栏置顶、会话删除、模型渠道合并、HarnessMM）留在 `dsh-ux-boost`，不迁走、不复制、不修改。

## 与 ux-boost 的边界

审查过 ux-boost 1.2.3 的 35 个文件与全部功能，确认没有「只在写 DSH 插件时才有用」的可迁移模块。本插件**没有**注册 `skill_find`、没有复制设置页折叠/置顶/删除/模型合并/约束提醒/答案先行/HarnessMM，没有改 ux-boost 的文件。两边各自使用自己的存储命名空间：本插件只写 `$DSH_HOME/storages/dsh-plugin-devkit/`，不动 ux-boost 的 `settings.json`。

## 现在有什么

### 后端（Host）

- **`dsh-plugin-dev` skill**（`skills/dsh-plugin-dev/SKILL.md`）：带 `whenToUse`、触发词和 `metadata.triggers`，供 ux-boost 的 Skill 路由发现；写流程、dsh-doc 参考速查、常见坑、验证/打包清单。
- **`plugin_check` 只读工具**：检查一个目录的 `package.json`、`dsh.bundle.patch`、`cordis.patch.yml`、`exports`、`engines.dsh`、`dsh.client`、`locale`、`icon`、`README`、测试；输出 P0/P1/P2、文件路径、问题与修复建议，不修改任何文件。省略 `path` 时检查当前会话工作目录。
- **四种脚手架**（`lib/scaffold.mjs`）：`host`（Host-only）、`client`（Client UI）、`bundle`（完整 bundle）、`config`（配置型 bundle / MCP）。创建前表单询问包名、目录、显示名；独占写入（`wx`），目录非空直接拒绝，不覆盖已有文件。
- **打包检查**（`lib/pack.mjs`）：版本号、manifest、README、CHANGELOG、npm pack/tgz 文件清单；可用纯 Node 的 USTAR+gzip 生成 `.tgz` 并给出可回退步骤。
- **虚拟 DSH 试装指引**：生成可直接交给 Agent 的 `virtual_dsh` 试装 prompt 与验收 checklist，不直接改用户 profile。
- **界面风格目录**（`lib/style.mjs`）：4 套预设、模式、密度、强调色；对比度质量自检；导出 `theme.css`。
- **状态 API**：8 条 `/api/dsh-plugin-devkit/*` 路由，供 Client 工作台读写；状态保存在插件自己的 `state.json`。

### 前端（Client）

通过官方 `settings.section` slot 注册「插件开发」设置分区（id `plugin-devkit`，order 65）。使用宿主 React 与 `ctx.slots` / `ctx.locale`；不 import 任何 DSH Client 包，样式使用 `--dsw-alias-*` token 与插件局部变量。

- 当前插件名称/版本、Host/Client 类型、兼容状态、加载状态、最近一次检查时间。
- plugin_check 结果 P0/P1/P2、文件路径、问题、修复建议、重新检查；加载/空/错误/成功态覆盖。
- 新建插件表单（类型/包名/目录/显示名）。
- 「界面风格」：预设（跟随系统 / 极简 / Claude 风 / Ins 风）、浅/深/跟随系统、密度、强调色、实时预览、保存到插件自己的设置。预设参考了 anthropics/skills 的 frontend-design、brand-guidelines、theme-factory 以及 emilkowalski/skills、pbakaus/impeccable、Nutlope/hallmark 的方向（Claude 暖白 #faf9f5、深墨 #141413、灰 #e8e6dc / 强调橙 #d97757；Ins 当 moodboard；极简靠层级、留白、少颜色）。未照抄为模板。
- 界面质量自检：对比度（数值）、键盘焦点、点击区域、窄屏布局、空态/错误态、减少动效。
- 虚拟 DSH 试装指引、打包检查/生成 tgz、可回退步骤、发布与市场收录 checklist。

## 目录结构

```
dsh-plugin-devkit/
  package.json              v0.2.0；dsh.bundle.patch + dsh.client + ./client export
  cordis.patch.yml          insert: id dsh-plugin-devkit / name dsh-plugin-devkit
  index.js                  Host：skill 注册、plugin_check、API
  client.js                 Client：settings.section -> 插件开发工作台
  lib/
    check.mjs               plugin_check / SemVer / 轻量 patch 行解析
    files.mjs               files 通配与 pack 文件选择
    style.mjs               预设目录、CSS 变量、对比度自检
    scaffold.mjs            四种模板与独占写入
    pack.mjs                打包检查 + USTAR/gzip tgz
    devkit.mjs              Host 状态、快照、行动 facade
    api.mjs                 /api/dsh-plugin-devkit/* 路由
  skills/dsh-plugin-dev/SKILL.md
  locale/zh.json / en.json
  icon.svg
  README.md
  CHANGELOG.md
  test.mjs                  node --test
```

## 安装

用 `plugin_manager` 的 `action: install_bundle`，target 传本目录绝对路径（或打好的 tgz）。不要手改 profile 的 `package.json / cordis.patch.yml`。兼容：`engines.dsh: ^0.3.0-rc.2`。安装后进入 设置 → 插件开发。

## 存储

- `$DSH_HOME/storages/dsh-plugin-devkit/state.json`（`DSH_HOME` 可由环境覆盖）：保存 `projectDir`、`style`、`lastCheck`。
- `.../packs/<name>-<version>.tgz`：打包生成物。
- 不写 `cordis.patch.yml`，不改 DSH 全局主题；风格 CSS 只应用在页面/生成模板的局部作用域。

## API（Host ↔ Client）

| Path | Method | 作用 |
| --- | --- | --- |
| `/api/dsh-plugin-devkit/state` | GET | 快照：runtimeVersion、self、projectDir、style、styleQuality、styleCatalog、lastCheck、target（summary/counts/load） |
| `/api/dsh-plugin-devkit/check` | POST `{dir}` | 运行 plugin_check，写 lastCheck/projectDir |
| `/api/dsh-plugin-devkit/project` | POST `{dir}` | 切换当前插件目录 |
| `/api/dsh-plugin-devkit/style` | POST `{style}` | 保存风格（归一化 + 质量自检） |
| `/api/dsh-plugin-devkit/scaffold` | POST `{type, packageName, dir, displayName}` | 创建模板并首次检查 |
| `/api/dsh-plugin-devkit/pack` | POST `{dir, build}` | 打包检查；build=true 时生成 tgz |
| `/api/dsh-plugin-devkit/trial` | POST `{dir}` | 生成 virtual_dsh 试装 prompt + checklist |
| `/api/dsh-plugin-devkit/style.css` | GET | 导出当前风格 `theme.css`（download） |

## plugin_check 输出

`{ ok, clean, checkedAt, path, runtimeVersion, summary, counts: {P0,P1,P2}, issues: [{severity,code,path,message,fix}], passed }`。

- P0：目录不存在、`package.json` 缺失/非法、name/version 无效、`dsh.bundle.patch` 缺失或文件/行缺失、exports 入口缺失、engines.dsh 不兼容、有 dsh.client 却无 `./client` 等阻断项。
- P1：`engines.dsh` 未声明、`type: module`、locale/icon/README/测试缺口、`files` 未包含运行文件、缺 `name` export。
- P2：description、readme 安装/使用段、CHANGELOG、`scripts.test`、`files` 未声明等建议。

检查是静态只读扫描，不执行代码、不替改文件，也不等于真实加载结果（真实加载看虚拟 DSH 的 problems/logs）。

## 写在插件里的界面约定

这些不是一次性改进，而是随插件分发的规则：

- 可见文案用用户能看懂的中文，不堆英文术语；Host / Client 也换成「宿主 / 界面」。
- 设置页默认只留核心：当前插件、检查结果、重新检查；新建 / 界面风格 / 试装 / 打包折叠，点击展开。
- 少说明、留白 4/8、一个区域一个主按钮；明暗主题都看；质量自检覆盖对比度、焦点、点击区、窄屏、空/错态、减少动效。
- 完整约定见 [skills/dsh-plugin-dev/references/ui-guidelines.md](skills/dsh-plugin-dev/references/ui-guidelines.md)；参考 GitHub Primer Navigation「clarity and simplicity」，未照抄。

## 验证

- `npm test`（项目 scripts.test = node --test test.mjs）：涵盖 plugin_check 的明显缺失、SemVer、脚手架四种类型与不覆盖、打包/tgz、风格对比度、API 路由、前后端数据形状。
- 本仓库 `plugin_check` 应 `clean: true`。
- 虚拟 DSH：`virtual_dsh action=start package=<tgz 或目录>` → logs 无 problems / slot crash → 设置 → 插件开发 → 重新检查 → 新建插件 / 保存风格 / 试装 / 打包 → stop。
- 未在本机浏览器运行时：页面操作与截图由虚拟 DSH 验证记录为准。

## 未做 / 限制 / 风险

- `plugin_check` 的 YAML 解析是轻量行扫描（只为 `- insert: - id: ... name: ...` 常见格式），不是完整 YAML 解析器；复杂 `!!js` / 锚点请以真实加载结果为准。
- 打包是纯 Node 的 USTAR+gzip（`package/` 前缀，基于 `package.json files`），不执行 npm lifecycle scripts，也不完全等同 npm pack 的忽略规则；需要正式发布时仍可用 npm/pnpm。
- 虚拟 DSH 试装只生成指引（Agent 调 `virtual_dsh` 完成），不会代你启动或改用户 profile。
- 发布助手只给 GitHub Release 示例命令和市场收录 checklist，不调用 GitHub API / 不实际发版。
- 界面质量自检的对比度用预设 hex 计算；`跟随系统` 预设用宿主 `--dsw-alias-*` token 时由 DSH 主题负责。
- 依赖：无新增第三方依赖；只用 Node 内置、宿主 React 与 DSH 官方 API。
