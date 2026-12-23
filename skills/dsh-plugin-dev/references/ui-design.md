# DSH 插件 UI 规范：设置页与使用页

改 DSH 插件的界面（尤其是设置页、像“自学出题”这样的插件使用页）前，先读本文件；它约束修改与调优，不替代 `dsh-doc` 的 API 参考。优先级：用户明确要求 → DSH 宿主规范 → 插件已有设计系统 → 本清单。只面向 DSH，不追求跨 agent 通用。

同时读 `dsh-doc` 的 `references/ui-plugin.md`、`references/practices.md`（UI 段）、`references/verification.md`。

## 0. 改之前先定三件事

- 用一句话写清：谁在什么场景用、这一页只完成什么、什么算完成。设置页是“改对配置并知道已生效”；使用页是“完成主任务并拿到结果”。
- 列出主流程的状态：空闲 / 提交中 / 加载中 / 成功 / 空 / 部分成功 / 失败；设置页还要有 干净 / 已修改 / 保存中 / 已保存 / 保存失败。
- 找同类的宿主页面（设置页参考插件管理；使用页参考已有插件面板），沿用它的 token、字号、间距与行模式。先查 `cordis_inspect` 的 Theme 与 slots；不要在插件里另造一套主题。

## 1. 硬约束（DSH 内必须满足）

- 用 React 在 slot 内渲染，不用 iframe 承载整页：iframe 拿不到宿主主题、明暗切换与 `ctx.locale`。
- 样式只用 `--dsw-alias-*` 等宿主主题 token；字面色只用于 artwork。`style` 预设默认用 `system`，其他预设仅在用户明确选择时使用，并仍要检查宿主明暗。
- 不要 import `@deepseek-ai/dsh-client-ui-primitives` 等宿主 Client 包；可参考其行为与标记，用自己的前缀重写。
- 正文 ≥12px；正文对比度 ≥4.5:1，大字号文字与图标 ≥3:1；颜色不是唯一的信息载体。
- 控件用语义元素（`button` / `a` / `label`）；图标按钮要有 `aria-label`；装饰图标 `aria-hidden`；表单控件要有可点击的 label。
- 键盘可到达；有可见的 `:focus-visible`；不要 `outline: none` 却不给替代焦点样式；焦点不被 sticky 头部遮住；点击目标至少 32px。
- 异步结果（toast、校验、完成）用 `aria-live`；加载与错误有文字，不只转圈或变色。
- 动效只在有意义时用：150–250ms、ease-out、只动 `transform` / `opacity`，不要 `transition: all`；尊重 `prefers-reduced-motion`，装饰性循环在减少动效时停止。
- 375px 与 1280px 宽度下主操作可达、页面不横向滚动；长文本会换行或截断；空、加载、错误、部分成功都有界面。

## 2. 视觉、排版与布局（来自设计工坊的 UI 规范）

- 一个区域一个主按钮（实心）；其余描边或文字样式。次要信息用更轻的颜色，不靠缩到不可读。
- 间距用 4/8 基数，同级用 flex/grid 的 `gap`；同类元素的边、基线、内边距一致。
- 最多两种字体；固定字号阶梯；正文行高 1.6–1.75，标题 1.25–1.35；一行约 ≤65–80 字符；数字列用 `tabular-nums`。
- 内容决定容器高度；异步内容预留高度；不要每块都套同样的圆角卡片、边框和阴影。
- 编号、分隔线、eyebrow 必须携带信息；不是真序列就不要编号。不要渐变文字、emoji 小标题、满屏居中。
- 主题参考设计工坊的做法：一套主题 = 成对 token、明暗同名变量；不要照搬 PPT 的装饰风到插件页面。

## 3. 设置页

- 按用户任务分组，不做配置项堆砌；高级选项渐进展开。每个控件要有 label，placeholder 只作例子，不替代 label。
- 显示当前生效值与作用范围；“重置”说明重置什么；破坏性操作要确认或可撤销。
- 一个主保存动作。显式保存：请求开始后禁用提交并显示保存中；失败保留草稿、错误就地显示并把焦点放到第一个错误。自动保存：始终显示“未保存 / 保存中 / 已保存 / 保存失败”。
- 有未保存更改时离开要提醒。不要请求还没开始就提前禁用按钮，也不要在同一 tick 重复提交。
- 禁用状态要说明原因与下一步。输入要设合适的 `type` / `name` / `autocomplete`，不要阻止粘贴。

## 4. 插件使用页（例：自学出题）

- 把主任务放在第一屏；当前配置、主操作、结果/预览的关系清楚。例：出卷页先让用户选科目、章节/难度/卷数，再生成、预览、导出。
- 长任务显示阶段与进度：能测量就显示确定进度，否则用不确定进度；写清当前阶段与下一步，不要伪造百分比。
- 支持续跑就显式显示可继续；禁止重复启动；失败保留输入与已完成部分，提供重试。
- 空状态告诉用户下一步做什么（如“先导入科目”），不要只写“暂无数据”。预览/导出在未就绪时禁用并说明原因；部分成功也要展示。
- 长文、公式、表格、代码在自己的容器内滚动/换行，撑宽页面不可接受；窄屏把次要信息收起或换行。
- 一个动作在整条流程里同名：按钮“生成新题卷”→ 状态“正在生成新题卷”→ 结果“已生成”。状态、进度与结果都要有可读文字。

## 5. 文案与错误

- 用用户能懂的中文、主动语态；按钮说结果（“保存设置”“生成新题卷”），不说“提交”。
- 错误说清“发生了什么 + 下一步怎么办”；不道歉、不模糊；空状态给行动。
- 日期、数字用 `Intl.DateTimeFormat` / `Intl.NumberFormat`；可见文案走 `ctx.locale`。

## 6. 反模板 / slop 清单（看到就删或收敛）

- 多层 glow / 渐变文字 / 玻璃 / 边框 / 阴影做同一件装饰；所有块同一圆角大阴影。
- 重复的图标-标题-描述卡片、嵌套圆角容器、没有信息的 eyebrow / pill / 分隔线。
- 假数据、假指标、假证明；无意义的装饰动效；每段都 fade-and-slide。
- 标题只有一个词被斜体/加粗/变色；全大写标签；居中长段落；emoji 当小标题。

## 7. 交付前验证（有证据再说完工）

- 运行 `plugin_check`：P0/P1 必须为 0；P2 的 `ui-*` 提示逐条确认。
- 跑 `node --test`，再用 `plugin_trial` 在虚拟 DSH 试装；看 problems 为空、无 slot crash。
- 375px 与 1280px 各看一次：主操作可达、无横向滚动、无截断；明暗各看一次。
- 看最长真实文本、空态、加载、失败、部分成功；键盘 Tab 走一遍并看焦点；开启 reduced-motion。
- 设置页走一次保存成功/失败/重置/未保存离开；使用页走一次主流程、长任务进度、失败重试与导出。
- 记录实际看到的截图/结果；没跑的检查写“未验证”，不要写成通过。

## 8. 来源

- DSH 官方：`dsh-doc` → `references/practices.md`（UI）、`references/ui-plugin.md`、`references/verification.md`。
- Vercel Labs `agent-skills` 的 `web-design-guidelines`（v1.1.0）与其 Web Interface Guidelines：https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md 、https://vercel.com/design/guidelines 。
- Anthropic `skills/frontend-design`：https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md 。
- `nextlevelbuilder/ui-ux-pro-max-skill`：https://github.com/nextlevelbuilder/ui-ux-pro-max-skill 。
- 设计工坊：`deep-ptc-ui-visual-design`、`deep-ptc-frontend-design`、`audit-ai-design-slop`（本仓库摘要）；PPT 主题仅参考 token 成对与明暗做法。
- WCAG 2.2：https://www.w3.org/TR/WCAG22/ ；WAI-ARIA APG：https://www.w3.org/WAI/ARIA/apg/ 。

来源是规则依据，不照抄原文；冲突时以 DSH 官方文档与用户要求为准。
