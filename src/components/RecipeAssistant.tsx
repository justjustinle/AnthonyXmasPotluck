import { ArrowRight } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { CATEGORY_BY_ID } from '../lib/constants';
import { celebrate } from '../lib/motion';
import { RecipeError, fetchRecipe, type RecipeResult } from '../lib/recipeClient';
import {
  RECIPE_LIMITS,
  type DietFilter,
  type PortionStyle,
  type Recipe,
  type RecipeResponse,
} from '../lib/recipeTypes';
import { copyText } from '../lib/util';
import { usePotluck } from '../state/potluck';
import { useToast } from '../state/toasts';
import { ElvesAtWork } from './Illustrations';
import { Button, Field, Sheet, Toggle, inputClass } from './ui';

export interface ClaimFromRecipe {
  dishName: string;
  category: Recipe['category'];
  tags: Recipe['tags'];
  notes: string;
}

const LOADING_LINES = ['Warming the oven', 'Doing the maths for a crowd', 'Going gently on the salt', 'Finding a big enough tin'];

/** A quiet full-width row that opens the helper. */
export function RecipeHelperCard({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-full items-center justify-between gap-4 rounded-sm border border-rule px-5 py-4 text-left transition-colors duration-200 hover:border-ink focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-brass"
    >
      <span>
        <span className="font-display block text-[1.15rem] leading-tight text-ink-soft italic">Cooking for a crowd?</span>
        <span className="font-display mt-0.5 block text-[1.35rem] leading-tight text-wine">Let us scale the recipe</span>
      </span>
      <ArrowRight
        className="size-5 shrink-0 text-wine transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
        strokeWidth={1.75}
        aria-hidden
      />
    </button>
  );
}

export function RecipeAssistant({
  open,
  initialDish,
  autoGenerate = false,
  onClose,
  onClaim,
}: {
  open: boolean;
  initialDish: string;
  /** Skip the form and fetch the recipe for initialDish straight away (used from the idea generator). */
  autoGenerate?: boolean;
  onClose: () => void;
  onClaim: (c: ClaimFromRecipe) => void;
}) {
  const { accessToken, mode, rsvps } = usePotluck();
  const toast = useToast();
  const [dish, setDish] = useState('');
  const [people, setPeople] = useState(12);
  const [portion, setPortion] = useState<PortionStyle>('tasting');
  const diet: DietFilter[] = [];
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [line, setLine] = useState(0);
  const [result, setResult] = useState<RecipeResult | null>(null);
  const [have, setHave] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!open) return;
    if (initialDish) {
      setDish(initialDish);
      setResult(null);
    }
    setError('');
    if (initialDish && autoGenerate) {
      // Scale for everyone on the guest list, so the recipe is ready to cook as shown.
      const n = Math.min(RECIPE_LIMITS.maxPeople, Math.max(RECIPE_LIMITS.minPeople, rsvps.length || people));
      setPeople(n);
      void generate(undefined, initialDish, n);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDish, autoGenerate]);

  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setLine((l) => (l + 1) % LOADING_LINES.length), 1800);
    return () => clearInterval(t);
  }, [loading]);

  async function generate(e?: FormEvent, dishOverride?: string, peopleOverride?: number) {
    e?.preventDefault();
    const d = (dishOverride ?? dish).trim();
    const forPeople = peopleOverride ?? people;
    if (!d) return setError('Which dish are you thinking of making?');
    setError('');
    setLoading(true);
    setLine(0);
    try {
      const res = await fetchRecipe({ dish: d, people: forPeople, portion, diet }, await accessToken());
      setResult(res);
      setHave(new Set());
    } catch (err) {
      setError(err instanceof RecipeError ? err.message : "Couldn't make that recipe. Try again.");
    } finally {
      setLoading(false);
    }
  }

  function claim(r: Recipe) {
    const portionText = r.portion_style === 'tasting' ? 'tasting portions' : 'full portions';
    onClaim({ dishName: r.title, category: r.category, tags: r.tags, notes: `Serves ${r.servings} (${portionText}).` });
  }

  async function copyShopping(r: Recipe) {
    const items = r.ingredients
      .map((ing, i) => ({ ing, i }))
      .filter(({ i }) => !have.has(i))
      .map(({ ing }) => `☐ ${[ing.quantity === 'to taste' ? '' : ing.quantity, ing.unit, ing.item].filter(Boolean).join(' ')}`);
    const text = `${r.title} (serves ${r.servings})\n${items.join('\n')}`;
    if (await copyText(text)) toast.success(`Copied ${items.length} item${items.length === 1 ? '' : 's'}.`);
    else toast.error("Couldn't copy. Try selecting the list instead.");
  }

  const recipe = result?.recipe ?? null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      kicker={recipe ? 'Scaled for the table' : 'The recipe helper'}
      title={recipe ? recipe.title : result ? dish : 'Cooking for a crowd'}
      printable={!!recipe}
      wide
    >
      {loading ? (
        <div className="grid min-h-64 place-items-center py-10 text-center" aria-live="polite" aria-busy="true">
          <div className="w-full">
            <ElvesAtWork className="mx-auto mb-5 h-24 w-full max-w-xs" />
            <p className="font-display text-[1.6rem] text-ink italic">{LOADING_LINES[line]}…</p>
            <p className="smallcaps mt-3 text-ink-faint">
              {dish} · for {people}
            </p>
          </div>
        </div>
      ) : result && result.source === 'unavailable' ? (
        <div className="pt-2" aria-live="polite">
          <p className="font-display text-[1.25rem] leading-snug text-ink-soft italic">
            The AI kitchen is closed right now, so we can't write a recipe for {dish.trim()} at the moment.
          </p>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
            You can still claim it now and use your own recipe, or try again in a little while.
          </p>
          <Button
            arrow
            className="mt-8 w-full"
            onClick={() => {
              celebrate();
              onClaim({ dishName: dish.trim(), category: 'mains', tags: [], notes: `Serves ${people}.` });
            }}
          >
            Claim {dish.trim()}
          </Button>
          <div className="mt-1 flex justify-center gap-8">
            <Button variant="link" onClick={() => void generate()}>
              Try again
            </Button>
            <Button variant="link" onClick={() => setResult(null)}>
              Change it
            </Button>
          </div>
        </div>
      ) : result ? (
        <RecipeCard
          result={result}
          have={have}
          onToggle={(i) =>
            setHave((s) => {
              const n = new Set(s);
              if (n.has(i)) n.delete(i);
              else n.add(i);
              return n;
            })
          }
          onCopy={() => copyShopping(result.recipe)}
          onClaim={() => {
            celebrate();
            claim(result.recipe);
          }}
          onBack={() => setResult(null)}
          demo={mode === 'demo'}
        />
      ) : (
        <form onSubmit={generate} noValidate className="pt-2">
          <Field label="Dish" htmlFor="rx-dish" error={error} count={dish.length} max={RECIPE_LIMITS.dish}>
            <input
              id="rx-dish"
              className={`${inputClass} font-display !text-[1.5rem]`}
              value={dish}
              onChange={(e) => setDish(e.target.value)}
              maxLength={RECIPE_LIMITS.dish}
              placeholder="E.g. Spiced mulled wine"
              autoComplete="off"
              enterKeyHint="go"
            />
          </Field>

          <div className="mb-7">
            <div className="mb-1 flex items-baseline justify-between">
              <label htmlFor="rx-people" className="smallcaps text-ink-soft">
                Feeding
              </label>
              <output htmlFor="rx-people" className="font-display text-[1.5rem] text-ink tabular-nums">
                {people} <span className="text-base text-ink-faint italic">people</span>
              </output>
            </div>
            <input
              id="rx-people"
              type="range"
              min={RECIPE_LIMITS.minPeople}
              max={RECIPE_LIMITS.maxPeople}
              value={people}
              onChange={(e) => setPeople(Number(e.target.value))}
              className="h-11 w-full accent-wine"
            />
          </div>

          <fieldset className="mb-9">
            <legend className="smallcaps mb-1 text-ink-soft">Portions</legend>
            <div className="flex flex-wrap gap-x-8" role="radiogroup">
              <Toggle role="radio" checked={portion === 'tasting'} onClick={() => setPortion('tasting')}>
                A taste, potluck style
              </Toggle>
              <Toggle role="radio" checked={portion === 'full'} onClick={() => setPortion('full')}>
                A full plate
              </Toggle>
            </div>
          </fieldset>

          <Button type="submit" arrow className="w-full">
            Scale my recipe
          </Button>
        </form>
      )}
    </Sheet>
  );
}

function RecipeCard({
  result,
  have,
  onToggle,
  onCopy,
  onClaim,
  onBack,
  demo,
}: {
  result: RecipeResponse;
  have: Set<number>;
  onToggle: (i: number) => void;
  onCopy: () => void;
  onClaim: () => void;
  onBack: () => void;
  demo: boolean;
}) {
  const r = result.recipe;
  const cat = CATEGORY_BY_ID[r.category];
  return (
    <article className="recipe-print">
      {result.source === 'sample' && (
        <p className="no-print font-display mb-5 text-[1.05rem] text-ink-faint italic">
          {result.notice ?? <>A sample recipe{demo ? ' (demo mode)' : ''}, scaled for you while the AI is away.</>}
        </p>
      )}

      <p className="font-display text-[1.25rem] leading-snug text-ink-soft italic">{r.summary}</p>
      <p className="smallcaps mt-4 leading-loose text-ink-faint">
        {cat && <>{cat.label} · </>}Serves {r.servings} {r.portion_style === 'tasting' ? '(tasting)' : ''} · Prep {r.prep_minutes} min · Cook{' '}
        {r.cook_minutes} min
      </p>

      <section className="mt-9">
        <h3 className="smallcaps mb-2 text-brass">Ingredients</h3>
        <ul className="divide-y divide-rule border-y border-rule">
          {r.ingredients.map((ing, i) => {
            const checked = have.has(i);
            return (
              <li key={i}>
                <label className="flex min-h-12 cursor-pointer items-start gap-3 py-3">
                  <input type="checkbox" checked={checked} onChange={() => onToggle(i)} className="mt-1 size-4 shrink-0 accent-ink" />
                  <span className={`min-w-0 flex-1 text-[0.9375rem] ${checked ? 'text-ink-faint line-through' : 'text-ink'}`}>
                    {ing.quantity !== 'to taste' && (
                      <span className="font-semibold tabular-nums">
                        {ing.quantity}
                        {ing.unit ? ` ${ing.unit}` : ''}{' '}
                      </span>
                    )}
                    {ing.item}
                    {ing.quantity === 'to taste' && <span className="text-ink-faint">, to taste</span>}
                    {ing.scaling === 'reduced' && <span className="font-display text-brass italic"> scaled gently</span>}
                    {ing.note && <span className="mt-0.5 block text-sm text-ink-soft no-underline">{ing.note}</span>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <div className="no-print mt-3">
          <Button variant="link" onClick={onCopy}>
            Copy ingredients for the grocery run
          </Button>
        </div>
      </section>

      {r.equipment.length > 0 && (
        <section className="mt-9">
          <h3 className="smallcaps mb-3 text-brass">Pans & kit</h3>
          <ul className="space-y-2 text-[0.9375rem] text-ink">
            {r.equipment.map((e, i) => (
              <li key={i}>
                {e.item}
                {e.note && <span className="text-ink-soft"> — {e.note}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-9">
        <h3 className="smallcaps mb-3 text-brass">Method</h3>
        <ol className="space-y-4">
          {r.steps.map((s, i) => (
            <li key={i} className="flex gap-4 text-[0.9375rem] leading-relaxed text-ink">
              <span className="font-display w-5 shrink-0 text-[1.3rem] leading-none text-wine">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </section>

      {r.scaling_notes.length > 0 && (
        <section className="mt-9">
          <h3 className="smallcaps mb-3 text-brass">How it was scaled</h3>
          <ul className="space-y-1.5 text-[0.9375rem] text-ink-soft">
            {r.scaling_notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-9 border-y border-brass/60 py-6">
        <h3 className="font-display text-[1.5rem] text-ink italic">Potluck transport & reheating</h3>
        <dl className="mt-3 space-y-3 text-[0.9375rem] leading-relaxed text-ink">
          <div>
            <dt className="smallcaps text-ink-faint">Getting it there</dt>
            <dd className="mt-1">{r.transport_tip.transport}</dd>
          </div>
          <div>
            <dt className="smallcaps text-ink-faint">Reheating</dt>
            <dd className="mt-1">{r.transport_tip.reheating}</dd>
          </div>
          <div>
            <dt className="smallcaps text-ink-faint">On the table</dt>
            <dd className="mt-1">{r.transport_tip.serving}</dd>
          </div>
        </dl>
      </section>

      <div className="no-print sticky bottom-0 -mx-6 mt-8 border-t border-rule bg-paper px-6 pt-4 pb-1 sm:-mx-8 sm:px-8">
        <Button arrow onClick={onClaim} className="w-full">
          Claim this dish
        </Button>
        <div className="mt-1 flex justify-center gap-8">
          <Button variant="link" onClick={onBack}>
            Change it
          </Button>
          <Button variant="link" onClick={() => window.print()}>
            Print
          </Button>
        </div>
      </div>
      {result.source === 'ai' && (
        <p className="mt-3 text-center text-xs text-ink-faint">AI-written. Check cooking temperatures before serving.</p>
      )}
    </article>
  );
}
