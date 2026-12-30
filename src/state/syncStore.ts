import { create } from 'zustand';
import type { SyncAdapter, EncryptedEnvelope } from '../sync/SyncAdapter';
import { decryptJson, encryptJson } from '../sync/crypto';
import { GistAdapter } from '../sync/GistAdapter';
import { mergeIntoSnapshot, vaultDataEqual } from '../core/merge';
import { safeParseVaultSnapshot } from '../core/schema';
import { deviceSecretsStore } from '../storage/deviceSecrets';
import { useVaultStore } from './vaultStore';
import type { VaultSnapshot } from '../core/types';

/**
 * 同步状态（zustand）：
 * - 只通过 SyncAdapter 接口操作远端；
 * - 手动同步 = 拉取（若有 gistId）→ 解密 → 合并 → 写本地 → 若与远端不同则推送；
 * - 首次（无 gistId）= 直接推送创建新 gist；
 * - 修改后不自动推送；打开时可选自动拉取（autoPull）。
 */

export type SyncPhase = 'idle' | 'syncing' | 'ok' | 'error';
export type VerifyPhase = 'idle' | 'checking' | 'ok' | 'error';

interface SyncState {
  phase: SyncPhase;
  message: string | null;
  busy: boolean;
  autoPullTried: boolean;
  /** 「检查连接」的结果（只读校验：令牌有效、密码可解密、编号可达、远端有多少数据） */
  verify: { phase: VerifyPhase; message: string | null };
  /** 由同步流程写入的冲突日志（仅本机内存） */
  conflicts: Array<{
    nodeId: string;
    kind: 'record' | 'customNode';
    localUpdatedAt: string;
    remoteUpdatedAt: string;
    winner: 'local' | 'remote';
    at: string;
  }>;
  syncNow: () => Promise<void>;
  pullOnly: () => Promise<void>;
  verifyConnection: () => Promise<void>;
  clearError: () => void;
}

function getSecretsStore(): typeof deviceSecretsStore {
  return deviceSecretsStore;
}

function makeAdapter(
  token: string,
  gistId: string | undefined,
  onGistId?: (id: string) => void,
): SyncAdapter {
  return new GistAdapter({ token, gistId, onGistId });
}

function parseRemote(remote: unknown): VaultSnapshot | null {
  const parsed = safeParseVaultSnapshot(remote);
  return parsed;
}

export const useSyncStore = create<SyncState>((set) => ({
  phase: 'idle',
  message: null,
  busy: false,
  autoPullTried: false,
  verify: { phase: 'idle', message: null },
  conflicts: [],

  clearError: () => set({ phase: 'idle', message: null }),

  verifyConnection: async () => {
    const secrets = await getSecretsStore().load();
    if (!secrets.token) {
      set({ verify: { phase: 'error', message: '还没有填写并保存同步令牌' } });
      return;
    }
    if (!secrets.passphrase) {
      set({ verify: { phase: 'error', message: '还没有填写并保存同步密码' } });
      return;
    }
    const vault = useVaultStore.getState().snapshot;
    const gistId = vault?.sync?.gistId;
    if (!gistId) {
      set({
        verify: {
          phase: 'error',
          message: '还没有同步编号：先点「立即同步」创建一次，编号会出现在输入框里',
        },
      });
      return;
    }
    set({ verify: { phase: 'checking', message: '正在检查连接…' } });
    try {
      const adapter = makeAdapter(secrets.token, gistId);
      const envelope = await adapter.pull();
      if (!envelope) {
        set({
          verify: {
            phase: 'ok',
            message: '连接正常：令牌和编号都能用，但远端还没有数据文件；点「立即同步」上传一次即可',
          },
        });
        return;
      }
      const remote = await decryptJson<unknown>(envelope, secrets.passphrase);
      const parsed = parseRemote(remote);
      if (!parsed) throw new Error('远端数据格式不正确');
      const rLive = Object.values(parsed.records).filter((r) => !r.deletedAt).length;
      const rCustom = Object.values(parsed.customNodes).filter((c) => !c.deletedAt).length;
      const lLive = vault ? Object.values(vault.records).filter((r) => !r.deletedAt).length : 0;
      set({
        verify: {
          phase: 'ok',
          message: `连接正常：令牌有效、密码正确、编号可达；远端 ${rLive} 条记录 / ${rCustom} 个自建体验，本机 ${lLive} 条记录`,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '检查失败';
      set({ verify: { phase: 'error', message: msg } });
    }
  },

  pullOnly: async () => {
    if (useSyncStore.getState().busy) return;
    const vault = useVaultStore.getState().snapshot;
    if (!vault) return;
    // Acquire the guard before reading the device store. Two rapid taps can otherwise both create a Gist.
    set({ busy: true, phase: 'syncing', message: '正在读取本机配置…' });
    try {
      const secrets = await getSecretsStore().load();
      if (!secrets.token) {
        set({ busy: false, phase: 'error', message: '还没有配置同步令牌' });
        return;
      }
      const gistId = vault.sync?.gistId;
      if (!gistId) {
        set({
          busy: false,
          phase: 'error',
          message: '还没有同步编号，请先同步一次或填写已有同步编号',
        });
        return;
      }
      if (!secrets.passphrase) {
        set({ busy: false, phase: 'error', message: '还没有设置同步密码' });
        return;
      }
      set({ busy: true, phase: 'syncing', message: '正在拉取…' });
      const adapter = makeAdapter(secrets.token, gistId);
      const envelope = await adapter.pull();
      if (!envelope) {
        set({ busy: false, phase: 'ok', message: '远端还没有数据' });
        return;
      }
      const remote = await decryptJson<unknown>(envelope, secrets.passphrase);
      const parsed = parseRemote(remote);
      if (!parsed) throw new Error('远端数据格式不正确');
      const local = useVaultStore.getState().snapshot;
      if (!local || local.sync?.gistId !== gistId) throw new Error('同步编号已改变，请重新同步');
      const { snapshot, merge } = mergeIntoSnapshot(local, parsed);
      snapshot.sync = {
        ...snapshot.sync,
        lastSyncAt: new Date().toISOString(),
        lastSyncStatus: 'ok',
      };
      useVaultStore.getState().replaceSnapshot(snapshot);
      set({
        busy: false,
        phase: 'ok',
        message: `已拉取并合并：新增 ${merge.stats.added}，更新 ${merge.stats.updated}，删除 ${merge.stats.removed}`,
        conflicts: merge.conflicts.map((c) => ({ ...c, at: new Date().toISOString() })),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '同步失败';
      set({ busy: false, phase: 'error', message: msg });
      useVaultStore.getState().updateSync({ lastSyncStatus: 'error' });
    }
  },

  syncNow: async () => {
    if (useSyncStore.getState().busy) return;
    const vault = useVaultStore.getState().snapshot;
    if (!vault) return;
    // Acquire the guard before reading the device store. Two rapid taps can otherwise both create a Gist.
    set({ busy: true, phase: 'syncing', message: '正在读取本机配置…' });
    try {
      const secrets = await getSecretsStore().load();
      if (!secrets.token) {
        set({ busy: false, phase: 'error', message: '还没有配置同步令牌' });
        return;
      }
      if (!secrets.passphrase) {
        set({ busy: false, phase: 'error', message: '还没有设置同步密码' });
        return;
      }
      set({ busy: true, phase: 'syncing', message: '正在同步…' });
      let gistId = vault.sync?.gistId;
      const adapter = makeAdapter(secrets.token, gistId, (id) => {
        gistId = id;
        useVaultStore.getState().updateSync({ gistId: id });
      });
      let local = useVaultStore.getState().snapshot;
      if (!local) throw new Error('本地数据尚未就绪');
      let mergedFromRemote = false;

      // 1) 已有 gistId：先拉取并合并
      if (gistId) {
        const envelope = await adapter.pull();
        if (envelope) {
          const remote = await decryptJson<unknown>(envelope, secrets.passphrase);
          const parsed = parseRemote(remote);
          if (!parsed) throw new Error('远端数据格式不正确');
          // A user may keep writing while pull/decryption is in progress.
          const latest = useVaultStore.getState().snapshot;
          if (!latest || latest.sync?.gistId !== gistId)
            throw new Error('同步编号已改变，请重新同步');
          const { snapshot, merge } = mergeIntoSnapshot(latest, parsed);
          useVaultStore.getState().replaceSnapshot(snapshot);
          local = snapshot;
          mergedFromRemote = true;
          set({
            conflicts: merge.conflicts.map((c) => ({ ...c, at: new Date().toISOString() })),
          });
          // 合并结果与远端一致则不需要推送
          // Zod returns fields in schema order. Normalize only for comparison, never for storage.
          const normalized = safeParseVaultSnapshot(local);
          if (normalized && vaultDataEqual(normalized, parsed)) {
            useVaultStore
              .getState()
              .updateSync({ lastSyncAt: new Date().toISOString(), lastSyncStatus: 'ok' });
            set({ busy: false, phase: 'ok', message: '已是最新，无需推送', conflicts: [] });
            return;
          }
        }
      }

      // 2) 推送（首次会创建 gist）
      local = useVaultStore.getState().snapshot;
      if (!local || local.sync?.gistId !== gistId) throw new Error('同步编号已改变，请重新同步');
      const envelope: EncryptedEnvelope = await encryptJson(local, secrets.passphrase);
      await adapter.push(envelope);
      const now = new Date().toISOString();
      // Only annotate the current snapshot. Never write the stale upload snapshot back.
      const current = useVaultStore.getState().snapshot;
      if (!current || current.sync?.gistId !== gistId)
        throw new Error('同步编号已改变，请重新同步');
      const hasNewEdits = !vaultDataEqual(current, local);
      useVaultStore.getState().updateSync({ gistId, lastSyncAt: now, lastSyncStatus: 'ok' });
      set({
        busy: false,
        phase: 'ok',
        message: hasNewEdits
          ? '同步期间有新编辑，已保留在本机，请再次同步'
          : mergedFromRemote
            ? '已合并并推送'
            : '已同步',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '同步失败';
      set({ busy: false, phase: 'error', message: msg });
      useVaultStore.getState().updateSync({ lastSyncStatus: 'error' });
    }
  },
}));
