/**
 * POST /api/idea — "Generate me an idea": three dishes for a chosen course
 * that don't duplicate anything already on the menu. 503 { mock: true }
 * when no ANTHROPIC_API_KEY is set or the daily AI cap is used up (the
 * browser then uses its own list).
 */
import Anthropic from '@anthropic-ai/sdk';
import { IDEA_JSON_SCHEMA, normaliseIdeaRequest, type Idea, type IdeaResponse } from '../src/lib/ideaTypes.js';
import { MAX_TOKENS, MODEL, fallbackParams, guardAiCall, json } from './_lib/guard.js';

const COURSE_LABEL = {
  mains: 'a main course',
  sides: 'a Christmas side dish (roast potatoes, vegetables, stuffing, trimmings)',
  desserts: 'a dessert',
  drinks: 'a drink (alcoholic or not)',
} as const;

const SYSTEM_PROMPT = `You suggest dishes for a family Christmas Day potluck. Keep every idea within traditional western (British, European and American) Christmas cooking: roasts, trimmings, festive bakes, puddings and seasonal drinks. Do not suggest dishes from other cuisines or cultures.

Each guest cooks one dish at home and brings it, ready to serve, to share with about fifteen people. Good ideas travel well in a car, reheat easily or are served cold, and scale to a crowd.

You will get the course the guest wants to bring and the dishes already on the menu. Suggest exactly three different ideas for that course that do NOT duplicate or closely resemble anything already on the menu (the same main ingredient cooked another way counts as a duplicate, e.g. roasted vs steamed sprouts). Make the three ideas distinct from each other too, and avoid anything in the "already suggested" list.

For each idea give a short dish name in title case and one warm, specific sentence (under 110 characters) that says what it is and why it works for a shared Christmas table. British English. No emojis.`;

function userPrompt(course: keyof typeof COURSE_LABEL, existing: { dish: string; course: string }[], avoid: string[]) {
  const menu = existing.length ? existing.map((e) => `- ${e.dish} (${e.course})`).join('\n') : '- (nothing yet)';
  return [
    `The guest wants to bring ${COURSE_LABEL[course]}.`,
    '',
    'Already on the menu:',
    menu,
    '',
    `Already suggested to this guest: ${avoid.length ? avoid.join('; ') : 'none'}`,
  ].join('\n');
}

export async function POST(request: Request): Promise<Response> {
  // Session check, per-guest limit and the daily cap (shared with /api/recipe).
  const blocked = await guardAiCall(request, 'idea');
  if (blocked) return blocked;
  const input = normaliseIdeaRequest(await request.json().catch(() => null));
  if (!input) return json({ error: 'Pick a course first.' }, 400);

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS.idea,
      ...fallbackParams(),
      system: SYSTEM_PROMPT,
      output_config: {
        effort: 'low',
        format: { type: 'json_schema', schema: IDEA_JSON_SCHEMA as unknown as Record<string, unknown> },
      },
      messages: [{ role: 'user', content: userPrompt(input.course, input.existing, input.avoid) }],
    });
    if (response.stop_reason === 'refusal') return json({ error: 'No ideas for that one. Try again?' }, 422);
    const text = response.content.find((b) => b.type === 'text');
    const parsed = text && text.type === 'text' ? (JSON.parse(text.text) as { ideas?: Idea[] }) : null;
    const ideas = (parsed?.ideas ?? [])
      .filter((i) => typeof i?.dish_name === 'string' && i.dish_name.trim())
      .slice(0, 3)
      .map((i) => ({ dish_name: i.dish_name.trim().slice(0, 60), description: String(i.description ?? '').trim().slice(0, 140) }));
    if (!ideas.length) return json({ error: 'The ideas came back empty. Try again.' }, 502);
    const body: IdeaResponse = { ideas, source: 'ai' };
    return json(body);
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error('idea: Anthropic rejected the API key', e.status, e.message);
      return json({ mock: true, error: 'AI key is not valid.' }, 503);
    }
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'The kitchen is busy. Try again in a minute.' }, 429);
    if (e instanceof Anthropic.APIError) {
      console.error('idea api error', e.status, e.message);
      return json({ error: 'The AI had a hiccup. Try again.' }, 502);
    }
    console.error('idea error', e);
    return json({ error: 'Something went wrong. Try again.' }, 500);
  }
}
