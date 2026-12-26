import { AISLES, aisleFor, amount, itemKey, mergeItem, parseIngredient, parseList, parseSpoken, shoppingName, showIngredient, stepMinutes } from './core.js';
const $ = s => document.querySelector(s), app = $('#app'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const P = { book: 'M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2zm0 14a2 2 0 0 1 2-2h14', cart: 'M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', cam: 'M4 7h3l2-3h6l2 3h3v13H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8', mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M5 11a7 7 0 0 0 14 0M12 18v3', edit: 'M4 20h4L19 9l-4-4L4 16z', x: 'M6 6l12 12M18 6 6 18', plus: 'M12 5v14M5 12h14' };
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

const KEY = 'pare', blank = { recipes: [], list: [], learned: {}, group: 'type', units: 'original' };
let db = { ...blank }; try { db = { ...blank, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('This device is out of storage, so that wasn’t saved.'); } }
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { db = { ...blank, ...JSON.parse(e.newValue) }; if (!sheet.open) render(); } });

let config = {}, view = { q: '', tag: '', tab: 'ing', step: 0, scale: {}, off: {} }, toastT, wake;
fetch('/api/config').then(r => r.json()).then(c => config = c).catch(() => {});
function toast(msg, act, fn) { clearTimeout(toastT); const t = $('#toast'); t.textContent = msg; if (act) { const b = document.createElement('button'); b.textContent = act; b.onclick = () => { t.textContent = ''; fn(); }; t.append(b); } toastT = setTimeout(() => t.textContent = '', act ? 7000 : 3500); }
async function post(path, data) {
  let r; try { r = await fetch('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }); } catch { throw new Error('You seem to be offline.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? 'Something went wrong.'); return j;
}
const route = () => { const [, a = '', b = ''] = location.hash.split('/'); return { a, b, r: db.recipes.find(x => x.id === b) }; };
const time = m => !m ? '' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}`;
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const pic = r => `<div class="pic"><span aria-hidden="true">${esc([...r.title][0] ?? '')}</span>${/^https?:/.test(r.image) ? `<img src="${esc(r.image.replace(/^http:/, 'https:'))}" alt="" loading="lazy">` : ''}</div>`;
const factor = r => (view.scale[r.id] ?? r.servings ?? 1) / (r.servings || 1);
const seg = (name, cur, opts, cls = '') => `<div class="seg ${cls}" role="group">${opts.map(([v, l]) => `<button data-do="${name}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;

/* Recipes */
function cards() {
  const words = view.q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = db.recipes.filter(r => (!view.tag || r.tags.includes(view.tag)) && words.every(w => [r.title, ...r.tags, ...r.ingredients].join(' ').toLowerCase().includes(w)));
  return hits.length ? hits.map(r => `<a class="card" href="#/r/${r.id}">${pic(r)}${esc(r.title)}<small>${esc([time(r.total), host(r.url)].filter(Boolean).join(' · '))}</small></a>`).join('') : '<p class="dim">No recipes match.</p>';
}
function home() {
  const tags = [...new Set(db.recipes.flatMap(r => r.tags))].sort();
  if (!tags.includes(view.tag)) view.tag = '';
  return `<section class="import"><h1>Just the recipe</h1><form id="imp" class="row"><input id="url" class="g" type="text" inputmode="url" placeholder="Paste a recipe link" aria-label="Recipe link" autocapitalize="off" required><button class="pri" id="go">Get it</button></form><p class="err" id="err" role="alert" hidden></p></section>
  ${db.recipes.length ? `<div class="row"><input id="q" class="g" type="search" placeholder="Search recipes or ingredients" aria-label="Search" value="${esc(view.q)}"><button class="icon" data-do="new" aria-label="Write a recipe">${icon('plus')}</button></div>
  <div class="chips">${tags.length ? ['', ...tags].map(t => `<button data-do="tag" data-v="${esc(t)}" aria-pressed="${t === view.tag}">${esc(t || 'All')}</button>`).join('') : ''}</div><div class="grid" id="cards">${cards()}</div>`
  : `<div class="empty"><h2>Your cookbook is empty</h2><p>Paste a link above and the recipe is saved here, without the life story.</p><p><button class="sec" data-do="sample">Try a sample recipe</button> <button class="sec" data-do="new">Write one</button></p></div>`}
  <p class="small dim" style="margin-top:36px">Saved on this device only. <button class="t" data-do="export">Back up</button> · <button class="t" data-do="restore">Restore</button></p>`;
}
const ingredients = r => `<ul class="ing">${r.ingredients.map((l, i) => { const x = showIngredient(l, factor(r), db.units), off = view.off[r.id]?.has(i); return `<li><button data-do="cross" data-v="${i}" aria-pressed="${!!off}" class="${off ? 'off' : ''}">${x.amount ? `<b>${esc(x.amount)}</b>${x.name[0] === '/' ? '' : ' '}` : ''}${esc(x.name)}</button></li>`; }).join('')}</ul>`;
function stepText(t) {
  let out = '', at = 0;
  for (const m of stepMinutes(t)) { const i = t.indexOf(m.label, at); out += esc(t.slice(at, i)) + `<button class="t" data-do="timer" data-v="${m.mins}" aria-label="Start ${esc(m.label)} timer">${esc(m.label)}</button>`; at = i + m.label.length; }
  return out + esc(t.slice(at));
}
function recipe(r) {
  const n = view.scale[r.id] ?? r.servings ?? 1;
  let sec = '';
  return `<div class="row top"><a class="icon row" style="min-height:44px" href="#/" aria-label="Back to recipes">${icon('back')}</a><div class="row"><button class="icon" data-do="tolist" aria-label="Add to shopping list">${icon('cart')}</button><button class="icon" data-do="edit" aria-label="Edit recipe">${icon('edit')}</button><button class="pri" data-do="cook" ${r.steps.length ? '' : 'disabled'}>Cook</button></div></div>
  <div class="head">${pic(r)}<div><h1>${esc(r.title)}</h1><p class="meta">${r.prep ? `<span>Prep ${time(r.prep)}</span>` : ''}${r.cook ? `<span>Cook ${time(r.cook)}</span>` : ''}${r.total ? `<span>Total ${time(r.total)}</span>` : ''}${/^https?:/.test(r.url) ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(host(r.url))}</a>` : ''}</p></div></div>
  ${r.byAI ? '<p class="note small">AI read this recipe from the page. Check the quantities against the original.</p>' : ''}
  ${seg('tab', view.tab, [['ing', 'Ingredients'], ['how', 'Method']], 'only-s')}
  <div class="cols"><section ${view.tab === 'ing' ? '' : 'data-hide'}><div class="scale"><button class="sec" data-do="less" aria-label="Fewer">−</button><b>${r.servings ? `Serves ${n}` : `${n}× recipe`}</b><button class="sec" data-do="more" aria-label="More">+</button><select data-ch="units" aria-label="Units">${[['original', 'Original units'], ['metric', 'Metric'], ['imperial', 'Imperial']].map(([v, l]) => `<option value="${v}" ${v === db.units ? 'selected' : ''}>${l}</option>`).join('')}</select></div>${ingredients(r)}</section>
  <section ${view.tab === 'how' ? '' : 'data-hide'}><ol>${r.steps.map((s, i) => { const h = s.section && s.section !== sec ? `<h2>${esc(s.section)}</h2>` : ''; sec = s.section; return `<li>${h}<div class="step"><b>${i + 1}</b><span>${stepText(s.text)}</span></div></li>`; }).join('')}</ol>${r.notes ? `<h2>Notes</h2><p style="white-space:pre-wrap">${esc(r.notes)}</p>` : ''}</section></div>`;
}
const cook = r => `<div class="ck"><div id="steps"><div class="row top"><b>${esc(r.title)}</b><a class="icon row" style="min-height:44px" href="#/r/${r.id}" aria-label="Leave cook mode">${icon('x')}</a></div>${r.steps.map((s, i) => `<div class="step ${i === view.step ? 'now' : ''}" data-do="goto" data-v="${i}"><b>${i + 1}</b><span>${stepText(s.text)}</span></div>`).join('')}</div><div class="pan"><h2 style="margin-top:0">Ingredients</h2>${ingredients(r)}</div></div>
  <div class="pill"><button data-do="prev" aria-label="Previous step">${icon('back')}</button><span aria-live="polite">Step ${view.step + 1} of ${r.steps.length}</span><button data-do="next" aria-label="Next step">${icon('next')}</button></div>`;

/* Shopping */
const itemRow = i => `<li class="item"><button role="checkbox" aria-checked="${i.done}" data-do="tick" data-v="${i.id}" aria-label="${esc(i.name)}"><span class="box"></span></button><button data-do="tick" data-v="${i.id}" tabindex="-1" class="${i.done ? 'off' : ''}">${esc(i.name)}${i.qty != null ? ` <b>${esc(amount(i.qty, i.unit))}</b>` : ''}${i.from?.length && db.group !== 'recipe' ? `<small>${esc(i.from.join(', '))}</small>` : ''}</button><button class="icon" data-do="item" data-v="${i.id}" aria-label="Edit ${esc(i.name)}">${icon('edit')}</button></li>`;
function shopping() {
  const todo = db.list.filter(i => !i.done), done = db.list.filter(i => i.done), key = i => db.group === 'type' ? i.aisle : i.from?.join(', ') || 'Added by you';
  const names = db.group === 'type' ? AISLES : [...new Set(todo.map(key))].sort();
  const groups = db.group === 'none' ? `<ul>${todo.map(itemRow).join('')}</ul>` : names.map(n => { const g = todo.filter(i => key(i) === n); return g.length ? `<h2 class="aisle">${esc(n)} <span>${g.length}</span></h2><ul>${g.map(itemRow).join('')}</ul>` : ''; }).join('');
  return `<h1>Shopping list</h1><div class="add"><form id="addf" class="row"><input id="add" class="g" placeholder="Add milk, 2 onions…" aria-label="Add items" autocomplete="off" enterkeyhint="done"><button type="button" class="sec" data-do="photo" aria-label="Add from a photo">${icon('cam')}</button><button type="button" class="sec" data-do="voice" aria-label="Add by voice">${icon('mic')}</button></form></div>
  ${db.list.length ? seg('group', db.group, [['type', 'By type'], ['recipe', 'By recipe'], ['none', 'No groups']]) + groups + (done.length ? `<div class="row top" style="margin:26px 0 0"><h2 class="aisle" style="margin:0">In the basket <span>${done.length}</span></h2><button class="sec" data-do="clear">Clear</button></div><ul>${done.map(itemRow).join('')}</ul>` : '') : '<div class="empty"><h2>Nothing to buy yet</h2><p>Type items, say them, or photograph a list. You can also add ingredients from any recipe.</p></div>'}`;
}
function addItems(items) {
  for (const i of items) db.list = mergeItem(db.list, { id: id(), done: false, from: [], ...i, aisle: i.aisle ?? aisleFor(i.name, db.learned) });
  save(); render(); toast(`${items.length} ${items.length === 1 ? 'item' : 'items'} added`);
}
function learn(name, aisle) { if (aisleFor(name, db.learned) !== aisle) db.learned[itemKey(name)] = aisle; }

/* Sheets */
function open(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
const foot = l => `<div class="row foot"><button type="button" class="sec" data-do="close">Cancel</button><button class="pri">${l}</button></div>`;
const aisleSel = (cur, attr = '') => `<select ${attr} aria-label="Type">${AISLES.map(a => `<option ${a === cur ? 'selected' : ''}>${a}</option>`).join('')}</select>`;
const reviewRow = i => `<div class="rv"><input value="${esc([amount(i.qty, i.unit), i.name].filter(Boolean).join(' '))}" aria-label="Item">
  <button type="button" class="icon" data-do="drop" aria-label="Remove">${icon('x')}</button>${aisleSel(aisleFor(i.name, db.learned))}</div>`;
function review(items, note) {
  open(items.length ? `<form id="rev"><h2>Check ${items.length} ${items.length === 1 ? 'item' : 'items'}</h2><p class="dim small">${esc(note)}</p>${items.map(reviewRow).join('')}${foot('Add to list')}</form>`
    : `<h2>No items found</h2><p>${esc(note)}</p><div class="row foot"><button class="pri" data-do="close">OK</button></div>`);
}
function editItem(i) { open(`<form id="itemf" data-id="${i.id}"><h2>Edit item</h2><label class="f">Item<input name="name" value="${esc(i.name)}" required></label><label class="f">Amount<input name="amt" value="${esc(amount(i.qty, i.unit))}" placeholder="e.g. 500g"></label><label class="f">Type${aisleSel(i.aisle, 'name="aisle"')}</label><p class="small dim">Changing the type is remembered for next time.</p><button type="button" class="t" data-do="delitem" data-v="${i.id}">Remove from list</button>${foot('Save')}</form>`); }
function editRecipe(r) {
  let sec = ''; const how = (r?.steps ?? []).map(s => { const h = s.section && s.section !== sec ? `# ${s.section}\n` : ''; sec = s.section; return h + s.text; }).join('\n');
  const f = (n, l, v, t = 'text') => `<label class="f">${l}<input name="${n}" type="${t}" ${t === 'number' ? 'min="0"' : ''} value="${esc(v ?? '')}" ${n === 'title' ? 'required' : ''}></label>`;
  open(`<form id="recf" data-id="${r?.id ?? ''}"><h2>${r?.id ? 'Edit recipe' : 'New recipe'}</h2>${f('title', 'Name', r?.title)}<div class="row">${f('servings', 'Serves', r?.servings, 'number')}${f('prep', 'Prep min', r?.prep, 'number')}${f('cook', 'Cook min', r?.cook, 'number')}</div>${f('tags', 'Tags, separated by commas', r?.tags?.join(', '))}<label class="f">Ingredients, one per line<textarea name="ingredients">${esc(r?.ingredients?.join('\n'))}</textarea></label><label class="f">Method, one step per line (start a heading with #)<textarea name="steps">${esc(how)}</textarea></label><label class="f">Notes<textarea name="notes" style="min-height:80px">${esc(r?.notes)}</textarea></label>${f('url', 'Link', r?.url)}${r?.id ? '<button type="button" class="t" data-do="delrec">Delete recipe</button>' : ''}${foot('Save')}</form>`);
}
function toList(r) {
  open(`<form id="tolf"><h2>Add to shopping list</h2><p class="small dim">Untick anything you already have.</p>${r.ingredients.map((l, n) => { const p = parseIngredient(l), q = p.qty == null ? null : (p.max ?? p.qty) * factor(r), staple = /^(salt|water|(black |ground |freshly ground )*pepper|salt and (black )?pepper)$/i.test(shoppingName(p.name)); return `<label class="row" style="min-height:44px"><input type="checkbox" style="width:22px;min-height:22px;accent-color:var(--fill)" name="n" value="${n}" ${staple ? '' : 'checked'}><span>${esc(shoppingName(p.name))} <b>${esc(amount(q, p.unit))}</b></span></label>`; }).join('')}${foot('Add')}</form>`);
}

/* Photo: a vision model if the server has one, otherwise text recognition on the device. */
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try { const img = new Image(); img.src = url; await img.decode(); const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = img.naturalWidth * k; c.height = img.naturalHeight * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .85); }
  catch { throw new Error('That photo couldn’t be opened.'); } finally { URL.revokeObjectURL(url); }
}
const load = src => new Promise((ok, no) => { if (window.Tesseract) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Text recognition couldn’t load. Check your connection.')); document.head.append(s); });
async function readPhoto(file) {
  const run = job = Symbol(); open('<h2>Reading your list…</h2><p class="dim" id="prog">This can take a few seconds.</p><div class="row foot"><button class="sec" data-do="close">Cancel</button></div>');
  try {
    const image = await shrink(file); let items, note = 'Fix anything that was misread before adding it.';
    if (config.vision) items = parseList((await post('scan', { image })).items.join('\n'));
    else {
      await load('/vendor/tesseract/tesseract.min.js');
      const w = await Tesseract.createWorker('eng', 1, { workerPath: '/vendor/tesseract/worker.min.js', corePath: '/vendor/core', langPath: '/vendor/lang', workerBlobURL: false, logger: m => { const p = $('#prog'); if (p && m.status === 'recognizing text') p.textContent = `${Math.round(m.progress * 100)}% read`; } });
      try { items = parseList((await w.recognize(image)).data.text); } finally { await w.terminate(); }
      note = items.length ? 'Printed lists read best. Fix anything that was misread.' : 'Printed lists in good light work best. Handwriting needs the optional AI photo model.';
    }
    if (run === job) review(items, note);
  } catch (e) { if (run === job) open(`<h2>That didn’t work</h2><p>${esc(e.message)}</p><div class="row foot"><button class="pri" data-do="close">OK</button></div>`); }
}
let job, rec;
function voice() {
  const SR = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  open(`<form id="voicef"><h2>Say your list</h2><p class="dim" id="vs">${SR ? 'For example: “milk, two onions and a loaf of bread”.' : 'This browser can’t listen directly. Tap the box and use the microphone on your keyboard.'}</p>${SR ? `<button type="button" class="mic" id="mic" data-do="listen" aria-label="Start or stop listening">${icon('mic')}</button>` : ''}<label class="f">What you said<textarea name="t" id="heard" style="min-height:90px" required></textarea></label>${foot('Check items')}</form>`);
  if (SR) listen(SR);
}
function listen(SR = window.SpeechRecognition ?? window.webkitSpeechRecognition) {
  if (rec) return rec.stop();
  const box = $('#heard'), before = box.value.trim(), me = rec = new SR(); let final = '';
  me.lang = navigator.language || 'en-GB'; me.continuous = true; me.interimResults = true;
  me.onstart = () => { $('#mic')?.classList.add('on'); if ($('#vs')) $('#vs').textContent = 'Listening. Pause between items, and tap the microphone when done.'; };
  me.onresult = e => { final = [...e.results].map(r => r[0].transcript.trim()).filter(Boolean).join(', '); box.value = [before, final].filter(Boolean).join(', '); };
  me.onerror = e => { const s = $('#vs'); if (s && e.error !== 'aborted') s.textContent = e.error === 'not-allowed' ? 'Microphone access is blocked. Allow it in your browser settings, or type below.' : e.error === 'no-speech' ? 'Nothing heard. Tap the microphone to try again.' : 'Listening stopped. Tap the microphone to try again, or type below.'; };
  me.onend = () => { if (rec === me) rec = null; $('#mic')?.classList.remove('on'); };
  try { me.start(); } catch { rec = null; }
}
sheet.addEventListener('close', () => { job = null; rec?.abort(); sheet.innerHTML = ''; });
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });

/* Timers */
let timers = [], audio;
function startTimer(mins) { audio ??= window.AudioContext ? new AudioContext() : null; audio?.resume(); timers.push({ id: id(), end: Date.now() + mins * 60000 }); drawTimers(); }
function beep() { if (!audio) return; for (let i = 0; i < 4; i++) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .5; o.frequency.value = 880; g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .4); } }
function drawTimers() { $('#timers').innerHTML = timers.map(t => { const s = Math.max(0, Math.ceil((t.end - Date.now()) / 1000)); return `<button data-do="stoptimer" data-v="${t.id}" aria-label="Stop timer">${s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Time’s up'}</button>`; }).join(''); }
setInterval(() => { if (!timers.length) return; for (const t of timers) if (!t.rang && Date.now() >= t.end) { t.rang = true; beep(); navigator.vibrate?.([300, 200, 300]); } drawTimers(); }, 500);
async function awake(on) { if (!on) { wake?.release().catch(() => {}); wake = null; } else if (!wake || wake.released) wake = await navigator.wakeLock?.request('screen').catch(() => null) ?? null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && route().a === 'cook') awake(true); });

/* Actions */
const SAMPLE = { title: 'Tomato and lentil soup', url: '', image: '', servings: 4, prep: 10, cook: 30, total: 40, tags: ['Sample'], notes: 'A sample recipe to explore the app with.', ingredients: ['2 tbsp olive oil', '1 large onion, finely chopped', '2 cloves garlic, crushed', '1 tsp ground cumin', '200g/7oz red lentils', '400g tin chopped tomatoes', '1 litre vegetable stock', '100ml double cream', 'Salt and black pepper'], steps: ['Heat the oil in a large pan. Cook the onion gently for 8 minutes until soft.', 'Stir in the garlic and cumin and cook for 1 minute.', 'Add the lentils, tomatoes and stock. Bring to the boil, then simmer for 20 minutes.', 'Blend until smooth, stir in the cream and season to taste.'].map(text => ({ text, section: '' })) };
function addRecipe(r) { const x = { tags: [], notes: '', ...r, id: id(), added: Date.now() }; db.recipes.unshift(x); save(); location.hash = '#/r/' + x.id; }
async function importUrl(raw) {
  const url = raw.match(/https?:\/\/\S+/)?.[0] ?? 'https://' + raw.trim(), old = db.recipes.find(r => r.url === url);
  if (old) { location.hash = '#/r/' + old.id; return toast('You already have this one'); }
  const b = $('#go'), err = $('#err'); b.disabled = true; b.textContent = 'Getting…'; err.hidden = true;
  try { addRecipe(await post('import', { url })); toast('Recipe saved'); }
  catch (e) { if (!err.isConnected) return toast(e.message); err.innerHTML = `${esc(e.message)} <button data-do="new" data-v="${esc(url)}">Paste it in yourself</button>`; err.hidden = false; }
  finally { b.disabled = false; b.textContent = 'Get it'; }
}
const act = {
  close: () => sheet.close(), new: v => editRecipe(v ? { url: v } : null), sample: () => addRecipe(SAMPLE), tag: v => { view.tag = v; render(); },
  tab: v => { view.tab = v; render(); }, group: v => { db.group = v; save(); render(); }, edit: () => editRecipe(route().r), tolist: () => toList(route().r),
  cook: () => { view.step = 0; location.hash = '#/cook/' + route().b; },
  cross: v => { const s = view.off[route().b] ??= new Set(); s.has(+v) ? s.delete(+v) : s.add(+v); render(); },
  less: () => scale(-1), more: () => scale(1), goto: v => go(+v), prev: () => go(view.step - 1), next: () => go(view.step + 1),
  timer: v => startTimer(+v), stoptimer: v => { timers = timers.filter(t => t.id !== v); drawTimers(); },
  tick: v => { db.list = db.list.map(i => i.id === v ? { ...i, done: !i.done } : i); save(); render(); },
  item: v => editItem(db.list.find(i => i.id === v)), delitem: v => { db.list = db.list.filter(i => i.id !== v); save(); sheet.close(); render(); },
  clear: () => { const gone = db.list.filter(i => i.done); db.list = db.list.filter(i => !i.done); save(); render(); toast('Basket cleared', 'Undo', () => { db.list.push(...gone); save(); render(); }); },
  delrec: () => { const { r } = route(), at = db.recipes.indexOf(r); db.recipes.splice(at, 1); save(); sheet.close(); location.hash = '#/'; toast('Recipe deleted', 'Undo', () => { db.recipes.splice(at, 0, r); save(); render(); }); },
  drop: (v, b) => b.closest('.rv').remove(), voice, listen: () => listen(),
  photo: () => pick('image/*', readPhoto),
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' })); a.download = 'recipes-backup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
  restore: () => pick('.json,application/json', async f => { try { const d = JSON.parse(await f.text()); if (!Array.isArray(d.recipes) || !Array.isArray(d.list)) throw 0; const have = new Set(db.recipes.map(r => r.id)), had = new Set(db.list.map(i => i.id)); db.recipes.push(...d.recipes.filter(r => r.title && Array.isArray(r.ingredients) && Array.isArray(r.steps) && /^\w+$/.test(r.id) && !have.has(r.id)).map(r => ({ ...r, tags: r.tags ?? [], image: r.image ?? '' }))); db.list.push(...d.list.filter(i => i.name && /^\w+$/.test(i.id) && !had.has(i.id))); db.learned = { ...d.learned, ...db.learned }; save(); render(); toast('Backup restored'); } catch { toast('That isn’t a backup file from this app.'); } }),
};
function pick(accept, fn) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); }
function scale(d) { const { r } = route(); view.scale[r.id] = Math.max(1, (view.scale[r.id] ?? r.servings ?? 1) + d); render(); }
function go(n) { const { r } = route(); view.step = Math.max(0, Math.min(r.steps.length - 1, n)); render(); $('.step.now').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) act[b.dataset.do]?.(b.dataset.v, b); });
document.addEventListener('keydown', e => { if (route().a === 'cook' && !sheet.open) { if (e.key === 'ArrowRight') go(view.step + 1); if (e.key === 'ArrowLeft') go(view.step - 1); } });
document.addEventListener('change', e => {
  if (e.target.dataset.ch === 'units') { db.units = e.target.value; save(); render(); }
  if (e.target.matches('.rv input')) e.target.closest('.rv').querySelector('select').value = aisleFor(parseIngredient(e.target.value).name, db.learned);
});
document.addEventListener('input', e => { if (e.target.id === 'q') { view.q = e.target.value; $('#cards').innerHTML = cards(); } });
document.addEventListener('error', e => { if (e.target.matches?.('.pic img')) e.target.remove(); }, true);
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)), lines = s => s.split('\n').map(x => x.trim()).filter(Boolean);
  if (f.id === 'imp') importUrl($('#url').value);
  if (f.id === 'addf') { const items = parseList($('#add').value); if (items.length) { addItems(items); $('#add').focus(); } }
  if (f.id === 'voicef') review(parseSpoken(d.t), 'Check these before adding them.');
  if (f.id === 'rev') { const items = [...f.querySelectorAll('.rv')].map(r => { const p = parseIngredient(r.querySelector('input').value), aisle = r.querySelector('select').value; return { qty: p.qty, unit: p.unit, name: p.name, aisle }; }).filter(i => i.name); items.forEach(i => learn(i.name, i.aisle)); sheet.close(); if (items.length) addItems(items); }
  if (f.id === 'itemf') { const p = parseIngredient(d.amt + ' x'), ok = p.qty != null; learn(d.name, d.aisle); db.list = db.list.map(i => i.id === f.dataset.id ? { ...i, name: d.name.trim(), aisle: d.aisle, qty: ok ? p.qty : null, unit: ok ? p.unit : '' } : i); save(); sheet.close(); render(); }
  if (f.id === 'tolf') { const { r } = route(), k = factor(r); const items = new FormData(f).getAll('n').map(n => { const p = parseIngredient(r.ingredients[n]); return { name: shoppingName(p.name), qty: p.qty == null ? null : (p.max ?? p.qty) * k, unit: p.unit, from: [r.title] }; }); sheet.close(); if (items.length) addItems(items); }
  if (f.id === 'recf') {
    let section = ''; const steps = lines(d.steps).flatMap(t => { if (t[0] === '#') { section = t.replace(/^#+\s*/, ''); return []; } return [{ text: t, section }]; }), old = db.recipes.find(r => r.id === f.dataset.id), prep = +d.prep || null, cook = +d.cook || null;
    const r = { title: d.title.trim(), servings: +d.servings || null, prep, cook, total: old && old.prep === prep && old.cook === cook ? old.total : (prep ?? 0) + (cook ?? 0) || null, tags: [...new Set(d.tags.split(',').map(t => t.trim()).filter(Boolean))], ingredients: lines(d.ingredients), steps, notes: d.notes.trim(), url: d.url.trim(), image: old?.image ?? '' };
    sheet.close(); if (old) { Object.assign(old, r); delete view.scale[old.id]; delete view.off[old.id]; save(); render(); } else addRecipe(r);
  }
});
function render() {
  const { a, r } = route(), keep = $('#steps')?.scrollTop, pan = $('.pan')?.scrollTop, act = document.activeElement, was = act?.dataset?.do && app.contains(act) ? `[data-do="${act.dataset.do}"][data-v="${CSS.escape(act.dataset.v ?? '')}"]` : '';
  const cooking = a === 'cook' && r?.steps.length; document.body.classList.toggle('cook', !!cooking); awake(cooking);
  app.innerHTML = cooking ? cook(r) : a === 'r' && r ? recipe(r) : a === 'list' ? shopping() : home();
  if (cooking && keep) { $('#steps').scrollTop = keep; } if (cooking && pan) $('.pan').scrollTop = pan;
  if (was) app.querySelector(was)?.focus({ preventScroll: true });
  const left = db.list.filter(i => !i.done).length;
  $('#tabs').innerHTML = `<a href="#/" ${a !== 'list' ? 'aria-current="page"' : ''}>${icon('book')}Recipes</a><a href="#/list" ${a === 'list' ? 'aria-current="page"' : ''}>${icon('cart')}Shopping${left ? ` (${left})` : ''}</a>`;
}
window.addEventListener('hashchange', () => { if (sheet.open) sheet.close(); view.tab = 'ing'; if (route().a !== 'cook') view.step = 0; render(); scrollTo(0, 0); });
render();
const shared = new URLSearchParams(location.search), link = [shared.get('url'), shared.get('text'), shared.get('title')].map(s => s?.match(/https?:\/\/\S+/)?.[0]).find(Boolean);
if (link) { history.replaceState(null, '', '/'); render(); $('#url').value = link; importUrl(link); }
navigator.serviceWorker?.register('/sw.js').catch(() => {});
