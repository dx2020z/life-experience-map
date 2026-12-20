import { safeParseVaultSnapshot } from '../core/schema';
import type { VaultSnapshot } from '../core/types';
import { mergeIntoSnapshot } from '../core/merge';

/**
 * 导出 / 导入：
 * - 导出只包含 VaultSnapshot（不含 deviceSecrets）；
 * - 导入时 zod 校验；非法文件不改变现有数据；
 * - 合并模式用 core/merge（节点级 LWW + tombstone）；覆盖模式整份替换（保留本机 deviceId）。
 */

export type ImportMode = 'merge' | 'overwrite';

export interface ImportResult {
  snapshot: VaultSnapshot;
  mode: ImportMode;
  stats: { added: number; updated: number; removed: number; kept: number; conflicts: number };
}

export function exportSnapshot(snapshot: VaultSnapshot, now = new Date()): { fileName: string; content: string } {
  const stamp = formatStamp(now);
  const payload: VaultSnapshot = {
    ...snapshot,
    exportedAt: now.toISOString(),
    settings: { ...snapshot.settings, lastExportAt: now.toISOString() },
  };
  // 防御：确保 secrets 不会被带出
  delete (payload as unknown as Record<string, unknown>).secrets;
  return {
    fileName: `life-experience-map-${stamp}.json`,
    content: JSON.stringify(payload, null, 2),
  };
}

function formatStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

export function parseImport(text: string): VaultSnapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('不是有效的 JSON 文件');
  }
  const parsed = safeParseVaultSnapshot(raw);
  if (!parsed) {
    throw new Error('文件结构不符合人生体验星图的数据格式（缺少必要字段或版本不支持）');
  }
  return parsed;
}

export function applyImport(
  local: VaultSnapshot,
  incoming: VaultSnapshot,
  mode: ImportMode,
): ImportResult {
  if (mode === 'overwrite') {
    const snapshot: VaultSnapshot = {
      ...incoming,
      // 保留本机 deviceId，避免两台设备合并时被覆盖
      deviceId: local.deviceId,
      settings: { ...incoming.settings, theme: incoming.settings.theme ?? local.settings.theme },
    };
    const count = Object.keys(incoming.records).length + Object.keys(incoming.customNodes).length;
    return { snapshot, mode, stats: { added: count, updated: 0, removed: 0, kept: 0, conflicts: 0 } };
  }
  const { snapshot, merge } = mergeIntoSnapshot(local, incoming);
  return {
    snapshot,
    mode,
    stats: { ...merge.stats, conflicts: merge.conflicts.length },
  };
}
