import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CATEGORY_BY_ID } from '../lib/constants';
import { SAMPLE_PREFIX } from '../lib/demoBackend';
import type { Dish, Rsvp } from '../lib/types';
import { usePotluck } from '../state/potluck';
import { friendlyError } from '../lib/util';
import { useToast } from '../state/toasts';
import { Button, Section, Sheet, inputClass } from './ui';

/** Everyone who signed up, with how many dishes each has claimed. Tap a name to see their dishes. */
export function GuestList({ onEdit, onEditDish }: { onEdit: (r: Rsvp) => void; onEditDish: (d: Dish) => void }) {
  const { rsvps, dishes, userId, mode } = usePotluck();
  const [viewing, setViewing] = useState<Rsvp | null>(null);
  const guests = rsvps;
  const dishCount = (uid: string) => dishes.filter((d) => d.user_id === uid).length;

  return (
    <Section id="guests" title="Guest list">
      {guests.length === 0 ? (
        <p className="font-display text-center text-[1.25rem] text-ink-soft italic">
          Nobody yet. The table is waiting.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">
          {guests.map((r) => {
            const mine = r.user_id === userId;
            const sample = mode === 'demo' && r.user_id.startsWith(SAMPLE_PREFIX);
            const n = dishCount(r.user_id);
            const label = n === 0 ? 'no dish yet' : `${n} ${n === 1 ? 'dish' : 'dishes'}`;
            const row = (
              <>
                <span className="font-display block text-[1.35rem] leading-tight break-words text-ink transition-colors">
                  {r.name}
                  {mine && <span className="text-brass"> (you)</span>}
                </span>
                <span className={`mt-0.5 block text-[0.8125rem] ${n > 0 ? 'text-ink-soft' : 'text-ink-faint italic'}`}>
                  {label}
                  {sample && ' · sample'}
                </span>
              </>
            );
            return (
              <li key={r.id} className="text-center">
                <button
                  type="button"
                  onClick={() => setViewing(r)}
                  className="w-full rounded-sm py-1 hover:[&>span:first-child]:text-wine"
                  aria-label={`${r.name}, ${label}. See dishes`}
                >
                  {row}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <GuestDishes
        guest={viewing}
        onClose={() => setViewing(null)}
        onEdit={(r) => {
          setViewing(null);
          onEdit(r);
        }}
        onEditDish={(d) => {
          setViewing(null);
          onEditDish(d);
        }}
      />
    </Section>
  );
}

/** A guest's claimed dishes, opened from the guest list. */
function GuestDishes({
  guest,
  onClose,
  onEdit,
  onEditDish,
}: {
  guest: Rsvp | null;
  onClose: () => void;
  onEdit: (r: Rsvp) => void;
  onEditDish: (d: Dish) => void;
}) {
  const { dishes, userId, canEdit, isHost, rsvps, mergeGuests } = usePotluck();
  const toast = useToast();
  const [mergeInto, setMergeInto] = useState('');
  const [merging, setMerging] = useState(false);
  // Keep the last guest while the sheet animates closed.
  const [last, setLast] = useState<Rsvp | null>(guest);
  if (guest && guest !== last) {
    setLast(guest);
    setMergeInto('');
  }
  const g = guest ?? last;
  const theirs = g ? dishes.filter((d) => d.user_id === g.user_id) : [];
  const mine = g?.user_id === userId;
  const others = g ? rsvps.filter((r) => r.user_id !== g.user_id) : [];
  const target = others.find((r) => r.user_id === mergeInto);

  // Portal so the sheet sits above the sticky dock, outside the section's stacking context.
  return createPortal(
    <Sheet open={!!guest} onClose={onClose} kicker={mine ? 'Your dishes' : 'Bringing'} title={g?.name ?? ''}>
      {theirs.length === 0 ? (
        <p className="font-display py-4 text-[1.25rem] text-ink-soft italic">
          {mine ? "You haven't claimed a dish yet." : 'Nothing claimed yet.'}
        </p>
      ) : (
        <ul className="space-y-6 pt-2">
          {theirs.map((d) => (
            <li key={d.id}>
              <p className="smallcaps text-brass">{CATEGORY_BY_ID[d.category].short}</p>
              <p className="font-display mt-1 text-[1.5rem] leading-[1.1] break-words text-ink">{d.dish_name}</p>
              {d.notes && <p className="mt-1.5 text-[0.9375rem] leading-relaxed break-words text-ink-soft">{d.notes}</p>}
              {canEdit(d) && (
                <button
                  type="button"
                  onClick={() => onEditDish(d)}
                  className="mt-1 min-h-11 text-[0.8125rem] text-ink-soft underline decoration-rule underline-offset-4 hover:text-ink"
                  aria-label={`Edit ${d.dish_name}`}
                >
                  Edit
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {g && canEdit(g) && (
        <Button variant="secondary" className="mt-8 w-full" onClick={() => onEdit(g)}>
          {mine ? 'Edit my details' : 'Edit details'}
        </Button>
      )}
      {g && isHost && others.length > 0 && (
        // Host only: two entries that are really the same person.
        <div className="mt-10 border-t border-rule pt-6">
          <label htmlFor="merge-into" className="smallcaps text-ink-soft">
            Same person as
          </label>
          <select
            id="merge-into"
            className={`${inputClass} mt-1`}
            value={mergeInto}
            onChange={(e) => setMergeInto(e.target.value)}
          >
            <option value="">Choose a guest…</option>
            {others.map((r) => (
              <option key={r.id} value={r.user_id}>
                {r.name}
              </option>
            ))}
          </select>
          {target && (
            <>
              <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-soft">
                {g.name}'s {theirs.length === 1 ? 'dish moves' : `${theirs.length} dishes move`} to {target.name}, and {g.name}{' '}
                comes off the guest list. You can restore the entry from Recently removed.
              </p>
              <Button
                variant="secondary"
                className="mt-4 w-full"
                disabled={merging}
                onClick={async () => {
                  setMerging(true);
                  try {
                    await mergeGuests(g.user_id, target.user_id);
                    toast.success(`Merged into ${target.name}.`);
                    setMergeInto('');
                    onClose();
                  } catch (e) {
                    toast.error(friendlyError(e));
                  } finally {
                    setMerging(false);
                  }
                }}
              >
                Merge into {target.name}
              </Button>
            </>
          )}
        </div>
      )}
    </Sheet>,
    document.body,
  );
}
