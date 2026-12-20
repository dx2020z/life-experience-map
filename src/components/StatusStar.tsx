import type { NodeStatus } from '../core/types';

/**
 * 状态星体样张（就地教学）：在筛选/详情的状态 chip 里直接画出这颗星长什么样，
 * 与星图上的星形一一对应（不另做图例面板）。
 * 造型规则：同一线宽、单色、无渐变高光；靠「芒/环/月牙/红色缺口」区分状态。
 */
const C: Record<string, { light: string; core: string }> = {
  unlit: { light: '#7f96c8', core: '#9fb4e0' },
  wish: { light: '#7fd4ff', core: '#b8ecff' },
  lit: { light: '#ffd27a', core: '#fff0c4' },
  mastered: { light: '#ffe3a3', core: '#ffffff' },
  avoid: { light: '#ff7b7b', core: '#ff9c9c' },
  paused: { light: '#b39ddb', core: '#d5c7ef' },
  hidden: { light: '#8895b3', core: '#8895b3' },
};

const FALLBACK = { light: '#7f96c8', core: '#9fb4e0' };

/** 四芒星（十字衍射芒）路径：long 长芒，waist 腰部宽度 */
function starPath(long: number, waist: number): string {
  return `M0 ${-long} L${waist} ${-waist} L${long} 0 L${waist} ${waist} L0 ${long} L${-waist} ${waist} L${-long} 0 L${-waist} ${-waist} Z`;
}

export function StatusStar({ status, size = 16 }: { status: NodeStatus | 'unlit'; size?: number }) {
  const col = C[status] ?? FALLBACK;
  return (
    <svg
      width={size}
      height={size}
      viewBox="-10 -10 20 20"
      aria-hidden="true"
      style={{ flex: 'none', display: 'block' }}
    >
      {status === 'unlit' && (
        <>
          <circle r={6.4} fill={col.light} opacity={0.14} />
          <path d="M-5.2 0 L5.2 0 M0 -5.2 L0 5.2" stroke={col.light} strokeWidth={0.9} opacity={0.75} />
          <circle r={2.1} fill={col.light} />
        </>
      )}
      {status === 'wish' && (
        <>
          <ellipse rx={7} ry={2.4} fill="none" stroke={col.light} strokeWidth={1.05} transform="rotate(-22)" opacity={0.8} />
          <circle r={3.5} fill={col.light} />
          <path d="M-6.5 0 A6.5 2.2 0 0 0 6.5 0" fill="none" stroke={col.light} strokeWidth={1.3} transform="rotate(-22)" />
        </>
      )}
      {status === 'lit' && (
        <>
          <circle r={7.5} fill={col.light} opacity={0.16} />
          <path d={starPath(8.2, 1.5)} fill={col.light} />
          <circle r={2.2} fill={col.core} />
        </>
      )}
      {status === 'mastered' && (
        <>
          <circle r={8.6} fill={col.light} opacity={0.2} />
          <path d={starPath(6.2, 1.2)} fill={col.light} transform="rotate(45)" opacity={0.7} />
          <path d={starPath(8.8, 1.8)} fill={col.light} />
          <circle r={2.4} fill={col.core} />
        </>
      )}
      {status === 'avoid' && (
        <>
          <circle r={5} fill="none" stroke={col.light} strokeWidth={1.25} />
          <path d="M-4.2 -4.2 L4.2 4.2" stroke={col.light} strokeWidth={1.4} strokeLinecap="round" />
        </>
      )}
      {status === 'paused' && (
        <>
          <path d="M4.5 -7.4 A8 8 0 1 0 4.5 7.4 A6.3 6.3 0 1 1 4.5 -7.4 Z" fill={col.light} />
          <circle cx={-6} cy={2.4} r={1.5} fill={col.light} opacity={0.8} />
        </>
      )}
      {status === 'hidden' && (
        <>
          <circle r={5.2} fill="none" stroke={col.light} strokeWidth={1.1} strokeDasharray="1.8 1.8" />
          <circle r={1.4} fill={col.light} opacity={0.7} />
        </>
      )}
    </svg>
  );
}

export type { NodeStatus };

/** 品牌/装饰用的四芒星（与 favicon 一致） */
export function SparkStar({ size = 14, color = '#ffd27a' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="-10 -10 20 20" aria-hidden="true" style={{ flex: 'none', display: 'block' }}>
      <path d={starPath(8.5, 1.8)} fill={color} />
    </svg>
  );
}
