const paths = {
  plus: 'M12 4v16M4 12h16',
  minus: 'M4 12h16',
  x: 'M5 5l14 14M5 19 19 5',
  target: 'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15.5 15.5 21 21',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
  filter:
    'M3 7h9m5 0h4M3 17h4m5 0h9M12 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M7 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  settings:
    'M9 4l1-2h4l1 2 2 1 2 .1 2 3.5-1 2v2.7l1 2-2 3.5-2 .2-2 1-1 2h-4l-1-2-2-1-2-.2-2-3.5 1-2v-2.7l-1-2 2-3.5L7 5zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  bridge: 'M2 16h20M5 20V6m14 14V6M2 11l3-3C8 17 16 17 19 8l3 3M9 13v3m6-3v3',
  recommend: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z',
  map: 'M5 15l4-8 8 3 2 7-9 2M11 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0M7 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0M21 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  back: 'M20 12H4m6-6-6 6 6 6',
  spark: 'M12 1C11 10 10 11 2 12C10 13 11 14 12 23C13 14 14 13 22 12C14 11 13 10 12 1Z',
  check: 'm4 12 5 5L20 6',
};
export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={name === 'spark' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Brand() {
  return (
    <div className="atlas-brand">
      <svg width="46" height="46" viewBox="0 0 52 52" aria-hidden="true">
        <g transform="translate(26 26)" fill="none" stroke="currentColor" strokeWidth="1.1">
          <ellipse rx="24" ry="8" transform="rotate(-37)" />
          <circle r="17" strokeDasharray="32 7 48 20" />
          <path fill="currentColor" d="M0-20Q1-1 14 0Q1 1 0 20Q-1 1-14 0Q-1-1 0-20Z" />
          <circle cx="10" cy="-14" r="2.2" fill="currentColor" />
        </g>
      </svg>
      <span>人生体验星图</span>
    </div>
  );
}
