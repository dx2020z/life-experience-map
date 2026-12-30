import { beforeEach, describe, it, expect, vi } from 'vitest';
import { useSyncStore } from '../src/state/syncStore';
import { useVaultStore, configureVaultStorage } from '../src/state/vaultStore';
import { MemoryStorage } from '../src/storage/IndexedDbStorage';
import { createDefaultSnapshot } from '../src/storage/defaultSnapshot';
import type { VaultSnapshot } from '../src/core/types';
import { loadLibrary } from '../src/data/library';

const net = vi.hoisted(() => ({ pull: vi.fn(), push: vi.fn(), load: vi.fn() }));
vi.mock('../src/storage/deviceSecrets', () => ({ deviceSecretsStore: { load: net.load } }));
vi.mock('../src/sync/GistAdapter', () => ({
  GistAdapter: class {
    pull = net.pull;
    push = net.push;
  },
}));
// The adapter and the codec are isolated here. Their own tests cover transport and encryption.
vi.mock('../src/sync/crypto', () => ({
  encryptJson: async (v: unknown) => v,
  decryptJson: async (v: unknown) => v,
}));
const vault = useVaultStore.getState,
  sync = useSyncStore.getState;
const time = '2020-01-01T00:00:00.000Z';
function remote(): VaultSnapshot {
  return {
    ...createDefaultSnapshot(),
    records: {
      a: {
        nodeId: 'a',
        schemaVersion: 1,
        status: 'lit',
        story: 'before',
        createdAt: time,
        updatedAt: time,
      },
    },
  };
}
beforeEach(() => {
  configureVaultStorage(new MemoryStorage());
  vi.resetAllMocks();
  useVaultStore.setState({
    ready: true,
    snapshot: { ...remote(), sync: { gistId: 'test-space' } },
  });
  useSyncStore.setState({ busy: false, phase: 'idle', message: null, conflicts: [] });
  net.load.mockResolvedValue({ token: 'test-token', passphrase: 'example-passphrase' });
  net.pull.mockResolvedValue(remote());
});
describe('manual sync / in-memory remote', () => {
  it.each(['add', 'edit', 'remove', 'custom'])('pushes a local-only change (%s)', async (op) => {
    if (op === 'add') vault().setStatus('b', 'wish');
    if (op === 'edit') vault().patchRecord('a', { story: 'after' });
    if (op === 'remove') vault().deleteRecord('a');
    if (op === 'custom')
      vault().upsertCustomNode({
        ...loadLibrary()[0]!,
        custom: true,
        id: 'custom:example',
        schemaVersion: 1,
        createdAt: time,
        updatedAt: time,
      });
    await sync().syncNow();
    expect(net.push).toHaveBeenCalledTimes(1);
    expect(net.push.mock.calls[0]?.[0]).toMatchObject({
      records: vault().snapshot!.records,
      customNodes: vault().snapshot!.customNodes,
    });
  });
  it('does not push after a remote-only update', async () => {
    const r = remote();
    r.records.a!.story = 'other';
    r.records.a!.updatedAt = '2021-01-01T00:00:00.000Z';
    net.pull.mockResolvedValue(r);
    await sync().syncNow();
    expect(vault().snapshot!.records.a!.story).toBe('other');
    expect(net.push).not.toHaveBeenCalled();
  });
  it('does not push equal data', async () => {
    await sync().syncNow();
    expect(net.push).not.toHaveBeenCalled();
    expect(sync().phase).toBe('ok');
  });
  it('keeps edits while pulling', async () => {
    net.pull.mockImplementationOnce(async () => {
      vault().patchRecord('a', { story: 'during pull' });
      return remote();
    });
    await sync().syncNow();
    expect(vault().snapshot!.records.a!.story).toBe('during pull');
    expect(net.push.mock.calls[0]?.[0].records.a.story).toBe('during pull');
  });
  it('keeps edits while pushing and can upload them next time', async () => {
    net.pull.mockResolvedValueOnce(null);
    net.push.mockImplementationOnce(async () => {
      vault().patchRecord('a', { story: 'during push' });
    });
    await sync().syncNow();
    expect(vault().snapshot!.records.a!.story).toBe('during push');
    expect(sync().message).toContain('再次同步');
    await sync().syncNow();
    expect(net.push.mock.calls[1]?.[0].records.a.story).toBe('during push');
  });
  it('serializes concurrent requests before the first await', async () => {
    await Promise.all([sync().syncNow(), sync().syncNow(), sync().pullOnly()]);
    expect(net.pull).toHaveBeenCalledTimes(1);
  });
  it('recovers when reading local credentials fails', async () => {
    net.load.mockRejectedValueOnce(new Error('test storage failure'));
    await sync().syncNow();
    expect(sync().phase).toBe('error');
    expect(sync().busy).toBe(false);
    expect(net.push).not.toHaveBeenCalled();
  });
});
