import { describe, expect, it } from 'vitest';
import { computeStats } from '../src/core/stats';
import type { ExperienceNode, UserRecord } from '../src/core/types';

function node(id: string, cat: string): ExperienceNode {
  return {
    id,
    name: id,
    summary: '',
    categoryPath: [cat, '子'],
    tags: [],
    dimensions: { cost: 1, time: 1, energy: 1, social: 1, risk: 1, setting: 'both', ageRange: 'all' },
    relations: [],
  };
}

describe('computeStats', () => {
  it('统计各状态与覆盖分类', () => {
    const nodes = [node('a', '甲'), node('b', '乙'), node('c', '甲')];
    const records: Record<string, UserRecord> = {
      a: { nodeId: 'a', status: 'lit', createdAt: 'x', updatedAt: 'x', schemaVersion: 1 },
      b: { nodeId: 'b', status: 'mastered', createdAt: 'x', updatedAt: 'x', schemaVersion: 1 },
      c: { nodeId: 'c', status: 'wish', createdAt: 'x', updatedAt: 'x', schemaVersion: 1 },
    };
    const s = computeStats(nodes, records);
    expect(s).toMatchObject({ totalNodes: 3, lit: 1, mastered: 1, wish: 1, explored: 2, categoriesTouched: 2 });
  });

  it('已删除记录不计入', () => {
    const nodes = [node('a', '甲')];
    const records: Record<string, UserRecord> = {
      a: { nodeId: 'a', status: 'lit', createdAt: 'x', updatedAt: 'x', schemaVersion: 1, deletedAt: 'y' },
    };
    expect(computeStats(nodes, records).explored).toBe(0);
  });
});
