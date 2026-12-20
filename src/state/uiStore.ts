import { create } from 'zustand';
import { EMPTY_FILTER, type FilterState } from '../core/filter';
import type { NodeStatus } from '../core/types';

export type MobileTab = 'map' | 'list' | 'recommend' | 'settings';

export interface ToastMessage {
  id: string;
  kind: 'info' | 'success' | 'error';
  text: string;
}

interface UiState {
  selectedNodeId: string | null;
  search: string;
  filter: FilterState;
  showHidden: boolean;
  mobileTab: MobileTab;
  /** 手机端详情抽屉（与 selectedNodeId 同步） */
  drawerOpen: boolean;
  /** 桌面端侧栏：'detail' | 'island' | 'filter' | 'recommend' | 'bridge' | 'settings' | null */
  sidePanel: 'detail' | 'island' | 'filter' | 'recommend' | 'bridge' | 'settings' | null;
  /** 当前走进的「小岛」（一级分类名）；null = 全景夜空 */
  island: string | null;
  enterIsland: (category: string) => void;
  exitIsland: () => void;
  toasts: ToastMessage[];
  /** 选中的已点亮节点（桥接探索的两个输入） */
  bridgeA: string | null;
  bridgeB: string | null;
  /** 点亮时播放一次 bloom 的节点（800ms 后自动清空） */
  bloomId: string | null;
  triggerBloom: (nodeId: string) => void;
  selectNode: (nodeId: string | null) => void;
  openPanel: (panel: UiState['sidePanel']) => void;
  setSearch: (q: string) => void;
  setFilter: (next: FilterState) => void;
  resetFilter: () => void;
  toggleHidden: () => void;
  setMobileTab: (tab: MobileTab) => void;
  closeDrawer: () => void;
  pushToast: (kind: ToastMessage['kind'], text: string) => void;
  removeToast: (id: string) => void;
  setBridge: (which: 'a' | 'b', nodeId: string | null) => void;
}

let toastSeq = 0;

export const useUiStore = create<UiState>((set) => ({
  selectedNodeId: null,
  search: '',
  filter: { ...EMPTY_FILTER },
  showHidden: false,
  mobileTab: 'map',
  drawerOpen: false,
  sidePanel: 'filter',
  island: null,
  toasts: [],
  bridgeA: null,
  bridgeB: null,
  bloomId: null,

  triggerBloom: (nodeId) => {
    set({ bloomId: nodeId });
    setTimeout(() => {
      set((s) => (s.bloomId === nodeId ? { bloomId: null } : s));
    }, 800);
  },

  enterIsland: (category) =>
    set({
      island: category,
      selectedNodeId: null,
      drawerOpen: false,
      sidePanel: 'island',
    }),
  exitIsland: () =>
    set((s) => ({
      island: null,
      selectedNodeId: null,
      drawerOpen: false,
      sidePanel: s.sidePanel === 'island' ? 'filter' : s.sidePanel,
    })),
  selectNode: (nodeId) => {
    if (!nodeId) {
      set((s) => ({
        selectedNodeId: null,
        drawerOpen: false,
        sidePanel: s.sidePanel === 'detail' ? (s.island ? 'island' : 'filter') : s.sidePanel,
      }));
      return;
    }
    set({ selectedNodeId: nodeId, drawerOpen: true, sidePanel: 'detail' });
  },
  openPanel: (panel) => set({ sidePanel: panel, selectedNodeId: null, drawerOpen: false }),
  setSearch: (q) => set({ search: q }),
  setFilter: (next) => set({ filter: next }),
  resetFilter: () => set({ filter: { ...EMPTY_FILTER } }),
  toggleHidden: () => set((s) => ({ showHidden: !s.showHidden })),
  setMobileTab: (tab) => set({ mobileTab: tab }),
  closeDrawer: () =>
    set((s) => ({
      drawerOpen: false,
      selectedNodeId: null,
      sidePanel: s.island ? 'island' : s.sidePanel === 'detail' ? 'filter' : s.sidePanel,
    })),
  pushToast: (kind, text) => {
    const id = `t${(toastSeq += 1)}`;
    set((s) => ({ toasts: [...s.toasts, { id, kind, text }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3000);
  },
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setBridge: (which, nodeId) =>
    set(() => (which === 'a' ? { bridgeA: nodeId } : { bridgeB: nodeId })),
}));

/** 状态显示文案与颜色（UI 共用） */
export const STATUS_META: Record<NodeStatus | 'unlit', { label: string; color: string }> = {
  unlit: { label: '未点亮', color: '#7f96c8' },
  wish: { label: '想探索', color: '#7fd4ff' },
  lit: { label: '已点亮', color: '#ffd27a' },
  mastered: { label: '常做/精通', color: '#ffe3a3' },
  avoid: { label: '不想探索', color: '#ff7b7b' },
  paused: { label: '暂缓', color: '#b39ddb' },
  hidden: { label: '隐藏', color: '#5d6884' },
};

export const FEELING_META: Record<string, string> = {
  like: '喜欢',
  neutral: '一般',
  dislike: '不喜欢',
  complex: '复杂',
};
