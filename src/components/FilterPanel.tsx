import { useMemo } from 'react';
import type { ExperienceNode } from '../core/types';
import { EMPTY_FILTER, type FilterState } from '../core/filter';
import { useUiStore, STATUS_META } from '../state/uiStore';
import { AGE_RANGE_LABELS, SETTING_LABELS } from '../config/constants';
import { StatusStar } from './StatusStar';

interface FilterPanelProps {
  nodes: ExperienceNode[];
  resultCount: number;
  showHidden: boolean;
  onToggleHidden: () => void;
}

const SETTINGS: Array<'indoor' | 'outdoor' | 'both' | 'virtual'> = [
  'indoor',
  'outdoor',
  'both',
  'virtual',
];
const AGES: Array<'all' | 'teen' | 'adult' | 'senior' | 'mixed'> = [
  'all',
  'teen',
  'adult',
  'senior',
  'mixed',
];
const STATUSES: Array<'unlit' | 'wish' | 'lit' | 'mastered' | 'avoid' | 'paused' | 'hidden'> = [
  'unlit',
  'wish',
  'lit',
  'mastered',
  'avoid',
  'paused',
  'hidden',
];

export function FilterPanel({ nodes, resultCount, showHidden, onToggleHidden }: FilterPanelProps) {
  const filter = useUiStore((s) => s.filter);
  const setFilter = useUiStore((s) => s.setFilter);
  const resetFilter = useUiStore((s) => s.resetFilter);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const n of nodes) if (n.categoryPath[0]) set.add(n.categoryPath[0]);
    return Array.from(set).sort();
  }, [nodes]);

  const tags = useMemo(() => {
    const set = new Set<string>();
    for (const n of nodes) for (const t of n.tags) set.add(t);
    return Array.from(set).sort();
  }, [nodes]);

  function update(patch: Partial<FilterState>) {
    setFilter({ ...filter, ...patch });
  }

  function toggleArray<T>(arr: T[], value: T): T[] {
    return arr.includes(value) ? arr.filter((x) => x !== value) : [...arr, value];
  }

  function rangeRow(
    label: string,
    key: 'costMax' | 'timeMax' | 'energyMax' | 'socialMax' | 'riskMax',
  ) {
    const value = filter[key];
    return (
      <div className="filter-group">
        <div className="filter-group__label">
          <span>{label}</span>
          <span>{value === null ? '不限' : `≤ ${value}`}</span>
        </div>
        <input
          className="filter-range"
          type="range"
          min={0}
          max={5}
          step={1}
          value={value === null ? 5 : value}
          aria-label={`${label}上限`}
          onChange={(e) =>
            update({
              [key]: Number(e.target.value) === 5 ? null : Number(e.target.value),
            } as Partial<FilterState>)
          }
        />
        {value !== null && (
          <button
            className="btn btn--sm btn--ghost"
            onClick={() => update({ [key]: null } as Partial<FilterState>)}
          >
            清除{label}
          </button>
        )}
      </div>
    );
  }

  const active = showHidden || JSON.stringify(filter) !== JSON.stringify(EMPTY_FILTER);

  return (
    <div className="side-panel__body" data-testid="filter-panel">
      <div className="panel-head">
        <span className="panel-head__title">筛选</span>
        <span className="panel-head__meta">匹配 {resultCount} 个体验</span>
      </div>

      <div className="filter-group">
        <div className="filter-group__label">
          <span>状态</span>
        </div>
        <div className="chips">
          {STATUSES.map((s) => (
            <button
              key={s}
              className={`chip status-chip-chip ${filter.statuses.includes(s) ? 'chip--active' : ''}`}
              onClick={() => {
                if (s === 'hidden' && !showHidden) onToggleHidden();
                update({ statuses: toggleArray(filter.statuses, s) });
              }}
            >
              <StatusStar status={s} size={14} />
              {STATUS_META[s].label}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <label className="row" style={{ fontSize: 12, color: 'var(--text-2)' }}>
          <input type="checkbox" checked={showHidden} onChange={onToggleHidden} />
          显示已隐藏的体验
        </label>
      </div>

      <div className="filter-group">
        <div className="filter-group__label">
          <span>星团</span>
          {filter.categories.length > 0 && (
            <button className="btn btn--sm btn--ghost" onClick={() => update({ categories: [] })}>
              清除
            </button>
          )}
        </div>
        <div className="chips">
          {categories.map((c) => (
            <button
              key={c}
              className={`chip ${filter.categories.includes(c) ? 'chip--active' : ''}`}
              onClick={() => update({ categories: toggleArray(filter.categories, c) })}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <div className="filter-group__label">
          <span>标签</span>
          {filter.tags.length > 0 && (
            <button className="btn btn--sm btn--ghost" onClick={() => update({ tags: [] })}>
              清除
            </button>
          )}
        </div>
        <div className="chips" style={{ maxHeight: 156, overflowY: 'auto' }}>
          {tags.map((t) => (
            <button
              key={t}
              className={`chip ${filter.tags.includes(t) ? 'chip--active' : ''}`}
              onClick={() => update({ tags: toggleArray(filter.tags, t) })}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {rangeRow('成本', 'costMax')}
      {rangeRow('时间', 'timeMax')}
      {rangeRow('精力', 'energyMax')}
      {rangeRow('社交', 'socialMax')}
      {rangeRow('风险', 'riskMax')}

      <div className="filter-group">
        <div className="filter-group__label">
          <span>场景</span>
        </div>
        <div className="chips">
          {SETTINGS.map((s) => (
            <button
              key={s}
              className={`chip ${filter.settings.includes(s) ? 'chip--active' : ''}`}
              onClick={() => update({ settings: toggleArray(filter.settings, s) })}
            >
              {SETTING_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-group">
        <div className="filter-group__label">
          <span>年龄</span>
        </div>
        <div className="chips">
          {AGES.map((a) => (
            <button
              key={a}
              className={`chip ${filter.ageRanges.includes(a) ? 'chip--active' : ''}`}
              onClick={() => update({ ageRanges: toggleArray(filter.ageRanges, a) })}
            >
              {AGE_RANGE_LABELS[a]}
            </button>
          ))}
        </div>
      </div>

      <div className="apply-actions">
        <button
          className="btn"
          onClick={() => resetFilter()}
          disabled={!active && filter.statuses.length === 0}
        >
          重置全部筛选
        </button>
        <button className="btn btn--primary" onClick={() => useUiStore.getState().openPanel(null)}>
          查看 {resultCount} 个体验
        </button>
      </div>
    </div>
  );
}
