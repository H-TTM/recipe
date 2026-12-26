import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { spawn } from 'node:child_process'; import { once } from 'node:events';
const listen = async h => { const s = http.createServer(h).listen(0, '127.0.0.1'); await once(s, 'listening'); return s; };
async function boot(port, env = {}) { const p = spawn(process.execPath, ['server.js'], { env: { PATH: process.env.PATH, PORT: port, ...env } }); await once(p.stdout, 'data'); return p; }
const post = (port, path, data) => fetch(`http://127.0.0.1:${port}/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
test('private addresses are refused', async () => {
  const p = await boot(4101);
  try { for (const url of ['http://127.0.0.1:4101/', 'http://localhost:4101/', 'http://169.254.169.254/latest', 'http://[::1]:4101/', 'http://2130706433/', 'http://[::ffff:127.0.0.1]/', 'file:///etc/passwd', 'nonsense']) { const r = await post(4101, 'import', { url }); assert.equal(r.status, 400, url); }
    assert.equal((await fetch('http://127.0.0.1:4101/..%2fserver.js')).status, 404); assert.equal((await fetch('http://127.0.0.1:4101/vendor/lang/..%2f..%2f..%2f..%2fpackage.json')).status, 404);
  } finally { p.kill(); }
});
test('import, redirect, AI fallback, photo and password', async () => {
  const site = await listen((q, r) => {
    if (q.url === '/old') { r.writeHead(301, { location: '/recipe' }); return r.end(); }
    if (q.url === '/blocked') { r.writeHead(403); return r.end(); }
    r.setHeader('content-type', 'text/html');
    r.end(q.url === '/recipe' ? '<p>Life story</p><script type="application/ld+json">{"@type":"Recipe","name":"Pie","recipeIngredient":["1 egg"],"recipeInstructions":"Bake."}</script>' : '<h1>Nan’s stew</h1><p>200g beef</p>');
  });
  let seen; const ai = await listen((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { seen = { body: JSON.parse(b), auth: q.headers.authorization }; r.end(JSON.stringify({ choices: [{ message: { content: '```json\n' + JSON.stringify(seen.body.model === 'eye' ? { items: ['milk', '2 onions'] } : { found: true, title: 'Nan’s stew', servings: null, ingredients: ['200g beef'], steps: ['Stew it.'] }) + '\n```' } }] })); }); });
  const base = `http://127.0.0.1:${site.address().port}`;
  const p = await boot(4102, { ALLOW_PRIVATE_HOSTS: '1', AI_BASE_URL: `http://127.0.0.1:${ai.address().port}/v1`, AI_API_KEY: 'k', AI_MODEL: 'txt', AI_VISION_MODEL: 'eye' }), locked = await boot(4103, { APP_PASSWORD: 'pw' });
  try {
    const a = await (await post(4102, 'import', { url: base + '/old' })).json(); assert.equal(a.title, 'Pie'); assert.ok(!a.byAI); assert.equal(seen, undefined, 'structured pages must not call AI');
    const b = await (await post(4102, 'import', { url: base + '/plain' })).json(); assert.equal(b.byAI, true); assert.equal(b.ingredients[0], '200g beef'); assert.equal(seen.auth, 'Bearer k'); assert.match(seen.body.messages[0].content, /200g beef/);
    assert.match((await (await post(4102, 'import', { url: base + '/blocked' })).json()).error, /blocking/);
    assert.deepEqual((await (await post(4102, 'scan', { image: 'data:image/jpeg;base64,AAAA' })).json()).items, ['milk', '2 onions']);
    assert.equal((await fetch('http://127.0.0.1:4103/')).status, 401);
    assert.equal((await fetch('http://127.0.0.1:4103/', { headers: { authorization: 'Basic ' + btoa('me:pw') } })).status, 200);
  } finally { p.kill(); locked.kill(); site.close(); ai.close(); }
});
