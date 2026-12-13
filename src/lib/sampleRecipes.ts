import type { DietFilter, Recipe, RecipeIngredient, RecipeRequest } from './recipeTypes';

/**
 * Demo / Mock Mode: three festive base recipes, used only when the requested
 * dish is one of them (never as a stand-in for another dish), scaled in the browser with
 * the same rules the AI is asked to follow (bulk linear, salt/spice ×F^0.75,
 * leavening ×F^0.85, vessel items per batch).
 */

type Scaling = 'linear' | 'spice' | 'leavening' | 'per_batch';

interface BaseIngredient {
  item: string;
  qty: number; // for the base servings; 0 = "to taste"
  unit: string;
  scaling: Scaling;
  note?: string;
  swaps?: Partial<Record<DietFilter, { item: string; note: string } | null>>; // null = drop it
}

interface BaseRecipe {
  key: string;
  match: RegExp;
  title: string;
  summary: string;
  baseServings: number; // full portions
  batchCapacity: number; // full portions one vessel/batch handles well
  category: Recipe['category'];
  tags: Recipe['tags'];
  prep: number;
  cook: number;
  ingredients: BaseIngredient[];
  equipment: (batches: number) => { item: string; note: string }[];
  steps: string[];
  cookNote: (batches: number) => string;
  transport: Recipe['transport_tip'];
}

const BASES: BaseRecipe[] = [
  {
    key: 'mulled-wine',
    match: /mulled|wine|glühwein|gluhwein/i,
    title: 'Spiced Mulled Wine',
    summary: 'Warm red wine gently steeped with orange, cinnamon and clove. The smell alone says Christmas.',
    baseServings: 6,
    batchCapacity: 18,
    category: 'drinks',
    tags: ['vegetarian', 'vegan', 'gluten_free', 'dairy_free', 'contains_alcohol'],
    prep: 10,
    cook: 25,
    ingredients: [
      { item: 'Fruity red wine (Merlot or Grenache)', qty: 750, unit: 'ml', scaling: 'linear', note: 'Check the label says vegan if that matters.' },
      { item: 'Orange juice', qty: 250, unit: 'ml', scaling: 'linear' },
      { item: 'Oranges, sliced', qty: 1, unit: '', scaling: 'linear' },
      { item: 'Light brown sugar', qty: 60, unit: 'g', scaling: 'linear', note: 'Add 3/4 first; sweeten to taste at the end.' },
      { item: 'Cinnamon sticks', qty: 2, unit: '', scaling: 'spice' },
      { item: 'Whole cloves', qty: 6, unit: '', scaling: 'spice', note: 'Stud them into an orange slice so they are easy to fish out.' },
      { item: 'Star anise', qty: 2, unit: '', scaling: 'spice' },
      { item: 'Fresh ginger, sliced', qty: 10, unit: 'g', scaling: 'spice' },
      { item: 'Brandy (optional)', qty: 50, unit: 'ml', scaling: 'linear' },
      { item: 'Bay leaf', qty: 1, unit: '', scaling: 'per_batch' },
    ],
    equipment: (b) => [
      { item: b > 1 ? `${b} × large saucepans (5 l+) or one 10 l stockpot` : 'Large saucepan (5 l)', note: 'Wide and heavy-based so it never boils.' },
      { item: 'Slow cooker or insulated urn', note: 'For keeping it warm at the party.' },
      { item: 'Ladle and heatproof cups', note: '' },
    ],
    steps: [
      'Put the wine, orange juice, sugar and spices into the pan.',
      'Warm over a low heat, stirring until the sugar dissolves. Never let it boil or you will cook off the alcohol and turn it bitter.',
      'Add the orange slices and keep it just steaming (about 70°C) for 20 minutes to infuse.',
      'Taste and adjust: more sugar for sweetness, a splash of orange juice to brighten.',
      'Stir in the brandy, if using, just before serving.',
      'Strain out the cloves and star anise if it will sit for hours, so it does not turn harsh.',
    ],
    cookNote: (b) =>
      b > 1
        ? `Split across ${b} pans: a deep single pot takes 40+ minutes to warm through and scorches at the bottom.`
        : 'A single pan is fine at this size; allow 20–25 minutes on low.',
    transport: {
      transport: 'Make it at home, cool it, and carry it in sealed bottles or a lidded pot wedged into a box in the car boot. Hot liquid in a moving car is a spill waiting to happen.',
      reheating: 'Rewarm gently on the hob or in a slow cooker on LOW for 45–60 minutes. It does not need the oven, which helps on a busy party day.',
      serving: 'Bring a ladle, heatproof cups and a label saying "Contains alcohol". A jug of warm spiced apple juice alongside keeps the drivers and kids happy.',
    },
  },
  {
    key: 'wellington',
    match: /wellington|mushroom|nut ?roast/i,
    title: 'Vegan Mushroom & Chestnut Wellington',
    summary: 'Golden puff pastry wrapped around garlicky mushrooms, chestnuts and thyme. A centrepiece everyone can eat.',
    baseServings: 6,
    batchCapacity: 8,
    category: 'mains',
    tags: ['vegetarian', 'vegan', 'dairy_free', 'contains_nuts'],
    prep: 40,
    cook: 45,
    ingredients: [
      { item: 'Chestnut mushrooms, finely chopped', qty: 750, unit: 'g', scaling: 'linear' },
      { item: 'Cooked chestnuts, chopped', qty: 180, unit: 'g', scaling: 'linear' },
      { item: 'Walnuts, toasted and chopped', qty: 60, unit: 'g', scaling: 'linear', swaps: { nut_free: { item: 'Toasted sunflower seeds', note: 'Swapped for walnuts to keep it nut-free.' } } },
      { item: 'Onions, finely diced', qty: 2, unit: '', scaling: 'linear' },
      { item: 'Garlic cloves, crushed', qty: 3, unit: '', scaling: 'spice' },
      { item: 'Fresh thyme leaves', qty: 1, unit: 'tbsp', scaling: 'spice' },
      { item: 'Soy sauce', qty: 1, unit: 'tbsp', scaling: 'spice', note: 'Salty: add the rest at the end only if needed.', swaps: { gluten_free: { item: 'Tamari', note: 'Gluten-free swap for soy sauce.' } } },
      { item: 'Fine sea salt', qty: 0.5, unit: 'tsp', scaling: 'spice' },
      { item: 'Ready-rolled vegan puff pastry (320 g sheet)', qty: 1, unit: '', scaling: 'per_batch', swaps: { gluten_free: { item: 'Gluten-free puff pastry (280 g sheet)', note: 'Handle it cold; it tears more easily.' } } },
      { item: 'Olive oil', qty: 2, unit: 'tbsp', scaling: 'linear' },
      { item: 'Oat milk + 1 tsp maple syrup, for glazing', qty: 2, unit: 'tbsp', scaling: 'per_batch' },
    ],
    equipment: (b) => [
      { item: `${b} × large baking trays lined with baking paper`, note: 'One Wellington per tray so the hot air reaches the bottom.' },
      { item: 'Very large frying pan or wok', note: b > 1 ? 'Cook the filling in batches: overcrowded mushrooms steam instead of browning.' : '' },
    ],
    steps: [
      'Fry the onions in the oil for 10 minutes until soft and golden.',
      'Add the mushrooms in batches and cook on a high heat until all the liquid has evaporated. This is the secret to crisp pastry.',
      'Stir in the garlic, thyme, chestnuts, walnuts and soy sauce; season, then cool completely.',
      'Unroll the pastry, spoon the filling down the middle in a log, fold over and seal with a fork. Chill for 20 minutes.',
      'Brush with the glaze, score a criss-cross pattern and bake at 200°C (180°C fan).',
      'Bake until deep golden and the base is crisp; rest 10 minutes before slicing with a serrated knife.',
    ],
    cookNote: (b) =>
      b > 1
        ? `Make ${b} separate Wellingtons rather than one long one. Bake 40–45 minutes; if they share an oven, swap shelves halfway and add 5–10 minutes.`
        : 'Bake 35–40 minutes on the middle shelf.',
    transport: {
      transport: 'Bake it fully at home, cool for 30 minutes, then wrap loosely in foil (not cling film, which makes pastry soggy) and carry it flat on its tray.',
      reheating: 'Unwrap and reheat at 180°C (160°C fan) for 15–20 minutes until piping hot in the centre. It shares the oven happily with roast potatoes.',
      serving: 'Slice at the table with a serrated knife. Bring a cake slice, a label saying Vegan (and whether it contains nuts), and gravy in a flask.',
    },
  },
  {
    key: 'gingerbread',
    match: /ginger|parkin|traybake/i,
    title: 'Sticky Gingerbread Traybake',
    summary: 'Dark, sticky ginger cake with a zesty orange glaze. It travels well and tastes even better the next day.',
    baseServings: 12,
    batchCapacity: 16,
    category: 'desserts',
    tags: ['vegetarian'],
    prep: 20,
    cook: 35,
    ingredients: [
      { item: 'Plain flour', qty: 300, unit: 'g', scaling: 'linear', swaps: { gluten_free: { item: 'Gluten-free plain flour + 1/2 tsp xanthan gum', note: 'Gluten-free swap.' } } },
      { item: 'Unsalted butter', qty: 175, unit: 'g', scaling: 'linear', swaps: { vegan: { item: 'Vegan baking block', note: 'Vegan swap for butter.' }, dairy_free: { item: 'Dairy-free baking block', note: 'Dairy-free swap for butter.' } } },
      { item: 'Dark muscovado sugar', qty: 150, unit: 'g', scaling: 'linear' },
      { item: 'Black treacle', qty: 150, unit: 'g', scaling: 'linear' },
      { item: 'Golden syrup', qty: 100, unit: 'g', scaling: 'linear' },
      { item: 'Eggs', qty: 2, unit: '', scaling: 'linear', swaps: { vegan: { item: 'Flax eggs (1 tbsp ground flax + 3 tbsp water each)', note: 'Vegan swap for eggs.' } } },
      { item: 'Milk', qty: 200, unit: 'ml', scaling: 'linear', swaps: { vegan: { item: 'Oat milk', note: 'Vegan swap.' }, dairy_free: { item: 'Oat milk', note: 'Dairy-free swap.' } } },
      { item: 'Ground ginger', qty: 1, unit: 'tbsp', scaling: 'spice' },
      { item: 'Ground cinnamon', qty: 1, unit: 'tsp', scaling: 'spice' },
      { item: 'Bicarbonate of soda', qty: 1, unit: 'tsp', scaling: 'leavening', note: 'Too much tastes soapy and makes the middle sink.' },
      { item: 'Salt', qty: 0.25, unit: 'tsp', scaling: 'spice' },
      { item: 'Icing sugar + juice of 1 orange, for the glaze', qty: 150, unit: 'g', scaling: 'linear' },
    ],
    equipment: (b) => [
      { item: `${b} × 30×20 cm traybake tins, lined`, note: 'Keep each tin about 4 cm deep. Deeper tins sink in the middle.' },
      { item: 'Large saucepan', note: 'For melting the butter, sugar and syrups.' },
    ],
    steps: [
      'Heat the oven to 170°C (150°C fan) and line the tins.',
      'Gently melt the butter, sugar, treacle and syrup together; cool for 10 minutes.',
      'Whisk the flour, spices, bicarbonate and salt in a big bowl.',
      'Beat the eggs into the milk, then pour the warm syrup and the milk mixture into the flour and whisk until smooth.',
      'Divide between the tins and bake until risen and a skewer comes out with a few sticky crumbs.',
      'Cool in the tins, then drizzle with the orange glaze and cut into squares.',
    ],
    cookNote: (b) =>
      b > 1
        ? `Use ${b} tins instead of one deep one; bake 35–40 minutes, swapping shelves at 25 minutes. A double-depth tin would need 60+ minutes and dries out at the edges.`
        : 'Bake for 30–35 minutes.',
    transport: {
      transport: 'Carry it in the tin with foil over the top. Glaze at home once completely cool, or take the glaze in a jar to drizzle on arrival.',
      reheating: 'No reheating needed. If you like it warm, 10 minutes at 150°C, but it never needs a precious oven slot.',
      serving: 'Pre-cut into squares and bring a cake slice and a label with allergens (gluten, egg, milk unless swapped). Lovely with brandy cream on the side.',
    },
  },
];

function niceNumber(n: number, unit: string): string {
  if (n <= 0) return 'to taste';
  if (unit === 'g' || unit === 'ml') {
    const step = n >= 1000 ? 50 : n >= 200 ? 10 : 5;
    const v = Math.max(step, Math.round(n / step) * step);
    return v >= 1000 ? `${+(v / 1000).toFixed(2)}` : String(v);
  }
  if (unit === 'tsp' || unit === 'tbsp') {
    const q = Math.max(0.25, Math.round(n * 4) / 4);
    const whole = Math.floor(q);
    const frac = q - whole;
    const f = frac === 0.25 ? '1/4' : frac === 0.5 ? '1/2' : frac === 0.75 ? '3/4' : '';
    return whole ? (f ? `${whole} ${f}` : String(whole)) : f;
  }
  return String(Math.max(1, Math.ceil(n - 0.15)));
}

function displayUnit(n: number, unit: string): string {
  if (unit === 'g' && n >= 1000) return 'kg';
  if (unit === 'ml' && n >= 1000) return 'l';
  return unit;
}

/** A scaled sample for the requested dish, or null when none of the samples is that dish. */
export function buildSampleRecipe(req: RecipeRequest): Recipe | null {
  const base = BASES.find((b) => b.match.test(req.dish));
  if (!base) return null;
  const portionFactor = req.portion === 'tasting' ? 0.5 : 1;
  const F = (req.people * portionFactor) / base.baseServings;
  const batches = Math.max(1, Math.ceil((req.people * portionFactor) / base.batchCapacity));

  const diet = new Set(req.diet);
  const ingredients: RecipeIngredient[] = [];
  for (const ing of base.ingredients) {
    let item = ing.item;
    let note = ing.note ?? '';
    let dropped = false;
    for (const d of diet) {
      const swap = ing.swaps?.[d];
      if (swap === null) dropped = true;
      else if (swap) {
        item = swap.item;
        note = swap.note;
      }
    }
    if (dropped) continue;
    let factor = F;
    let scaling: RecipeIngredient['scaling'] = 'linear';
    if (ing.scaling === 'spice' && F > 2) {
      factor = Math.pow(F, 0.75);
      scaling = 'reduced';
      note = `${note ? note + ' ' : ''}Scaled ×${factor.toFixed(1)} rather than ×${F.toFixed(1)}; taste and add more at the end.`;
    } else if (ing.scaling === 'leavening' && F > 2) {
      factor = Math.pow(F, 0.85);
      scaling = 'reduced';
      note = `${note ? note + ' ' : ''}Leavening scaled ×${factor.toFixed(1)} rather than ×${F.toFixed(1)}.`;
    } else if (ing.scaling === 'per_batch') {
      factor = batches;
      scaling = 'fixed';
      note = note || `One per ${batches > 1 ? 'batch' : 'pan'}.`;
    }
    const raw = ing.qty * factor;
    ingredients.push({
      item,
      quantity: niceNumber(raw, ing.unit),
      unit: displayUnit(raw, ing.unit),
      scaling,
      note,
    });
  }

  let tags = [...base.tags];
  if (diet.has('vegan')) tags = Array.from(new Set([...tags, 'vegan', 'vegetarian', 'dairy_free'])) as Recipe['tags'];
  if (diet.has('dairy_free')) tags = Array.from(new Set([...tags, 'dairy_free'])) as Recipe['tags'];
  if (diet.has('gluten_free')) tags = Array.from(new Set([...tags, 'gluten_free'])) as Recipe['tags'];
  if (diet.has('nut_free')) tags = tags.filter((t) => t !== 'contains_nuts');

  return {
    title: base.title,
    summary: base.summary,
    servings: req.people,
    portion_style: req.portion,
    category: base.category,
    tags,
    prep_minutes: Math.round(base.prep * (batches > 1 ? 1 + (batches - 1) * 0.4 : 1)),
    cook_minutes: base.cook + (batches > 1 ? 10 : 0),
    ingredients,
    equipment: base.equipment(batches),
    steps: base.steps,
    scaling_notes: [
      `Scaled from a ${base.baseServings}-serving base by ×${F.toFixed(1)} for ${req.people} ${req.portion === 'tasting' ? 'tasting portions (about half a full serving each)' : 'full portions'}.`,
      'Salt and spices scaled more gently than the bulk ingredients, so a big batch is not over-seasoned.',
      base.cookNote(batches),
    ],
    transport_tip: base.transport,
  };
}
