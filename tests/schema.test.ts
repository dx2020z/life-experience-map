import { describe, expect, it } from 'vitest';
import { formatZodError, safeParseVaultSnapshot, vaultSnapshotSchema } from '../src/core/schema';
import type { VaultSnapshot } from '../src/core/types';

const base: VaultSnapshot = {
  schemaVersion: 1,
  deviceId: 'dev-1',
  records: {
    'exp.a.b': {
      nodeId: 'exp.a.b',
      status: 'lit',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      schemaVersion: 1,
      story: '故事',
    },
  },
  customNodes: {},
  settings: { theme: 'dark' },
};

describe('schema', () => {
  it('合法快照通过', () => {
    expect(safeParseVaultSnapshot(base)).not.toBeNull();
  });

  it('缺少必要字段被拒绝', () => {
    const bad = { ...base, records: { x: { nodeId: 'x', status: 'nope', createdAt: 'a', updatedAt: 'a', schemaVersion: 1 } } };
    const res = vaultSnapshotSchema.safeParse(bad);
    expect(res.success).toBe(false);
    if (!res.success) expect(formatZodError(res.error)).toContain('status');
  });

  it('schemaVersion 必须为 1', () => {
    expect(safeParseVaultSnapshot({ ...base, schemaVersion: 2 })).toBeNull();
  });

  it('story 超长被拒绝', () => {
    const bad = { ...base, records: { x: { ...base.records['exp.a.b'], story: 'a'.repeat(5001) } } };
    expect(safeParseVaultSnapshot(bad)).toBeNull();
  });

  it('visibility 预留字段可接受', () => {
    const ok = { ...base, records: { x: { ...base.records['exp.a.b'], visibility: 'private' } } };
    expect(safeParseVaultSnapshot(ok)).not.toBeNull();
  });
});
