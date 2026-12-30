import type { ExperienceNode, FilterStatus, UserRecord } from '../../core/types';
export type Dot = {
  node: ExperienceNode;
  x: number;
  y: number;
  size: number;
  kind: number;
  s: FilterStatus;
  angle: number;
  anchor: boolean;
};
export type Group = {
  name: string;
  x: number;
  y: number;
  r: number;
  points: Dot[];
  lit: number;
  solo?: boolean;
};
export type View = 'atlas' | 'orbit';
export type Position = { x: number; y: number };
type Records = Record<string, Pick<UserRecord, 'status' | 'important'>>;
// Landmarks are fixed while searching, filtering and adding private categories.
const stars = [
  [60, 49, 62, 50],
  [38, 59, 34, 60],
  [49, 26, 45, 28],
  [53, 76, 55, 73],
  [24, 41, 19, 43],
  [73, 31, 74, 34],
  [39, 87, 33, 84],
  [36, 15, 23, 20],
  [79, 59, 83, 64],
  [16, 60, 15, 68],
  [65, 11, 66, 14],
  [61, 97, 61, 95],
  [13, 25, 11, 31],
  [91, 37, 86, 44],
  [24, 79, 12, 80],
  [45, 1, 41, 2],
  [82, 85, 83, 83],
] as const;
function hash(id: string) {
  let k = 167;
  for (const c of id) k = Math.imul(k ^ c.charCodeAt(0), 16777619);
  return (k >>> 0) / 4294967296;
}
function secondaryKind(q: number) {
  return q < 0.29 ? 1 : q > 0.89 ? 2 : q < 0.48 ? 3 : q < 0.72 ? 0 : 4;
}

export function detailKind(node: ExperienceNode) {
  return secondaryKind(hash(node.id));
}
export function branchOf(n: ExperienceNode) {
  return JSON.stringify(n.categoryPath.slice(1));
}
export function branchName(key: string) {
  const parts: string[] = JSON.parse(key);
  return parts.join(' › ') || '其他';
}
export function litStatus(s: FilterStatus) {
  return s === 'lit' || s === 'mastered';
}
export function band(s: FilterStatus) {
  return s === 'mastered' ? 0 : s === 'lit' ? 1 : 2;
}
export const rings = [0.2, 0.335, 0.47] as const;
function constellation(i: number, w: number, h: number, view: View) {
  const a = stars[i];
  if (!a) {
    if (i === 17) return { x: w * (w < 690 ? 0.86 : 0.88), y: h * 0.035 };
    if (i === 18) return { x: w * (w < 690 ? 0.14 : 0.14), y: h * 0.03 };
    // Extend the chart outside its first field, never reflow known landmarks.
    const j = i - stars.length - 2,
      cols = w < 730 ? 3 : Math.max(4, Math.floor(w / 200));
    return { x: w * (((j % cols) + 0.5) / cols), y: h + Math.floor(j / cols) * 100 + 85 };
  }
  if (view === 'orbit') {
    const inner = i < 6;
    const angle = inner ? (i * Math.PI) / 3 + 0.08 : ((i - 6) * 2 * Math.PI) / 11 + 0.25;
    const dist = inner ? 0.235 : 0.455;
    return {
      x: w * (0.5 + Math.cos(angle) * dist * (w < 690 ? 0.9 : 1)),
      y: h * (0.47 + Math.sin(angle) * dist),
    };
  }
  return { x: (w * (w < 690 ? a[2] : a[0])) / 100, y: (h * (w < 690 ? a[3] : a[1])) / 100 };
}
// Page within a band instead of stacking stars on top of one another.
export function orbitPoints(nodes: ExperienceNode[], records: Records, w: number, h: number) {
  const pages: Group[][] = [];
  const narrow = w < 690;
  rings.forEach((distance, k) => {
    const members = nodes.filter((n) => {
      const s = records[n.id]?.status;
      return (
        s &&
        (litStatus(s) || s === 'wish') &&
        (records[n.id]?.important && litStatus(s) ? 0 : band(s)) === k
      );
    });
    const cap = (narrow ? [2, 4, 6] : [4, 6, 10])[k]!;
    members.forEach((node, i) => {
      const page = Math.floor(i / cap);
      const count = Math.min(cap, members.length - page * cap);
      const t = ((i % cap) / count) * Math.PI * 2 + [-1.57, 0.18, 1.55][k]!;
      const s = records[node.id]!.status;
      const size = narrow ? 15 : 22;
      const group = pages[page] ?? (pages[page] = []);
      group.push({
        name: node.id,
        solo: true,
        lit: litStatus(s) ? 1 : 0,
        r: 22,
        x: w * (0.5 + Math.cos(t) * distance * (narrow ? 0.79 : 0.92)),
        y: h * (0.47 + Math.sin(t) * distance),
        points: [{ x: 0, y: 0, node, kind: detailKind(node), s, size, angle: -26, anchor: true }],
      });
    });
  });
  return pages;
}
export function chainPoints(
  nodes: ExperienceNode[],
  ids: string[],
  records: Records,
  w: number,
  h: number,
): Group[] {
  const index = new Map(nodes.map((n) => [n.id, n]));
  const chosen = ids.map((id) => index.get(id)).filter((n): n is ExperienceNode => !!n);
  const cols = Math.max(
    1,
    Math.min(w < 690 ? 3 : 5, Math.ceil(Math.sqrt((chosen.length * w) / h))),
  );
  const rows = Math.ceil(chosen.length / cols);
  return chosen.map((node, i) => {
    const row = Math.floor(i / cols);
    const count = Math.min(cols, chosen.length - row * cols);
    const s = records[node.id]?.status ?? 'unlit';
    const col = row % 2 ? count - 1 - (i % cols) : i % cols;
    const x = (w * (col + 0.5 + (hash(node.id) - 0.5) * 0.18)) / count;
    const y = (h * (row + 0.4 + Math.sin(i * 2.16) * 0.2)) / rows;
    return {
      name: node.id,
      x,
      y,
      r: 22,
      lit: litStatus(s) ? 1 : 0,
      solo: true,
      points: [
        {
          node,
          x: 0,
          y: 0,
          kind: detailKind(node),
          angle: -20,
          anchor: true,
          size: w < 690 ? 19 : 27,
          s,
        },
      ],
    };
  });
}
export function arrange(
  nodes: ExperienceNode[],
  layout: ExperienceNode[],
  records: Records,
  w: number,
  h: number,
  focus: string | null,
  view: View = 'atlas',
  branch = '',
) {
  const cats = [...new Set(layout.map((n) => n.categoryPath[0] ?? '其他'))];
  const portrait = w < 690;
  const sx = portrait ? Math.min(1.32, w / 340, h / 440) : Math.min(1.13, w / 1220, h / 530);
  const groups: Group[] = [];
  const visible = new Set(nodes.map((n) => n.id));
  for (const [i, name] of cats.entries()) {
    if (focus && name !== focus) continue;
    const all = layout.filter((n) => (n.categoryPath[0] ?? '其他') === name);
    const branches = [...new Set(all.map(branchOf))];
    const members = all.filter((n) => visible.has(n.id) && (!branch || branchOf(n) === branch));
    if (!members.length) continue;
    const marked = members.filter(
      (n) => !!records[n.id] && records[n.id]?.status !== 'hidden',
    ).length;
    const sparse = Math.min(1, Math.sqrt(2 / Math.max(1, marked)));
    const center = focus ? { x: w / 2, y: h / 2 } : constellation(i, w, h, view);
    const points: Dot[] = [];
    const cols = Math.min(
      members.length,
      portrait
        ? 3
        : Math.max(
            3,
            Math.min(Math.floor(w / 156), Math.ceil(Math.sqrt(((members.length * w) / h) * 0.78))),
          ),
    );
    const rows = Math.ceil(members.length / cols);
    const slope = (hash(name + 's') - 0.5) * 1.12;
    members.forEach((node, j) => {
      const s = records[node.id]?.status ?? 'unlit';
      const q = hash(node.id),
        k = branches.indexOf(branchOf(node));
      const rank = all.filter((n) => branchOf(n) === branchOf(node)).indexOf(node);
      const anchor = rank === 0;
      const t = (k + 0.5) / branches.length - 0.5;
      const shape = hash(name + 'y');
      const wave =
        Math.sin((t + 0.5) * Math.PI * (1 + Math.round(shape * 3)) + 0.6 * i) * 0.78 +
        (q - 0.5) * 1.07;
      const a = rank * 2.4 + q * 2 + i;
      const spread = rank ? 0.65 + Math.sqrt(rank) * 0.44 : 0;
      let x =
        sx * (t * (portrait ? 65 : 131 + 34 * shape) + spread * Math.cos(a) * (portrait ? 6 : 14));
      let y =
        sx *
        ((slope * t + wave * 0.31) * (portrait ? 27 : 59) +
          spread * Math.sin(a) * (portrait ? 6 : 15) -
          (portrait ? 6 : 12));
      const active = s !== 'unlit';
      const power = anchor ? 0.62 + q * 0.48 : 0.33 + q * 0.32;
      const gain = sparse + (1 - sparse) * power;
      let size =
        sx *
        (active
          ? (portrait ? 7.1 : 11.7) * gain * (anchor ? 1 : 0.76)
          : anchor
            ? (portrait ? 4.1 : 7.1) * (0.7 + q * 0.85)
            : (portrait ? 1.9 : 3.1) * (0.5 + q));
      let kind = view === 'orbit' && anchor && q > 0.73 ? 1 : 0;
      if (focus) {
        const row = Math.floor(j / cols);
        const len = Math.min(cols, members.length - row * cols);
        const dx = (q - 0.5) * (portrait ? 0.115 : 0.29),
          dy = (hash('v' + node.id) - 0.5) * (portrait ? 0.16 : 0.38);
        x = (((j % cols) + 0.5 + (cols - len) * 0.5 + dx) / cols - 0.5) * w;
        y = ((row + 0.36 + dy) / rows - 0.5) * h;
        size =
          (branch ? (portrait ? 25 : 40) : portrait ? 14 : 21) *
          (litStatus(s) ? 1.25 : 1) *
          (0.74 + q * 0.58);
        kind = detailKind(node);
      } else {
        // Keep the luminous cores and caption separated, including on narrow screens.
        const limit = sx * (portrait ? 10 : 16);
        if (y > limit) y = limit - (y - limit) * 0.65;
        for (let l = 0; l < 11; l++) {
          const gap = (portrait ? 7 : 13) * sx;
          if (!points.some((p) => Math.hypot(p.x - x, p.y - y) < gap)) break;
          x += Math.sin(a + 2.4 * l) * gap;
          y = Math.min(limit, y + Math.cos(a + 2.4 * l) * gap);
        }
      }
      points.push({ node, x, y, size, kind, s, anchor, angle: -26 + q * 22 });
    });
    groups.push({
      ...center,
      name,
      r: portrait ? 24 : 47,
      points,
      lit: points.filter((p) => litStatus(p.s)).length,
    });
  }
  return groups;
}
