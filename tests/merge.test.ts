import { describe, expect, it } from 'vitest';
import { mergeIntoSnapshot, mergeVaultData, vaultDataEqual } from '../src/core/merge';
import type { CustomNode, UserRecord, VaultSnapshot } from '../src/core/types';

function rec(nodeId: string, updatedAt: string, extra: Partial<UserRecord> = {}): UserRecord {
  return { nodeId, status: 'lit', createdAt: updatedAt, updatedAt, schemaVersion: 1, ...extra };
}

function snap(records: Record<string, UserRecord> = {}): VaultSnapshot {
  return {
    schemaVersion: 1,
    deviceId: 'dev-1',
    records,
    customNodes: {},
    settings: { theme: 'dark' },
  };
}

describe('mergeVaultData', () => {
  it('远端更新的记录覆盖本地', () => {
    const local = { records: { a: rec('a', '2026-01-01T00:00:00.000Z') }, customNodes: {} };
    const remote = { records: { a: rec('a', '2026-01-02T00:00:00.000Z', { status: 'mastered' }) }, customNodes: {} };
    const res = mergeVaultData(local, remote);
    expect(res.records.a?.status).toBe('mastered');
    expect(res.stats.updated).toBe(1);
  });

  it('本地更新的记录保留', () => {
    const local = { records: { a: rec('a', '2026-01-03T00:00:00.000Z', { status: 'avoid' }) }, customNodes: {} };
    const remote = { records: { a: rec('a', '2026-01-02T00:00:00.000Z') }, customNodes: {} };
    const res = mergeVaultData(local, remote);
    expect(res.records.a?.status).toBe('avoid');
    expect(res.stats.kept).toBe(1);
  });

  it('远端独有记录被新增', () => {
    const res = mergeVaultData({ records: {}, customNodes: {} }, { records: { b: rec('b', '2026-01-01T00:00:00.000Z') }, customNodes: {} });
    expect(res.records.b).toBeDefined();
    expect(res.stats.added).toBe(1);
  });

  it('tombstone 删除生效且不会复活', () => {
    const local = { records: { a: rec('a', '2026-01-01T00:00:00.000Z') }, customNodes: {} };
    const remote = {
      records: { a: rec('a', '2026-01-05T00:00:00.000Z', { deletedAt: '2026-01-05T00:00:00.000Z' }) },
      customNodes: {},
    };
    const res = mergeVaultData(local, remote);
    expect(res.records.a?.deletedAt).toBe('2026-01-05T00:00:00.000Z');
    expect(res.stats.removed).toBe(1);
    // 再合并一次，旧本地数据不会复活
    const again = mergeVaultData(local, { records: res.records, customNodes: {} });
    expect(again.records.a?.deletedAt).toBeDefined();
  });

  it('删除后更新的远端记录视为重新创建', () => {
    const local = { records: { a: rec('a', '2026-01-01T00:00:00.000Z', { deletedAt: '2026-01-02T00:00:00.000Z' }) }, customNodes: {} };
    const remote = { records: { a: rec('a', '2026-01-03T00:00:00.000Z') }, customNodes: {} };
    const res = mergeVaultData(local, remote);
    expect(res.records.a?.deletedAt).toBeUndefined();
    expect(res.stats.updated).toBe(1);
  });

  it('时间相同内容不同时取本地并记录冲突', () => {
    const local = { records: { a: rec('a', '2026-01-01T00:00:00.000Z', { story: '本地' }) }, customNodes: {} };
    const remote = { records: { a: rec('a', '2026-01-01T00:00:00.000Z', { story: '远端' }) }, customNodes: {} };
    const res = mergeVaultData(local, remote);
    expect(res.records.a?.story).toBe('本地');
    expect(res.conflicts).toHaveLength(1);
    expect(res.conflicts[0]?.winner).toBe('local');
  });

  it('自定义节点同样走 LWW', () => {
    const custom: CustomNode = {
      id: 'custom:x',
      custom: true,
      name: 'X',
      summary: '',
      categoryPath: ['我的体验'],
      tags: [],
      dimensions: { cost: 2, time: 2, energy: 2, social: 2, risk: 1, setting: 'both', ageRange: 'adult' },
      relations: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      schemaVersion: 1,
    };
    const res = mergeVaultData(
      { records: {}, customNodes: { 'custom:x': custom } },
      { records: {}, customNodes: { 'custom:x': { ...custom, name: 'X2', updatedAt: '2026-01-02T00:00:00.000Z' } } },
    );
    expect(res.customNodes['custom:x']?.name).toBe('X2');
  });
});

describe('mergeIntoSnapshot / vaultDataEqual', () => {
  it('合并快照保留本地 settings 与 deviceId', () => {
    const local = snap({ a: rec('a', '2026-01-01T00:00:00.000Z') });
    local.settings.theme = 'light';
    const remote = snap({ a: rec('a', '2026-01-02T00:00:00.000Z') });
    remote.settings.theme = 'dark';
    remote.deviceId = 'dev-2';
    const { snapshot } = mergeIntoSnapshot(local, remote);
    expect(snapshot.settings.theme).toBe('light');
    expect(snapshot.deviceId).toBe('dev-1');
    expect(snapshot.records.a?.updatedAt).toBe('2026-01-02T00:00:00.000Z');
  });

  it('数据相等判断与键顺序无关', () => {
    const a = { records: { a: rec('a', '2026-01-01T00:00:00.000Z'), b: rec('b', '2026-01-01T00:00:00.000Z') }, customNodes: {} };
    const b = { records: { b: rec('b', '2026-01-01T00:00:00.000Z'), a: rec('a', '2026-01-01T00:00:00.000Z') }, customNodes: {} };
    expect(vaultDataEqual(a, b)).toBe(true);
  });
});
