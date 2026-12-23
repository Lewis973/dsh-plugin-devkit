# DSH 插件开发助手（dsh-plugin-dev）

写、改、审查、安装、调试、打包、清理或发布 DeepSeek Harness（DSH）插件 / bundle 时先读这个 skill。它教其他会话做插件的**前端 + 后端**，并给出可直接调用的工具。API 细节以 `dsh-doc` 的 reference 为准（用 skill 工具加载 dsh-doc 后按文件名读）。

## 可直接调用的 5 个工具（不用设置页）

- `plugin_check`：只读体检 manifest / bundle patch / exports / engines.dsh / dsh.client / locale / icon / README / 测试，返回 P0/P1/P2 + 文件路径 + 修复建议 + 重复文件提示。
- `plugin_scaffold`：新建仅宿主 / 带界面 / 完整 / 配置模板，填包名、目录、显示名；不覆盖已有文件；可选 style（system / minimal / claude / ins）。
- `plugin_pack`：打包检查 + 可回退步骤；`build:true` 生成 `.tgz`。
- `plugin_trial`：生成 virtual_dsh 试装 prompt + checklist。
- `plugin_clean`：只清自己插件的废文件；默认 dry-run，`confirm:true` 才移入 trash，可回退；不碰其他插件。

## 教其他会话写 DSH 插件（前端 + 后端）

- **前端（用户看得见）**：读 dsh-doc 的 `ui-plugin.md` + `practices.md`。用官方 `ctx.slots`、宿主 React 和 `--dsw-*` theme tokens，用 `ctx.locale` 做文案；不 import 内部 UI 包。
  - 语言：可见文案用用户能看懂的语言（默认中文），不堆英文术语，必要才括号解释。
  - 只留核心：默认显示当前插件 → 检查结果 → 主操作；新建/风格/试装/打包等次要入口折叠，点击再展开。
  - 排版：一行 ≤65 字，留白 4/8，一个区域一个主按钮，不全屏卡片，不渐变文字，不用小标签眉题；明暗都看；质量自检看对比度、焦点、点击区、窄屏、空/错态、减少动效。
  - 灵感可来自任何优质开源设计（anthropics/skills、emilkowalski/skills、pbakaus/impeccable、Nutlope/hallmark 等），吸收原则、注明来源，不照抄。
- **改 UI 前先读 [`references/ui-design.md`](references/ui-design.md)**：设置页、插件使用页（如自学出题）及任何 client 界面的修改/调优都照它执行。硬规则：宿主 `--dsw-alias-*` token、slot 内 React（不要 iframe / 不 import 宿主 Client 包）、`:focus-visible`、`aria-label` / `aria-live`、`prefers-reduced-motion`、375/1280 与明暗都看；设置页有保存/失败/草稿态，使用页有进度/空/错误/恢复。`plugin_check` 对 client 插件会报 `ui-*` 静态提示，逐条确认。
- **后端（用户看不见）**：读 `plugin-development.md`、`host-plugin.md`、`tool-design.md`、`configuration.md`、`verification.md`。用 Host 工具/Config/Service 的官方 API（`cordis_inspect` 当可用）；注册绑在 `ctx.effect`，可选服务用 `ctx.inject`，不要顶层 await。
- **类型选择**：Host-only / Client UI / 完整 bundle / 配置型 bundle；先 `plugin_scaffold` 建脚手架，再 `plugin_check` → `node --test` → virtual_dsh (`plugin_trial`) → `plugin_pack`。

## 精简与合并（写任何插件都照做）

- 相似的东西合并：能一个模块就不拆两个；重复的 skill / 工具 / 代码 / 文件合成一处，单一来源。
- 写完后删除自己插件的冗余和废文件；只清自己插件目录，不碰别的插件；清理前 dry-run，删后给出可回退的 trash 路径（`plugin_clean`）。
- 少写说明，多留白；别为假想需求加抽象、选项、包装。
- GitHub 上所有优质开源内容都可以参考（dsh-doc、anthropics/skills、mattpocock/skills、obra/superpowers 等）；不要固执在一个地方，注明来源，不照抄。

## 最后一步：发布（自动做）

- 插件验证完后，最后一步自动：更新版本 / CHANGELOG → 提交 GitHub → 建 Release 并附上 tgz（tag 与 `package.json` 版本一致）→ 向 DSH 插件市场提交收录 PR（`data/plugins/<owner>__<repo>.yml`，写对 url/name/category/en 描述/tarball）。
- 这些规则既要教其他会话，也要自己照做（dogfood）。

## 读哪份 dsh-doc 参考

- 安装/调试 `references/plugin-development.md`；manifest/Host API `references/host-plugin.md`；UI `references/ui-plugin.md`；版本 `references/dsh-version.md`；工具 `references/tool-design.md`；配置 `references/configuration.md`；验证 `references/verification.md`。
- 还有 `user-actions.md`、`compositions.md`、`upgrading.md`、`artwork.md`、`locate-docs.md`、`packages.md`、`practices.md`。

## 常见坑

- 不要手改 profile 的 package.json / cordis.patch.yml：用 `plugin_manager` 的 `install_bundle`。
- `engines.dsh` 用当前运行版本作下界并带 prerelease，例如 `^0.3.0-rc.2`。
- 有 `dsh.client` 才加 `client.js` 和 `exports["./client"]`；`dsh.client.platform` 为 web。
- locale 要 `meta.title` / `meta.description`；icon 在 `exports["./icon"]`；`files` 包含运行必需文件。
- 改行为就 `node --test`，再在虚拟 DSH 里确认 problems 为空。

## 检查清单

- [ ] plugin_scaffold 建好（或已有独立目录）
- [ ] 前后端按上述规则写，文案中文、核心优先、精简合并
- [ ] 改 UI 前读过 `references/ui-design.md`；client 插件的 `ui-*` 提示已确认；375/1280、明暗、键盘焦点、空/载/错态、减少动效都验过
- [ ] `node --test` 通过；`plugin_check` 无 P0/P1
- [ ] 虚拟 DSH `problems: []`
- [ ] `plugin_pack` 检查 + tgz；`plugin_clean` 清完只动自己
- [ ] 最后一步：GitHub 提交 + Release tgz + 插件市场条目录入
