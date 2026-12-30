import { beforeEach, describe, expect, it } from 'vitest';
import { configureVaultStorage, useVaultStore } from '../src/state/vaultStore';
import { MemoryStorage } from '../src/storage/IndexedDbStorage';
import { createDefaultSnapshot } from '../src/storage/defaultSnapshot';

describe('vaultStore', () => {
  beforeEach(async () => {
    useVaultStore.setState({ ready: false, snapshot: null, saveState: 'idle', saveError: null });
    configureVaultStorage(new MemoryStorage(() => createDefaultSnapshot('dev-test')));
    await useVaultStore.getState().init();
  });

  it('立即发起写入，旧快照完成时不能提前报保存成功', async () => {
    const backend = new MemoryStorage();
    const writes: Array<() => void> = [];
    backend.save = () => new Promise<void>((resolve) => writes.push(resolve));
    configureVaultStorage(backend);
    const state = useVaultStore.getState;
    state().setStatus('exp.a.b', 'wish');
    state().patchRecord('exp.a.b', { story: '最后一段' });
    expect(state().saveState).toBe('saving');
    expect(writes).toHaveLength(2);
    writes[0]!();
    await Promise.resolve();
    expect(state().saveState).toBe('saving');
    writes[1]!();
    await Promise.resolve();
    expect(state().saveState).toBe('saved');
  });

  it('init 载入默认快照', () => {
    const s = useVaultStore.getState();
    expect(s.ready).toBe(true);
    expect(s.snapshot?.deviceId).toBe('dev-test');
  });

  it('setStatus 创建/更新记录并持久化', async () => {
    useVaultStore.getState().setStatus('exp.a.b', 'lit');
    const rec = useVaultStore.getState().snapshot?.records['exp.a.b'];
    expect(rec?.status).toBe('lit');
    expect(rec?.schemaVersion).toBe(1);
    await useVaultStore.getState().persistNow();
    expect(useVaultStore.getState().saveState).toBe('saved');
  });

  it('patchRecord 更新故事/感受且保留状态', () => {
    useVaultStore.getState().setStatus('exp.a.b', 'wish');
    useVaultStore.getState().patchRecord('exp.a.b', { story: '故事', feeling: 'like' });
    const rec = useVaultStore.getState().snapshot?.records['exp.a.b'];
    expect(rec?.status).toBe('wish');
    expect(rec?.story).toBe('故事');
    expect(rec?.feeling).toBe('like');
  });

  it('deleteRecord 写 tombstone 而不物理删除', () => {
    useVaultStore.getState().setStatus('exp.a.b', 'lit');
    useVaultStore.getState().deleteRecord('exp.a.b');
    const rec = useVaultStore.getState().snapshot?.records['exp.a.b'];
    expect(rec).toBeDefined();
    expect(rec?.deletedAt).toBeTruthy();
  });

  it('upsertCustomNode / deleteCustomNode 级联 tombstone 个人记录', () => {
    const now = new Date().toISOString();
    useVaultStore.getState().upsertCustomNode({
      id: 'custom:x',
      custom: true,
      name: '自定义',
      summary: '',
      categoryPath: ['我的体验', '自定义'],
      tags: [],
      dimensions: {
        cost: 2,
        time: 2,
        energy: 2,
        social: 2,
        risk: 1,
        setting: 'both',
        ageRange: 'adult',
      },
      relations: [],
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
    });
    useVaultStore.getState().setStatus('custom:x', 'lit');
    expect(useVaultStore.getState().snapshot?.customNodes['custom:x']?.name).toBe('自定义');
    useVaultStore.getState().deleteCustomNode('custom:x');
    expect(useVaultStore.getState().snapshot?.customNodes['custom:x']?.deletedAt).toBeTruthy();
    expect(useVaultStore.getState().snapshot?.records['custom:x']?.deletedAt).toBeTruthy();
  });

  it('updateSettings / updateSync 合并字段', () => {
    useVaultStore.getState().updateSettings({ theme: 'light' });
    useVaultStore.getState().updateSync({ gistId: 'g1', autoPull: true });
    const snap = useVaultStore.getState().snapshot;
    expect(snap?.settings.theme).toBe('light');
    expect(snap?.sync?.gistId).toBe('g1');
    expect(snap?.sync?.autoPull).toBe(true);
  });
});
