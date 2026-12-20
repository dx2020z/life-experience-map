import { useEffect, useMemo, useRef, useState } from 'react';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom';
import type { ExperienceNode, NodeStatus } from '../../core/types';
import { PALETTE, shortCategory } from '../../config/constants';
import { useUiStore } from '../../state/uiStore';

interface StarMapProps {
  layoutNodes: ExperienceNode[];
  nodes: ExperienceNode[];
  records: Record<string, { status: NodeStatus; deletedAt?: string; updatedAt?: string }>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  compact?: boolean;
  daily?: { nodeId: string; name: string; label: string } | null;
  onDaily?: (id: string) => void;
  /** 当前走进的小岛（一级分类）；null = 全景 */
  island: string | null;
  onEnterIsland: (category: string) => void;
  onExitIsland: () => void;
}

const W = 1000;
const H = 1000;
const CX = W / 2;
const CY = H / 2;
const R_MIN = 150;
const R_MAX = 360;
const R_CLUSTER = 34;
const GOLDEN_ANGLE = 2.399963229728653;

interface ClusterLabel {
  name: string;
  short: string;
  x: number;
  y: number;
  count: number;
}

interface Placed {
  pos: Map<string, { x: number; y: number }>;
  labels: ClusterLabel[];
  clusters: Array<{ name: string; x: number; y: number; r: number }>;
  /** 每簇内最近邻星座连线（最多 8 条，节点度数 ≤2，避免糊成网） */
  constellations: Array<{ x1: number; y1: number; x2: number; y2: number; cat: string }>;
}

function polar(r: number, angle: number): { x: number; y: number } {
  return { x: CX + Math.cos(angle) * r, y: CY + Math.sin(angle) * r };
}

/**
 * 星团布局（确定性，无随机）：
 * - 每个一级分类占一个星团，按黄金角螺旋分布在中心之外；
 * - 分类内部用黄金角铺开节点；
 * - 每个星团外画一个极细的墨线圆环（印章式的团框），选中时变朱红并在团内铺极淡朱红底。
 */
function computeGalaxy(nodes: ExperienceNode[], compact = false): Placed {
  const cats = Array.from(new Set(nodes.map((n) => n.categoryPath[0] ?? '其他'))).sort();
  const k = Math.max(cats.length, 1);
  const rMax = compact ? 300 : R_MAX;
  const labelGap = compact ? 40 : 50;
  const byCat = new Map<string, ExperienceNode[]>();
  for (const n of nodes) {
    const c = n.categoryPath[0] ?? '其他';
    const arr = byCat.get(c);
    if (arr) arr.push(n);
    else byCat.set(c, [n]);
  }

  const pos = new Map<string, { x: number; y: number }>();
  const labels: ClusterLabel[] = [];
  const clusters: Placed['clusters'] = [];
  const constellations: Placed['constellations'] = [];

  cats.forEach((cat, i) => {
    const t = k > 1 ? i / (k - 1) : 0.5;
    const radius = R_MIN + (rMax - R_MIN) * Math.sqrt(t);
    const angle = -Math.PI / 2 + i * GOLDEN_ANGLE;
    const center = polar(radius, angle);
    const arr = (byCat.get(cat) ?? []).slice().sort((a, b) => a.id.localeCompare(b.id));

    let seed = 0;
    for (let c = 0; c < cat.length; c += 1) seed = (seed * 31 + cat.charCodeAt(c)) >>> 0;
    const phase = (seed % 628) / 100;

    arr.forEach((n, j) => {
      const r = R_CLUSTER * Math.sqrt((j + 0.5) / Math.max(arr.length, 1));
      const phi = phase + j * GOLDEN_ANGLE;
      pos.set(n.id, { x: center.x + Math.cos(phi) * r, y: center.y + Math.sin(phi) * r });
    });

    // 星座连线：每颗星只连最近的一颗（最多 8 条/簇），形成小星座而不是一张网
    const pts = arr
      .map((n) => pos.get(n.id))
      .filter((p): p is { x: number; y: number } => Boolean(p));
    const degree = new Map<number, number>();
    const pairs: Array<{ a: number; b: number; d: number }> = [];
    for (let a = 0; a < pts.length; a += 1) {
      for (let b = a + 1; b < pts.length; b += 1) {
        const pa = pts[a];
        const pb = pts[b];
        if (!pa || !pb) continue;
        const d = Math.hypot(pa.x - pb.x, pa.y - pb.y);
        if (d < 58) pairs.push({ a, b, d });
      }
    }
    pairs.sort((p, q) => p.d - q.d);
    let drawn = 0;
    for (const pr of pairs) {
      if (drawn >= 8) break;
      if ((degree.get(pr.a) ?? 0) >= 2 || (degree.get(pr.b) ?? 0) >= 2) continue;
      degree.set(pr.a, (degree.get(pr.a) ?? 0) + 1);
      degree.set(pr.b, (degree.get(pr.b) ?? 0) + 1);
      const pa = pts[pr.a];
      const pb = pts[pr.b];
      if (!pa || !pb) continue;
      constellations.push({ x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y, cat });
      drawn += 1;
    }

    clusters.push({ name: cat, x: center.x, y: center.y, r: R_CLUSTER + 9 });
    const lp = polar(radius + labelGap, angle);
    labels.push({ name: cat, short: shortCategory(cat), x: lp.x, y: lp.y, count: arr.length });
  });

  return { pos, labels, clusters, constellations };
}

interface EdgeStyle {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  type: string;
  from: string;
  to: string;
}

const EDGE_LABEL: Record<string, string> = {
  similar: '相似',
  complement: '互补',
  prerequisite: '前置',
  conflict: '冲突',
};

const STATUS_LABEL: Record<string, string> = {
  wish: '想探索',
  lit: '已点亮',
  mastered: '常做/精通',
  avoid: '不想探索',
  paused: '暂缓',
  hidden: '隐藏',
};

/**
 * 确定性背景星尘（LCG，无随机；不参与交互）：
 * 让深空底有真实“星空”层次，而不是纯黑背景板。
 */
function backgroundStars(count: number): Array<{ x: number; y: number; r: number; o: number; tint: number }> {
  const out: Array<{ x: number; y: number; r: number; o: number; tint: number }> = [];
  let seed = 20261220;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i += 1) {
    out.push({
      x: next() * W,
      y: next() * H,
      r: 0.35 + next() * 1.1,
      o: 0.1 + next() * 0.4,
      tint: next(),
    });
  }
  return out;
}

/**
 * 状态星体（v10「星体」造型；统一线宽、单色、无渐变高光）：
 * - unlit：暗蓝微小星（核心 + 十字衍射芒）
 * - wish：带环行星（土星式椭圆环 + 球体）
 * - lit：四芒恒星（十字衍射芒 + 金色晕）
 * - mastered：八芒亮星（长芒 + 斜向短芒 + 亮晕，一等星）
 * - avoid：红环带斜杠（冷闭行星）
 * - paused：紫色月牙 + 伴星
 * - hidden：虚线暗环 + 微核心
 */
function NodeGlyph({
  status,
  r,
  compact,
}: {
  status: NodeStatus | 'unlit';
  r: number;
  compact: boolean;
}) {
  const k = compact ? 1.35 : 1; // 窄屏把特征放大，让形状在 375px 下可辨
  if (status === 'unlit') {
    const core = r * 0.62;
    return (
      <>
        <circle r={r * 1.5} fill={PALETTE.starBlue} opacity={0.12} />
        <path
          d={`M${-r * 2.1} 0 L${r * 2.1} 0 M0 ${-r * 2.1} L0 ${r * 2.1}`}
          stroke={PALETTE.starBlue}
          strokeWidth={compact ? 1 : 0.55}
          opacity={0.55}
        />
        <circle r={core} fill={PALETTE.starBlue} opacity={0.9} />
      </>
    );
  }
  if (status === 'wish') {
    // 带环行星：后环 + 球 + 前弧
    const rx = r * 2.1 * k;
    const ry = r * 0.72 * k;
    return (
      <>
        <ellipse rx={rx} ry={ry} fill="none" stroke={PALETTE.starCyan} strokeWidth={compact ? 1.1 : 0.7} opacity={0.65} transform="rotate(-22)" />
        <circle r={r} fill={PALETTE.starCyan} />
        <circle r={r * 0.42} cx={-r * 0.32} cy={-r * 0.32} fill="#c9f2ff" opacity={0.55} />
        <path
          d={`M${-rx} 0 A${rx} ${ry} 0 0 0 ${rx} 0`}
          fill="none"
          stroke={PALETTE.starCyan}
          strokeWidth={compact ? 1.3 : 0.85}
          transform="rotate(-22)"
        />
      </>
    );
  }
  if (status === 'avoid') {
    const ringR = r * 1.05;
    return (
      <>
        <circle r={ringR * 1.5} fill={PALETTE.starRed} opacity={0.08} />
        <circle r={ringR} fill="none" stroke={PALETTE.starRed} strokeWidth={compact ? 1.5 : 1} />
        <path
          d={`M${-ringR * 0.78} ${-ringR * 0.78} L${ringR * 0.78} ${ringR * 0.78}`}
          stroke={PALETTE.starRed}
          strokeWidth={compact ? 1.7 : 1.1}
          strokeLinecap="round"
        />
      </>
    );
  }
  if (status === 'paused') {
    // 月牙 + 伴星
    const R = r * 1.25;
    return (
      <>
        <path
          d={`M${R * 0.42} ${-R * 0.92} A${R} ${R} 0 1 0 ${R * 0.42} ${R * 0.92} A${R * 0.78} ${R * 0.78} 0 1 1 ${R * 0.42} ${-R * 0.92} Z`}
          fill={PALETTE.starViolet}
        />
        <circle cx={-R * 0.95} cy={R * 0.45} r={Math.max(1, r * 0.22 * k)} fill={PALETTE.starViolet} />
      </>
    );
  }
  if (status === 'hidden') {
    return (
      <>
        <circle
          r={r * 1.05}
          fill="none"
          stroke={PALETTE.starDim}
          strokeWidth={compact ? 1.1 : 0.7}
          strokeDasharray={compact ? '2.4 2' : '1.6 1.4'}
        />
        <circle r={r * 0.28} fill={PALETTE.starDim} opacity={0.8} />
      </>
    );
  }
  if (status === 'mastered') {
    // 八芒亮星：长芒 4 向 + 斜向短芒 4 向
    const L = r * 3.0 * k;
    const W = r * 0.34 * k;
    const Ls = r * 1.75 * k;
    return (
      <>
        <circle r={r * 3.4 * k} fill={PALETTE.starGoldBright} opacity={0.14} />
        <path
          d={`M0 ${-Ls} L${W} ${-W} L${Ls} 0 L${W} ${W} L0 ${Ls} L${-W} ${W} L${-Ls} 0 L${-W} ${-W} Z`}
          fill={PALETTE.starGoldBright}
          opacity={0.75}
          transform="rotate(45)"
        />
        <path d={`M0 ${-L} L${W} ${-W} L${L} 0 L${W} ${W} L0 ${L} L${-W} ${W} L${-L} 0 L${-W} ${-W} Z`} fill={PALETTE.starGoldBright} />
        <circle r={r * 0.42} fill="#ffffff" />
      </>
    );
  }
  // lit：四芒恒星 + 金色晕
  const L = r * 2.5 * k;
  const W = r * 0.36 * k;
  return (
    <>
      <circle r={r * 2.6 * k} fill={PALETTE.starGold} opacity={0.16} />
      <path d={`M0 ${-L} L${W} ${-W} L${L} 0 L${W} ${W} L0 ${L} L${-W} ${W} L${-L} 0 L${-W} ${-W} Z`} fill={PALETTE.starGold} />
      <circle r={r * 0.44} fill="#fff4d4" />
    </>
  );
}

export function StarMap({
  layoutNodes,
  nodes,
  records,
  selectedId,
  onSelect,
  compact = false,
  daily,
  onDaily,
  island,
  onEnterIsland,
  onExitIsland,
}: StarMapProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const gRef = useRef<SVGGElement | null>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [hoverIsland, setHoverIsland] = useState<string | null>(null);
  const [hoverCard, setHoverCard] = useState<{ id: string; x: number; y: number } | null>(null);
  const hoverTimer = useRef<number | null>(null);
  /** 点开星后抑制悬停卡片，直到鼠标离开这颗星（避免详情打开时卡片还压在图上） */
  const suppressHoverRef = useRef<string | null>(null);
  const bloomId = useUiStore((s) => s.bloomId);

  /** 让 DOM 浮层（今日一星、提示）跟着 SVG 的方形画幅居中定位 */
  useEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const apply = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const size = Math.min(w, h);
      el.style.setProperty('--chart-x', `${Math.round((w - size) / 2)}px`);
      el.style.setProperty('--chart-y', `${Math.round((h - size) / 2)}px`);
      el.style.setProperty('--chart-size', `${Math.round(size)}px`);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const placed = useMemo(() => computeGalaxy(layoutNodes, compact), [layoutNodes, compact]);
  const pos = placed.pos;
  const visibleNodes = useMemo(() => nodes.filter((n) => pos.has(n.id)), [nodes, pos]);
  const nodeMeta = useMemo(() => new Map(layoutNodes.map((n) => [n.id, n])), [layoutNodes]);
  const starDust = useMemo(() => backgroundStars(compact ? 220 : 340), [compact]);

  /** 把卡片位置夹在画布内，避免贴边溢出 */
  function clampTip(x: number, y: number): { x: number; y: number } {
    const w = mapRef.current?.clientWidth ?? 1200;
    const h = mapRef.current?.clientHeight ?? 800;
    return { x: Math.max(8, Math.min(x, w - 208)), y: Math.max(8, Math.min(y, h - 90)) };
  }

  /** 找一块不压住星团/题注的位置放名片：围绕光标试 8 个方位，取第一个完全空的位置 */
  function placeTip(relX: number, relY: number): { x: number; y: number } {
    const w = 196;
    const h = 84;
    const W_ = mapRef.current?.clientWidth ?? 1200;
    const H_ = mapRef.current?.clientHeight ?? 800;
    const obstacles: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    for (const l of placed.labels) {
      const sp = localToScreen(l.x, l.y);
      if (sp) obstacles.push({ x1: sp.x - 62, y1: sp.y - 24, x2: sp.x + 62, y2: sp.y + 32 });
    }
    for (const c of placed.clusters) {
      const sp = localToScreen(c.x, c.y);
      if (sp) obstacles.push({ x1: sp.x - c.r, y1: sp.y - c.r, x2: sp.x + c.r, y2: sp.y + c.r });
    }
    const gap = 16;
    const candidates = [
      { x: relX + gap, y: relY - h - gap },
      { x: relX + gap, y: relY + gap },
      { x: relX - w - gap, y: relY - h - gap },
      { x: relX - w - gap, y: relY + gap },
      { x: relX - w / 2, y: relY - h - gap * 2 },
      { x: relX - w / 2, y: relY + gap * 2 },
      { x: relX + gap * 2, y: relY - h / 2 },
      { x: relX - w - gap * 2, y: relY - h / 2 },
    ];
    const fits = (c: { x: number; y: number }) =>
      c.x >= 8 && c.y >= 8 && c.x + w <= W_ - 8 && c.y + h <= H_ - 8;
    const hits = (c: { x: number; y: number }) =>
      obstacles.some((b) => c.x < b.x2 && c.x + w > b.x1 && c.y < b.y2 && c.y + h > b.y1);
    for (const c of candidates) {
      if (fits(c) && !hits(c)) return c;
    }
    // 8 个方位都被星团/题注占了：扫一遍画布找完全不压任何星团或题注的位置，取离光标最近的
    let best: { x: number; y: number } | null = null;
    let bestDist = Infinity;
    const step = 16;
    for (let y = 8; y + h <= H_ - 8; y += step) {
      for (let x = 8; x + w <= W_ - 8; x += step) {
        const c = { x, y };
        if (hits(c)) continue;
        const d = Math.hypot(x + w / 2 - relX, y + h / 2 - relY);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
    }
    if (best) return best;
    const first = candidates[0] ?? { x: 16, y: 16 };
    return clampTip(first.x, first.y);
  }

  /** 悬停卡片（桌面）：延迟 160ms 弹出，单点状态 -> 不会每颗星各开一个 timer */
  function openHoverCard(nodeId: string, event: React.MouseEvent) {
    if (compact || suppressHoverRef.current === nodeId) return;
    const rect = mapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pos = placeTip(event.clientX - rect.left, event.clientY - rect.top);
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    setHoverId(nodeId);
    hoverTimer.current = window.setTimeout(() => {
      setHoverCard({ id: nodeId, x: pos.x, y: pos.y });
    }, 160);
  }
  function closeHoverCard() {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    suppressHoverRef.current = null;
    setHoverId(null);
    setHoverCard(null);
  }
  useEffect(() => () => {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
  }, []);

  const hoveredNode = hoverCard ? nodeMeta.get(hoverCard.id) : undefined;
  const hoveredRec = hoverCard ? records[hoverCard.id] : undefined;
  const hoveredStatus: NodeStatus | 'unlit' =
    hoveredRec && !hoveredRec.deletedAt ? hoveredRec.status : 'unlit';

  const edges = useMemo<EdgeStyle[]>(() => {
    const out: EdgeStyle[] = [];
    const visible = new Set(visibleNodes.map((n) => n.id));
    const seen = new Set<string>();
    for (const n of visibleNodes) {
      for (const rel of n.relations) {
        if (rel.type === 'conflict') continue;
        if (!visible.has(rel.target)) continue;
        const key = n.id < rel.target ? `${n.id}|${rel.target}` : `${rel.target}|${n.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const p1 = pos.get(n.id);
        const p2 = pos.get(rel.target);
        if (!p1 || !p2) continue;
        out.push({ id: key, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, type: rel.type, from: n.id, to: rel.target });
      }
    }
    return out;
  }, [visibleNodes, pos]);

  const related = useMemo(() => {
    const set = new Set<string>();
    if (!selectedId) return set;
    for (const e of edges) {
      if (e.from === selectedId) set.add(e.to);
      else if (e.to === selectedId) set.add(e.from);
    }
    return set;
  }, [edges, selectedId]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.4, 4])
      .on('zoom', (event) => {
        const t = event.transform;
        if (gRef.current) {
          gRef.current.setAttribute('transform', `translate(${t.x} ${t.y}) scale(${t.k})`);
        }
      });
    zoomRef.current = behavior;
    const sel = select(svg);
    sel.call(behavior);
    sel.on('dblclick.zoom', null);
    return () => {
      sel.on('.zoom', null);
    };
  }, []);

  function zoomBy(factor: number) {
    const svg = svgRef.current;
    const behavior = zoomRef.current;
    if (svg && behavior) select(svg).call(behavior.scaleBy, factor);
  }

  function resetZoom() {
    const svg = svgRef.current;
    const behavior = zoomRef.current;
    if (svg && behavior) select(svg).call(behavior.transform, zoomIdentity);
  }

  const focused = Boolean(selectedId);
  const selectedPoint = selectedId ? pos.get(selectedId) : null;
  const activeCluster = island
    ? placed.clusters.find((c) => c.name === island)
    : selectedPoint
      ? placed.clusters.find((c) => Math.hypot(selectedPoint.x - c.x, selectedPoint.y - c.y) <= c.r + 2)
      : undefined;

  /** 只把「短按」当点击：按下到松开位移 < 9px；拖动平移不触发进岛/关岛 */
  const downRef = useRef<{ x: number; y: number } | null>(null);
  const movedRef = useRef(false);

  function handlePointerDown(event: React.PointerEvent) {
    downRef.current = { x: event.clientX, y: event.clientY };
    movedRef.current = false;
  }
  function handlePointerCancel() {
    downRef.current = null;
    movedRef.current = false;
  }
  function movedTooFar(event: React.MouseEvent): boolean {
    const d = downRef.current;
    if (!d) return false;
    return Math.hypot(event.clientX - d.x, event.clientY - d.y) > 9;
  }

  /** 进岛后自动把当前岛居中放大；退出回全景 */
  useEffect(() => {
    const behavior = zoomRef.current;
    const svg = svgRef.current;
    if (!behavior || !svg) return;
    const sel = select(svg);
    if (island) {
      const c = placed.clusters.find((x) => x.name === island);
      if (!c) return;
      const k = compact ? 1.72 : 1.62;
      const tx = W / 2 - c.x * k;
      const ty = H / 2 - c.y * k;
      sel.call(behavior.transform, zoomIdentity.translate(tx, ty).scale(k));
      return;
    }
    sel.call(behavior.transform, zoomIdentity);
  }, [island, placed.clusters, compact]);

  /** 用屏幕坐标找最近节点（坐标必须经 <g> 的 zoom 变换换算到布局坐标） */
  function nearestNodeAt(clientX: number, clientY: number): { id: string; screenDist: number } | null {
    const g = gRef.current;
    const svg = svgRef.current;
    if (!g || !svg) return null;
    const ctm = g.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const local = pt.matrixTransform(ctm.inverse());
    let bestId: string | null = null;
    let bestDist = Infinity;
    for (const n of visibleNodes) {
      const p = pos.get(n.id);
      if (!p) continue;
      const d = Math.hypot(p.x - local.x, p.y - local.y);
      if (d < bestDist) {
        bestDist = d;
        bestId = n.id;
      }
    }
    if (!bestId) return null;
    const scale = ctm.a || 1;
    return { id: bestId, screenDist: bestDist * scale };
  }

  /** 全景：点空白处进入最近的小岛；进岛后：点岛内星选星，点岛外空白的退出 */
  function handleSvgClick(event: React.MouseEvent<SVGSVGElement>) {
    if (movedTooFar(event)) return;
    if (island) {
      const hit = nearestNodeAt(event.clientX, event.clientY);
      if (hit && hit.screenDist <= (compact ? 44 : 26)) {
        onSelect(hit.id);
        return;
      }
      const local = localPoint(event.clientX, event.clientY);
      const c = placed.clusters.find((x) => x.name === island);
      if (local && c && Math.hypot(local.x - c.x, local.y - c.y) <= c.r + 12) return;
      onExitIsland();
      return;
    }
    // 全景空白处（没点到节点/小岛圆）：点在某个岛圈内就进岛，否则选阈值内最近的星
    const local = localPoint(event.clientX, event.clientY);
    if (local) {
      const c = placed.clusters.find((x) => Math.hypot(local.x - x.x, local.y - x.y) <= x.r + 6);
      if (c) {
        onEnterIsland(c.name);
        return;
      }
    }
    const hit = nearestNodeAt(event.clientX, event.clientY);
    if (hit && hit.screenDist <= (compact ? 44 : 26)) onSelect(hit.id);
  }

  function localPoint(clientX: number, clientY: number): { x: number; y: number } | null {
    const g = gRef.current;
    const svg = svgRef.current;
    const ctm = g?.getScreenCTM();
    if (!g || !svg || !ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  /** 布局坐标 -> 相对星图容器的坐标（给 HTML 浮层定位用） */
  function localToScreen(lx: number, ly: number): { x: number; y: number } | null {
    const g = gRef.current;
    const map = mapRef.current;
    const ctm = g?.getScreenCTM();
    if (!g || !map || !ctm) return null;
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = lx;
    pt.y = ly;
    const sp = pt.matrixTransform(ctm);
    const rect = map.getBoundingClientRect();
    return { x: sp.x - rect.left, y: sp.y - rect.top };
  }

  /** 点小岛：进入小岛（节点命中圆在上方，桌面点星会先被星接住；窄屏岛内星星在进岛后点） */
  function handleIslandClick(category: string, event: React.MouseEvent<SVGCircleElement>) {
    event.stopPropagation();
    if (movedTooFar(event)) return;
    onEnterIsland(category);
  }

  function handleHubClick(event: React.MouseEvent) {
    event.stopPropagation();
    if (island) onExitIsland();
    onSelect('');
  }

  return (
    <div
      ref={mapRef}
      className={`star-map ${compact ? 'star-map--compact' : ''} ${island ? 'star-map--island' : ''}`}
      data-testid="star-map"
    >
      <svg
        ref={svgRef}
        viewBox={compact ? '90 90 820 820' : `0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="人生体验星图"
        onClick={handleSvgClick}
        onPointerDown={handlePointerDown}
        onPointerCancel={handlePointerCancel}
      >
        <defs>
          <radialGradient id="space-vignette" cx="50%" cy="48%" r="62%">
            <stop offset="0%" stopColor="#182a52" stopOpacity="0.6" />
            <stop offset="55%" stopColor="#0b1428" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#070a14" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="nebula-cyan" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#2e7ab3" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#2e7ab3" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="nebula-violet" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#5a3f92" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#5a3f92" stopOpacity="0" />
          </radialGradient>
          <marker
            id="edge-arrow"
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0 1 L7 4 L0 7 Z" fill={PALETTE.starGold} />
          </marker>
        </defs>

        {/* 深空底：星云 + 银河带 + 确定性星尘（不随缩放，不拦截点击） */}
        <g aria-hidden="true" className="space-backdrop" style={{ pointerEvents: 'none' }}>
          <rect x={0} y={0} width={W} height={H} fill="url(#space-vignette)" />
          <ellipse cx={CX} cy={CY} rx={520} ry={300} fill="url(#nebula-cyan)" transform={`rotate(-24 ${CX} ${CY})`} />
          <ellipse cx={CX + 60} cy={CY - 30} rx={340} ry={180} fill="url(#nebula-violet)" transform={`rotate(28 ${CX + 60} ${CY - 30})`} />
          {starDust.map((s, i) => (
            <circle
              key={i}
              cx={s.x}
              cy={s.y}
              r={s.r}
              fill={s.tint > 0.86 ? PALETTE.starGold : s.tint > 0.7 ? PALETTE.starCyan : PALETTE.starWhite}
              opacity={s.o}
            />
          ))}
        </g>

        {/* 罗盘玫瑰：航海元素，不是方框；无图框、无刻度、无度数 */}
        <g aria-hidden="true" className="chart-decor" style={{ pointerEvents: 'none' }}>
          {!compact ? (
            <g transform="translate(96 904)">
              <circle r={30} className="compass-ring" />
              <path d="M0 -26 L5 -6 L22 0 L5 6 L0 26 L-5 6 L-22 0 L-5 -6 Z" className="compass-star" />
              <path d="M0 -26 L0 0 L-5 -6 Z M22 0 L0 0 L5 -6 Z M0 26 L0 0 L5 6 Z M-22 0 L0 0 L-5 6 Z" className="compass-point" />
              <path d="M0 -15 L3 -3 L11 0 L3 3 L0 15 L-3 3 L-11 0 L-3 -3 Z" className="compass-star compass-star--minor" />
              <circle r={2.4} className="compass-hub" />
              <text x={0} y={-36} textAnchor="middle" className="compass-text">北</text>
              <text x={36} y={0} textAnchor="middle" dominantBaseline="central" className="compass-text">东</text>
              <text x={0} y={36} textAnchor="middle" className="compass-text">南</text>
              <text x={-36} y={0} textAnchor="middle" dominantBaseline="central" className="compass-text">西</text>
            </g>
          ) : (
            <g transform="translate(160 850)">
              <circle r={22} className="compass-ring" />
              <path d="M0 -19 L4 -4 L16 0 L4 4 L0 19 L-4 4 L-16 0 L-4 -4 Z" className="compass-star" strokeWidth={1.3} />
              <circle r={1.8} className="compass-hub" strokeWidth={1.1} />
              <text x={0} y={-29} textAnchor="middle" className="compass-text" style={{ fontSize: 18 }}>北</text>
              <text x={29} y={0} textAnchor="middle" dominantBaseline="central" className="compass-text" style={{ fontSize: 18 }}>东</text>
              <text x={0} y={29} textAnchor="middle" className="compass-text" style={{ fontSize: 18 }}>南</text>
              <text x={-29} y={0} textAnchor="middle" dominantBaseline="central" className="compass-text" style={{ fontSize: 18 }}>西</text>
            </g>
          )}
        </g>

        <g ref={gRef}>
          {/* 星团：星云光晕 + 星座连线（默认不再画普通圆圈，悬停/进岛时才浮出细环） */}
          <g aria-hidden="true" className="cluster-ring">
            {placed.clusters.map((c) => {
              const active = activeCluster?.name === c.name;
              const hovered = hoverIsland === c.name;
              return (
                <g key={c.name}>
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={c.r * 1.3}
                    className={`cluster-nebula ${active || hovered ? 'cluster-nebula--active' : ''}`}
                  />
                  {(active || hovered || island === c.name) && (
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={active ? c.r + 4 : c.r}
                      className={`cluster-halo ${active ? 'cluster-halo--active' : ''} ${hovered ? 'cluster-halo--hover' : ''}`}
                    />
                  )}
                </g>
              );
            })}
          </g>
          {/* 星座连线：每簇最近邻的几条，淡蓝极细；进岛/选中时该簇连线变亮金 */}
          <g aria-hidden="true" className="constellations">
            {placed.constellations.map((l, i) => {
              const lit = activeCluster?.name === l.cat;
              return (
                <line
                  key={i}
                  x1={l.x1}
                  y1={l.y1}
                  x2={l.x2}
                  y2={l.y2}
                  className={`constellation ${lit ? 'constellation--active' : ''}`}
                />
              );
            })}
          </g>
          {/* 全景下整块小岛可点（桌面节点命中区在上方会优先接住节点点击） */}
          {!island && (
            <g className="island-hit-layer">
              {placed.clusters.map((c) => (
                <circle
                  key={c.name}
                  cx={c.x}
                  cy={c.y}
                  r={c.r + 6}
                  className="island-hit"
                  data-testid={`island-${c.name}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`进入小岛：${c.name}`}
                  onMouseEnter={() => setHoverIsland(c.name)}
                  onMouseLeave={() => setHoverIsland(null)}
                  onClick={(e) => handleIslandClick(c.name, e)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onEnterIsland(c.name);
                    }
                  }}
                />
              ))}
            </g>
          )}

          {/* 中心：我 */}
          <g
            className="hub-group"
            transform={`translate(${CX} ${CY})`}
            role="button"
            tabIndex={0}
            aria-label="回到中心（取消选中）"
            onClick={handleHubClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (island) onExitIsland();
                onSelect('');
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            <circle r={compact ? 40 : 30} className="hub-glow" />
            <circle r={compact ? 30 : 22} className="hub" />
            {/* 北极星式八芒：让中心「我」也是一颗星 */}
            <path
              d={`M0 ${compact ? -46 : -34} L${compact ? 5 : 3.6} ${compact ? -5 : -3.6} L${compact ? 46 : 34} 0 L${compact ? 5 : 3.6} ${compact ? 5 : 3.6} L0 ${compact ? 46 : 34} L${compact ? -5 : -3.6} ${compact ? 5 : 3.6} L${compact ? -46 : -34} 0 L${compact ? -5 : -3.6} ${compact ? -5 : -3.6} Z`}
              fill={PALETTE.starGold}
              opacity={0.85}
              pointerEvents="none"
            />
            <circle r={compact ? 30 : 22} className="hub" />
            <text
              className="hub-text"
              textAnchor="middle"
              dominantBaseline="central"
              style={{ fontSize: compact ? 25 : 13 }}
            >
              我
            </text>
          </g>

          {/* 分类题注（宋体 + 细计数） */}
          <g aria-hidden="true">
            {placed.labels.map((l) => (
              <g key={l.name} className="cluster-label" transform={`translate(${l.x} ${l.y})`}>
                <text
                  textAnchor="middle"
                  className="cluster-label__text"
                  dominantBaseline="middle"
                  style={{ fontSize: compact ? 28 : 14 }}
                >
                  {compact ? l.short : l.name}
                </text>
                <text
                  textAnchor="middle"
                  y={compact ? 30 : 17}
                  className="cluster-label__count"
                  style={{ fontSize: compact ? 18 : 11 }}
                >
                  {l.count}
                </text>
              </g>
            ))}
          </g>

          {/* 关系线：仅选中时画与直接邻居之间的线 */}
          <g aria-hidden="true">
            {edges.map((e) => {
              const isFocusEdge = focused && (e.from === selectedId || e.to === selectedId);
              if (!isFocusEdge) return null;
              const cls = `edge edge--${e.type} edge--focus`;
              const len = Math.hypot(e.x2 - e.x1, e.y2 - e.y1);
              const mx = (e.x1 + e.x2) / 2;
              const my = (e.y1 + e.y2) / 2 - 8;
              const labelClear = placed.labels.every((l) => Math.hypot(l.x - mx, l.y - my) > 46);
              return (
                <g key={e.id}>
                  <line
                    className={cls}
                    x1={e.x1}
                    y1={e.y1}
                    x2={e.x2}
                    y2={e.y2}
                    markerEnd={e.type === 'prerequisite' ? 'url(#edge-arrow)' : undefined}
                  />
                  {len > 160 && labelClear && (
                    <text
                      className="edge-label"
                      x={mx}
                      y={my}
                      textAnchor="middle"
                      style={{ fontSize: compact ? 22 : 10 }}
                    >
                      {EDGE_LABEL[e.type] ?? ''}
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {visibleNodes.map((n) => {
            const p = pos.get(n.id);
            if (!p) return null;
            const rec = records[n.id];
            const status = rec && !rec.deletedAt ? rec.status : 'unlit';
            const isCustom = n.id.startsWith('custom:');
            const isSelected = selectedId === n.id;
            const isRelated = focused && !isSelected && related.has(n.id);
            const inIsland = !island || (n.categoryPath[0] ?? '其他') === island;
            const dim = (focused && !isSelected && !isRelated) || (!inIsland && !isSelected && !isRelated);
            {/* 屏幕上的基准半径（比纸本版大，手机上星点要“亮”得可见） */}
            const r = (status === 'mastered' ? 5.8 : status === 'lit' ? 5 : status === 'unlit' ? 2.9 : 3.9) * (compact ? 1.5 : 1);
            // 未点亮的星按节点 id 做确定性「视觉星等」微差，避免 260 颗冷蓝点全等大像点云
            const idSeed = n.id.split('').reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
            const mag = status === 'unlit' ? 0.82 + ((idSeed % 7) / 7) * 0.5 : 1;
            const rr = r * mag;
            const bloom = bloomId === n.id;
            return (
              <g
                key={n.id}
                transform={`translate(${p.x} ${p.y})`}
                data-testid={`node-${n.id}`}
                className={`node-group node-group--${status} ${dim ? 'node-group--dim' : ''} ${isSelected || isRelated ? 'node-group--focus' : ''} ${hoverId === n.id ? 'node-group--hover' : ''}`}
              >
                <circle
                  className="node-hit"
                  r={compact ? 8 : Math.max(6, r + 4)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (movedTooFar(e)) return;
                    suppressHoverRef.current = n.id;
                    setHoverCard(null);
                    onSelect(n.id);
                  }}
                  onMouseEnter={(e) => openHoverCard(n.id, e)}
                  onMouseLeave={closeHoverCard}
                  onFocus={() => {
                    if (compact) return;
                    setHoverId(n.id);
                    const sp = localToScreen(p.x, p.y);
                    if (sp) setHoverCard({ id: n.id, ...placeTip(sp.x, sp.y) });
                  }}
                  onBlur={closeHoverCard}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setHoverCard(null);
                      onSelect(n.id);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${n.name}（${status === 'unlit' ? '未点亮' : STATUS_LABEL[status]}）`}
                  aria-pressed={isSelected}
                />
                <g pointerEvents="none" className="node-glyph">
                  <NodeGlyph status={status} r={rr} compact={compact} />
                </g>
                {isSelected && (
                  <>
                    <circle className="node-select-ring" r={rr + 7.5} fill="none" stroke={PALETTE.starGold} strokeWidth={compact ? 1.5 : 1} />
                    <circle className="node-select-pulse" r={rr + 7.5} fill="none" stroke={PALETTE.starGold} strokeWidth={compact ? 1.6 : 1.1} />
                  </>
                )}
                {bloom && (
                  <circle
                    className="node-bloom"
                    r={rr + 8}
                    fill="none"
                    stroke={PALETTE.starGoldBright}
                    strokeWidth={compact ? 1.6 : 1}
                    pointerEvents="none"
                  />
                )}
                {(isSelected || hoverId === n.id) && (
                  <g pointerEvents="none">
                    <text
                      className="node-label"
                      y={compact ? -rr - 22 : -rr - 12}
                      textAnchor="middle"
                      style={{ fontSize: compact ? 26 : 12 }}
                    >
                      {n.name}
                    </text>
                    {isCustom && (
                      <text
                        className="node-caption"
                        y={rr + 26}
                        textAnchor="middle"
                        style={{ fontSize: compact ? 18 : 9 }}
                      >
                        自建
                      </text>
                    )}
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {hoverCard && hoveredNode && !compact && (
        <div
          className="star-tip"
          role="tooltip"
          data-testid="star-tip"
          style={{
            left: hoverCard.x,
            top: hoverCard.y,
          }}
        >
          <div className="star-tip__head">
            <span className="star-tip__name">{hoveredNode.name}</span>
            <span className="star-tip__state">{STATUS_LABEL[hoveredStatus] ?? (hoveredStatus === 'unlit' ? '未点亮' : '')}</span>
          </div>
          <div className="star-tip__meta">{hoveredNode.categoryPath.join(' / ')}</div>
          {hoveredNode.summary && <div className="star-tip__summary">{hoveredNode.summary}</div>}
          <div className="star-tip__hint">点一下，翻开它的故事</div>
        </div>
      )}

      {island && (
        <button className="island-backdrop__back" data-testid="island-back" onClick={(e) => { e.stopPropagation(); onExitIsland(); }}>
          ← 回全景
        </button>
      )}

      {daily && onDaily && !island && (
        <button
          className="today-star"
          data-testid="today-star"
          onClick={() => onDaily(daily.nodeId)}
          title="每天为你留一件今天想做的事"
        >
          <span className="today-star__tag">{daily.label}</span>
          <span className="today-star__name">{daily.name}</span>
        </button>
      )}

      <div className="zoom-controls">
        <button className="btn btn--sm" aria-label="放大" onClick={() => zoomBy(1.2)}>
          +
        </button>
        <button className="btn btn--sm" aria-label="缩小" onClick={() => zoomBy(1 / 1.2)}>
          −
        </button>
        <button className="btn btn--sm" aria-label="重置视图" onClick={resetZoom}>
          ⟲
        </button>
      </div>
      {!compact && <div className="star-map__hint">滚轮缩放 · 拖拽平移 · 点一颗星，看看它的故事</div>}
    </div>
  );
}
