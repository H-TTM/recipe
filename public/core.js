// Quantities, units and shopping-list logic. Pure functions, shared with tests.
const FR = { '½': .5, '¼': .25, '¾': .75, '⅓': 1/3, '⅔': 2/3, '⅛': .125, '⅜': .375, '⅝': .625, '⅞': .875, '⅕': .2 };
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, dozen: 12, half: .5 };
const UNITS = {
  g: ['g', 'gram', 'grams'], kg: ['kg', 'kilo', 'kilos', 'kilogram', 'kilograms'], ml: ['ml', 'millilitre', 'millilitres', 'milliliters'],
  l: ['l', 'litre', 'litres', 'liter', 'liters'], oz: ['oz', 'ounce', 'ounces'], lb: ['lb', 'lbs', 'pound', 'pounds'],
  cup: ['cup', 'cups'], tbsp: ['tbsp', 'tbsps', 'tablespoon', 'tablespoons'], tsp: ['tsp', 'tsps', 'teaspoon', 'teaspoons'],
  clove: ['clove', 'cloves'], tin: ['tin', 'tins', 'can', 'cans'], pack: ['pack', 'packs', 'packet', 'packets'], bunch: ['bunch', 'bunches'],
  bottle: ['bottle', 'bottles'], jar: ['jar', 'jars'], loaf: ['loaf', 'loaves'], bag: ['bag', 'bags'], box: ['box', 'boxes'], pinch: ['pinch', 'pinches'],
};
const UNIT = Object.fromEntries(Object.entries(UNITS).flatMap(([k, a]) => a.map(x => [x, k])));
const G = '[½¼¾⅓⅔⅛⅜⅝⅞⅕]';
const NUM = `(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:\\.\\d+)?\\s*${G}|\\d+(?:\\.\\d+)?|${G})`;
const LEAD = new RegExp(`^(${NUM})(?:\\s*(?:-|–|to)\\s*(${NUM}))?\\s*`, 'i');

function num(s) {
  const g = s.match(new RegExp(G))?.[0];
  if (g) return (parseFloat(s) || 0) + FR[g];
  return s.trim().split(/\s+/).reduce((t, p) => { const [a, b] = p.split('/'); return t + (b ? a / b : +a); }, 0);
}
export function parseIngredient(line) {
  let rest = line.trim(), qty = null, max = null, unit = '';
  const m = LEAD.exec(rest);
  if (m) { qty = num(m[1]); max = m[2] ? num(m[2]) : null; rest = rest.slice(m[0].length); }
  else { const w = /^([a-z]+)\s+(?:of\s+)?/i.exec(rest); if (w && Object.hasOwn(WORDS, w[1].toLowerCase())) { qty = WORDS[w[1].toLowerCase()]; rest = rest.slice(w[0].length); if (qty === .5) rest = rest.replace(/^an?\s+/i, ''); if (/^dozen\s/i.test(rest)) { qty *= 12; rest = rest.slice(6); } } }
  if (qty != null) {
    const u = /^([a-z]+)\.?(?=\s|$|[,/])\s*(?:of\s+)?/i.exec(rest);
    if (u && Object.hasOwn(UNIT, u[1].toLowerCase())) { unit = UNIT[u[1].toLowerCase()]; rest = rest.slice(u[0].length); }
  }
  return { qty, max, unit, name: rest.trim() };
}
export function fmt(n, unit = '') {
  if (['g', 'ml'].includes(unit)) return String(n >= 20 ? Math.round(n) : Math.round(n * 10) / 10);
  const w = Math.floor(n + .02), f = n - w;
  const g = Object.entries(FR).find(([, v]) => Math.abs(v - f) < .02)?.[0];
  if (Math.abs(f) < .03) return String(w);
  return g ? (w || '') + g : String(Math.round(n * 100) / 100);
}
const METRIC = { oz: [28.35, 'g'], lb: [453.6, 'g'], cup: [240, 'ml'] };
const IMPERIAL = { g: [1 / 28.35, 'oz'], kg: [2.2046, 'lb'], ml: [1 / 240, 'cup'], l: [1000 / 240, 'cup'] };
export function convert(q, unit, system) {
  const c = (system === 'metric' ? METRIC : system === 'imperial' ? IMPERIAL : {})[unit];
  return c ? [q * c[0], c[1]] : [q, unit];
}
const SHORT = ['g', 'kg', 'ml', 'l'];
const PLURAL = { cup: 'cups', clove: 'cloves', tin: 'tins', pack: 'packs', bunch: 'bunches', bottle: 'bottles', jar: 'jars', loaf: 'loaves', bag: 'bags', box: 'boxes', pinch: 'pinches' };
export function amount(qty, unit = '', max = null) {
  if (qty == null) return '';
  const u = (max ?? qty) > 1 ? PLURAL[unit] ?? unit : unit;
  return fmt(qty, unit) + (max ? '–' + fmt(max, unit) : '') + (u ? (SHORT.includes(unit) ? '' : ' ') + u : '');
}
export function showIngredient(line, factor = 1, system = 'original') {
  const p = parseIngredient(line);
  if (p.qty == null) return { amount: '', name: line };
  if (factor === 1 && system === 'original') return { amount: amount(p.qty, p.unit, p.max), name: p.name };
  const [q, u] = convert(p.qty * factor, p.unit, system);
  // "200g/7oz flour": the second measure would be wrong once scaled, so drop it.
  return { amount: amount(q, u, p.max && convert(p.max * factor, p.unit, system)[0]), name: p.name.replace(/^\/\s*[\d.½¼¾⅓⅔⅛\s/]+(?:fl\s*)?[a-z]+\s+/i, '') };
}

export const AISLES = ['Fruit & veg', 'Meat & fish', 'Dairy & eggs', 'Bakery', 'Tins, jars & sauces', 'Pasta, rice & grains', 'Baking', 'Herbs & spices', 'Frozen', 'Snacks & sweets', 'Drinks', 'Household', 'Other'];
// The longest matching phrase wins, so "coconut milk" beats "milk".
const KEYS = {
  'Fruit & veg': 'apple banana orange lemon lime berry strawberry raspberry blueberry grape pear peach mango pineapple melon avocado tomato potato onion shallot garlic ginger carrot celery pepper red pepper|green pepper|yellow pepper|bell pepper|chilli|chili|courgette|zucchini|aubergine|eggplant|cucumber|lettuce|salad|spinach|kale|cabbage|broccoli|cauliflower|mushroom|leek|sweetcorn|pea|green bean|asparagus|beetroot|parsnip|squash|butternut squash|pumpkin|spring onion|scallion|rocket|sweet potato|radish|fennel|fresh basil|fresh coriander|fresh parsley|parsley|coriander|mint|basil|chives|dill',
  'Meat & fish': 'chicken|beef|pork|lamb|turkey|duck|bacon|ham|sausage|mince|steak|chorizo|salami|fish|salmon|tuna steak|cod|haddock|prawn|shrimp|mussel|gammon|pancetta',
  'Dairy & eggs': 'milk|butter|cheese|cheddar|parmesan|mozzarella|feta|halloumi|yoghurt|yogurt|cream|creme fraiche|crème fraîche|egg|margarine|oat milk|almond milk|soya milk|mascarpone|ricotta|cream cheese|sour cream|tofu',
  'Bakery': 'bread|roll|bagel|wrap|tortilla|pitta|naan|croissant|crumpet|muffin|bun|baguette|sourdough|brioche',
  'Tins, jars & sauces': 'chopped tomatoes|tinned tomatoes|plum tomatoes|tomato puree|tomato purée|tomato paste|passata|baked beans|kidney beans|black beans|butter beans|chickpea|coconut milk|tuna|stock|chicken stock|beef stock|vegetable stock|fish stock|ketchup|mayonnaise|mayo|mustard|soy sauce|fish sauce|worcestershire sauce|hot sauce|sauce|vinegar|olive oil|vegetable oil|sunflower oil|sesame oil|oil|pesto|jam|honey|peanut butter|marmalade|olives|capers|curry paste|soup|gravy',
  'Pasta, rice & grains': 'pasta|spaghetti|penne|macaroni|lasagne|noodle|egg noodles|rice noodles|rice|couscous|quinoa|lentil|oats|cereal|bulgur|barley|polenta|breadcrumbs',
  'Baking': 'flour|sugar|baking powder|bicarbonate of soda|baking soda|yeast|cornflour|cocoa|vanilla|vanilla extract|chocolate chips|dark chocolate|icing sugar|ground almonds|almond|walnut|pecan|raisin|sultana|syrup|golden syrup|maple syrup|treacle|gelatine|coconut|cornstarch',
  'Herbs & spices': 'salt|black pepper|white pepper|ground pepper|cayenne pepper|peppercorn|cumin|paprika|turmeric|cinnamon|nutmeg|oregano|thyme|rosemary|bay leaf|bay leaves|chilli powder|chili powder|chilli flakes|curry powder|garam masala|ground coriander|ground ginger|garlic powder|onion powder|dried basil|dried parsley|mixed herbs|cardamom|sesame seeds|star anise|saffron|sage',
  'Frozen': 'frozen|frozen peas|ice cream|fish fingers|ice|oven chips',
  'Snacks & sweets': 'crisps|chocolate|biscuit|cookie|cracker|popcorn|sweets|nuts|cereal bar|cake',
  'Drinks': 'water|sparkling water|juice|orange juice|apple juice|squash drink|cola|coke|lemonade|beer|wine|red wine|white wine|gin|vodka|tea|tea bags|teabags|coffee|tonic',
  'Household': 'toilet roll|toilet paper|kitchen roll|washing up liquid|washing powder|detergent|bleach|bin bags|bin liners|foil|cling film|baking paper|sponge|soap|shampoo|toothpaste|toothbrush|deodorant|nappies|tissues|batteries|cat food|dog food|dishwasher tablets|fabric softener',
};
const norm = s => ' ' + s.toLowerCase().replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter(Boolean).map(singular).join(' ') + ' ';
function singular(w) {
  if (w.length < 4 || /(ss|us|is)$/.test(w)) return w;
  if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
  if (/(oes|ches|shes|xes)$/.test(w)) return w.slice(0, -2);
  return w.replace(/s$/, '');
}
const FIRST = 'apple banana orange lemon lime berry strawberry raspberry blueberry grape pear peach mango pineapple melon avocado tomato potato onion shallot garlic ginger carrot celery pepper ';
KEYS['Fruit & veg'] = KEYS['Fruit & veg'].replace(FIRST, FIRST.trim().split(' ').join('|') + '|');
const INDEX = Object.entries(KEYS).flatMap(([aisle, s]) => s.split('|').map(k => [norm(k), aisle])).sort((a, b) => b[0].length - a[0].length);
// `learned` holds the user's own corrections, e.g. { "oat bar": "Snacks & sweets" }.
export function aisleFor(name, learned = {}) {
  const n = norm(name.split(/,|\(/)[0] || name), own = learned[n.trim()];
  if (own) return own;
  if (n.includes(' frozen ')) return 'Frozen';
  return INDEX.find(([k]) => n.includes(k))?.[1] ?? 'Other';
}
export const itemKey = name => norm(name).trim();

// Typed, spoken or photographed list -> separate items.
const PAIRS = ['fish and chips', 'mac and cheese', 'salt and vinegar crisps', 'half and half'];
export function parseList(text) {
  let t = text.replace(/^\s*(?:(?:please\s+)?(?:can you\s+)?(?:add|buy|get|we need|i need|i want)\s+)/i, '');
  PAIRS.forEach((p, i) => { t = t.replace(new RegExp(p, 'gi'), `\u0001${i}\u0001`); });
  return t.split(/[\n;•]|,(?!\d)|\s+(?:and|plus|then)\s+(?!a\s+half\b)/i)
    .map(s => s.replace(/\u0001(\d)\u0001/g, (_, i) => PAIRS[i]).replace(/^\s*(?:[-*–·☐□✓]|\[\s?\]|\d+[.)]\s)\s*/, '').replace(/^(?:and|some|also)\s+/i, '').replace(/[.\s]+$/, '').trim())
    .filter(s => /\p{L}{2}/u.test(s))
    .map(s => { const p = parseIngredient(s); return p.name ? p : { ...p, qty: null, unit: '', name: s }; });
}
// Strip preparation notes so "2 onions, finely chopped" is bought as "onions".
export const shoppingName = name => name.replace(/\([^)]*\)/g, '').split(',')[0].replace(/^\/\s*[\d.½¼¾\s/]+(?:fl\s*)?[a-z]+\s+/i, '')
  .replace(/^(?:(?:finely|roughly|freshly|thinly|large|medium|small|heaped|level)\s+)+/i, '').replace(/\s+(?:to taste|to serve|for .*)$/i, '').trim() || name;

const BASE = { kg: ['g', 1000], l: ['ml', 1000], g: ['g', 1], ml: ['ml', 1] };
export function mergeItem(items, add) {
  const key = itemKey(add.name), b = BASE[add.unit];
  const hit = items.find(i => !i.done && itemKey(i.name) === key && (i.unit === add.unit || (b && BASE[i.unit]?.[0] === b[0])) && (i.qty == null) === (add.qty == null));
  if (!hit) return [...items, add];
  let { qty, unit } = hit;
  if (qty != null) {
    if (unit === add.unit) qty += add.qty;
    else { unit = b[0]; qty = qty * BASE[hit.unit][1] + add.qty * b[1]; if (qty >= 1000) { qty /= 1000; unit = unit === 'g' ? 'kg' : 'l'; } }
  }
  return items.map(i => i === hit ? { ...i, qty, unit, from: [...new Set([...(i.from ?? []), ...(add.from ?? [])])] } : i);
}
export const stepMinutes = text => [...text.matchAll(/(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\s*(hours?|hrs?|minutes?|mins?)\b/gi)]
  .map(m => ({ label: m[0], mins: +(m[2] ?? m[1]) * (/^h/i.test(m[3]) ? 60 : 1) }));

// Speech often arrives with no commas: "milk two onions a loaf of bread".
const COUNT = Object.keys(WORDS).filter(w => !['a', 'an', 'half', 'dozen'].includes(w)).join('|');
const BREAK = new RegExp(`(?<=[\\p{L}]{2})\\s+(?=(?:\\d|(?:${COUNT})\\s|an?\\s+(?:dozen|half|${Object.keys(UNIT).filter(u => u.length > 2).join('|')})\\s|half\\s+an?\\s))`, 'giu');
const KNOWN = new Set(INDEX.map(([k]) => k));
function knownItems(text) {
  const w = text.split(/\s+/), out = [];
  for (let i = 0; i < w.length;) {
    let n = Math.min(3, w.length - i);
    while (n && !KNOWN.has(norm(w.slice(i, i + n).join(' ')))) n--;
    if (!n) return [text];
    out.push(w.slice(i, i += n).join(' '));
  }
  return out.length > 2 ? out : [text]; // two words may be one thing, e.g. "chocolate cake"
}
export const parseSpoken = text => parseList(text).flatMap(i => {
  const [head, ...more] = i.name.split(BREAK);
  return [{ ...i, name: head }, ...more.flatMap(m => parseList(m))].flatMap(x => x.qty == null ? knownItems(x.name).map(name => ({ ...x, name })) : [x]);
});
