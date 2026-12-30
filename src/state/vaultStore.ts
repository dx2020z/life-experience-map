import { create } from 'zustand';
import type {
  CustomNode,
  NodeStatus,
  SyncInfo,
  UserRecord,
  VaultSettings,
  VaultSnapshot,
} from '../core/types';
import { IndexedDbStorage } from '../storage/IndexedDbStorage';
import type { VaultStorage } from '../storage/VaultStorage';
import { createDefaultSnapshot } from '../storage/defaultSnapshot';

/**
 * 本地库状态（zustand）。
 * 只依赖 VaultStorage 接口，不直接碰 IndexedDB / fetch。
 * 每次修改立即交给同一 IndexedDB 连接，读写事务按创建顺序执行。
 */

let storage: VaultStorage = new IndexedDbStorage();
let writeRevision = 0;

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
    const revision = ++writeRevision;
    const current = () => revision === writeRevision && get().snapshot === snap;
    if (get().saveState !== 'saving') set({ saveState: 'saving' });
    try {
      await storage.save(snap);
      if (current()) set({ saveState: 'saved', saveError: null });
    } catch (err) {
      if (current())
        set({ saveState: 'error', saveError: err instanceof Error ? err.message : '保存失败' });
    }
  },

  replaceSnapshot: (next) => {
    set({ snapshot: next });
    void get().persistNow();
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
      const changes =
        !prev || prev.status !== status
          ? [...(prev?.changes ?? []), { status, at: now }]
          : prev.changes;
      return {
        ...base,
        nodeId,
        status,
        changes,
        updatedAt: now,
        deletedAt: undefined,
        schemaVersion: 1,
      };
    });
    set({ snapshot: next });
    void get().persistNow();
  },

  patchRecord: (nodeId, patch) => {
    const snap = get().snapshot;
    const prev = snap?.records[nodeId];
    // Only an explicit status choice can create or restore a record.
    if (!snap || !prev || prev.deletedAt) return;
    const next = touchRecord(snap, nodeId, (_, now) => ({
      ...prev,
      ...patch,
      nodeId,
      status: prev.status,
      updatedAt: now,
      schemaVersion: 1,
    }));
    set({ snapshot: next });
    void get().persistNow();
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
    void get().persistNow();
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
    void get().persistNow();
  },

  deleteCustomNode: (id) => {
    const snap = get().snapshot;
    if (!snap) return;
    const now = new Date().toISOString();
    const existing = snap.customNodes[id];
    if (!existing) return;
    const customNodes = {
      ...snap.customNodes,
      [id]: { ...existing, updatedAt: now, deletedAt: now },
    };
    // 关联的个人记录一并 tombstone
    const records = { ...snap.records };
    const rec = records[id];
    if (rec) records[id] = { ...rec, updatedAt: now, deletedAt: now };
    set({ snapshot: { ...snap, customNodes, records } });
    void get().persistNow();
  },

  updateSettings: (patch) => {
    const snap = get().snapshot;
    if (!snap) return;
    set({ snapshot: { ...snap, settings: { ...snap.settings, ...patch } } });
    void get().persistNow();
  },

  updateSync: (patch) => {
    const snap = get().snapshot;
    if (!snap) return;
    set({ snapshot: { ...snap, sync: { ...snap.sync, ...patch } } });
    void get().persistNow();
  },
}));
