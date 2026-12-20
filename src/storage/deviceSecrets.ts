import { openDB, type IDBPDatabase } from 'idb';

export interface DeviceSecrets {
  token?: string;
  passphrase?: string;
}

const DB_NAME = 'life-experience-map';
const DB_VERSION = 1;
const STORE = 'deviceSecrets';
const KEY = 'secrets';

/**
 * 设备凭据存储：只在本机 IndexedDB 的 deviceSecrets 中，永不进入快照/导出/同步。
 * 使用独立数据库连接，避免和快照写入互相阻塞。
 */
export class DeviceSecretsStore {
  private dbPromise: Promise<IDBPDatabase> | null = null;
  private readonly dbName: string;

  constructor(dbName = DB_NAME) {
    this.dbName = dbName;
  }

  private getDb(): Promise<IDBPDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = openDB(this.dbName, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('vault')) db.createObjectStore('vault');
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        },
      });
    }
    return this.dbPromise;
  }

  async load(): Promise<DeviceSecrets> {
    const db = await this.getDb();
    const raw = (await db.get(STORE, KEY)) as DeviceSecrets | undefined;
    return raw ?? {};
  }

  async save(secrets: DeviceSecrets): Promise<void> {
    const db = await this.getDb();
    await db.put(STORE, secrets, KEY);
  }

  async clear(): Promise<void> {
    const db = await this.getDb();
    await db.delete(STORE, KEY);
  }

  async close(): Promise<void> {
    if (this.dbPromise) {
      const db = await this.dbPromise;
      db.close();
      this.dbPromise = null;
    }
  }
}

/** 共享单例：避免多处各自打开数据库连接 */
export const deviceSecretsStore = new DeviceSecretsStore();
