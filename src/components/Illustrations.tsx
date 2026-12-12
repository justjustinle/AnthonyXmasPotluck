import { useId } from 'react';

/**
 * Hand-drawn holiday line art, in the same hand as the pine sprig and candle:
 * thin ink strokes with burgundy, brass and pine accents. Colours come from
 * the theme variables, so everything follows light/dark mode.
 */

const ink = 'var(--ink)';
const wine = 'var(--wine)';
const brass = 'var(--brass)';
const pine = 'var(--pine)';
const paper = 'var(--paper)';
const line = { stroke: ink, strokeWidth: 1.1, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

type Art = { className?: string };

/** Small course icons for the Menu list. */
export function CourseIcon({ course, className = '' }: { course: 'mains' | 'sides' | 'desserts' | 'drinks'; className?: string }) {
  if (course === 'mains')
    return (
      <svg viewBox="0 0 34 26" className={className} aria-hidden>
        <path d="M4 20 C3 11 10 5 18 5 C25 5 30 10 29 20 Z" fill={brass} fillOpacity="0.22" {...{ stroke: ink, strokeWidth: 1, strokeLinejoin: 'round' }} />
        <path d="M24 12 L30.5 8.5" {...line} />
        <circle cx="31.3" cy="8" r="1.4" fill={paper} stroke={ink} strokeWidth="0.9" />
        <path d="M2 21.5 h30" {...line} />
      </svg>
    );
  if (course === 'sides')
    return (
      // Roast potatoes piled in a roasting dish, with a sprig of rosemary.
      <svg viewBox="0 0 34 26" className={className} aria-hidden>
        <g fill={brass} fillOpacity="0.45" stroke={ink} strokeWidth="0.9" strokeLinejoin="round">
          <path d="M6.5 15.5 C6 11.5 9 10 11.5 10.6 C14 11.2 14.6 14 13.6 15.8 Z" />
          <path d="M19.8 15.8 C19 12.5 21.5 10.4 24.2 11 C26.8 11.6 27.6 14.2 26.8 15.8 Z" />
          <path d="M12.4 15.8 C11.8 10.5 15 8 18 8.6 C21 9.2 22 12.4 20.8 15.8 Z" />
        </g>
        <path d="M14.5 11 q1.2 -.8 2.4 -.4 M22.4 12.6 q1 -.5 1.9 0" stroke={paper} strokeWidth="0.9" strokeLinecap="round" fill="none" />
        <path d="M3.5 15.5 h27 l-2 6.5 h-23 z" fill={paper} stroke={ink} strokeWidth="1" strokeLinejoin="round" />
        <path d="M2 15.5 h30" {...line} />
        <path d="M24 9.5 L30 4.5" stroke={pine} strokeWidth="0.9" strokeLinecap="round" />
        <path d="M25.5 8.2 l-.8 -1.6 M27 7 l-.8 -1.6 M28.5 5.7 l-.8 -1.5 M25.5 8.2 l1.6 .5 M27 7 l1.6 .5 M28.5 5.7 l1.5 .5" stroke={pine} strokeWidth="0.8" strokeLinecap="round" />
      </svg>
    );
  if (course === 'desserts')
    return (
      <svg viewBox="0 0 34 26" className={className} aria-hidden>
        <path d="M6 22 C6 12 10 8 17 8 C24 8 28 12 28 22 Z" fill={wine} fillOpacity="0.85" stroke={ink} strokeWidth="1" />
        <path d="M8 14 C10 10 13 8.3 17 8.3 C21 8.3 24 10 26 14 C24 15.5 23 13.5 21.5 15 C20 16.5 19 14 17 15.5 C15 17 14 14 12.5 15.3 C11 16.6 9.5 14.5 8 14 Z" fill={paper} stroke={ink} strokeWidth="0.8" />
        <path d="M17 8 C14 5 11 5.5 10 4 C12.5 3.5 15 3.5 17 8 Z M17 8 C20 5 23 5.5 24 4 C21.5 3.5 19 3.5 17 8 Z" fill={pine} />
        <circle cx="17" cy="6.5" r="1.5" fill={wine} />
        <path d="M3 23.5 h28" {...line} />
      </svg>
    );
  return (
    <svg viewBox="0 0 34 26" className={className} aria-hidden>
      <path d="M11 6 h12 c0 7 -2 10 -6 10.5 c-4 -.5 -6 -3.5 -6 -10.5 z" fill={wine} fillOpacity="0.85" />
      <path d="M9 3 h16 c0 10 -3 14.5 -8 15 c-5 -.5 -8 -5 -8 -15 z" {...line} />
      <path d="M17 18 v5 M12.5 24 h9" {...line} />
      <circle cx="24.5" cy="4" r="3.2" fill={brass} fillOpacity="0.3" stroke={brass} strokeWidth="0.8" />
    </svg>
  );
}

/** A section break: a small illustration, centred, on its own. */
export function Vignette({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex items-center justify-center ${className}`} aria-hidden>
      {children}
    </div>
  );
}

/**
 * The full Christmas spread: roast turkey on its platter with a gravy boat,
 * roast potatoes, sprouts, cranberry sauce and rosemary sprigs on the table.
 */
export function Feast({ className = '' }: Art) {
  const potato = (x: number, y: number, r = 6) => (
    <ellipse
      cx={x}
      cy={y}
      rx={r}
      ry={r * 0.78}
      fill={brass}
      fillOpacity="0.38"
      stroke={ink}
      strokeWidth="0.9"
    />
  );
  return (
    <svg viewBox="0 46 260 84" className={className} aria-hidden>
      {/* table line */}
      <path d="M6 124 H254" stroke={ink} strokeWidth="0.8" strokeLinecap="round" opacity="0.5" />

      {/* back left: dish of brussels sprouts */}
      <g transform="translate(-4 -8)">
        <path d="M18 86 h46 c-1.5 10 -10 15 -23 15 c-13 0 -21.5 -5 -23 -15 z" fill={paper} {...{ stroke: ink, strokeWidth: 1, strokeLinejoin: 'round' }} />
        {[
          [26, 83],
          [34, 80],
          [42, 82],
          [50, 79.5],
          [57, 83],
          [30, 78],
          [46, 77],
        ].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="4.2" fill={pine} fillOpacity="0.55" stroke={pine} strokeWidth="0.8" />
            <path d={`M${x - 2.2} ${y} q2.2 -2.6 4.4 0`} stroke={paper} strokeOpacity="0.7" strokeWidth="0.6" fill="none" />
          </g>
        ))}
        <path d="M18 86 h46" stroke={ink} strokeWidth="1" strokeLinecap="round" />
      </g>

      {/* back right: cranberry sauce ramekin with a spoon */}
      <g>
        <path d="M202 82 h38 c0 9 -6 14 -19 14 c-13 0 -19 -5 -19 -14 z" fill={paper} stroke={ink} strokeWidth="1" strokeLinejoin="round" />
        <ellipse cx="221" cy="82" rx="19" ry="4" fill={wine} stroke={ink} strokeWidth="1" />
        <g fill={wine} stroke={ink} strokeWidth="0.5">
          <circle cx="214" cy="79.5" r="1.6" />
          <circle cx="226" cy="79" r="1.5" />
        </g>
        <path d="M232 80 L246 62" stroke={ink} strokeWidth="1.1" strokeLinecap="round" />
        <ellipse cx="247.5" cy="60" rx="2.6" ry="3.6" transform="rotate(38 247.5 60)" fill={paper} stroke={ink} strokeWidth="0.9" />
      </g>

      {/* centre: the turkey on its platter */}
      <g transform="translate(64 30)">
        <ellipse cx="64" cy="64" rx="60" ry="8.5" {...line} fill={paper} />
        <ellipse cx="64" cy="64" rx="50" ry="5.2" {...line} strokeWidth="0.6" opacity="0.6" />
        <path d="M27 59 C22 40 40 21 66 21 C88 21 104 34 102 57 Z" fill={brass} fillOpacity="0.22" stroke={ink} strokeWidth="1.1" strokeLinejoin="round" />
        <path d="M40 34 C50 28 63 27 74 31" {...line} strokeWidth="0.8" opacity="0.7" />
        <path d="M36 45 C47 40 60 39 70 42" {...line} strokeWidth="0.8" opacity="0.5" />
        <path d="M80 31 C88 22 100 21 104 26 C106 30 98 37 88 41 C84 39 81 35 80 31 Z" fill={brass} fillOpacity="0.32" stroke={ink} strokeWidth="1.05" strokeLinejoin="round" />
        <path d="M86 42 C95 35 108 35 111 41 C112 46 102 50 92 51 C89 48 87 45 86 42 Z" fill={brass} fillOpacity="0.32" stroke={ink} strokeWidth="1.05" strokeLinejoin="round" />
        <path d="M103 25 L109 20 M110.5 42.5 L117 41" {...line} />
        <path d="M107.5 17.5 l2 1.2 l-.4 2.2 l2.3 .1 l.3 2.1" stroke={ink} strokeWidth="0.8" fill={paper} strokeLinejoin="round" />
        <path d="M116 38.4 l2.2 .9 l-.6 2.1 l2.2 .4 l0 2.1" stroke={ink} strokeWidth="0.8" fill={paper} strokeLinejoin="round" />
        {/* garnish around the bird */}
        <path d="M10 60 Q18 52 28 55" stroke={pine} strokeWidth="1" fill="none" strokeLinecap="round" />
        <path d="M14 57l-1.5-3 M17.5 55.3l-1-3.2 M21 54.4l-.2-3.3 M24.5 54.3l.6-3.2" stroke={pine} strokeWidth="0.8" strokeLinecap="round" />
        <g fill={wine}>
          <circle cx="22" cy="61" r="2.1" />
          <circle cx="26.5" cy="62.5" r="1.8" />
          <circle cx="104" cy="60.5" r="2.1" />
          <circle cx="108.5" cy="62" r="1.8" />
        </g>
      </g>

      {/* front left: gravy boat on its saucer */}
      <g>
        <ellipse cx="44" cy="121" rx="34" ry="4" fill={paper} stroke={ink} strokeWidth="1" />
        <path d="M18 104 C20 116 32 119 44 119 C58 119 66 113 70 102 L80 96 C72 96 68 98 64 100 Z" fill={paper} stroke={ink} strokeWidth="1.05" strokeLinejoin="round" />
        <path d="M20 104 C34 100 52 100 66 101" fill="none" stroke={ink} strokeWidth="0.9" />
        <path d="M21 104.3 C34 101.6 52 101.6 65 102.3 C60 104.6 30 105.6 21 104.3 Z" fill={brass} fillOpacity="0.75" />
        <path d="M18 106 C8 104 8 94 16 96" fill="none" stroke={ink} strokeWidth="1.05" strokeLinecap="round" />
        <path d="M76 98 C77 102 76.5 106 75.5 108" stroke={brass} strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
      </g>

      {/* front right: bowl of roast potatoes */}
      <g>
        <path d="M176 104 h58 c-2 12 -13 18 -29 18 c-16 0 -27 -6 -29 -18 z" fill={paper} stroke={ink} strokeWidth="1.05" strokeLinejoin="round" />
        {potato(186, 101, 6.2)}
        {potato(198, 99, 6.8)}
        {potato(211, 100.5, 6.4)}
        {potato(223, 101.5, 6)}
        {potato(192, 94.5, 5.6)}
        {potato(205, 93, 6)}
        {potato(217, 95, 5.4)}
        <path d="M176 104 h58" stroke={ink} strokeWidth="1.05" strokeLinecap="round" />
        <path d="M200 90 l-2 -4 M204 89.5 l0 -4.2 M208 90 l2 -3.8" stroke={pine} strokeWidth="0.9" strokeLinecap="round" />
      </g>

      {/* rosemary along the table */}
      <path d="M92 118 Q110 112 128 116" stroke={pine} strokeWidth="1" fill="none" strokeLinecap="round" />
      <path d="M97 116l-1-3 M102 114.6l-.6-3.2 M107 113.8l0-3.2 M112 113.6l.6-3.1 M117 114l1-3 M99 117l2.5-2 M104 115.6l2.8-1.6 M109 114.8l3-1.2 M114 114.6l3-.8" stroke={pine} strokeWidth="0.75" strokeLinecap="round" />
      <path d="M138 117 Q152 113 166 117" stroke={pine} strokeWidth="1" fill="none" strokeLinecap="round" />
      <path d="M142 115.6l-.6-3 M147 114.6l0-3.2 M152 114.3l.6-3 M157 114.6l1-2.9" stroke={pine} strokeWidth="0.75" strokeLinecap="round" />
      <g fill={wine}>
        <circle cx="130.5" cy="117.5" r="1.9" />
        <circle cx="134.5" cy="118.5" r="1.7" />
        <circle cx="132.5" cy="114.8" r="1.5" />
      </g>
    </svg>
  );
}

/** One running elf, feet at the origin, facing right, carrying a present. */
function Elf({ box, ribbon, hat }: { box: string; ribbon: string; hat: string }) {
  return (
    <g className="elf-hop">
      {/* legs swing from the hip */}
      <path className="elf-leg elf-leg-a" d="M-2 -12 L-2 -1 L1 -1" {...line} />
      <path className="elf-leg elf-leg-b" d="M2 -12 L2 -1 L5 -1" {...line} />
      {/* tunic with a brass belt */}
      <path d="M-7 -11 L-5 -23 Q0 -25 5 -23 L7 -11 Q0 -9 -7 -11 Z" fill={pine} fillOpacity="0.28" stroke={ink} strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M-6 -15 Q0 -13.5 6 -15" stroke={brass} strokeWidth="1.2" fill="none" />
      {/* head, pointy ear, rosy cheek */}
      <path d="M-5.6 -30 L-9 -32.5 L-5.2 -27.6" {...line} fill={paper} />
      <circle cx="0" cy="-29.5" r="5.4" fill={paper} stroke={ink} strokeWidth="1.1" />
      <circle cx="2.4" cy="-30.4" r="0.7" fill={ink} />
      <circle cx="2.6" cy="-27.6" r="1.2" fill={wine} fillOpacity="0.35" />
      {/* floppy hat with a bobble */}
      <path d="M-6 -32 Q0 -36 6 -32 Q5 -40 -1 -43 Q7 -44 12 -40 Q4 -42 -6 -32 Z" fill={hat} stroke={ink} strokeWidth="1" strokeLinejoin="round" />
      <path d="M-6.4 -32 Q0 -35.6 6.4 -32" stroke={ink} strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.18" />
      <circle cx="12.4" cy="-39.8" r="1.8" fill={brass} />
      {/* arm and the present */}
      <path d="M1 -21 L8 -18" {...line} />
      <rect x="6" y="-25" width="11" height="9.5" rx="0.6" fill={box} stroke={ink} strokeWidth="1" />
      <path d="M11.5 -25 V-15.5 M6 -20.2 H17" stroke={ribbon} strokeWidth="1.2" />
      <path d="M11.5 -25 Q8.5 -28.5 9.6 -25 M11.5 -25 Q14.5 -28.5 13.4 -25" stroke={ribbon} strokeWidth="1" fill="none" />
    </g>
  );
}

/**
 * Loading scene for AI waits: elves dash across the workshop floor
 * delivering presents to a growing pile.
 */
export function ElvesAtWork({ className = '' }: Art) {
  return (
    <svg viewBox="0 0 240 96" className={className} aria-hidden>
      <path d="M8 86 H232" stroke="var(--rule)" strokeWidth="1" />
      {/* the pile */}
      <g transform="translate(196 86)">
        <rect x="-16" y="-14" width="17" height="14" rx="0.6" fill={wine} fillOpacity="0.85" stroke={ink} strokeWidth="1" />
        <path d="M-7.5 -14 V0" stroke={brass} strokeWidth="1.3" />
        <rect x="2" y="-11" width="14" height="11" rx="0.6" fill={pine} fillOpacity="0.3" stroke={ink} strokeWidth="1" />
        <path d="M2 -5.5 H16 M9 -11 V0" stroke={wine} strokeWidth="1.1" />
        <g className="pile-bump">
          <rect x="-9" y="-25" width="13" height="11" rx="0.6" fill={brass} fillOpacity="0.4" stroke={ink} strokeWidth="1" />
          <path d="M-2.5 -25 V-14" stroke={wine} strokeWidth="1.1" />
          <path d="M-2.5 -25 Q-6 -29 -4.6 -25 M-2.5 -25 Q1 -29 -0.4 -25" stroke={wine} strokeWidth="1" fill="none" />
        </g>
      </g>
      {/* twinkles above the pile */}
      <g fill={brass}>
        <path className="star-twinkle" d="M214 44l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" />
        <path className="star-twinkle" style={{ animationDelay: '-1.6s' }} d="M180 50l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z" />
      </g>
      <g transform="translate(70 86)">
        <g className="elf-run">
          <Elf box={wine} ribbon={brass} hat={pine} />
        </g>
      </g>
      <g transform="translate(120 86)">
        <g className="elf-run" style={{ animationDelay: '-1.4s' }}>
          <Elf box={brass} ribbon={wine} hat={wine} />
        </g>
      </g>
    </svg>
  );
}

/*
 * The section dividers are drawn like editorial pen-and-wash illustrations:
 * fine ink lines with a slight hand wobble, colour laid in as a soft wash
 * that sits a touch off the line, and hatching for shade.
 */

const pen = { stroke: ink, strokeWidth: 0.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
const fine = { ...pen, strokeWidth: 0.45, opacity: 0.75 };

/** The wobble that makes vector lines read as drawn by hand. */
function Sketchy({ id }: { id: string }) {
  return (
    <defs>
      <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="7" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="0.55" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </defs>
  );
}

/** A watercolour wash under a shape, slightly off the line like a hand-coloured print. */
function Wash({ d, color, opacity = 0.4 }: { d: string; color: string; opacity?: number }) {
  return <path d={d} fill={color} fillOpacity={opacity} transform="translate(0.7 0.5)" />;
}

/** Parallel hatching strokes: `lines` is [x1, y1, x2, y2][] */
function Hatch({ lines, color = ink }: { lines: number[][]; color?: string }) {
  return <path d={lines.map(([a, b, c, d]) => `M${a} ${b} L${c} ${d}`).join(' ')} {...fine} stroke={color} />;
}

/** A place setting from above: fork, plate and knife, with a linen napkin tied with a ribbon and a sprig of pine. */
export function PlaceSetting({ className = '' }: Art) {
  const id = `sk-${useId()}`;
  const napkin = 'M45 31 Q60 27.5 76 28.5 L79 44 Q63 46.5 47.5 46 Z';
  return (
    <svg viewBox="0 0 150 76" className={className} aria-hidden>
      <Sketchy id={id} />
      <g filter={`url(#${id})`}>
        {/* fork */}
        <Wash d="M27 33 Q25.6 52 26.2 66 Q27.5 68 28.8 66 Q29.4 52 28 33 Z" color={brass} opacity={0.3} />
        <path d="M23.2 9 L23.4 22 Q23.6 28 27.5 30 Q31.4 28 31.6 22 L31.8 9" {...pen} />
        <path d="M26 9.5 L26.1 22.5 M29 9.5 L28.9 22.5" {...pen} strokeWidth={0.55} />
        <path d="M27 30 Q25.6 50 26.2 66 Q27.5 68.4 28.8 66 Q29.4 50 28 30" {...pen} />
        <Hatch lines={[[28.3, 40, 28.6, 44], [28.3, 46, 28.6, 50], [28.4, 52, 28.7, 56]]} />
        {/* plate: rim, gilt line, well */}
        <circle cx="75" cy="38" r="31" {...pen} />
        <circle cx="75.4" cy="38.3" r="31.4" {...fine} opacity={0.35} />
        <circle cx="75" cy="38" r="27.6" fill="none" stroke={brass} strokeWidth="0.5" strokeDasharray="0.2 1.6" strokeLinecap="round" />
        <circle cx="75" cy="38" r="22.5" {...pen} strokeWidth={0.5} opacity={0.7} />
        <Hatch
          lines={[
            [96, 50, 99.5, 47.5], [93.5, 54, 97.5, 51.5], [90, 57.5, 94.5, 55.2], [86, 60.2, 90.8, 58.4], [81.5, 62, 86.6, 60.6],
          ]}
        />
        <g transform="translate(14 0)">
        {/* sprig of pine tucked under the ribbon */}
        <path d="M54 50 Q62 38 74 24" stroke={pine} strokeWidth="0.6" fill="none" strokeLinecap="round" />
        <path
          d={Array.from({ length: 9 }, (_, i) => {
            const t = i / 9;
            const x = 54 + t * 20 - t * t * 2;
            const y = 50 - t * 26;
            return `M${x} ${y} l-3.2 -0.8 M${x} ${y} l1 -3.1`;
          }).join(' ')}
          stroke={pine}
          strokeWidth="0.45"
          strokeLinecap="round"
        />
        {/* linen napkin */}
        <Wash d={napkin} color={wine} opacity={0.32} />
        <path d={napkin} {...pen} />
        <path d="M46 35.5 Q61 32 77 33" {...pen} strokeWidth={0.45} opacity={0.6} />
        <Hatch lines={[[49, 44, 51, 39.5], [52, 44.6, 54, 40], [66, 44.8, 68, 40.2], [69, 44.4, 71, 39.8], [72, 44, 74, 39.4]]} color={wine} />
        {/* ribbon and bow */}
        <path d="M59.4 29.2 L61.2 46.2 M62 29 L63.8 46" stroke={wine} strokeWidth="0.7" fill="none" />
        <Wash d="M61 33 C55 26 48.5 27.5 50 32.5 C51.5 36.5 57 35.5 61 33 Z" color={wine} opacity={0.5} />
        <Wash d="M61 33 C67 25.5 73.5 27 72 32 C70.5 36 65 35.5 61 33 Z" color={wine} opacity={0.5} />
        <path d="M61 33 C55 26 48.5 27.5 50 32.5 C51.5 36.5 57 35.5 61 33 Z M61 33 C67 25.5 73.5 27 72 32 C70.5 36 65 35.5 61 33 Z" {...pen} stroke={wine} />
        <path d="M53 31 Q56 30 59 32.4 M69 30.6 Q66 29.8 63 32.4" stroke={wine} strokeWidth="0.4" fill="none" />
        <path d="M60 34 Q57.5 38 55.5 42.5 Q57 41.8 57.6 43.2 M62 34 Q64.5 38.5 67 42.4 Q65.4 41.9 64.8 43.4" stroke={wine} strokeWidth="0.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="61" cy="33" rx="1.6" ry="1.4" fill={wine} fillOpacity="0.6" stroke={wine} strokeWidth="0.6" />
        </g>
        {/* knife */}
        <Wash d="M122.4 9 C126.8 13 127.4 24 125.4 33 H122.4 Z" color={paper} opacity={0} />
        <path d="M122.4 9 C127.2 13 127.8 24 125.6 33 L122.6 33 Z" {...pen} />
        <path d="M123.6 13 Q125.2 20 124.6 29" {...fine} />
        <Wash d="M122.2 34 Q121.6 50 122.2 65 Q123.8 67.6 125.4 65 Q126 50 125.4 34 Z" color={brass} opacity={0.35} />
        <path d="M122.2 33 Q121.6 50 122.2 65 Q123.8 67.8 125.4 65 Q126 50 125.6 33" {...pen} />
        <path d="M121.8 36.5 H125.9" {...fine} />
        <Hatch lines={[[124.9, 42, 125.2, 46], [124.9, 49, 125.2, 53], [124.9, 56, 125.2, 60]]} />
      </g>
    </svg>
  );
}

/** One elf walking right, feet at the origin, drawn in pen and wash. `children` are drawn on top (props held in front). */
function WalkingElf({ tunic, hat, arms, children }: { tunic: string; hat: string; arms: string; children?: React.ReactNode }) {
  const body = 'M-5.6 -11 L-4.2 -22.6 Q0 -24.4 4.2 -22.6 L5.8 -11 Q2 -9 0 -10.4 Q-2 -9 -5.6 -11 Z';
  const cap = 'M-5.2 -31 Q0 -34.6 5.2 -31 Q4.4 -39 -0.6 -41.6 Q6 -43 11 -38.8 Q4 -40.8 -5.2 -31 Z';
  return (
    <g>
      {/* legs and curled shoes */}
      <path d="M-1.8 -11 Q-3 -6.5 -4.4 -2.4 M1.8 -11 Q2.6 -6.5 3.4 -2.4" {...pen} />
      <Wash d="M-7.4 -2.6 Q-4.6 -3.8 -2.6 -2.2 L-2.8 -0.6 H-7 Q-9 -0.8 -9.4 -2.8 Z" color={wine} opacity={0.5} />
      <path d="M-2.6 -2.2 Q-4.6 -3.8 -7.4 -2.6 Q-9 -2.4 -9.6 -4 Q-10 -2 -8.6 -0.8 H-2.8 Z" {...pen} />
      <Wash d="M1.6 -2.4 Q4.4 -3.6 6.4 -2.4 Q8 -2.6 8.8 -3.8 Q9 -0.8 6.6 -0.6 H1.6 Z" color={wine} opacity={0.5} />
      <path d="M1.6 -2.4 Q4.4 -3.6 6.4 -2.4 Q8 -2.6 8.8 -4 Q9.2 -0.8 6.6 -0.6 H1.6 Z" {...pen} />
      {/* tunic with a belt and a scalloped collar */}
      <Wash d={body} color={tunic} opacity={0.5} />
      <path d={body} {...pen} />
      <Hatch lines={[[3.6, -21, 5, -17], [4, -18, 5.4, -14.4], [3.4, -14, 4.6, -11.4]]} />
      <path d="M-5.2 -15 Q0 -13.8 5.2 -15" stroke={ink} strokeWidth="0.9" fill="none" opacity="0.8" />
      <Wash d="M-4.6 -23 Q-3.4 -20.6 -1.6 -22.4 Q0 -20.2 1.6 -22.4 Q3.4 -20.6 4.6 -23 Q0 -24.8 -4.6 -23 Z" color={brass} opacity={0.6} />
      <path d="M-4.6 -23 Q-3.4 -20.6 -1.6 -22.4 Q0 -20.2 1.6 -22.4 Q3.4 -20.6 4.6 -23" {...pen} strokeWidth={0.55} />
      <path d={arms} {...pen} />
      {/* head, pointed ear, a hint of a face */}
      <path d="M-4.8 -29.4 L-8.4 -31.6 L-4.6 -27" {...pen} fill={paper} />
      <circle cx="0" cy="-28.6" r="4.6" fill={paper} />
      <circle cx="0" cy="-28.6" r="4.6" {...pen} />
      <circle cx="2.1" cy="-29.4" r="0.45" fill={ink} />
      <path d="M1.4 -26.9 q0.9 0.6 1.8 0" {...pen} strokeWidth={0.45} />
      <circle cx="-0.8" cy="-27.2" r="1.1" fill={wine} fillOpacity="0.22" />
      {/* floppy hat with a bobble */}
      <Wash d={cap} color={hat} opacity={0.55} />
      <path d={cap} {...pen} fill={paper} fillOpacity={0} />
      <Hatch lines={[[1.5, -37.5, 3.5, -35], [3, -38.4, 5, -36], [-1, -35.5, 0.6, -33.4]]} />
      <path d="M-5.6 -31 Q0 -34.4 5.6 -31" stroke={brass} strokeWidth="1" strokeLinecap="round" fill="none" opacity="0.8" />
      <circle cx="11.4" cy="-38.6" r="1.5" fill={brass} fillOpacity="0.55" stroke={ink} strokeWidth="0.5" />
      {children}
    </g>
  );
}

/** Four elves getting the party ready: a lantern, the guest list scroll, a stack of presents, and the garland. */
export function ElvesParade({ className = '' }: Art) {
  const id = `sk-${useId()}`;
  const star = (x: number, y: number, r = 2.2) =>
    `M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`;
  return (
    <svg viewBox="0 16 236 64" className={className} aria-hidden>
      <Sketchy id={id} />
      <g filter={`url(#${id})`}>
        {/* a lantern */}
        <g transform="translate(26 76)">
          <WalkingElf tunic={wine} hat={wine} arms="M1 -21 Q5 -23 9 -24.6 M-1 -21 Q-4 -18 -6 -15.6">
            <path d="M9 -24.6 V-23" {...pen} strokeWidth={0.5} />
            <path d="M6.2 -23 L9 -25.4 L11.8 -23 Z" {...pen} strokeWidth={0.55} />
            <Wash d="M6.8 -23 H11.2 V-16 H6.8 Z" color={brass} opacity={0.35} />
            <path d="M6.8 -23 H11.2 V-16 H6.8 Z M9 -23 V-16" {...pen} strokeWidth={0.5} />
            <path d="M9 -20.8 Q10 -19.4 9 -18 Q8 -19.4 9 -20.8 Z" fill={brass} />
            <path d="M13.8 -21.4 l1.6 -0.6 M14 -18.6 h1.8 M13.8 -16 l1.6 0.6" stroke={brass} strokeWidth="0.5" strokeLinecap="round" />
          </WalkingElf>
        </g>
        {/* the guest list scroll */}
        <g transform="translate(80 76)">
          <WalkingElf tunic={brass} hat={pine} arms="M1 -21 Q4 -22 7 -22.6 M-1 -21 Q2 -19.6 5.4 -19">
            <path d="M6 -24.6 Q14 -25 14 -25 Q12.6 -12 19 -3.8 Q26 -3.4 33 -3.6 Q35 -2 33 -0.4 Q24 0 17 -0.2 Q8.4 -10 6 -24.6 Z" fill={paper} />
            <path d="M6 -24.6 Q14 -25 14 -25 Q12.6 -12 19 -3.8 Q26 -3.4 33 -3.6 Q35 -2 33 -0.4 Q24 0 17 -0.2 Q8.4 -10 6 -24.6 Z" {...pen} />
            <path d="M5 -26.2 Q10 -27 15.4 -26.2 Q16 -24.6 15 -24.2 Q10 -24.8 5.2 -24.4 Q4.4 -25.2 5 -26.2 Z" {...pen} strokeWidth={0.55} fill={paper} />
            <path d="M8.2 -21.4 q0.8 -0.7 1.6 0 t1.6 0 M8.8 -18 q0.8 -0.7 1.6 0 t1.6 0 M10 -14.4 q0.8 -0.7 1.6 0 t1.6 0 M12 -10.8 q0.8 -0.7 1.6 0 t1.6 0 M20.4 -2 q0.8 -0.7 1.6 0 t1.6 0 t1.6 0 t1.6 0" stroke={brass} strokeWidth="0.5" fill="none" strokeLinecap="round" />
          </WalkingElf>
        </g>
        {/* a stack of presents */}
        <g transform="translate(140 76)">
          <WalkingElf tunic={pine} hat={wine} arms="M1 -21 Q4 -19.6 6 -18.6 M-1 -21 Q2 -18 5.4 -16.4">
            <Wash d="M5 -21 H17 V-13.6 H5 Z" color={paper} opacity={0} />
            <path d="M5 -21 H17 V-13.6 H5 Z" {...pen} fill={paper} />
            <path d="M11 -21 V-13.6 M5 -17.3 H17" stroke={wine} strokeWidth="0.7" />
            <Wash d="M6 -27.4 H16 V-21 H6 Z" color={brass} opacity={0.45} />
            <path d="M6 -27.4 H16 V-21 H6 Z" {...pen} />
            <path d="M11 -27.4 V-21" stroke={wine} strokeWidth="0.7" />
            <Wash d="M7.4 -32.8 H14.6 V-27.4 H7.4 Z" color={wine} opacity={0.5} />
            <path d="M7.4 -32.8 H14.6 V-27.4 H7.4 Z" {...pen} />
            <path d="M11 -32.8 V-27.4" stroke={brass} strokeWidth="0.7" />
            <path d="M11 -32.8 Q8 -36.4 9 -32.8 M11 -32.8 Q14 -36.4 13 -32.8" stroke={wine} strokeWidth="0.6" fill="none" />
            <Hatch lines={[[15, -20, 16.4, -18], [15, -17, 16.4, -15], [14.6, -26, 15.6, -24], [13.4, -31.4, 14.2, -30]]} />
          </WalkingElf>
        </g>
        {/* hanging the garland */}
        <g transform="translate(200 76)">
          <WalkingElf tunic={pine} hat={brass} arms="M-3 -21.6 Q-5.6 -28 -7 -35 M3 -21.6 Q5.4 -29 7 -37" />
          <path d="M-31 -49 Q-19 -34 -7 -35.6 Q0 -38 7 -37.6 Q20 -36 31 -51" {...pen} strokeWidth={0.55} />
          <path
            d={[-28, -25, -22, -19, -15, -11, 11, 15, 19, 23, 27].map((x) => {
              const y = x < 0 ? -49 + ((x + 31) / 24) ** 1.6 * 13 : -37.4 - ((x - 7) / 24) ** 1.6 * 13;
              return `M${x} ${y} l-2.4 -1.6 M${x} ${y} l-0.6 2.6 M${x} ${y} l2.2 -1.8`;
            }).join(' ')}
            stroke={pine}
            strokeWidth="0.45"
            strokeLinecap="round"
          />
          <path d="M-16 -37.6 V-34.4 M15 -37.2 V-34 M-2 -37 V-34.4" stroke={ink} strokeWidth="0.35" />
          {[star(-16, -32.2), star(15, -31.8), star(-2, -32.4, 1.7)].map((d, i) => (
            <g key={i}>
              <Wash d={d} color={brass} opacity={0.6} />
              <path d={d} {...pen} strokeWidth={0.45} />
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}

/** Two brass bells tied with a burgundy bow, on a pine swag with holly and hanging stars, like an engraving. */
export function Bells({ className = '' }: Art) {
  const id = `sk-${useId()}`;
  // Points along the swag (a quadratic curve), for the needles, holly and stars.
  const at = (t: number) => {
    const u = 1 - t;
    return { x: u * u * 4 + 2 * u * t * 80 + t * t * 156, y: u * u * 12 + 2 * u * t * 30 + t * t * 12 };
  };
  const sprig = (t0: number, t1: number) =>
    Array.from({ length: 22 }, (_, i) => {
      const p = at(t0 + ((t1 - t0) * i) / 21);
      const dir = t0 < 0.5 ? 1 : -1;
      const len = 4.2 - Math.abs(i - 11) * 0.12;
      return `M${p.x} ${p.y} l${-dir * len * 0.7} ${-len * 0.75} M${p.x} ${p.y} l${-dir * len * 0.75} ${len * 0.6} M${p.x} ${p.y} l${-dir * len * 0.2} ${-len}`;
    }).join(' ');
  const bellShape = 'M-8.6 7.6 C-8.6 -1 -6.6 -9.6 0 -10.6 C6.6 -9.6 8.6 -1 8.6 7.6 C10.4 8.4 10.4 10.4 8.6 10.6 H-8.6 C-10.4 10.4 -10.4 8.4 -8.6 7.6 Z';
  const bell = (x: number, tilt: number) => (
    <g transform={`translate(${x} 37) rotate(${tilt})`}>
      <Wash d={bellShape} color={brass} opacity={0.5} />
      <path d={bellShape} {...pen} />
      <path d="M-8.6 7.6 H8.6 M-8.8 9 H8.8" {...pen} strokeWidth={0.45} />
      <path d="M-4.8 -6 Q-6.2 0 -6.2 6" stroke={paper} strokeWidth="1" strokeLinecap="round" fill="none" opacity="0.8" />
      <Hatch lines={[[3, -8.4, 4.6, -6.2], [4.6, -6, 6.2, -3.2], [5.6, -3, 7, 0], [6.2, 0, 7.6, 3.4], [6.6, 3.4, 7.8, 6.6], [2.4, -4, 3.6, 0.4], [3, 1, 4, 5.6]]} />
      <path d="M0 -10.6 V-12.6" {...pen} />
      <circle cx="0" cy="12.2" r="1.7" fill={brass} fillOpacity="0.4" stroke={ink} strokeWidth="0.6" />
    </g>
  );
  const holly = (t: number) => {
    const p = at(t);
    const leaf = (s: number) =>
      `M${p.x} ${p.y} Q${p.x + s * 2} ${p.y - 3} ${p.x + s * 3} ${p.y - 3.2} Q${p.x + s * 4} ${p.y - 5} ${p.x + s * 5.4} ${p.y - 4.6} Q${p.x + s * 6.2} ${p.y - 6.4} ${p.x + s * 8.4} ${p.y - 7.6} Q${p.x + s * 7} ${p.y - 3.4} ${p.x + s * 5.6} ${p.y - 2.6} Q${p.x + s * 4.4} ${p.y - 0.6} ${p.x + s * 3} ${p.y - 1} Q${p.x + s * 1.6} ${p.y + 0.4} ${p.x} ${p.y} Z`;
    return (
      <g key={t}>
        {[-1, 1].map((s) => (
          <g key={s}>
            <Wash d={leaf(s)} color={pine} opacity={0.5} />
            <path d={leaf(s)} {...pen} strokeWidth={0.5} />
            <path d={`M${p.x} ${p.y} Q${p.x + s * 4} ${p.y - 2.6} ${p.x + s * 7.6} ${p.y - 6.8}`} {...fine} />
          </g>
        ))}
        {[
          [-1.3, -0.6],
          [1.3, -0.6],
          [0, -2.6],
        ].map(([dx, dy], i) => (
          <circle key={i} cx={p.x + dx} cy={p.y + dy} r="1.3" fill={wine} fillOpacity="0.6" stroke={wine} strokeWidth="0.5" />
        ))}
      </g>
    );
  };
  const star = (x: number, y: number, r = 2.4) =>
    `M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`;
  const bow = 'M80 23 C73.5 15.5 65.5 17 67 22.6 C68.5 27.4 75.5 26 80 23 Z M80 23 C86.5 15.5 94.5 17 93 22.6 C91.5 27.4 84.5 26 80 23 Z';
  return (
    <svg viewBox="0 0 160 60" className={className} aria-hidden>
      <Sketchy id={id} />
      <g filter={`url(#${id})`}>
        {/* the swag: cord, then fine pine needles */}
        <path d="M4 12 Q80 30 156 12" {...pen} strokeWidth={0.5} />
        <path d={`${sprig(0.02, 0.44)} ${sprig(0.56, 0.98)}`} stroke={pine} strokeWidth="0.45" strokeLinecap="round" fill="none" />
        {holly(0.18)}
        {holly(0.82)}
        {/* hanging stars on threads */}
        {[0.08, 0.32, 0.68, 0.92].map((t, i) => {
          const p = at(t);
          const y = p.y + (i % 2 ? 9 : 13);
          const d = star(p.x, y);
          return (
            <g key={t}>
              <path d={`M${p.x} ${p.y} V${y - 2.4}`} stroke={ink} strokeWidth="0.35" />
              <Wash d={d} color={brass} opacity={0.55} />
              <path d={d} {...pen} strokeWidth={0.45} />
            </g>
          );
        })}
        {/* the bells, then the bow on top */}
        {bell(72.4, 12)}
        {bell(87.6, -12)}
        <Wash d={bow} color={wine} opacity={0.5} />
        <path d={bow} {...pen} stroke={wine} strokeWidth={0.7} />
        <path d="M70 21 Q74 20.6 78 22.6 M90 21 Q86 20.6 82 22.6" stroke={wine} strokeWidth="0.4" fill="none" />
        <path d="M79 24 Q76.6 28.4 74.4 32.6 Q76 31.8 76.6 33.4 M81 24 Q83.4 28.6 85.6 32.6 Q84 31.9 83.4 33.4" stroke={wine} strokeWidth="0.65" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="80" cy="23.2" rx="1.7" ry="1.5" fill={wine} fillOpacity="0.6" stroke={wine} strokeWidth="0.6" />
      </g>
    </svg>
  );
}
