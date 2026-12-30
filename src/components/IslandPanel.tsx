import { useMemo } from 'react';
import type { ExperienceNode, UserRecord } from '../core/types';
import { useUiStore, STATUS_META } from '../state/uiStore';
import { Celestial } from './MapView/Celestial';

interface IslandPanelProps {
  /** 全部体验节点 */
  nodes: ExperienceNode[];
  records: Record<string, UserRecord>;
  /** 当前小岛（一级分类） */
  category: string;
  onSelect: (id: string) => void;
  onBack: () => void;
  /** 手机底部抽屉已经有自己的标题时，隐藏面板内重复的头 */
  showHead?: boolean;
}

/**
 * 小岛面板：进入一个小岛（一级分类）后，列出岛内所有体验。
 * 每一项都可以点进去看详情；点「回全景」或空白退出。
 */
export function IslandPanel({
  nodes,
  records,
  category,
  onSelect,
  onBack,
  showHead = true,
}: IslandPanelProps) {
  const search = useUiStore((s) => s.search);

  const members = useMemo(() => {
    const list = nodes.filter((n) => (n.categoryPath[0] ?? '其他') === category);
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (n) =>
        n.name.toLowerCase().includes(q) ||
        n.summary.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [nodes, category, search]);

  return (
    <div className="side-panel__body island-panel" data-testid="island-panel">
      {showHead && (
        <div className="island-panel__head">
          <button className="btn btn--sm btn--ghost island-panel__back" onClick={onBack}>
            ← 回全景
          </button>
          <div className="island-panel__title-row">
            <h2 className="island-panel__title">{category}</h2>
            <span className="panel-head__meta">{members.length} 颗星</span>
          </div>
          <p className="island-panel__hint">打开一颗星，写下你的故事。</p>
        </div>
      )}
      {!showHead && (
        <p className="island-panel__hint island-panel__hint--compact">选择一颗星，查看体验。</p>
      )}

      {members.length === 0 ? (
        <div className="empty-state">这个星团里暂时没有匹配的体验。</div>
      ) : (
        <div className="island-list">
          {members.map((n) => {
            const rec = records[n.id];
            const status = rec && !rec.deletedAt ? rec.status : 'unlit';
            return (
              <button
                key={n.id}
                className="island-item"
                data-testid={`island-node-${n.id}`}
                onClick={() => onSelect(n.id)}
              >
                <svg width="42" height="42" viewBox="-24 -24 48 48" aria-hidden="true">
                  <Celestial state={status} kind={1} size={16} />
                </svg>
                <span className="island-item__main">
                  <span className="island-item__name">{n.name}</span>
                  <span className="island-item__sub">
                    {n.categoryPath.slice(1).join(' / ') || category} · {STATUS_META[status].label}
                  </span>
                </span>
                <span className="island-item__arrow" aria-hidden="true">
                  →
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
