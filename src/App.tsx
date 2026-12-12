import { useEffect, useRef, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { CategoryBalance } from './components/CategoryBalance';
import { DishForm, type DishFormTarget } from './components/DishForm';
import { GuestList } from './components/Guests';
import { Header } from './components/Header';
import { EventEditor, HostBar, HostPinDialog, RecentlyRemoved, TargetsEditor } from './components/Host';
import { RecipeAssistant, RecipeHelperCard } from './components/RecipeAssistant';
import { GuestForm } from './components/GuestForm';
import { IdeaGenerator } from './components/Ideas';
import { Welcome, type WelcomeChoice } from './components/Welcome';
import { Button, Sheet } from './components/ui';
import { Bells, ElvesParade, PlaceSetting, Vignette } from './components/Illustrations';
import { Sprig } from './components/Ornaments';
import { LIMITS } from './lib/constants';
import type { CategoryId, Dish, Rsvp } from './lib/types';
import { KEYS, friendlyError, store } from './lib/util';
import { usePotluck } from './state/potluck';
import { celebrate } from './lib/motion';
import { useToast } from './state/toasts';

type Confirm = { kind: 'dish'; dish: Dish } | { kind: 'rsvp'; rsvp: Rsvp } | { kind: 'leave' } | null;

export default function App() {
  const p = usePotluck();
  const toast = useToast();
  const [dishTarget, setDishTarget] = useState<DishFormTarget | null>(null);
  const [guestOpen, setGuestOpen] = useState(false);
  const [guestEditing, setGuestEditing] = useState<Rsvp | undefined>();
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [removedOpen, setRemovedOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [recipeDish, setRecipeDish] = useState('');
  const [recipeAuto, setRecipeAuto] = useState(false);
  /** Course chosen before opening the recipe (claim form or idea), kept when claiming from it. */
  const [recipeCategory, setRecipeCategory] = useState<CategoryId | null>(null);
  const [showDock, setShowDock] = useState(false);
  const ctaRef = useRef<HTMLDivElement>(null);
  // First visit on this phone (no saved name): show the welcome screen.
  const [guestName, setGuestName] = useState(() => store.get(KEYS.name) ?? '');
  const [welcomed, setWelcomed] = useState(() => !!guestName);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (store.get(KEYS.theme) === 'dark' ? 'dark' : 'light'));

  // Light by default; the dark palette only applies after the welcome screen, when chosen.
  useEffect(() => {
    const active = welcomed ? theme : 'light';
    document.documentElement.dataset.theme = active;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', active === 'dark' ? '#17130F' : '#FAF7F2');
  }, [welcomed, theme]);
  const toggleTheme = () =>
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      store.set(KEYS.theme, next);
      return next;
    });

  // Show a sticky action dock once the header buttons scroll out of view.
  useEffect(() => {
    const el = ctaRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setShowDock(!e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [p.phase, welcomed]);

  const myDishes = p.dishes.filter((d) => d.user_id === p.userId);
  /** True while this phone is joining or leaving, when its guest-list entry is briefly missing. */
  const joining = useRef(false);

  /** A different person on this phone (or someone who left): start a fresh identity, then ask their name. */
  const startFresh = () => {
    store.remove(KEYS.name);
    setGuestName('');
    setWelcomed(false);
    void p.resetIdentity().catch(() => {});
  };

  /** Leave: take this guest and their dishes off the board (a host can restore them), then forget them here. */
  const leave = async () => {
    // Hold off the "not on the guest list any more" check until the removal is saved.
    joining.current = true;
    try {
      if (!(await p.leave())) return;
      startFresh();
      toast.info("You've left the dinner.");
    } finally {
      joining.current = false;
    }
  };

  const claim = (category?: CategoryId) => setDishTarget({ kind: 'new', category });

  // The guest-list entry for this phone, set up from the welcome screen.
  const { phase, myRsvp, saveRsvp, joinAs } = p;
  const join = async (choice: WelcomeChoice) => {
    joining.current = true;
    try {
      if (choice.kind === 'existing') {
        // "Yes, that's me": this phone becomes that guest.
        await joinAs(choice.name);
      } else if (!(await saveRsvp({ name: choice.name }))) {
        startFresh();
        return;
      }
      store.set(KEYS.name, choice.name);
      setGuestName(choice.name);
      celebrate();
      toast.success(choice.kind === 'existing' ? `Welcome back, ${choice.name}.` : `Lovely to have you, ${choice.name}.`);
    } catch (e) {
      toast.error(friendlyError(e));
      startFresh();
    } finally {
      joining.current = false;
    }
  };

  useEffect(() => {
    if (!welcomed || phase !== 'ready' || joining.current) return;
    if (myRsvp) {
      // Keep the remembered name in step with the guest list (renames, host edits).
      if (myRsvp.name !== store.get(KEYS.name)) {
        store.set(KEYS.name, myRsvp.name);
        setGuestName(myRsvp.name);
      }
      return;
    }
    // No entry for this phone any more (left on another device, or removed by the host): sign up again.
    toast.info("You're not on the guest list any more. Add your name to join again.");
    startFresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [welcomed, phase, myRsvp]);

  if (p.phase === 'error') {
    return (
      <main className="grid min-h-dvh place-items-center px-8 text-center">
        <div className="max-w-sm">
          <Sprig className="mx-auto h-6 w-20 text-pine" />
          <p className="font-display mt-6 text-[2rem] leading-tight text-ink">The oven isn't quite warm yet</p>
          <p className="mt-3 mb-8 text-[0.9375rem] text-ink-soft">{p.error}</p>
          <Button arrow onClick={() => window.location.reload()}>
            Try again
          </Button>
        </div>
      </main>
    );
  }

  if (!welcomed) {
    return (
      <>
        <Welcome
          onDone={(choice) => {
            joining.current = true;
            setWelcomed(true);
            window.scrollTo(0, 0);
            void join(choice);
          }}
        />
      </>
    );
  }

  return (
    <>
      {p.mode === 'demo' && (
        <p className="border-b border-rule px-6 py-2.5 text-center text-[0.8125rem] text-ink-soft">
          <span className="font-display text-[1rem] italic">Demo mode</span> · sample guests, saved in this browser only
          {p.resetDemo && (
            <>
              {' · '}
              <button
                type="button"
                onClick={() => {
                  p.resetDemo!();
                  toast.info('Sample data restored.');
                }}
                className="min-h-8 underline decoration-rule underline-offset-4 hover:text-wine"
              >
                reset
              </button>
            </>
          )}
        </p>
      )}

      <Header
        ref={ctaRef}
        onClaim={() => claim()}
        onIdeas={() => setGeneratorOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
        guestName={p.myRsvp?.name || guestName || store.get(KEYS.name) || ''}
        onSwitchGuest={startFresh}
      />

      <main className="relative z-10 mx-auto max-w-2xl px-6 pb-32">
        {p.isHost && (
          <HostBar onEditEvent={() => setEventOpen(true)} onTargets={() => setTargetsOpen(true)} onRemoved={() => setRemovedOpen(true)} />
        )}
        {p.phase === 'loading' ? (
          <p className="font-display py-24 text-center text-[1.4rem] text-ink-faint italic" aria-busy="true">
            Setting the table…
          </p>
        ) : (
          <div className="space-y-20 pt-14">
            <Vignette className="mx-auto max-w-sm">
              <PlaceSetting className="h-24 w-auto" />
            </Vignette>
            <CategoryBalance
              onClaim={claim}
              onEdit={(dish) => setDishTarget({ kind: 'edit', dish })}
              onDelete={(dish) => setConfirm({ kind: 'dish', dish })}
            />
            <Vignette>
              <ElvesParade className="h-auto w-full max-w-[19rem]" />
            </Vignette>
            <GuestList
              onEditDish={(dish) => setDishTarget({ kind: 'edit', dish })}
              onEdit={(r) => {
                setGuestEditing(r);
                setGuestOpen(true);
              }}
            />
            <Vignette>
              <Bells className="h-auto w-full max-w-[15rem]" />
            </Vignette>
            <RecipeHelperCard
              onOpen={() => {
                setRecipeDish('');
                setRecipeCategory(null);
                setRecipeAuto(false);
                setRecipeOpen(true);
              }}
            />
          </div>
        )}

        <footer className="mt-24 text-center">
          <div className="font-display flex flex-wrap items-center justify-center gap-x-8 text-[1.2rem] text-ink-soft">
            {(p.myRsvp || myDishes.length > 0) && (
              <button type="button" onClick={() => setConfirm({ kind: 'leave' })} className="min-h-11 underline decoration-rule underline-offset-4 hover:text-wine">
                Leave
              </button>
            )}
            {!p.isHost && (
              <button type="button" onClick={() => setPinOpen(true)} className="min-h-11 underline decoration-rule underline-offset-4 hover:text-wine">
                Host
              </button>
            )}
          </div>
          <div className="mt-12 flex flex-col items-center">
            <p className="signoff text-[2rem] leading-[1.5]">With love, the Phamily</p>
            {/* a quick pen flourish under the signature */}
            <svg viewBox="0 0 160 14" className="mt-1 h-3.5 w-40 text-ink" aria-hidden>
              <path
                d="M6 9 C38 4 70 10 104 6 C122 4 138 3.6 150 5.6 C144 6.6 140 8.6 141 10.4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.85"
              />
            </svg>
          </div>
        </footer>
      </main>

      {/* Sticky one-tap actions on phones once the header scrolls away */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-paper/95 px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm transition duration-300 sm:hidden ${
          showDock ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'
        }`}
        aria-hidden={!showDock}
      >
        <div className="mx-auto flex max-w-md items-center gap-3">
          <Button tabIndex={showDock ? 0 : -1} arrow onClick={() => claim()} className="flex-1 font-display !text-[1.4rem] !font-medium !tracking-normal !normal-case">
            Claim a dish
          </Button>
          <Button tabIndex={showDock ? 0 : -1} variant="secondary" onClick={() => setGeneratorOpen(true)} className="shrink-0 !px-4 font-display !text-[1.4rem] !font-medium !tracking-normal !normal-case">
            <Lightbulb className="size-4" strokeWidth={1.75} aria-hidden />
            Ideas
          </Button>
        </div>
      </div>

      <DishForm
        target={dishTarget}
        onClose={() => setDishTarget(null)}
        onSaved={(isNew) => {
          toast.success(isNew ? 'Claimed. Thank you.' : 'Saved.');
        }}
        onDelete={(dish) => setConfirm({ kind: 'dish', dish })}
        onRecipeHelp={(name, category) => {
          setRecipeDish(name);
          setRecipeCategory(category);
          setRecipeAuto(true);
          setRecipeOpen(true);
        }}
      />
      <RecipeAssistant
        open={recipeOpen}
        initialDish={recipeDish}
        autoGenerate={recipeAuto}
        onClose={() => setRecipeOpen(false)}
        onClaim={async (c) => {
          // Claim straight from the recipe: no second form to fill in.
          setRecipeOpen(false);
          const ok = await p.saveDish({
            guest_name: (p.myRsvp?.name || store.get(KEYS.name) || 'A guest').slice(0, LIMITS.name),
            dish_name: c.dishName.slice(0, LIMITS.dish),
            category: recipeCategory ?? c.category,
            tags: c.tags,
            notes: c.notes.slice(0, LIMITS.notes),
          });
          if (ok) toast.success('Claimed. Thank you.');
        }}
      />
      <GuestForm
        open={guestOpen}
        editing={guestEditing}
        onClose={() => setGuestOpen(false)}
        onRemove={(rsvp) => setConfirm(rsvp.user_id === p.userId ? { kind: 'leave' } : { kind: 'rsvp', rsvp })}
      />
      <IdeaGenerator
        open={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        onPick={(i) => {
          setGeneratorOpen(false);
          setRecipeDish(i.dishName);
          setRecipeCategory(i.category);
          setRecipeAuto(true);
          setRecipeOpen(true);
        }}
      />
      <HostPinDialog open={pinOpen} onClose={() => setPinOpen(false)} />
      <EventEditor open={eventOpen} onClose={() => setEventOpen(false)} />
      <TargetsEditor open={targetsOpen} onClose={() => setTargetsOpen(false)} />
      <RecentlyRemoved open={removedOpen} onClose={() => setRemovedOpen(false)} />

      <Sheet
        open={!!confirm}
        onClose={() => setConfirm(null)}
        kicker={confirm?.kind === 'dish' ? 'The menu' : 'The guest list'}
        title={confirm?.kind === 'leave' ? 'Leave the dinner?' : confirm?.kind === 'rsvp' ? 'Remove this guest?' : 'Remove this dish?'}
      >
        <p className="font-display mb-9 text-[1.25rem] leading-snug text-ink-soft italic">
          {confirm?.kind === 'dish' && <>{confirm.dish.dish_name} will come off everyone's menu. The host can bring it back.</>}
          {confirm?.kind === 'rsvp' && `${confirm.rsvp.name} will come off the guest list. Their dishes stay on the menu. You can restore them from Recently removed.`}
          {confirm?.kind === 'leave' &&
            (myDishes.length > 0
              ? `You'll come off the guest list, and your ${myDishes.length === 1 ? 'dish' : `${myDishes.length} dishes`} will be removed from the menu. If you change your mind, the host can restore ${myDishes.length === 1 ? 'it' : 'them'}.`
              : "You'll come off the guest list. If you change your mind, the host can restore you.")}
        </p>
        <Button
          className="w-full"
          onClick={async () => {
            const c = confirm;
            setConfirm(null);
            if (!c) return;
            if (c.kind === 'leave') return void leave();
            const ok = c.kind === 'dish' ? await p.removeDish(c.dish) : await p.removeRsvp(c.rsvp);
            if (ok) toast.info('Removed.');
          }}
        >
          {confirm?.kind === 'leave' ? 'Leave' : 'Remove'}
        </Button>
        <div className="mt-3 text-center">
          <Button variant="link" onClick={() => setConfirm(null)}>
            {confirm?.kind === 'leave' ? 'Stay' : 'Keep it'}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
