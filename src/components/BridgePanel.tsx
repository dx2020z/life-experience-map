import { useMemo, useState } from 'react';
import type { ExperienceNode, UserRecord } from '../core/types';
import { bridgeExplore } from '../core/bridge';
import { useUiStore } from '../state/uiStore';

interface BridgePanelProps {
  nodes: ExperienceNode[];
  records: Record<string, UserRecord>;
  onSelect: (id: string) => void;
}

export function BridgePanel({ nodes, records, onSelect }: BridgePanelProps) {
  const bridgeA = useUiStore((s) => s.bridgeA);
  const bridgeB = useUiStore((s) => s.bridgeB);
  const setBridge = useUiStore((s) => s.setBridge);
  const selectNode = useUiStore((s) => s.selectNode);
  const [query, setQuery] = useState('');

  const litNodes = useMemo(() => {
    const out: ExperienceNode[] = [];
    for (const n of nodes) {
      const rec = records[n.id];
      if (rec && !rec.deletedAt && (rec.status === 'lit' || rec.status === 'mastered')) out.push(n);
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }, [nodes, records]);

  const filteredLit = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return litNodes;
    return litNodes.filter((n) => n.name.toLowerCase().includes(q) || n.categoryPath.some((c) => c.toLowerCase().includes(q)));
  }, [litNodes, query]);

  const results = useMemo(() => {
    if (!bridgeA || !bridgeB) return [];
    const litIds = new Set(litNodes.map((n) => n.id));
    const excluded = new Set<string>();
    for (const rec of Object.values(records)) {
      if (rec.deletedAt || rec.status === 'avoid' || rec.status === 'hidden') excluded.add(rec.nodeId);
    }
    return bridgeExplore({ nodes, aId: bridgeA, bId: bridgeB, litIds, excludedIds: excluded, limit: 12 });
  }, [bridgeA, bridgeB, nodes, records, litNodes]);

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  return (
    <div className="side-panel__body" data-testid="bridge-panel">
      <div className="panel-head">
        <span className="panel-head__title">桥接探索</span>
        <span className="panel-head__meta">已点亮 {litNodes.length}</span>
      </div>
      {litNodes.length < 2 ? (
        <div className="empty-state">至少点亮两个体验，才能找它们之间的空白节点。</div>
      ) : (
        <>
          <div className="field">
            <label htmlFor="bridge-query">搜索已点亮节点</label>
            <input id="bridge-query" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="输入名称或分类" />
          </div>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <NodeSelect label="起点 A" nodes={filteredLit} value={bridgeA} onChange={(v) => setBridge('a', v)} />
            <NodeSelect label="终点 B" nodes={filteredLit} value={bridgeB} onChange={(v) => setBridge('b', v)} />
          </div>
          {bridgeA && bridgeB && bridgeA !== bridgeB && (
            <>
              <h3 className="section__title" style={{ marginTop: 10 }}>
                之间的空白节点
              </h3>
              {results.length === 0 ? (
                <div className="empty-state">这两个体验之间暂时找不到未点亮的桥接节点。</div>
              ) : (
                results.map((r) => {
                  const node = byId.get(r.nodeId);
                  if (!node) return null;
                  return (
                    <button
                      key={r.nodeId}
                      className="recommend-item"
                      onClick={() => {
                        selectNode(node.id);
                        onSelect(node.id);
                      }}
                    >
                      <div className="list-item__name">{node.name}</div>
                      <div className="recommend-item__reason">{r.reason}</div>
                    </button>
                  );
                })
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function NodeSelect({
  label,
  nodes,
  value,
  onChange,
}: {
  label: string;
  nodes: ExperienceNode[];
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  return (
    <div className="field" style={{ flex: 1, minWidth: 120 }}>
      <label>{label}</label>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} aria-label={label}>
        <option value="">请选择…</option>
        {nodes.map((n) => (
          <option key={n.id} value={n.id}>
            {n.name}
          </option>
        ))}
      </select>
    </div>
  );
}
