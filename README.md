# 人生体验星图（Life Experience Map）

自用优先、手机电脑可同步、默认私密、可开源的人生体验关系地图网站。把人类各种体验结构化地聚合成一张可探索的星图：点亮你做过的、标记想做的、避开不想碰的，未点亮的部分就是未知探索空间。

**在线使用**：<https://dx2020z.github.io/life-experience-map/>

## 特性

- 260 个公共体验节点，17 个一级分类，节点之间有相似 / 前置 / 互补 / 冲突关系
- 星图（SVG 星团布局 + 缩放 / 平移 / 点击选星 / 关系线）
- 状态：想探索 / 已点亮 / 常做精通 / 不想探索 / 暂缓 / 隐藏；可写感受、故事、日期、证据、是否想再做
- 多维筛选：分类、标签、成本、时间、精力、社交、风险、室内外、年龄、状态
- 邻接推荐（带理由）、桥接探索（找两个已点亮体验之间的空白节点）
- 自定义体验节点（默认私有）
- 本地 IndexedDB 即时保存；JSON 导入 / 导出（合并 / 覆盖）
- GitHub secret Gist + 客户端加密（AES-GCM 256，PBKDF2-SHA256 600,000 次）手动同步
- PWA：可离线打开、可安装到手机桌面
- 响应式：桌面 / 平板 / 手机

## 快速开始

```bash
# 需要 Node >= 22.12 与 pnpm 11
pnpm install
pnpm dev          # 开发
pnpm build        # 构建到 dist/
pnpm preview      # 预览构建产物
pnpm typecheck    # 类型检查
pnpm lint         # ESLint
pnpm test         # Vitest 单测
pnpm test:e2e     # Playwright E2E（本机 Chrome，需要先 build）
pnpm validate:data  # 校验体验库
pnpm privacy:scan   # 隐私扫描（构建产物 + 源码）
```

## 部署到 GitHub Pages

1. 推到 GitHub 仓库，默认分支 `main`；
2. 仓库 Settings → Pages → Build and deployment → Source 选 **GitHub Actions**；
3. `.github/workflows/deploy.yml` 会自动构建并发布（`BASE_PATH=/<仓库名>/`）。

## 手机 + 电脑同步（一次配置，之后自动拉取）

1. 在任意设备打开 <https://dx2020z.github.io/life-experience-map/>，右上角「设置」。
2. 到 GitHub → Settings → Developer settings → Personal access tokens → **Tokens (classic)**，只勾选 **`gist`** 一个权限，生成并复制令牌（以 `ghp_` 开头）。
3. 在设置里填入：**同步令牌**（刚生成的）+ **同步密码**（自己定，至少 8 位，两台设备要一样），点「保存本机凭据」。
4. 点「立即同步」：首次会在你的 GitHub 下自动创建一个隐藏 Gist 并显示「同步编号」，点「复制同步编号」。
5. 手机打开同一个网址 → 设置：填**同一个令牌**、**同一个同步密码**，粘贴**同步编号**，点「立即同步」。
6. 两端都勾选「打开时自动拉取」：以后打开 App 会自动取最新；在一台设备改完，到设置点「立即同步」上传。

隐藏 Gist 不等于私密：内容是用同步密码在你本机加密后再存的，令牌和密码只保存在各自设备浏览器里，不会上传。**同步密码忘了就读不回远端数据**，请自己留好。

## 同步配置（GitHub secret Gist）

1. GitHub → Settings → Developer settings → Personal access tokens → **Tokens (classic)** → 勾选 **`gist`** 一个 scope；
2. 打开网站 → 设置 → 填入 Token 与一个至少 8 位的同步密码 → 保存凭据；
3. 点「立即同步」：首次会在你的 GitHub 下创建一个 **secret gist** 并记住 Gist ID；
4. 手机打开同一网址 → 设置里填同一个 Token、同一个密码、同一个 Gist ID → 点「立即同步」；
5. 可选勾选「打开时自动拉取」（只拉取不推送；推送永远由你手动触发）。

**安全说明（务必读）**：GitHub 的 secret gist **不是私有的**——任何拿到链接的人都能读。因此数据在离开浏览器前会用你的同步密码加密（AES-GCM 256），Gist 里只有密文。安全性取决于同步密码的强度。Token 与密码只存在本机 IndexedDB 的 `deviceSecrets` 中，不进入导出文件、不同步、不上传。

**合并规则**：节点级最后写入胜出（LWW）+ 删除墓碑（tombstone）；两台设备同时改同一节点时按更新时间保留，冲突记录在设置页。第一版不做实时同步，也不在修改后自动推送。

## 数据与隐私

- 默认私密：未配置同步时，应用不会发出任何 GitHub 请求；
- 导出文件包含你的个人记录，请勿公开；
- 换设备：导出 JSON → 新设备导入；或配置同一 Gist 同步。

## 目录结构

```
src/core/        纯逻辑：类型、schema、合并、推荐、桥接、筛选、统计
src/storage/     IndexedDB、设备凭据、导入导出
src/sync/        加密信封、Gist 适配器（唯一出现 gist 字样的业务代码）
src/state/       zustand 状态（vault / ui / sync）
src/components/  界面组件
src/data/        公共体验库（experience-library.json）
docs/            PRD、反省、大神指令、质量自检、CHANGELOG
scripts/         validate-data、privacy-scan
tests/           Vitest 单测
e2e/             Playwright
```

## 开源许可

- 代码：[MIT](./LICENSE)
- 体验库数据（`src/data/experience-library.json`）：[CC BY-SA 4.0](./data/LICENSE)

## 第一版不做什么

账号系统、后端、公开个人主页、社区 / 排行榜 / UGC 审核、AI 功能、实时协作、多语言。数据结构和适配器接口已为后续公开版预留，但第一版不实现。
