import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createBackend } from '../lib/backend';
import { DEFAULT_EVENT } from '../lib/constants';
import type {
  Backend,
  Connection,
  Dish,
  DishInput,
  EventDetails,
  EventPatch,
  Removed,
  RowChange,
  Rsvp,
  RsvpInput,
} from '../lib/types';
import { KEYS, friendlyError, removeById, store, upsertById, uuid } from '../lib/util';
import { useToast } from './toasts';

interface State {
  phase: 'loading' | 'ready' | 'error';
  error: string;
  userId: string;
  isHost: boolean;
  connection: Connection;
  event: EventDetails;
  dishes: Dish[];
  rsvps: Rsvp[];
}

export interface PotluckApi extends State {
  mode: Backend['mode'];
  myRsvp: Rsvp | undefined;
  canEdit(row: { user_id: string }): boolean;
  saveDish(input: DishInput, existing?: Dish): Promise<boolean>;
  /** Removes a dish (soft delete; a host can restore it). */
  removeDish(dish: Dish): Promise<boolean>;
  saveRsvp(input: RsvpInput, existing?: Rsvp): Promise<boolean>;
  /** Host: take someone off the guest list (soft delete). */
  removeRsvp(rsvp: Rsvp): Promise<boolean>;
  /** Take this guest and their dishes off the board (soft delete; a host can restore them). */
  leave(): Promise<boolean>;
  updateEvent(patch: EventPatch): Promise<boolean>;
  verifyHostPin(pin: string): Promise<boolean>;
  leaveHost(): Promise<void>;
  /** Host: what was removed in the last `days` days. */
  fetchRemoved(days: number): Promise<Removed>;
  restoreDish(dish: Dish): Promise<void>;
  restoreRsvp(rsvp: Rsvp): Promise<void>;
  mergeGuests(fromGuest: string, intoGuest: string): Promise<void>;
  accessToken(): Promise<string | null>;
  /** After "Yes, that's me": this device becomes the guest on the list with this name. */
  joinAs(name: string): Promise<void>;
  /** Fresh identity on this device ("Not you?"). */
  resetIdentity(): Promise<void>;
  resetDemo?: () => void;
}

const Ctx = createContext<PotluckApi | null>(null);

export function PotluckProvider({ children }: { children: ReactNode }) {
  const backend = useMemo(() => createBackend(), []);
  const toast = useToast();
  const [state, setState] = useState<State>({
    phase: 'loading',
    error: '',
    userId: '',
    isHost: false,
    connection: 'connecting',
    event: DEFAULT_EVENT,
    dishes: [],
    rsvps: [],
  });
  const stateRef = useRef(state);
  stateRef.current = state;

  const refresh = useCallback(async () => {
    try {
      const snap = await backend.fetchAll();
      setState((s) => ({ ...s, ...snap, phase: 'ready' }));
    } catch {
      /* keep what we have; realtime/visibility will retry */
    }
  }, [backend]);

  const applyChange = useCallback((c: RowChange) => {
    setState((s) => {
      if (c.kind === 'delete') {
        if (c.table === 'dishes') return { ...s, dishes: removeById(s.dishes, c.id) };
        if (c.table === 'rsvps') return { ...s, rsvps: removeById(s.rsvps, c.id) };
        return s;
      }
      // A soft delete arrives as an update with deleted_at set; a restore clears it.
      if (c.table === 'dishes')
        return { ...s, dishes: c.row.deleted_at ? removeById(s.dishes, c.row.id) : upsertById(s.dishes, c.row) };
      if (c.table === 'rsvps')
        return { ...s, rsvps: c.row.deleted_at ? removeById(s.rsvps, c.row.id) : upsertById(s.rsvps, c.row) };
      return { ...s, event: { ...s.event, ...c.row } };
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};
    (async () => {
      try {
        // If signing in hangs (a stuck network or browser storage), show the retry screen instead of waiting forever.
        const userId = await Promise.race([
          backend.init(),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Couldn't connect. Check your connection and try again.")), 15_000),
          ),
        ]);
        if (cancelled) return;
        const [snap, isHost] = await Promise.all([backend.fetchAll(), backend.fetchIsHost()]);
        if (cancelled) return;
        setState((s) => ({ ...s, ...snap, userId, isHost, phase: 'ready' }));
        unsubscribe = backend.subscribe(applyChange, () => void refresh(), (connection) =>
          setState((s) => ({ ...s, connection })),
        );
      } catch (e) {
        if (!cancelled) setState((s) => ({ ...s, phase: 'error', error: friendlyError(e) }));
      }
    })();
    // Phones freeze background tabs (WhatsApp in-app browser especially): resync on return.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && stateRef.current.phase === 'ready') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      cancelled = true;
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [backend, applyChange, refresh]);

  /** Apply locally first, write in the background, roll back with a friendly message on failure. */
  const optimistic = useCallback(
    async (apply: (s: State) => State, rollback: (s: State) => State, write: () => Promise<void>) => {
      setState(apply);
      try {
        await write();
        return true;
      } catch (e) {
        setState(rollback);
        toast.error(friendlyError(e));
        return false;
      }
    },
    [toast],
  );

  const api = useMemo<PotluckApi>(() => {
    const now = () => new Date().toISOString();
    const isMine = (row: { user_id: string }) => row.user_id === state.userId;
    return {
      ...state,
      mode: backend.mode,
      myRsvp: state.rsvps.find(isMine),
      canEdit: (row) => isMine(row) || state.isHost,

      saveDish(input, existing) {
        const row: Dish = existing
          ? { ...existing, ...input, updated_at: now() }
          : {
              id: uuid(),
              user_id: state.userId,
              ...input,
              created_at: now(),
              updated_at: now(),
              deleted_at: null,
            };
        return optimistic(
          (s) => ({ ...s, dishes: upsertById(s.dishes, row) }),
          (s) => ({ ...s, dishes: existing ? upsertById(s.dishes, existing) : removeById(s.dishes, row.id) }),
          () => backend.saveDish(row, !existing),
        );
      },

      removeDish(dish) {
        return optimistic(
          (s) => ({ ...s, dishes: removeById(s.dishes, dish.id) }),
          (s) => ({ ...s, dishes: upsertById(s.dishes, dish) }),
          () => backend.removeDish(dish.id, now()),
        );
      },

      saveRsvp(input, existing) {
        const row: Rsvp = existing
          ? { ...existing, ...input, updated_at: now() }
          : { id: uuid(), user_id: state.userId, ...input, created_at: now(), updated_at: now(), deleted_at: null };
        if (!existing || isMine(existing)) store.set(KEYS.name, input.name);
        return optimistic(
          (s) => ({ ...s, rsvps: upsertById(s.rsvps, row) }),
          (s) => ({ ...s, rsvps: existing ? upsertById(s.rsvps, existing) : removeById(s.rsvps, row.id) }),
          () => backend.saveRsvp(row, !existing),
        );
      },

      removeRsvp(rsvp) {
        return optimistic(
          (s) => ({ ...s, rsvps: removeById(s.rsvps, rsvp.id) }),
          (s) => ({ ...s, rsvps: upsertById(s.rsvps, rsvp) }),
          () => backend.removeRsvp(rsvp.id, now()),
        );
      },

      leave() {
        const mine = { dishes: state.dishes.filter(isMine), rsvps: state.rsvps.filter(isMine) };
        return optimistic(
          (s) => ({ ...s, dishes: s.dishes.filter((d) => !isMine(d)), rsvps: s.rsvps.filter((r) => !isMine(r)) }),
          (s) => ({
            ...s,
            dishes: mine.dishes.reduce((list, d) => upsertById(list, d), s.dishes),
            rsvps: mine.rsvps.reduce((list, r) => upsertById(list, r), s.rsvps),
          }),
          () => backend.leave(now()),
        );
      },

      updateEvent(patch) {
        const before = state.event;
        return optimistic(
          (s) => ({ ...s, event: { ...s.event, ...patch } }),
          (s) => ({ ...s, event: before }),
          () => backend.updateEvent(patch),
        );
      },

      async verifyHostPin(pin) {
        const ok = await backend.verifyHostPin(pin);
        if (ok) setState((s) => ({ ...s, isHost: true }));
        return ok;
      },

      async leaveHost() {
        await backend.leaveHost();
        setState((s) => ({ ...s, isHost: false }));
      },

      fetchRemoved: (days) => backend.fetchRemoved(new Date(Date.now() - days * 86_400_000).toISOString()),

      async restoreDish(dish) {
        await backend.restoreDish(dish.id);
        await refresh();
      },

      async restoreRsvp(rsvp) {
        await backend.restoreRsvp(rsvp);
        await refresh();
      },

      async mergeGuests(fromGuest, intoGuest) {
        await backend.mergeGuests(fromGuest, intoGuest);
        await refresh();
      },

      accessToken: () => backend.accessToken(),

      async joinAs(name) {
        const id = await backend.joinAs(name);
        const [snap, isHost] = await Promise.all([backend.fetchAll(), backend.fetchIsHost()]);
        setState((s) => ({ ...s, ...snap, userId: id, isHost }));
      },

      async resetIdentity() {
        const id = await backend.resetIdentity();
        setState((s) => ({ ...s, userId: id, isHost: false }));
      },

      resetDemo: backend.resetDemo
        ? () => {
            backend.resetDemo!();
            void refresh();
          }
        : undefined,
    };
  }, [state, backend, optimistic, refresh]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function usePotluck(): PotluckApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePotluck outside PotluckProvider');
  return ctx;
}
