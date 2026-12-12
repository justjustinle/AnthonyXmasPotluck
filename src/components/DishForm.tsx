import { Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CATEGORIES, LIMITS, TAG_BY_ID } from '../lib/constants';
import { celebrate } from '../lib/motion';
import { similarDishes } from '../lib/similar';
import type { CategoryId, Dish, TagId } from '../lib/types';
import { KEYS, store } from '../lib/util';
import { usePotluck } from '../state/potluck';
import { Button, Field, Sheet, inputClass } from './ui';

export type DishFormTarget =
  | {
      kind: 'new';
      category?: CategoryId;
      tags?: TagId[];
      dishName?: string;
      notes?: string;
    }
  | { kind: 'edit'; dish: Dish };

/** Claim (or edit) a dish. The guest's name comes from their sign-up, so there is no name field. */
export function DishForm({
  target,
  onClose,
  onSaved,
  onDelete,
  onRecipeHelp,
}: {
  /** Open the recipe for this dish (generated straight away), where it can also be claimed. */
  onRecipeHelp: (dishName: string, category: CategoryId) => void;
  target: DishFormTarget | null;
  onClose: () => void;
  onSaved: (isNew: boolean) => void;
  onDelete: (d: Dish) => void;
}) {
  const { saveDish, dishes, rsvps, event, myRsvp } = usePotluck();
  const [dish, setDish] = useState('');
  const [category, setCategory] = useState<CategoryId>('mains');
  const [tags, setTags] = useState<TagId[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [confirmSimilar, setConfirmSimilar] = useState(false);

  useEffect(() => {
    if (!target) return;
    setError('');
    setConfirmSimilar(false);
    if (target.kind === 'edit') {
      const d = target.dish;
      setDish(d.dish_name);
      setCategory(d.category);
      setTags(d.tags.filter((t) => TAG_BY_ID[t]));
      setNotes(d.notes);
    } else {
      setDish((target.dishName ?? '').slice(0, LIMITS.dish));
      setCategory(target.category ?? suggestCategory());
      setTags([]);
      setNotes((target.notes ?? '').slice(0, LIMITS.notes));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  function suggestCategory(): CategoryId {
    const counts: Record<string, number> = {};
    for (const d of dishes) counts[d.category] = (counts[d.category] ?? 0) + 1;
    const t = event.category_targets;
    let best: CategoryId = 'mains';
    let ratio = Infinity;
    for (const c of CATEGORIES) {
      const r = (counts[c.id] ?? 0) / Math.max(1, t?.[c.id] ?? 1);
      if (r < ratio) {
        ratio = r;
        best = c.id;
      }
    }
    return best;
  }

  const editingId = target?.kind === 'edit' ? target.dish.id : undefined;
  const lookalikes = useMemo(() => similarDishes(dish, dishes, editingId), [dish, dishes, editingId]);
  const ownerName = (d: Dish) => rsvps.find((r) => r.user_id === d.user_id)?.name ?? d.guest_name;
  const lookalikeText = lookalikes
    .slice(0, 2)
    .map((d) => `${ownerName(d)} is already bringing ${d.dish_name}`)
    .join('; ');

  async function submit(e: FormEvent) {
    e.preventDefault();
    const d = dish.trim().replace(/\s+/g, ' ');
    if (!d) return setError('What are you bringing?');
    if (d.length > LIMITS.dish) return setError(`Keep it under ${LIMITS.dish} characters.`);
    // Too close to something already on the menu? Ask once before saving.
    if (lookalikes.length && !confirmSimilar) {
      setConfirmSimilar(true);
      return;
    }

    const isNew = target?.kind !== 'edit';
    const guestName =
      target?.kind === 'edit'
        ? target.dish.guest_name
        : (myRsvp?.name || store.get(KEYS.name) || 'A guest').slice(0, LIMITS.name);
    const input = {
      guest_name: guestName,
      dish_name: d,
      category,
      tags,
      notes: notes.trim().slice(0, LIMITS.notes),
    };
    if (isNew) celebrate();
    onClose();
    const ok = await saveDish(input, target?.kind === 'edit' ? target.dish : undefined);
    if (ok) onSaved(isNew);
  }

  const editing = target?.kind === 'edit';
  const title = editing ? 'Edit your dish' : 'Claim a dish';

  return (
    <Sheet open={!!target} onClose={onClose} kicker={editing ? 'The menu' : 'For the table'} title={title}>
      <form onSubmit={submit} noValidate className="pt-2">
        <Field label="Your dish" htmlFor="dish-name" error={error} count={dish.length} max={LIMITS.dish}>
          <input
            id="dish-name"
            className={`${inputClass} font-display !text-[1.5rem]`}
            value={dish}
            onChange={(e) => {
              setDish(e.target.value);
              setConfirmSimilar(false);
              if (error) setError('');
            }}
            maxLength={LIMITS.dish}
            autoComplete="off"
            enterKeyHint="next"
            placeholder="E.g. Roasted potatoes"
            aria-invalid={!!error}
            aria-describedby={lookalikes.length ? 'dish-similar' : undefined}
          />
          {lookalikes.length > 0 && (
            <p
              id="dish-similar"
              role={confirmSimilar ? 'alert' : undefined}
              className="font-display mt-2.5 text-[1.1rem] leading-snug text-wine italic"
            >
              {confirmSimilar ? `Are you sure? ${lookalikeText}.` : `Heads up: ${lookalikeText}.`}
            </p>
          )}
        </Field>

        <Field label="Course" htmlFor="dish-category">
          <select
            id="dish-category"
            className={inputClass}
            value={category}
            onChange={(e) => setCategory(e.target.value as CategoryId)}
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>

        <Button type="submit" arrow className="w-full">
          {confirmSimilar ? 'Yes, add it anyway' : editing ? 'Save changes' : 'Claim it'}
        </Button>
        {!editing && (
          <Button
            variant="secondary"
            className="mt-3 w-full"
            onClick={() => {
              const d = dish.trim().replace(/\s+/g, ' ');
              if (!d) return setError('Type a dish first, and we’ll find you a recipe.');
              onClose();
              onRecipeHelp(d, category);
            }}
          >
            <Sparkles className="size-4" strokeWidth={1.75} aria-hidden />
            Generate a recipe
          </Button>
        )}
        {editing && (
          <div className="mt-4 text-center">
            <Button
              variant="danger"
              onClick={() => {
                onClose();
                onDelete(target.dish);
              }}
            >
              Remove this dish
            </Button>
          </div>
        )}
      </form>
    </Sheet>
  );
}
