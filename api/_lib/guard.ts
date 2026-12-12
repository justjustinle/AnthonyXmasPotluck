/** Shared helpers for the AI endpoints. Files under api/_lib are not deployed as functions. */

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

/** At most this many AI calls per day (UTC), across /api/recipe and /api/idea together. */
export const AI_DAILY_CAP = 150;
/** Per guest, per endpoint: at most this many calls in the window below. */
export const AI_PER_USER_LIMIT = 8;
export const AI_WINDOW_MINUTES = 10;
/** Output token cap for each endpoint. */
export const MAX_TOKENS = { recipe: 8000, idea: 1500 } as const;

export type AiKind = keyof typeof MAX_TOKENS;

export const MODEL = process.env.RECIPE_MODEL || 'claude-sonnet-5-5';
/** Server-side refusal fallback is available for Sonnet, not Haiku. */
export const fallbackParams = () =>
  MODEL.startsWith('claude-sonnet-5')
    ? { betas: ['server-side-fallback-2026-07-01'] as string[], fallbacks: 'default' as const }
    : {};

const CAPPED_MESSAGE =
  "The elves have used up today's AI magic, so here's one of our classics instead. Try again tomorrow.";

type Quota = 'ok' | 'user_limit' | 'daily_cap' | 'unauthorised';

/**
 * Supabase configured: the guest's session token is required, and the
 * database counts calls per guest (take_ai_quota, table ai_usage), so the
 * limits hold across every serverless instance.
 */
async function takeQuotaFromDatabase(url: string, anon: string, token: string, kind: AiKind): Promise<Quota> {
  const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/take_ai_quota`, {
    method: 'POST',
    headers: { apikey: anon, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      kind,
      per_user_limit: AI_PER_USER_LIMIT,
      window_minutes: AI_WINDOW_MINUTES,
      daily_cap: AI_DAILY_CAP,
    }),
  });
  if (res.status === 401 || res.status === 403) return 'unauthorised';
  if (!res.ok) throw new Error(`take_ai_quota failed: ${res.status} ${await res.text().catch(() => '')}`);
  const result = (await res.json()) as string;
  return result === 'ok' || result === 'user_limit' || result === 'daily_cap' ? result : 'unauthorised';
}

// No Supabase (local development only): best-effort limits in this instance's memory.
const memory = { calls: new Map<string, number[]>(), day: '', today: 0 };
function takeQuotaFromMemory(key: string, kind: AiKind): Quota {
  const day = new Date().toISOString().slice(0, 10);
  if (memory.day !== day) Object.assign(memory, { day, today: 0 });
  if (memory.today >= AI_DAILY_CAP) return 'daily_cap';
  const now = Date.now();
  const id = `${kind}:${key}`;
  const recent = (memory.calls.get(id) ?? []).filter((t) => now - t < AI_WINDOW_MINUTES * 60_000);
  if (recent.length >= AI_PER_USER_LIMIT) return 'user_limit';
  memory.calls.set(id, [...recent, now]);
  memory.today += 1;
  return 'ok';
}

/**
 * Run before every AI call. Returns null when the call may go ahead, or the
 * Response to send instead:
 *  - no ANTHROPIC_API_KEY, or today's cap reached: 503 { mock: true }, so the
 *    browser uses its built-in samples (with a friendly notice when capped)
 *  - no valid session: 401
 *  - this guest is over their limit: 429
 */
export async function guardAiCall(request: Request, kind: AiKind): Promise<Response | null> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return json({ mock: true, error: 'AI is not configured on this site.' }, 503);
  }
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const anon = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

  let quota: Quota;
  if (url && anon) {
    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'Please reload the page and try again.' }, 401);
    try {
      quota = await takeQuotaFromDatabase(url, anon, token, kind);
    } catch (e) {
      console.error('ai quota check failed', e);
      return json({ error: 'Something went wrong. Try again in a minute.' }, 502);
    }
  } else {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    quota = takeQuotaFromMemory(ip, kind);
  }

  if (quota === 'unauthorised') return json({ error: 'Please reload the page and try again.' }, 401);
  if (quota === 'daily_cap') return json({ mock: true, capped: true, notice: CAPPED_MESSAGE }, 503);
  if (quota === 'user_limit') {
    return json({ error: 'Lots of requests already! Give it a few minutes and try again.' }, 429);
  }
  return null;
}
