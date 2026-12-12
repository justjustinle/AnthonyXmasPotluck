import { useEffect, useState } from 'react';
import { CATEGORIES } from '../lib/constants';
import type { CategoryId, TagId } from '../lib/types';
import { categoryCounts, targetsOf } from '../lib/util';
import { usePotluck } from '../state/potluck';
import { fetchIdeas, IdeaError } from '../lib/ideaClient';
import { IDEA_COURSES, type Idea, type IdeaCourse } from '../lib/ideaTypes';
import { ElvesAtWork } from './Illustrations';
import { Button, Sheet, Toggle } from './ui';

export interface PickedIdea {
  dishName: string;
  category: CategoryId;
  tags: TagId[];
  notes: string;
}

const COURSE_LABEL: Record<IdeaCourse, string> = {
  mains: 'Mains',
  sides: 'Sides',
  desserts: 'Desserts',
  drinks: 'Drinks',
};

/** "Generate me an idea": pick a course, the AI reads the menu and suggests dishes nobody has claimed. Each opens its recipe, where it can be claimed. */
export function IdeaGenerator({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (i: PickedIdea) => void;
}) {
  const { dishes, event, accessToken } = usePotluck();
  const [course, setCourse] = useState<IdeaCourse>('mains');
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [source, setSource] = useState<'ai' | 'sample'>('ai');
  const [notice, setNotice] = useState('');
  const [shown, setShown] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setIdeas(null);
    setShown([]);
    setError('');
    // Start on the course that needs the most help.
    const counts = categoryCounts(dishes);
    const t = targetsOf(event);
    const best = [...CATEGORIES].sort((a, b) => counts[a.id] / Math.max(1, t[a.id]) - counts[b.id] / Math.max(1, t[b.id]))[0];
    setCourse(best.id as IdeaCourse);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function generate(more = false) {
    setLoading(true);
    setError('');
    const avoid = more ? shown : [];
    try {
      const existing = dishes.map((d) => ({ dish: d.dish_name, course: d.category }));
      const res = await fetchIdeas({ course, existing, avoid }, await accessToken());
      setIdeas(res.ideas);
      setSource(res.source);
      setNotice(res.notice ?? '');
      setShown([...avoid, ...res.ideas.map((i) => i.dish_name)]);
    } catch (e) {
      setError(e instanceof IdeaError ? e.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} kicker="Need an idea?" title="Generate me an idea">
      <fieldset className="mb-8 pt-2">
        <legend className="smallcaps mb-1 text-ink-soft">I'd like to bring</legend>
        <div className="grid grid-cols-2 gap-x-4" role="radiogroup">
          {IDEA_COURSES.map((c) => (
            <Toggle
              key={c}
              role="radio"
              checked={course === c}
              onClick={() => {
                setCourse(c);
                setIdeas(null);
                setShown([]);
              }}
            >
              {COURSE_LABEL[c]}
            </Toggle>
          ))}
        </div>
      </fieldset>

      {loading ? (
        <div className="py-6 text-center" aria-live="polite" aria-busy="true">
          <ElvesAtWork className="mx-auto h-24 w-full max-w-xs" />
          <p className="font-display mt-4 text-[1.4rem] text-ink-soft italic">The elves are reading the menu…</p>
        </div>
      ) : ideas ? (
        <div aria-live="polite">
          {ideas.length === 0 ? (
            <p className="font-display border-y border-rule py-6 text-[1.2rem] text-ink-soft italic">
              Everything we'd suggest is already on the table. Try another course.
            </p>
          ) : (
            <ul className="divide-y divide-rule border-y border-rule">
              {ideas.map((i) => (
                <li key={i.dish_name} className="rise py-5">
                  <p className="font-display text-[1.5rem] leading-[1.1] text-ink">{i.dish_name}</p>
                  {i.description && <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-soft">{i.description}</p>}
                  <Button
                    variant="link"
                    arrow
                    className="mt-1 !text-wine !decoration-wine/30"
                    onClick={() => onPick({ dishName: i.dish_name, category: course, tags: [], notes: '' })}
                  >
                    See the recipe
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {source === 'sample' && (
            <p className="mt-3 text-[0.8125rem] text-ink-faint italic">{notice || 'A few classics while the AI is away.'}</p>
          )}
          <div className="mt-6 text-center">
            <Button variant="link" onClick={() => void generate(true)}>
              More ideas
            </Button>
          </div>
        </div>
      ) : (
        <>
          {error && (
            <p role="alert" className="mb-4 text-sm text-wine">
              {error}
            </p>
          )}
          <Button arrow className="w-full" onClick={() => void generate()}>
            Generate
          </Button>
        </>
      )}
    </Sheet>
  );
}
