# Atelier 数字工坊（`halo-theme-atelier` · Halo 2.26+）

面向独立开发者与个人站长的精密暗房展陈式个人门户与软件作品集主题。采用暗房谐波（Darkroom Harmonic）视觉体系，支持 5 套内置主题预设与日夜切换、窗口展台式软件作品集（精选大卡、单行筛选工具栏与 FLIP 平滑重排、共享原点大图灯箱、网盘提取码与版本更新日志）、**AI 协作用量热力图（内置全球 20 家 AI 运营商与工具图标）**、个人履历时间线、联系与技术支持，以及集成在 Halo 后台的暖黑金可视化 **「主页管理」** 工作台（`ui-plugin`）。

> 注：为确保老版本无缝升级与 Halo 已录入配置数据 100% 兼容，主题内部 `metadata.name` 保留为 `theme-vcard-portfolio`，对外品牌名与后台展示名为 **Atelier 数字工坊（`halo-theme-atelier`）**。

> 本项目为基于干净室（Clean-Room）原创重构的 MIT 开源主题，未使用、未复制任何非 MIT 或闭源模板的代码、样式与图片素材。

---

## 核心特性

1. **纯净个人主页定位（8 大可配置区块 + 空区块自动隐藏）**
   - 首页包含：全出血动态问候首屏（头像、头衔、简介、位置/建站时间、实时时钟、社交入口、个性标签） + 分类站点导航 + 软件作品集 + 技术栈矩阵 + 个人履历与里程碑时间线 + 联系与技术支持（一键复制邮箱/微信/QQ、二维码点击放大）。
   - 未配置内容的区块自动对公网访客隐藏，不展示后台占位提示；保留 `page_project.html`（独立页面软件长文详情）、`page.html`、`post.html` 及 `404/error` 安全兜底模板。
   - **隐蔽后台入口**：页脚不再对外暴露后台链接；点击顶栏左上角站点展示名称**单击回到主页 / 顶部**，**双击直达 Halo 后台「主页管理」**（`/console/zyyo-homepage`）。

2. **5 套预设皮肤 + 全屏壁纸 + 移动端抽屉导航**
   - 内置 `dark`（暗夜深邃）、`light`（极简留白）、`nebula`（深空星云）、`mint`（薄荷清透）、`dusk`（暖暮琥珀）五种氛围配色，支持前台顶栏随时切换并持久化到 `localStorage`。
   - 支持纯色氛围渐变或 Halo 附件库自定义全屏壁纸，支持背景模糊度（`0 / 6 / 12 / 20px`）、卡片毛玻璃开关、小屏响应式抽屉菜单及低动画偏好（`prefers-reduced-motion`）自适应。
   - 内置 Favicon、SEO `<meta name="description">` 及 Open Graph / Twitter 分享卡片元信息。

3. **嵌入式 Halo 后台可视化控制台（`ui-plugin`）**
   - 主题包内附带基于 Halo Theme `ui-plugin` 规范（ESM）的 Vue 3 管理界面，安装启用主题后即可在 Halo 后台：
     - 左侧菜单 **「外观 -> 主页管理」**（`/console/zyyo-homepage`），或
     - **「外观 -> 主题 -> 个人项目主题管理」** 标签页
   - 支持 **8 大完整分组可视化管理**（与 Halo 原生 **「主题设置」** 共用同一份 JSON 配置）：
     - **个人与欢迎区**、**社交入口**、**站点导航**、**软件作品集**、**技能栈**、**履历时间线**、**联系与支持**、**外观与壁纸**
   - 支持 **鼠标拖拽排序**（站点、项目、技能组、履历节点）、自动实时保存、**关联二级独立页自动同步**、Halo 附件库图片选择器与直传安装包、JSON 导入 / 导出。

4. **专业软件作品集与双模式详情展示**
   - **项目筛选与均衡排版**：支持关键词搜索、按项目状态（已发布 / 维护中 / 开发中 / 暂停中 / 已归档）与项目类型筛选、高频技术栈折叠筛选；支持「精选主打大卡（双列横跨）」与 2/4 卡片自动双列均衡排版。
   - **弹窗 + 独立二级页双模式**：首页弹窗支持 `?project=<slug>` 直达链接与一键「复制分享链接」；支持完整 Markdown（标题、有序/无序列表、表格、链接、图片、代码块、引用）、适用平台与安装包体积展示、备用网盘与提取码一键复制、折叠式版本更新日志（Changelog），以及所有软件界面截图的**全屏大图灯箱（Lightbox）**。

5. **AI 协作用量热力图（`AI TELEMETRY`）**
   - 紧跟技术栈下方，自动派生与 5 套预设联动的 5 档单色热力阶（告别割裂亮绿格），支持 `Token / 调用次数`、`近半年 / 近一年` 切换、默认对外隐藏费用隐私开关、共享滑移 Tooltip 与悬停模型图例联动高亮。
   - 内置 **全球 20 家 AI 运营商与工具 SVG 图标**（Google Gemini、OpenAI / GPT、Anthropic Claude、反重力 Antigravity、OpenCode、OpenRouter、xAI Grok、DeepSeek、通义千问、Kimi、智谱 GLM、豆包、MiniMax、Cursor、GitHub Copilot、Mistral、Meta Llama、Perplexity、硅基流动、One-API / New-API）。
   - 支持 **填密钥一键拉取**（OpenAI / OpenRouter / One-API，密钥仅存管理员本地浏览器绝不外泄）、**极速手记**（支持 `1.5M`/`500K`/`20万` 简写与单日记录删除）、**CSV/JSON 累加导入** 及可选只读远程 JSON。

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
├── settings.yaml              # 8 组完整 FormKit 主题设置模型（与 ui-plugin 同步）
├── annotation-setting.yaml    # SinglePage 软件项目扩展元数据字段定义
├── vite.config.ts             # 前台静态资源打包与 Halo th:href/th:src 改写
├── scripts/verify-theme.mjs   # YAML 结构、模板产物、Thymeleaf 优先级与 ui-plugin 校验
├── src/                       # 前台 Thymeleaf 源码模板与样式脚本
│   ├── index.html             # 个人主页与作品集首页
│   ├── page_project.html      # 软件项目独立详情页自定义模板
│   ├── page.html / post.html  # 通用单页/文章兜底模板
│   ├── layout.html            # Halo 2.26+ Page Layout Contract
│   └── modules/               # layout, project-card, project-actions, skills, timeline, contact, footer 等片段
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
   - 刷新 Halo 后台页面后，在左侧边栏点击 **「外观 -> 主页管理」**（或在前台**双击顶栏左上角展示名称**直接进入）。
   - 编辑各项内容会自动实时保存并自动同步已绑定的二级独立页；也可点击右上角 **「保存并应用」**（快捷键 `Ctrl + S` / `Cmd + S`）手动立即保存。

> 提示：Halo 原生的 **「外观 -> 主题 -> 设置」** 同样保留了完整的 8 个分组表单，二者读写完全同一份配置数据。

---

## 本地开发与构建

在 `theme-vcard-portfolio/` 目录下执行：

```bash
# 1. 安装主题根工程与 ui-plugin 子工程依赖
npm install
npm --prefix ui-plugin install

# 2. 全量类型检查、构建 ui-plugin 与前台模板、打包 ZIP 并运行校验
npm run build
```

构建完成后将在 `dist/` 目录生成可直接上传 Halo 的主题压缩包 `dist/theme-vcard-portfolio-2.0.0.zip`。

常用子命令：

- `npm run dev`：启动前台模板 Vite Watch 模式
- `npm run build:ui`：单独类型检查并构建 `ui-plugin/dist`
- `npm run check`：运行 `scripts/verify-theme.mjs` 检查 YAML 规范、模板完整性、Thymeleaf `th:if` 优先级规则与 `ui-plugin.json`

---

## 许可证（License）

本主题全部源代码采用 [MIT License](./LICENSE) 发布；`ui-plugin` 构建依赖亦均选用 MIT 协议包（`vue`、`vite`、`@vitejs/plugin-vue`、`vue-tsc`、`typescript`），可直接以 `vite` ESM 方式产出符合 Halo 规范的 `ui-plugin.json` 与资源包。
