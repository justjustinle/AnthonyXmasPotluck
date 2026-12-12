import { MapPin, Moon, Sun } from 'lucide-react';
import { forwardRef } from 'react';
import { daysUntil, dishesStillNeeded, formatEventDate } from '../lib/util';
import { usePotluck } from '../state/potluck';
import { Feast, Vignette } from './Illustrations';
import { Button } from './ui';

/** The invitation masthead: date, title, where & when, the host's note, and the two actions. */
export const Header = forwardRef<
  HTMLDivElement,
  {
    onClaim: () => void;
    onIdeas: () => void;
    guestName: string;
    onSwitchGuest: () => void;
    theme: 'light' | 'dark';
    onToggleTheme: () => void;
  }
>(function Header({ onClaim, onIdeas, guestName, onSwitchGuest, theme, onToggleTheme }, ctaRef) {
  const { event, dishes, connection, phase } = usePotluck();
  const needed = dishesStillNeeded(dishes, event);
  const days = daysUntil(event.event_date);
  const countdown =
    days > 1 ? `${days} sleeps to go` : days === 1 ? 'Tomorrow' : days === 0 ? 'Today' : 'Merry Christmas';
  const yearMatch = event.title.match(/^(.*?)\s+(\d{4})$/);
  const loading = phase === 'loading';

  return (
    <header className="relative z-10 mx-auto max-w-2xl px-6 pt-6 pb-14 text-center sm:pt-10">
      <div className="flex min-h-11 items-center justify-between gap-3 text-left text-[0.8125rem] text-ink-soft">
        <p className="min-w-0 truncate">
          {guestName && (
            <>
              Hello, <span className="text-ink">{guestName}</span>
              <button type="button" onClick={onSwitchGuest} className="ml-2 min-h-11 underline decoration-rule underline-offset-4 hover:text-wine">
                not you?
              </button>
            </>
          )}
        </p>
        <div className="flex shrink-0 items-center gap-4">
        <button
          type="button"
          onClick={onToggleTheme}
          role="switch"
          aria-checked={theme === 'dark'}
          aria-label="Dark mode"
          className="smallcaps flex min-h-11 items-center gap-1.5 !text-[0.625rem] text-ink-faint transition-colors hover:text-ink"
        >
          {theme === 'dark' ? <Sun className="size-3.5" strokeWidth={1.5} aria-hidden /> : <Moon className="size-3.5" strokeWidth={1.5} aria-hidden />}
          {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
        <p className="smallcaps flex shrink-0 items-center gap-2 !text-[0.625rem] text-ink-faint" title="Updates appear instantly">
          <span
            className={`size-1.5 rounded-full ${
              connection === 'live' ? 'bg-pine' : connection === 'connecting' ? 'bg-brass' : 'bg-wine'
            }`}
          />
          {connection === 'live' ? 'Live' : connection === 'connecting' ? 'Connecting' : 'Offline'}
        </p>
        </div>
      </div>

      <p className="smallcaps mt-10 text-brass">
        {formatEventDate(event.event_date).replace(/,? \d{4}$/, '')}
        {event.event_time && event.event_time !== 'TBC' ? ` · ${event.event_time}` : ''}
      </p>
      <p className="smallcaps mt-1.5 !text-[0.625rem] text-ink-faint">{countdown}</p>

      <h1 className="font-display mt-5 text-[3.4rem] leading-[0.92] font-medium tracking-[-0.015em] text-balance text-ink sm:text-[5rem]">
        {yearMatch ? (
          <>
            <TitleLines text={yearMatch[1]} />
            <span className="mt-2 block text-[0.55em] font-normal text-wine italic">{yearMatch[2]}</span>
          </>
        ) : (
          <TitleLines text={event.title} />
        )}
      </h1>

      <Vignette className="mx-auto mt-8 max-w-sm">
        <Feast className="h-28 w-auto max-w-[15rem]" />
      </Vignette>

      {event.venue && event.venue !== 'TBC' && (
        <div className="mx-auto mt-8 max-w-sm">
          <p className="smallcaps text-ink-faint">Where</p>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-display mt-2 inline-flex items-start gap-1.5 text-[1.35rem] leading-snug text-ink underline decoration-rule underline-offset-4 hover:text-wine"
          >
            <MapPin className="mt-1.5 size-4 shrink-0 text-wine" strokeWidth={1.5} aria-hidden />
            <span>{event.venue}</span>
          </a>
        </div>
      )}

      <div className="mx-auto mt-11 flex max-w-sm items-stretch justify-center">
        <div className="flex-1">
          <p className="font-display text-[2.6rem] leading-none text-ink tabular-nums">
            {loading ? '–' : <span key={dishes.length} className="count-pop inline-block">{dishes.length}</span>}
          </p>
          <p className="smallcaps mt-2 text-ink-faint">{dishes.length === 1 ? 'Dish claimed' : 'Dishes claimed'}</p>
        </div>
        <span className="w-px bg-rule" aria-hidden />
        <div className="flex-1">
          <p className="font-display text-[2.6rem] leading-none text-wine tabular-nums">
            {loading ? '–' : <span key={needed} className="count-pop inline-block">{needed}</span>}
          </p>
          <p className="smallcaps mt-2 text-ink-faint">Still needed</p>
        </div>
      </div>

      <div ref={ctaRef} className="mx-auto mt-11 flex max-w-sm flex-col items-center gap-3">
        <Button arrow onClick={onClaim} className="w-full font-display !text-[1.4rem] !font-medium !tracking-normal !normal-case">
          Claim a dish
        </Button>
        <Button variant="link" onClick={onIdeas} className="font-display !text-[1.3rem]">
          Need an idea?
        </Button>
      </div>
    </header>
  );
});

/** "Anthony's Xmas Potluck": everything but the last word on the first line, the last word on the second. */
function TitleLines({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  if (words.length < 2) return <>{text}</>;
  return (
    <>
      <span className="block">{words.slice(0, -1).join(' ')}</span>
      <span className="block">{words[words.length - 1]}</span>
    </>
  );
}
