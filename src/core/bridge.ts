import type { ExperienceNode } from './types';

/**
 * 桥接探索（纯函数，确定性）：
 * 给定两个已点亮节点 A、B，找它们之间的「空白」：
 *   1) 共同邻居（未点亮），即 A→X 且 B→X 或 X→A / X→B；
 *   2) BFS 从 A 到 B（≤3 跳），路径上的未点亮中间节点；
 *   3) 兜底：两者分类最近公共祖先下的未点亮节点，标注「弱桥接」。
 */

export type BridgeKind = 'common-neighbor' | 'path' | 'weak';

export interface BridgeResult {
  nodeId: string;
  kind: BridgeKind;
  /** 路径说明，如 A → X → B 或「A、B 共同邻居」 */
  via: string[];
  reason: string;
}

export interface BridgeInput {
  nodes: ExperienceNode[];
  aId: string;
  bId: string;
  litIds: Set<string>;
  excludedIds?: Set<string>;
  limit?: number;
}

function neighbors(nodes: ExperienceNode[]): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>();
  const add = (from: string, to: string) => {
    const set = adj.get(from);
    if (set) set.add(to);
    else adj.set(from, new Set([to]));
  };
  const exists = new Set(nodes.map((n) => n.id));
  for (const n of nodes) {
    for (const rel of n.relations) {
      if (rel.type === 'conflict') continue;
      if (!exists.has(rel.target)) continue;
      add(n.id, rel.target);
      add(rel.target, n.id);
    }
  }
  return adj;
}

function lcaCategory(a: string[], b: string[]): string | null {
  let out: string | null = null;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    if (a[i] === b[i]) out = a[i] ?? null;
    else break;
  }
  return out;
}

export function bridgeExplore(input: BridgeInput): BridgeResult[] {
  const { nodes, aId, bId, litIds, excludedIds, limit = 12 } = input;
  if (aId === bId) return [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const a = byId.get(aId);
  const b = byId.get(bId);
  if (!a || !b) return [];

  const adj = neighbors(nodes);
  const results: BridgeResult[] = [];
  const seen = new Set<string>();
  const blocked = (id: string) => litIds.has(id) || Boolean(excludedIds?.has(id));

  const push = (nodeId: string, kind: BridgeKind, via: string[], reason: string) => {
    if (seen.has(nodeId) || blocked(nodeId) || nodeId === aId || nodeId === bId) return;
    seen.add(nodeId);
    results.push({ nodeId, kind, via, reason });
  };

  // 1) 共同邻居
  const na = adj.get(aId) ?? new Set<string>();
  const nb = adj.get(bId) ?? new Set<string>();
  for (const id of Array.from(na).sort()) {
    if (nb.has(id)) push(id, 'common-neighbor', [aId, id, bId], 'A、B 的共同邻居');
  }

  // 2) BFS A→B ≤3 跳，收集中间未点亮节点
  if (results.length < limit) {
    const parent = new Map<string, string>();
    const dist = new Map<string, number>();
    const queue: string[] = [aId];
    dist.set(aId, 0);
    let foundPath: string[] | null = null;
    while (queue.length > 0) {
      const cur = queue.shift() as string;
      const d = dist.get(cur) ?? 0;
      if (cur === bId) {
        // 回溯路径
        const path: string[] = [bId];
        let p: string | undefined = bId;
        while (p && p !== aId) {
          p = parent.get(p);
          if (p) path.unshift(p);
        }
        foundPath = path;
        break;
      }
      if (d >= 3) continue;
      for (const next of Array.from(adj.get(cur) ?? []).sort()) {
        if (dist.has(next)) continue;
        dist.set(next, d + 1);
        parent.set(next, cur);
        queue.push(next);
      }
    }
    if (foundPath) {
      for (let i = 1; i < foundPath.length - 1; i += 1) {
        const id = foundPath[i] as string;
        push(id, 'path', foundPath, `位于 A→B 的 ${foundPath.length - 1} 跳路径上`);
      }
    }
  }

  // 3) 兜底：分类 LCA 下的未点亮节点
  if (results.length === 0) {
    const lca = lcaCategory(a.categoryPath, b.categoryPath);
    if (lca) {
      for (const n of nodes) {
        if (n.categoryPath[0] === lca) push(n.id, 'weak', [lca], `同属「${lca}」分类（弱桥接）`);
      }
    }
  }

  return results.slice(0, limit);
}
