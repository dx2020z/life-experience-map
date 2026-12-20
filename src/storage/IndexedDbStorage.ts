import { openDB, type IDBPDatabase } from 'idb';
import type { VaultSnapshot } from '../core/types';
import { SNAPSHOT_KEY, type VaultStorage } from './VaultStorage';
import { createDefaultSnapshot } from './defaultSnapshot';

const DB_NAME = 'life-experience-map';
const DB_VERSION = 1;

export interface StorageOptions {
  dbName?: string;
}

/**
 * IndexedDB 适配器（LocalAdapter）。
 * stores:
 *   vault        -> key 'snapshot'，存 VaultSnapshot
 *   deviceSecrets -> key 'secrets'，存 { token?, passphrase? }（永不进导出/同步）
 */
export class IndexedDbStorage implements VaultStorage {
  private dbPromise: Promise<IDBPDatabase> | null = null;
  private readonly dbName: string;

  constructor(options: StorageOptions = {}) {
    this.dbName = options.dbName ?? DB_NAME;
  }

  private getDb(): Promise<IDBPDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = openDB(this.dbName, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('vault')) db.createObjectStore('vault');
          if (!db.objectStoreNames.contains('deviceSecrets')) db.createObjectStore('deviceSecrets');
        },
      });
    }
    return this.dbPromise;
  }

  async load(): Promise<VaultSnapshot> {
    const db = await this.getDb();
    const raw = await db.get('vault', SNAPSHOT_KEY);
    if (!raw || typeof raw !== 'object') {
      const fresh = createDefaultSnapshot();
      await db.put('vault', fresh, SNAPSHOT_KEY);
      return fresh;
    }
    return raw as VaultSnapshot;
  }

  async save(snapshot: VaultSnapshot): Promise<void> {
    const db = await this.getDb();
    await db.put('vault', snapshot, SNAPSHOT_KEY);
  }

  async clear(): Promise<void> {
    const db = await this.getDb();
    await db.clear('vault');
    await db.clear('deviceSecrets');
  }

  /** 仅供测试/调试：关闭数据库连接 */
  async close(): Promise<void> {
    if (this.dbPromise) {
      const db = await this.dbPromise;
      db.close();
      this.dbPromise = null;
    }
  }
}

/** 内存实现，供测试与降级使用 */
export class MemoryStorage implements VaultStorage {
  private snapshot: VaultSnapshot | null = null;
  private readonly factory: () => VaultSnapshot;

  constructor(factory: () => VaultSnapshot = createDefaultSnapshot) {
    this.factory = factory;
  }

  async load(): Promise<VaultSnapshot> {
    if (!this.snapshot) this.snapshot = this.factory();
    return structuredCloneSafe(this.snapshot);
  }

  async save(snapshot: VaultSnapshot): Promise<void> {
    this.snapshot = structuredCloneSafe(snapshot);
  }

  async clear(): Promise<void> {
    this.snapshot = null;
  }
}

function structuredCloneSafe<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}
