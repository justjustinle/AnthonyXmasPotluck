import { Plus } from 'lucide-react';
import { useState } from 'react';
import { CATEGORIES } from '../lib/constants';
import { SAMPLE_PREFIX } from '../lib/demoBackend';
import type { CategoryId, Dish } from '../lib/types';
import { categoryCounts, neediestCategory, targetsOf } from '../lib/util';
import { usePotluck } from '../state/potluck';
import { CourseIcon } from './Illustrations';
import { Section } from './ui';

/**
 * The menu, course by course. Each course shows how full it is; tap it to
 * open the dishes already claimed, with a button to add one.
 */
export function CategoryBalance({
  onClaim,
  onEdit,
  onDelete,
}: {
  onClaim: (c: CategoryId) => void;
  onEdit: (d: Dish) => void;
  onDelete: (d: Dish) => void;
}) {
  const { dishes, event } = usePotluck();
  const counts = categoryCounts(dishes);
  const targets = targetsOf(event);
  const neediest = neediestCategory(dishes, event);
  const [open, setOpen] = useState<Set<CategoryId>>(new Set());
  const toggle = (id: CategoryId) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <Section id="menu" title="Menu">
      <ul className="divide-y divide-rule border-y border-rule">
        {CATEGORIES.map((c) => {
          const n = counts[c.id];
          const t = targets[c.id];
          const pct = t > 0 ? Math.min(100, (n / t) * 100) : 100;
          const needy = neediest === c.id;
          const isOpen = open.has(c.id);
          const items = dishes.filter((d) => d.category === c.id);
          const single = c.short.toLowerCase().replace(/s$/, '');
          const panelId = `course-${c.id}`;
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => toggle(c.id)}
                aria-expanded={isOpen}
                aria-controls={panelId}
                className="group block w-full py-4 text-left"
              >
                <span className="flex items-baseline gap-3">
                  <span className="w-7 shrink-0 font-display text-[0.95rem] text-brass">{c.numeral}.</span>
                  <CourseIcon course={c.id} className="h-5 w-7 shrink-0 self-center" />
                  <span className="font-display min-w-0 flex-1 text-[1.35rem] leading-tight text-ink transition-colors group-hover:text-wine">
                    {c.label}
                  </span>
                  <span className="shrink-0 text-sm text-ink-soft tabular-nums">
                    {n} <span className="text-ink-faint">of</span> {t}
                  </span>
                  <svg
                    viewBox="0 0 12 12"
                    className={`size-3 shrink-0 self-center text-ink-faint transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    aria-hidden
                  >
                    <path d="M2.5 4.5 6 8l3.5-3.5" />
                  </svg>
                </span>
                <span className="mt-3 ml-[4.75rem] block h-px bg-rule">
                  <span
                    className={`progress-fill block h-[2px] -translate-y-[0.5px] ${n >= t ? 'bg-pine' : 'bg-wine'}`}
                    style={{ width: `${pct}%` }}
                  />
                </span>
                {needy && !isOpen && (
                  <span className="font-display mt-2.5 ml-[4.75rem] block text-[1.05rem] text-wine italic">
                    We need more of these
                  </span>
                )}
              </button>

              {/* Expanding panel: animates height with the grid-rows trick */}
              <div
                id={panelId}
                className="grid transition-[grid-template-rows] duration-300 ease-out"
                style={{ gridTemplateRows: isOpen ? '1fr' : '0fr' }}
                inert={!isOpen}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="ml-[4.75rem] pb-5">
                    {items.length === 0 ? (
                      <p className="font-display pt-1 text-[1.2rem] text-ink-soft italic">{c.empty}</p>
                    ) : (
                      <ul className="divide-y divide-rule/70">
                        {items.map((d) => (
                          <DishRow key={d.id} dish={d} onEdit={onEdit} onDelete={onDelete} />
                        ))}
                      </ul>
                    )}
                    <button
                      type="button"
                      onClick={() => onClaim(c.id)}
                      className="mt-1 inline-flex min-h-11 items-center gap-2 text-[0.9375rem] text-wine underline decoration-wine/30 underline-offset-[6px] hover:decoration-wine"
                    >
                      <Plus className="size-4" strokeWidth={1.75} aria-hidden />
                      Add a {single}
                    </button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function DishRow({
  dish,
  onEdit,
  onDelete,
}: {
  dish: Dish;
  onEdit: (d: Dish) => void;
  onDelete: (d: Dish) => void;
}) {
  const { canEdit, userId, mode, rsvps } = usePotluck();
  // Show the owner's current name, so renaming yourself updates your dishes too.
  const who = rsvps.find((r) => r.user_id === dish.user_id)?.name ?? dish.guest_name;
  const mine = dish.user_id === userId;
  const editable = canEdit(dish);
  const sample = mode === 'demo' && dish.user_id.startsWith(SAMPLE_PREFIX);

  return (
    <li className="py-4 first:pt-1">
      <p className="font-display text-[1.45rem] leading-[1.1] break-words text-ink">{dish.dish_name}</p>
      <p className="mt-1 text-[0.8125rem] tracking-wide text-ink-faint">
        {who}
        {mine && <span className="text-brass"> (you)</span>}
        {sample && <span className="text-ink-faint"> · sample</span>}
      </p>
      {dish.notes && <p className="mt-2 text-[0.9375rem] leading-relaxed break-words text-ink-soft">{dish.notes}</p>}
      {editable && (
        <p className="mt-1 flex flex-wrap items-center gap-x-5 text-[0.8125rem]">
          <button type="button" onClick={() => onEdit(dish)} className="min-h-11 text-ink-soft underline decoration-rule underline-offset-4 hover:text-ink" aria-label={`Edit ${dish.dish_name}`}>
            Edit
          </button>
          <button type="button" onClick={() => onDelete(dish)} className="min-h-11 text-wine underline decoration-wine/30 underline-offset-4" aria-label={`Remove ${dish.dish_name}`}>
            Remove
          </button>
        </p>
      )}
    </li>
  );
}
