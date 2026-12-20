import { beforeEach, describe, expect, it } from 'vitest';
import { getOrFreezeDailyNode, hashDate, pickDailyNode } from '../src/core/daily';
import type { ExperienceNode, UserRecord } from '../src/core/types';

function node(id: string): ExperienceNode {
  return {
    id,
    name: id,
    summary: '',
    categoryPath: ['分类', '子类'],
    tags: [],
    dimensions: { cost: 1, time: 1, energy: 1, social: 1, risk: 1, setting: 'both', ageRange: 'all' },
    relations: [],
  };
}

describe('daily 今日一星', () => {
  const nodes = [node('exp.a.one'), node('exp.a.two'), node('exp.a.three')];

  it('同一天同一库结果确定', () => {
    const a = pickDailyNode(nodes, {}, '2026-12-19');
    const b = pickDailyNode(nodes, {}, '2026-12-19');
    expect(a).toEqual(b);
    expect(a?.fresh).toBe(true);
    expect(a?.label).toBe('今日一星');
  });

  it('排除 avoid / hidden / 已删除', () => {
    const records: Record<string, UserRecord> = {
      'exp.a.one': { nodeId: 'exp.a.one', status: 'avoid', createdAt: 'x', updatedAt: 'x', schemaVersion: 1 },
      'exp.a.two': { nodeId: 'exp.a.two', status: 'hidden', createdAt: 'x', updatedAt: 'x', schemaVersion: 1 },
    };
    const pick = pickDailyNode(nodes, records, '2026-12-19');
    expect(pick?.nodeId).toBe('exp.a.three');
  });

  it('全部点亮时回看已点亮', () => {
    const records: Record<string, UserRecord> = {
      'exp.a.one': { nodeId: 'exp.a.one', status: 'lit', createdAt: 'x', updatedAt: 'x', schemaVersion: 1 },
      'exp.a.two': { nodeId: 'exp.a.two', status: 'mastered', createdAt: 'x', updatedAt: 'x', schemaVersion: 1 },
      'exp.a.three': { nodeId: 'exp.a.three', status: 'lit', createdAt: 'x', updatedAt: 'x', schemaVersion: 1 },
    };
    const pick = pickDailyNode(nodes, records, '2026-12-19');
    expect(pick?.fresh).toBe(false);
    expect(pick?.label).toBe('回看一星');
  });

  it('无候选返回 null', () => {
    expect(pickDailyNode([], {}, '2026-12-19')).toBeNull();
    const allAvoid: Record<string, UserRecord> = {
      'exp.a.one': { nodeId: 'exp.a.one', status: 'avoid', createdAt: 'x', updatedAt: 'x', schemaVersion: 1 },
    };
    expect(pickDailyNode([node('exp.a.one')], allAvoid, '2026-12-19')).toBeNull();
  });

  it('hashDate 是稳定数字且跨天不同', () => {
    expect(typeof hashDate('2026-12-19')).toBe('number');
    expect(hashDate('2026-12-19')).toBe(hashDate('2026-12-19'));
    expect(hashDate('2026-12-19')).not.toBe(hashDate('2026-12-20'));
  });

  describe('getOrFreezeDailyNode：当天冻结', () => {
    beforeEach(() => {
      localStorage.clear();
    });

    it('点亮当天被选中的星后，同一天仍显示同一颗（不会换成另一颗）', () => {
      const first = getOrFreezeDailyNode(nodes, {}, '2026-12-19');
      expect(first).not.toBeNull();
      const picked = first!.nodeId;
      // 用户把当天这颗星点亮了
      const records: Record<string, UserRecord> = {
        [picked]: { nodeId: picked, status: 'lit', createdAt: 'x', updatedAt: 'x', schemaVersion: 1 },
      };
      const again = getOrFreezeDailyNode(nodes, records, '2026-12-19');
      expect(again?.nodeId).toBe(picked);
      expect(again?.label).toBe('回看一星');
    });

    it('跨天后重新挑选', () => {
      const day1 = getOrFreezeDailyNode(nodes, {}, '2026-12-19');
      const day2 = getOrFreezeDailyNode(nodes, {}, '2026-12-20');
      expect(day1).not.toBeNull();
      expect(day2).not.toBeNull();
      // 同一天同一库，跨天可能相同也可能不同（取决于种子与库大小），但冻结值应按日期覆盖
      const raw = JSON.parse(localStorage.getItem('life-experience-map.daily') ?? '{}') as { date?: string };
      expect(raw.date).toBe('2026-12-20');
    });

    it('冻结的星被删除后重新挑选', () => {
      const first = getOrFreezeDailyNode(nodes, {}, '2026-12-19');
      const picked = first!.nodeId;
      const records: Record<string, UserRecord> = {
        [picked]: { nodeId: picked, status: 'lit', createdAt: 'x', updatedAt: 'x', schemaVersion: 1, deletedAt: 'y' },
      };
      const again = getOrFreezeDailyNode(nodes, records, '2026-12-19');
      expect(again).not.toBeNull();
      expect(again?.nodeId).not.toBe(picked);
    });
  });
});
