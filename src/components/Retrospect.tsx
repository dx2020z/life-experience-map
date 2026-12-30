import { useEffect, useMemo, useState } from 'react';
import type { ExperienceNode, UserRecord } from '../core/types';
import { chronicle, type Moment } from './memories';
import { FEELING_META, STATUS_META } from '../state/uiStore';
import { Celestial } from './MapView/Celestial';
function Flight({ moments, pick }: { moments: Moment[]; pick: (id: string) => void }) {
  const [tick, seek] = useState(0);
  const [running, toggle] = useState(false);
  const i = Math.min(tick, moments.length - 1);
  const now = moments[i];
  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(() => {
      if (i < moments.length - 1) seek(i + 1);
      else toggle(false);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [running, i, moments.length]);
  if (!now) return <p>还没有带日期的经历。打开一颗已点亮的星，选「记一次经历」就能开始回放。</p>;
  const count = Math.min(15, moments.length);
  const start = Math.max(0, Math.min(i - 7, moments.length - count));
  const section = moments.slice(start, start + count);
  const points = section.map((m, k) => ({
    x: 25 + (350 * (k + 0.5)) / count,
    y: 89 + Math.sin((k + start) * 1.53) * 40 + Math.sin((k + start) * 0.66) * 20,
    m,
  }));
  return (
    <>
      <div className="sky-film">
        <svg viewBox="0 0 400 175" aria-label="经历时间线">
          <polyline
            fill="none"
            stroke="#b6d2ff55"
            strokeDasharray="3 5"
            points={points.map((p) => p.x + ',' + p.y).join(' ')}
          />
          <polyline
            fill="none"
            stroke="#ffd28b"
            strokeWidth="1.2"
            points={points
              .slice(0, i - start + 1)
              .map((p) => p.x + ',' + p.y)
              .join(' ')}
          />
          {points.map(({ x, y, m }, k) => (
            <g
              transform={'translate(' + x + ' ' + y + ')'}
              key={k}
              onClick={() => {
                toggle(false);
                seek(start + k);
              }}
            >
              <title>{m.date + ' · ' + m.node.name}</title>
              <circle r={12} fill="transparent" />
              <Celestial
                state={start + k <= i ? 'lit' : 'unlit'}
                size={start + k === i ? 23 : start + k < i ? 8 : 5}
              />
            </g>
          ))}
        </svg>
        <div className="paper-line">
          <time>{now.date}</time>
          <span>
            {i + 1} / {moments.length}
          </span>
        </div>
        <button className="film-title" onClick={() => pick(now.node.id)}>
          {now.node.name} ↗
        </button>
        <p>
          {now.feeling && FEELING_META[now.feeling] + ' · '}
          {now.story || (now.legacy ? '来自已记录的体验日期' : '已记录这次经历')}
        </p>
      </div>
      <div className="paper-line film-control">
        <button
          className="btn"
          disabled={moments.length <= 1}
          onClick={() => {
            if (!running && i === moments.length - 1) seek(0);
            toggle(!running);
          }}
        >
          {running ? '暂停' : '播放'}
        </button>
        <input
          aria-label="回放位置"
          type="range"
          min={0}
          max={moments.length - 1}
          value={i}
          onChange={(e) => {
            toggle(false);
            seek(+e.target.value);
          }}
        />
      </div>
    </>
  );
}
export function Retrospect({
  nodes,
  records,
  pick,
}: {
  nodes: ExperienceNode[];
  records: Record<string, UserRecord>;
  pick: (id: string) => void;
}) {
  const [year, setYear] = useState('');
  const [wish, show] = useState(false);
  const { events, wishes, transitions, undated } = useMemo(
    () => chronicle(nodes, records),
    [nodes, records],
  );
  const years = [...new Set(events.map((e) => e.date.slice(0, 4)))].reverse();
  const moments = events.filter((e) => e.date.startsWith(year));
  const names = new Set(moments.map((m) => m.node.id));
  const areas = new Set(moments.map((m) => m.node.categoryPath[0]));
  return (
    <section>
      <div className="paper-tabs">
        <button aria-pressed={!wish} onClick={() => show(false)}>
          经历回放
        </button>
        <button aria-pressed={wish} onClick={() => show(true)}>
          愿望变化
        </button>
      </div>
      {wish ? (
        <>
          <h3>还想出发吗？</h3>
          <p>从最早许下的愿望开始。打开体验可以重新选择状态或补充原因。</p>
          {!wishes.length && <p>还没有标记「想探索」的体验。</p>}
          {wishes.map(({ node, since }) => (
            <button className="wish-line" key={node.id} onClick={() => pick(node.id)}>
              {node.name}
              <small>{since ? since + ' 起' : '起始时间未知'} ↗</small>
            </button>
          ))}
          <h3>心意的变化</h3>
          {!transitions.length && <p>从新版开始记录愿望的变化。</p>}
          {transitions.map(({ name, at, status }, i) => (
            <p className="mind-change" key={i}>
              {at} · {name} · {STATUS_META[status].label}
            </p>
          ))}
        </>
      ) : (
        <>
          <div className="paper-line">
            <label htmlFor="year">年度回顾</label>
            <select id="year" value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">全部年份</option>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </div>
          <p>
            {moments.length} 次经历 · {names.size} 种体验 · {areas.size} 个领域
          </p>
          <Flight moments={moments} key={year} pick={pick} />
          <p>按体验日期排序。同一天的多次经历分别保留，旧日期与经历同日只统计经历。</p>
          {!year && undated.length > 0 && (
            <>
              <h3>还没写下日期 · {undated.length}</h3>
              <div className="small-choices">
                {undated.map((n) => (
                  <button key={n.id} onClick={() => pick(n.id)}>
                    {n.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
