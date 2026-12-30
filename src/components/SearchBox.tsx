import { useState, useMemo, useRef, useEffect } from 'react';
import type { ExperienceNode } from '../core/types';
import { Icon } from './Icons';

export function SearchBox({
  nodes,
  onPick,
  onClose,
}: {
  nodes: ExperienceNode[];
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [query, set] = useState('');
  const [index, highlight] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    box.current?.focus();
  }, []);
  const q = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      q
        ? nodes
            .filter((n) =>
              [n.name, n.summary, ...n.tags, ...n.categoryPath].some((t) =>
                t.toLowerCase().includes(q),
              ),
            )
            .sort((a, b) => Number(b.name === q) - Number(a.name === q))
        : [],
    [nodes, q],
  );
  const active = matches[index];
  return (
    <div
      className="lookup-shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div role="search" className="lookup">
        <div className="search-bar">
          <Icon name="search" size={22} />
          <input
            ref={box}
            value={query}
            placeholder="搜索体验、分类或标签"
            aria-label="搜索体验"
            role="combobox"
            aria-expanded={!!matches.length}
            aria-controls="search-results"
            aria-activedescendant={active ? 'hit-' + index : undefined}
            onChange={(e) => {
              set(e.target.value);
              highlight(0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || !active) return;
              if (e.key === 'Enter') {
                onPick(active.id);
                return;
              }
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const next =
                  (index + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
                highlight(next);
                document.getElementById('hit-' + next)?.scrollIntoView({ block: 'nearest' });
              }
            }}
          />
          <button className="action-icon" aria-label="关闭搜索" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div id="search-results" role="listbox" aria-label="匹配的体验">
          {matches.map((n, i) => (
            <button
              key={n.id}
              id={'hit-' + i}
              className="list-item"
              role="option"
              aria-selected={i === index}
              onClick={() => onPick(n.id)}
            >
              <span className="list-item__main">
                <span className="list-item__name">{n.name}</span>
                <span className="list-item__sub">{n.categoryPath.join(' / ')}</span>
              </span>
              <Icon name="arrow" />
            </button>
          ))}
        </div>
        {!!q && !matches.length && <p>当前范围内没找到，试试其他关键词或调整筛选。</p>}
      </div>
    </div>
  );
}
