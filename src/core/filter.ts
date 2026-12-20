import type { AgeRange, ExperienceNode, FilterStatus, Setting, UserRecord } from './types';

/**
 * 多维筛选（纯函数）：
 * - 分类：一级分类多选（空 = 不限）；二级分类可选
 * - 标签：多选（满足任一即可，AND 语义对「全部标签」开启时）
 * - 维度上限：cost/time/energy/social/risk ≤ 阈值（null = 不限）
 * - setting / ageRange：多选
 * - 状态：可筛「未点亮」与 6 种记录状态
 */

export interface FilterState {
  categories: string[];
  tags: string[];
  costMax: number | null;
  timeMax: number | null;
  energyMax: number | null;
  socialMax: number | null;
  riskMax: number | null;
  settings: Setting[];
  ageRanges: AgeRange[];
  statuses: FilterStatus[];
}

export const EMPTY_FILTER: FilterState = {
  categories: [],
  tags: [],
  costMax: null,
  timeMax: null,
  energyMax: null,
  socialMax: null,
  riskMax: null,
  settings: [],
  ageRanges: [],
  statuses: [],
};

export function filterNodes(
  nodes: ExperienceNode[],
  filter: FilterState,
  records: Record<string, UserRecord>,
): ExperienceNode[] {
  const statusSet = new Set(filter.statuses);
  return nodes.filter((n) => {
    if (filter.categories.length > 0 && !filter.categories.includes(n.categoryPath[0] ?? '')) {
      return false;
    }
    if (filter.tags.length > 0 && !filter.tags.some((t) => n.tags.includes(t))) return false;
    if (filter.costMax !== null && n.dimensions.cost > filter.costMax) return false;
    if (filter.timeMax !== null && n.dimensions.time > filter.timeMax) return false;
    if (filter.energyMax !== null && n.dimensions.energy > filter.energyMax) return false;
    if (filter.socialMax !== null && n.dimensions.social > filter.socialMax) return false;
    if (filter.riskMax !== null && n.dimensions.risk > filter.riskMax) return false;
    if (filter.settings.length > 0 && !filter.settings.includes(n.dimensions.setting)) return false;
    if (filter.ageRanges.length > 0 && !filter.ageRanges.includes(n.dimensions.ageRange)) {
      return false;
    }
    if (statusSet.size > 0) {
      const rec = records[n.id];
      const status: FilterStatus = rec && !rec.deletedAt ? rec.status : 'unlit';
      if (!statusSet.has(status)) return false;
    }
    return true;
  });
}

/** 供 UI 展示的筛选摘要（用于「当前筛选」chips） */
export function filterSummary(filter: FilterState): string[] {
  const out: string[] = [];
  if (filter.categories.length > 0) out.push(`分类: ${filter.categories.join(' / ')}`);
  if (filter.tags.length > 0) out.push(`标签: ${filter.tags.join(' / ')}`);
  const dims: Array<[string, number | null]> = [
    ['成本', filter.costMax],
    ['时间', filter.timeMax],
    ['精力', filter.energyMax],
    ['社交', filter.socialMax],
    ['风险', filter.riskMax],
  ];
  for (const [name, v] of dims) if (v !== null) out.push(`${name} ≤ ${v}`);
  if (filter.settings.length > 0) out.push(`场景: ${filter.settings.join(' / ')}`);
  if (filter.ageRanges.length > 0) out.push(`年龄: ${filter.ageRanges.join(' / ')}`);
  if (filter.statuses.length > 0) out.push(`状态: ${filter.statuses.join(' / ')}`);
  return out;
}
