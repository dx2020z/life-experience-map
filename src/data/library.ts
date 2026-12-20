import rawLibrary from './experience-library.json';
import { experienceNodeSchema } from '../core/schema';
import type { ExperienceNode } from '../core/types';

/**
 * 加载并校验公共体验库。
 * 结构：{ schemaVersion: 1, nodes: ExperienceNode[] }
 * 若数据损坏，抛出可读错误（AppShell 会显示错误页）。
 */

interface LibraryFile {
  schemaVersion: number;
  nodes: unknown[];
}

let cached: ExperienceNode[] | null = null;

export function loadLibrary(): ExperienceNode[] {
  if (cached) return cached;
  const file = rawLibrary as unknown as LibraryFile;
  if (!file || file.schemaVersion !== 1 || !Array.isArray(file.nodes)) {
    throw new Error('体验库数据损坏：缺少 schemaVersion 或 nodes');
  }
  const nodes: ExperienceNode[] = [];
  const seen = new Set<string>();
  for (const item of file.nodes) {
    const parsed = experienceNodeSchema.safeParse(item);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new Error(`体验库数据损坏：节点 ${String((item as { id?: string })?.id ?? '?')} ${first?.message ?? ''}`);
    }
    const node = parsed.data as ExperienceNode;
    if (seen.has(node.id)) throw new Error(`体验库数据损坏：重复 id ${node.id}`);
    seen.add(node.id);
    nodes.push(node);
  }
  cached = nodes;
  return nodes;
}

/** 仅测试用：清空缓存 */
export function resetLibraryCache(): void {
  cached = null;
}
