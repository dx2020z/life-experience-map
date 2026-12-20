import { useMemo, useState } from 'react';
import type { ExperienceNode } from '../core/types';
import { useUiStore } from '../state/uiStore';

interface SearchBoxProps {
  nodes: ExperienceNode[];
  onPick: (nodeId: string) => void;
  compact?: boolean;
}

/** 顶栏搜索：输入即过滤（150ms 防抖在调用方），回车选中第一条并居中 */
export function SearchBox({ nodes, onPick, compact = false }: SearchBoxProps) {
  const search = useUiStore((s) => s.search);
  const setSearch = useUiStore((s) => s.setSearch);
  const [local, setLocal] = useState(search);
  const [focused, setFocused] = useState(false);

  const matches = useMemo(() => {
    const q = local.trim().toLowerCase();
    if (!q) return [];
    return nodes
      .filter(
        (n) =>
          n.name.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)) ||
          n.categoryPath.some((c) => c.toLowerCase().includes(q)),
      )
      .slice(0, 8);
  }, [nodes, local]);

  function commit(value: string) {
    setLocal(value);
    setSearch(value);
  }

  return (
    <div style={{ position: 'relative' }}>
      <div className="search">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          aria-label="搜索体验"
          placeholder={compact ? '搜索体验' : '搜索体验 / 标签 / 分类'}
          value={local}
          onChange={(e) => commit(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && matches[0]) {
              onPick(matches[0].id);
              setFocused(false);
            }
            if (e.key === 'Escape') {
              commit('');
              setFocused(false);
            }
          }}
        />
      </div>
      {focused && matches.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            marginTop: 4,
            width: 260,
            background: 'var(--bg-3)',
            border: '1px solid var(--rule)',
            borderRadius: 2,
            zIndex: 50,
            overflow: 'hidden',
          }}
        >
          {matches.map((n) => (
            <button
              key={n.id}
              className="list-item"
              style={{ margin: 0, borderRadius: 0, border: 'none', borderBottom: '1px solid var(--line)' }}
              onMouseDown={(e) => {
                e.preventDefault();
                onPick(n.id);
                setFocused(false);
              }}
            >
              <span className="list-item__main">
                <span className="list-item__name">{n.name}</span>
                <span className="list-item__sub">{n.categoryPath.join(' / ')}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
