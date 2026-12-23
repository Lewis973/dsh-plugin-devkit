# dsh-plugin-devkit — DSH 插件开发助手（Host-only）

v0.3.2 · 不装设置页。任何会话可以直接加载这个 skill、调用 5 个工具。

## 能做什么

- **教**：`dsh-plugin-dev` skill 教其他会话从设计、前端、后端、验证到发布怎么做 DSH 插件；也说明何时读 dsh-doc 的哪份 reference。
- **UI 规范**：`skills/dsh-plugin-dev/references/ui-design.md` 约束 DSH 插件的设置页与使用页（如自学出题）修改、调优；`plugin_check` 对 client 插件给出 `ui-*` 静态提示。
- **检查**：`plugin_check` 只读体检，返回 P0/P1/P2、文件路径、修复建议、重复文件提示。
- **新建**：`plugin_scaffold` 生成仅宿主 / 带界面 / 完整 / 配置模板，不覆盖已有文件。
- **打包**：`plugin_pack` 检查 manifest/README/CHANGELOG/文件清单，可生成 tgz + 回退步骤。
- **试装**：`plugin_trial` 生成虚拟 DSH 试装 prompt + 验收 checklist。
- **清理**：`plugin_clean` 只清自己插件的垃圾与重复提示；默认 dry-run，confirm 后才移入 trash，可回退。

## 安装

`plugin_manager action=install_bundle target=<本目录或 tgz>`。装后任何会话都能用，不需要设置页。兼容 `engines.dsh: ^0.3.0-rc.2`。

## 写入其他插件时照做的规则

- 前端：用官方 `ctx.slots` / 宿主 React / `--dsw-*` tokens / `ctx.locale`；中文可懂、核心优先、次要入口折叠、少说明、留白 4/8、一个主按钮。
- UI：改设置页/使用页前读 `skills/dsh-plugin-dev/references/ui-design.md`；用宿主 token、slot 内 React、键盘焦点与 ARIA、减少动效、375/1280 明暗与空/载/错态；`plugin_check` 的 `ui-*` 提示逐条确认。
- 后端：用 Host 工具/Config/Service 官方 API，注册绑在 `ctx.effect`，可选服务用 `ctx.inject`，不要顶层 await。
- 合并精简：相似 skill/工具/代码/文件合并为一处；删冗余废文件；只清自己插件。参考 GitHub 上任意优质开源内容（anthropics/skills、mattpocock/skills、obra/superpowers 等），注明来源、不照抄。

## 使用

在会话里直接加载 `dsh-plugin-dev` skill，或调用任一工具；不需要打开任何设置页。

## 最后一步（自动做）

验证完 → 更新版本/CHANGELOG → 提交 GitHub → 建 Release 并附 tgz → 提插件市场 PR（`data/plugins/<owner>__<repo>.yml`）。这一步也写进了 skill，教别人照做。

## 验证

`node --test test.mjs`；本仓库 `plugin_check` clean；在虚拟 DSH 按 `plugin_trial` 的 checklist 跑一遍。

## 边界

只做 DSH 插件开发专用能力；不改 ux-boost、不复制通用 UX、不注册 skill_find；只写自己插件/clean 自己的文件；无第三方依赖。
