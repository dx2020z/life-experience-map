import type { Dimensions } from '../core/types';

/**
 * 主题色/语义常量 ·「深空星图」方向（v8）
 * 深空底 + 星点：状态即有温度的星（未点亮冷蓝暗星、想探索青白、已点亮暖金、精通亮金十字芒、
 * 不想探索红、暂缓紫）。形状/尺寸/光晕同时区分，不只靠颜色。
 */

export const PALETTE = {
  space: '#070a14',
  space2: '#0c1222',
  space3: '#131b30',
  space4: '#1a2440',
  starWhite: '#eef3ff',
  starSoft: '#b9c4dd',
  starDim: '#8895b3',
  starFaint: '#9fb0d0',
  starBlue: '#7f96c8',
  starCyan: '#7fd4ff',
  starGold: '#ffd27a',
  starGoldBright: '#ffe3a3',
  starViolet: '#b39ddb',
  starRed: '#ff7b7b',
  line: '#1c2740',
  lineStrong: '#2a3856',
  rule: '#3e4f73',
  // 兼容旧名（StarMap 内多处引用）
  ink: '#070a14',
  ink2: '#b9c4dd',
  ink3: '#8895b3',
  ink4: '#9fb0d0',
  ink5: '#5d6884',
  paper: '#070a14',
  paper2: '#0c1222',
  vermilion: '#ffb454',
} as const;

export const STATUS_COLORS: Record<string, string> = {
  unlit: '#7f96c8',
  wish: '#7fd4ff',
  lit: '#ffd27a',
  mastered: '#ffe3a3',
  avoid: '#ff7b7b',
  paused: '#b39ddb',
  hidden: '#5d6884',
};

export function statusColor(status: string): string {
  return STATUS_COLORS[status] ?? '#7f96c8';
}

/** 未点亮节点统一冷蓝星（分类不靠颜色区分） */
export function categoryColor(category: string | undefined): string {
  return category ? '#7f96c8' : '#7f96c8';
}

/** 分类简称（移动端星图题注用，两字；无映射时取前两字） */
export const CATEGORY_SHORT: Record<string, string> = {
  自然与户外: '自然',
  运动与挑战: '运动',
  旅行与远行: '旅行',
  美食与饮品: '美食',
  艺术与创作: '艺术',
  音乐与表演: '音乐',
  阅读与书写: '阅读',
  游戏与影音: '游戏',
  社交与关系: '社交',
  情感与家庭: '情感',
  学习与职业: '学习',
  生活仪式与内省: '仪式',
  冒险与风险: '冒险',
  手工与收藏: '手工',
  城市与场所: '城市',
  公益与跨文化: '公益',
  人生里程碑: '里程',
};

export function shortCategory(name: string): string {
  return CATEGORY_SHORT[name] ?? name.slice(0, 2);
}

export const AGE_RANGE_LABELS: Record<string, string> = {
  all: '不限年龄',
  teen: '青少年',
  adult: '成年',
  senior: '中老年',
  mixed: '全龄皆宜',
};

export const SETTING_LABELS: Record<string, string> = {
  indoor: '室内',
  outdoor: '户外',
  both: '室内外均可',
  virtual: '线上/虚拟',
};

export const DIMENSION_LABELS: Array<[keyof Dimensions, string]> = [
  ['cost', '成本'],
  ['time', '时间'],
  ['energy', '精力'],
  ['social', '社交'],
  ['risk', '风险'],
];
