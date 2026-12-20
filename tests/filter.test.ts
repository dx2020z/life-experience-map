import { describe, expect, it } from 'vitest';
import { EMPTY_FILTER, filterNodes, filterSummary } from '../src/core/filter';
import type { ExperienceNode, UserRecord } from '../src/core/types';

function node(id: string, extra: Partial<ExperienceNode> = {}): ExperienceNode {
  return {
    id,
    name: id,
    summary: '',
    categoryPath: ['自然与户外', '山野'],
    tags: ['户外'],
    dimensions: { cost: 1, time: 1, energy: 1, social: 1, risk: 1, setting: 'outdoor', ageRange: 'all' },
    relations: [],
    ...extra,
  };
}

describe('filterNodes', () => {
  const nodes = [
    node('a'),
    node('b', { categoryPath: ['美食与饮品', '做饭'], tags: ['独处'], dimensions: { cost: 2, time: 2, energy: 2, social: 2, risk: 2, setting: 'indoor', ageRange: 'adult' } }),
    node('c', { categoryPath: ['游戏与影音', '电子'], dimensions: { cost: 5, time: 5, energy: 5, social: 5, risk: 5, setting: 'virtual', ageRange: 'teen' } }),
  ];
  const records: Record<string, UserRecord> = {
    a: { nodeId: 'a', status: 'lit', createdAt: 'x', updatedAt: 'x', schemaVersion: 1 },
  };

  it('空筛选返回全部', () => {
    expect(filterNodes(nodes, EMPTY_FILTER, records)).toHaveLength(3);
  });

  it('按分类筛选', () => {
    expect(filterNodes(nodes, { ...EMPTY_FILTER, categories: ['自然与户外'] }, records).map((n) => n.id)).toEqual(['a']);
  });

  it('按标签筛选', () => {
    expect(filterNodes(nodes, { ...EMPTY_FILTER, tags: ['独处'] }, records).map((n) => n.id)).toEqual(['b']);
  });

  it('维度上限筛选', () => {
    expect(filterNodes(nodes, { ...EMPTY_FILTER, costMax: 2, riskMax: 2 }, records).map((n) => n.id)).toEqual(['a', 'b']);
  });

  it('场景与年龄筛选', () => {
    expect(filterNodes(nodes, { ...EMPTY_FILTER, settings: ['indoor'], ageRanges: ['adult'] }, records).map((n) => n.id)).toEqual(['b']);
  });

  it('状态筛选含未点亮', () => {
    expect(filterNodes(nodes, { ...EMPTY_FILTER, statuses: ['lit'] }, records).map((n) => n.id)).toEqual(['a']);
    expect(filterNodes(nodes, { ...EMPTY_FILTER, statuses: ['unlit'] }, records).map((n) => n.id)).toEqual(['b', 'c']);
  });

  it('已删除记录视为未点亮', () => {
    const recs = { ...records, a: { ...records.a!, deletedAt: 'y' } };
    expect(filterNodes(nodes, { ...EMPTY_FILTER, statuses: ['unlit'] }, recs).map((n) => n.id)).toEqual(['a', 'b', 'c']);
  });

  it('filterSummary 输出可读摘要', () => {
    expect(filterSummary({ ...EMPTY_FILTER, costMax: 1, categories: ['X'] })).toEqual(['分类: X', '成本 ≤ 1']);
  });
});
