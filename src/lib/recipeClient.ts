import type { RecipeRequest, RecipeResponse } from './recipeTypes';
import { buildSampleRecipe } from './sampleRecipes';

export class RecipeError extends Error {}

/**
 * Ask /api/recipe for an AI recipe. Falls back to a scaled sample recipe when
 * the AI isn't available: no serverless function (plain `vite` without a key),
 * no ANTHROPIC_API_KEY on the server or the daily cap reached (503 + mock), or
 * the network is down.
 */
export async function fetchRecipe(req: RecipeRequest, accessToken: string | null): Promise<RecipeResponse> {
  const sample = (notice?: string): RecipeResponse => ({ recipe: buildSampleRecipe(req), source: 'sample', notice });
  let res: Response;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 90_000);
    res = await fetch('/api/recipe', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(req),
      signal: controller.signal,
    });
    clearTimeout(timer);
  } catch {
    return sample();
  }

  const isJson = res.headers.get('content-type')?.includes('application/json');
  const body = isJson ? ((await res.json().catch(() => null)) as Record<string, unknown> | null) : null;

  if (res.ok && body && 'recipe' in body) return body as unknown as RecipeResponse;
  // No function deployed (404 / HTML from the SPA) or AI not configured: use samples.
  // Daily AI cap reached: a sample with a friendly notice instead of an error.
  if (body?.mock && typeof body.notice === 'string') return sample(body.notice);
  if (!body || res.status === 404 || res.status === 405 || body.mock) return sample();
  throw new RecipeError(typeof body.error === 'string' ? body.error : 'Something went wrong. Try again.');
}
