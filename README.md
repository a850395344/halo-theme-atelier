# 个人项目主题（Halo 2.26+）

面向开发者与个人站长的纯净导航门户及软件作品集主题。支持全屏动态壁纸 / 氛围渐变、5 套内置主题预设与日夜切换、分类站点导航、软件作品集卡片与详情弹窗，以及集成在 Halo 后台的专属可视化 **「主页管理」** 控制台（`ui-plugin`）。

> 本项目为基于干净室（Clean-Room）原创重构的 MIT 开源主题：界面结构与交互理念参考自个人主页与导航卡片设计范式，未使用、未复制任何非 MIT 或闭源模板的代码、样式与图片素材。

---

## 核心特性

1. **纯净个人主页定位（无博客干扰）**
   - 首页聚焦于：左侧身份名片（头像、头衔、简介、位置/建站时间、个性标签、社交图标、日夜与 5 皮肤预设切换） + 右侧首屏动态问候与欢迎标语 + 分类站点导航网格 + 软件作品集（支持技术栈筛选与弹窗详情） + 技术栈分组展示。
   - 保留 `page_project.html`（独立页面软件长文详情）、`page.html`、`post.html` 及 `404/error` 安全兜底模板，确保直接访问单页链接或历史路由不报错。

2. **5 套预设皮肤 + 全屏壁纸与毛玻璃特效**
   - 内置 `dark`（暗夜深邃）、`light`（极简留白）、`nebula`（深空星云）、`mint`（薄荷清透）、`dusk`（暖暮琥珀）五种氛围配色。
   - 支持纯色氛围渐变或 Halo 附件库自定义全屏壁纸，支持背景模糊度（`0 / 6 / 12 / 20px`）、卡片半透明毛玻璃开关及低动画偏好（`prefers-reduced-motion`）自适应。

3. **嵌入式 Halo 后台可视化控制台（`ui-plugin`）**
   - 主题包内附带基于 Halo Theme `ui-plugin` 规范（ESM）的 Vue 3 管理界面，安装启用主题后即可在 Halo 后台：
     - 左侧菜单 **「外观 -> 主页管理」**（`/console/zyyo-homepage`），或
     - **「外观 -> 主题 -> 个人项目主题管理」** 标签页
   - 可视化完成以下全部管理操作（与 Halo 原生 **「主题设置」** 共用同一份 JSON 配置，无需额外后端）：
     - 个人资料、头衔与欢迎主标题、个性标签排序编辑
     - 社交图标链接增删改查与排序
     - 导航分类管理与站点卡片增删改查、复制、排序、图标选择
     - 软件作品集卡片与弹窗内容管理、可见性切换、Halo 独立页面（`SinglePage`）关联
     - 技能分组标签管理（中英文逗号自动分词）
     - 5 皮肤色板可视化点选、Halo 附件库图片选择器、JSON 导入 / 导出

4. **双模式软件详情展示**
   - 快速模式：在后台填写简介、技术栈、版本、仓库/演示/文档/下载链接与详细介绍，首页点击卡片直接弹出详情模态框。
   - 长文模式：可为项目绑定任意 Halo 独立页面（应用自定义模板 `软件项目详情 page_project`），通过独立页面元数据（`annotation-setting.yaml`）展示图文长篇介绍与评论区。

---

## 环境与 Halo 版本要求

- **Halo 版本**：`>= 2.26.0`
  - 主题随包附带 `annotation-setting.yaml` 扩展资源以及 Halo Console `ui-plugin/dist/**` 前端扩展模块。
- **Node.js**：推荐 `>= 20.19.0`（用于本地开发与构建）。

---

## 目录结构

```text
theme-vcard-portfolio/
├── theme.yaml                 # 主题声明（requires: >=2.26.0, license: MIT）
├── settings.yaml              # 6 组完整 FormKit 主题设置模型（与 ui-plugin 同步）
├── annotation-setting.yaml    # SinglePage 软件项目扩展元数据字段定义
├── vite.config.ts             # 前台静态资源打包与 Halo th:href/th:src 改写
├── scripts/verify-theme.mjs   # YAML 结构、模板产物、Thymeleaf 优先级与 ui-plugin 校验
├── src/                       # 前台 Thymeleaf 源码模板与样式脚本
│   ├── index.html             # 个人主页与作品集首页
│   ├── page_project.html      # 软件项目独立详情页自定义模板
│   ├── page.html / post.html  # 通用单页/文章兜底模板
│   ├── layout.html            # Halo 2.26+ Page Layout Contract
│   └── modules/               # layout, profile-card, site-icon, project-card, skills, footer 等片段
├── templates/                 # Vite 编译生成的 Halo 运行时模板（请通过 npm run build 更新）
└── ui-plugin/                 # Halo Console 嵌入式 Vue 3 后台管理界面工程
    ├── vite.config.ts         # ESM + ui-plugin.json 构建配置
    ├── src/                   # HomepageAdminView.vue, AttachmentPickerModal.vue, themeConfig.ts
    └── dist/                  # 构建生成的 index.js / style.css / ui-plugin.json
```

---

## 安装与使用步骤

1. **安装主题压缩包**
   - 在 Halo 后台进入 **「外观 -> 主题 -> 安装 -> 上传主题包」**，上传构建生成的 `dist/theme-vcard-portfolio-2.0.0.zip`，启用主题。
2. **进入可视化后台配置主页内容**
   - 刷新 Halo 后台页面后，在左侧边栏点击 **「外观 -> 主页管理」**（或在「主题」页面顶部标签切换至 **「个人项目主题管理」**）。
   - 依次完善：
     - **个人与欢迎区**：头像、展示名称（留空则自动读取 Halo 站点标题）、欢迎标语、个性标签。
     - **社交入口**：添加 GitHub、Gitee、邮箱等入口。
     - **站点导航**：先维护导航分类，再按分类新增站点卡片。
     - **软件作品集**：新增你的软件或开源工具，可选择性关联已有 Halo 独立页面。
     - **技能栈**：按分组填写逗号分隔的技术标签。
     - **外观与壁纸**：挑选默认主题皮肤预设，上传或挑选 Halo 附件库壁纸、调节模糊度与备案号。
   - 点击右上角 **「保存并应用」**（快捷键 `Ctrl + S` / `Cmd + S`），前台主页刷新即生效。

> 提示：如果不方便使用扩展后台，Halo 原生的 **「外观 -> 主题 -> 设置」** 同样保留了完整的 6 个分组表单，二者读写完全同一份配置数据。

---

## 本地开发与构建

在 `theme-vcard-portfolio/` 目录下执行：

```bash
# 1. 安装主题根工程与 ui-plugin 子工程依赖
npm install
npm --prefix ui-plugin install

# 2. 全量类型检查、构建 ui-plugin 与前台模板、校验产物并打包 ZIP
npm run build
```

构建完成后将在 `dist/` 目录生成可直接上传 Halo 的主题压缩包 `dist/theme-vcard-portfolio-2.0.0.zip`。

常用子命令：

- `npm run dev`：启动前台模板 Vite Watch 模式
- `npm run build:ui`：单独类型检查并构建 `ui-plugin/dist`
- `npm run verify`：运行 `scripts/verify-theme.mjs` 检查 YAML 规范、模板完整性、Thymeleaf `th:if` 优先级规则与 `ui-plugin.json`

---

## 许可证（License）

本主题全部源代码采用 [MIT License](./LICENSE) 发布；`ui-plugin` 构建依赖亦均选用 MIT 协议包（`vue`、`vite`、`@vitejs/plugin-vue`、`vue-tsc`、`typescript`），可直接以 `vite` ESM 方式产出符合 Halo 规范的 `ui-plugin.json` 与资源包。
