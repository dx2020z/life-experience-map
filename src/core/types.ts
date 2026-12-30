/**
 * 领域类型（人生体验星图）
 * - 公共体验节点 ExperienceNode（只读，随网站发布）
 * - 个人记录 UserRecord（本地私有）
 * - 自定义节点 CustomNode（默认私有）
 * - 快照 VaultSnapshot（IndexedDB / 导出 / 同步的明文载体）
 * 所有结构都带 schemaVersion=1，读取时校验。
 */

export type NodeStatus = 'wish' | 'lit' | 'mastered' | 'avoid' | 'paused' | 'hidden';

/** 状态筛选里额外允许的「未点亮」伪状态 */
export type FilterStatus = NodeStatus | 'unlit';

export type Feeling = 'like' | 'neutral' | 'dislike' | 'complex';

export type RelationType = 'similar' | 'prerequisite' | 'complement' | 'conflict';

export type Setting = 'indoor' | 'outdoor' | 'both' | 'virtual';

export type AgeRange = 'all' | 'teen' | 'adult' | 'senior' | 'mixed';

export type Dim = 0 | 1 | 2 | 3 | 4 | 5;

export interface Dimensions {
  cost: Dim;
  time: Dim;
  energy: Dim;
  social: Dim;
  risk: Dim;
  setting: Setting;
  ageRange: AgeRange;
}

export interface Relation {
  type: RelationType;
  /** 指向另一个节点 id；prerequisite 表示「source 是 target 的前置」 */
  target: string;
  /** 0..1，默认 0.5 */
  weight?: number;
}

export interface ExperienceNode {
  id: string;
  name: string;
  summary: string;
  /** 多层分类，如 ["自然与户外","观星观天"] */
  categoryPath: string[];
  tags: string[];
  dimensions: Dimensions;
  relations: Relation[];
  attribution?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomNode extends Omit<ExperienceNode, 'id'> {
  id: string;
  custom: true;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  schemaVersion: 1;
}

export interface Evidence {
  type: 'text' | 'url';
  value: string;
}

export type Visibility = 'private' | 'anonymous' | 'status-only' | 'story';

export interface UserRecord {
  nodeId: string;
  status: NodeStatus;
  feeling?: Feeling;
  /** 故事，≤5000 字；空字符串不落盘 */
  story?: string;
  /** ISO 日期 YYYY-MM-DD，去重排序 */
  dates?: string[];
  evidence?: Evidence[];
  wantAgain?: boolean;
  unsureAgain?: boolean;
  note?: string;
  reasons?: Partial<Record<NodeStatus, string>>;
  interest?: '有点好奇' | '很想做' | '特别期待';
  company?: '独自' | '朋友' | '家人' | '新认识的人' | '不限';
  important?: boolean;
  visits?: { id: string; date: string; story?: string; feeling?: Feeling }[];
  changes?: { at: string; status: NodeStatus }[];
  createdAt: string;
  /** ISO datetime，LWW 合并依据 */
  updatedAt: string;
  /** 存在即 tombstone（已删除）；保留记录以便同步传播删除 */
  deletedAt?: string;
  schemaVersion: 1;
  /** 公开版预留字段，第一版不读取、不导出、不上传 */
  visibility?: Visibility;
}

export interface VaultSettings {
  theme: 'dark' | 'light' | 'system';
  reducedMotion?: boolean;
  lastExportAt?: string;
}

export interface SyncInfo {
  gistId?: string;
  lastSyncAt?: string;
  lastSyncStatus?: 'ok' | 'error';
  /** 打开应用时是否自动拉取（不自动推送） */
  autoPull?: boolean;
}

export interface VaultSnapshot {
  schemaVersion: 1;
  exportedAt?: string;
  /** 设备本地生成，仅用于诊断，不参与同步合并 */
  deviceId: string;
  records: Record<string, UserRecord>;
  customNodes: Record<string, CustomNode>;
  settings: VaultSettings;
  sync?: SyncInfo;
}

/** 合并/同步用的最小数据面 */
export interface VaultData {
  records: Record<string, UserRecord>;
  customNodes: Record<string, CustomNode>;
}

export interface ConflictLogEntry {
  nodeId: string;
  kind: 'record' | 'customNode';
  localUpdatedAt: string;
  remoteUpdatedAt: string;
  winner: 'local' | 'remote';
  at: string;
}
