import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LIMITS } from '../lib/constants';
import { prefersReducedMotion } from '../lib/motion';
import { formatEventDate, guestNamed } from '../lib/util';
import type { Rsvp } from '../lib/types';
import { usePotluck } from '../state/potluck';
import { GiftBox } from './Gift';
import { GoldFlecks } from './Ornaments';
import { Button, Field, Sheet, inputClass } from './ui';

type Stage = 'wrapped' | 'opening' | 'open';

/** What the person chose on the welcome screen. */
export type WelcomeChoice =
  /** "Yes, that's me": this phone becomes the guest already on the list. */
  | { kind: 'existing'; name: string }
  /** A new guest with a name nobody else on the list has. */
  | { kind: 'new'; name: string };
const OPEN_MS = 1750;
/** How long the confetti stays on screen after the gift is tapped. */
const BURST_MS = 4200;

/**
 * First-visit welcome. It starts as a wrapped gift; tapping it unties the
 * ribbon, lifts the lid and the invitation card rises out of the box.
 * "Skip" (or reduced motion) goes straight to the card.
 */
export function Welcome({ onDone }: { onDone: (choice: WelcomeChoice) => void }) {
  const { event, phase, rsvps, dishes } = usePotluck();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  // Typed a name that's already on the guest list: ask before using it.
  const [match, setMatch] = useState<Rsvp | null>(null);
  const [step, setStep] = useState<'confirm' | 'apart'>('confirm');
  const [apart, setApart] = useState('');
  const [apartError, setApartError] = useState('');
  const ready = phase === 'ready';
  const [stage, setStage] = useState<Stage>(() => (prefersReducedMotion() ? 'open' : 'wrapped'));
  // Set when the gift is unwrapped (not on Skip): confetti, and the photo pops out.
  const [celebrate, setCelebrate] = useState(false);
  const [burst, setBurst] = useState(false);
  const burstTimer = useRef<number | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      window.clearTimeout(burstTimer.current);
    },
    [],
  );

  function unwrap() {
    if (stage !== 'wrapped') return;
    setStage('opening');
    setCelebrate(true);
    setBurst(true);
    burstTimer.current = window.setTimeout(() => setBurst(false), BURST_MS);
    timer.current = window.setTimeout(() => setStage('open'), OPEN_MS);
  }

  function skip() {
    window.clearTimeout(timer.current);
    setStage('open');
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = name.trim().replace(/\s+/g, ' ');
    if (!n) return setError('Please tell us your name.');
    if (n.length > LIMITS.name) return setError(`Keep it under ${LIMITS.name} characters.`);
    if (!ready) return;
    const existing = guestNamed(rsvps, n);
    if (!existing) return onDone({ kind: 'new', name: n });
    setMatch(existing);
    setStep('confirm');
    setApart(`${existing.name} `);
    setApartError('');
  }

  function submitApart(e: FormEvent) {
    e.preventDefault();
    const n = apart.trim().replace(/\s+/g, ' ');
    if (!n) return setApartError('Please add a name.');
    if (n.length > LIMITS.name) return setApartError(`Keep it under ${LIMITS.name} characters.`);
    if (guestNamed(rsvps, n)) return setApartError('That name is on the list too. Add a little more, like a surname or whose family you are with.');
    setMatch(null);
    onDone({ kind: 'new', name: n });
  }

  const matchDishes = match ? dishes.filter((d) => d.user_id === match.user_id).length : 0;

  const cardClass = stage === 'wrapped' ? 'reveal-wait' : stage === 'opening' ? 'reveal-in' : '';

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-paper text-ink">
      <GoldFlecks />
      {burst && <ConfettiBurst />}

      {stage !== 'open' && (
        <button
          type="button"
          onClick={skip}
          className="fixed top-4 right-5 z-30 min-h-11 text-[0.8125rem] text-ink-faint underline decoration-rule underline-offset-4 transition-colors hover:text-ink"
        >
          Skip
        </button>
      )}

      <main className="relative flex min-h-full flex-col items-center justify-center px-7 py-16">
        {stage !== 'open' && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-7">
            <p className={`gift-hint smallcaps text-brass ${stage === 'opening' ? 'is-hidden' : ''}`}>You're invited</p>
            <button
              type="button"
              onClick={unwrap}
              disabled={stage !== 'wrapped'}
              className="gift-button pointer-events-auto mt-8 cursor-pointer rounded-sm focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-8 focus-visible:outline-brass disabled:cursor-default"
              aria-label="Unwrap your invitation"
            >
              <GiftBox opening={stage === 'opening'} />
            </button>
            <p
              className={`gift-hint font-display mt-8 text-[1.35rem] text-ink-soft italic ${stage === 'opening' ? 'is-hidden' : ''}`}
              aria-hidden
            >
              Tap to unwrap
            </p>
          </div>
        )}

        <div
          className={`w-full max-w-[22rem] text-center ${cardClass}`}
          inert={stage === 'wrapped'}
          aria-hidden={stage === 'wrapped'}
        >
          <p className="smallcaps text-brass">
            {formatEventDate(event.event_date).replace(/ \d{4}$/, '')}
            {event.event_time && event.event_time !== 'TBC' ? ` · ${event.event_time}` : ''}
          </p>
          {event.venue && event.venue !== 'TBC' && (
            <p className="mt-2 text-[0.8125rem] text-ink-soft">{event.venue}</p>
          )}

          <HostPhoto celebrate={celebrate} />

          <h1 className="font-display mt-6 text-[4.25rem] leading-[0.9] font-medium tracking-[-0.01em]">Welcome</h1>
          <p className="font-display mt-3 text-[1.55rem] leading-snug text-balance text-ink-soft italic">
            {/^\S+['’]s\s/.test(event.title) ? 'to' : 'to the'} {event.title.replace(/^the\s+/i, '')}
          </p>

          <form onSubmit={submit} noValidate className="mt-14 text-left">
            <label htmlFor="welcome-name" className="smallcaps text-ink-soft">
              What's your name?
            </label>
            <input
              ref={inputRef}
              id="welcome-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              maxLength={LIMITS.name}
              autoComplete="given-name"
              autoCapitalize="words"
              enterKeyHint="go"
              aria-invalid={!!error}
              aria-describedby={error ? 'welcome-error' : undefined}
              className={`${inputClass} font-display mt-1 !text-[1.6rem]`}
            />
            {error && (
              <p id="welcome-error" role="alert" className="mt-3 text-sm text-wine">
                {error}
              </p>
            )}
            <Button type="submit" arrow={ready} disabled={!ready} className="mt-10 w-full">
              {ready ? 'Join the feast' : 'Setting the table…'}
            </Button>
          </form>
        </div>
      </main>

      <Sheet
        open={!!match}
        onClose={() => setMatch(null)}
        kicker="The guest list"
        title={step === 'confirm' ? 'Is this you?' : 'Tell us apart'}
      >
        {step === 'confirm' ? (
          <div className="pt-2">
            <p className="font-display text-[1.6rem] leading-tight text-ink">{match?.name}</p>
            <p className="mt-1 text-[0.9375rem] text-ink-soft">
              {matchDishes === 0 ? 'No dishes yet' : `${matchDishes} ${matchDishes === 1 ? 'dish' : 'dishes'}`}
            </p>
            <Button className="mt-8 w-full" onClick={() => match && onDone({ kind: 'existing', name: match.name })}>
              Yes, that's me
            </Button>
            <Button variant="secondary" className="mt-3 w-full" onClick={() => setStep('apart')}>
              No, I'm someone else
            </Button>
          </div>
        ) : (
          <form onSubmit={submitApart} noValidate className="pt-2">
            <p className="font-display mb-6 text-[1.2rem] leading-snug text-ink-soft italic">
              There's already a {match?.name} on the list. Add something so everyone can tell you apart, like "
              {match?.name} (Hai's side)".
            </p>
            <Field label="Your name" htmlFor="welcome-apart" error={apartError} count={apart.length} max={LIMITS.name}>
              <input
                id="welcome-apart"
                className={`${inputClass} font-display !text-[1.4rem]`}
                value={apart}
                onChange={(e) => {
                  setApart(e.target.value);
                  if (apartError) setApartError('');
                }}
                maxLength={LIMITS.name}
                autoComplete="off"
                autoFocus
                aria-invalid={!!apartError}
              />
            </Field>
            <Button type="submit" arrow className="w-full">
              Join the feast
            </Button>
          </form>
        )}
      </Sheet>
    </div>
  );
}

/** Deterministic pseudo-random, so the burst looks scattered but renders the same each time. */
function rand(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

type Piece = 'snow' | 'star' | 'bauble-red' | 'bauble-green' | 'bauble-gold' | 'holly' | 'tinsel';
const PIECES: Piece[] = ['snow', 'bauble-red', 'star', 'tinsel', 'snow', 'bauble-green', 'holly', 'bauble-gold', 'snow', 'tinsel'];
const TINSEL = ['#c8323a', '#2f6b4a', '#d4a93a'];
const SNOWFLAKES = ['❄', '❅', '❆'];

const BURST = Array.from({ length: 70 }, (_, i) => {
  // Mostly upwards, fanning out to the sides, like it's popping out of the box.
  const angle = (-90 + (rand(i, 1) - 0.5) * 150) * (Math.PI / 180);
  const dist = 140 + rand(i, 2) * 260;
  return {
    dx: Math.cos(angle) * dist,
    dy: Math.sin(angle) * dist - 40,
    fall: 260 + rand(i, 3) * 320,
    rot: (rand(i, 4) - 0.5) * 1080,
    delay: 900 + rand(i, 5) * 260,
    dur: 2400 + rand(i, 6) * 1400,
    kind: PIECES[i % PIECES.length],
    size: 8 + rand(i, 7) * 8,
    colour: TINSEL[i % TINSEL.length],
    flake: SNOWFLAKES[i % SNOWFLAKES.length],
  };
});

const SNOWFALL = Array.from({ length: 34 }, (_, i) => ({
  left: rand(i, 11) * 100,
  size: 10 + rand(i, 12) * 12,
  delay: 1600 + rand(i, 13) * 3600,
  dur: 5200 + rand(i, 14) * 3600,
  drift: (rand(i, 15) - 0.5) * 80,
  flake: SNOWFLAKES[i % SNOWFLAKES.length],
}));

function HollyLeaf({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 32 24" width={size * 1.4} height={size} aria-hidden>
      <path d="M2 14 C6 12 6 8 9 8 C9 11 12 12 14 10 C15 13 18 14 20 12 C20 15 24 16 26 13 C27 16 29 17 31 17 C25 20 12 21 2 14 Z" fill="#2f6b4a" stroke="#1f4a33" strokeWidth="0.8" />
      <circle cx="9" cy="16" r="3.2" fill="#c8323a" />
      <circle cx="13.5" cy="18" r="2.8" fill="#b02a31" />
      <circle cx="8.2" cy="15.2" r="0.9" fill="#fff" opacity="0.7" />
    </svg>
  );
}

/** Snowflakes, baubles, gold stars, holly and tinsel bursting out of the gift, then a light snowfall. */
function ConfettiBurst() {
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden>
      <div className="confetti-flash" />
      {BURST.map((c, i) => (
        <span
          key={i}
          className={`confetti xmas-${c.kind.split('-')[0]} ${c.kind}`}
          style={
            {
              '--dx': `${c.dx.toFixed(0)}px`,
              '--dy': `${c.dy.toFixed(0)}px`,
              '--fall': `${c.fall.toFixed(0)}px`,
              '--rot': `${c.rot.toFixed(0)}deg`,
              '--c': c.colour,
              '--s': `${c.size.toFixed(1)}px`,
              animationDelay: `${c.delay.toFixed(0)}ms`,
              animationDuration: `${c.dur.toFixed(0)}ms`,
            } as React.CSSProperties
          }
        >
          {c.kind === 'snow' ? c.flake : c.kind === 'star' ? '★' : c.kind === 'holly' ? <HollyLeaf size={c.size} /> : null}
        </span>
      ))}
      {SNOWFALL.map((f, i) => (
        <span
          key={`s${i}`}
          className="snowfall"
          style={
            {
              left: `${f.left.toFixed(1)}%`,
              fontSize: `${f.size.toFixed(0)}px`,
              '--drift': `${f.drift.toFixed(0)}px`,
              animationDelay: `${f.delay.toFixed(0)}ms`,
              animationDuration: `${f.dur.toFixed(0)}ms`,
            } as React.CSSProperties
          }
        >
          {f.flake}
        </span>
      ))}
    </div>
  );
}

const SPARKLES = [
  { top: '-7%', left: '-8%', size: 24, delay: 0, kind: 'star' },
  { top: '12%', left: '101%', size: 18, delay: 260, kind: 'snow' },
  { top: '-10%', left: '82%', size: 14, delay: 520, kind: 'star' },
  { top: '62%', left: '-11%', size: 17, delay: 380, kind: 'snow' },
  { top: '84%', left: '98%', size: 22, delay: 140, kind: 'star' },
  { top: '40%', left: '106%', size: 11, delay: 640, kind: 'star' },
];

const BULBS = ['#c8323a', '#d4a93a', '#2f6b4a', '#3b6fb6', '#c8323a', '#d4a93a', '#2f6b4a', '#3b6fb6', '#c8323a'];

/** A string of fairy lights draped over the top of the Polaroid, twinkling in turn. */
function FairyLights() {
  const points = BULBS.map((_, i) => {
    const x = 6 + (i * 188) / (BULBS.length - 1);
    // Two gentle swags.
    const t = (x - 6) / 188;
    const y = 6 + Math.abs(Math.sin(t * Math.PI * 2)) * 12;
    return { x, y };
  });
  return (
    <svg viewBox="0 0 200 34" className="fairy-lights pointer-events-none absolute -top-4 left-[-4%] z-10 w-[108%]" aria-hidden>
      <path d="M2 6 Q 52 34 102 6 Q 152 34 198 6" fill="none" stroke="#2c3a2f" strokeWidth="1.1" />
      {points.map((p, i) => (
        <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
          <rect x="-1.6" y="-1" width="3.2" height="3" rx="0.6" fill="#3a3a32" />
          <ellipse
            className="bulb"
            cx="0"
            cy="6"
            rx="2.9"
            ry="4.4"
            fill={BULBS[i]}
            style={{ animationDelay: `${2000 + (i % 3) * 420}ms`, color: BULBS[i] }}
          />
        </g>
      ))}
    </svg>
  );
}

/** The host's photo as a Polaroid. When the gift is unwrapped it pops out, the fairy lights come on and it sparkles. */
function HostPhoto({ celebrate }: { celebrate: boolean }) {
  return (
    <div className={`relative mx-auto mt-9 w-full max-w-[16.5rem] ${celebrate ? 'photo-pop' : ''}`}>
      {celebrate && <div className="photo-halo" aria-hidden />}
      <div className={`photo-sway ${celebrate ? 'is-swaying' : ''}`}>
        <figure className="relative -rotate-2 bg-white p-2.5 pb-1 shadow-[0_14px_34px_-14px_rgba(33,29,25,0.55)] ring-1 ring-black/5">
          <FairyLights />
          <div className="photo-shine relative overflow-hidden">
            <img
              src="/welcome-photo.webp"
              alt="Anthony smiling in a Santa hat on a tinsel-wrapped straw hat"
              width={640}
              height={640}
              className="block aspect-square w-full object-cover"
            />
          </div>
          <figcaption className="signoff py-1.5 text-center text-[1.6rem] leading-tight !text-[#231f20]">
            Your host, Anthony
          </figcaption>
          <div className="absolute -right-4 -bottom-3 rotate-12" aria-hidden>
            <HollyLeaf size={26} />
          </div>
        </figure>
      </div>
      {celebrate &&
        SPARKLES.map((sp, i) =>
          sp.kind === 'snow' ? (
            <span
              key={i}
              className="photo-sparkle photo-snow absolute leading-none"
              style={{ top: sp.top, left: sp.left, fontSize: sp.size, animationDelay: `${1700 + sp.delay}ms, ${2600 + sp.delay}ms` }}
              aria-hidden
            >
              ❄
            </span>
          ) : (
            <svg
              key={i}
              viewBox="0 0 24 24"
              className="photo-sparkle absolute"
              style={{ top: sp.top, left: sp.left, width: sp.size, height: sp.size, animationDelay: `${1700 + sp.delay}ms, ${2600 + sp.delay}ms` }}
              aria-hidden
            >
              <path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill="var(--brass)" />
            </svg>
          ),
        )}
    </div>
  );
}
