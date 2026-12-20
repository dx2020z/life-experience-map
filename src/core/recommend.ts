import type { ExperienceNode, Relation } from './types';

/**
 * 邻接推荐（纯函数，确定性）：
 * - 只从「已点亮（lit/mastered）」节点出发；
 * - 候选 = 未被排除的节点（avoid / hidden / 已删除由调用方放进 excludedIds）；
 * - 分数 = 关系加分 + 维度相似度 + 同分类/同标签加分；
 * - 排序：分数降序 → id 升序；
 * - 每条推荐必须给出「为什么」。
 *
 * 关系方向约定（与 PRD 一致）：
 * - similar / complement / conflict 视为无向，双向检查；
 * - prerequisite 有向：source 是 target 的前置。
 */

export interface RecommendInput {
  nodes: ExperienceNode[];
  /** 已点亮节点 id 集合 */
  litIds: Set<string>;
  /** 被排除的节点 id（avoid / hidden / 已删除） */
  excludedIds?: Set<string>;
  /** 可选：用户自定义节点也参与候选（由调用方传入） */
  extraCandidates?: ExperienceNode[];
  limit?: number;
}

export interface Recommendation {
  nodeId: string;
  score: number;
  /** 可读的推荐理由（中文） */
  reasons: string[];
}

const DIM_KEYS = ['cost', 'time', 'energy', 'social', 'risk'] as const;

function dimensionSimilarity(a: ExperienceNode, b: ExperienceNode): number {
  let sum = 0;
  for (const key of DIM_KEYS) {
    sum += 1 - Math.abs(a.dimensions[key] - b.dimensions[key]) / 5;
  }
  const base = sum / DIM_KEYS.length;
  const settingBonus = a.dimensions.setting === b.dimensions.setting ? 0.05 : 0;
  return base * 3 + settingBonus;
}

interface Acc {
  score: number;
  reasons: string[];
}

/**
 * 应用一条关系。
 * sourceIsCandidate：这条关系是候选节点指向已点亮节点（候选 -> lit）。
 *   - prerequisite 且候选 -> lit：候选是 lit 的前置，理由「是 X 的前置」
 *   - prerequisite 且 lit -> 候选：lit 是候选的前置，理由「是 X 的下一步」
 */
function applyRelation(rel: Relation, litName: string, sourceIsCandidate: boolean, acc: Acc): void {
  const w = rel.weight ?? 0.5;
  switch (rel.type) {
    case 'similar':
      acc.score += 10 * w;
      acc.reasons.push(`与你点亮的「${litName}」相似`);
      break;
    case 'complement':
      acc.score += 10 * w;
      acc.reasons.push(`与「${litName}」互补`);
      break;
    case 'prerequisite':
      acc.score += 8 * w;
      acc.reasons.push(sourceIsCandidate ? `是「${litName}」的前置` : `是「${litName}」的下一步`);
      break;
    case 'conflict':
      acc.score -= 100;
      break;
  }
}

export function recommend(input: RecommendInput): Recommendation[] {
  const { nodes, litIds, excludedIds, extraCandidates, limit = 12 } = input;
  if (litIds.size === 0) return [];

  const byId = new Map<string, ExperienceNode>();
  for (const n of nodes) byId.set(n.id, n);
  for (const n of extraCandidates ?? []) byId.set(n.id, n);

  const litNodes = Array.from(litIds)
    .map((id) => byId.get(id))
    .filter((n): n is ExperienceNode => Boolean(n));
  if (litNodes.length === 0) return [];

  const litTagSet = new Set<string>();
  for (const lit of litNodes) for (const t of lit.tags) litTagSet.add(t);

  const scored: Array<{ node: ExperienceNode; score: number; reasons: string[] }> = [];

  for (const candidate of byId.values()) {
    if (litIds.has(candidate.id)) continue;
    if (excludedIds?.has(candidate.id)) continue;

    const acc: Acc = { score: 0, reasons: [] };

    // 1) 已点亮节点 -> 候选（lit.relations 的 target 是候选）
    for (const lit of litNodes) {
      for (const rel of lit.relations) {
        if (rel.target !== candidate.id) continue;
        applyRelation(rel, lit.name, false, acc);
      }
    }

    // 2) 候选 -> 已点亮节点（candidate.relations 的 target 是已点亮）
    for (const rel of candidate.relations) {
      const lit = litNodes.find((l) => l.id === rel.target);
      if (!lit) continue;
      applyRelation(rel, lit.name, true, acc);
    }

    // 3) 维度相似度（与最近的已点亮节点）
    let bestSim = -1;
    let bestLit: ExperienceNode | null = null;
    for (const lit of litNodes) {
      const sim = dimensionSimilarity(lit, candidate);
      if (sim > bestSim) {
        bestSim = sim;
        bestLit = lit;
      }
    }
    if (bestLit && bestSim > 0) {
      acc.score += bestSim;
      if (acc.reasons.length === 0 && bestSim >= 1.5) {
        acc.reasons.push(`与「${bestLit.name}」的体验维度接近`);
      }
    }

    // 4) 同分类 / 同标签
    let sharedCat = false;
    for (const lit of litNodes) {
      if (lit.categoryPath[0] === candidate.categoryPath[0]) {
        sharedCat = true;
        break;
      }
    }
    if (sharedCat) {
      acc.score += 1;
      if (acc.reasons.length === 0) acc.reasons.push(`同属「${candidate.categoryPath[0] ?? ''}」`);
    }
    let sharedTags = 0;
    for (const t of candidate.tags) if (litTagSet.has(t)) sharedTags += 1;
    acc.score += Math.min(sharedTags * 0.5, 2);

    if (acc.score <= 0) continue;
    // 去重理由，最多 2 条
    const uniqReasons = Array.from(new Set(acc.reasons)).slice(0, 2);
    if (uniqReasons.length === 0) uniqReasons.push('维度接近');
    scored.push({
      node: candidate,
      score: Math.round(acc.score * 100) / 100,
      reasons: uniqReasons,
    });
  }

  scored.sort((a, b) => b.score - a.score || a.node.id.localeCompare(b.node.id));
  return scored.slice(0, limit).map((s) => ({
    nodeId: s.node.id,
    score: s.score,
    reasons: s.reasons,
  }));
}
