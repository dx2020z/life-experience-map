# 人生体验星图（Life Experience Map）· 产品需求文档 PRD v0.1

> 状态：**待用户确认**（确认前不写代码）
> 日期：2026-12-19
> 项目子目录：`life-experience-map/`（本项目所有文件只放在这里，项目根目录不放任何东西）
> 上游输入：用户 2026-12-19 提供的「需求基线」全文（8 节）

---

## 0. 这份文档要回答什么

1. 你的需求基线**逐条是否准确**、哪里需要修正或补全；
2. 这个产品的**定位**是什么、为谁做、不做什么；
3. 第一版（MVP）的**数据模型、功能范围、验收标准**；
4. **分几步开发**、每步交付什么、怎么算过关。

配套文档：
- `02-自我反省.md`：对方案的反省、备选对比、失败侦察、修正记录；
- `03-大神指令.md`：wish-to-code 产出，可直接交给下一个 AI 执行的技术方案；
- `04-质量自检.md`：wish-to-code 质量清单逐项自检结果。

---

## 1. 需求基线核对

结论：**8 节基线整体准确，可以直接作为需求基线**。以下逐条标注「准确 / 需修正 / 待确认」。

| # | 基线内容 | 判定 | 说明 |
|---|---|---|---|
| 1 | 核心目标：结构化人类体验关系地图；点亮/想探索/不想/暂缓/隐藏；未点亮=未知探索空间；自用优先 | ✅ 准确 | 无修改。补充：地图要同时承载「记录」和「探索」两种动作，二者不冲突 |
| 2 | 体验库：多层分类+标签、节点关系、多维筛选、邻接推荐、桥接探索、自定义节点 | ✅ 准确 | 补充：**关系数据要稀疏**，种子库不追求「每个节点都有 4 种关系」；推荐算法在关系稀疏时用「同分类/同标签」兜底 |
| 3 | 个人数据：7 种状态、4 种感受、故事/日期/证据/是否想再做、可删改、导入导出、默认私密、公开必须显式 | ✅ 准确 | 补充：**「未点亮」不存记录**（无记录即未点亮），其余 6 种状态存显式记录；删除用 tombstone，不物理删除 |
| 4 | 形态：网站 + GitHub Pages + 开源代码与体验库；第一版不做多用户/社区/复杂后端；自用优先 | ✅ 准确 | 无修改 |
| 5 | 同步：静态前端 + IndexedDB + 体验库 JSON + GitHub 私有 Gist + 本地加密 + 最小权限 Token + 同步密码 + 打开时/手动同步 + tombstone + 节点级时间戳合并 | ⚠️ **需修正一处** | **GitHub 没有「私有 Gist」**：Gist 只有 public 和 secret 两种，**secret gist 不是私有的**，任何拿到 URL 的人都能看（GitHub 官方文档原文：*Secret gists aren't private.*）。所以「私有」**只能靠客户端加密保证**，gist 本身要当作公开可读的容器。见 §6 |
| 6 | 公开版低成本演进：本体/个人数据分离、稳定 ID、schema 版本、自定义节点默认私有、存储与同步适配器、权限模型预留、显式确认、AI 可选插件 BYOK、Gist 不硬编码进业务层、库与代码分开授权、第一版不做账号/审核/UGC/排行榜 | ✅ 准确 | 全部采纳为**设计约束**，但**不在第一版实现**。见 §7 |
| 7 | MVP 边界：可打开、星图、点亮/想探索/隐藏/删除/修改、IndexedDB、JSON 导入导出、Gist 加密同步、手机电脑可用、200–300 种子、默认私密、不做后端/账号/社区/AI 自动上传 | ✅ 准确 | 补充：**PWA（离线+可安装）** 建议纳入 MVP（手机可用性的成本最低方案）；体验库实际目标 **240–300 个**，宁少勿凑 |
| 8 | 一句话总结 | ✅ 准确 | 无修改 |

**一句话定位（沿用你的总结并收紧）**：

> 一个**自用优先、手机电脑可同步、默认私密、可开源**的人生体验星图网站：把人类体验做成一张可探索的关系地图，点亮做过的、标记想做的、避开不想碰的，并让下一步往哪探索一目了然。第一版是静态前端 + IndexedDB + 加密 secret Gist 同步，不引入自建后端。

---

## 2. 产品定位

### 2.1 是什么

- **一个「人生体验的探索地图 + 私人记录本」**：公共体验库提供结构化本体（节点+关系+维度），个人层只记录「我与这个体验的关系」。
- **作品 + 工具**：开源代码与体验库是分发方式；网站本身是工具形态。
- **本地优先**：数据默认只在本机浏览器；联网只在用户显式配置并触发同步时发生。

### 2.2 不是什么（非目标）

- ❌ 不是打卡/习惯养成 App（不要求连续打卡、不做提醒推送）；
- ❌ 不是心理测评、人格测试、人生规划课程；
- ❌ 不是社交平台/社区（第一版无账号、无关注、无评论、无排行榜、无 UGC 审核）；
- ❌ 不是旅行/消费导购（不接广告、不做预订）；
- ❌ 不做「AI 自动生成并公开」：AI 最多是后续可选插件，只产出私密草稿，默认不上传。

### 2.3 目标用户

- **第一用户：你本人**（00 后，喜欢探索、记录、复盘；手机+电脑双端使用）。
- **开源后的次要用户**：有同样「想体验更多、但不想稀里糊涂过一生」倾向的自用者；他们可以 fork 后部署自己的站点、用自己的同步。

### 2.4 核心使用场景

1. **浏览未知**：打开星图，看到一片未点亮的体验星域，按分类/成本/时间/风险筛选，找到「今天/这个月可以试」的。
2. **记录已做**：点开一个节点 → 点亮 → 写故事/日期/感受/是否想再做。
3. **探索推荐**：从已点亮节点出发，看「相似/互补/下一步」的未点亮节点。
4. **桥接探索**：选两个已点亮领域，找出两者之间的空白节点（共同邻居/路径上的未点亮节点）。
5. **避开与暂缓**：标记不想探索、暂缓、隐藏，地图上仍保留但弱化或收起，避免反复被推荐。
6. **双端同步**：电脑上记完 → 手机上打开应用 → 拉取并解密 → 看到最新；手机上改 → 手动推送。
7. **迁移与备份**：导出 JSON 备份；换设备/换浏览器导入。

---

## 3. 核心概念与数据模型（第一版）

> 所有 schema 带 `schemaVersion`，存进 IndexedDB、导出文件、同步信封三处保持一致。

### 3.1 公共体验节点 `ExperienceNode`（只读，随网站发布）

```ts
interface ExperienceNode {
  id: string;              // 稳定 ID，如 "exp.nature.hiking.sunrise"；发布后不改
  name: string;            // 中文名
  summary: string;         // 一句话说明（≤60 字）
  categoryPath: string[];  // 多层分类，如 ["自然","山野","徒步"]
  tags: string[];          // 自由标签，如 ["独处","早起","体力"]
  dimensions: {
    cost: 0|1|2|3|4|5;        // 0 免费 → 5 高花费
    time: 0|1|2|3|4|5;        // 0 分钟级 → 5 长期/多年
    energy: 0|1|2|3|4|5;      // 0 低耗 → 5 高耗
    social: 0|1|2|3|4|5;      // 0 纯独处 → 5 强社交
    risk: 0|1|2|3|4|5;        // 0 无风险 → 5 高风险（含安全/法律/健康）
    setting: "indoor"|"outdoor"|"both"|"virtual";
    ageRange: "all"|"teen"|"adult"|"senior"|"mixed"; // 或 {min,max}
  };
  relations: Array<{
    type: "similar"|"prerequisite"|"complement"|"conflict";
    target: string;         // 指向另一个节点 id
    weight?: number;        // 0..1，默认 0.5
  }>;
  attribution?: string;     // 来源/贡献者（可选）
  createdAt?: string;
  updatedAt?: string;
}
```

- **关系语义**：`similar` 相似；`prerequisite` 前置（有向，source 是 target 的前置）；`complement` 互补；`conflict` 冲突/互斥（如时间、价值观、健康）。
- **关系存储**：只存一条有向边在 source 上；读取时建邻接表（similar/complement/conflict 视为无向，prerequisite 保持有向）。
- **数据文件**：`data/experience-library.json`（可拆 `data/nodes/*.json` 后构建合并，第一版单文件亦可）。

### 3.2 个人记录 `UserRecord`

```ts
type NodeStatus = "wish" | "lit" | "mastered" | "avoid" | "paused" | "hidden";
// 未点亮 = 无记录（不存 unlit）

type Feeling = "like" | "neutral" | "dislike" | "complex";

interface UserRecord {
  nodeId: string;          // 公共节点 id 或自定义节点 id
  status: NodeStatus;
  feeling?: Feeling;
  story?: string;          // 自由文本，≤5000 字
  dates?: string[];        // ISO 日期（YYYY-MM-DD），可多个
  evidence?: Array<{ type: "text"|"url"; value: string }>; // 证据，文本或链接
  wantAgain?: boolean;
  createdAt: string;       // ISO datetime
  updatedAt: string;       // ISO datetime
  deletedAt?: string;      // tombstone 时间；存在即已删除
  schemaVersion: 1;
}
```

### 3.3 自定义节点 `CustomNode`

```ts
interface CustomNode extends Omit<ExperienceNode, "id"> {
  id: string;              // "custom:<uuid>"
  custom: true;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  schemaVersion: 1;
}
```

- 默认私有；**不参与**公共库校验；可参与关系（自定义节点可指向公共节点，公共节点不能指向自定义节点）。
- 后续「申请晋升公共节点」只预留字段，不实现。

### 3.4 本地库与设置

```ts
interface VaultSnapshot {
  schemaVersion: 1;
  exportedAt?: string;
  deviceId: string;        // 设备本地生成，用于同步诊断
  records: Record<string, UserRecord>;
  customNodes: Record<string, CustomNode>;
  settings: {
    theme: "dark"|"light"|"system";
    reducedMotion?: boolean;
    lastExportAt?: string;
  };
  sync?: { gistId?: string; lastSyncAt?: string; lastSyncStatus?: "ok"|"error"; }; // 不含 token/密码
}
```

**凭据单独存**（`deviceSecrets` 存储区，永不进导出/同步/仓库）：`{ token?: string; passphrase?: string }`。

### 3.5 存储与同步适配器（只留接口，不提前实现未来后端）

```ts
interface VaultStorage {            // 本地持久化
  load(): Promise<VaultSnapshot>;
  save(snapshot: VaultSnapshot): Promise<void>;
}
interface SyncAdapter {             // 远端同步（GistAdapter 第一版实现；未来 SupabaseAdapter 等）
  pull(): Promise<EncryptedEnvelope | null>;
  push(env: EncryptedEnvelope): Promise<void>;
}
```

- 业务层（store/actions）**只依赖 `VaultStorage` 与 `SyncAdapter` 接口**，不 import `fetch`/Gist 细节。
- `LocalAdapter` = IndexedDB（`idb` 封装）；`GistAdapter` = GitHub REST `/gists`。

### 3.6 合并规则（同步与导入共用）

- **节点级 LWW**：同一 `nodeId` 取 `updatedAt` 较新者；相等时取本地并记录冲突日志（不丢数据，保留 `conflictCopy` 可选，第一版只记日志）。
- **tombstone**：`deletedAt` 比对方 `updatedAt` 新 → 删除生效；反之 → 对方更新，视为重新创建/恢复。
- **自定义节点**：id 为 uuid，天然不冲突；同 id 仍按 LWW。
- **tombstone 清理**：保留 180 天后可清理（第一版提供手动清理，不自动）。
- 合并函数为**纯函数**，输入两份快照输出合并结果 + 冲突日志，便于单测。

---

## 4. 功能范围

### 4.1 MVP 内（第一版必须做）

| 模块 | 功能 | 验收要点 |
|---|---|---|
| 星图 | D3 力导向关系图；缩放/平移/拖拽；按分类着色；节点大小/亮度体现状态；点击选中；详情面板；搜索定位 | 240+ 节点渲染不卡（≥30fps 桌面，交互响应 <100ms）；键盘可选中节点 |
| 状态操作 | 点亮 / 想探索 / 常做精通 / 不想探索 / 暂缓 / 隐藏 / 删除；感受、故事、日期、证据、是否想再做 | 每次操作立即写 IndexedDB；刷新后不丢；删除有确认，写 tombstone |
| 筛选 | 分类多选、标签、成本/时间/精力/社交/风险、室内外、年龄段、状态 | 组合筛选实时生效；结果数显示 |
| 邻接推荐 | 从已点亮节点出发，按关系权重+维度相似度推荐未点亮节点 | 给出「为什么推荐」的一句话依据（如「与你点亮的 X 相似」） |
| 桥接探索 | 选两个已点亮节点/领域，找路径上的未点亮节点或共同邻居 | 无结果时给明确空状态，不报错 |
| 自定义节点 | 新建/编辑/删除自定义体验；可设分类、维度、关系 | 默认私有；出现在星图与列表；可导出 |
| 本地存储 | IndexedDB 即时保存；首次加载空状态引导 | 刷新/重启浏览器数据仍在（同源） |
| 导入导出 | 导出 JSON（不含凭据）；导入校验 + 合并/覆盖两种模式 | 非法 JSON 有错误提示；导入后数量可核对 |
| Gist 同步 | 配置 token/gistId/同步密码；手动同步（拉取→解密→合并→推送）；打开时可选自动拉取；显示上次同步时间/状态 | mock 测试全绿；真实 Gist 需用户自测（见风险） |
| 手机可用 | 响应式布局；底部抽屉详情；触控缩放；PWA 可安装 | 375px 宽不横向滚动；Lighthouse 移动端可安装 |
| 隐私 | 默认私密；无任何自动上传；同步仅用户触发；凭据仅本机 | 断网可用；未配置同步时零网络请求（体验库静态资源除外） |
| 开源 | README、LICENSE（代码）、体验库单独授权（CC BY-SA 4.0 建议）、GitHub Pages workflow | 构建产物可部署；仓库无个人数据 |

### 4.2 明确不做（第一版）

账号系统、后端、多用户、公开个人主页、UGC 审核/举报、排行榜、AI 功能（含 BYOK 插件）、实时协作/CRDT、复杂冲突 UI、i18n 多语言、导入其他平台数据、评论/分享到社交平台、移动原生 App。

---

## 5. 推荐与探索算法（第一版）

- **邻接推荐**：对每个已点亮（含 mastered）节点，取其 `relations`（similar/complement 权重高，prerequisite 次之，conflict 不推荐）；对未点亮候选累计分数；再叠加维度距离（成本/时间/精力/社交/风险的加权差，越小越相似）与同分类/同标签加分。输出 Top N，每条附「推荐理由」。
- **桥接探索**：输入两个已点亮节点 A、B（或两个分类）：
  1. 找 A、B 的共同未点亮邻居（二跳桥）；
  2. 若没有，在图上做 BFS 找 A→B 路径（限制 3 跳），路径上的未点亮节点作为候选；
  3. 仍无，退回「同分类交集」的未点亮节点，并标注「弱桥接」。
- **确定性**：同输入同排序（排序键固定，不依赖随机）；分数与理由可单测。

---

## 6. 同步与安全方案（修正版）

### 6.1 事实修正

- GitHub Gist 只有 **public / secret** 两种；**secret gist 不是私有的**（拿到 URL 即可读）。所以：
  - 我们**必须**在数据离开浏览器前完成加密；
  - 仓库/README 要明确告诉用户：secret gist 只是「不公开列出、不可搜索」，**不等于私密**；安全边界完全在客户端加密和密码强度上。
- **Token 权限**：GitHub 官方文档的 fine-grained PAT 权限表里，`Gists` 只列出了写端点（`POST/PATCH/DELETE /gists` 等），没有列出 `GET /gists/{gist_id}`；OAuth scope 文档写 `gist` scope 授予写权限。**结论：第一版使用 classic PAT，仅勾选 `gist` 一个 scope**；这是目前可确认能读写 gist 的最小权限做法。若用户实测 fine-grained token 也能读，可在后续放宽并更新文档。
- 官方文档依据：GitHub Docs「Creating gists」（secret gist 说明）、「Scopes for OAuth apps」（`gist` scope）、「Permissions required for fine-grained PATs」（Gists 用户权限表）。

### 6.2 加密

- **WebCrypto**：`AES-GCM` 256 位加密；密钥由同步密码经 `PBKDF2-SHA256` 派生（**600,000 次迭代**，每份数据随机 16 字节 salt）；每次加密随机 12 字节 IV。
- 信封格式：`{ v:1, kdf:{ name:"PBKDF2", hash:"SHA-256", iterations:600000, salt:b64 }, cipher:{ name:"AES-GCM", iv:b64 }, data:b64 }`。
- 明文只含 `VaultSnapshot`（不含 token/passphrase）。
- 同步密码**不落盘明文**到导出/同步；仅可保存在本机 `deviceSecrets`（用户可清除）。token 同样只存本机。
- 错误处理：密码错误 → 解密失败 → 明确提示「同步密码不对或数据损坏」，不覆盖本地数据。

### 6.3 Gist 同步流程

- 配置：用户输入 classic PAT（`gist` scope）、可选填 gistId、同步密码；首次可「创建新 secret gist」或「使用已有 gist」。
- 文件：`life-experience-map.enc.json`（单文件，加密信封）。
- 拉取：`GET /gists/{id}` → 取文件 content → 解密 → 合并 → 写本地；若合并结果与远端不同，再推送。
- 推送：读本地快照 → 加密 → `PATCH /gists/{id}`（或首次 `POST /gists`）。
- 触发：打开应用时自动拉取（配置了同步且用户开启「打开时同步」）；手动「立即同步」按钮（拉取→合并→推送）；**不做修改后自动推送**。
- 并发：节点级 LWW + tombstone；快照级不保证不丢（拉取-合并-推送减少概率）；冲突日志显示在设置页。
- 限流/失败：显示 GitHub 返回的错误信息；不静默失败；离线时不影响本地使用。
- 大小：Gist API 单文件 >1MB 会截断返回（官方文档），所以同步 JSON 必须保持紧凑（只存非空字段），并在超过 512KB 时在设置页警告（建议导出备份）。

### 6.4 隐私默认值

- 未配置同步 = 零网络（除静态资源）。
- 不上报任何统计/埋点。
- 导出文件明确标注「含个人记录，请勿公开」。
- 公开版/分享功能第一版不做；数据结构预留 `visibility` 字段但不使用。

---

## 7. 面向公开版的分层（只预留，不实现）

1. **本体 / 个人数据分离**：`data/`（公共库）与 `VaultSnapshot`（个人）物理分文件。
2. **稳定 ID**：公共节点 id 发布后不改；自定义节点 `custom:<uuid>`。
3. **schemaVersion**：节点、记录、快照、信封四处带版本，读取时校验。
4. **适配器**：`VaultStorage` / `SyncAdapter` 接口；Gist 逻辑只在 `GistAdapter` 内。
5. **权限模型预留**：`UserRecord.visibility?: "private"|"anonymous"|"status-only"|"story"`，第一版不读取、不导出、不上传，仅留字段。
6. **AI 插件预留**：不做接口，只在 README 写明未来方向（BYOK，只产私密草稿）。
7. **授权分离**：`LICENSE`（代码，MIT）与 `data/LICENSE`（体验库，CC BY-SA 4.0，建议）分文件；用户确认前不写死。
8. **不硬编码 Gist**：业务层不出现 `gist` 字样与 `fetch`。

---

## 8. 体验库种子数据规格

- **数量**：240–300 个节点（目标 260），宁缺毋滥，不凑数。
- **分类**：一级 10–14 类，二级 40–60 类；示例一级：自然户外、运动挑战、旅行远行、美食饮品、艺术创作、音乐舞蹈、阅读写作、影音游戏、社交关系、情感亲密、家庭亲情、职业成就、学习技能、生活仪式、身心内省、冒险风险、遗憾错过、城市场所、动物自然、手工匠造、收藏审美、公益助人、跨文化语言、里程碑、小确幸。
- **维度**：每个节点 7 个维度全部填写；风险类节点在 `summary` 或 `note` 里写明风险提示（不鼓励）。
- **关系**：平均每个节点 ≥1 条关系，总关系 ≥300 条；关系目标必须存在；`similar`/`complement` 至少占一半。
- **质量**：每个节点 `name` 唯一、`summary` 具体可读、无重复节点；由 `npm run validate:data` 脚本校验（数量、唯一性、关系目标、维度范围、分类层级）。
- **来源**：全部原创编写，不抄他人版权文本；开源时按体验库授权发布。

---

## 9. 验收标准（可检验）

### 9.1 功能验收（自动化 + 手工）

| 编号 | 验收项 | 检验方式 |
|---|---|---|
| A1 | 星图可打开并渲染全部种子节点 | Playwright 截图 + DOM 节点数断言 = 库节点数 |
| A2 | 点亮/想探索/隐藏/删除/修改可操作并持久化 | Playwright 操作 → 刷新页面 → 状态仍在 |
| A3 | 删除写 tombstone，双端合并后不复活 | Vitest：构造两份快照合并，断言删除生效 |
| A4 | 导入/导出往返一致 | Vitest + Playwright：导出→清库→导入→节点/记录数一致 |
| A5 | 同步信封加解密往返一致；错误密码失败 | Vitest（WebCrypto + fake-indexeddb） |
| A6 | GistAdapter 用 mock fetch 完成 pull/push/首次创建 | Vitest：断言 URL、方法、headers、body |
| A7 | 筛选组合生效 | Vitest 纯函数 + Playwright 交互 |
| A8 | 邻接推荐/桥接探索给出理由且确定性 | Vitest 固定样例断言 |
| A9 | 手机视口可用 | Playwright 375×812：无横向滚动、按钮可点 |
| A10 | 断网可用（PWA 缓存） | Playwright 离线模式重载页面 |
| A11 | 构建产物无凭据/个人数据 | 构建后 grep + 隐私扫描脚本 |
| A12 | GitHub Pages workflow 存在且构建命令正确 | 读文件 + 本地 `npm run build` 成功 |

### 9.2 质量门槛

- `npm run typecheck` 退出码 0；
- `npm run test` 全部通过（至少覆盖 core/storage/crypto/merge/sync mock）；
- `npm run build` 成功，产物可 `npm run preview` 打开；
- `npm run test:e2e` 通过（本机 Chrome/Edge，Playwright `channel`）；
- 隐私扫描（脚本）无命中：无 token、无密码、无个人路径、无真实 Gist ID；
- 单文件不超过 400 行（React 组件不超过 300 行），核心逻辑与 UI 分离。

### 9.3 手工验收（用户做）

1. 电脑打开站点 → 浏览星图 → 点亮 3 个体验 → 写故事；
2. 导出 JSON；清空站点数据；导入 JSON → 恢复；
3. 配置 Gist 同步 → 推送 → 手机打开同一站点 → 拉取 → 看到数据；
4. 手机改一条 → 推送 → 电脑拉取 → 合并正确；
5. 两台设备同时改同一节点 → 同步后按更新时间保留，冲突日志可见；
6. 断网打开仍可使用（PWA）。

---

## 10. 分步开发计划

> 每步结束都要有「退出检查」；不通过不进下一步。每步改动写 `docs/CHANGELOG.md`（按用户习惯保留开发日志）。

| 里程碑 | 内容 | 退出检查 |
|---|---|---|
| **M0 文档确认** | 本 PRD、反省、大神指令、质量自检 | 用户确认 §12 的 D1–D4；确认前零代码 |
| **M1 工程骨架** | Vite 8 + React 19 + TS 6.0.3 + Vitest + Playwright + vite-plugin-pwa；目录结构；设计 token（CSS 变量）；`npm run typecheck/test/build` | 三个命令全绿；空壳页面可打开 |
| **M2 领域核心** | schema（zod）、id、merge+tombstone、推荐、桥接、筛选、统计；纯函数 | Vitest 覆盖全部核心分支；固定样例断言 |
| **M3 体验库** | 260 节点 + ≥300 关系；`validate:data` 脚本；数据加载器 | 校验脚本退出码 0；抽检 20 个节点无重复/无错别字 |
| **M4 存储与加密** | IndexedDB adapter（idb）、deviceSecrets、WebCrypto 加解密、导入导出 | fake-indexeddb 单测；导出/导入往返测试 |
| **M5 UI 主体** | 星图（d3-force/zoom/drag + SVG）、详情抽屉、状态操作、筛选、列表、推荐、桥接、自定义节点 | Playwright 主流程通过；移动端视口通过 |
| **M6 Gist 同步** | GistAdapter（mock 测试）、同步设置页、拉取合并推送、错误/冲突提示 | mock 全绿；真实 Gist 由用户自测并记录 |
| **M7 PWA + 细节** | Service Worker、离线、可安装、无障碍、加载/空/错误态、主题 | 离线重载通过；Lighthouse 基本项 |
| **M8 端到端 + 发布准备** | E2E 全流程、隐私扫描、README/LICENSE、GitHub Pages workflow、CHANGELOG | 构建产物检查通过；workflow 文件审查通过 |
| **M9 交付** | 交付报告（做了什么/验证了什么/没验证什么）、用户验收清单 | 用户手工验收 §9.3 |

---

## 11. 风险与未决问题

| 风险/未决 | 影响 | 处理 |
|---|---|---|
| secret gist 并非私有 | 数据泄露风险 | 强制客户端加密；README 明示；密码强度提示 |
| fine-grained PAT 对 Gist GET 支持不明确 | 用户按教程建 token 失败 | 第一版用 classic PAT + 仅 `gist` scope；文档写清 |
| 真实 Gist 同步无法在无凭据环境自测 | 交付时只能保证 mock 通过 | 交付时标注「真实 Gist 未验证」，由用户按 §9.3 验证；出错时提供排查清单 |
| 体验库 260 条内容质量 | 数量达标但质量差 | 分批编写+校验脚本+抽检；不凑数，可接受 240 下限 |
| 关系稀疏导致推荐质量 | 推荐不准 | 维度相似度兜底；关系随数据迭代 |
| IndexedDB 被清 | 数据丢失 | 导出备份提醒（上次导出时间）；同步兜底 |
| 移动端性能 | 星图卡顿 | 首版 SVG + 力导向；节点 ≤300；移动端降低动画/减少同时渲染 |
| 用户审美偏好未知 | 返工 | 先做保守深色星图；CSS 变量可换主题；出首版截图确认 |

---

## 12. 需要你确认的 4 个决策（确认后才写代码）

| 编号 | 决策 | 我的建议 | 备选 |
|---|---|---|---|
| **D1** | 产品名与子文件夹名 | `life-experience-map` / 中文「人生体验星图」 | 你给名字，我改 |
| **D2** | 技术栈 | React 19 + Vite 8 + TypeScript 6.0.3 + D3 7 + idb + vite-plugin-pwa + Vitest + Playwright | 纯 Vanilla TS + Canvas（更轻但 UI 状态复杂后维护差） |
| **D3** | 同步凭据方式 | classic PAT（仅 `gist` scope）+ 独立同步密码；接受「secret gist 非私有，靠加密」 | 不做同步（只本地+导出） |
| **D4** | 是否把 PWA（离线/可安装）纳入第一版 | 纳入（手机可用性最好） | 不纳入，第二版加 |

确认方式：回复「D1 同意 / D2 选 A / D3 同意 / D4 同意」或直接说「全部按建议」，我就进入开发（先建 M1 骨架）。
