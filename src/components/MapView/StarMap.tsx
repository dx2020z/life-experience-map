import { useEffectEvent, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom';
import type { ExperienceNode, UserRecord } from '../../core/types';
import { shortCategory } from '../../config/constants';
import { isExperienceDate } from '../memories';
import { useArrangement, type Chain } from './useArrangement';
import { AtlasTools } from './AtlasTools';
import {
  arrange,
  branchName,
  chainPoints,
  branchOf,
  orbitPoints,
  type View,
  type Group,
} from './arrange';
import { SkyChart } from './SkyChart';
import { LightDefs, Celestial } from './Celestial';
import { Icon } from '../Icons';
import './atlas.css';

interface Props {
  tools: boolean;
  closeTools: () => void;
  nodes: ExperienceNode[];
  layoutNodes: ExperienceNode[];
  records: Record<string, UserRecord>;
  selectedId: string | null;
  island: string | null;
  onEnterIsland: (c: string) => void;
  onExitIsland: () => void;
  onOverview: () => void;
  onSelect: (id: string) => void;
  daily?: { nodeId: string; name: string; label: string } | null;
  onList: () => void;
  trail: boolean;
  bloomId?: string | null;
}

const labels = { similar: '相似', complement: '互补', prerequisite: '前置', conflict: '冲突' };
// Relations between different star groups are projected only for the selected experience.
function Crossings({ groups, id }: { groups: Group[]; id: string }) {
  const origin = groups.find((g) => g.points.some((p) => p.node.id === id));
  const a = origin?.points.find((p) => p.node.id === id);
  if (!a || !origin) return null;
  const x = origin.x + a.x,
    y = origin.y + a.y;
  return (
    <g className="sky-lines">
      {groups.map((g) =>
        g === origin
          ? null
          : g.points.map((p) => {
              const r =
                a.node.relations.find((e) => e.target === p.node.id) ??
                p.node.relations.find((e) => e.target === id);
              if (!r) return null;
              const X = g.x + p.x,
                Y = g.y + p.y;
              return (
                <g className="thread lit" key={p.node.id}>
                  <path
                    fill="none"
                    stroke={r.type === 'conflict' ? '#ff8b95' : '#ffdc9b'}
                    strokeWidth="1.3"
                    strokeDasharray={r.type === 'complement' ? '5 5' : undefined}
                    d={[
                      'M',
                      x,
                      y,
                      'Q',
                      (x + X) / 2 + (y - Y) * 0.12,
                      (y + Y) / 2 + (X - x) * 0.12,
                      X,
                      Y,
                    ].join(' ')}
                  />
                  <circle cx={X} cy={Y} r={11} fill="none" stroke="#ffdc9b" />
                </g>
              );
            }),
      )}
    </g>
  );
}

function Lines({
  group,
  focus,
  active,
  strong,
}: {
  group: Group;
  focus: boolean;
  active: string | null;
  strong: boolean;
}) {
  if (!focus && !active) {
    const anchors = group.points.filter((p) => p.anchor);
    return (
      <g className="sky-lines bones">
        <polyline
          stroke={strong ? '#bddefa' : '#97b8e3'}
          strokeWidth=".9"
          opacity={strong ? 0.9 : 0.62}
          fill="none"
          points={anchors.map((p) => p.x + ',' + p.y).join(' ')}
        />
        {group.points.map((p) => {
          if (p.anchor) return null;
          const a = anchors.find((other) => branchOf(other.node) === branchOf(p.node));
          return a ? (
            <path
              key={p.node.id}
              stroke="#9ab5d5"
              strokeWidth=".65"
              opacity={strong ? 0.68 : 0.29}
              d={'M' + a.x + ' ' + a.y + 'L' + p.x + ' ' + p.y}
            />
          ) : null;
        })}
      </g>
    );
  }
  const drawn = new Set<string>();
  const nodes = new Map(group.points.map((p) => [p.node.id, p]));
  return (
    <g className="sky-lines">
      {group.points.map((a) =>
        a.node.relations.map((e) => {
          const b = nodes.get(e.target);
          if (!b || (!active && e.type === 'conflict')) return null;
          const key = [a.node.id, b.node.id].sort().join('|');
          if (drawn.has(key)) return null;
          drawn.add(key);
          const lit = a.node.id === active || b.node.id === active;
          if (active && !lit) return null;
          const mx = (a.x + b.x) / 2,
            my = (a.y + b.y) / 2;
          const bend = focus ? 0.045 : 0;
          return (
            <g
              key={key}
              className={lit ? 'thread lit' : 'thread'}
              opacity={lit ? 1 : strong ? 0.68 : focus ? 0.28 : 0.29}
            >
              <path
                d={[
                  'M',
                  a.x,
                  a.y,
                  'Q',
                  mx + (a.y - b.y) * bend,
                  my + (b.x - a.x) * bend,
                  b.x,
                  b.y,
                ].join(' ')}
                stroke={lit ? (e.type === 'conflict' ? '#ff969d' : '#ffdb95') : '#c4dafa'}
                strokeWidth={lit ? 1.6 : strong ? 1.15 : 0.8}
                strokeDasharray={focus && e.type === 'complement' ? '4 5' : undefined}
                fill="none"
              />
              {lit &&
                focus &&
                Math.hypot(a.x - b.x, a.y - b.y) > 158 &&
                group.points.every((p) => Math.hypot(mx - p.x, my - p.y - 18) > 70) && (
                  <text x={mx} y={my} className="thread-label">
                    {labels[e.type]}
                  </text>
                )}
            </g>
          );
        }),
      )}
    </g>
  );
}

const Cluster = memo(function Cluster({
  group,
  focus,
  portrait,
  selectedId,
  onSelect,
  onEnterIsland,
  bloomId,
}: Pick<Props, 'onEnterIsland' | 'onSelect' | 'selectedId' | 'bloomId'> & {
  group: Group;
  focus: boolean;
  portrait: boolean;
}) {
  const { name, x, y, points, lit } = group;
  const [over, setOver] = useState('');
  const [hot, setHot] = useState(false);
  const active = points.find((p) => p.node.id === (over || selectedId));
  const solo = !!group.solo;
  const near = focus || solo;
  const title = portrait ? shortCategory(name) : name;
  const enter = () => onEnterIsland(name);
  const factor = portrait ? 1 : 1.27;
  const labelY = portrait ? 24 : 36;
  return (
    <g
      transform={'translate(' + x + ' ' + y + ')'}
      className={'star-group' + (hot ? ' hot' : '') + (solo ? ' solo' : '')}
      data-group={group.name}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setHot(true);
      }}
      onMouseLeave={() => {
        setHot(false);
        setOver('');
      }}
    >
      {!near && (
        <g
          className="area-link"
          tabIndex={0}
          role="button"
          aria-label={'进入星团：' + name}
          data-testid={'island-' + name}
          onClick={enter}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              enter();
            }
          }}
        >
          <rect
            x={portrait ? -33 : -65}
            y={-group.r}
            width={portrait ? 66 : 130}
            height={group.r + labelY + 16}
            fill="transparent"
          />
          <title>
            {name} · {points.length} 颗星
          </title>
        </g>
      )}
      {!solo && <Lines group={group} focus={focus} active={active?.node.id ?? null} strong={hot} />}
      {points.map((p) => {
        const n = p.node,
          chosen = n.id === selectedId,
          hover = n.id === over;
        const radius = near ? (portrait ? 22 : 25) : p.anchor ? (portrait ? 5 : 7) : 3;
        const labelMax = portrait ? (solo ? 5 : 6) : 9;
        const shortName =
          solo && n.name.length > labelMax
            ? n.name.replace(/^第一次/, '初次').replace(/一(次|本|场|份)/g, '')
            : n.name;
        const caption =
          shortName.length <= labelMax
            ? shortName
            : shortName.slice(0, labelMax - 3) + '…' + shortName.slice(-2);
        const activate = () => onSelect(n.id);
        return (
          <g
            key={n.id}
            transform={'translate(' + p.x + ' ' + p.y + ')'}
            data-testid={'node-' + n.id}
            data-point={n.id}
            className={'experience' + (chosen ? ' chosen' : '') + (hover ? ' hovered' : '')}
          >
            <g className={'astral' + (p.anchor ? ' primary' : ' satellite')} pointerEvents="none">
              {chosen && (
                <g className="sight">
                  <path
                    d="M-23 -9v-12h12m22 0h12v12m0 18v12H11m-22 0h-12V9"
                    stroke="#ffdb95"
                    strokeWidth="1.25"
                    fill="none"
                  />
                </g>
              )}
              <Celestial state={p.s} kind={p.kind} size={p.size} angle={p.angle} />
              {bloomId === n.id && (
                <circle r="18" fill="none" stroke="#ffe1a9" className="node-bloom" />
              )}
            </g>
            <circle
              r={radius}
              fill="transparent"
              className="node-hit"
              role="button"
              aria-label={n.name}
              aria-pressed={chosen}
              tabIndex={near || !portrait ? 0 : -1}
              pointerEvents={!near && portrait ? 'none' : 'all'}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') setOver(n.id);
              }}
              onMouseLeave={() => setOver('')}
              onFocus={() => setOver(n.id)}
              onBlur={() => setOver('')}
              onClick={activate}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  activate();
                }
              }}
            />
            {near && (
              <text y={portrait ? 32 : 38} className="sky-name" onClick={activate}>
                {caption}
                <title>{n.name}</title>
              </text>
            )}
          </g>
        );
      })}
      {!near && (
        <g className="sky-title" onClick={enter}>
          <text y={labelY + 3} className="sky-cat" style={{ fontSize: portrait ? 16 : 17 }}>
            {title.length > 9 ? title.slice(0, 8) + '…' : title}
          </text>
          {!portrait && (
            <text
              y={labelY + 2}
              x={Math.min(9, title.length) * 10.6 + 10}
              textAnchor="start"
              className="sky-count"
            >
              {points.length}
            </text>
          )}
          {lit > 0 && (
            <path
              transform={
                'translate(' +
                -(Math.min(9, title.length) * factor * (portrait ? 8 : 8.4) + 10) +
                ' ' +
                (labelY - 3) +
                ')'
              }
              d="M0-5 1.4-1.3 5 0 1.4 1.3 0 5-1.4 1.3-5 0-1.4-1.3Z"
              fill="#ffd383"
            />
          )}
        </g>
      )}
      {active && over && !portrait && (
        <title>
          {active.node.name} · {active.node.summary}
        </title>
      )}
    </g>
  );
});
export function StarMap({
  tools,
  closeTools,
  nodes,
  layoutNodes,
  records,
  selectedId,
  island,
  daily,
  onSelect,
  onEnterIsland,
  onExitIsland,
  onOverview,
  bloomId,
  onList,
  trail,
}: Props) {
  const host = useRef<HTMLDivElement>(null),
    svg = useRef<SVGSVGElement>(null),
    layer = useRef<SVGGElement>(null);
  const zoomer = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [{ width, height }, measure] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = host.current!;
    const observer = new ResizeObserver(() =>
      measure({ width: el.clientWidth, height: el.clientHeight }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const [view, setView] = useState<View>('atlas');
  const [sector, setSector] = useState<{ name: string; path: string } | null>(null);
  const [showAll, showFields] = useState(false);
  const [turn, rotate] = useState(0);
  const portrait = width < 730,
    short = height < 565;
  const focus = !!island;
  const area = useMemo(() => nodes.filter((n) => n.categoryPath[0] === island), [nodes, island]);
  const branches = useMemo(() => [...new Set(area.map(branchOf))], [area]);
  const path =
    sector && sector.name === island && branches.includes(sector.path) ? sector.path : '';
  const selected = area.find((n) => n.id === selectedId);
  const branch = path && selected ? branchOf(selected) : path;
  const count = focus ? area.filter((n) => !branch || branchOf(n) === branch).length : nodes.length;
  const inset = portrait ? 10 : Math.min(74, width * 0.052);
  const top = focus ? (portrait ? 105 : 125) : portrait ? (short ? 102 : 126) : 110;
  const bottom = focus ? (portrait ? 60 : 69) : portrait ? (short ? 106 : 130) : 146;
  const w = Math.max(240, width - 2 * inset),
    h = Math.max(
      focus ? Math.ceil(count / (portrait ? 3 : 5)) * (portrait ? 58 : 78) : portrait ? 224 : 278,
      height - top - bottom,
    );
  const [collection, setCollection] = useState<Chain | null>(null);
  const chosen = focus ? null : collection;
  const orbit = !chosen && view === 'orbit' && !focus;
  const pages = useMemo(
    () => (orbit ? orbitPoints(nodes, records, w, h) : []),
    [orbit, nodes, records, w, h],
  );
  const shown = selectedId ? pages.findIndex((g) => g.some((a) => a.name === selectedId)) : -1;
  const page = shown >= 0 ? shown : turn % Math.max(1, pages.length);
  const tracks = useMemo(() => pages[page] ?? [], [pages, page]);
  const personal =
    orbit &&
    !showAll &&
    tracks.length > 0 &&
    (!selectedId || tracks.some((g) => g.name === selectedId));
  const fieldHeight = chosen
    ? Math.max(h, Math.ceil(chosen.ids.length / (portrait ? 2 : 4)) * 97)
    : h;
  const raw = useMemo(
    () =>
      chosen
        ? chainPoints(
            nodes.filter((n) => records[n.id]?.status !== 'hidden'),
            chosen.ids,
            records,
            w,
            fieldHeight,
          )
        : personal
          ? tracks
          : arrange(nodes, layoutNodes, records, w, h, island, view, branch),
    [
      nodes,
      layoutNodes,
      records,
      w,
      h,
      island,
      view,
      branch,
      personal,
      tracks,
      chosen,
      fieldHeight,
    ],
  );
  const scene = JSON.stringify([island, branch, view, personal, chosen?.id]);
  const layout = useArrangement(raw, scene, w, fieldHeight, focus);
  const groups = layout.placed;
  const editing = layout.active;
  const history = useMemo(
    () =>
      groups
        .flatMap((group) =>
          group.points
            .filter((p) => p.s === 'lit' || p.s === 'mastered')
            .map((p) => {
              const rec = records[p.node.id];
              return {
                x: group.x + p.x,
                y: group.y + p.y,
                date:
                  [...(rec?.dates ?? []), ...(rec?.visits ?? []).map((v) => v.date)]
                    .filter((date) => isExperienceDate(date))
                    .sort()[0] ||
                  rec?.createdAt ||
                  '',
                id: p.node.id,
              };
            }),
        )
        .sort((a, b) => a.date.localeCompare(b.date)),
    [groups, records],
  );
  const previous = useRef<{
    width: number;
    height: number;
    island: string | null;
    x: number;
    y: number;
    k: number;
  } | null>(null);
  const origin = useRef('50% 50%');
  const [hover, tip] = useState<{ node: ExperienceNode; x: number; y: number } | null>(null);
  const lookup = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  function showHint(el: EventTarget) {
    if (
      !(el instanceof SVGCircleElement) ||
      !el.classList.contains('node-hit') ||
      portrait ||
      selectedId
    ) {
      tip(null);
      return;
    }
    const node = lookup.get((el.parentElement?.dataset.testid ?? '').slice(5));
    if (!node || !host.current) return;
    const b = el.getBoundingClientRect(),
      rect = host.current.getBoundingClientRect();
    const x = Math.max(12, Math.min(width - 268, b.left - rect.left - 118));
    const y = b.top - rect.top > 158 ? b.top - rect.top - 148 : b.bottom - rect.top + 14;
    tip({ node, x, y });
  }
  function into(name: string) {
    setCollection(null);
    setSector(null);
    onEnterIsland(name);
  }
  function back() {
    if (branch) setSector(null);
    else {
      setSector(null);
      onExitIsland();
    }
  }
  function selectPath(p: string) {
    const members = area.filter((n) => branchOf(n) === p);
    if (members.length === 1 && members[0]) onSelect(members[0].id);
    else setSector(island && p ? { name: island, path: p } : null);
  }
  function changeView(next: View) {
    if (focus) onOverview();
    setCollection(null);
    setSector(null);
    setView(next);
    showFields(false);
  }
  const settle = useEffectEvent((k: number, x: number, y: number) => {
    if (selectedId || chosen || editing) return;
    if (k < 0.72 && focus) {
      back();
      return;
    }
    if (k < 2.12 || branch || personal || !groups.length) return;
    const nearest = groups
      .map((g) => ({ ...g, d: Math.hypot(g.x - x, g.y - y) }))
      .sort((a, b) => a.d - b.d)[0];
    if (!nearest) return;
    if (!focus) {
      into(nearest.name);
      return;
    }
    const pt = nearest.points
      .map((p) => ({ ...p, d: Math.hypot(p.x + nearest.x - x, p.y + nearest.y - y) }))
      .sort((a, b) => a.d - b.d)[0];
    if (pt) selectPath(branchOf(pt.node));
  });

  useLayoutEffect(() => {
    let pinch: { x: number; y: number } | null = null;
    const s = svg.current!,
      g = layer.current!,
      wall = host.current!;
    const behavior = zoom<SVGSVGElement, unknown>()
      .filter((e) => !editing && (!e.ctrlKey || e.type === 'wheel') && !e.button)
      .scaleExtent([0.62, 4.4])
      .clickDistance(7)
      .tapDistance(9)
      .on('zoom', ({ transform: t, sourceEvent: e }) => {
        if (e?.touches?.length === 2)
          pinch = {
            x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
            y: (e.touches[0].clientY + e.touches[1].clientY) / 2,
          };
        previous.current = { width, height, island: scene, x: t.x, y: t.y, k: t.k };
        tip(null);
        g.setAttribute('transform', t.toString());
        wall.style.setProperty(
          '--dx',
          Math.max(-25, Math.min(25, (t.x + ((t.k - 1) * width) / 2) * 0.07)) + 'px',
        );
        wall.style.setProperty(
          '--dy',
          Math.max(-20, Math.min(20, (t.y + ((t.k - 1) * height) / 2) * 0.07)) + 'px',
        );
      });
    behavior.on('end', ({ transform: t, sourceEvent: e }) => {
      const touch = pinch;
      pinch = null;
      if (t.k === 1) return;
      const rect = s.getBoundingClientRect();
      const cx = touch
        ? touch.x - rect.left
        : e?.clientX != null
          ? e.clientX - rect.left
          : width / 2;
      const cy = touch
        ? touch.y - rect.top
        : e?.clientY != null
          ? e.clientY - rect.top
          : height / 2;
      if (e) settle(t.k, (cx - t.x) / t.k - inset, (cy - t.y) / t.k - top);
      else if (t.k > 2 || t.k < 0.72)
        queueMicrotask(() => settle(t.k, (cx - t.x) / t.k - inset, (cy - t.y) / t.k - top));
    });
    zoomer.current = behavior;
    const el = select(s);
    const last = previous.current;
    const camera =
      last && last.island === scene && last.width && last.height
        ? zoomIdentity
            .translate((last.x * width) / last.width, (last.y * height) / last.height)
            .scale(last.k)
        : zoomIdentity;
    el.call(behavior).on('dblclick.zoom', null).call(behavior.transform, camera);
    return () => {
      el.on('.zoom', null);
    };
  }, [width, height, scene, top, inset, editing]);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const g = layer.current?.firstElementChild;
    const anim = g?.animate(
      [
        {
          opacity: 0.16,
          transform: 'scale(' + (island ? 0.27 : 1.16) + ')',
          transformOrigin: origin.current,
        },
        { opacity: 1, transform: 'scale(1)', transformOrigin: origin.current },
      ],
      { duration: island ? 490 : 340, easing: 'cubic-bezier(.18,.72,.23,1)' },
    );
    return () => anim?.cancel();
  }, [island, branch]);
  function zoomBy(k: number) {
    if (!zoomer.current || !svg.current) return;
    const el = select(svg.current);
    if (k) el.call(zoomer.current.scaleBy, k);
    else el.call(zoomer.current.transform, zoomIdentity);
  }
  return (
    <div
      ref={host}
      className={'sky' + (focus ? ' close-up' : '') + (trail ? ' timeline' : '')}
      data-testid="star-map"
      data-view={view}
      data-depth={branch ? 'cluster' : focus ? 'sector' : 'chart'}
      data-personal={personal}
      data-editing={editing}
      data-moving={layout.holding}
    >
      <div className="milky" />
      <div className="veil" />
      <svg
        ref={svg}
        {...layout.events}
        className="universe"
        aria-label="人生体验星图"
        onPointerOver={(e) => {
          if (e.pointerType === 'mouse') showHint(e.target);
        }}
        onPointerLeave={() => tip(null)}
        onFocus={(e) => showHint(e.target)}
        onBlur={() => tip(null)}
        onPointerDown={() => tip(null)}
        onClickCapture={(e) => {
          if (editing) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          origin.current =
            e.clientX +
            'px ' +
            (e.clientY - (host.current?.getBoundingClientRect().top ?? 0)) +
            'px';
        }}
      >
        <LightDefs />
        <g ref={layer}>
          <g>
            <g transform={'translate(' + inset + ' ' + top + ')'}>
              {!focus && <SkyChart w={w} h={h} view={view} personal={personal} />}
              {chosen && groups.length > 1 && (
                <polyline
                  pointerEvents="none"
                  fill="none"
                  stroke="#ffd391"
                  strokeWidth="1.2"
                  opacity=".8"
                  points={groups.map((g) => g.x + ',' + g.y).join(' ')}
                />
              )}
              {trail && (
                <g className="memories">
                  {history.map(({ x, y, id }, i) => {
                    const prev = history[i - 1];
                    return (
                      <g key={id}>
                        {prev && (
                          <path
                            pathLength="1"
                            d={[
                              'M',
                              prev.x,
                              prev.y,
                              'Q',
                              (x + prev.x) / 2 + (y - prev.y) * 0.13,
                              (prev.y + y) / 2 + (prev.x - x) * 0.13,
                              x,
                              y,
                            ].join(' ')}
                            style={{ animationDelay: Math.min(2, i * 0.1) + 's' }}
                          />
                        )}
                        <circle cx={x} cy={y} r={8} />
                      </g>
                    );
                  })}
                </g>
              )}
              {!focus && selectedId && <Crossings groups={groups} id={selectedId} />}
              {width > 0 &&
                groups.map((group) => (
                  <Cluster
                    key={group.name}
                    {...{
                      group,
                      focus,
                      portrait,
                      selectedId,
                      onSelect,
                      onEnterIsland: into,
                      bloomId,
                    }}
                  />
                ))}
            </g>
          </g>
        </g>
      </svg>
      {!editing &&
        hover &&
        !selectedId &&
        (!island || island === hover.node.categoryPath[0]) &&
        lookup.has(hover.node.id) && (
          <div
            className="star-peek"
            data-testid="star-tip"
            role="tooltip"
            style={{ left: hover.x, top: hover.y }}
          >
            <b>{hover.node.name}</b>
            <small>{hover.node.categoryPath.join(' / ')}</small>
            <span>{hover.node.summary}</span>
          </div>
        )}
      {tools && (
        <AtlasTools
          pick={(id) => {
            closeTools();
            onSelect(id);
          }}
          nodes={nodes.filter((n) => records[n.id]?.status !== 'hidden')}
          records={records}
          close={closeTools}
          chains={layout.chains}
          save={layout.saveChain}
          select={(c) => {
            onOverview();
            setCollection(c);
            closeTools();
          }}
          edit={() => {
            layout.begin();
            closeTools();
          }}
          enter={(n) => {
            into(n);
            closeTools();
          }}
        />
      )}
      {editing && (
        <div className="layout-controls">
          <button onClick={() => layout.finish(true)}>取消</button>
          <button onClick={layout.reset}>恢复自动布局</button>
          <button onClick={() => layout.finish()}>完成</button>
        </div>
      )}
      {chosen && !editing && (
        <button className="chain-tag" onClick={() => setCollection(null)}>
          {chosen.name} · {groups.length} ✕
        </button>
      )}
      <div className="projections">
        <button
          aria-label="星座航图"
          aria-pressed={view === 'atlas'}
          onClick={() => changeView('atlas')}
        >
          星座航图
        </button>
        <button
          aria-label="我的星系"
          aria-pressed={view === 'orbit'}
          onClick={() => changeView('orbit')}
        >
          我的星系
        </button>
      </div>
      {orbit && tracks.length > 0 && (
        <button className="track-switch" onClick={() => showFields(!showAll)}>
          {personal ? '全部领域' : '个人轨道'}
        </button>
      )}
      {island && (
        <div className="branch-strip" aria-label="星团">
          <button aria-pressed={!branch} onClick={() => selectPath('')}>
            全部星团
          </button>
          {branches.map((p) => (
            <button key={p} aria-pressed={branch === p} onClick={() => selectPath(p)}>
              {branchName(p)}
            </button>
          ))}
        </div>
      )}
      {island && (
        <div className="sector-bar">
          <button className="sky-back" data-testid="island-back" onClick={back}>
            <Icon name="back" />
            {branch ? '上层' : '全景'}
          </button>
          <b>{island}</b>
          <span>{count} 颗星</span>
          <button className="sky-back" onClick={onList} aria-label="星团列表">
            <Icon name="list" />
            {!portrait && '列表'}
          </button>
        </div>
      )}
      {(!count || !groups.length) && <div className="sky-void">没有匹配的体验，请调整筛选条件</div>}
      {!island && daily && !personal && !chosen && (
        <button className="daystar" data-testid="today-star" onClick={() => onSelect(daily.nodeId)}>
          <svg width="64" height="64" viewBox="-32 -32 64 64" aria-hidden="true">
            <Celestial state="unlit" kind={1} size={25} />
          </svg>
          <span>
            <small>{daily.label}</small>
            <strong>{daily.name}</strong>
          </span>
          <Icon name="arrow" size={19} />
        </button>
      )}
      {personal && (
        <div className="band-key">
          {pages.length > 1 ? (
            <select
              aria-label="跳到轨道组"
              value={page}
              disabled={shown >= 0}
              onChange={(e) => rotate(Number(e.target.value))}
            >
              {pages.map((set, k) => (
                <option key={k} value={k}>
                  {k + 1}/{pages.length} · {set[0]?.points[0]?.node.name}
                </option>
              ))}
            </select>
          ) : (
            <strong>从近到远</strong>
          )}
          常做或重要 · 点亮 · 想探索
        </div>
      )}
      <div className="sky-tools">
        {(
          [
            ['minus', '缩小', 1 / 1.32],
            ['plus', '放大', 1.32],
            ['target', '重置视图', 0],
          ] as const
        ).map(([icon, label, k]) => (
          <button key={icon} aria-label={label} title={label} onClick={() => zoomBy(k)}>
            <Icon name={icon} size={19} />
          </button>
        ))}
      </div>
    </div>
  );
}
