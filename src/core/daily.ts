import type { ExperienceNode, UserRecord } from './types';

/**
 * 今日一星（确定性 + 当天冻结）：
 * - 用日期做种子，在公共体验里挑一颗；
 * - 当天选定后写进本机 localStorage（仅 UI 状态，不含隐私），之后无论点亮/标记什么，
 *   当天都显示同一颗星（避免「点亮后被选中的那颗 → 立刻换成另一颗」）；
 * - 当天第一次挑选时排除 avoid / hidden / 已删除 / 已点亮；
 * - 若第一次挑选时没有未点亮的候选，则从已点亮里挑一颗「回看」；
 * - 跨天重新挑选；读不到存储（隐私模式）时退回纯函数按当天状态挑选。
 */
export interface DailyPick {
  nodeId: string;
  /** true = 未点亮（建议去试）；false = 回看已点亮 */
  fresh: boolean;
  /** 中文小标签，如「今日一星」「回看一星」 */
  label: string;
}

const STORAGE_KEY = 'life-experience-map.daily';

export function hashDate(date: string): number {
  let h = 2166136261;
  for (let i = 0; i < date.length; i += 1) {
    h ^= date.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 纯函数：给定当前状态，按日期种子挑一颗（不读写存储） */
export function pickDailyNode(
  nodes: ExperienceNode[],
  records: Record<string, UserRecord>,
  date: string,
): DailyPick | null {
  const publicNodes = nodes.filter((n) => !n.id.startsWith('custom:'));
  const excluded = new Set<string>();
  const lit: ExperienceNode[] = [];
  for (const n of publicNodes) {
    const rec = records[n.id];
    if (rec?.deletedAt) {
      excluded.add(n.id);
      continue;
    }
    if (rec?.status === 'avoid' || rec?.status === 'hidden') excluded.add(n.id);
    if (rec?.status === 'lit' || rec?.status === 'mastered') lit.push(n);
  }
  const fresh = publicNodes.filter((n) => !excluded.has(n.id) && !lit.some((l) => l.id === n.id));
  const seed = hashDate(date);
  if (fresh.length > 0) {
    const node = fresh[seed % fresh.length];
    return node ? { nodeId: node.id, fresh: true, label: '今日一星' } : null;
  }
  if (lit.length > 0) {
    const node = lit[seed % lit.length];
    return node ? { nodeId: node.id, fresh: false, label: '回看一星' } : null;
  }
  return null;
}

interface StoredDaily {
  date: string;
  nodeId: string;
}

function readStored(): StoredDaily | null {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDaily>;
    if (typeof parsed.date === 'string' && typeof parsed.nodeId === 'string') {
      return { date: parsed.date, nodeId: parsed.nodeId };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStored(value: StoredDaily): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // 隐私模式 / 配额满：忽略，退回纯函数
  }
}

/**
 * 读取当天冻结的今日一星；没有则挑选并按日期冻结。
 * 冻结的节点若已被删除/不存在，则重新挑一次并覆盖冻结。
 */
export function getOrFreezeDailyNode(
  nodes: ExperienceNode[],
  records: Record<string, UserRecord>,
  date: string,
): DailyPick | null {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const stored = readStored();
  if (stored && stored.date === date) {
    const node = byId.get(stored.nodeId);
    const rec = node ? records[node.id] : undefined;
    if (node && !rec?.deletedAt) {
      const lit = rec?.status === 'lit' || rec?.status === 'mastered';
      return { nodeId: node.id, fresh: !lit, label: lit ? '回看一星' : '今日一星' };
    }
  }
  const fresh = pickDailyNode(nodes, records, date);
  if (fresh) writeStored({ date, nodeId: fresh.nodeId });
  return fresh;
}
