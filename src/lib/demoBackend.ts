import { DEFAULT_EVENT } from './constants';
import type { Backend, Dish, EventDetails, Rsvp, Snapshot } from './types';
import { store, uuid } from './util';

/**
 * Demo Mode: everything lives in localStorage, so the app works with no
 * Supabase project. Other tabs in the same browser update live via the
 * `storage` event, and the rules mirror the real database: owners and hosts
 * can remove (soft delete), only hosts can restore, one active guest per name.
 */

const DATA_KEY = 'phamily.demo.data.v8';
const UID_KEY = 'phamily.demo.uid';

interface DemoData extends Snapshot {
  hosts: string[];
  /** Devices that act as another guest: device id -> guest id. */
  aliases: Record<string, string>;
}

export const SAMPLE_PREFIX = 'sample-';

function iso(minutesAgo: number) {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

function seed(): DemoData {
  const dish = (
    n: number,
    who: string,
    dish_name: string,
    category: Dish['category'],
    tags: Dish['tags'],
    notes = '',
  ): Dish => ({
    id: `${SAMPLE_PREFIX}dish-${n}`,
    user_id: `${SAMPLE_PREFIX}${who.toLowerCase().replace(/\W+/g, '-')}`,
    guest_name: who,
    dish_name,
    category,
    tags,
    notes,
    created_at: iso(600 - n * 30),
    updated_at: iso(600 - n * 30),
    deleted_at: null,
  });
  const rsvp = (n: number, name: string): Rsvp => ({
    id: `${SAMPLE_PREFIX}rsvp-${n}`,
    user_id: `${SAMPLE_PREFIX}${name.toLowerCase().replace(/\W+/g, '-')}`,
    name,
    created_at: iso(700 - n * 30),
    updated_at: iso(700 - n * 30),
    deleted_at: null,
  });
  return {
    event: { ...DEFAULT_EVENT, updated_at: iso(800) },
    dishes: [
      dish(1, 'Auntie Mai', 'Sage & onion stuffing', 'sides', [], 'A big tray, crispy on top'),
      dish(2, 'Uncle Tuan', 'Honey-glazed roast turkey', 'mains', ['gluten_free', 'dairy_free'], 'Needs 15 mins in the oven'),
      dish(3, 'Grandma Hoa', 'Rosemary roast potatoes', 'sides', ['vegan', 'vegetarian', 'gluten_free', 'dairy_free']),
      dish(4, 'Linh', 'Christmas pudding', 'desserts', ['vegetarian', 'contains_alcohol'], 'Serves 10. Brandy butter on the side'),
      dish(5, 'Kevin', 'Mulled wine', 'drinks', ['vegan', 'vegetarian', 'contains_alcohol'], 'Bringing a flask of a non-alcoholic one too'),
    ],
    rsvps: [
      rsvp(1, 'Auntie Mai'),
      rsvp(2, 'Uncle Tuan'),
      rsvp(3, 'Grandma Hoa'),
      rsvp(4, 'Linh'),
      rsvp(5, 'Kevin'),
      rsvp(6, 'Cousin Bao'),
    ],
    hosts: [],
    aliases: {},
  };
}

function load(): DemoData {
  const raw = store.get(DATA_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as DemoData;
    } catch {
      /* fall through and reseed */
    }
  }
  const fresh = seed();
  store.set(DATA_KEY, JSON.stringify(fresh));
  return fresh;
}

function save(d: DemoData) {
  store.set(DATA_KEY, JSON.stringify(d));
}

const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const active = <T extends { deleted_at: string | null }>(rows: T[]) => rows.filter((r) => !r.deleted_at);

/** Mirrors the database's unique index on active guest names. */
function assertNameFree(d: DemoData, name: string, exceptId?: string) {
  if (active(d.rsvps).some((r) => r.id !== exceptId && norm(r.name) === norm(name))) throw new Error('NAME_TAKEN');
}

export function createDemoBackend(): Backend {
  // The device id is fixed; it may act as another guest after "Yes, that's me".
  let device = store.get(UID_KEY) ?? '';
  if (!device) {
    device = uuid();
    store.set(UID_KEY, device);
  }
  const me = (d = load()) => d.aliases?.[device] ?? device;
  const isHost = (d: DemoData) => d.hosts.includes(device) || d.hosts.includes(me(d));
  const canEdit = (d: DemoData, ownerId: string) => ownerId === me(d) || isHost(d);
  const stamp = () => new Date().toISOString();

  return {
    mode: 'demo',

    async init() {
      return me();
    },

    async accessToken() {
      return null;
    },

    async fetchAll() {
      const d = load();
      return clone({ event: d.event, dishes: active(d.dishes), rsvps: active(d.rsvps) });
    },

    async fetchIsHost() {
      return isHost(load());
    },

    subscribe(_onChange, onResync, onConnection) {
      onConnection('live');
      const onStorage = (e: StorageEvent) => {
        if (e.key === DATA_KEY) onResync();
      };
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    },

    async saveDish(dish, isNew) {
      await wait();
      const d = load();
      const existing = d.dishes.find((x) => x.id === dish.id);
      if (isNew) {
        if (dish.user_id !== me(d)) throw new Error('NOT_ALLOWED');
        d.dishes.push({ ...dish, deleted_at: null });
      } else {
        if (!existing || !canEdit(d, existing.user_id)) throw new Error('NOT_ALLOWED');
        if (existing.deleted_at && !isHost(d)) throw new Error('NOT_ALLOWED');
        Object.assign(existing, { ...dish, user_id: existing.user_id, deleted_at: existing.deleted_at, updated_at: stamp() });
      }
      save(d);
    },

    async removeDish(id, at) {
      await wait();
      const d = load();
      const existing = d.dishes.find((x) => x.id === id);
      if (!existing || !canEdit(d, existing.user_id)) throw new Error('NOT_ALLOWED');
      if (existing.deleted_at && !isHost(d)) throw new Error('NOT_ALLOWED');
      existing.deleted_at = at;
      save(d);
    },

    async saveRsvp(r, isNew) {
      await wait();
      const d = load();
      const mineAlready = active(d.rsvps).find((x) => x.user_id === r.user_id);
      if (isNew && !mineAlready) {
        if (r.user_id !== me(d)) throw new Error('NOT_ALLOWED');
        assertNameFree(d, r.name);
        d.rsvps.push({ ...r, deleted_at: null });
      } else {
        const existing = isNew ? mineAlready : d.rsvps.find((x) => x.id === r.id);
        if (!existing || !canEdit(d, existing.user_id)) throw new Error('NOT_ALLOWED');
        if (existing.deleted_at && !isHost(d)) throw new Error('NOT_ALLOWED');
        assertNameFree(d, r.name, existing.id);
        Object.assign(existing, { name: r.name, updated_at: stamp() });
      }
      save(d);
    },

    async removeRsvp(id, at) {
      await wait();
      const d = load();
      const existing = d.rsvps.find((x) => x.id === id);
      if (!existing || !canEdit(d, existing.user_id)) throw new Error('NOT_ALLOWED');
      if (existing.deleted_at && !isHost(d)) throw new Error('NOT_ALLOWED');
      existing.deleted_at = at;
      save(d);
    },

    async leave(at) {
      await wait();
      const d = load();
      const uid = me(d);
      for (const x of d.dishes) if (x.user_id === uid && !x.deleted_at) x.deleted_at = at;
      for (const x of d.rsvps) if (x.user_id === uid && !x.deleted_at) x.deleted_at = at;
      save(d);
    },

    async updateEvent(patch) {
      await wait();
      const d = load();
      if (!isHost(d)) throw new Error('NOT_ALLOWED');
      d.event = { ...d.event, ...patch, updated_at: stamp() } as EventDetails;
      save(d);
    },

    async verifyHostPin(pin) {
      await wait(400);
      // Demo Mode has no server, so there is no real PIN: any 4 to 8 digits unlock.
      if (!/^\d{4,8}$/.test(pin.trim())) return false;
      const d = load();
      if (!d.hosts.includes(device)) d.hosts.push(device);
      save(d);
      return true;
    },

    async leaveHost() {
      const d = load();
      d.hosts = d.hosts.filter((h) => h !== device && h !== me(d));
      save(d);
    },

    async fetchRemoved(since) {
      const d = load();
      const recent = <T extends { deleted_at: string | null }>(rows: T[]) =>
        rows.filter((r) => r.deleted_at && r.deleted_at >= since).sort((a, b) => (a.deleted_at! < b.deleted_at! ? 1 : -1));
      return clone({ dishes: recent(d.dishes), rsvps: recent(d.rsvps) });
    },

    async restoreDish(id) {
      await wait();
      const d = load();
      if (!isHost(d)) throw new Error('Only the host can restore removed entries.');
      const x = d.dishes.find((y) => y.id === id);
      if (!x) throw new Error('NOT_ALLOWED');
      x.deleted_at = null;
      save(d);
    },

    async restoreRsvp(r) {
      await wait();
      const d = load();
      if (!isHost(d)) throw new Error('Only the host can restore removed entries.');
      const x = d.rsvps.find((y) => y.id === r.id);
      if (!x) throw new Error('NOT_ALLOWED');
      assertNameFree(d, x.name, x.id);
      if (active(d.rsvps).some((y) => y.user_id === x.user_id)) {
        throw new Error('That guest is already back on the list from another device.');
      }
      const when = x.deleted_at;
      x.deleted_at = null;
      for (const dish of d.dishes) if (dish.user_id === x.user_id && when && dish.deleted_at === when) dish.deleted_at = null;
      save(d);
    },

    async mergeGuests(fromGuest, intoGuest) {
      await wait();
      const d = load();
      if (!isHost(d)) throw new Error('Only the host can merge guests.');
      if (fromGuest === intoGuest) throw new Error('Pick two different guests.');
      if (!active(d.rsvps).some((r) => r.user_id === intoGuest)) throw new Error('That guest is not on the list.');
      const at = stamp();
      for (const x of d.dishes) if (x.user_id === fromGuest) x.user_id = intoGuest;
      for (const x of d.rsvps) if (x.user_id === fromGuest && !x.deleted_at) x.deleted_at = at;
      for (const k of Object.keys(d.aliases)) if (d.aliases[k] === fromGuest) d.aliases[k] = intoGuest;
      d.aliases[fromGuest] = intoGuest;
      if (d.hosts.includes(fromGuest) && !d.hosts.includes(intoGuest)) d.hosts.push(intoGuest);
      save(d);
    },

    async joinAs(name) {
      const d = load();
      const target = active(d.rsvps).find((r) => norm(r.name) === norm(name))?.user_id;
      if (!target) throw new Error('Nobody called that is on the guest list.');
      const cur = me(d);
      if (target === cur) return cur;
      if (!active(d.rsvps).some((r) => r.user_id === cur)) {
        // This device had no entry of its own: same person, so bring its dishes along.
        for (const x of d.dishes) if (x.user_id === cur && !x.deleted_at) x.user_id = target;
        if (d.hosts.includes(cur) && !d.hosts.includes(target)) d.hosts.push(target);
      }
      if (target === device) delete d.aliases[device];
      else d.aliases[device] = target;
      save(d);
      return target;
    },

    async resetIdentity() {
      device = uuid();
      store.set(UID_KEY, device);
      return device;
    },

    resetDemo() {
      save(seed());
    },
  };
}
