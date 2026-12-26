// Pulls a recipe out of a page's schema.org JSON-LD. No AI involved.
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', eacute: 'é', egrave: 'è' };
const decode = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => {
  if (e[0] !== '#') return NAMED[e] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
});
export const clean = v => v == null || typeof v === 'object' ? '' :
  decode(decode(String(v))).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const list = v => v == null ? [] : Array.isArray(v) ? v : [v];
const isType = (n, t) => list(n?.['@type']).some(x => String(x).split('/').pop() === t);

function find(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 8) return null;
  if (isType(node, 'Recipe')) return node;
  for (const v of Object.values(node)) { const r = find(v, depth + 1); if (r) return r; }
  return null;
}
export function minutes(v) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:\d+(?:\.\d+)?S)?)?$/i.exec(String(v ?? '').trim());
  return m ? Math.round((+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0)) || null : null;
}
function steps(v, section = '') {
  return list(v).flatMap(s => {
    if (typeof s === 'string') return s.split(/\r?\n|<\/(?:p|li)>|<br\s*\/?>/i).map(clean).filter(Boolean).map(text => ({ text, section }));
    if (s?.itemListElement) return steps(s.itemListElement, isType(s, 'HowToSection') ? clean(s.name) : section);
    const text = clean(s?.text) || clean(s?.name);
    return text ? [{ text, section }] : [];
  });
}
const image = v => { const i = list(v)[0]; const u = typeof i === 'string' ? i : i?.url; return /^https?:/.test(u ?? '') ? u : ''; };

export function extractRecipe(html, url = '') {
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    const raw = m[1].replace(/^\s*<!--|-->\s*$/g, '').trim();
    try { data = JSON.parse(raw); } catch { try { data = JSON.parse(raw.replace(/[\u0000-\u001f]+/g, ' ')); } catch { continue; } }
    const r = find(data);
    if (!r) continue;
    const ingredients = list(r.recipeIngredient ?? r.ingredients).map(clean).filter(Boolean);
    const method = steps(r.recipeInstructions);
    if (!ingredients.length && !method.length) continue;
    const yields = list(r.recipeYield).map(clean).filter(Boolean);
    return {
      title: clean(r.name) || 'Untitled recipe', url, image: image(r.image),
      author: list(r.author).map(a => clean(a?.name ?? a)).filter(Boolean).join(', '),
      yield: yields.find(y => /[a-z]/i.test(y)) ?? yields[0] ?? '',
      servings: +(yields.join(' ').match(/\d+/)?.[0] ?? 0) || null,
      prep: minutes(r.prepTime), cook: minutes(r.cookTime), total: minutes(r.totalTime),
      ingredients, steps: method,
    };
  }
  return null;
}
// Readable page text, used as input for the optional AI fallback.
export const pageText = html => clean(html
  .replace(/<(script|style|noscript|svg|nav|footer|header|form)\b[\s\S]*?<\/\1>/gi, ' ')).slice(0, 30000);
