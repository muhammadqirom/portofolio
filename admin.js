const $ = id => document.getElementById(id);
let editing = null;
function say(t) { $('msg').textContent = t; $('msg').hidden = false; clearTimeout(say.t); say.t = setTimeout(() => $('msg').hidden = true, 3500); }
async function api(path, method = 'GET', body, type) {
  const r = await fetch('/api/' + path, { method, body: type ? body : body && JSON.stringify(body), headers: { 'content-type': type || 'application/json' } });
  const d = await r.json();
  if (!r.ok) { say(d.error); throw new Error(d.error); }
  return d;
}
const data = f => Object.fromEntries([...new FormData(f)]);

async function load() {
  const { settings, posts } = await api('site');
  for (const [k, v] of Object.entries(settings)) if ($('settings').elements[k]) $('settings').elements[k].value = v;
  $('list').replaceChildren(...posts.map(p => {
    const li = document.createElement('li');
    li.className = 'list-group-item d-flex gap-2 align-items-center';
    const name = Object.assign(document.createElement('span'), { className: 'me-auto', textContent: `${p.title} (${p.type})` });
    const edit = Object.assign(document.createElement('button'), { className: 'btn btn-sm btn-outline-primary', textContent: 'Ubah' });
    const del = Object.assign(document.createElement('button'), { className: 'btn btn-sm btn-outline-danger', textContent: 'Hapus' });
    edit.onclick = () => {
      editing = p.id;
      for (const k of ['type', 'title', 'body', 'url']) $('post').elements[k].value = p[k];
      $('post').scrollIntoView();
    };
    del.onclick = async () => { if (confirm('Hapus posting ini?')) { await api('posts/' + p.id, 'DELETE'); say('Posting dihapus'); load(); } };
    li.append(name, edit, del);
    return li;
  }));
}
function open() { $('login').hidden = true; $('panel').hidden = false; load(); }

async function compress(file) {
  if (!/image\/(jpeg|png|webp)/.test(file.type)) return file;
  const img = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const out = await new Promise(r => c.toBlob(r, 'image/webp', .82));
  return out.size < file.size ? out : file;
}
document.querySelectorAll('input[type=file]').forEach(input => input.onchange = async () => {
  if (!input.files[0]) return;
  say('Mengunggah, tunggu sebentar');
  const file = await compress(input.files[0]);
  if (file.size > 4e6) return say('Maksimal 4 MB. Untuk video, pakai link YouTube.');
  const type = input.dataset.to === 'lottie' ? 'application/json' : file.type;
  const { url } = await api('upload', 'POST', file, type);
  input.form.elements[input.dataset.to].value = url;
  say('File terunggah. Tekan Simpan.');
});

$('login').onsubmit = async e => { e.preventDefault(); await api('login', 'POST', data(e.target)); open(); };
$('post').onsubmit = async e => {
  e.preventDefault();
  const { type, title, body, url } = data(e.target);
  await api(editing ? 'posts/' + editing : 'posts', editing ? 'PUT' : 'POST', { type, title, body, url });
  e.target.reset(); say('Posting disimpan'); load();
};
$('post').onreset = () => editing = null;
$('settings').onsubmit = async e => {
  e.preventDefault();
  const s = data(e.target);
  await api('settings', 'PUT', s); say('Tampilan disimpan');
};
fetch('/api/me').then(r => r.ok && open());
