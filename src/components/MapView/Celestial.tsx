import type { FilterStatus } from '../../core/types';

export function LightDefs() {
  return (
    <defs>
      {[
        '#ffbd65',
        '#6fe4ff',
        '#ff808a',
        '#8792a8',
        '#c699ff',
        '#8abaff',
        '#a8c4fa',
        '#b3a2ff',
        '#8de6ff',
        '#e6c4fc',
      ].map((c) => (
        <radialGradient key={c} id={'light' + c.slice(1)} color={c}>
          <stop stopColor="white" />
          <stop offset=".041" stopColor="#fff" stopOpacity=".98" />
          <stop offset=".11" stopColor="currentColor" stopOpacity=".93" />
          <stop offset=".21" stopColor="currentColor" stopOpacity=".44" />
          <stop offset=".5" stopColor="currentColor" stopOpacity=".12" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      ))}
      <radialGradient id="terminator" cx=".18" cy=".17" r=".88">
        <stop stopColor="#fff" stopOpacity=".72" />
        <stop offset=".34" stopColor="#fff" stopOpacity="0" />
        <stop offset=".64" stopColor="#151936" stopOpacity=".48" />
        <stop offset=".84" stopColor="#040921" stopOpacity=".93" />
        <stop offset="1" stopColor="#080e26" stopOpacity=".85" />
      </radialGradient>
      <linearGradient id="rings" color="#82b5e1">
        <stop stopColor="#fff" />
        <stop offset=".25" stopColor="currentColor" />
        <stop offset=".58" stopColor="white" />
        <stop offset="1" stopColor="currentColor" />
      </linearGradient>
      <clipPath id="sphere">
        <circle r="10" />
      </clipPath>
    </defs>
  );
}

function Planet({ ring, angle }: { ring: boolean; angle: number }) {
  return (
    <g transform={'rotate(' + angle + ')'}>
      {ring && (
        <ellipse
          rx="21"
          ry="4.7"
          strokeWidth="2.2"
          fill="none"
          stroke="url(#rings)"
          opacity=".75"
        />
      )}
      <circle r="10.5" fill="currentColor" opacity=".38" />
      <g clipPath="url(#sphere)">
        <circle r="10" fill="currentColor" />
        {Array.from({ length: 30 }, (_, i) => (
          <path
            key={i}
            d="M-12 -1 Q0 1.6 12 -1"
            transform={'translate(0 ' + (-10 + i * 0.69) + ')'}
            fill="none"
            stroke={i % 3 ? '#1a2548' : 'white'}
            opacity={0.09 + 0.12 * (1 + Math.sin(i * 23))}
            strokeWidth={0.3 + (i % 4) * 0.21}
          />
        ))}
        <circle r="10" fill="url(#terminator)" stroke="currentColor" strokeWidth=".52" />
      </g>
      {ring && (
        <g fill="none" stroke="url(#rings)">
          <path d="M-21 0a21 4.7 0 0 0 42 0" strokeWidth="1.75" />
          <path d="M-23 0a23 5.7 0 0 0 46 0 M-19.5 0a19.5 3.8 0 0 0 39 0" strokeWidth=".4" />
        </g>
      )}
      {!ring && (
        <g>
          <ellipse
            rx="18"
            ry="16"
            fill="none"
            stroke="currentColor"
            opacity=".4"
            strokeWidth=".32"
          />
          <circle cx="15" cy="-8.8" r="2.3" fill="currentColor" />
          <circle cx="15" cy="-8.8" r="2.3" fill="url(#terminator)" />
        </g>
      )}
    </g>
  );
}

export function Celestial({
  state,
  size,
  kind = 0,
  angle = -24,
}: {
  state: FilterStatus;
  size: number;
  kind?: number;
  angle?: number;
}) {
  const on = state === 'lit' || state === 'mastered';
  const planet = state === 'wish' || (state === 'unlit' && (kind === 1 || kind === 2));
  const tint = on
    ? '#ffbd65'
    : state === 'wish'
      ? '#6fe4ff'
      : state === 'avoid'
        ? '#ff808a'
        : state === 'hidden'
          ? '#8792a8'
          : state === 'paused'
            ? '#c699ff'
            : (['#8abaff', '#a8c4fa', '#b3a2ff', '#8de6ff', '#e6c4fc'][kind % 5] ?? '#aacfff');
  return (
    <g transform={'scale(' + size / 20 + ')'} color={tint} className={'body-' + state}>
      {planet ? (
        <>
          <circle r="29" fill={'url(#light' + tint.slice(1) + ')'} opacity=".39" />
          <Planet ring={kind !== 2 || state === 'wish'} angle={angle} />
        </>
      ) : state === 'paused' ? (
        <>
          <circle r="28" fill={'url(#light' + tint.slice(1) + ')'} opacity=".38" />
          <path fill="currentColor" d="M3 -10A10.5 10.5 0 1 0 9 6 A10 10 0 0 1 3 -10" />
          <circle cx="8" cy="-4" r="2" fill="#fef1ff" />
        </>
      ) : state === 'hidden' || state === 'avoid' ? (
        <>
          <circle
            fill="#0c1427"
            r="8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray={state === 'hidden' ? '3 3' : undefined}
          />
          {state === 'avoid' && <path d="M-8 8L8 -8" stroke="currentColor" strokeWidth="2" />}
        </>
      ) : (
        <>
          <circle r="41" fill={'url(#light' + tint.slice(1) + ')'} opacity={on ? 0.78 : 0.49} />
          <circle r="17" fill={'url(#light' + tint.slice(1) + ')'} />
          <g transform={'rotate(' + (angle + 22) * 0.34 + ')'}>
            {size > 10 && (
              <>
                <path
                  d="M-30 0H30 M0 -32V32"
                  stroke="currentColor"
                  opacity=".72"
                  strokeWidth=".25"
                />
                <path
                  d="M-16 -.5L13 .5M-.5-16L.5 18M-17 1L14 -1"
                  stroke="#e9f6ff"
                  opacity=".31"
                  strokeWidth=".32"
                />
                <g transform="rotate(30)" opacity=".66" stroke="currentColor" strokeWidth=".38">
                  <path d="M-12 0H12M0-16V16" />
                  <path transform="rotate(30)" d="M-13 0H12M0-10V10" />
                </g>
              </>
            )}
            <path
              fill="currentColor"
              opacity=".48"
              d="M0-15L.4-.4 14 0 .4 .4 0 15-.4 .4-14 0-.4-.4Z"
              transform="rotate(45)"
            />
            <path
              fill="#fff"
              d="M0-25L.57-4 2-2 4-.52 21 0 4 .52 2 2 .57 4 0 25-.57 4-2 2-4 .52-21 0-4-.52-2-2-.57-4Z"
            />
            {state === 'mastered' && (
              <path d="M-36 0H36M0-39V39" stroke="#ffe6bc" strokeWidth=".45" />
            )}
          </g>
          <circle r={size > 9 ? 2.55 : 2.15} fill="white" />
        </>
      )}
    </g>
  );
}
