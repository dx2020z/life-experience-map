import type { ExperienceNode, UserRecord, Feeling } from '../core/types';
export type Visit = NonNullable<UserRecord['visits']>[number];
export type Moment = {
  id: string;
  node: ExperienceNode;
  date: string;
  story?: string;
  feeling?: Feeling;
  legacy?: boolean;
};
export function day(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}
export function isExperienceDate(date: string, today = day()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return false;
  const d = new Date(date + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === date;
}
export function chronicle(
  nodes: ExperienceNode[],
  records: Record<string, UserRecord>,
  today = day(),
) {
  const events: Moment[] = [];
  const wishes: { node: ExperienceNode; since: string }[] = [];
  const undated: ExperienceNode[] = [];
  const transitions: { name: string; at: string; status: UserRecord['status'] }[] = [];
  for (const node of nodes) {
    const r = records[node.id];
    if (!r || r.deletedAt || r.status === 'hidden' || r.nodeId !== node.id) continue;
    const visited = new Set<string>();
    const ids = new Set<string>();
    for (const v of r.visits ?? []) {
      if (!isExperienceDate(v.date, today) || ids.has(v.id)) continue;
      visited.add(v.date);
      ids.add(v.id);
      events.push({ node, ...v });
    }
    for (const date of r.dates ?? []) {
      if (!isExperienceDate(date, today) || visited.has(date)) continue;
      visited.add(date);
      events.push({ node, date, id: node.id + '-' + date, legacy: true });
    }
    if (!visited.size && (r.status === 'lit' || r.status === 'mastered')) undated.push(node);
    let since = '';
    let last: UserRecord['status'] | undefined;
    for (const step of r.changes ?? []) {
      const at = day(new Date(step.at));
      if (!isExperienceDate(at, today)) continue;
      if (step.status === 'wish' && last !== 'wish') since = at;
      if (step.status !== 'wish') since = '';
      if (step.status !== 'hidden' && (last === 'wish' || step.status === 'wish'))
        transitions.push({ name: node.name, at, status: step.status });
      last = step.status;
    }
    if (r.status === 'wish') wishes.push({ node, since });
  }
  return {
    events: events.sort((a, b) => a.date.localeCompare(b.date)),
    undated,
    wishes: wishes.sort((a, b) => (a.since || '~').localeCompare(b.since || '~')),
    transitions: transitions.sort((a, b) => b.at.localeCompare(a.at)),
  };
}
