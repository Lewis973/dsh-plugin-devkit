# dsh-plugin-devkit — DSH 插件开发助手

v0.2.4 · Host + Client。写 DSH 插件时的工具包。

## 功能

- **`dsh-plugin-dev` skill**：whenToUse + 触发词，含 dsh-doc 参考速查、工作流、常见坑和界面文案规范。
- **`plugin_check` 只读工具**：检查 manifest、bundle patch、exports、engines.dsh、dsh.client、locale、icon、README、测试，返回 P0/P1/P2 + 文件路径 + 修复建议。
- **设置 → 插件开发**：中文精简工作台，默认显示当前插件、检查结果、重新检查；新建插件、界面风格、试装、打包折叠入口，点击展开。
- **四种脚手架**：仅宿主、带界面的插件、完整模板、配置模板；询问包名/目录/显示名，不覆盖已有文件。
- **打包与试装**：打包检查、可回退步骤、纯 Node 生成 tgz；生成 virtual_dsh 试装 prompt + checklist。
- **界面风格**：4 预设、深浅、密度、强调色、实时预览；只改本插件界面，不改 DSH 全局主题。

## 安装与使用

`plugin_manager action=install_bundle target=<本目录或 tgz>`。兼容 `engines.dsh: ^0.3.0-rc.2`。装后到 设置 → 插件开发。

## 验证

`node --test test.mjs`（15 项）；本仓库 `plugin_check` 应为 clean（P0/P1/P2 0）；虚拟 DSH 加载 problems 为空、设置页可打开。

## 边界与限制

只做 DSH 插件开发专用能力；不复制 ux-boost 的通用功能，不注册 skill_find，不改 ux-boost。状态只写 `$DSH_HOME/storages/dsh-plugin-devkit/`。plugin_check 是静态轻量扫描（不是完整 YAML/真实加载）；tgz 用纯 Node USTAR+gzip，不跑 npm lifecycle；试装仅生成指令；发布仅给 checklist。无第三方依赖。
