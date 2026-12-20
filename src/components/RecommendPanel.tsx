import { useMemo } from 'react';
import type { ExperienceNode, UserRecord } from '../core/types';
import { recommend } from '../core/recommend';
import { useUiStore } from '../state/uiStore';

interface RecommendPanelProps {
  nodes: ExperienceNode[];
  records: Record<string, UserRecord>;
  onSelect: (id: string) => void;
}

export function RecommendPanel({ nodes, records, onSelect }: RecommendPanelProps) {
  const selectNode = useUiStore((s) => s.selectNode);

  const { litCount, items } = useMemo(() => {
    const litIds = new Set<string>();
    const excluded = new Set<string>();
    for (const rec of Object.values(records)) {
      if (rec.deletedAt) {
        excluded.add(rec.nodeId);
        continue;
      }
      if (rec.status === 'lit' || rec.status === 'mastered') litIds.add(rec.nodeId);
      if (rec.status === 'avoid' || rec.status === 'hidden') excluded.add(rec.nodeId);
    }
    const result = recommend({ nodes, litIds, excludedIds: excluded, limit: 12 });
    const byId = new Map(nodes.map((n) => [n.id, n]));
    return {
      litCount: litIds.size,
      items: result.map((r) => ({ rec: r, node: byId.get(r.nodeId) })).filter((x) => x.node),
    };
  }, [nodes, records]);

  if (litCount === 0) {
    return (
      <div className="side-panel__body" data-testid="recommend-panel">
        <div className="empty-state">
          <div className="empty-state__title">还没有已点亮的体验</div>
          <div>先在星图里点亮一个你做过的体验，这里会推荐与它相似、互补或可作为下一步的未点亮体验。</div>
        </div>
      </div>
    );
  }

  return (
    <div className="side-panel__body" data-testid="recommend-panel">
      <div className="panel-head">
        <span className="panel-head__title">邻接推荐</span>
        <span className="panel-head__meta">基于 {litCount} 个已点亮</span>
      </div>
      {items.length === 0 ? (
        <div className="empty-state">暂时没有可推荐的未点亮体验，试试多点亮几个或放宽筛选。</div>
      ) : (
        items.map(({ rec, node }) => (
          <button
            key={rec.nodeId}
            className="recommend-item"
            onClick={() => {
              selectNode(node!.id);
              onSelect(node!.id);
            }}
          >
            <div className="list-item__name">{node!.name}</div>
            <div className="recommend-item__reason">{rec.reasons.join('；')}</div>
          </button>
        ))
      )}
    </div>
  );
}
