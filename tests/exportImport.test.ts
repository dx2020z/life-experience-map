import { describe, expect, it } from 'vitest';
import { applyImport, exportSnapshot, parseImport } from '../src/storage/exportImport';
import type { UserRecord, VaultSnapshot } from '../src/core/types';

function makeSnap(records: Record<string, UserRecord> = {}): VaultSnapshot {
  return {
    schemaVersion: 1,
    deviceId: 'dev-1',
    records,
    customNodes: {},
    settings: { theme: 'dark' },
  };
}

function rec(nodeId: string, updatedAt: string, extra: Partial<UserRecord> = {}): UserRecord {
  return { nodeId, status: 'lit', createdAt: updatedAt, updatedAt, schemaVersion: 1, ...extra };
}

describe('exportImport', () => {
  it('导出→解析往返一致，且不含 secrets 字段', () => {
    const snap = makeSnap({ a: rec('a', '2026-01-01T00:00:00.000Z', { story: '故事' }) });
    const { fileName, content } = exportSnapshot(snap, new Date('2026-12-19T10:00:00Z'));
    expect(fileName).toMatch(/^life-experience-map-\d{8}-\d{4}\.json$/);
    expect(content).not.toContain('secrets');
    const parsed = parseImport(content);
    expect(parsed.records.a?.story).toBe('故事');
    expect(parsed.exportedAt).toBe('2026-12-19T10:00:00.000Z');
  });

  it('非法 JSON 报错', () => {
    expect(() => parseImport('not json')).toThrow('不是有效的 JSON');
  });

  it('结构不符合 schema 报错', () => {
    expect(() => parseImport(JSON.stringify({ hello: 1 }))).toThrow('不符合');
  });

  it('合并模式走 LWW', () => {
    const local = makeSnap({ a: rec('a', '2026-01-01T00:00:00.000Z') });
    const incoming = makeSnap({ a: rec('a', '2026-01-05T00:00:00.000Z', { status: 'mastered' }), b: rec('b', '2026-01-01T00:00:00.000Z') });
    const res = applyImport(local, incoming, 'merge');
    expect(res.snapshot.records.a?.status).toBe('mastered');
    expect(res.snapshot.records.b).toBeDefined();
    expect(res.stats.added).toBe(1);
    expect(res.stats.updated).toBe(1);
  });

  it('覆盖模式保留本机 deviceId', () => {
    const local = makeSnap({ a: rec('a', '2026-01-01T00:00:00.000Z') });
    const incoming = makeSnap({ b: rec('b', '2026-01-01T00:00:00.000Z') });
    incoming.deviceId = 'dev-other';
    const res = applyImport(local, incoming, 'overwrite');
    expect(res.snapshot.deviceId).toBe('dev-1');
    expect(res.snapshot.records.a).toBeUndefined();
    expect(res.snapshot.records.b).toBeDefined();
  });
});
