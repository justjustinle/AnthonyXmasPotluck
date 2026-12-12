import type { Idea, IdeaCourse, IdeaRequest, IdeaResponse } from './ideaTypes';
import { isSimilar } from './similar';

export class IdeaError extends Error {}

/** Curated fallback ideas, used when the AI isn't available. */
const SAMPLE_IDEAS: Record<IdeaCourse, Idea[]> = {
  mains: [
    { dish_name: 'Honey-Glazed Ham', description: 'Glazed the day before and carved cold, so it travels beautifully.' },
    { dish_name: 'Roast Chicken with Lemon & Thyme', description: 'Golden and simple, and easy to joint into pieces for sharing.' },
    { dish_name: 'Glazed Gammon', description: 'Sticky with marmalade and cloves, and lovely hot or cold.' },
    { dish_name: 'Mushroom & Chestnut Wellington', description: 'A golden centrepiece the vegetarians will queue for.' },
    { dish_name: 'Slow-Roast Beef Brisket', description: 'Cooks low and slow overnight, then slices neatly at the table.' },
    { dish_name: 'Salmon en Croûte', description: 'Elegant, serves a crowd and is happy at room temperature.' },
  ],
  sides: [
    { dish_name: 'Crispy Roast Potatoes', description: 'The non-negotiable: rough them up and reheat hot in the oven.' },
    { dish_name: 'Honey-Roast Carrots & Parsnips', description: 'Sweet, glossy and simple to make in a big tray.' },
    { dish_name: 'Sage & Onion Stuffing', description: 'Baked in a tray so everyone gets a crispy corner.' },
    { dish_name: 'Pigs in Blankets', description: 'Always the first plate to empty. Bring more than you think.' },
    { dish_name: 'Brussels Sprouts with Chestnuts', description: 'Buttery, nutty and the sprouts even the sceptics eat.' },
    { dish_name: 'Braised Red Cabbage', description: 'Sweet, spiced and even better made the day before.' },
  ],
  desserts: [
    { dish_name: 'Pavlova with Winter Berries', description: 'Crisp, cloud-like and assembled in two minutes on arrival.' },
    { dish_name: 'Sticky Toffee Pudding', description: 'Warm, dark and comforting, with a jug of toffee sauce.' },
    { dish_name: 'Mince Pies', description: 'Bake a batch the day before and dust with icing sugar.' },
    { dish_name: 'Sherry Trifle', description: 'Layers of sponge, custard and cream, set the night before.' },
    { dish_name: 'Chocolate Yule Log', description: 'A festive showpiece that slices into neat portions.' },
    { dish_name: 'Christmas Cake', description: 'Rich, fruity and iced: slices neatly for a crowd.' },
  ],
  drinks: [
    { dish_name: 'Mulled Wine', description: 'Warm, spiced and keeps happily on a low heat all evening.' },
    { dish_name: 'Sparkling Elderflower Punch', description: 'Fresh and festive for drivers and children alike.' },
    { dish_name: 'Eggnog', description: 'Creamy and nutmeg-spiced, with or without a splash of brandy.' },
    { dish_name: 'Prosecco & Pomegranate', description: 'Bubbles with jewel-like seeds for a celebratory toast.' },
    { dish_name: 'Hot Chocolate Bar', description: 'A flask of cocoa with marshmallows and cream on the side.' },
    { dish_name: 'Spiced Apple Cider', description: 'Cosy, fragrant and easy to make alcohol-free.' },
  ],
};

/** Drop ideas that look like something already on the menu or already shown. */
function fresh(ideas: Idea[], req: IdeaRequest): Idea[] {
  const taken = [...req.existing.map((e) => e.dish), ...req.avoid];
  return ideas.filter((i) => !taken.some((t) => isSimilar(i.dish_name, t)));
}

function sample(req: IdeaRequest, notice?: string): IdeaResponse {
  return { ideas: fresh(SAMPLE_IDEAS[req.course], req).slice(0, 3), source: 'sample', notice };
}

export async function fetchIdeas(req: IdeaRequest, accessToken: string | null): Promise<IdeaResponse> {
  let res: Response;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);
    res = await fetch('/api/idea', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}) },
      body: JSON.stringify(req),
      signal: controller.signal,
    });
    clearTimeout(timer);
  } catch {
    return sample(req);
  }
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const body = isJson ? ((await res.json().catch(() => null)) as Record<string, unknown> | null) : null;
  if (res.ok && body && Array.isArray(body.ideas)) {
    // Belt and braces: the AI is told not to duplicate, but check with our own matcher too.
    const ideas = fresh(body.ideas as Idea[], req);
    return ideas.length ? { ideas, source: 'ai' } : sample(req);
  }
  // Daily AI cap reached: sample ideas with a friendly notice instead of an error.
  if (body?.mock && typeof body.notice === 'string') return sample(req, body.notice);
  if (!body || res.status === 404 || res.status === 405 || body.mock) return sample(req);
  throw new IdeaError(typeof body.error === 'string' ? body.error : 'Something went wrong. Try again.');
}
