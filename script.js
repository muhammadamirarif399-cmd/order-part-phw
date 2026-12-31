// Ganti dengan URL Cloudflare Worker setelah Worker di-deploy.
const API_URL = 'https://website-order-api.muhammadamirarif399.workers.dev/';
let token, role, saya, editId = '', data = {orders:[], nerci:[]}, daftarPN = [];
const normPN = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
async function call(fn, ok, ...a) {
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'API_CALL', fn, args: a })
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const result = await response.json();
    if (!result || result.ok !== true) throw new Error(result?.error || 'Permintaan gagal.');
    ok(result.data);
  } catch (e) {
    const submit = $('kirim');
    if (submit) submit.disabled = false;
        const btn = document.querySelector('#login button');
    if (btn) { btn.disabled = false; btn.textContent = 'Masuk'; }
    alert(e.message || 'Tidak dapat terhubung ke server.');
  }
}
function masuk() {
  const btn = document.querySelector('#login button');
  btn.disabled = true; btn.textContent = 'Memproses...';
  call('login', r => {
    token = r.token; role = r.role; saya = r.nama;
    $('who').textContent = r.nama + ' (' + r.role.toLowerCase() + ')';
    $('login').hidden = true; $('app').hidden = false;
    tab(role === 'PLANNER' ? 'daftar' : 'order');
    muatDaftarPN();
  }, $('nama').value, $('pin').value);
}
function muatDaftarPN() {
  try {
    const simpan = JSON.parse(localStorage.getItem('daftarPN') || '[]');
    daftarPN = simpan.map(x => ({ pn: x[0], nama: x[1], k: normPN(x[0]) }));
  } catch (e) {}
  setTimeout(async () => {
    try {
      const r = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'API_CALL', fn: 'daftarPN', args: [token] })
      });
      const j = await r.json();
      if (!j || !j.ok) return;
      daftarPN = j.data.map(x => ({...x, k: normPN(x.pn)}));
      try { localStorage.setItem('daftarPN', JSON.stringify(j.data.map(x => [x.pn, x.nama]))); } catch (e) {}
    } catch (e) {}
  }, 1500);
}
function tab(t) {
  ['order','daftar','nerci'].forEach(x => $(x).hidden = x !== t);
  document.querySelectorAll('nav button').forEach(b => b.className = b.dataset.t === t ? 'on' : 'alt');
  if (t !== 'order') muat();
}
function muat() { call('getData', d => { data = d; gambar(); }, token); }
function tambah(p) {
  const d = document.createElement('div');
  d.className = 'part';
  d.innerHTML = '<span style="position:relative"><input class="pn" placeholder="Part number" autocomplete="off" style="width:100%;box-sizing:border-box" oninput="saran(this)" onchange="cek(this)" onblur="setTimeout(()=>{this.nextElementSibling.style.display=\'none\'},200)"><span class="saran" style="display:none;position:absolute;left:0;right:0;top:100%;z-index:9;background:#fff;border:1px solid #ccc;border-radius:8px;max-height:240px;overflow:auto;box-shadow:0 4px 14px rgba(0,0,0,.18)"></span></span><input class="qty" type="number" min="1" value="1" aria-label="Qty"><select class="batch" aria-label="Batch"><option>NEW</option><option>REMAN</option><option>REPAIRED</option></select><button class="alt" aria-label="Hapus part" onclick="this.parentNode.remove()">×</button><small class="ket"></small>';
  $('parts').appendChild(d);
  if (p) {
    d.querySelector('.pn').value = p.pn;
    d.querySelector('.qty').value = p.qty;
    d.querySelector('.batch').value = p.batch;
    cek(d.querySelector('.pn'), true);
  }
}
function cek(el, diam) {
  if (!el.value.trim()) return;
  const ket = el.closest('.part').querySelector('.ket');
  if (daftarPN.length) {
    const x = daftarPN.find(y => y.k === normPN(el.value));
    el.className = x ? 'pn' : 'pn bad';
    if (ket) ket.textContent = x ? x.nama : 'Belum terdaftar / belum lengkap, kalau dikirim akan masuk Nerci';
    return;
  }
  call('cekPN', r => {
    el.className = r[0].ok ? 'pn' : 'pn bad';
    if (ket) ket.textContent = r[0].ok ? r[0].nama : 'Belum terdaftar / belum lengkap, kalau dikirim akan masuk Nerci';
  }, token, [el.value]);
}
function saran(el) {
  const box = el.nextElementSibling;
  const k = normPN(el.value);
  if (!k || !daftarPN.length) { box.style.display = 'none'; return; }
  const awal = [], tengah = [];
  for (const x of daftarPN) {
    if (x.k.startsWith(k)) awal.push(x);
    else if (x.k.includes(k)) tengah.push(x);
    if (awal.length >= 20) break;
  }
  const list = awal.concat(tengah).slice(0, 20);
  if (!list.length) { box.style.display = 'none'; return; }
  box.innerHTML = list.map(x =>
    '<div data-pn="' + esc(x.pn) + '" onmousedown="pilihPN(this)" style="padding:8px 10px;cursor:pointer;border-bottom:1px solid #eee"><b>' + esc(x.pn) + '</b><br><small>' + esc(x.nama) + '</small></div>'
  ).join('');
  box.style.display = 'block';
}
function pilihPN(el) {
  const input = el.closest('.part').querySelector('.pn');
  input.value = el.dataset.pn;
  el.parentNode.style.display = 'none';
  cek(input);
}
const FIELD = ['bcs','unit','gl','tipe','desk','supply','notif','submo'];
function kirim() {
  const o = {parts: [...document.querySelectorAll('.part')].map(d => ({pn: d.querySelector('.pn').value, qty: d.querySelector('.qty').value, batch: d.querySelector('.batch').value}))};
  FIELD.forEach(f => o[f] = $(f).value);
  $('kirim').disabled = true;
  o.id = editId;
  call('buatOrder', r => {
    $('kirim').disabled = false;
    bersih();
    alert('Order ' + r.id + ' terkirim.' + (r.belum ? ' ' + r.belum + ' PN belum terdaftar, lengkapi data Nerci.' : ''));
    tab(r.belum ? 'nerci' : 'daftar');
  }, token, o);
}
function bersih() {
  editId = '';
  FIELD.forEach(f => $(f).value = '');
  $('parts').innerHTML = ''; tambah();
  $('mode').hidden = true; $('kirim').textContent = 'Kirim order';
}
function revisi(i) {
  const o = data.orders[i];
  bersih();
  editId = o.id;
  FIELD.forEach(f => $(f).value = o[f] || '');
  $('parts').innerHTML = '';
  o.parts.forEach(tambah);
  $('mode').hidden = false;
  $('mode').querySelector('b').textContent = 'Revisi ' + o.id + '. PN Nerci boleh dihapus (×) dari order, proses Nercinya tetap jalan.';
  $('kirim').textContent = 'Kirim revisi';
  tab('order');
}
function foto(el, i) {
  call('lihatGambar', src => { el.outerHTML = '<img class="foto" alt="Lampiran Nerci" src="' + src + '">'; }, token, data.nerci[i].id);
}
function kecilkan(file, done) {
  if (!file) return done('');
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 1200 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    done(c.toDataURL('image/jpeg', 0.8));
  };
  img.onerror = () => alert('File harus berupa gambar (JPG atau PNG).');
  img.src = URL.createObjectURL(file);
}
const inp = (id, label, v) => '<label>' + label + '<input id="' + id + '" value="' + esc(v) + '"></label>';
const opsi = (id, list, v) => '<label>Status<select id="' + id + '">' + list.map(x => '<option' + (x === v ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label>';
function gambar() {
  const q = $('cari').value.toUpperCase(), planner = role === 'PLANNER';
  $('orders').innerHTML = data.orders.map((o, i) => [o, i]).filter(([o]) => JSON.stringify(o).toUpperCase().includes(q) && (!$('filter').value || !o[$('filter').value])).map(([o, i]) =>
    '<details class="box' + (o.parts.some(p => p.remark.includes('BELUM')) ? ' bad' : '') + '"><summary><b>' + esc(o.id) + '</b> ' + esc(o.unit) + ' | ' + esc(o.mostatus || o.status) + (o.mo ? ' | MO ' + esc(o.mo) : '') + '<br><small>' + esc(o.oleh) + ', ' + esc(o.tgl) + '</small></summary>' +
    '<ul>' + o.parts.map(p => '<li>' + esc(p.pn) + ', qty ' + esc(p.qty) + ', ' + esc(p.batch) + ' <small>' + esc(p.remark) + '</small></li>').join('') + '</ul>' +
    '<p>BCS: ' + esc(o.bcs) + '<br>GL: ' + esc(o.gl) + '<br>Problem: ' + esc(o.tipe) + ' ' + esc(o.desk) + '<br>Supply: ' + esc(o.supply) + '<br>Notif: ' + esc(o.notif) + ', Sub MO: ' + esc(o.submo) + '<br>Reservasi: ' + esc(o.resv) + '</p>' +
    (!o.mo && !['COMP','CLSD'].includes(o.mostatus) && (planner || o.oleh === saya) ? '<p><button class="alt" onclick="revisi(' + i + ')">Revisi order</button></p>' : '') +
    (planner ? '<div class="grid">' + inp('mo' + i, 'Nomor MO', o.mo) + inp('rs' + i, 'Reservasi', o.resv) + opsi('st' + i, ['','INIT','WAPV','INPV','APPV','COMP','CLSD','RJCT'], o.mostatus) + '</div><p><button onclick="proses(' + i + ')">Simpan proses</button></p>' : '') +
    '</details>').join('') || '<div class="box">Belum ada order.</div>';
  $('nerci').innerHTML = data.nerci.map((n, i) => {
    const selesai = n.status === 'TERDAFTAR';
    return '<details class="box' + (selesai ? '' : ' bad') + '"><summary><b>' + esc(n.pn) + '</b> | ' + esc(n.status) + '<br><small>' + esc(n.req) + ', ' + esc(n.tgl) + '</small></summary>' +
      (n.gambar ? '<p><button class="alt" onclick="foto(this,' + i + ')">Lihat gambar</button></p>' : '') +
      (selesai ? '<p>' + esc(n.nama) + '<br>Bagian dari: ' + esc(n.bagian) + '<br>Fungsi: ' + esc(n.fungsi) + '</p>' : '<div class="grid">' + inp('nm' + i, 'Nama barang', n.nama) + inp('bg' + i, 'Bagian dari', n.bagian) + inp('fs' + i, 'Fungsi', n.fungsi) + '<label>Lampirkan gambar<input id="gb' + i + '" type="file" accept="image/*"></label>' + (planner ? opsi('ns' + i, ['DIAJUKAN','DIPROSES','TERDAFTAR','DITOLAK'], n.status) : '') + '</div><p><button onclick="nerci(' + i + ')">' + (planner ? 'Simpan Nerci' : 'Ajukan Nerci') + '</button></p>') + '</details>';
  }).join('') || '<div class="box">Tidak ada PN yang perlu di-Nerci.</div>';
}
function proses(i) {
  call('prosesOrder', () => { alert('Proses tersimpan.'); muat(); }, token, data.orders[i].id, $('mo' + i).value.trim(), $('rs' + i).value.trim(), $('st' + i).value);
}
function nerci(i) {
  kecilkan($('gb' + i).files[0], g => {
    call('simpanNerci', () => { alert('Data Nerci tersimpan.'); muat(); }, token, {id: data.nerci[i].id, nama: $('nm' + i).value, bagian: $('bg' + i).value, fungsi: $('fs' + i).value, gambar: g, status: role === 'PLANNER' ? $('ns' + i).value : ''});
  });
}
tambah();
