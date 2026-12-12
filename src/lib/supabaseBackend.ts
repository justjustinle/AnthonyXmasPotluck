import { createClient } from '@supabase/supabase-js';
import type { Backend, Dish, EventDetails, Rsvp, RowChange } from './types';

function check(error: { message: string; code?: string } | null) {
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
}

/** A unique-index clash on the guest list's active names means the name is taken. */
const nameTaken = (error: { code?: string; message: string } | null) =>
  error?.code === '23505' && /rsvps_active_name_uidx/.test(error.message);

/** PostgREST returns 200 with zero rows when RLS hides the row, so treat that as "not allowed". */
function requireRows(data: unknown[] | null) {
  if (!data || data.length === 0) throw new Error('NOT_ALLOWED');
}

export function createSupabaseBackend(url: string, anonKey: string): Backend {
  const sb = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'phamily-auth' },
  });
  let initPromise: Promise<string> | null = null;
  let authUid = ''; // this browser's anonymous user
  let uid = ''; // the guest this browser acts as (may be linked to another device's guest)
  const whoami = async () => {
    const { data, error } = await sb.rpc('my_owner_uid');
    check(error);
    uid = String(data ?? authUid);
    return uid;
  };

  return {
    mode: 'live',

    init() {
      initPromise ??= (async () => {
        const { data } = await sb.auth.getSession();
        let session = data.session;
        if (!session) {
          const res = await sb.auth.signInAnonymously();
          check(res.error);
          session = res.data.session;
        }
        if (!session) throw new Error('Could not start a guest session.');
        authUid = session.user.id;
        return whoami();
      })().catch((e) => {
        initPromise = null;
        throw e;
      });
      return initPromise;
    },

    async accessToken() {
      const { data } = await sb.auth.getSession();
      return data.session?.access_token ?? null;
    },

    async fetchAll() {
      // The active_* views leave out soft-deleted rows.
      const [ev, dishes, rsvps] = await Promise.all([
        sb.from('event_details').select('*').eq('id', 1).single(),
        sb.from('active_dishes').select('*').order('created_at'),
        sb.from('active_rsvps').select('*').order('created_at'),
      ]);
      check(ev.error);
      check(dishes.error);
      check(rsvps.error);
      return {
        event: ev.data as EventDetails,
        dishes: (dishes.data ?? []) as Dish[],
        rsvps: (rsvps.data ?? []) as Rsvp[],
      };
    },

    async fetchIsHost() {
      const { data, error } = await sb.rpc('is_host');
      check(error);
      return data === true;
    },

    subscribe(onChange, onResync, onConnection) {
      onConnection('connecting');
      const handle = (table: 'dishes' | 'rsvps' | 'event_details') => (p: {
        eventType: string;
        new: Record<string, unknown>;
        old: Record<string, unknown>;
      }) => {
        if (p.eventType === 'DELETE') {
          const id = p.old?.id;
          if (id != null) onChange({ table, kind: 'delete', id: String(id) });
        } else {
          onChange({ table, kind: 'upsert', row: p.new } as unknown as RowChange);
        }
      };
      const channel = sb
        .channel('potluck-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'dishes' }, handle('dishes'))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'rsvps' }, handle('rsvps'))
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'event_details' },
          handle('event_details'),
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            onConnection('live');
            // Catch anything that changed while we were (re)connecting.
            onResync();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            onConnection('offline');
          }
        });
      return () => {
        void sb.removeChannel(channel);
      };
    },

    async saveDish(d, isNew) {
      if (isNew) {
        const { error } = await sb.from('dishes').insert({
          id: d.id,
          user_id: d.user_id,
          guest_name: d.guest_name,
          dish_name: d.dish_name,
          category: d.category,
          tags: d.tags,
          notes: d.notes,
        });
        check(error);
      } else {
        const { data, error } = await sb
          .from('dishes')
          .update({
            guest_name: d.guest_name,
            dish_name: d.dish_name,
            category: d.category,
            tags: d.tags,
            notes: d.notes,
          })
          .eq('id', d.id)
          .select('id');
        check(error);
        requireRows(data);
      }
    },

    async removeDish(id, at) {
      const { data, error } = await sb.from('dishes').update({ deleted_at: at }).eq('id', id).select('id');
      check(error);
      requireRows(data);
    },

    async saveRsvp(r, isNew) {
      const fields = { name: r.name };
      if (isNew) {
        const { error } = await sb.from('rsvps').insert({ id: r.id, user_id: r.user_id, ...fields });
        if (nameTaken(error)) throw new Error('NAME_TAKEN');
        if (error?.code === '23505') {
          // Already on the list from this identity (e.g. another tab): update instead.
          const res = await sb
            .from('rsvps')
            .update(fields)
            .eq('user_id', r.user_id)
            .is('deleted_at', null)
            .select('id');
          if (nameTaken(res.error)) throw new Error('NAME_TAKEN');
          check(res.error);
          requireRows(res.data);
          return;
        }
        check(error);
      } else {
        const { data, error } = await sb.from('rsvps').update(fields).eq('id', r.id).select('id');
        if (nameTaken(error)) throw new Error('NAME_TAKEN');
        check(error);
        requireRows(data);
      }
    },

    async removeRsvp(id, at) {
      const { data, error } = await sb.from('rsvps').update({ deleted_at: at }).eq('id', id).select('id');
      check(error);
      requireRows(data);
    },

    async leave(at) {
      const dishes = await sb.from('dishes').update({ deleted_at: at }).eq('user_id', uid).is('deleted_at', null);
      check(dishes.error);
      const rsvp = await sb.from('rsvps').update({ deleted_at: at }).eq('user_id', uid).is('deleted_at', null);
      check(rsvp.error);
    },

    async updateEvent(patch) {
      const { data, error } = await sb.from('event_details').update(patch).eq('id', 1).select('id');
      check(error);
      requireRows(data);
    },

    async verifyHostPin(pin) {
      const { data, error } = await sb.rpc('verify_host_pin', { pin });
      check(error);
      return data === true;
    },

    async leaveHost() {
      const { error } = await sb.from('hosts').delete().in('user_id', [authUid, uid]);
      check(error);
    },

    async fetchRemoved(since) {
      const [dishes, rsvps] = await Promise.all([
        sb.from('dishes').select('*').gte('deleted_at', since).order('deleted_at', { ascending: false }),
        sb.from('rsvps').select('*').gte('deleted_at', since).order('deleted_at', { ascending: false }),
      ]);
      check(dishes.error);
      check(rsvps.error);
      return { dishes: (dishes.data ?? []) as Dish[], rsvps: (rsvps.data ?? []) as Rsvp[] };
    },

    async restoreDish(id) {
      const { data, error } = await sb.from('dishes').update({ deleted_at: null }).eq('id', id).select('id');
      check(error);
      requireRows(data);
    },

    async restoreRsvp(r) {
      const { data, error } = await sb.from('rsvps').update({ deleted_at: null }).eq('id', r.id).select('id');
      if (nameTaken(error)) throw new Error('NAME_TAKEN');
      if (error?.code === '23505') throw new Error('That guest is already back on the list from another device.');
      check(error);
      requireRows(data);
      if (r.deleted_at) {
        const res = await sb
          .from('dishes')
          .update({ deleted_at: null })
          .eq('user_id', r.user_id)
          .eq('deleted_at', r.deleted_at);
        check(res.error);
      }
    },

    async mergeGuests(fromGuest, intoGuest) {
      const { error } = await sb.rpc('merge_guests', { from_guest: fromGuest, into_guest: intoGuest });
      check(error);
    },

    async joinAs(name) {
      const { data, error } = await sb.rpc('join_as_guest', { guest_name: name });
      check(error);
      uid = String(data ?? uid);
      return uid;
    },

    async resetIdentity() {
      await sb.auth.signOut({ scope: 'local' });
      const res = await sb.auth.signInAnonymously();
      check(res.error);
      if (!res.data.session) throw new Error('Could not start a guest session.');
      authUid = res.data.session.user.id;
      initPromise = Promise.resolve(authUid);
      return whoami();
    },
  };
}
