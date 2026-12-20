/**
 * /api/mcp — a read-only MCP server (Streamable HTTP, stateless JSON) for the potluck.
 *
 * Add https://<your-site>/api/mcp as a custom connector in Claude (or any MCP
 * client) to ask things like "what's still missing for dessert?" or "is anyone
 * already bringing sprouts?".
 *
 * It only reads what the page already shows to everyone (the event, the active
 * menu and guest list) with the public anon key, so it needs no login. It never
 * writes: claiming dishes stays on the page, where each guest has their own identity.
 * Without Supabase settings it answers from a small built-in sample menu.
 */
import { similarDishes } from '../src/lib/similar.js';
import type { CategoryId, Dish, EventDetails, Rsvp } from '../src/lib/types.js';

const SERVER_INFO = { name: 'anthony-xmas-potluck', title: "Anthony's Xmas Potluck", version: '1.0.0' };
const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const COURSES: { id: CategoryId; label: string }[] = [
  { id: 'mains', label: 'Mains' },
  { id: 'sides', label: 'Sides' },
  { id: 'desserts', label: 'Desserts' },
  { id: 'drinks', label: 'Drinks' },
];
const COURSE_IDS = COURSES.map((c) => c.id);
const TAG_LABEL: Record<string, string> = {
  vegetarian: 'vegetarian',
  vegan: 'vegan',
  gluten_free: 'gluten-free',
  dairy_free: 'dairy-free',
  contains_nuts: 'contains nuts',
  contains_alcohol: 'contains alcohol',
};

const INSTRUCTIONS = `Read-only view of Anthony's Xmas Potluck: the event details, the menu (dishes claimed by guests, grouped by course with targets) and the guest list. Use it to answer questions about who is coming, who is bringing what, what each course still needs and whether a dish idea is already taken. It cannot claim, change or remove dishes: send people to the potluck page for that.`;

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

interface Data {
  event: EventDetails;
  dishes: Dish[];
  rsvps: Rsvp[];
  sample: boolean;
}

async function rest<T>(url: string, anon: string, path: string): Promise<T> {
  const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/${path}`, {
    headers: { apikey: anon, authorization: `Bearer ${anon}` },
  });
  if (!res.ok) throw new Error(`Supabase ${path.split('?')[0]} failed: ${res.status}`);
  return (await res.json()) as T;
}

async function loadData(): Promise<Data> {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const anon = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) return sampleData();
  const [events, dishes, rsvps] = await Promise.all([
    rest<EventDetails[]>(url, anon, 'event_details?select=*&id=eq.1'),
    rest<Dish[]>(url, anon, 'active_dishes?select=*&order=created_at.asc'),
    rest<Rsvp[]>(url, anon, 'active_rsvps?select=*&order=created_at.asc'),
  ]);
  if (!events[0]) throw new Error('The event has not been set up yet.');
  return { event: events[0], dishes, rsvps, sample: false };
}

function sampleData(): Data {
  const at = new Date(0).toISOString();
  const guest = (id: string, name: string): Rsvp => ({ id, user_id: id, name, created_at: at, updated_at: at, deleted_at: null });
  const dish = (id: string, user: string, name: string, dish_name: string, category: CategoryId, tags: Dish['tags'] = []): Dish => ({
    id, user_id: user, guest_name: name, dish_name, category, tags, notes: '', created_at: at, updated_at: at, deleted_at: null,
  });
  return {
    sample: true,
    event: {
      id: 1,
      title: "Anthony's Xmas Potluck 2026",
      event_date: '2026-12-19',
      event_time: '5pm',
      venue: 'TBC',
      host_note: 'Bring your dish ready to serve, plus a serving spoon.',
      category_targets: { mains: 3, sides: 4, desserts: 3, drinks: 3 },
      updated_at: at,
    },
    rsvps: [guest('g1', 'Anthony'), guest('g2', 'Linh'), guest('g3', 'Sam')],
    dishes: [
      dish('d1', 'g1', 'Anthony', 'Honey-glazed ham', 'mains'),
      dish('d2', 'g2', 'Linh', 'Roast potatoes', 'sides', ['vegan', 'gluten_free']),
      dish('d3', 'g3', 'Sam', 'Mulled wine', 'drinks', ['contains_alcohol']),
    ],
  };
}

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

const courseOf = (id: string) => COURSES.find((c) => c.id === id)?.label ?? id;
const describeDish = (d: Dish) => {
  const extras = [...d.tags.map((t) => TAG_LABEL[t] ?? t), d.notes.trim()].filter(Boolean);
  return `${d.dish_name} (${d.guest_name}${extras.length ? `; ${extras.join(', ')}` : ''})`;
};
const sampleNote = (data: Data) => (data.sample ? '\n\n(Sample data: this site has no database connected yet.)' : '');

function courseStatus(data: Data, course: CategoryId) {
  const dishes = data.dishes.filter((d) => d.category === course);
  const target = data.event.category_targets?.[course] ?? 0;
  return { dishes, target, needed: Math.max(0, target - dishes.length) };
}

const courseArg = {
  type: 'string',
  enum: COURSE_IDS,
  description: 'Optional: one course (mains, sides, desserts or drinks). Leave out for all courses.',
};

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

type ToolResult = { text: string; structured: Record<string, unknown> };

const TOOLS: {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  run: (data: Data, args: Record<string, unknown>) => ToolResult;
}[] = [
  {
    name: 'get_event',
    title: 'Event details',
    description: 'The potluck itself: title, date, time, venue, the host note and how many guests are coming.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: (data) => {
      const e = data.event;
      const date = new Date(`${e.event_date}T12:00:00Z`).toLocaleDateString('en-GB', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
      });
      const text = [
        e.title,
        `When: ${date}, ${e.event_time}`,
        `Where: ${e.venue}`,
        e.host_note ? `Host note: ${e.host_note}` : '',
        `Guests coming: ${data.rsvps.length}`,
        `Dishes claimed: ${data.dishes.length}`,
      ].filter(Boolean).join('\n');
      return {
        text: text + sampleNote(data),
        structured: { ...e, guest_count: data.rsvps.length, dish_count: data.dishes.length, sample: data.sample },
      };
    },
  },
  {
    name: 'list_menu',
    title: 'Menu',
    description: 'Every dish claimed so far, grouped by course, with who brings it, dietary tags and notes, plus how many more each course still needs against the host\'s target.',
    inputSchema: { type: 'object', properties: { course: courseArg }, additionalProperties: false },
    run: (data, args) => {
      const courses = args.course ? COURSES.filter((c) => c.id === args.course) : COURSES;
      const sections = courses.map((c) => {
        const s = courseStatus(data, c.id);
        const head = `${c.label}: ${s.dishes.length} of ${s.target}${s.needed ? `, ${s.needed} still needed` : ', covered'}`;
        const lines = s.dishes.length ? s.dishes.map((d) => `- ${describeDish(d)}`) : ['- nothing yet'];
        return { text: [head, ...lines].join('\n'), course: c.id, ...s };
      });
      return {
        text: sections.map((s) => s.text).join('\n\n') + sampleNote(data),
        structured: {
          sample: data.sample,
          courses: sections.map((s) => ({
            course: s.course,
            target: s.target,
            still_needed: s.needed,
            dishes: s.dishes.map((d) => ({ dish: d.dish_name, guest: d.guest_name, tags: d.tags, notes: d.notes })),
          })),
        },
      };
    },
  },
  {
    name: 'list_guests',
    title: 'Guest list',
    description: 'Everyone on the guest list (being on it means they are coming) and what each person is bringing. Pass a name to look up one guest.',
    inputSchema: {
      type: 'object',
      properties: { name: { type: 'string', description: 'Optional: only guests whose name contains this (case-insensitive).' } },
      additionalProperties: false,
    },
    run: (data, args) => {
      const q = typeof args.name === 'string' ? args.name.trim().toLowerCase() : '';
      const guests = data.rsvps
        .filter((r) => !q || r.name.toLowerCase().includes(q))
        .map((r) => ({ name: r.name, dishes: data.dishes.filter((d) => d.user_id === r.user_id) }));
      const text = guests.length
        ? guests.map((g) => `- ${g.name}: ${g.dishes.length ? g.dishes.map((d) => `${d.dish_name} (${courseOf(d.category)})`).join('; ') : 'no dish yet'}`).join('\n')
        : q ? `Nobody called "${args.name}" is on the guest list.` : 'Nobody has signed up yet.';
      return {
        text: `${guests.length} guest${guests.length === 1 ? '' : 's'}\n${text}${sampleNote(data)}`,
        structured: {
          sample: data.sample,
          guests: guests.map((g) => ({ name: g.name, dishes: g.dishes.map((d) => ({ dish: d.dish_name, course: d.category })) })),
        },
      };
    },
  },
  {
    name: 'check_dish',
    title: 'Is this dish taken?',
    description: 'Before someone claims a dish, check whether it, or something very close (e.g. roasted vs steamed sprouts), is already on the menu. Uses the same matcher as the page.',
    inputSchema: {
      type: 'object',
      properties: { dish_name: { type: 'string', description: 'The dish someone is thinking of bringing.' } },
      required: ['dish_name'],
      additionalProperties: false,
    },
    run: (data, args) => {
      const name = String(args.dish_name ?? '').trim();
      if (!name) throw new ToolError('Give a dish name to check.');
      const matches = similarDishes(name, data.dishes);
      const text = matches.length
        ? `Already on the menu: ${matches.map((d) => `${d.dish_name} (${d.guest_name}, ${courseOf(d.category)})`).join('; ')}. Suggest something different.`
        : `Nothing like "${name}" is on the menu yet, so it's free to claim on the potluck page.`;
      return {
        text: text + sampleNote(data),
        structured: { dish_name: name, taken: matches.length > 0, similar: matches.map((d) => ({ dish: d.dish_name, guest: d.guest_name, course: d.category })) },
      };
    },
  },
  {
    name: 'whats_needed',
    title: "What's still needed",
    description: 'Which courses are short of their target and by how much, most needed first, plus dietary coverage (vegetarian, vegan, gluten-free, dairy-free). Use it to suggest what a guest should bring.',
    inputSchema: { type: 'object', properties: { course: courseArg }, additionalProperties: false },
    run: (data, args) => {
      const courses = (args.course ? COURSES.filter((c) => c.id === args.course) : COURSES)
        .map((c) => ({ ...c, ...courseStatus(data, c.id) }))
        .sort((a, b) => b.needed - a.needed);
      const diet = ['vegetarian', 'vegan', 'gluten_free', 'dairy_free'].map((t) => ({
        tag: t,
        count: data.dishes.filter((d) => d.tags.includes(t as Dish['tags'][number])).length,
      }));
      const lines = courses.map((c) => `- ${c.label}: ${c.needed ? `${c.needed} more needed (${c.dishes.length} of ${c.target})` : `covered (${c.dishes.length} of ${c.target})`}`);
      const dietLine = `Dietary: ${diet.map((d) => `${d.count} ${TAG_LABEL[d.tag]}`).join(', ')}`;
      return {
        text: [...lines, '', dietLine].join('\n') + sampleNote(data),
        structured: {
          sample: data.sample,
          courses: courses.map((c) => ({ course: c.id, target: c.target, claimed: c.dishes.length, still_needed: c.needed })),
          dietary: Object.fromEntries(diet.map((d) => [d.tag, d.count])),
        },
      };
    },
  },
];

class ToolError extends Error {}

// ---------------------------------------------------------------------------
// JSON-RPC / MCP plumbing
// ---------------------------------------------------------------------------

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, authorization, mcp-protocol-version, mcp-session-id',
};
const reply = (body: unknown, status = 200) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
const ok = (id: Rpc['id'], result: unknown) => ({ jsonrpc: '2.0', id, result });
const fail = (id: Rpc['id'], code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

async function handle(msg: Rpc): Promise<object | null> {
  if (!msg || typeof msg !== 'object' || typeof msg.method !== 'string') return fail(msg?.id, -32600, 'Invalid request');
  const isNotification = msg.id === undefined || msg.id === null;
  const p = msg.params ?? {};

  switch (msg.method) {
    case 'initialize': {
      const asked = typeof p.protocolVersion === 'string' ? p.protocolVersion : '';
      return ok(msg.id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case 'ping':
      return ok(msg.id, {});
    case 'tools/list':
      return ok(msg.id, {
        tools: TOOLS.map(({ name, title, description, inputSchema }) => ({
          name, title, description, inputSchema, annotations: { title, ...READ_ONLY },
        })),
      });
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === p.name);
      if (!tool) return fail(msg.id, -32602, `Unknown tool: ${String(p.name)}`);
      const args = (p.arguments && typeof p.arguments === 'object' ? p.arguments : {}) as Record<string, unknown>;
      if (args.course !== undefined && !COURSE_IDS.includes(args.course as CategoryId)) {
        return ok(msg.id, { isError: true, content: [{ type: 'text', text: `course must be one of: ${COURSE_IDS.join(', ')}` }] });
      }
      try {
        const result = tool.run(await loadData(), args);
        return ok(msg.id, { content: [{ type: 'text', text: result.text }], structuredContent: result.structured });
      } catch (e) {
        if (!(e instanceof ToolError)) console.error('mcp tool error', tool.name, e);
        const text = e instanceof ToolError ? e.message : "Couldn't read the potluck right now. Try again in a minute.";
        return ok(msg.id, { isError: true, content: [{ type: 'text', text }] });
      }
    }
    default:
      if (isNotification) return null; // notifications/initialized and friends need no answer
      return fail(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return reply(fail(null, -32700, 'Parse error'), 400);
  }
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => handle(m as Rpc)))).filter(Boolean);
    return out.length ? reply(out) : reply(null, 202);
  }
  const out = await handle(body as Rpc);
  return out ? reply(out) : reply(null, 202);
}

/** No server-initiated stream: this server is stateless. */
export function GET(): Response {
  return new Response('This MCP server only accepts POST.', { status: 405, headers: { ...CORS, allow: 'POST, OPTIONS' } });
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}
