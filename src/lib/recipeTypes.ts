/** Shared between the browser and the /api/recipe serverless function. */

export type PortionStyle = 'full' | 'tasting';
export type DietFilter = 'vegan' | 'gluten_free' | 'nut_free' | 'dairy_free';

export interface RecipeRequest {
  dish: string;
  people: number; // 4..40
  portion: PortionStyle;
  diet: DietFilter[];
}

export interface RecipeIngredient {
  item: string;
  quantity: string; // e.g. "1.2", "1 1/2", "to taste"
  unit: string; // e.g. "kg", "tbsp", "" for whole items
  /** How it was scaled from a typical 4–6 serving base recipe. */
  scaling: 'linear' | 'reduced' | 'fixed';
  note: string;
}

export interface Recipe {
  title: string;
  summary: string;
  servings: number;
  portion_style: PortionStyle;
  category: 'mains' | 'sides' | 'desserts' | 'drinks';
  /** Tags from the potluck board's own vocabulary. */
  tags: ('vegetarian' | 'vegan' | 'gluten_free' | 'dairy_free' | 'contains_nuts' | 'contains_alcohol')[];
  prep_minutes: number;
  cook_minutes: number;
  ingredients: RecipeIngredient[];
  equipment: { item: string; note: string }[];
  steps: string[];
  scaling_notes: string[];
  transport_tip: { transport: string; reheating: string; serving: string };
}

export interface RecipeResponse {
  recipe: Recipe;
  source: 'ai' | 'sample';
  model?: string;
  /** Shown with a sample recipe when the daily AI cap is reached. */
  notice?: string;
}

export const DIET_LABEL: Record<DietFilter, string> = {
  vegan: 'Vegan',
  gluten_free: 'Gluten-Free',
  nut_free: 'Nut-Free',
  dairy_free: 'Dairy-Free',
};

export const RECIPE_LIMITS = { dish: 80, minPeople: 4, maxPeople: 40 } as const;

/** JSON schema enforced through structured outputs (output_config.format). */
export const RECIPE_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'title',
    'summary',
    'servings',
    'portion_style',
    'category',
    'tags',
    'prep_minutes',
    'cook_minutes',
    'ingredients',
    'equipment',
    'steps',
    'scaling_notes',
    'transport_tip',
  ],
  properties: {
    title: { type: 'string' },
    summary: { type: 'string', description: 'One or two warm sentences describing the dish.' },
    servings: { type: 'integer' },
    portion_style: { type: 'string', enum: ['full', 'tasting'] },
    category: { type: 'string', enum: ['mains', 'sides', 'desserts', 'drinks'] },
    tags: {
      type: 'array',
      items: {
        type: 'string',
        enum: ['vegetarian', 'vegan', 'gluten_free', 'dairy_free', 'contains_nuts', 'contains_alcohol'],
      },
    },
    prep_minutes: { type: 'integer' },
    cook_minutes: { type: 'integer' },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['item', 'quantity', 'unit', 'scaling', 'note'],
        properties: {
          item: { type: 'string' },
          quantity: { type: 'string' },
          unit: { type: 'string' },
          scaling: { type: 'string', enum: ['linear', 'reduced', 'fixed'] },
          note: { type: 'string' },
        },
      },
    },
    equipment: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['item', 'note'],
        properties: { item: { type: 'string' }, note: { type: 'string' } },
      },
    },
    steps: { type: 'array', items: { type: 'string' } },
    scaling_notes: { type: 'array', items: { type: 'string' } },
    transport_tip: {
      type: 'object',
      additionalProperties: false,
      required: ['transport', 'reheating', 'serving'],
      properties: {
        transport: { type: 'string' },
        reheating: { type: 'string' },
        serving: { type: 'string' },
      },
    },
  },
} as const;

/** Validate and clamp a request body (used on the server; harmless on the client). */
export function normaliseRequest(body: unknown): RecipeRequest | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const dish = typeof b.dish === 'string' ? b.dish.trim().replace(/\s+/g, ' ').slice(0, RECIPE_LIMITS.dish) : '';
  if (!dish) return null;
  const n = Math.round(Number(b.people));
  const people = Number.isFinite(n)
    ? Math.min(RECIPE_LIMITS.maxPeople, Math.max(RECIPE_LIMITS.minPeople, n))
    : 12;
  const portion: PortionStyle = b.portion === 'full' ? 'full' : 'tasting';
  const allowed: DietFilter[] = ['vegan', 'gluten_free', 'nut_free', 'dairy_free'];
  const diet = Array.isArray(b.diet) ? allowed.filter((d) => (b.diet as unknown[]).includes(d)) : [];
  return { dish, people, portion, diet };
}

/** Light shape check of a model response before it reaches the UI. */
export function isRecipe(x: unknown): x is Recipe {
  if (!x || typeof x !== 'object') return false;
  const r = x as Record<string, unknown>;
  return (
    typeof r.title === 'string' &&
    Array.isArray(r.ingredients) &&
    Array.isArray(r.steps) &&
    typeof r.transport_tip === 'object' &&
    r.transport_tip !== null
  );
}
