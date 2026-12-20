import type { ExperienceNode, UserRecord } from './types';

export interface VaultStats {
  totalNodes: number;
  lit: number;
  mastered: number;
  wish: number;
  avoid: number;
  paused: number;
  hidden: number;
  /** 已点亮（lit + mastered）覆盖的一级分类数 */
  categoriesTouched: number;
  /** 已点亮（lit + mastered）节点数 */
  explored: number;
}

export function computeStats(
  nodes: ExperienceNode[],
  records: Record<string, UserRecord>,
): VaultStats {
  const stats: VaultStats = {
    totalNodes: nodes.length,
    lit: 0,
    mastered: 0,
    wish: 0,
    avoid: 0,
    paused: 0,
    hidden: 0,
    categoriesTouched: 0,
    explored: 0,
  };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const cats = new Set<string>();
  for (const rec of Object.values(records)) {
    if (rec.deletedAt) continue;
    const node = byId.get(rec.nodeId);
    switch (rec.status) {
      case 'lit':
        stats.lit += 1;
        break;
      case 'mastered':
        stats.mastered += 1;
        break;
      case 'wish':
        stats.wish += 1;
        break;
      case 'avoid':
        stats.avoid += 1;
        break;
      case 'paused':
        stats.paused += 1;
        break;
      case 'hidden':
        stats.hidden += 1;
        break;
    }
    if ((rec.status === 'lit' || rec.status === 'mastered') && node) {
      const cat = node.categoryPath[0];
      if (cat) cats.add(cat);
    }
  }
  stats.explored = stats.lit + stats.mastered;
  stats.categoriesTouched = cats.size;
  return stats;
}
