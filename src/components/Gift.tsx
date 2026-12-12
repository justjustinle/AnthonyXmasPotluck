/**
 * The wrapped invitation: burgundy box, antique-gold ribbon and bow.
 * Pure SVG; all motion lives in index.css (.gift-*), keyed off the
 * `opening` class so the sequence is: bow unties -> ribbons retract ->
 * lid lifts -> warm glow -> box dissolves.
 */
export function GiftBox({ opening }: { opening: boolean }) {
  return (
    <svg
      viewBox="0 0 240 250"
      className={`gift block w-[13.5rem] overflow-visible sm:w-60 ${opening ? 'is-opening' : 'is-idle'}`}
      aria-hidden
    >
      <defs>
        <linearGradient id="gift-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9a7008" />
          <stop offset="0.45" stopColor="#c99a2e" />
          <stop offset="0.55" stopColor="#e6c878" />
          <stop offset="1" stopColor="#a87b0a" />
          <animateTransform attributeName="gradientTransform" type="translate" values="-1 0; 1 0; 1 0" dur="4.2s" repeatCount="indefinite" />
        </linearGradient>
        <linearGradient id="gift-brass-v" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a87b0a" />
          <stop offset="0.5" stopColor="#d8b25a" />
          <stop offset="1" stopColor="#9a7008" />
        </linearGradient>
        <pattern id="gift-paper" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#ffffff" strokeOpacity="0.06" strokeWidth="1" />
        </pattern>
        <radialGradient id="gift-glow">
          <stop offset="0" stopColor="#f4d58a" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#e2b04a" stopOpacity="0.35" />
          <stop offset="1" stopColor="#e2b04a" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* warm light that escapes when the lid lifts */}
      <ellipse className="gift-glow" cx="120" cy="112" rx="110" ry="86" fill="url(#gift-glow)" />

      {/* soft contact shadow */}
      <ellipse className="gift-shadow" cx="120" cy="236" rx="78" ry="5" fill="#231f20" opacity="0.12" />

      <g className="gift-body">
        <rect x="46" y="118" width="148" height="112" rx="1.5" fill="#8b1e24" />
        <rect x="46" y="118" width="148" height="112" rx="1.5" fill="url(#gift-paper)" />
        <rect x="46" y="118" width="148" height="7" fill="#000" opacity="0.14" />
        <rect className="gift-ribbon-v" x="113" y="118" width="14" height="112" fill="url(#gift-brass-v)" />
      </g>

      <g className="gift-lid">
        <rect x="38" y="94" width="164" height="28" rx="1.5" fill="#7a1a1f" />
        <rect x="38" y="94" width="164" height="28" rx="1.5" fill="url(#gift-paper)" />
        <rect x="38" y="119" width="164" height="3" fill="#000" opacity="0.12" />
        <rect className="gift-ribbon-lid" x="113" y="94" width="14" height="28" fill="url(#gift-brass-v)" />

        <g className="gift-tails">
          <path d="M117 97 L100 132 L106 129 L109 136 L121 99 Z" fill="url(#gift-brass)" />
          <path d="M123 97 L140 132 L134 129 L131 136 L119 99 Z" fill="url(#gift-brass)" />
        </g>
        <g className="gift-bow-l">
          <path
            d="M120 94 C104 76 74 70 78 88 C81 101 104 101 120 94 Z"
            fill="url(#gift-brass)"
            stroke="#8a6406"
            strokeWidth="0.6"
          />
          <path d="M118 93 C104 84 88 82 86 89" fill="none" stroke="#fff5d6" strokeOpacity="0.45" strokeWidth="0.8" />
        </g>
        <g className="gift-bow-r">
          <path
            d="M120 94 C136 76 166 70 162 88 C159 101 136 101 120 94 Z"
            fill="url(#gift-brass)"
            stroke="#8a6406"
            strokeWidth="0.6"
          />
          <path d="M122 93 C136 84 152 82 154 89" fill="none" stroke="#fff5d6" strokeOpacity="0.45" strokeWidth="0.8" />
        </g>
        <rect className="gift-knot" x="113.5" y="88" width="13" height="12" rx="3.5" fill="url(#gift-brass-v)" stroke="#8a6406" strokeWidth="0.6" />
      </g>
    </svg>
  );
}
