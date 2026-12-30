# 开发日志 CHANGELOG · 人生体验星图

> 每次更新/迭代在这里记一行，方便回退和版本管理。

## 2026-12-30 · 星座航图发布检查

- 修改记录后立即发起本机写入。只有最新版本写入成功才提示已保存，补充快速刷新和连续写入测试。
- 自建体验的详情页支持编辑、配置相似、互补、下一步或互斥关系，以及二次确认后移除。移除会同时标记关联的个人记录，编辑名称和分类则保留原记录。
- 同步设置增加升级说明和 512 KB 备份提醒。更新跨设备操作文档，补测浏览器重开后沿用旧凭据。

## 2026-12-30 · 星座航图 v12

- 星座航图默认展示领域和分支，按密度调整星芒。支持滚轮、双指缩放和逐级展开。「我的星系」按常做、已点亮和想探索组织轨道。
- 先选状态再写故事。增加期待程度、原因、同行方式、重要性与私人备注。设置与详情可按字段预览、复制或下载 Markdown、精简文本和 JSON 档案。该功能不直接向 AI 服务发送内容。
- 新增星图工具、长按拖动与固定布局、跨领域个人星座、多层自建分类。手工布局与个人星座只留在当前浏览器，不纳入同步和备份。
- 支持多次经历、按体验日回放、年度回顾与愿望变化。原故事和旧日期继续可用。加强异常记录编号与重复经历校验，增加导出隐私、备份兼容、交互与模拟双端回归。
- 沿用版本 1 与原有同步规则。使用新增字段前请先导出备份并更新全部设备，旧版本即使只点同步也可能丢失新字段，请确认每台设备都能看到「导出给 AI」再同步。


## 2026-12-30 · 银河深处 v11

### 星图与记录

- 全景按星团展示 260 条内置体验。加入银道背景、带环行星、不同亮度的恒星、选中关系和按体验日期连接的个人星轨。补齐拖拽、缩放、归位与触屏点选。
- 调整桌面和手机字号、导航与详情布局。已有故事优先展示，手机可展开阅读。切换体验会重置临时草稿与删除确认。
- 统一隐藏体验的可见范围，更新搜索、筛选、列表、推荐、桥接和自建体验。同步设置区分第一台设备和连接已有星图。

### 同步修复

- 修复已有同步编号时本机新增、修改、删除标记和自建体验可能漏传的问题。拉取后用最新本机记录合并，上传完成只更新同步信息。若期间有新编辑则提示再次同步。避免连续触发重复请求。
- 增加模拟远端的同步回归、两个独立浏览器环境的加密读写以及移动端、隐藏与拖拽测试。沿用原存储格式、加密信封和合并规则。


## 2026-12-20 · 上线与跨设备同步

- 公开仓库 <https://github.com/dx2020z/life-experience-map>（main 分支），GitHub Pages 自动部署：<https://dx2020z.github.io/life-experience-map/>。
- 首次部署 CI 因 pnpm 11 废弃 `onlyBuiltDependencies` 失败（`ERR_PNPM_IGNORED_BUILDS: esbuild`）→ `pnpm-workspace.yaml` 改 `allowBuilds: { esbuild: true }` 后部署成功。
- 公开仓库只带用户向文档（README、docs/00、01、05、06、CHANGELOG）；过程文档与历史截图留在本地（已写入 `.gitignore`）。
- 设置面板：新增「复制同步编号」按钮、首次同步后回填编号输入框；「立即同步」会先保存刚输入的凭据与编号；新增折叠的「手机怎么连上同一个夜空？」4 步说明。
- 真实链路验证（已上线站点 + 真实令牌，测试 Gist 用完即删）：设备 A 点亮一颗星→立即同步→自动建隐藏 Gist（`public:false`、信封 `v:1`、无明文）→设备 B（375px 新上下文）填同令牌/密码/编号→「已合并并推送」→B 上已点亮节点 1 个。
- 线上冒烟：标题、260 节点、17 个岛、0 失败请求、0 页面错误、手机宽度无横向滚动、subpath 下 manifest/sw/图标 200。
- 公开仓库已有 2 个提交（初始提交 + CI 修复）；本地另有 1 个文档提交待下次推送时合并。

### 上线后修复 1：新建体验弹窗看不到（手机与电脑）

- 现象（用户反馈）：点「+ 新建体验」什么都没弹出来，或只看到模糊背景。
- 根因：`CustomNodeDialog` 的 `<form>` 复用了 `.side-panel` 类；`@media (max-width: 1023px)` 给 `.side-panel` 设了 `display:none`，手机/窄窗口整个表单被隐藏；电脑端表单高度 810px 超出 760px 可视区、底部按钮被裁。
- 修复：弹窗改用独立类 `.custom-dialog / __form / __body / __foot`（`src/styles/global.css`），不再复用 `.side-panel`；桌面居中小窗（440px 宽、最大 90vh，内部滚动，底部按钮固定可见），手机改为底部上滑面板（88vh，底部按钮 sticky）。
- 复验（本地 preview）：电脑 1440×900 表单盒 440×760 可见；手机 375×812 可见（高 714）；填名称点「创建」→ 弹窗关闭、出现 1 个自建节点、提示「自定义体验已创建」。

### 上线后修复 2：同步自检（用户问「怎么知道编号/令牌/密码对不对、通没通」）

- 设置面板新增 **「检查连接」**：只读，不写远端——用本机已存令牌 + 密码拉取并解密编号对应 Gist，成功则显示「连接正常：令牌有效、密码正确、编号可达；远端 N 条记录 / M 个自建体验，本机 K 条记录」；失败给出具体原因（令牌无效 / 解密失败：同步密码不对 / 编号不存在 / 网络等）。
- 新增 **令牌指纹** 与 **密码指纹**（`src/sync/fingerprint.ts`，SHA-256 前 4 字节 8 位十六进制；非安全上下文用 FNV-1a 兜底）。两台设备显示同一串＝填的是同一个；不同＝填错了。指纹不可逆，不泄露凭据。
- 「检查连接」和「立即同步」都会先把屏幕上刚填的令牌/密码/编号落盘再执行（点击前不用先点保存）。
- 实测（本地 preview + 真实令牌，测试 Gist 用完已删）：填完直接点「检查连接」→ 正常；错密码 →「解密失败：同步密码不对或数据已损坏」；错编号 →「Gist 不存在或无权限读取（Not Found）」；两台设备指纹一致（`4e1be20b` / `bdd8ba08`），列表都看到同一颗已点亮星 + 同一自建体验。
- 文档：README 的手机+电脑同步步骤；设置面板折叠说明里补了「两台都点检查连接对照指纹」。

## 2026-12-19 · 文档阶段（M0，未写代码）

- 新增 `docs/01-PRD.md`：需求基线逐条核对、产品定位、数据模型、MVP 范围、同步安全方案（修正「私有 Gist」→「secret Gist + 客户端加密」）、体验库规格、验收标准、M0–M9 开发计划、风险、待确认 D1–D4。
- 新增 `docs/02-自我反省.md`：3 处必须改、4 处建议收紧、2 处待拍板、失败侦察、减法检查、隐含需求清单。
- 新增 `docs/03-大神指令.md`：wish-to-code 产出，可直接交给下一个 AI 执行的完整技术指令（技术栈已核实 npm 版本与 peer 兼容）。
- 新增 `docs/04-质量自检.md`：wish-to-code 质量清单逐项自检，7 项未决/未验证单列。
- 新增 `docs/CHANGELOG.md`。
- 用户确认 D1–D4（全部按建议）。

## 2026-12-19 · M1 工程骨架

- 初始化 pnpm 项目：package.json（依赖版本按 2026-12-19 npm 最新核实：vite 8.4.4、@vitejs/plugin-react 6.3.1、react 19.3.1、typescript 6.0.3、vitest 5.1.2、vite-plugin-pwa 2.0.0、d3-* 子模块、idb 8.0.4、zod 4.6.7、zustand 5.1.0、playwright 1.66.1 等）。
- 新增 pnpm-workspace.yaml（onlyBuiltDependencies: esbuild），解决 pnpm 11 默认不跑构建脚本导致 esbuild 未安装的问题。
- 配置：tsconfig.json / tsconfig.node.json / vite.config.ts（含 PWA manifest 与 manualChunks）/ vitest.config.ts / playwright.config.ts（channel chrome）/ eslint.config.js / .prettierrc / .gitignore。
- 静态资源：index.html、public/favicon.svg、public/icons/icon-192.svg、icon-512.svg。
- 安装依赖：`pnpm install` 成功（锁定 pnpm-lock.yaml）。
- 验证：`tsc --noEmit` 除缺失体验库 JSON 外无错误；`eslint .` 退出码 0；`vitest run` 12 文件 61 测试全过。

## 2026-12-19 · M2–M4 核心逻辑与存储

- core：types.ts / schema.ts（zod v4）/ ids.ts / merge.ts（节点级 LWW + tombstone）/ recommend.ts（邻接推荐，双向关系检查、理由、确定性排序）/ bridge.ts（共同邻居→BFS≤3 跳→分类兜底弱桥接）/ filter.ts / stats.ts。
- storage：VaultStorage 接口、IndexedDbStorage（idb，vault + deviceSecrets 两个 store）、MemoryStorage（测试用）、defaultSnapshot、deviceSecrets、exportImport（导出不含凭据、zod 校验、合并/覆盖）。
- sync：crypto.ts（WebCrypto PBKDF2-SHA256 600000 次 + AES-GCM 256，随机 salt/iv，信封）、SyncAdapter 接口 + SyncError、GistAdapter（POST/PATCH/GET、truncated 走 raw_url、401/404/超时映射、超时 10s、唯一出现 gist 的业务代码）、pullPolicy。
- state：vaultStore（zustand，自动持久化 debounce 100ms）、uiStore（选中/筛选/侧栏/移动端 Tab/Toast）、syncStore（手动同步：拉取→解密→合并→推送；首次创建 gist；修改后不自动推送）。
- 单测：merge 7、recommend 4、bridge 5、filter 8、stats 2、ids 3、schema 5、crypto 6、gist 7、exportImport 5、indexeddb 1、vaultStore 6 —— 全部通过。

## 2026-12-19 · M5–M7 UI、PWA、同步界面

- 组件：StarMap（d3-force 确定性布局 + d3-zoom 缩放平移 + 透明命中圆键盘可聚焦 + 状态视觉）、DetailDrawer（状态/感受/故事/日期/证据/是否想再做/关系跳转/删除 tombstone）、FilterPanel、ListView、RecommendPanel、BridgePanel、CustomNodeDialog、SyncSettings、SearchBox、Toast、ErrorBoundary。
- App.tsx：桌面三栏（顶栏 + 星图 + 侧栏）/ 移动端（星图 + 底部抽屉 + 底部 Tab）、状态栏统计、打开时自动拉取（可关）、未配置同步零网络请求。
- PWA：vite-plugin-pwa（autoUpdate、precache、navigateFallback、manifest）、main.tsx 注册 SW。
- 验证：`eslint .` 退出码 0；`vitest run` 12 文件 61 测试全过（在体验库 JSON 缺失前）。

## 2026-12-19 · 完成（M1–M8 交付）

- 体验库：`src/data/experience-library.json` 260 节点 / 17 分类 / 558 关系（similar 267、complement 249、prerequisite 26、conflict 16）；`validate-data.ts` 通过。
- 构建：`vite build` 成功；PWA precache 14 entries（559 KiB）。
- 隐私扫描：62 文件通过；移除了文档中的个人绝对路径与运行环境路径字面量。
- E2E：7/7 通过（首页 260 节点、点亮+故事持久化、筛选、375px、零 GitHub 请求、导出导入恢复、PWA 离线）。
- 截图：`docs/screenshots/` 4 张（desktop-home / desktop-detail / desktop-recommend / mobile-home）。
- 细节修复：删除改为内联二次确认（不用 window.confirm）；导出逻辑抽成 downloadJson；deviceSecrets 改为共享单例；详情抽屉删除状态命名去重。
- 交付报告：`docs/05-交付报告.md`（做了什么 / 验证了什么 / 没验证什么 / 怎么用 / 已知限制）。

**未验证**：真实 Gist 同步（无 token）、Pages 实际部署、真机、Lighthouse、跨设备冲突演练、git 提交与推送（等用户确认）。

## 2026-12-19 · 审美改版（夜航星图 v2）

- 用户反馈第一版截图「普通、有 AI 味」并指向 aesthetic-suite-v2 的 5 套审美 skills。
- 读取：product-judgment（SKILL/intent/restraint）、interface-craft（SKILL/motion/states/microcopy/cases + 两个 lint 脚本）、expression-craft/dataviz。
- 色板：深蓝 SaaS → **暖黑纸面 + 象牙纸色 + 单一金色强调**（去掉 12 色彩虹分类色，未点亮统一纸灰）。
- 布局：d3-force 毛线团 → **星盘（planisphere）**：17 个一级分类占黄道一圈扇区，分类内黄金角螺旋排布。
- 视觉：星座题注（宋体宽字距）、外圈刻度/同心环/中心十字枢纽、关系线默认极淡且聚焦时只亮直接邻居、单色星盘图标。
- 顶栏：品牌改文字标「人生体验星图 / Atlas of Experience」，导航改文字页签，按钮改细线框。
- 动效：Carbon productive token（70/110/150/240ms），只动 opacity/transform，`prefers-reduced-motion` 兜底；`motion_lint.py` 0，`copy_lint.py` 0。
- 移动端：触控目标 44px（缩放按钮、关闭按钮、状态 chip、底部 Tab）。
- 契约文件：`aesthetics/DESIGN_SPEC.md`、`GLOSSARY.md`、`STATES.md`、`MOTION.md`；改版记录 `docs/06-审美改版记录.md`。
- 截图：`docs/screenshots-v2/`（desktop-home / desktop-detail / desktop-recommend / mobile-home，1440×900 与 375×812）。
- 验证：tsc 0 / eslint 0 / vitest 13 文件 63 测试 / build 成功 / e2e 7/7 / privacy 63 文件 / validate:data 260 节点 558 关系。

## 2026-12-19 · 审美 skill 修订 + 方向小样

- 读 operational-ui-polish 套件（SKILL/README/DESIGN_SPEC/audit-checklist/acceptance-gate/component-mapping/icon-policy/refactor-patterns/ui_design_lint.py）。
- 开护栏子 Agent（guard-ui）只读复核，结论：operational-ui-polish 是「守调」不是「定调」，硬契约（锁壳/Next.js/Tailwind/紫+白）与本项目冲突，不能整包照搬，可借其纪律（读设计权威、lint、验收 gate、改前看渲染）；第二版失败根因「模型自选方向、用户未参与」成立但仅为推断。
- 按用户批准 + 护栏建议修改 aesthetic-suite-v2 两份文件（只改源目录，未同步本机旧副本 .workbuddy/skills）：
  - `interface-craft/SKILL.md`：新增「开工前先定调」硬规则（参照物 → 无参照物先出 2–3 方向小样 → 写 DESIGN_SPEC → 守调）；并加一条交付前必须指出至少 1 个只有看渲染才看得出的现象。
  - `expression-craft/references/dataviz.md`：默认味清单加「给每个分类各上一种颜色」；工作流程加「第零步：校准配色」。
- 产出 3 个方向小样（同内容、只换视觉方向，静态 HTML）：`docs/directions/direction-a.html`（纸本手账）、`direction-b.html`（天文台星表）、`direction-c.html`（编辑画册），各有截图 `direction-*.png` 与 `README.md`。
- 对比试跑 operational-ui-polish 的 `ui_design_lint.py` 扫 `src/`：109 项（inline-style 61、ad-hoc-hex 44、tailwind-shadow 3、gradient 1）——说明其 lint 是 Alforse 规则，不能作为本项目验收。
- **未改正式 UI 代码**；等用户选方向。

## 2026-12-19 · 采用方向 B（天文台星表）并升级

- 用户选定方向 B，并要求「最高品质、细节惊喜、字体清晰对比强、界面尽量纯中文」。开工前请护栏子 Agent 短评审，采纳 3 条：不沿用样张的 `--dimmer #515c52` 做文字（对比 2.7，提到 `#87948a` 6.06）、不铺背景星空（只换方式填空白）、今日一星要确定性与空状态。
- token 改为「天文台星表」：深墨绿黑 `#0b100e` / 面 `#0f1613` `#121b16` / 正文 `#e8ede5`(16.15) / 次级 `#a9b4a8`(8.93) / 三级 `#87948a`(6.06) / 琥珀 `#e3a94f`(9.18) / 青灰 `#8fbdb3`(9.22) / 朱红 `#d0675a`(5.27) / 紫灰 `#9a93b5`(6.59)。
- 字体：中文正文改系统无衬线（不再用宋体/等宽做正文），数字编号用等宽；题注、计数、日期走等宽或近似。
- 星盘重做：17 个扇区分区 + 刻度 + 内圈方位四字（北东南西）+ 中心「我」（可点回中心）+ 选中扇区淡琥珀；桌面关系线极淡、聚焦只亮直接邻居；相邻节点只在选中/悬停显示名称。
- 彩蛋（2 个）：① 点亮/精通时节点 bloom 一圈（700ms，只播一次，reduced-motion 关闭）；② 「今日一星」按日期确定性挑一颗未点亮体验，点击打开（新增 `src/core/daily.ts` + 5 个单测）。
- 移动端：两字分类简称（如 自然/运动/里程）+ SVG 内按比例放大字号（用内联 style 覆盖 CSS）+ 中心「我」放大 + 默认不画关系线；去掉原「大留白判为空」的临时疑点。
- 界面中文化：观测星表 / 新建体验 / 星表令牌 / 星表编号 / 导出备份 / 选择备份文件导入 / 同步 · 私人星表；界面内不再出现 GitHub、Gist、Token、JSON 等字样（专有名词只留在注释与文档）。
- 对比度实测脚本结果见 `aesthetics/DESIGN_SPEC.md` §2。
- 验证：tsc 0 / eslint 0 / vitest 14 文件 68 测试 / build 成功 / E2E 7-7 / privacy 69 文件 / validate:data 通过；截图 `docs/screenshots-v3/`（desktop-home / detail / recommend / settings、mobile-home / detail）。
- 未验证：真机；浅色主题；星盘在 260 节点下的低端机帧率。

### 护栏完工复核后的修正（同日）
- 复核指出 3 处：daily 确定性被交互破坏（点亮当天那颗后同一天会换星）→ 已修：`core/daily.ts` 增 `getOrFreezeDailyNode`，用 localStorage 按日期冻结当天结果，点亮后只把标签变「回看一星」，不再换星；新增 3 个单测。
- 复核指出桌面选中节点后关系线无类型标签 → 已在聚焦关系线中点加「相似/互补/前置」短标签，并只对长度 >150 的线显示，避免近距叠字。
- 复核指出报告里的验证声明多为转述 → 本次每条命令均实际重跑并拿到退出码：tsc=0、eslint=0、vitest（14 文件，68→71 测试）、vite build=0、privacy（69 文件）=0、validate:data=0、Playwright 7/7。
- 复核确认达标：dimmer 不再作文字（最低文字 #87948a 6.06）；不铺背景星空；手机端由两字简称 + 放大字号撑满。

### v4 · 2026-12-19 用户否决天文台星表后重做「暮色夜空」
- 用户反馈：深墨绿黑「太丑太土」，配不上「人生体验星图」；要求换色并参考 GitHub 同类项目。
- GitHub 参考（只借规范/角色，不搬代码）：[rose-pine/palette](https://github.com/rose-pine/palette) 语义色角色；[Fekete85/celestial-chart](https://github.com/Fekete85/celestial-chart) 星等/色温；[ginatrapani/life-in-weeks](https://github.com/ginatrapani/life-in-weeks) 第一人称叙事；[ngduc/life-calendar](https://github.com/ngduc/life-calendar) 事件叙事。
- 护栏开工前判断：v3 像测温仪/天文台台账、语义错位比丑更致命；建议换叙事与形制，不换色。
- 已落地：
  - tokens：base `#191724` / surface `#1f1d2e` / overlay `#26233a` / text `#e0def4`(13.39) / text2 `#a89ec9`(7.06) / text3 `#908caa`(5.48) / gold `#f6c177`(10.77) / rose `#ebbcba`(10.45) / love `#eb6f92`(6.07) / iris `#c4a7e7` / foam `#9ccfd8`；删除 v3 墨绿/琥珀 token。
  - 字体：楷体只用于标题、中心「我」、今日一星、空状态（≥13px）；正文无衬线；数字等宽。
  - 星图：17 星团按黄金角螺旋分布（半径 150–360）+ 中心「我」+ 极淡 LCG 星尘与径向微光；无刻度/方位/扇区/编号。
  - 关系线默认不画，选中时只画直接邻居，>160 长度才标类型；节点大小/形状按状态区分（未点亮小、想探索水绿虚线圈、已点亮暖金微光、精通亮金外圈、不想探索玫瑰红 ×）。
  - 文案去台账化：观测星表→你的夜空、星表令牌→同步令牌、星表编号→同步编号、隐藏星表→隐藏空间。
  - 圆角统一 999px 胶囊按钮/输入框/标签；顶部/侧栏为淡紫面。
  - 保留：bloom（点亮 700ms 一次）、今日一星（按日期冻结）。
- 验证：tsc 0 / eslint 0 / vitest 14 文件 71 测试 / build 0 / privacy 69 文件 / Playwright 7-7；截图 `docs/screenshots-v4/`。
- 未验证：真机；低端机 260 节点帧率；用户主观是否「对味」——需用户自己看截图/页面。

### v4 第二轮（复核后修正）
- 窄屏星图放大：viewBox 改为 `90 90 820 820` 截取中心（不会出界），节点半径 ×1.7，星团半径上限 300、题注间距 40；实测 `.node-hit` 屏幕直径 47.6px（修前 9px）。
- 新增「点空白处选最近星」：屏幕阈值桌面 26px / 窄屏 44px；点击点空白不再只是无反应。
- 星团题注 14px、计数 10px；关系线标签加 4px 底色描边（paint-order），中点贴近分类题注（<46）时不标，防叠字。
- 选中星团高亮 0.08 → 0.14 + 金描边。
- 375px 顶栏溢出修复：品牌字 15px、搜索框缩窄至 62px、搜索占位改为「搜索体验」（compact 模式），实测 documentElement.scrollWidth = 375 = innerWidth、按钮右边界 365。
- 最终验证：tsc 0 / eslint 0 / vitest 14 文件 71 测试 / build 0 / privacy 69 文件 / validate:data / Playwright 7-7。
- 未验证：真实手机触控；低端机帧率；用户主观满意度。

### v5 · 2026-12-19 用户要求「黑白式对比 + 舒畅」后重做「纸本星图」
- 用户原话（需求引用）：「还是不喜欢，有没有那种黑白式的对比？就是我希望是有那种很舒畅看着就是舒服的感觉……你要学会自我去截图来新开子agent来审视」。
- 开工前护栏评审（guard-ui）4 点：①基调仍模型自选（第 5 版风险）②黑白易变廉价线框稿 ③星图可能显空 ④手机状态形状难分。采纳后落地。
- tokens：纸 `#f7f5f0` / 纸面 `#fffdf9` / 侧栏 `#efebe2` / 墨 `#1b1a17`(15.97) / 墨2 `#3a3833`(10.75) / 墨3 `#55524a`(7.16) / 墨4 `#6b675e`(5.17) / 朱红 `#b23a2c`(5.45)。旧 v4 靛紫/金/玫瑰 token 全删，保留兼容别名指向纸墨。
- 字体：宋体用于品牌/侧栏标题/星团题注/中心「我」/空状态标题/故事正文；界面正文无衬线；数字等宽。
- 星图：17 个淡墨细圆环（半径 43）+ 宋体题注 + 等宽计数；状态全部改为形状编码（未点亮空心圈、想探索虚线圈、已点亮实心+细环、精通+双环、不想探索朱红×、暂缓点+横、隐藏虚线小方框）；选中星团细环变朱红+5% 朱红底，关系线朱红，标签带纸色描边。
- 顶栏改下划线页签 + 反白悬停按钮；筛选 chip 选中为墨底反白；Toast 改纸面底墨框（初版黑底多条叠成贴纸已改）。
- 手机：命中交给整张星图（点空白处选最近星 44px），`.star-map--compact .node-hit` 不拦截（修复重叠命中区导致 Playwright 点击超时——5 项 E2E 由 5/7 恢复 7/7）。
- 复核后修正：侧栏/抽屉加 `#efebe2` 底与画布分层（护栏：全页同明度会「平」）；今日一星改朱红实底印章（护栏：朱红只剩文字不算点缀）；隐藏状态由 `#cfc9bb` 实心（对比 1.3 不可见）改墨4 虚线方框；SVG `g:focus` 黑框清理；hub 焦点不再画矩形黑框。
- 对照图：`docs/screenshots-v5/desktop-home-alt.png`（CSS 注入的暖米纸 `#f1ebdd` 变体，未落成主题）。
- 验证：tsc 0 / eslint 0 / vitest 14 文件 71 测试 / build 0 / privacy 69 文件 / validate:data 0 / Playwright 7/7（修复后复跑）/ 截图 6 张（1440×900@1.5x、375×812@1.5x）。
- 未验证：真机；低端机帧率；用户主观「舒畅」；基调第 5 次由模型自选（无用户参照物）。
- 终审后最后两处：关系线与「相似/互补」标签由朱红改为墨色（朱红不再外溢到全画布，只留选中环节点/星团环、今日一星印章、不想探索 ×、错误）；补 `docs/screenshots-v5/desktop-hidden-zoom.png` 放大图作隐藏状态可辨证据。

### v6 · 2026-12-19 用户「好很多了，但少了星图/航海的感觉，文字和按钮不要脱离」后加航海图语言
- 保留 v5 纸白墨黑配色主线，不换色。护栏开工前评审建议只加三样、别全盘重做（图框+刻度、罗盘、控件统一），恒向线/宋体按钮风险大。
- 新增：
  - 海图图框：双线框（墨 1.1px + 内框 0.5px）+ 四边刻度 + 0/90/180/270° 度数；桌面与窄屏都有（窄屏无刻度与度数）。
  - 罗盘玫瑰：八向星芒 + 宋体北东南西；桌面 `(116,884)` r34、窄屏 `(196,812)` r26 避开星团。
  - 前置关系线带箭头 marker。
  - 控件统一到 `--rule #8a8474` / `--rule-soft #b7b0a0`：按钮高度 32/26、状态 chip、输入框、下拉、搜索弹层、证据输入；缩放按钮改圆形，窄屏 44px；侧栏四面板与设置统一 `.panel-head`（宋体标题 + 等宽计数 + 底线）；顶栏下加装订细线。
  - `StarMap` 用 ResizeObserver 写 `--chart-x/y/size`，让今日一星与底部提示按方形图幅定位，不压图框。
  - 关系线/标签/页签下划线/状态 chip 选中全用墨色，朱红只留选中节点/星团环、今日一星印章、不想探索 ×、错误/危险按钮与焦点环。
- 护栏复核后修正：桌面罗盘缩到 34 并内移（避免贴图框）、窄屏补图框和罗盘（护栏指出移动端此前没有航海元素）、移动罗盘内移到 (196,812)。
- 验证：tsc 0 / eslint 0 / vitest 14 文件 71 测试 / build 0 / privacy 69 文件 / validate:data / Playwright 7/7（v6 改动后复跑）/ 截图 `docs/screenshots-v6/`（desktop-home/detail/recommend/settings + mobile-home，1440×900@1.5x 与 375×812@1.5x）。
- 未验证：真机；低端机帧率；用户主观「航海感/舒畅」；比例尺与恒向线未做（记录原因）。

### 上线前检查（2026-12-20）
- 发现并修正「换主题后遗留的旧暗色资产」：`index.html` 的 `theme-color` `#0a0a0c` / `color-scheme: dark` 仍是旧版 → 改 `#f7f5f0` / `light`；`vite.config.ts` PWA manifest 的 `theme_color`/`background_color` 仍是 `#0a0a0c` → 改 `#f7f5f0`；`public/favicon.svg`、`public/icons/icon-192.svg`、`icon-512.svg` 仍是深色星图 → 重画为纸白墨线海图图标（含朱红点）。
- 删掉搜索框占位里不存在的快捷键提示「（/）」（代码里没有 `/` 快捷键监听）；README 的「SVG 力导向」改为「SVG 星团布局」（`d3-force` 依赖仍在 package.json，但当前只有 `d3-selection`/`d3-zoom` 被使用）。
- 按 Pages 子路径实测：`BASE_PATH=/life-experience-map/` 构建后从 `http://127.0.0.1:4174/life-experience-map/` 打开，260 节点渲染、0 失败请求，assets/manifest/favicon 全部带子路径。之后已用默认 base 重新 build 回根路径产物。
- 复跑：tsc 0 / eslint 0 / vitest 71 测试 0 / validate:data 0 / build 0 / privacy 69 文件 0 / E2E 7/7。
- 仍未验证：真实 GitHub 仓库 Pages 部署；真实 GitHub Gist 同步（无 PAT）；真机。项目尚未 `git init`。

### v7 · 2026-12-20 用户「不要方框、圆圈要能点进去像小岛、不能提交远端」→ 去图框 + 小岛进入
- 删：`chart-frame` 外/内框、四边刻度、`0/90/180/270°` 度数、相关 CSS（`.chart-frame__*` `.chart-tick` `.chart-degree`）。保留左下角罗盘（桌面 96,904 r30 / 窄屏 160,850 r22）。原因：用户原话「不要有那个方框，感觉很限制」。
- 加：**小岛**——全景下 17 个星团圈即 17 座岛（`.island-hit` 透明圆，r = 圈半径 + 6，带 `data-testid="island-<分类>"`、role=button、键盘 Enter/Space）。桌面点圈 → 侧栏 `.island-panel`（新文件 `src/components/IslandPanel.tsx`）列出岛内全部体验（宋体 15px、副分类/状态、→），点任一进 `DetailDrawer`，关详情回岛列表；点「← 回全景」/ 岛外空白 / 中心「我」退出。手机点圈 → 底部抽屉列出岛内体验（抽屉头显示岛名 + 「岛内 20 颗星 · 点一颗看故事」+ 「← 回全景」），点进详情。
- 新增 `uiStore`：`island`、`enterIsland`、`exitIsland`；`sidePanel` 增加 `'island'`；`selectNode(null)` / `closeDrawer` 在 island 存在时回到 `'island'`。`App.tsx` 传 `island/onEnterIsland/onExitIsland` 给 StarMap，并渲染桌面/手机岛面板。
- 进岛自动居中放大（d3 `behavior.transform`，k = 1.62 桌面 / 1.72 窄屏）；进岛后隐藏「今日一星」避免被放大岛遮挡；被选星关系线继续显示。
- 点击判定：pointerdown/pointerup 位移 < 9px 才算点击；全景点空白若落在某岛环 ±6 内 → 进岛，否则选 26/44px 内最近星；岛内点实际星 → 选星，点岛圈外空白 → 退出。桌面圈环（距圆心 r-12..r+10）优先于附近节点，避免点边被邻居节点抢走（实测 Playwright 无响应）。
- 借用参考（外部）：[mapuipatterns.com/cluster-marker](https://mapuipatterns.com/cluster-marker)（点聚类放大 + 面板列成员，不借数字气泡）；[mapuipatterns.com/flare-cluster](https://mapuipatterns.com/flare-cluster)（径向部分读取，未做动画）。
- 验证：tsc 0 / eslint 0 / vitest 71 测试 0 / validate:data 0 / build 0 / privacy 70 文件（新增 IslandPanel）0 / Playwright 7/7；脚本实测：全景 260 节点 17 岛 0 图框、桌面点环进岛后岛面板 20 项、关详情回岛、回全景 17 岛、手机点圈进抽屉 20 项且「← 回全景」可见。
- 未做：git push / git init / 部署（用户明确「目前不能提交到远端」）；进岛 zoom 动画过渡（直接设 transform，无过渡帧）；真机未验证。

### v7 复核后修正（同日，第二轮）
- 复核抓出 3 个真问题 + 1 个证据缺口：
  1. 点星 vs 进岛冲突：删掉 `handleIslandClick` 的 9px 二次判定；桌面节点命中圆在岛层上方，点星直接选星（实测 `direct star -> detail 1, island 0`）；岛层只进岛；窄屏点圈即进岛（岛内列表逐一点星）。
  2. 两套阈值打架 → 只剩 `handleSvgClick` 的 26/44 一套。
  3. 进岛 zoom 后坐标错位：`nearestNodeAt`/`localPoint` 改用缩放层 `gRef.getScreenCTM().inverse()`（此前用 svg 外层 CTM，进岛后算错、点岛内空白误退）。补 `movedTooFar` 到节点命中与岛层点击（拖动平移后的松开不算点击）。SVG 键盘 Enter 在岛内时也退出岛。
  4. 证据时间缺口（截图/实测早于最后代码改动）→ 改完代码后重跑交互实测并重拍 8 张 v7 截图（15:50 之后）。
- 复跑：tsc 0 / eslint 0 / vitest 71 测试 0 / validate:data 0 / build 0 / privacy 70 文件 0 / Playwright 7/7；实测：全景 260 节点 17 岛 0 图框；桌面点环进岛（岛面板 20 项）；进岛后点放大岛内节点 → 详情 1；关详情回岛 1；回全景 17 岛；手机点岛中心 → 抽屉 20 项；点抽屉第一项 → 详情 1。
- 预览服务仍在 `http://localhost:4173/`（同 Wi‑Fi 手机 `http://192.168.1.5:4173/`）运行新构建产物。
- 未提交远端：无 git 仓库、无 remote、未 init、未 push。

### v8 · 2026-12-20 用户「手机深色看不清、圆圈不像星图、没有星空颜色、要像恒星等星、参考宇宙星系图、字体加大」→ 深空星图
- tokens.css 重写为深空：`#070a14` / `#0c1222` / `#131b30` / `#1a2440`；星白 `#eef3ff` 16.8:1、`#b9c4dd` 10.7:1、`#8895b3` 6.2:1、`#9fb0d0` 8.5:1；星色 金 `#ffd27a` 13.1:1、青 `#7fd4ff` 11.3:1、紫 `#b39ddb` 7.8:1、红 `#ff7b7b` 7.4:1、蓝 `#7f96c8`；旧 token 名全部映射到新深色语义（组件不改也能跟着变暗）。
- global.css 全量重写：深色面板/按钮（默认描边透明 hover 金描边，主按钮金底深字）、搜索胶囊、页签金色下划线、面板头、chip 青选中、列表/推荐/小岛列表、底部抽屉 82vh、Toast 深底金描边、状态 chip、输入控件、圆形缩放钮（深底 46px 手机）；手机字号上调：body 15、tab 14、抽屉标题 24、小岛项 19、chip 14、输入 15、textarea 16；桌面 body 14、小岛标题 24、列表 17。
- StarMap.tsx：新增 `backgroundStars`（LCG 确定性 340/手机 220 条星尘，白/青/金微点）+ defs 渐变（`space-vignette` 径向、`nebula-cyan`、`nebula-violet`）作为深空底；星团加 `cluster-nebula` 光晕 + `cluster-halo` 冷蓝虚线星座环；`NodeGlyph` 重写为星（未点亮冷蓝小星、想探索青虚线环、已点亮暖金+2.1×光晕、精通亮金十字星芒+双环、不想探索红×、暂缓紫点横线、隐藏暗灰虚线框）；节点基准半径 5.8/5/2.9/3.9（紧凑 ×1.5）；选中环、bloom、边箭头、选中线用星金。
- constants.ts：PALETTE/STATUS_COLORS 改为深空星色；`statusColor` 等保持接口不变。
- index.html theme-color 改 `#070a14`、color-scheme `dark`；vite.config.ts manifest theme/background 改 `#070a14`；`public/favicon.svg`、`icons/icon-192.svg`、`icon-512.svg` 重画为深空星点 + 金星 + 十字芒。
- 验证：tsc 0 / eslint 0 / vitest 71 测试 0 / build 0 / privacy 70 文件 0 / Playwright 7/7；截图 `docs/screenshots-v8/`：desktop-home / desktop-states / desktop-detail / mobile-home / mobile-island / mobile-detail（1440×900@1.5x、375×812@1.5x）；手机实测计算字号 body 15、brand 18、tab 14、island item 19、detail chip 14、textarea 16。
- 未验证：真机；低端机帧率；用户主观「像星图」。未做浅色主题；未提交远端。

### v8 复核后修正（guard-ui 只读复核，同日）
- 复核指出的问题全部已修并重验：
  1. 详情里状态 chip 高亮仍是旧 `--ink`（被映射成深空底 → 黑底黑字不可见）→ 改 `STATUS_META[s].color`（金/青/紫/红）底 + 深字；`uiStore.STATUS_META` 仍残留旧纸本颜色（`#1b1a17` 等）→ 换成深空星色；实测激活 chip `bg rgb(255,210,122)` / `color rgb(7,10,20)`。感受/是否想再做 chip 同步改金底深字。
  2. 手机岛抽屉头部「← 回全景」被 `.drawer-head .btn--ghost { width:44px }` 压成 44px 溢出 → 改为只对直接子按钮生效，岛抽屉按钮 `width auto / 40px 高 / padding 0 12`；实测按钮 rect x=269 right=359 w=90 不溢出。
  3. 缩放条亮青过亮抢主强调 → filter-range accent 改 `--star-blue` + opacity 0.85，focus 时才青。
  4. 未点亮 260 个冷蓝点大小完全一样显点云 → 按 id 做确定性星等微差 r×0.82–1.32。
  5. 自定义体验弹窗边框 `var(--ink)`（深空下不可见）→ 改 `var(--rule)`；圆角统一 6。
- 复跑：tsc 0 / eslint 0 / vitest 71 测试 0 / build 0 / privacy 70 文件 0 / Playwright 7/7；重拍 `docs/screenshots-v8/` 6 张。
- 未验证：真机；低端机帧率；用户主观。未提交远端。

### v9 · 2026-12-20 用户「色彩还行，但点和圈太普通、没有有意思的交互/设计感、细节像没设计过」
- 保留深空配色；只在细节/交互上动：
  - 新增 `src/components/StatusStar.tsx`：`StatusStar`（7 种状态星样，筛选 14px / 详情 15px）与 `SparkStar`（品牌四芒星 16px 顶栏标题旁）。
  - 筛选面板「状态」7 个 chip、详情 6 个状态按钮内嵌星样；筛选横向星+字（`.status-chip-chip`），详情竖卡星上字下（`.status-chip:has(svg)`）。就地教学，不做独立图例面板。
  - StarMap 桌面悬停「星名片」（HTML 浮层，`data-testid="star-tip"`）：160ms 延迟、单 ref 定时器（非 260 个 timer）、196px 宽 + `--rule` 细边 + 2 行摘要；`placeTip()` 8 方位避让 17 星团/题注，否则 16px 网格扫全画布取最近空位；`clampTip` 夹边。移开关闭、点击后抑制至移开、聚焦也弹、Esc 无需（失焦即关）。hover 态星体 brightness 1.25、星标签变亮。
  - 选中星：保留环 + 新增一次 620ms `select-pulse` 脉冲（`@keyframes select-pulse`，只播一次、reduced-motion 降为 0.01ms）。
  - 状态变更反馈：`DetailDrawer.handleStatus` 任何状态都 `triggerBloom(node.id)`（不再只亮星/精通）。
  - 实测：hover 卡出现/移开消失/点击后不残留；`placeTip` 6 个抽样里 5 个不压题注、0 越界；详情 chip 星样 6、筛选 7、手机详情 6。
- 复核后修正：hover 卡从 248px 金边面板块 → 196px `--rule` 细边小卡，并去掉「点一下，翻开它的故事」提示行；placeTip 加网格兜底（原先 6 个抽样 4 个压题注）。
- 复跑：tsc 0 / eslint 0 / vitest 71 测试 0 / build 0 / privacy 71 文件 0 / Playwright 7/7。截图 `docs/screenshots-v9/`：desktop-home / desktop-hover / desktop-detail / desktop-filter / mobile-home / mobile-detail。
- 「隐私」按「设计感」理解（同音转写），已在回复说明；未提交远端；无 git。

### v10 · 2026-12-20 用户「完全不像星星/行星/恒星/卫星，就是普通圆圈」→ 星体造型重做
- `StarMap.NodeGlyph` 重写为 7 种星体：unlit 暗蓝微星（十字芒+核心+淡晕）；wish 带环行星（椭圆后环+球+高光+前弧，-22°）；lit 四芒恒星（十字芒+金晕+亮核）；mastered 八芒亮星（长芒+45° 短芒+大晕+白核）；avoid 红环+斜杠；paused 紫月牙+伴星；hidden 虚线暗环+微核；compact ×1.35。
- 星团默认不再画圆圈：`computeGalaxy` 增加 `constellations`（每簇最近邻 ≤8 条、长度<58、度≤2），`StarMap` 渲染 `.constellation`（淡蓝 0.16），悬停/进岛才渲染 `.cluster-halo` 虚线环；进岛该簇连线变金；中心「我」加北极星式八芒。
- `StatusStar.tsx` 重写同款星体（wish 带环行星/avoid 环斜杠/paused 月牙/hidden 虚环等）；筛选与详情 chip 用 16px。
- 护栏复核后：星云光晕 0.07→0.05（active 0.13→0.09），选中/进岛环半径 +4、宽 1.25，chip 15→16；避免岛内月牙/行星与环相压与三团光晕连片。
- 清理：StarMap 移除未用的 `statusColor` 导入；`constellations` 循环加 undefined 守卫；`StatusStar` 的 `starPath` 不再导出（修 react-refresh 警告）并给 fallback 颜色（tsc strict）。
- 复跑：tsc 0 / eslint 0 / vitest 71 测试 0 / validate:data 0 / build 0 / privacy 71 文件 0 / Playwright 7/7；截图 `docs/screenshots-v10/`（desktop-home / desktop-states / desktop-island / mobile-home / mobile-detail）。
- 未验证：真机；低端机帧率；用户主观。未提交远端；无 git。

