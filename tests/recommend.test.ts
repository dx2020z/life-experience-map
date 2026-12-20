import { describe, expect, it } from 'vitest';
import { recommend } from '../src/core/recommend';
import type { ExperienceNode } from '../src/core/types';

function node(id: string, extra: Partial<ExperienceNode> = {}): ExperienceNode {
  return {
    id,
    name: id,
    summary: '',
    categoryPath: ['测试'],
    tags: [],
    dimensions: { cost: 2, time: 2, energy: 2, social: 2, risk: 1, setting: 'both', ageRange: 'adult' },
    relations: [],
    ...extra,
  };
}

describe('recommend', () => {
  const nodes: ExperienceNode[] = [
    node('a', { name: '看日出', relations: [{ type: 'similar', target: 'b', weight: 0.9 }] }),
    node('b', { name: '看日落', relations: [{ type: 'complement', target: 'c', weight: 0.8 }] }),
    node('c', { name: '露营过夜', relations: [{ type: 'prerequisite', target: 'd', weight: 0.7 }] }),
    node('d', { name: '篝火晚会' }),
    node('e', { name: '蹦极', relations: [{ type: 'conflict', target: 'a' }] }),
    node('f', { name: '同分类的陌生体验', categoryPath: ['测试'], tags: [] }),
  ];

  it('没有已点亮节点时返回空', () => {
    expect(recommend({ nodes, litIds: new Set() })).toEqual([]);
  });

  it('推荐带理由、确定性、排除 avoid/hidden', () => {
    const lit = new Set(['a']);
    const res = recommend({ nodes, litIds: lit, excludedIds: new Set(['e']) });
    expect(res[0]?.nodeId).toBe('b');
    expect(res[0]?.reasons.join('')).toContain('相似');
    expect(res.some((r) => r.nodeId === 'a')).toBe(false);
    expect(res.some((r) => r.nodeId === 'e')).toBe(false);
    const again = recommend({ nodes, litIds: lit, excludedIds: new Set(['e']) });
    expect(again).toEqual(res);
  });

  it('冲突关系让候选被扣分排除', () => {
    // e 与 a 冲突：若 a 已点亮，e 不应出现在推荐里（分数为负）
    const res = recommend({ nodes, litIds: new Set(['a']) });
    expect(res.some((r) => r.nodeId === 'e')).toBe(false);
  });

  it('维度相似度可独立产生推荐理由', () => {
    const res = recommend({ nodes, litIds: new Set(['a']), limit: 20 });
    const f = res.find((r) => r.nodeId === 'f');
    expect(f).toBeDefined();
    expect(f?.reasons.length).toBeGreaterThan(0);
  });
});
