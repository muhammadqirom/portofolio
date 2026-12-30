const $ = id => document.getElementById(id);
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const safe = u => /^(https?:\/\/|\/media\/)/.test(u || '') ? u : '';
const pulse = { v: '5.7.0', fr: 30, ip: 0, op: 60, w: 200, h: 200, layers: [{ ty: 4, ip: 0, op: 60, st: 0,
  ks: { p: { a: 0, k: [100, 100] }, s: { a: 1, k: [{ t: 0, s: [60, 60], i: { x: .6, y: 1 }, o: { x: .4, y: 0 } }, { t: 30, s: [100, 100], i: { x: .6, y: 1 }, o: { x: .4, y: 0 } }, { t: 60, s: [60, 60] }] } },
  shapes: [{ ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [160, 160] } }, { ty: 'fl', c: { a: 0, k: [.18, .29, 1, 1] }, o: { a: 0, k: 100 } }] }] };

function media(p) {
  const url = safe(p.url);
  if (!url) return null;
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/))([\w-]{11})/);
  if (p.type === 'video' && yt) return el('iframe', { src: 'https://www.youtube.com/embed/' + yt[1], allowFullscreen: true, title: p.title });
  if (p.type === 'video') return el('video', { src: url, controls: true, preload: 'metadata' });
  if (p.type === 'foto') return el('img', { src: url, alt: p.title, loading: 'lazy' });
  return el('a', { href: url, textContent: 'Buka tautan', target: '_blank', rel: 'noopener' });
}

(async () => {
  const { settings: s, posts } = await (await fetch('/api/site')).json();
  const root = document.documentElement.style;
  for (const k of ['bg', 'ink', 'accent']) if (s[k]) root.setProperty('--' + k, s[k]);
  if (s.font) root.setProperty('--font', `'${s.font}'`);
  document.title = $('name').textContent = s.name || 'Nama Anda';
  $('tagline').textContent = s.tagline || 'Tulis keahlian Anda di panel admin.';
  $('about').textContent = s.about || '';
  if (s.email) { $('email').href = 'mailto:' + s.email; $('email').hidden = false; }
  for (const p of posts) {
    const col = el('div', { className: 'col-12 col-sm-6 col-lg-' + (12 / (+s.columns || 3)) });
    const card = el('article', { className: 'work' });
    const m = media(p);
    if (m) card.append(m);
    card.append(el('h3', { className: 'h5 mt-2', textContent: p.title }), el('p', { textContent: p.body }));
    col.dataset.aos = 'fade-up';
    col.append(card); $('posts').append(col);
  }
  if (!posts.length) $('posts').append(el('p', { textContent: 'Belum ada karya. Tambahkan lewat halaman /admin.' }));

  const move = s.motion !== 'mati' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  lottie.loadAnimation({ container: $('lottie'), renderer: 'svg', loop: move, autoplay: move, ...(safe(s.lottie) ? { path: s.lottie } : { animationData: pulse }) });
  AOS.init({ once: true, disable: !move });
  if (!move) return;
  gsap.from('[data-g]', { y: 30, opacity: 0, stagger: .12, duration: .7 });
  document.querySelectorAll('.work').forEach(c => {
    c.onpointerenter = () => Motion.animate(c, { y: -6 });
    c.onpointerleave = () => Motion.animate(c, { y: 0 });
  });
  addEventListener('load', () => AOS.refresh());
})();
