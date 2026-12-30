import { useMemo } from 'react';
import type { ExperienceNode, UserRecord } from '../core/types';
import { recommend } from '../core/recommend';

interface RecommendPanelProps {
  nodes: ExperienceNode[];
  records: Record<string, UserRecord>;
  onSelect: (id: string) => void;
}

export function RecommendPanel({ nodes, records, onSelect }: RecommendPanelProps) {
  const { litCount, items } = useMemo(() => {
    const litIds = new Set<string>();
    const excluded = new Set<string>();
    for (const rec of Object.values(records)) {
      if (rec.deletedAt) {
        excluded.add(rec.nodeId);
        continue;
      }
      if (rec.status === 'lit' || rec.status === 'mastered') litIds.add(rec.nodeId);
      if (rec.status === 'avoid' || rec.status === 'hidden' || rec.status === 'paused')
        excluded.add(rec.nodeId);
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
          <div className="empty-state__title">从一颗熟悉的星开始</div>
          <div>点亮一件你做过的事，就能看到与它相似、互补的体验。</div>
        </div>
      </div>
    );
  }

  return (
    <div className="side-panel__body" data-testid="recommend-panel">
      <div className="panel-head">
        <span className="panel-head__title">下一颗星</span>
        <span className="panel-head__meta">基于 {litCount} 个已点亮</span>
      </div>
      {items.length === 0 ? (
        <div className="empty-state">暂时没有可推荐的未点亮体验，试试多点亮几个或放宽筛选。</div>
      ) : (
        items.map(({ rec, node }, index) => (
          <button
            key={rec.nodeId}
            className="recommend-item"
            onClick={() => {
              onSelect(node!.id);
            }}
          >
            <small className="rec-num">推荐 {String(index + 1).padStart(2, '0')}</small>
            <div className="list-item__name">{node!.name}</div>
            <div className="recommend-item__reason">{rec.reasons.join('；')}</div>
          </button>
        ))
      )}
    </div>
  );
}
