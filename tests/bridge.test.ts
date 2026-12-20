import { describe, expect, it } from 'vitest';
import { bridgeExplore } from '../src/core/bridge';
import type { ExperienceNode } from '../src/core/types';

function node(id: string, extra: Partial<ExperienceNode> = {}): ExperienceNode {
  return {
    id,
    name: id,
    summary: '',
    categoryPath: ['分类', '子类'],
    tags: [],
    dimensions: { cost: 2, time: 2, energy: 2, social: 2, risk: 1, setting: 'both', ageRange: 'adult' },
    relations: [],
    ...extra,
  };
}

describe('bridgeExplore', () => {
  it('找到共同邻居', () => {
    const nodes = [
      node('a', { relations: [{ type: 'similar', target: 'x' }] }),
      node('b', { relations: [{ type: 'similar', target: 'x' }] }),
      node('x'),
    ];
    const res = bridgeExplore({ nodes, aId: 'a', bId: 'b', litIds: new Set(['a', 'b']) });
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({ nodeId: 'x', kind: 'common-neighbor' });
  });

  it('共同邻居没有时走 BFS 路径', () => {
    const nodes = [
      node('a', { relations: [{ type: 'similar', target: 'm1' }] }),
      node('m1', { relations: [{ type: 'similar', target: 'm2' }] }),
      node('m2', { relations: [{ type: 'similar', target: 'b' }] }),
      node('b'),
    ];
    const res = bridgeExplore({ nodes, aId: 'a', bId: 'b', litIds: new Set(['a', 'b']) });
    expect(res.some((r) => r.nodeId === 'm1' && r.kind === 'path')).toBe(true);
    expect(res.some((r) => r.nodeId === 'm2' && r.kind === 'path')).toBe(true);
  });

  it('都找不到时弱桥接兜底同分类', () => {
    const nodes = [
      node('a', { categoryPath: ['分类', '甲'] }),
      node('b', { categoryPath: ['分类', '乙'] }),
      node('c', { categoryPath: ['分类', '丙'] }),
    ];
    const res = bridgeExplore({ nodes, aId: 'a', bId: 'b', litIds: new Set(['a', 'b']) });
    expect(res.some((r) => r.nodeId === 'c' && r.kind === 'weak')).toBe(true);
  });

  it('排除已点亮与 avoid/hidden', () => {
    const nodes = [
      node('a', { relations: [{ type: 'similar', target: 'x' }] }),
      node('b', { relations: [{ type: 'similar', target: 'x' }] }),
      node('x'),
    ];
    const res = bridgeExplore({ nodes, aId: 'a', bId: 'b', litIds: new Set(['a', 'b', 'x']) });
    expect(res).toEqual([]);
  });

  it('无效输入返回空数组', () => {
    expect(bridgeExplore({ nodes: [], aId: 'a', bId: 'b', litIds: new Set() })).toEqual([]);
    const nodes = [node('a'), node('b')];
    expect(bridgeExplore({ nodes, aId: 'a', bId: 'a', litIds: new Set() })).toEqual([]);
  });
});
