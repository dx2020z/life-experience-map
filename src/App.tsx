import { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { loadLibrary } from './data/library';
import { filterNodes } from './core/filter';
import { computeStats } from './core/stats';
import type { CustomNode, ExperienceNode, UserRecord } from './core/types';
import { useVaultStore } from './state/vaultStore';
import { useUiStore } from './state/uiStore';
import { useSyncStore } from './state/syncStore';
import { StarMap } from './components/MapView/StarMap';
import { DetailDrawer } from './components/DetailDrawer';
import { IslandPanel } from './components/IslandPanel';
import { FilterPanel } from './components/FilterPanel';
import { ListView } from './components/ListView';
import { RecommendPanel } from './components/RecommendPanel';
import { BridgePanel } from './components/BridgePanel';
import { CustomNodeDialog } from './components/CustomNodeDialog';
import { SettingsPanel } from './components/SyncSettings';
import { shouldAutoPull } from './sync/pullPolicy';
import { SearchBox } from './components/SearchBox';
import { Toasts } from './components/Toast';
import { Icon, Brand } from './components/Icons';
import './styles/observatory.css';
import { getOrFreezeDailyNode } from './core/daily';

const tabs = [
  ['map', '星图'],
  ['list', '列表'],
  ['recommend', '推荐'],
  ['bridge', '桥接'],
  ['settings', '设置'],
] as const;
function localDate() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
export function App() {
  const { ready, snapshot, init, saveState } = useVaultStore();
  const {
    selectedNodeId,
    selectNode,
    filter,
    showHidden,
    sidePanel,
    openPanel,
    closeDrawer,
    island,
    enterIsland,
    exitIsland,
    bloomId,
    toggleHidden,
    resetFilter,
  } = useUiStore();
  const [today, nextDay] = useState(localDate);
  const sheet = useRef<HTMLElement>(null);
  const swipeStart = useRef<number | null>(null);
  const swiped = useRef(false);
  const [expanded, expand] = useState(false);
  const [showTrail, setTrail] = useState(false);
  const trail =
    showTrail &&
    Object.values(snapshot?.records ?? {}).some(
      (r) => !r.deletedAt && (r.status === 'lit' || r.status === 'mastered'),
    );
  const [searchOpen, search] = useState(false);
  const [mapTools, showTools] = useState(false);
  const [dialogOpen, setDialogOpen] = useState<boolean | CustomNode>(false);
  useEffect(() => {
    const refresh = () => {
      nextDay(localDate());
    };
    const tick = window.setInterval(() => nextDay(localDate()), 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const panel = sidePanel;
  const opened = !!panel;
  const dismiss = useCallback(() => {
    expand(false);
    closeDrawer();
  }, [closeDrawer]);
  useEffect(() => {
    if (!opened) return;
    const prev = document.activeElement;
    sheet.current?.focus({ preventScroll: true });
    return () => {
      if (prev instanceof HTMLElement && prev.isConnected) prev.focus({ preventScroll: true });
    };
  }, [opened]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return;
      if (dialogOpen) return;
      if (e.key === 'Escape') {
        if (searchOpen) search(false);
        else if (opened) dismiss();
        else if (island) exitIsland();
      }
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
      ) {
        e.preventDefault();
        search(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialogOpen, searchOpen, opened, dismiss, island, exitIsland]);
  const [library, libraryError] = useMemo(() => {
    try {
      return [loadLibrary(), null] as const;
    } catch (err) {
      return [null, err instanceof Error ? err.message : '体验库加载失败'] as const;
    }
  }, []);

  useEffect(() => {
    void init();
  }, [init]);

  // 打开时自动拉取（可选，且只试一次）
  useEffect(() => {
    if (!ready || !snapshot) return;
    const sync = useSyncStore.getState();
    if (sync.autoPullTried) return;
    useSyncStore.setState({ autoPullTried: true });
    if (shouldAutoPull(snapshot)) void sync.pullOnly();
  }, [ready, snapshot]);

  const allNodes = useMemo(() => {
    if (!library) return [];
    const custom = Object.values(snapshot?.customNodes ?? {})
      .filter((c): c is CustomNode => Boolean(c) && !c.deletedAt)
      .map((c) => ({ ...c }) as unknown as ExperienceNode);
    return [...library, ...custom];
  }, [library, snapshot?.customNodes]);

  const records = useMemo(() => snapshot?.records ?? {}, [snapshot?.records]);
  const live = useMemo(
    () =>
      Object.fromEntries(Object.entries(records).filter(([, rec]) => !rec.deletedAt)) as Record<
        string,
        UserRecord
      >,
    [records],
  );
  const stats = useMemo(() => computeStats(allNodes, records), [allNodes, records]);
  const accessible = useMemo(
    () => allNodes.filter((n) => showHidden || live[n.id]?.status !== 'hidden'),
    [allNodes, showHidden, live],
  );
  const visible = useMemo(
    () => filterNodes(accessible, filter, records),
    [accessible, filter, records],
  );
  const filtered =
    visible.length !== accessible.length ||
    showHidden ||
    Object.values(filter).some((v) => (Array.isArray(v) ? v.length : v !== null));
  const byId = useMemo(() => new Map(accessible.map((n) => [n.id, n])), [accessible]);
  const dailyPick = useMemo(() => {
    if (!ready || !allNodes.length) return null;
    return getOrFreezeDailyNode(allNodes, useVaultStore.getState().snapshot?.records ?? {}, today);
  }, [ready, allNodes, today]);
  const dailyNode = dailyPick && byId.get(dailyPick.nodeId);
  const dailyStatus = dailyNode ? live[dailyNode.id]?.status : null;
  const daily =
    dailyNode && dailyStatus !== 'hidden' && dailyStatus !== 'avoid' && visible.includes(dailyNode)
      ? {
          nodeId: dailyNode.id,
          name: dailyNode.name,
          label: dailyStatus === 'lit' || dailyStatus === 'mastered' ? '回看一星' : '今日一星',
        }
      : null;
  const node = selectedNodeId ? byId.get(selectedNodeId) : null;
  const currentIsland =
    island && visible.some((n) => n.categoryPath[0] === island)
      ? node && visible.includes(node)
        ? (node.categoryPath[0] ?? island)
        : island
      : null;
  const categories = Array.from(
    new Set(
      allNodes
        .filter((n) => records[n.id]?.status !== 'hidden')
        .map((n) => n.categoryPath[0] ?? '其他'),
    ),
  ).sort();
  function change(next: typeof panel) {
    expand(false);
    search(false);
    openPanel(next === panel ? null : next);
  }
  const pick = useCallback(
    (id: string) => {
      search(false);
      expand(false);
      selectNode(id);
    },
    [selectNode],
  );
  if (libraryError || !ready || !snapshot)
    return <div className="empty-state">{libraryError || '正在展开星图…'}</div>;
  if (
    saveState === 'error' &&
    Object.keys(records).length === 0 &&
    !Object.keys(snapshot.customNodes).length
  ) {
    return (
      <div role="alert" className="empty-state">
        本机记录暂时无法读取。为保护原记录，已暂停编辑。
        <button className="btn" onClick={() => void init()}>
          重新读取
        </button>
      </div>
    );
  }
  const detail = panel === 'detail';
  const nav = tabs.map(([tab, label]) => (
    <button
      key={tab}
      className="sky-nav"
      aria-label={label}
      aria-pressed={
        tab === 'map' ? !panel || panel === 'island' || panel === 'detail' : panel === tab
      }
      onClick={() => {
        if (tab === 'map') {
          exitIsland();
          search(false);
          setTrail(false);
        } else change(tab);
      }}
    >
      <Icon name={tab} size={21} />
      <span>{label}</span>
    </button>
  ));
  return (
    <div className={'atlas-shell' + (opened ? ' with-panel' : '')}>
      <header className="mast">
        <Brand />
        <nav className="wide-nav" aria-label="主导航">
          {nav}
        </nav>
        <div className="utilities">
          <button
            className="action-icon compass-tools"
            aria-label="星图工具"
            title="星图工具"
            onClick={() => {
              search(false);
              if (opened) dismiss();
              showTools(true);
            }}
          >
            <svg
              width="23"
              height="23"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9.4" />
              <path d="m16 6-2 8-6 4 2-8Z" />
              <path d="M10 10l4 4" stroke="#ffd27a" />
            </svg>
          </button>
          <button
            className="action-icon"
            title="搜索体验  /"
            aria-label="打开搜索"
            onClick={() => search(!searchOpen)}
          >
            <Icon name="search" size={22} />
          </button>
          <button
            className="create"
            aria-label="+ 新建体验"
            onClick={() => {
              setDialogOpen(true);
              search(false);
            }}
          >
            <Icon name="plus" size={18} />
            <span>新建体验</span>
          </button>
        </div>
      </header>
      {searchOpen && <SearchBox nodes={visible} onPick={pick} onClose={() => search(false)} />}
      <div className="lens">
        <main className="space">
          <StarMap
            tools={mapTools}
            closeTools={() => showTools(false)}
            trail={trail && stats.explored > 0}
            layoutNodes={allNodes}
            nodes={visible}
            records={live}
            selectedId={selectedNodeId}
            island={currentIsland}
            daily={daily}
            onSelect={pick}
            onEnterIsland={enterIsland}
            onOverview={() => useUiStore.setState({ island: null })}
            onExitIsland={exitIsland}
            onList={() => change('island')}
            bloomId={bloomId}
          />
          {!currentIsland && (
            <div className="readout">
              <div className="counts">
                <span>体验 {stats.totalNodes} 条</span>
                <button
                  className="timepath"
                  aria-label={trail ? '收起我的星轨' : '查看我的星轨'}
                  disabled={!stats.explored}
                  aria-pressed={trail}
                  title="按体验日期连接点亮的星，没有日期时按首次记录时间"
                  onClick={() => setTrail(!trail)}
                >
                  <Icon name="spark" size={13} />
                  {trail ? '收起星轨' : '已点亮 ' + stats.explored}
                  {!!stats.explored && !trail && <i>⌁</i>}
                </button>
                <span>
                  <em />
                  想探索 {stats.wish}
                </span>
                <span className="coverage">覆盖 {stats.categoriesTouched} 类</span>
              </div>
              <button
                className={'refine' + (filtered ? ' applied' : '')}
                aria-label="筛选"
                aria-pressed={panel === 'filter'}
                onClick={() => change('filter')}
              >
                <Icon name="filter" size={18} />
                筛选{filtered ? ' · ' + visible.length : ''}
              </button>
            </div>
          )}
          {filtered && !currentIsland && (
            <button
              className="clear-lens"
              onClick={() => {
                exitIsland();
                resetFilter();
              }}
            >
              清除筛选 ×
            </button>
          )}
        </main>
        {opened && (
          <aside
            ref={sheet}
            tabIndex={-1}
            className={'folio ' + (detail ? 'journal ' : '') + (expanded ? 'expanded' : '')}
            aria-label={detail ? node?.name : '星图面板'}
            role="dialog"
          >
            <div className="folio-cap">
              {detail && (
                <button
                  className="sheet-toggle"
                  onPointerDown={(e) => {
                    swipeStart.current = e.clientY;
                    swiped.current = false;
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerCancel={() => {
                    swipeStart.current = null;
                  }}
                  onPointerUp={(e) => {
                    const delta = e.clientY - (swipeStart.current ?? e.clientY);
                    swipeStart.current = null;
                    if (Math.abs(delta) < 26) return;
                    swiped.current = true;
                    if (delta < 0) expand(true);
                    else if (expanded) expand(false);
                    else dismiss();
                  }}
                  onClick={(e) => {
                    if (e.detail === 0 || !swiped.current) expand(!expanded);
                    swiped.current = false;
                  }}
                  aria-label={expanded ? '收起故事' : '展开故事'}
                >
                  <i />
                </button>
              )}
              {detail && (
                <span className="autosave">
                  {saveState === 'error'
                    ? '保存失败'
                    : saveState === 'saving'
                      ? '保存中…'
                      : node && live[node.id]
                        ? '本机已保存'
                        : '本机记录'}
                </span>
              )}
              <button
                className="action-icon close-panel"
                aria-label={detail ? '关闭详情' : '关闭面板'}
                onClick={dismiss}
              >
                <Icon name="x" />
              </button>
            </div>
            {detail ? (
              node ? (
                <DetailDrawer
                  key={node.id}
                  node={node}
                  allNodes={byId}
                  onClose={dismiss}
                  onEdit={setDialogOpen}
                  onRemoved={exitIsland}
                />
              ) : (
                <div className="empty-state">这颗星已隐藏或移除。</div>
              )
            ) : panel === 'island' && island ? (
              <IslandPanel
                nodes={visible}
                category={island}
                records={records}
                onBack={exitIsland}
                onSelect={pick}
              />
            ) : panel === 'filter' ? (
              <FilterPanel
                nodes={accessible}
                resultCount={visible.length}
                showHidden={showHidden}
                onToggleHidden={toggleHidden}
              />
            ) : panel === 'list' ? (
              <ListView nodes={visible} records={records} onSelect={pick} />
            ) : panel === 'recommend' ? (
              <RecommendPanel nodes={accessible} records={records} onSelect={pick} />
            ) : panel === 'bridge' ? (
              <BridgePanel nodes={accessible} records={records} onSelect={pick} />
            ) : panel === 'settings' ? (
              <SettingsPanel nodes={allNodes} visible={visible} />
            ) : null}
          </aside>
        )}
      </div>
      <nav className="touch-nav" aria-label="底部导航">
        {nav}
      </nav>
      {dialogOpen && (
        <CustomNodeDialog
          existingCategories={categories}
          editing={typeof dialogOpen === 'object' ? dialogOpen : undefined}
          targets={allNodes.filter((n) => records[n.id]?.status !== 'hidden')}
          onClose={() => setDialogOpen(false)}
          onCreated={(created) => {
            if (dialogOpen === true) resetFilter();
            enterIsland(created.categoryPath[0]!);
            pick(created.id);
          }}
        />
      )}
      <Toasts />
      {saveState === 'error' && (
        <button className="retry-save" onClick={() => void useVaultStore.getState().persistNow()}>
          本机保存失败，点此重试
        </button>
      )}
    </div>
  );
}
