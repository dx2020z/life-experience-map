import { memo } from 'react';
import { rings, type View } from './arrange';
import { Celestial } from './Celestial';
const steps = Array.from({ length: 144 }, (_, i) => (i * Math.PI) / 72);
export const SkyChart = memo(function SkyChart({
  w,
  h,
  view,
  personal,
}: {
  w: number;
  h: number;
  view: View;
  personal: boolean;
}) {
  const small = w < 690,
    orbit = view === 'orbit';
  const u = w * 0.5,
    v = h * 0.47;
  const rx = personal ? w * (small ? 0.79 : 0.92) : small ? w * 0.9 : w;
  return (
    <g pointerEvents="none" transform={'translate(' + u + ' ' + v + ')'} className="chart-paper">
      <g fill="none" stroke={orbit ? '#94b6e7' : '#8cadd9'}>
        {(orbit
          ? personal
            ? rings
            : [0.235, 0.455]
          : [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84, 1.08]
        ).map((r, i) => (
          <ellipse
            key={i}
            rx={rx * r}
            ry={h * r}
            opacity={orbit ? 0.43 : 0.23}
            strokeWidth={orbit ? 0.95 : 0.7}
            strokeDasharray={orbit ? undefined : '2 7'}
          />
        ))}
        {!orbit &&
          steps.map((a, i) => (
            <path
              key={i}
              opacity={i % 6 === 0 ? 0.18 : 0.36}
              strokeWidth=".65"
              d={
                'M' +
                [w * 0.48 * Math.cos(a), h * 0.48 * Math.sin(a)] +
                'L' +
                [
                  (w * 0.48 - (i % 3 === 0 ? 10 : 4)) * Math.cos(a),
                  (h * 0.48 - (i % 3 === 0 ? 10 : 4)) * Math.sin(a),
                ] +
                (i % 6 === 0 ? 'M0 0L' + [w * 1.4 * Math.cos(a), h * 1.4 * Math.sin(a)] : '')
              }
            />
          ))}
      </g>
      {orbit ? (
        <g>
          <circle
            r={small ? 21 : 34}
            fill="#0e1930"
            opacity=".76"
            stroke="#8fa8c7"
            strokeWidth=".8"
          />
          <circle
            r={small ? 26 : 42}
            fill="none"
            stroke="#fec884"
            opacity=".65"
            strokeDasharray="1 6"
          />
          <Celestial size={small ? 21 : 35} state="lit" />
          <text className="axis-text" textAnchor="middle" y={small ? 37 : 56}>
            我
          </text>
        </g>
      ) : (
        <g opacity=".55">
          <circle r={2.3} fill="#bfdafe" />
          <circle r={8} fill="none" stroke="#8cabdd" strokeWidth=".6" />
        </g>
      )}
    </g>
  );
});
