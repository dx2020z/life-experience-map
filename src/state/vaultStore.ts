import { create } from 'zustand';
import type { CustomNode, NodeStatus, SyncInfo, UserRecord, VaultSettings, VaultSnapshot } from '../core/types';
import { IndexedDbStorage } from '../storage/IndexedDbStorage';
import type { VaultStorage } from '../storage/VaultStorage';
import { createDefaultSnapshot } from '../storage/defaultSnapshot';

/**
 * 本地库状态（zustand）。
 * 只依赖 VaultStorage 接口，不直接碰 IndexedDB / fetch。
 * 每次修改后自动持久化（debounce 100ms）。
 */

let storage: VaultStorage = new IndexedDbStorage();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function configureVaultStorage(next: VaultStorage): void {
  storage = next;
}

export function getVaultStorage(): VaultStorage {
  return storage;
}

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

interface VaultState {
  ready: boolean;
  snapshot: VaultSnapshot | null;
  saveState: SaveState;
  saveError: string | null;
  init: () => Promise<void>;
  persistNow: () => Promise<void>;
  replaceSnapshot: (next: VaultSnapshot) => void;
  setStatus: (nodeId: string, status: NodeStatus) => void;
  patchRecord: (nodeId: string, patch: Partial<UserRecord>) => void;
  deleteRecord: (nodeId: string) => void;
  upsertCustomNode: (node: CustomNode) => void;
  deleteCustomNode: (id: string) => void;
  updateSettings: (patch: Partial<VaultSettings>) => void;
  updateSync: (patch: Partial<SyncInfo>) => void;
}

function touchRecord(
  snapshot: VaultSnapshot,
  nodeId: string,
  mutate: (prev: UserRecord | undefined, now: string) => UserRecord,
): VaultSnapshot {
  const now = new Date().toISOString();
  const prev = snapshot.records[nodeId];
  const next = mutate(prev, now);
  return {
    ...snapshot,
    records: { ...snapshot.records, [nodeId]: next },
  };
}

export const useVaultStore = create<VaultState>((set, get) => ({
  ready: false,
  snapshot: null,
  saveState: 'idle',
  saveError: null,

  init: async () => {
    try {
      const snap = await storage.load();
      set({ snapshot: snap, ready: true, saveState: 'saved' });
    } catch (err) {
      const fresh = createDefaultSnapshot();
      set({
        snapshot: fresh,
        ready: true,
        saveState: 'error',
        saveError: err instanceof Error ? err.message : '读取本地数据失败',
      });
    }
  },

  persistNow: async () => {
    const snap = get().snapshot;
    if (!snap) return;
    set({ saveState: 'saving' });
    try {
      await storage.save(snap);
      set({ saveState: 'saved', saveError: null });
    } catch (err) {
      set({ saveState: 'error', saveError: err instanceof Error ? err.message : '保存失败' });
    }
  },

  replaceSnapshot: (next) => {
    set({ snapshot: next });
    scheduleSave(get);
  },

  setStatus: (nodeId, status) => {
    const snap = get().snapshot;
    if (!snap) return;
    const next = touchRecord(snap, nodeId, (prev, now) => {
      const base: UserRecord = prev ?? {
        nodeId,
        status,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
      };
      return { ...base, nodeId, status, updatedAt: now, deletedAt: undefined, schemaVersion: 1 };
    });
    set({ snapshot: next });
    scheduleSave(get);
  },

  patchRecord: (nodeId, patch) => {
    const snap = get().snapshot;
    if (!snap) return;
    const next = touchRecord(snap, nodeId, (prev, now) => {
      const base: UserRecord = prev ?? {
        nodeId,
        status: 'lit',
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
      };
      return { ...base, ...patch, nodeId, updatedAt: now, schemaVersion: 1 };
    });
    set({ snapshot: next });
    scheduleSave(get);
  },

  deleteRecord: (nodeId) => {
    const snap = get().snapshot;
    if (!snap) return;
    const next = touchRecord(snap, nodeId, (prev, now) => {
      const base: UserRecord = prev ?? {
        nodeId,
        status: 'lit',
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
      };
      return { ...base, deletedAt: now, updatedAt: now };
    });
    set({ snapshot: next });
    scheduleSave(get);
  },

  upsertCustomNode: (node) => {
    const snap = get().snapshot;
    if (!snap) return;
    const now = new Date().toISOString();
    const existing = snap.customNodes[node.id];
    const next: CustomNode = {
      ...node,
      id: node.id,
      custom: true,
      createdAt: existing?.createdAt ?? node.createdAt ?? now,
      updatedAt: now,
      schemaVersion: 1,
    };
    set({ snapshot: { ...snap, customNodes: { ...snap.customNodes, [node.id]: next } } });
    scheduleSave(get);
  },

  deleteCustomNode: (id) => {
    const snap = get().snapshot;
    if (!snap) return;
    const now = new Date().toISOString();
    const existing = snap.customNodes[id];
    if (!existing) return;
    const customNodes = { ...snap.customNodes, [id]: { ...existing, updatedAt: now, deletedAt: now } };
    // 关联的个人记录一并 tombstone
    const records = { ...snap.records };
    const rec = records[id];
    if (rec) records[id] = { ...rec, updatedAt: now, deletedAt: now };
    set({ snapshot: { ...snap, customNodes, records } });
    scheduleSave(get);
  },

  updateSettings: (patch) => {
    const snap = get().snapshot;
    if (!snap) return;
    set({ snapshot: { ...snap, settings: { ...snap.settings, ...patch } } });
    scheduleSave(get);
  },

  updateSync: (patch) => {
    const snap = get().snapshot;
    if (!snap) return;
    set({ snapshot: { ...snap, sync: { ...snap.sync, ...patch } } });
    scheduleSave(get);
  },
}));

function scheduleSave(get: () => VaultState): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void get().persistNow();
  }, 100);
}

/** 测试用：立即清理定时器 */
export function flushSaveTimer(): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
}
