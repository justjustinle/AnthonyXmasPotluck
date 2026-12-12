import type { Dish } from './types';

/**
 * Finds dishes that are "basically the same thing" without AI:
 * strip cooking methods and descriptors, normalise plurals/accents/synonyms,
 * then compare the key food words that are left.
 *
 *   "Roasted brussel sprouts" -> {sprout}
 *   "Steamed Brussels sprouts" -> {sprout}        => match
 *   "Potato salad" vs "Green salad"                => no match (only "salad" in common)
 */

// Words that describe how/who, not what.
const DESCRIPTORS = new Set(
  `roast roasted steamed steam fried fry deep pan stir baked bake grilled grill braised braise boiled
   boil poached poach smoked smoke toasted toast mashed mash glazed sauteed seared charred caramelised
   caramelized slow cooked cook pickled marinated stuffed whipped chopped sliced crushed
   mulled infused spiked candied iced frozen sparkling hot
   homemade home made mum mums mom moms grandma grandmas nana nanas granny aunty auntie my our the a an
   and with of in on style classic traditional easy simple quick fresh festive christmas xmas mini
   big small little large crispy creamy sticky spicy hot cold warm chilled extra best famous special
   vegan vegetarian veggie gf gluten free dairy df nut plain fancy rustic`.split(/\s+/),
);

// Words too generic to make two dishes "the same" on their own.
const GENERIC = new Set(
  `salad sauce cake pie tart bread roll rolls soup dip platter board tray bake bites bite dish side
   rice noodle noodles pasta wine juice punch drink drinks cocktail mocktail dessert pudding
   biscuit cookie veg vegetable vegetables meat fish mix selection
   garlic honey lemon lime ginger chilli chili herb herby spice spiced butter buttery cheese cheesy
   sesame soy lemongrass orange cinnamon maple mustard pepper`.split(/\s+/),
);

// Different words for the same food.
const SYNONYMS: Record<string, string> = {
  spud: 'potato',
  tatie: 'potato',
  tater: 'potato',
  prawn: 'shrimp',
  aubergine: 'eggplant',
  courgette: 'zucchini',
  coriander: 'cilantro',
  brussel: 'sprout',
  brussels: 'sprout',
  pud: 'pudding',
  mince: 'mincemeat',
  chip: 'fry',
  fries: 'fry',
  yorkshire: 'yorkshire',
  pigs: 'pig',
  blanket: 'blanket',
};

function singular(w: string): string {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && /(oes|ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

/** The key food words of a dish name. */
export function keyWords(name: string): string[] {
  const words = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip accents (bánh -> banh)
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/'s\b/g, 's')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const out: string[] = [];
  for (const raw of words) {
    if (DESCRIPTORS.has(raw)) continue;
    let w = SYNONYMS[raw] ?? singular(raw);
    w = SYNONYMS[w] ?? w;
    if (DESCRIPTORS.has(w) || w.length < 3) continue;
    if (!out.includes(w)) out.push(w);
  }
  return out;
}

/** Levenshtein distance ≤ 1, for small typos ("brusel" vs "brussel"). */
function nearlyEqual(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export function isSimilar(a: string, b: string): boolean {
  const A = keyWords(a);
  const B = keyWords(b);
  if (!A.length || !B.length) return a.trim().toLowerCase() === b.trim().toLowerCase();
  const shared = A.filter((x) => B.some((y) => nearlyEqual(x, y)));
  if (!shared.length) return false;
  const specific = shared.filter((w) => !GENERIC.has(w));
  // Same key food (e.g. "sprout", "turkey"), or the whole of one name is in the other ("mulled wine" vs "wine").
  if (specific.length > 0) return true;
  return shared.length === Math.min(A.length, B.length) && A.length === B.length;
}

/** Existing dishes that look too similar to `name` (ignoring `exceptId`). */
export function similarDishes(name: string, dishes: Dish[], exceptId?: string): Dish[] {
  if (name.trim().length < 3) return [];
  return dishes.filter((d) => d.id !== exceptId && isSimilar(name, d.dish_name));
}
