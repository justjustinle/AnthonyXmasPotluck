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
  const timer = useRef<number | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function unwrap() {
    if (stage !== 'wrapped') return;
    setStage('opening');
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
          <p className="smallcaps text-brass">Christmas Day · {formatEventDate(event.event_date).replace(/ \d{4}$/, '')}</p>

          <img
            src="/welcome-photo.webp"
            alt="Anthony in a Santa hat on a tinsel-wrapped straw hat, next to the Christmas tree"
            width={720}
            height={720}
            className="mx-auto mt-7 aspect-square w-full max-w-[17rem] rounded-sm object-cover shadow-[0_10px_30px_-12px_rgba(33,29,25,0.45)] ring-1 ring-rule"
          />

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
              placeholder="E.g. Vivien"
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
