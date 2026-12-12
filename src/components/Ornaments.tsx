/**
 * Line-art ornaments drawn in code: pine sprigs, holly berries and a taper
 * candle. They inherit `currentColor` for the greenery so they follow the
 * theme; berries use the wine colour and the flame uses brass.
 */

type Pt = [number, number];

function quad(p0: Pt, c: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
}
function tangent(p0: Pt, c: Pt, p1: Pt, t: number): Pt {
  const dx = 2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]);
  const dy = 2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]);
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}

/** Needles along a quadratic stem, swept back towards the base. */
function needles(p0: Pt, c: Pt, p1: Pt, count: number, maxLen: number): string {
  let d = `M${p0[0]} ${p0[1]} Q${c[0]} ${c[1]} ${p1[0]} ${p1[1]}`;
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const [x, y] = quad(p0, c, p1, t);
    const [tx, ty] = tangent(p0, c, p1, t);
    const len = maxLen * (1 - t * 0.55);
    for (const side of [1, -1]) {
      // rotate tangent by ±(180-48)° so needles sweep back along the stem
      const a = (side * (180 - 48) * Math.PI) / 180;
      const nx = tx * Math.cos(a) - ty * Math.sin(a);
      const ny = tx * Math.sin(a) + ty * Math.cos(a);
      d += ` M${x.toFixed(1)} ${y.toFixed(1)} l${(-nx * len).toFixed(1)} ${(-ny * len).toFixed(1)}`;
    }
  }
  return d;
}

const SPRIG = needles([4, 13], [30, 4], [60, 10], 13, 5.5);

/** A small horizontal pine sprig with three berries: the divider ornament. */
export function Sprig({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 20" className={className} fill="none" aria-hidden>
      <path d={SPRIG} stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
      <circle cx="10" cy="14.5" r="1.9" fill="var(--wine)" />
      <circle cx="13.6" cy="16.3" r="1.6" fill="var(--wine)" />
      <circle cx="13.2" cy="12.4" r="1.4" fill="var(--wine)" />
    </svg>
  );
}

const LEFT_BOUGH = needles([118, 104], [70, 78], [14, 96], 22, 9);
const LEFT_TWIG = needles([92, 90], [72, 64], [46, 58], 12, 6.5);
const RIGHT_BOUGH = needles([122, 104], [170, 78], [226, 96], 22, 9);
const RIGHT_TWIG = needles([148, 90], [168, 64], [194, 58], 12, 6.5);

/** Taper candle between two pine boughs: the welcome-page centrepiece. */
export function CandleGarland({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 120" className={className} fill="none" aria-hidden>
      <g stroke="var(--pine)" strokeWidth="1" strokeLinecap="round">
        <path d={LEFT_BOUGH} />
        <path d={LEFT_TWIG} />
        <path d={RIGHT_BOUGH} />
        <path d={RIGHT_TWIG} />
      </g>
      {/* candle */}
      <path d="M114 40 L114 100 L126 100 L126 40" stroke="var(--ink)" strokeWidth="1" />
      <path d="M114 40 Q120 37.5 126 40" stroke="var(--ink)" strokeWidth="1" />
      <path d="M120 38.5 L120 33" stroke="var(--ink)" strokeWidth="1" strokeLinecap="round" />
      <path
        className="flame"
        d="M120 32.5 C114.5 25 117.5 17 120 12 C122.5 17 125.5 25 120 32.5 Z"
        fill="var(--brass)"
        opacity="0.9"
      />
      <path d="M120 30 C118.2 26.5 119 22.5 120 20.5 C121 22.5 121.8 26.5 120 30 Z" fill="var(--paper)" opacity="0.65" />
      {/* holder */}
      <path d="M104 104 Q120 99 136 104 L132 108 Q120 105 108 108 Z" stroke="var(--brass)" strokeWidth="1" />
      {/* berries */}
      <g fill="var(--wine)">
        <circle cx="100" cy="104" r="3" />
        <circle cx="95" cy="108.5" r="2.5" />
        <circle cx="103.5" cy="109.5" r="2.2" />
        <circle cx="140" cy="104" r="3" />
        <circle cx="145" cy="108.5" r="2.5" />
        <circle cx="136.5" cy="109.5" r="2.2" />
      </g>
    </svg>
  );
}

/** Gentle falling gold flecks (welcome page only). Hidden under reduced motion. */
export function GoldFlecks({ count = 22 }: { count?: number }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      {Array.from({ length: count }, (_, i) => {
        const size = 1.5 + ((i * 7) % 5) * 0.5;
        return (
          <span
            key={i}
            className="fleck"
            style={
              {
                left: `${(i * 41 + 7) % 100}%`,
                width: `${size}px`,
                height: `${size}px`,
                opacity: 0.18 + ((i * 13) % 30) / 100,
                animationDuration: `${16 + ((i * 5) % 12)}s`,
                animationDelay: `${-((i * 3.3) % 20)}s`,
                '--drift': `${i % 2 ? 18 : -18}px`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
