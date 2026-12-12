import { useEffect, useState, type FormEvent } from 'react';
import { CATEGORIES, LIMITS } from '../lib/constants';
import type { CategoryId, Dish, Removed, Rsvp } from '../lib/types';
import { copyText, friendlyError, targetsOf, whatsappLink, whatsappSummary } from '../lib/util';
import { usePotluck } from '../state/potluck';
import { useToast } from '../state/toasts';
import { Button, Field, Sheet, inputClass } from './ui';

const linkClass =
  'min-h-11 text-[0.9375rem] text-ink underline decoration-rule underline-offset-[6px] transition-colors hover:text-wine hover:decoration-wine';

/** A quiet host strip: a hairline frame and a row of text actions. */
export function HostBar({
  onEditEvent,
  onTargets,
  onRemoved,
}: {
  onEditEvent: () => void;
  onTargets: () => void;
  onRemoved: () => void;
}) {
  const { event, dishes, rsvps, leaveHost } = usePotluck();
  const toast = useToast();
  const summary = () => whatsappSummary(event, dishes, rsvps);

  return (
    <section className="border-y border-brass/60 py-5">
      <div className="flex items-baseline justify-between gap-4">
        <p className="smallcaps text-brass">Host mode</p>
        <button
          type="button"
          onClick={async () => {
            await leaveHost().catch((e) => toast.error(friendlyError(e)));
            toast.info('You left host mode on this device.');
          }}
          className="min-h-11 text-[0.8125rem] text-ink-faint underline decoration-rule underline-offset-4 hover:text-ink"
        >
          Leave
        </button>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-6">
        <button type="button" className={linkClass} onClick={onEditEvent}>
          Event details
        </button>
        <button type="button" className={linkClass} onClick={onTargets}>
          Course targets
        </button>
        <button type="button" className={linkClass} onClick={onRemoved}>
          Recently removed
        </button>
        <button
          type="button"
          className={linkClass}
          onClick={async () => {
            if (await copyText(summary())) toast.success('Summary copied for WhatsApp.');
            else toast.error("Couldn't copy. Try sending it instead.");
          }}
        >
          Copy summary
        </button>
        <a className={linkClass + ' inline-flex items-center'} href={whatsappLink(summary())} target="_blank" rel="noopener noreferrer">
          Send summary to WhatsApp
        </a>
      </div>
    </section>
  );
}

export function HostPinDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { verifyHostPin, mode } = usePotluck();
  const toast = useToast();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setPin('');
      setError('');
      setBusy(false);
    }
  }, [open]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!pin.trim()) return setError('Enter the host PIN.');
    setBusy(true);
    setError('');
    try {
      const ok = await verifyHostPin(pin.trim());
      if (ok) {
        toast.success('Host mode unlocked.');
        onClose();
      } else {
        setError("That PIN didn't match.");
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} kicker="For the host" title="Host access">
      <form onSubmit={submit} noValidate className="pt-2">
        {mode === 'demo' && (
          <p className="font-display mb-6 text-[1.1rem] text-ink-soft italic">Demo mode: any 4–8 digit PIN will do.</p>
        )}
        <Field label="PIN" htmlFor="host-pin" error={error}>
          <input
            id="host-pin"
            className={`${inputClass} tracking-[0.5em]`}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            type="password"
            maxLength={32}
            autoFocus
          />
        </Field>
        <Button type="submit" arrow className="w-full" disabled={busy}>
          {busy ? 'Checking' : 'Unlock'}
        </Button>
      </form>
    </Sheet>
  );
}

export function EventEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { event, updateEvent } = usePotluck();
  const toast = useToast();
  const [form, setForm] = useState({ title: '', event_time: '', venue: '', host_note: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm({ title: event.title, event_time: event.event_time, venue: event.venue, host_note: event.host_note });
      setError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const patch = {
      title: form.title.trim(),
      event_time: form.event_time.trim() || 'TBC',
      venue: form.venue.trim() || 'TBC',
      host_note: form.host_note.trim(),
    };
    if (!patch.title) return setError('The event needs a title.');
    onClose();
    if (await updateEvent(patch)) toast.success('Saved for everyone.');
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Sheet open={open} onClose={onClose} kicker="Host" title="Event details">
      <form onSubmit={submit} noValidate className="pt-2">
        <Field label="Title" htmlFor="ev-title" error={error} count={form.title.length} max={LIMITS.title}>
          <input id="ev-title" className={`${inputClass} font-display !text-[1.4rem]`} value={form.title} onChange={set('title')} maxLength={LIMITS.title} />
        </Field>
        <Field label="Time" htmlFor="ev-time" count={form.event_time.length} max={LIMITS.time}>
          <input id="ev-time" className={inputClass} value={form.event_time} onChange={set('event_time')} maxLength={LIMITS.time} placeholder="E.g. 5pm till late" />
        </Field>
        <Field label="Venue" htmlFor="ev-venue" count={form.venue.length} max={LIMITS.venue}>
          <input id="ev-venue" className={inputClass} value={form.venue} onChange={set('venue')} maxLength={LIMITS.venue} placeholder="E.g. Grandma's house" />
        </Field>
        <Field label="Welcome note" htmlFor="ev-note" count={form.host_note.length} max={LIMITS.hostNote}>
          <textarea
            id="ev-note"
            className={`${inputClass} min-h-20 resize-none`}
            value={form.host_note}
            onChange={set('host_note')}
            maxLength={LIMITS.hostNote}
            rows={2}
          />
        </Field>
        <Button type="submit" arrow className="w-full">
          Save for everyone
        </Button>
      </form>
    </Sheet>
  );
}

export function TargetsEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { event, updateEvent } = usePotluck();
  const toast = useToast();
  const [targets, setTargets] = useState<Record<CategoryId, number>>(targetsOf(event));

  useEffect(() => {
    if (open) setTargets(targetsOf(event));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const bump = (id: CategoryId, d: number) => setTargets((t) => ({ ...t, [id]: Math.max(0, Math.min(30, t[id] + d)) }));

  return (
    <Sheet open={open} onClose={onClose} kicker="Host" title="Course targets">
      <ul className="mb-8 divide-y divide-rule border-y border-rule">
        {CATEGORIES.map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-2">
            <span className="font-display w-7 text-brass">{c.numeral}.</span>
            <span className="font-display flex-1 text-[1.25rem] text-ink">{c.label}</span>
            <button type="button" onClick={() => bump(c.id, -1)} className="grid size-11 place-items-center text-xl text-ink-soft hover:text-wine" aria-label={`Fewer ${c.short}`}>
              −
            </button>
            <output className="font-display w-7 text-center text-[1.4rem] text-ink tabular-nums">{targets[c.id]}</output>
            <button type="button" onClick={() => bump(c.id, 1)} className="grid size-11 place-items-center text-xl text-ink-soft hover:text-wine" aria-label={`More ${c.short}`}>
              +
            </button>
          </li>
        ))}
      </ul>
      <Button
        arrow
        className="w-full"
        onClick={async () => {
          onClose();
          if (await updateEvent({ category_targets: targets })) toast.success('Targets updated.');
        }}
      >
        Save targets
      </Button>
    </Sheet>
  );
}

const REMOVED_DAYS = 14;

/**
 * Host only: guests and dishes removed in the last 14 days, each with Restore.
 * A guest who left is listed once; restoring them also brings back the dishes
 * that were removed with them.
 */
export function RecentlyRemoved({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { fetchRemoved, restoreDish, restoreRsvp } = usePotluck();
  const toast = useToast();
  const [removed, setRemoved] = useState<Removed | null>(null);
  const [busy, setBusy] = useState('');

  const load = () =>
    fetchRemoved(REMOVED_DAYS)
      .then(setRemoved)
      .catch((e) => toast.error(friendlyError(e)));

  useEffect(() => {
    if (!open) return;
    setRemoved(null);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Dishes that went with a guest (same person, same moment) are shown under that guest.
  const withGuest = (d: Dish) => removed?.rsvps.some((r) => r.user_id === d.user_id && r.deleted_at === d.deleted_at);
  const loose = removed?.dishes.filter((d) => !withGuest(d)) ?? [];
  const leftWith = (r: Rsvp) => removed?.dishes.filter((d) => d.user_id === r.user_id && d.deleted_at === r.deleted_at) ?? [];
  const when = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

  async function restore(key: string, run: () => Promise<void>, label: string) {
    setBusy(key);
    try {
      await run();
      toast.success(`${label} is back.`);
      await load();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy('');
    }
  }

  const empty = removed && removed.rsvps.length === 0 && loose.length === 0;

  return (
    <Sheet open={open} onClose={onClose} kicker="Host" title="Recently removed">
      {!removed ? (
        <p className="font-display py-6 text-[1.2rem] text-ink-faint italic">Looking…</p>
      ) : empty ? (
        <p className="font-display py-6 text-[1.2rem] text-ink-soft italic">Nothing removed in the last {REMOVED_DAYS} days.</p>
      ) : (
        <ul className="divide-y divide-rule border-y border-rule">
          {removed.rsvps.map((r) => {
            const went = leftWith(r);
            return (
              <li key={r.id} className="flex items-start justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="smallcaps text-brass">Guest</p>
                  <p className="font-display mt-1 text-[1.35rem] leading-tight break-words text-ink">{r.name}</p>
                  <p className="mt-1 text-[0.8125rem] text-ink-faint">
                    {when(r.deleted_at)}
                    {went.length > 0 && ` · with ${went.map((d) => d.dish_name).join(', ')}`}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  className="shrink-0 !px-4"
                  disabled={!!busy}
                  onClick={() => restore(r.id, () => restoreRsvp(r), r.name)}
                >
                  Restore
                </Button>
              </li>
            );
          })}
          {loose.map((d) => (
            <li key={d.id} className="flex items-start justify-between gap-4 py-4">
              <div className="min-w-0">
                <p className="smallcaps text-brass">Dish</p>
                <p className="font-display mt-1 text-[1.35rem] leading-tight break-words text-ink">{d.dish_name}</p>
                <p className="mt-1 text-[0.8125rem] text-ink-faint">
                  {d.guest_name} · {when(d.deleted_at)}
                </p>
              </div>
              <Button
                variant="secondary"
                className="shrink-0 !px-4"
                disabled={!!busy}
                onClick={() => restore(d.id, () => restoreDish(d), d.dish_name)}
              >
                Restore
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
