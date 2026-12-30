import { getStore } from '@netlify/blobs';

const json = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });
const enc = new TextEncoder();
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'application/json'];

async function sign(msg, secret) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Buffer.from(await crypto.subtle.sign('HMAC', k, enc.encode(msg))).toString('hex');
}

export default async req => {
  const store = getStore({ name: 'portofolio', consistency: 'strong' });
  const { pathname: p } = new URL(req.url), m = req.method;

  if (p.startsWith('/media/')) {
    const file = await store.getWithMetadata('media/' + p.slice(7), { type: 'arrayBuffer' });
    if (!file) return new Response('Tidak ditemukan', { status: 404 });
    const size = file.data.byteLength;
    const h = { 'content-type': file.metadata.type, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' };
    const r = (req.headers.get('range') || '').match(/^bytes=(\d+)-(\d*)$/);
    if (r && +r[1] < size) {
      const end = r[2] ? Math.min(+r[2], size - 1) : size - 1;
      h['content-range'] = `bytes ${r[1]}-${end}/${size}`;
      return new Response(file.data.slice(+r[1], end + 1), { status: 206, headers: h });
    }
    return new Response(file.data, { headers: h });
  }

  const site = (await store.get('site', { type: 'json' })) || { settings: {}, posts: [] };
  if (p === '/api/site' && m === 'GET') return json(site);

  const password = (Netlify.env.get('ADMIN_PASSWORD') || '').trim();
  if (p === '/api/login' && m === 'POST') {
    const body = await req.json();
    if (!password || body.password !== password) {
      await new Promise(r => setTimeout(r, 1500));
      return json({ error: password ? 'Kata sandi salah' : 'ADMIN_PASSWORD belum terbaca' }, 401);
    }
    const exp = String(Date.now() + 8 * 3600e3);
    return json({ ok: true }, 200, { 'set-cookie': `s=${exp}.${await sign(exp, password)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800` });
  }
  const c = (req.headers.get('cookie') || '').match(/(?:^|; )s=(\d+)\.([a-f0-9]+)/);
  if (!(password && c && +c[1] > Date.now() && c[2] === await sign(c[1], password))) return json({ error: 'Silakan masuk dulu' }, 401);
  if (p === '/api/me') return json({ ok: true });

  if (p === '/api/upload' && m === 'POST') {
    const type = req.headers.get('content-type');
    if (!TYPES.includes(type)) return json({ error: 'Jenis file tidak didukung' }, 400);
    const data = await req.arrayBuffer();
    if (data.byteLength > 4e6) return json({ error: 'Ukuran maksimal 4 MB' }, 413);
    const key = crypto.randomUUID() + '.' + type.split('/')[1];
    await store.set('media/' + key, data, { metadata: { type } });
    return json({ url: '/media/' + key });
  }

  const id = p.match(/^\/api\/posts(?:\/(\d+))?$/);
  if (p === '/api/settings' && m === 'PUT') {
    site.settings = await req.json();
  } else if (id && m === 'DELETE' && id[1]) {
    const old = site.posts.find(x => x.id === +id[1]);
    if (old?.url?.startsWith('/media/')) await store.delete('media/' + old.url.slice(7));
    site.posts = site.posts.filter(x => x !== old);
  } else if (id && (m === 'POST' || (m === 'PUT' && id[1]))) {
    const { type, title, body, url } = await req.json();
    if (m === 'POST') site.posts.unshift({ id: Date.now(), type, title, body, url });
    else site.posts = site.posts.map(x => x.id === +id[1] ? { id: x.id, type, title, body, url } : x);
  } else return json({ error: 'Tidak ditemukan' }, 404);

  await store.setJSON('site', site);
  return json({ ok: true });
};

export const config = { path: ['/api/*', '/media/*'] };
