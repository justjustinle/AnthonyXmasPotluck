/** Shared between the browser and the /api/idea serverless function. */

export type IdeaCourse = 'mains' | 'sides' | 'desserts' | 'drinks';

export interface IdeaRequest {
  course: IdeaCourse;
  /** Dishes already claimed, so ideas don't duplicate them. */
  existing: { dish: string; course: string }[];
  /** Ideas already shown this session ("More ideas"). */
  avoid: string[];
}

export interface Idea {
  dish_name: string;
  description: string;
}

export interface IdeaResponse {
  ideas: Idea[];
  source: 'ai' | 'sample';
  /** Shown with sample ideas when the daily AI cap is reached. */
  notice?: string;
}

export const IDEA_COURSES: IdeaCourse[] = ['mains', 'sides', 'desserts', 'drinks'];

export const IDEA_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ideas'],
  properties: {
    ideas: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['dish_name', 'description'],
        properties: {
          dish_name: { type: 'string', description: 'Short dish name, title case, under 50 characters.' },
          description: { type: 'string', description: 'One warm sentence, under 110 characters.' },
        },
      },
    },
  },
} as const;

const clip = (s: unknown, n: number) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n) : '');

export function normaliseIdeaRequest(body: unknown): IdeaRequest | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const course = IDEA_COURSES.find((c) => c === b.course);
  if (!course) return null;
  const existing = (Array.isArray(b.existing) ? b.existing : [])
    .slice(0, 80)
    .map((e) => ({ dish: clip((e as Record<string, unknown>)?.dish, 60), course: clip((e as Record<string, unknown>)?.course, 20) }))
    .filter((e) => e.dish);
  const avoid = (Array.isArray(b.avoid) ? b.avoid : []).slice(0, 40).map((a) => clip(a, 60)).filter(Boolean);
  return { course, existing, avoid };
}
