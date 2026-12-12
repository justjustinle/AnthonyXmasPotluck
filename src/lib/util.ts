import { CATEGORIES, DEFAULT_TARGETS } from './constants';
import type { CategoryId, Dish, EventDetails, Rsvp } from './types';

/** UUID v4 that also works on plain-http LAN addresses (crypto.randomUUID needs HTTPS). */
export function uuid(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** localStorage that never throws (private mode, blocked storage, in-app browsers). */
export const store = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* ignore */
    }
  },
  remove(key: string) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

export const KEYS = {
  name: 'potluck.name',
  theme: 'potluck.theme',
};

export function byCreated<T extends { created_at: string }>(a: T, b: T) {
  return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0;
}

export function upsertById<T extends { id: string; created_at: string }>(list: T[], row: T): T[] {
  const i = list.findIndex((x) => x.id === row.id);
  if (i === -1) return [...list, row].sort(byCreated);
  const next = list.slice();
  next[i] = row;
  return next;
}

export function removeById<T extends { id: string }>(list: T[], id: string): T[] {
  return list.filter((x) => x.id !== id);
}

export function formatEventDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function daysUntil(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86_400_000);
}

export function targetsOf(event: EventDetails): Record<CategoryId, number> {
  return { ...DEFAULT_TARGETS, ...(event.category_targets ?? {}) };
}

/** Case- and space-insensitive name, matching the database's normalise_name(). */
export function normName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** The guest on the list with this name, if any. */
export function guestNamed(rsvps: Rsvp[], name: string): Rsvp | undefined {
  const n = normName(name);
  return n ? rsvps.find((r) => normName(r.name) === n) : undefined;
}

/** Dishes still needed to hit every course target. */
export function dishesStillNeeded(dishes: Dish[], event: EventDetails): number {
  const counts = categoryCounts(dishes);
  const targets = targetsOf(event);
  return CATEGORIES.reduce((n, c) => n + Math.max(0, targets[c.id] - counts[c.id]), 0);
}

export function categoryCounts(dishes: Dish[]): Record<CategoryId, number> {
  const counts = { mains: 0, sides: 0, desserts: 0, drinks: 0 };
  for (const d of dishes) counts[d.category] += 1;
  return counts;
}

/** The category furthest below its target (null if everything is covered). */
export function neediestCategory(dishes: Dish[], event: EventDetails): CategoryId | null {
  const counts = categoryCounts(dishes);
  const targets = targetsOf(event);
  let best: CategoryId | null = null;
  let bestRatio = 1;
  for (const c of CATEGORIES) {
    const t = targets[c.id];
    if (t <= 0) continue;
    const ratio = counts[c.id] / t;
    if (ratio < bestRatio) {
      bestRatio = ratio;
      best = c.id;
    }
  }
  return best;
}

export function pageUrl(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function inviteMessage(event: EventDetails): string {
  return (
    `🎄 You're invited to ${event.title}!\n` +
    `📅 ${formatEventDate(event.event_date)}${event.event_time && event.event_time !== 'TBC' ? `, ${event.event_time}` : ''}\n` +
    (event.venue && event.venue !== 'TBC' ? `📍 ${event.venue}\n` : '') +
    `\n` +
    `Tap to join and claim a dish (no sign-up, just your name):\n${pageUrl()}`
  );
}

/** Clean text summary, formatted for WhatsApp (*bold*, _italic_). */
export function whatsappSummary(event: EventDetails, dishes: Dish[], rsvps: Rsvp[]): string {
  const targets = targetsOf(event);
  const counts = categoryCounts(dishes);
  const guests = rsvps;
  const lines: string[] = [];
  lines.push(`🎄 *${event.title}*`);
  lines.push(`📅 ${formatEventDate(event.event_date)} · 🕰️ ${event.event_time || 'TBC'}`);
  lines.push(`📍 ${event.venue || 'TBC'}`);
  if (event.host_note) lines.push(`📝 ${event.host_note}`);
  lines.push('');
  lines.push(`*MENU* (${dishes.length} dish${dishes.length === 1 ? '' : 'es'})`);
  for (const c of CATEGORIES) {
    const list = dishes.filter((d) => d.category === c.id);
    lines.push('');
    lines.push(`${c.emoji} *${c.label}* (${counts[c.id]}/${targets[c.id]})`);
    if (list.length === 0) lines.push('  _Nothing yet_');
    for (const d of list) {
      const who = rsvps.find((r) => r.user_id === d.user_id)?.name ?? d.guest_name;
      lines.push(`• ${d.dish_name} — ${who}`);
    }
  }
  const short = CATEGORIES.filter((c) => counts[c.id] < targets[c.id]).map(
    (c) => `${c.short} (${targets[c.id] - counts[c.id]} more)`,
  );
  if (short.length) {
    lines.push('');
    lines.push(`🙏 _Still needed: ${short.join(', ')}_`);
  }
  lines.push('');
  lines.push('*Signed up* (dishes claimed)');
  lines.push(
    guests.length
      ? guests.map((r) => `${r.name} (${dishes.filter((d) => d.user_id === r.user_id).length})`).join(', ')
      : '_Nobody yet_',
  );
  lines.push('');
  lines.push(pageUrl());
  return lines.join('\n');
}

export function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'string' ? e : '';
  if (msg === 'NOT_ALLOWED' || /row-level security|permission denied/i.test(msg))
    return 'You can only change your own entries.';
  if (msg === 'NAME_TAKEN')
    return "Someone with that name is already on the guest list. Add something to tell you apart, like \"Linh (Hai's side)\".";
  if (/fetch|network|Failed to|Load failed|timeout/i.test(msg))
    return "Couldn't reach the server. Check your connection and try again.";
  if (msg) return msg;
  return 'Something went wrong. Please try again.';
}
