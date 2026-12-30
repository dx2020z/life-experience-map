import { useMemo } from 'react';
import type { ExperienceNode } from '../core/types';
import { useUiStore, STATUS_META } from '../state/uiStore';
import { Celestial } from './MapView/Celestial';
import type { UserRecord } from '../core/types';

interface ListViewProps {
  nodes: ExperienceNode[];
  records: Record<string, UserRecord>;
  onSelect: (id: string) => void;
}

export function ListView({ nodes, records, onSelect }: ListViewProps) {
  const search = useUiStore((s) => s.search);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return nodes;
    return nodes.filter(
      (n) =>
        n.name.toLowerCase().includes(q) ||
        n.summary.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q)) ||
        n.categoryPath.some((c) => c.toLowerCase().includes(q)),
    );
  }, [nodes, search]);

  if (filtered.length === 0) {
    return (
      <div className="side-panel__body empty-state" data-testid="list-empty">
        <div className="empty-state__title">没有匹配的体验</div>
        <div>换个关键词，或清空筛选条件再试。</div>
      </div>
    );
  }

  return (
    <div className="side-panel__body" data-testid="list-view">
      <div className="panel-head">
        <span className="panel-head__title">体验列表</span>
        <span className="panel-head__meta">{filtered.length} 个</span>
      </div>
      {filtered.map((n) => {
        const rec = records[n.id];
        const status = rec && !rec.deletedAt ? rec.status : 'unlit';
        return (
          <button key={n.id} className="list-item" onClick={() => onSelect(n.id)}>
            <svg width="42" height="42" viewBox="-24 -24 48 48" aria-hidden="true">
              <Celestial state={status} kind={1} size={16} />
            </svg>
            <span className="list-item__main">
              <span className="list-item__name">{n.name}</span>
              <span className="list-item__sub">
                {n.categoryPath.join(' / ')} · {STATUS_META[status].label}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
