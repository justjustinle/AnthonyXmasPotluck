import { useEffect, useState, type FormEvent } from 'react';
import { LIMITS } from '../lib/constants';
import type { Rsvp } from '../lib/types';
import { KEYS, guestNamed, store } from '../lib/util';
import { usePotluck } from '../state/potluck';
import { Button, Field, Sheet, inputClass } from './ui';

/** "Edit my details": change a guest's name, or take them off the list. Hosts can do this for anyone. */
export function GuestForm({
  open,
  editing,
  onClose,
  onRemove,
}: {
  open: boolean;
  editing: Rsvp | undefined;
  onClose: () => void;
  onRemove: (r: Rsvp) => void;
}) {
  const { saveRsvp, userId, rsvps } = usePotluck();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const mine = !editing || editing.user_id === userId;

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(editing?.name ?? store.get(KEYS.name) ?? '');
  }, [open, editing]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = name.trim().replace(/\s+/g, ' ');
    if (!n) return setError('Please add a name.');
    if (n.length > LIMITS.name) return setError(`Keep it under ${LIMITS.name} characters.`);
    const clash = guestNamed(rsvps, n);
    if (clash && clash.id !== editing?.id) {
      return setError('Someone with that name is already on the list. Add something to tell you apart.');
    }
    onClose();
    await saveRsvp({ name: n }, editing);
  }

  return (
    <Sheet open={open} onClose={onClose} kicker="The guest list" title={mine ? 'Your name' : editing?.name ?? 'Guest'}>
      <form onSubmit={submit} noValidate className="pt-2">
        <Field label="Name" htmlFor="guest-name" error={error} count={name.length} max={LIMITS.name}>
          <input
            id="guest-name"
            className={`${inputClass} font-display !text-[1.4rem]`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={LIMITS.name}
            autoComplete="given-name"
            aria-invalid={!!error}
          />
        </Field>
        <Button type="submit" arrow className="w-full">
          Save
        </Button>
        {editing && (
          <div className="mt-4 text-center">
            <Button
              variant="danger"
              onClick={() => {
                onClose();
                onRemove(editing);
              }}
            >
              {mine ? 'Leave the dinner' : 'Remove from the guest list'}
            </Button>
          </div>
        )}
      </form>
    </Sheet>
  );
}
