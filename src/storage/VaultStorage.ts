import type { VaultSnapshot } from '../core/types';

/** 本地持久化接口：业务层只依赖这个接口，不直接碰 IndexedDB */
export interface VaultStorage {
  load(): Promise<VaultSnapshot>;
  save(snapshot: VaultSnapshot): Promise<void>;
  clear(): Promise<void>;
}

export const SNAPSHOT_KEY = 'snapshot';
