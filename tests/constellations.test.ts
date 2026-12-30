import { it, expect, describe } from 'vitest';
import { loadLibrary } from '../src/data/library';
import { arrange } from '../src/components/MapView/arrange';
import { mergeIntoSnapshot } from '../src/core/merge';
import { contextFile, defaults } from '../src/components/contextFile';
import { exportSnapshot, parseImport } from '../src/storage/exportImport';
import type { UserRecord, VaultSnapshot } from '../src/core/types';
const nodes = loadLibrary();
const record: UserRecord = {
  nodeId: nodes[0]!.id,
  status: 'lit',
  createdAt: '2026-01-01',
  updatedAt: '2026-01-02',
  schemaVersion: 1,
};
const base: VaultSnapshot = {
  schemaVersion: 1,
  deviceId: 'DEVICE_X',
  sync: { gistId: 'CLOUD_X' },
  records: { [record.nodeId]: record },
  customNodes: {},
  settings: { theme: 'dark' },
};
const rich: UserRecord = {
  ...record,
  note: 'NOTE_X',
  interest: '很想做',
  wantAgain: false,
  company: '独自',
  important: true,
  story: 'STORY_X',
  reasons: { lit: 'REASON_X', wish: 'OLD_X' },
  feeling: 'like',
  dates: ['2004-01-01'],
  updatedAt: '2026-04-06',
  changes: [{ at: 'CHANGE_X', status: 'paused' }],
  evidence: [{ type: 'text', value: 'PROOF_X' }],
  visits: [{ date: '2005-02-02', story: 'VISIT_X', feeling: 'complex', id: 'VISIT_ID_X' }],
};
const next = { ...base, records: { [record.nodeId]: rich } };
it('旧版与新增字段都能备份再读入，合并保持原来的整条更新规则', () => {
  for (const snap of [base, next]) {
    const parsed = parseImport(exportSnapshot(snap).content);
    expect(parsed.records).toEqual(snap.records);
    expect(parsed.schemaVersion).toBe(1);
  }
  expect(mergeIntoSnapshot(base, next).snapshot.records).toEqual(next.records);
  expect(mergeIntoSnapshot(next, base).snapshot.records).toEqual(next.records);
});
describe.each(['md', 'txt', 'json'] as const)('%s 按允许的字段生成', (format) => {
  const entries = nodes.slice(0, 6);
  const records: VaultSnapshot['records'] = { ...next.records };
  const extra = [
    { status: 'hidden' as const },
    { deletedAt: '2026-06-01' },
    { visibility: 'private' as const },
    { nodeId: 'foreign' },
    { visibility: 'status-only' as const },
  ];
  extra.forEach((attrs, i) => {
    const n = entries[i + 1]!;
    records[n.id] = { ...record, nodeId: n.id, note: 'SECRET_X', story: 'SECRET_X', ...attrs };
  });
  const snap = { ...base, records };
  it('默认排除原文，日期可单独开启', () => {
    const { text, count } = contextFile(entries, snap, defaults, format);
    expect(count).toBe(2);
    expect(text).not.toMatch(/_X|2004|2005/);
    expect(text).toContain('不愿意');
    const dated = contextFile(entries, snap, { ...defaults, dates: true }, format).text;
    expect(dated).not.toMatch(/_X/);
    expect(dated).toContain('2005-02-02');
  });
  it('开放原文仍过滤非授权内容和系统信息', () => {
    const all = { ...defaults, reason: true, notes: true, stories: true, evidence: true };
    const { text } = contextFile(entries, snap, all, format);
    expect(text).not.toMatch(/SECRET_X|DEVICE_X|VISIT_ID_X|CLOUD_X|CHANGE_X|OLD_X|2004|2005/);
    for (const x of ['STORY', 'VISIT', 'NOTE', 'PROOF', 'REASON']) expect(text).toContain(x + '_X');
    if (format === 'json') expect(JSON.parse(text).体验记录).toHaveLength(2);
  });
});
it('添加新领域不改变原星座的位置，筛选保持天空坐标', () => {
  for (const w of [355, 1260]) {
    const before = arrange(nodes, nodes, {}, w, 540, null);
    const more = [
      ...nodes,
      ...['园艺', '天文'].map((id) => ({ ...nodes[0]!, id, categoryPath: [id, '分类'] })),
    ];
    const after = arrange(more, more, {}, w, 540, null);
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after).toHaveLength(19);
  }
});

import { chronicle } from '../src/components/memories';
it('回放按真实日期，闰日、同日两次、未来、跨年与未注明日期', () => {
  const r = {
    ...rich,
    status: 'paused' as const,
    dates: ['2024-02-29', '2024-02-29', '2023-02-29', '2032-03-01', 'not-a-date', '2025-01-01'],
    visits: [
      { id: 'a', date: '2024-02-29' },
      { id: 'b', date: '2024-02-29' },
    ],
  };
  const records = { ...next.records, [r.nodeId]: r };
  const id = nodes[1]!.id;
  const result = chronicle(nodes, { ...records, [id]: { ...record, nodeId: id } }, '2026-01-02');
  expect(result.events.map((e) => e.date)).toEqual(['2024-02-29', '2024-02-29', '2025-01-01']);
  expect(result.undated.map((n) => n.id)).toEqual([id]);
  for (const mask of [{ deletedAt: 'abc' }, { status: 'hidden' as const }]) {
    expect(chronicle(nodes, { [r.nodeId]: { ...r, ...mask } }).events).toEqual([]);
  }
});
it('愿望开始日只能取最近一次明确进入想探索的日期', () => {
  const r: UserRecord = { ...record, status: 'wish' };
  const list = () => chronicle(nodes, { [r.nodeId]: r }, '2026-03-01').wishes;
  expect(list()[0]?.since).toBe('');
  r.changes = [
    { at: '2024-01-01T10:00:00', status: 'wish' },
    { at: '2024-02-02T08:00:00', status: 'paused' },
    { at: '2025-08-09T08:00:00', status: 'wish' },
  ];
  expect(list()[0]?.since).toBe('2025-08-09');
});

it('拒绝错配记录及重复经历 ID，避免一次编辑覆盖他人或多条经历', () => {
  const bad = { ...rich, nodeId: 'exp.other.id' };
  expect(() =>
    parseImport(JSON.stringify({ ...base, records: { ...base.records, alias: record } })),
  ).toThrow();
  const duplicate = { ...rich, visits: [...rich.visits!, ...rich.visits!] };
  for (const r of [bad, duplicate])
    expect(() =>
      parseImport(JSON.stringify({ ...base, records: { [record.nodeId]: r } })),
    ).toThrow();
});
