# Atelier 数字工坊（halo-theme-atelier）设计规范

更新：2026-12-08

## 方向
精密暗房展陈（Precision Darkroom Showcase）：面向独立工程软件作者的数字展厅与工具分发台；深沉安静的暗房画布配 1px 光学细线与琥珀点缀，把视觉焦点让位给软件截图与工程参数，Halo 后台则遵循安静高效的暖黑金工作区风格。（用户确认）

## 品牌资产（不动）
- 标志：顶栏与页脚的李萨如 `∞` 曲线图标（`.brand-lissajous`）与站点展示名称。（用户确认）
- 主色：默认暗房琥珀主色（`--accent`）及内置 5 套主题预设（`dark` / `light` / `nebula` / `mint` / `dusk`）。（用户确认）
- 展示字体：首屏与标题衬线展示体（`--font-display`），配合无衬线正文与等宽工程数据字体。（用户确认）
- 内置插画：`src/assets/hero-lissajous.webp`、`src/assets/mid-prism.webp`、`src/assets/closing-wave.webp`。（用户确认）

## 语义角色
前台变量定义在 `src/styles/main.css`，后台工作区变量定义在 `ui-plugin/src/views/HomepageAdminView.vue`。

- 表面与画布：`--bg-canvas`（全页底色）、`--surface-1`（卡片与浮层主表面）、`--surface-2`（内嵌槽位与代码/元数据底色）、`--surface-glass`（仅在启用壁纸、顶栏滚动与浮层时使用半透明磨砂）。（Agent 推断）
- 强调色：`--accent` 与 `--accent-ink` 仅用于主操作按钮、筛选当前项指示条、精选标记与进度线；`--accent-text` 用于浅色/深色下需达标对比度的文字链接与高亮，5 套预设浅色模式均独立定义 `--accent-text`。（Agent 推断）
- 边界与高光：`--hairline` / `--hairline-soft` 用于 1px 分隔，`--hairline-accent` 用于悬停与焦点描边；普通卡片靠顶边内高光与 1px 指针边框高光分层，不在静态卡片上滥用 `backdrop-filter`。（Agent 推断）
- 字体与数字：`--font-display` 用于首屏主标题与章节大标题；`--font-sans` 用于正文与按钮；`--font-mono` 用于版本号、状态眉标、代码与时间读数，配合 `tabular-nums` 对齐。（Agent 推断）
- 形状：圆角收敛为 4 档（`--r-xs`、`--r-sm`、`--r-md`、`--r-pill`）；容器最大宽度 `--container-max`；后台表单控件高度统一 `36px`。（Agent 推断）
- 动效：统一使用 `--spring-snap`（控件反馈与指示条）、`--spring-glide`（面板与 FLIP 重排）、`--spring-flow`（首屏与图片缩放）、`--spring-pop`（图标微弹）；退场时长约为入场 60% 并用 `--ease-exit`；`@media (prefers-reduced-motion: reduce)` 下关闭位移、缩放与视差。（用户确认）
- 后台工作区：`--adm-surface` / `--adm-surface-subtle` / `--adm-border` / `--adm-ink` / `--adm-accent` 保持暖黑金同源气质，不放置任何持续循环动画或背景装饰。（用户确认）

## 可用组件
- 样式与脚本入口：前台为 `src/styles/main.css` 与 `src/scripts/main.ts`（原生 CSS + TypeScript，无第三方 UI 库）；后台为 `ui-plugin/src/views/HomepageAdminView.vue`（Vue 3 SFC）。
- `.project-card` + `.project-card__stage` / `.project-card__frame`：窗口展台式软件作品卡片，卡片头部使用安静等宽眉标（`.project-card__eyebrow-row`），底部技术栈限显 4 枚加 `+N` 溢出标识。（用户确认）
- `.project-toolbar` + `.project-facet-bar` + `.project-stack-drawer`：单行滑动分段筛选 + 搜索框 + 默认收起的技术栈抽屉，配合 FLIP 平滑重排。（用户确认）
- `dialog.project-modal` 与 `dialog.image-lightbox`：桌面端共享原点展开弹窗与全屏图片灯箱，手机端（`≤ 639px`）弹窗自动转为贴底抽屉（Bottom Sheet）；灯箱叠在弹窗之上时 `Esc` 优先只关闭灯箱。（用户确认）
- `.badge--status-*`：五态语义徽章（`released` 绿、`active` 翠绿、`wip` 琥珀、`paused` 玫红、`archived` 灰），前后台颜色语义 1:1 一致。（用户确认）
- `.zyyo-sticky-dock` + `.zyyo-tabs`：Halo 后台吸顶单行工作栏与下划线 Tab 栏。（用户确认）
- `.ai-telemetry-card`（`src/modules/ai-usage.html`）：紧跟技术栈下方的单卡 AI 用量遥测热力图，采用随 5 套预设联动的单色热力阶（`--heat-0`~`--heat-4`）、共享滑移 Tooltip、模型占比联动高亮与默认隐藏费用策略。（用户确认）

## 样板页面
- `src/index.html`：前台个人主页与软件作品集样板页。
- `src/page_project.html`：软件独立二级详情页样板页。
- `ui-plugin/src/views/HomepageAdminView.vue`：Halo 后台「主页管理」工作区样板页。

## 用户取舍
- 2026-12-07：项目状态包含「已发布 / 维护中 / 开发中 / 暂停中 / 已归档 / 不显示」；「主页管理」字段优先于关联独立页旧注解，保存时自动同步已关联二级页。（用户确认）
- 2026-12-07：移除页脚公开「后台管理」链接，改为双击顶栏左上角展示名称进入 `/console/zyyo-homepage`，单击维持返回主页/顶部。（用户确认）
- 2026-12-07：作品卡片使用紧凑多列网格（最小 295px），不强制 2 列拉宽造成巨型卡片。（用户确认）
- 2026-12-08：全屏点击波纹（`click_effect`）默认关闭；软件卡片封面采用带微边框内衬的「窗口展台」风格（Option A）。（用户确认）

## 不要做
- 不在页脚或显眼位置向公网访客暴露 `/console` 后台管理链接，不在空内容区块向公网访客渲染后台配置引导框。
- 不给未选「精选」的普通 4 张卡片强制拉宽成 2 列巨卡，不在项目卡片顶部堆叠超过 1 行的多排筛选胶囊墙。
- 不在后台工作区放置粒子、流光、视差或持续循环动效，不在 `main.css` 中使用 `transition: all` 或 `!important` 覆盖共享样式。
- 不在同一个 HTML 元素上同时使用 `th:with` 定义变量并在 `th:if` 中引用它（规避 Thymeleaf 优先级陷阱）。
