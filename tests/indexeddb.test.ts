import { describe, expect, it } from 'vitest';
import { IndexedDbStorage } from '../src/storage/IndexedDbStorage';

describe('IndexedDbStorage（fake-indexeddb）', () => {
  it('load 首次创建默认快照，save 后 load 读回', async () => {
    const storage = new IndexedDbStorage({ dbName: `test-db-${Date.now()}` });
    const first = await storage.load();
    expect(first.schemaVersion).toBe(1);
    expect(first.deviceId).toBeTruthy();
    const next = { ...first, settings: { ...first.settings, theme: 'light' as const } };
    await storage.save(next);
    const loaded = await storage.load();
    expect(loaded.settings.theme).toBe('light');
    await storage.clear();
    const cleared = await storage.load();
    expect(cleared.settings.theme).toBe('dark');
    await storage.close();
  });
});
