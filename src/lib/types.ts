export type CategoryId = 'mains' | 'sides' | 'desserts' | 'drinks';

export type TagId =
  | 'vegetarian'
  | 'vegan'
  | 'gluten_free'
  | 'dairy_free'
  | 'contains_nuts'
  | 'contains_alcohol';

export interface Dish {
  id: string;
  user_id: string;
  guest_name: string;
  dish_name: string;
  category: CategoryId;
  tags: TagId[];
  notes: string;
  created_at: string;
  updated_at: string;
  /** Set when the dish was removed (soft delete). Hosts can restore it. */
  deleted_at: string | null;
}

export interface Rsvp {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
  /** Set when the guest left or was removed (soft delete). Hosts can restore it. */
  deleted_at: string | null;
}

export interface EventDetails {
  id: number;
  title: string;
  event_date: string; // YYYY-MM-DD
  event_time: string;
  venue: string;
  host_note: string;
  category_targets: Record<CategoryId, number>;
  updated_at: string;
}

export type DishInput = Pick<Dish, 'guest_name' | 'dish_name' | 'category' | 'tags' | 'notes'>;
export type RsvpInput = Pick<Rsvp, 'name'>;
export type EventPatch = Partial<
  Pick<EventDetails, 'title' | 'event_time' | 'venue' | 'host_note' | 'category_targets'>
>;

export interface Snapshot {
  event: EventDetails;
  dishes: Dish[];
  rsvps: Rsvp[];
}

/** Entries removed in the last few days, for the host's "Recently removed" list. */
export interface Removed {
  dishes: Dish[];
  rsvps: Rsvp[];
}

export type RowChange =
  | { table: 'dishes'; kind: 'upsert'; row: Dish }
  | { table: 'rsvps'; kind: 'upsert'; row: Rsvp }
  | { table: 'event_details'; kind: 'upsert'; row: EventDetails }
  | { table: 'dishes' | 'rsvps' | 'event_details'; kind: 'delete'; id: string };

export type Connection = 'connecting' | 'live' | 'offline';

/** Everything the UI needs from a data source. Implemented by Supabase and by Demo Mode. */
export interface Backend {
  mode: 'live' | 'demo';
  /** Signs in (anonymously) and resolves with this device's user id. */
  init(): Promise<string>;
  fetchAll(): Promise<Snapshot>;
  fetchIsHost(): Promise<boolean>;
  subscribe(
    onChange: (change: RowChange) => void,
    onResync: () => void,
    onConnection: (c: Connection) => void,
  ): () => void;
  saveDish(dish: Dish, isNew: boolean): Promise<void>;
  /** Soft delete: sets deleted_at. */
  removeDish(id: string, at: string): Promise<void>;
  saveRsvp(rsvp: Rsvp, isNew: boolean): Promise<void>;
  /** Soft delete one guest-list entry (host removal). */
  removeRsvp(id: string, at: string): Promise<void>;
  /** Soft delete this guest's dishes and guest-list entry, all with the same deleted_at. */
  leave(at: string): Promise<void>;
  updateEvent(patch: EventPatch): Promise<void>;
  verifyHostPin(pin: string): Promise<boolean>;
  leaveHost(): Promise<void>;
  /** Host: entries removed since `since` (ISO time). */
  fetchRemoved(since: string): Promise<Removed>;
  /** Host: bring back a dish. */
  restoreDish(id: string): Promise<void>;
  /** Host: bring back a guest, plus the dishes removed with them (same deleted_at). */
  restoreRsvp(rsvp: Rsvp): Promise<void>;
  /** Host: `fromGuest` and `intoGuest` are the same person. Moves dishes and devices, removes `fromGuest`. */
  mergeGuests(fromGuest: string, intoGuest: string): Promise<void>;
  /**
   * Called only after the person confirms "Yes, that's me": this device becomes the
   * active guest with this name. Resolves with the guest id this device now acts as.
   */
  joinAs(name: string): Promise<string>;
  /** Start a fresh identity on this device ("Not you?"). Resolves with the new guest id. */
  resetIdentity(): Promise<string>;
  /** Session token for calling our own serverless functions (null in Demo Mode). */
  accessToken(): Promise<string | null>;
  /** Demo only: wipe local data and reseed. */
  resetDemo?(): void;
}
