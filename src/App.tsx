import { useEffect, useMemo, useState } from 'react';
import { loadLibrary } from './data/library';
import { filterNodes } from './core/filter';
import { computeStats } from './core/stats';
import type { CustomNode, ExperienceNode, NodeStatus } from './core/types';
import { useVaultStore } from './state/vaultStore';
import { useUiStore, type MobileTab } from './state/uiStore';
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
import { SparkStar } from './components/StatusStar';
import { getOrFreezeDailyNode } from './core/daily';

const MOBILE_TABS: Array<{ id: MobileTab; label: string }> = [
  { id: 'map', label: '星图' },
  { id: 'list', label: '列表' },
  { id: 'recommend', label: '推荐' },
  { id: 'settings', label: '设置' },
];

function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const handler = () => setMobile(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return mobile;
}

export function App() {
  const ready = useVaultStore((s) => s.ready);
  const snapshot = useVaultStore((s) => s.snapshot);
  const saveState = useVaultStore((s) => s.saveState);
  const init = useVaultStore((s) => s.init);
  const selectNode = useUiStore((s) => s.selectNode);
  const selectedNodeId = useUiStore((s) => s.selectedNodeId);
  const filter = useUiStore((s) => s.filter);
  const showHidden = useUiStore((s) => s.showHidden);
  const sidePanel = useUiStore((s) => s.sidePanel);
  const openPanel = useUiStore((s) => s.openPanel);
  const mobileTab = useUiStore((s) => s.mobileTab);
  const setMobileTab = useUiStore((s) => s.setMobileTab);
  const drawerOpen = useUiStore((s) => s.drawerOpen);
  const closeDrawer = useUiStore((s) => s.closeDrawer);
  const island = useUiStore((s) => s.island);
  const enterIsland = useUiStore((s) => s.enterIsland);
  const exitIsland = useUiStore((s) => s.exitIsland);
  const pushToast = useUiStore((s) => s.pushToast);
  const bridgeA = useUiStore((s) => s.bridgeA);
  const bridgeB = useUiStore((s) => s.bridgeB);
  const isMobile = useIsMobile();

  const [library, libraryError] = useMemo(() => {
    try {
      return [loadLibrary(), null] as const;
    } catch (err) {
      return [null, err instanceof Error ? err.message : '体验库加载失败'] as const;
    }
  }, []);
  const [dialogOpen, setDialogOpen] = useState(false);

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

  const nodeById = useMemo(() => new Map(allNodes.map((n) => [n.id, n])), [allNodes]);

  const records = useMemo(() => snapshot?.records ?? {}, [snapshot?.records]);
  const liveRecords = useMemo(() => {
    const out: Record<string, { status: NodeStatus; deletedAt?: string }> = {};
    for (const [id, rec] of Object.entries(records)) {
      if (!rec.deletedAt) out[id] = rec;
    }
    return out;
  }, [records]);

  const visibleNodes = useMemo(
    () => (library ? filterNodes(allNodes, filter, records) : []),
    [allNodes, filter, records, library],
  );

  const stats = useMemo(() => computeStats(library ?? [], records), [library, records]);

  const today = useMemo(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }, []);
  const dailyPick = useMemo(
    () => getOrFreezeDailyNode(allNodes, records, today),
    // 只在数据首次就绪时挑一次并冻结；之后状态变化不改变当天结果（见 daily.ts）
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allNodes, today],
  );
  const daily = useMemo(() => {
    if (!dailyPick) return null;
    const n = nodeById.get(dailyPick.nodeId);
    if (!n) return null;
    const rec = records[n.id];
    const lit = rec?.status === 'lit' || rec?.status === 'mastered';
    return { nodeId: n.id, name: n.name, label: lit ? '回看一星' : '今日一星' };
  }, [dailyPick, nodeById, records]);
  const onDaily = (id: string) => selectNode(id);

  const selectedNode = selectedNodeId ? nodeById.get(selectedNodeId) ?? null : null;
  const selectedRec = selectedNodeId ? liveRecords[selectedNodeId] : undefined;
  const islandMembers = island
    ? allNodes.filter((n) => (n.categoryPath[0] ?? '其他') === island)
    : [];

  if (libraryError) {
    return (
      <div className="empty-state" style={{ paddingTop: 80 }} role="alert">
        <div className="empty-state__title">体验库加载失败</div>
        <div>{libraryError}</div>
      </div>
    );
  }

  if (!ready || !snapshot || !library) {
    return (
      <div className="empty-state" style={{ paddingTop: 80 }}>
        正在加载体验星图…
      </div>
    );
  }

  const categories = Array.from(new Set(allNodes.map((n) => n.categoryPath[0] ?? ''))).filter(Boolean).sort();

  const detail = selectedNode ? (
    <DetailDrawer node={selectedNode} allNodes={nodeById} onClose={closeDrawer} />
  ) : null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar__brand">
          <SparkStar size={16} />
          <span className="topbar__brand-mark">人生体验星图</span>
          <span className="topbar__brand-sub">你的夜空</span>
        </div>
        <SearchBox nodes={allNodes} onPick={(id) => selectNode(id)} compact={isMobile} />
        <div className="topbar__spacer" />
        {!isMobile && (
          <nav className="topbar__nav" aria-label="面板导航">
            <button className={`nav-item ${sidePanel === 'filter' ? 'nav-item--active' : ''}`} onClick={() => openPanel('filter')}>
              筛选
            </button>
            <button className={`nav-item ${sidePanel === 'recommend' ? 'nav-item--active' : ''}`} onClick={() => openPanel('recommend')}>
              推荐
            </button>
            <button className={`nav-item ${sidePanel === 'bridge' ? 'nav-item--active' : ''}`} onClick={() => openPanel('bridge')}>
              桥接
            </button>
            <button className={`nav-item ${sidePanel === 'settings' ? 'nav-item--active' : ''}`} onClick={() => openPanel('settings')}>
              设置
            </button>
          </nav>
        )}
        <button className="btn btn--sm" onClick={() => setDialogOpen(true)}>
          + 新建体验
        </button>
      </header>

      <div className="workspace">
        {isMobile ? (
          <>
            <div className="mobile-panel" style={{ display: mobileTab === 'map' ? 'flex' : 'none' }}>
              <div className="map-area" style={{ flex: 1 }}>
                <StarMap
                  layoutNodes={allNodes}
                  nodes={visibleNodes}
                  records={liveRecords}
                  selectedId={selectedNodeId}
                  onSelect={(id) => selectNode(id)}
                  compact
                  daily={daily}
                  onDaily={onDaily}
                  island={island}
                  onEnterIsland={enterIsland}
                  onExitIsland={exitIsland}
                />
              </div>
            </div>
            {mobileTab === 'list' && (
              <div className="mobile-panel">
                <ListView nodes={visibleNodes} records={records} onSelect={(id) => selectNode(id)} />
              </div>
            )}
            {mobileTab === 'recommend' && (
              <div className="mobile-panel">
                <RecommendPanel nodes={allNodes} records={records} onSelect={(id) => selectNode(id)} />
              </div>
            )}
            {mobileTab === 'settings' && (
              <div className="mobile-panel">
                <SettingsPanel />
              </div>
            )}
          </>
        ) : (
          <>
            <div className="map-area">
              <StarMap
                layoutNodes={allNodes}
                nodes={visibleNodes}
                records={liveRecords}
                selectedId={selectedNodeId}
                onSelect={(id) => selectNode(id)}
                daily={daily}
                onDaily={onDaily}
                island={island}
                onEnterIsland={enterIsland}
                onExitIsland={exitIsland}
              />
            </div>
            {sidePanel && (
              <aside className="side-panel" aria-label="侧栏">
                {sidePanel === 'detail' && detail ? (
                  <>
                    <div className="drawer-head">
                      <div className="drawer-head__title">
                        <h2>{selectedNode?.name}</h2>
                        <p>{selectedNode?.categoryPath.join(' / ')}</p>
                      </div>
                      <button className="btn btn--sm btn--ghost" onClick={closeDrawer} aria-label="关闭详情">
                        ×
                      </button>
                    </div>
                    {detail}
                  </>
                ) : sidePanel === 'island' && island ? (
                  <IslandPanel
                    nodes={allNodes}
                    records={records}
                    category={island}
                    onSelect={(id) => selectNode(id)}
                    onBack={exitIsland}
                  />
                ) : sidePanel === 'filter' ? (
                  <FilterPanel
                    nodes={allNodes}
                    resultCount={visibleNodes.length}
                    showHidden={showHidden}
                    onToggleHidden={() => useUiStore.getState().toggleHidden()}
                  />
                ) : sidePanel === 'recommend' ? (
                  <RecommendPanel nodes={allNodes} records={records} onSelect={(id) => selectNode(id)} />
                ) : sidePanel === 'bridge' ? (
                  <BridgePanel nodes={allNodes} records={records} onSelect={(id) => selectNode(id)} />
                ) : sidePanel === 'settings' ? (
                  <SettingsPanel />
                ) : null}
              </aside>
            )}
          </>
        )}

        {isMobile && drawerOpen && selectedNode && (
          <div className="bottom-drawer" role="dialog" aria-label={selectedNode.name}>
            <div className="drawer-head">
              <div className="drawer-head__title">
                <h2>{selectedNode.name}</h2>
                <p>{selectedNode.categoryPath.join(' / ')}</p>
              </div>
              <button className="btn btn--sm btn--ghost" onClick={closeDrawer} aria-label="关闭详情">
                ×
              </button>
            </div>
            <div className="bottom-drawer__body">{detail}</div>
          </div>
        )}

        {/* 手机上进入小岛：底部抽屉列出岛内全部体验，逐一点进去 */}
        {isMobile && island && mobileTab === 'map' && !drawerOpen && (
          <div className="bottom-drawer" role="dialog" aria-label={`小岛：${island}`}>
            <div className="drawer-head">
              <div className="drawer-head__title">
                <h2>{island}</h2>
                <p>岛内 {islandMembers.length} 颗星 · 点一颗看故事</p>
              </div>
              <div className="island-drawer__actions">
                <button className="btn btn--sm btn--ghost" onClick={exitIsland}>
                  ← 回全景
                </button>
              </div>
            </div>
            <div className="bottom-drawer__body">
              <IslandPanel
                nodes={allNodes}
                records={records}
                category={island}
                onSelect={(id) => selectNode(id)}
                onBack={exitIsland}
                showHead={false}
              />
            </div>
          </div>
        )}
      </div>

      {isMobile && (
        <nav className="mobile-tabs" aria-label="底部导航">
          {MOBILE_TABS.map((t) => (
            <button
              key={t.id}
              className={`mobile-tab ${mobileTab === t.id ? 'mobile-tab--active' : ''}`}
              onClick={() => setMobileTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      )}

      <footer className="statusbar">
        <span>体验 {stats.totalNodes} 条</span>
        <span>已点亮 {stats.explored}</span>
        <span>想探索 {stats.wish}</span>
        <span>覆盖 {stats.categoriesTouched} 类</span>
        <span className="statusbar__right">
          {saveState === 'saved' && '已保存'}
          {saveState === 'saving' && '保存中…'}
          {saveState === 'error' && <span style={{ color: 'var(--danger)' }}>保存失败</span>}
          {' · '}当前：{selectedNode ? selectedNode.name : selectedRec ? selectedNodeId : '无'}
          {bridgeA && bridgeB ? ' · 桥接已选' : ''}
        </span>
      </footer>

      {dialogOpen && (
        <CustomNodeDialog
          existingCategories={categories}
          onClose={() => setDialogOpen(false)}
        />
      )}
      <Toasts />
      {saveState === 'error' && (
        <button className="toast toast--error" onClick={() => pushToast('error', '本地保存失败，请检查浏览器存储空间')}>
          本地保存失败
        </button>
      )}
    </div>
  );
}
