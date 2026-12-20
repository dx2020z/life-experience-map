import type {
  ConflictLogEntry,
  CustomNode,
  UserRecord,
  VaultData,
  VaultSnapshot,
} from './types';

/**
 * 节点级 LWW + tombstone 合并（纯函数）。
 * 规则：
 * - 同一 nodeId 取 updatedAt 较新者；相等时取本地，内容不同则记冲突日志。
 * - 删除 = 记录带 deletedAt 且 updatedAt 较新；若对方 updatedAt 更新且没有 deletedAt，则视为重新创建/恢复。
 * - 只在本地或只在远端存在的键：保留（远端独有计入 added）。
 */

export interface MergeConflict {
  nodeId: string;
  kind: 'record' | 'customNode';
  localUpdatedAt: string;
  remoteUpdatedAt: string;
  winner: 'local' | 'remote';
}

export interface MergeStats {
  /** 远端独有、合并后新增到本地的键数 */
  added: number;
  /** 远端更新、覆盖本地已有键的数量 */
  updated: number;
  /** 合并后因远端 tombstone 而删除（本地原本未删）的数量 */
  removed: number;
  /** 本地保留（含本地胜出与本地独有）的数量 */
  kept: number;
}

export interface MergeResult {
  records: Record<string, UserRecord>;
  customNodes: Record<string, CustomNode>;
  conflicts: MergeConflict[];
  stats: MergeStats;
}

interface MergeOneResult<T extends { updatedAt: string; deletedAt?: string }> {
  value: T;
  outcome: 'added' | 'updated' | 'kept' | 'removed';
  conflict?: { localUpdatedAt: string; remoteUpdatedAt: string; winner: 'local' | 'remote' };
}

function mergeOne<T extends { updatedAt: string; deletedAt?: string }>(
  local: T | undefined,
  remote: T | undefined,
): MergeOneResult<T> | null {
  if (!local && !remote) return null;
  if (!local && remote) {
    return { value: remote, outcome: remote.deletedAt ? 'kept' : 'added' };
  }
  if (local && !remote) {
    return { value: local, outcome: 'kept' };
  }
  // 两边都有
  const l = local as T;
  const r = remote as T;
  if (r.updatedAt > l.updatedAt) {
    const removed = Boolean(r.deletedAt) && !l.deletedAt;
    return { value: r, outcome: removed ? 'removed' : 'updated' };
  }
  if (r.updatedAt < l.updatedAt) {
    return { value: l, outcome: 'kept' };
  }
  // 时间相等：取本地；内容不同记冲突
  const same = JSON.stringify(l) === JSON.stringify(r);
  if (same) return { value: l, outcome: 'kept' };
  return {
    value: l,
    outcome: 'kept',
    conflict: { localUpdatedAt: l.updatedAt, remoteUpdatedAt: r.updatedAt, winner: 'local' },
  };
}

export function mergeVaultData(local: VaultData, remote: VaultData): MergeResult {
  const records: Record<string, UserRecord> = {};
  const customNodes: Record<string, CustomNode> = {};
  const conflicts: MergeConflict[] = [];
  const stats: MergeStats = { added: 0, updated: 0, removed: 0, kept: 0 };

  const recordIds = new Set([...Object.keys(local.records), ...Object.keys(remote.records)]);
  for (const id of recordIds) {
    const res = mergeOne(local.records[id], remote.records[id]);
    if (!res) continue;
    records[id] = res.value;
    stats[res.outcome] += 1;
    if (res.conflict) {
      conflicts.push({ nodeId: id, kind: 'record', ...res.conflict });
    }
  }

  const customIds = new Set([...Object.keys(local.customNodes), ...Object.keys(remote.customNodes)]);
  for (const id of customIds) {
    const res = mergeOne(local.customNodes[id], remote.customNodes[id]);
    if (!res) continue;
    customNodes[id] = res.value;
    stats[res.outcome] += 1;
    if (res.conflict) {
      conflicts.push({ nodeId: id, kind: 'customNode', ...res.conflict });
    }
  }

  return { records, customNodes, conflicts, stats };
}

/**
 * 把远端快照合并进本地快照：数据面用 mergeVaultData，设置与同步信息保留本地。
 */
export function mergeIntoSnapshot(
  local: VaultSnapshot,
  remote: VaultSnapshot,
): { snapshot: VaultSnapshot; merge: MergeResult } {
  const merge = mergeVaultData(local, remote);
  const snapshot: VaultSnapshot = {
    ...local,
    records: merge.records,
    customNodes: merge.customNodes,
    settings: { ...local.settings },
    sync: local.sync ? { ...local.sync } : undefined,
  };
  return { snapshot, merge };
}

export function mergeConflictsToLog(conflicts: MergeConflict[], at = new Date().toISOString()): ConflictLogEntry[] {
  return conflicts.map((c) => ({ ...c, at }));
}

/** 判断两份数据面是否完全相同（用于决定是否要推送） */
export function vaultDataEqual(a: VaultData, b: VaultData): boolean {
  return (
    JSON.stringify(sortRecordKeys(a.records)) === JSON.stringify(sortRecordKeys(b.records)) &&
    JSON.stringify(sortRecordKeys(a.customNodes)) === JSON.stringify(sortRecordKeys(b.customNodes))
  );
}

function sortRecordKeys<T>(map: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const key of Object.keys(map).sort()) {
    const value = map[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}
