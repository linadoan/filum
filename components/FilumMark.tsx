import { FIGURE_HEAD, FIGURE_PATHS } from './figure';

/** One half of the mark – reuse inside SVGs with viewBox "0 0 300 300". */
export function FigureHalf({ fill, transform }: { fill: string; transform?: string }) {
  return (
    <g fill={fill} transform={transform}>
      <circle cx={FIGURE_HEAD.cx} cy={FIGURE_HEAD.cy} r={FIGURE_HEAD.r} />
      {FIGURE_PATHS.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </g>
  );
}

export const LOOP_BACK = 'M8 150 A142 46 0 0 1 292 150';
export const LOOP_FRONT = 'M292 150 A142 46 0 0 1 8 150';

type Variant = 'light' | 'dark';

/**
 * The Filum logo: two figures forming a whole circle, wrapped by a thread.
 * light = on beige (dark red figures, red thread) · dark = on dark red (beige figures, petrol thread)
 * Small sizes get a thicker thread so it stays visible.
 */
export function FilumMark({ size = 32, variant = 'light', title }: { size?: number; variant?: Variant; title?: string }) {
  const fill = variant === 'light' ? '#6B0F1A' : '#EFE6D8';
  const thread = variant === 'light' ? '#A3202E' : '#1F8F80';
  const sw = size <= 64 ? 14 : 6;
  return (
    <svg
      viewBox="0 0 300 300"
      width={size}
      height={size}
      style={{ overflow: 'visible' }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path transform="rotate(-24 150 150)" d={LOOP_BACK} fill="none" stroke={thread} strokeWidth={sw} strokeLinecap="round" />
      <FigureHalf fill={fill} />
      <FigureHalf fill={fill} transform="rotate(180 150 150)" />
      <path transform="rotate(-24 150 150)" d={LOOP_FRONT} fill="none" stroke={thread} strokeWidth={sw} strokeLinecap="round" />
    </svg>
  );
}
