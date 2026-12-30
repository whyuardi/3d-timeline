// Alur aplikasi: pembuka, peta, pratinjau, membuat video, hasil.
import { Peta } from './peta.js';
const $ = i => document.getElementById(i), HP = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory ?? 8) <= 4, jepit = (x, a, b) => Math.min(b, Math.max(a, x));
const PRIBADI = /\b(rumah|kos|kost|kosan|kontrakan|asrama|mess)\b/i, CEPAT = ['Kos', 'Rumah', 'Kontrakan', 'Kampus', 'Warung', 'Tempat kerja'], IKON = { putar: 'M8 5l11 7-11 7z', jeda: 'M8 5v14M16 5v14', x: 'M6 6l12 12M18 6L6 18', naik: 'M12 19V5M6 11l6-6 6 6', turun: 'M12 5v14M6 13l6 6 6-6' };
const ikon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IKON[n]}"/></svg>`, buat = (t, k, isi) => { const e = document.createElement(t); if (k) e.className = k; if (isi !== undefined) e.textContent = isi; return e; };
const kosong = () => ({ judul: 'Jejakku', subjudul: '', penutup: 'Ini ceritaku', penutupKet: '', suasana: 'soremalam', tempat: [] });
const WAHYU = () => ({ judul: 'Jejak Wahyu', subjudul: 'Jogja, 2022–2026', penutup: 'Lulus', penutupKet: 'April 2026', suasana: 'soremalam', tokoh: true, tempat: [{ nama: 'Kos', ket: 'Semester 1–5', x: 512.6, z: 395, samar: true }, { nama: 'Kampus UTY', ket: 'Informatika, 2022–2026', x: 711, z: 205, samar: false }, { nama: 'Kontrakan', ket: 'Semester 6–8', x: 301.6, z: 566, samar: true }] });
let milik = kosong(), isi = milik, contoh = false, ukuran = HP ? 720 : 1080, layar = 'buka', kini = -1;

// ---------- Simpanan kecil di perangkat (tanpa foto) ----------
const simpan = () => { if (contoh) return; try { localStorage.setItem('jejak1', JSON.stringify({ ...milik, tempat: milik.tempat.map(({ nama, ket, x, z, samar, samarSendiri }) => ({ nama, ket, x, z, samar, samarSendiri })) })); } catch { /* tidak wajib */ } };
try { const s = JSON.parse(localStorage.getItem('jejak1')); if (s && Array.isArray(s.tempat)) milik = isi = { ...kosong(), ...s, tempat: s.tempat.filter(t => Number.isFinite(t?.x) && Number.isFinite(t?.z)).slice(0, 6) }; } catch { /* mulai baru */ }

let tKabar; const kabar = (s, ms = 3200) => { const k = $('kabar'); k.textContent = s; k.hidden = false; clearTimeout(tKabar); tKabar = setTimeout(() => k.hidden = true, ms); };
function buka(n) { layar = n; for (const s of ['buka', 'peta', 'film', 'jadi']) $(s).hidden = s !== n; const v = $('hero'); if (n === 'buka') { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {}); else v.pause(); } else v.pause(); if (n !== 'jadi') $('hasil').pause(); if (n === 'peta') peta?.ukur(); }

// ---------- Peta ----------
let peta, tempatUmum = []; const samarBawaan = t => { if (!t.samarSendiri) t.samar = PRIBADI.test(t.nama); };
const siapPeta = Promise.all([fetch('jogja.json').then(r => r.json()), fetch('tempat.json').then(r => r.json())]).then(([[d], t]) => ({ d, t }));
async function kePeta() {
  contoh = false; isi = milik; buka('peta'); if (!peta) { try { const { d, t } = await siapPeta; await document.fonts.load('700 13px "Plus Jakarta Sans"').catch(() => {}); tempatUmum = t.map(([nama, jenis, x, z]) => ({ nama, jenis, x, z, kecil: ['ATM', 'Penanda', 'Parkir', 'Tempat'].includes(jenis) })); peta = new Peta($('kPeta'), d, tempatUmum, { ketuk }); window.peta = peta; } catch { return kabar('Petanya gagal dimuat. Cek internet lalu muat ulang halaman.', 9000); } for (const p of milik.tempat) p.p ??= peta.cari(p.x, p.z, 3); } daftar(); siapkanMesin().catch(() => {});
}
function ketuk(k) {
  if (k.kosong) return; if (k.ada !== undefined) { kini = k.ada; return daftar(); } const T = milik.tempat, sama = T.findIndex(t => t.p === k.p); if (sama >= 0) { kini = sama; return daftar(); }
  if (T.length >= 6) return kabar('Maksimal 6 tempat. Hapus satu dulu kalau mau mengganti.'); const t = { nama: singkat(k.nama), ket: '', x: k.x, z: k.z, p: k.p }; samarBawaan(t); T.push(t); kini = T.length - 1; simpan(); daftar();
}
const singkat = n => !n ? '' : /kampus|gedung depan/i.test(n) ? 'Kampus UTY' : n.replace(/ UTY$/, '').split(' ').reduce((a, k) => (a + ' ' + k).trim().length <= 20 ? (a + ' ' + k).trim() : a, '');
function daftar() {
  const T = milik.tempat, D = $('daftar'); peta.pilihan = T; peta.minta(); D.replaceChildren(...T.map((t, i) => { const l = buat('li', i === kini ? 'kini' : ''), a = buat('button', 'nm'), b = buat('b', '', i + 1), x = buat('button', 'bulat x'); a.append(b, buat('span', '', t.nama || 'Belum bernama')); a.onclick = () => { kini = i; peta.terbang(t.x, t.z, Math.max(peta.s, 2)); daftar(); }; x.innerHTML = ikon('x'); x.setAttribute('aria-label', 'Hapus tempat ' + (i + 1)); x.onclick = () => { T.splice(i, 1); kini = Math.min(kini, T.length - 1); simpan(); daftar(); }; l.append(a, x); return l; })); D.children[kini]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const t = T[kini]; $('cepat').hidden = !t; if (t) $('cepat').querySelector('div').replaceChildren(...CEPAT.map(n => { const b = buat('button', '', n); b.setAttribute('aria-pressed', t.nama === n); b.onclick = () => { t.nama = n; samarBawaan(t); simpan(); daftar(); }; return b; }));
  $('jPeta').hidden = T.length > 0 && innerWidth < 900; $('kPilih').textContent = !T.length ? 'Pilih 2 sampai 6, urut dari yang pertama kamu tempati.' : T.length === 1 ? 'Satu lagi, lalu videonya bisa dilihat.' : T.length < 6 ? 'Tambah lagi, atau langsung lihat videonya.' : 'Sudah penuh, 6 tempat.'; $('lanjut').disabled = T.length < 2;
}
function cari() { const q = $('cari').value.trim().toLowerCase(), H = $('hasilCari'), c = tempatUmum.filter(t => !q || t.nama.toLowerCase().includes(q) || t.jenis.toLowerCase().includes(q)); H.hidden = false; H.replaceChildren(...c.map(t => { const l = buat('li'), b = buat('button', '', t.nama); b.append(buat('span', '', t.jenis)); b.onclick = () => { H.hidden = true; $('cari').value = ''; $('cari').blur(); peta.terbang(t.x, t.z, 2.4); const p = peta.cari(t.x, t.z, 6); if (p) ketuk({ x: t.x, z: t.z, p, nama: t.nama }); }; l.append(b); return l; })); if (!c.length) H.append(buat('li', 'kosong', 'Tidak ada di daftar tempat umum. Geser petanya, lalu ketuk bangunannya langsung.')); }
$('cari').onfocus = $('cari').oninput = cari; addEventListener('pointerdown', e => { if (!e.target.closest('.cari')) $('hasilCari').hidden = true; }); $('cari').onkeydown = e => { if (e.key === 'Escape') { $('hasilCari').hidden = true; e.target.blur(); } if (e.key === 'Enter') $('hasilCari').querySelector('button')?.click(); };
$('zTambah').onclick = () => peta?.perbesar(1.5); $('zKurang').onclick = () => peta?.perbesar(1 / 1.5);

// ---------- Mesin 3D ----------
let film, D, janjiMesin; const muat = (f, s) => { $('muatRel').style.width = Math.max(4, f * 100) + '%'; if (s) $('muatKet').textContent = s; };
function siapkanMesin() {
  return janjiMesin ??= (async () => { muat(0.08, 'Mengambil data kampungnya'); const [{ buatDunia }, { Film }] = await Promise.all([import('./dunia.js'), import('./film.js'), ...['800 100px', '700 40px', '600 26px'].map(f => document.fonts.load(f + ' "Plus Jakarta Sans"'))]); muat(0.35, 'Membangun kampungnya');
    const k = document.createElement('canvas'); k.addEventListener('webglcontextlost', e => { e.preventDefault(); kendali.batal = true; $('muat').hidden = false; $('muatKet').textContent = 'Gambar 3D-nya dihentikan perangkat. Muat ulang halaman; pilihanmu tetap tersimpan.'; main = false; hilang = true; }); D = await buatDunia(k, { hp: HP, lapor: (a, s) => muat(0.35 + a * 0.6, s) }); muat(0.9); await new Promise(r => setTimeout(r)); film = new Film(D, { hp: HP }); window.film = film; muat(1); return film; })().catch(e => { janjiMesin = null; throw e; });
}

// ---------- Pratinjau ----------
const kF = $('kFilm'), gF = kF.getContext('2d'); let t = 0, main = false, dulu = 0, skala = 1, hilang = false, rata = 0, berat = 0;
const mutu = () => HP ? { bayang: 1024, langkah: 5, contoh: 2 } : { bayang: 2048, langkah: 8, contoh: 3 };
function ukurPratinjau(tajam) { const r = $('bingkai').getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), l = Math.round(jepit(r.width * d * (tajam ? 1 : skala), 216, HP ? 540 : 720) / 18) * 18; if (kF.width !== l) { kF.width = l; kF.height = l / 9 * 16; } film.ukur(kF.width, kF.height, mutu()); }
async function keFilm() {
  buka('film'); $('jFilm').textContent = contoh ? 'Jejak Wahyu' : 'Pratinjau'; $('kendali').hidden = false; $('proses').hidden = true; $('buat').textContent = contoh ? 'Buat jejakmu' : 'Buat video'; $('lain').textContent = contoh ? 'Simpan video' : 'Ubah lainnya'; $('petunjuk').textContent = contoh ? 'Contoh: empat tahun kuliah di Jogja' : 'Ketuk tulisan di video untuk mengubahnya'; $('muat').hidden = false; $('sunting').hidden = true;
  try { await siapkanMesin(); if (isi.tokoh) await film.muatTokoh().catch(() => {}); } catch { $('muatKet').textContent = 'Dunia 3D-nya gagal dibuka. Cek internet, tutup aplikasi lain, lalu muat ulang halaman.'; return; } if (layar !== 'film' || hilang) return;
  try { ukurPratinjau(); film.susun(isi); t = 0; lukis(); } catch (e) { console.error(e); $('muatKet').textContent = 'Pratinjaunya gagal dibuat. Coba kembali ke peta lalu buka lagi.'; return; } $('muat').hidden = true; jalan(true);
}
function lukis() { film.gambar(t, gF); $('geser').value = t / film.R.durasi * 1000; const k = film.tulisan.kotak.at(-1), S = $('sunting'); S.hidden = !k || contoh || !!proses; if (k) Object.assign(S.style, { left: k.x / 10.8 + '%', top: k.y / 19.2 + '%', width: k.w / 10.8 + '%', height: k.h / 19.2 + '%' }); S.sasaran = k; }
function jalan(b) { main = b; dulu = performance.now(); $('putar').innerHTML = ikon(b ? 'jeda' : 'putar'); $('putar').setAttribute('aria-label', b ? 'Jeda' : 'Putar'); if (b) requestAnimationFrame(putaran); else if (film?.R && layar === 'film' && !proses) { ukurPratinjau(true); lukis(); } }
let rf = 0; function putaran(n) { if (!main || layar !== 'film' || proses || hilang) return; if (rf === n) return; rf = n; const dt = Math.min(0.25, (n - dulu) / 1000); dulu = n; t += dt; if (t >= film.R.durasi) t = 0; lukis();
  rata += (dt * 1000 - rata) * 0.12; if (++berat > 25) { if (rata > 55 && skala > 0.5) { skala *= 0.8; ukurPratinjau(); berat = 0; } else if (rata < 19 && skala < 1) { skala = Math.min(1, skala * 1.15); ukurPratinjau(); berat = -60; } } requestAnimationFrame(putaran); }
const tekan = () => { if (!film?.R || proses) return; if (!main) ukurPratinjau(); jalan(!main); }; $('putar').onclick = tekan; $('tekan').onclick = tekan;
$('geser').oninput = e => { if (!film?.R) return; if (main) jalan(false); t = Math.min(film.R.durasi - 0.03, e.target.value / 1000 * film.R.durasi); lukis(); };

// ---------- Mengubah tulisan ----------
$('sunting').onclick = () => {
  const k = $('sunting').sasaran; if (!k) return; const T = film.R.teks.find(q => k.apa === 'tempat' ? q.jenis === 'tempat' && q.i === k.i : q.jenis === k.apa); jalan(false); t = k.apa === 'penutup' ? film.R.durasi - 0.1 : Math.min(T.a + 1.1, T.b - 0.05); lukis();
  const o = k.apa === 'tempat' ? isi.tempat[k.i] : isi, F = { judul: ['Judul video', [['judul', 'Judul', 18, 'Jejakku'], ['subjudul', 'Tulisan kecil di atasnya', 28, 'Jogja, 2022–2026']]], tempat: ['Tempat ' + (k.i + 1), [['nama', 'Nama tempat', 14, 'Kos'], ['ket', 'Keterangan', 28, 'Semester 1–5']]], penutup: ['Penutup', [['penutup', 'Tulisan penutup', 14, 'Lulus'], ['penutupKet', 'Tulisan kecil di atasnya', 28, 'April 2026']]] }[k.apa];
  $('dUbahJ').textContent = F[0]; F[1].forEach(([kunci, label, maks, contohnya], i) => { const e = $('i' + (i + 1)); $('l' + (i + 1)).textContent = label; e.maxLength = Math.max(maks, (o[kunci] ?? '').length); e.placeholder = 'Misalnya ' + contohnya; e.value = o[kunci] ?? ''; e.oninput = () => { o[kunci] = e.value; if (kunci === 'nama') samarBawaan(o); simpan(); lukis(); }; }); $('dUbah').showModal(); $('i1').focus();
};
$('dUbah').onclose = () => { susunUlang(); };
function susunUlang() { if (!film?.R || layar !== 'film') return; const lama = t / film.R.durasi; film.susun(isi); t = Math.min(film.R.durasi - 0.05, lama * film.R.durasi); lukis(); }
for (const d of ['dUbah', 'dLain']) $(d).addEventListener('click', e => { if (e.target === $(d)) $(d).close(); });

// ---------- Ubah lainnya ----------
$('lain').onclick = () => { if (contoh) return buatSekarang(); if (!film?.R) return; jalan(false); isiLain(); $('dLain').showModal(); }; $('lainTutup').onclick = () => $('dLain').close(); $('dLain').onclose = () => { simpan(); susunUlang(); ukurPratinjau(); jalan(true); };
function isiLain() {
  const T = isi.tempat; $('susunan').replaceChildren(...T.map((p, i) => { const k = buat('div', 'tt'), a = buat('div', 'kep'), b = buat('div', 'kaki'), tb = (n, l, f, mati) => { const e = buat('button', 'bulat'); e.innerHTML = ikon(n); e.setAttribute('aria-label', l + ' ' + (p.nama || 'tempat ' + (i + 1))); e.disabled = mati; e.onclick = f; return e; }, tukar = j => { [T[i], T[j]] = [T[j], T[i]]; isiLain(); };
    a.append(buat('strong', '', i + 1 + '. ' + (p.nama || 'Belum bernama')), tb('naik', 'Naikkan', () => tukar(i - 1), !i), tb('turun', 'Turunkan', () => tukar(i + 1), i === T.length - 1), tb('x', 'Hapus', () => { if (T.length < 3) return kabar('Minimal 2 tempat.'); T.splice(i, 1); isiLain(); }, false));
    const s = buat('label'), c = buat('input'); c.type = 'checkbox'; c.checked = !!p.samar; c.onchange = () => { p.samar = c.checked; p.samarSendiri = true; }; s.append(c, 'Samarkan titiknya'); const f = buat('label', 'foto'), q = buat('input'); q.type = 'file'; q.accept = 'image/*'; q.setAttribute('aria-label', 'Foto untuk ' + (p.nama || 'tempat ' + (i + 1))); q.onchange = () => ambilFoto(p, q.files[0]); if (p.gambar) { const im = buat('img'); im.alt = ''; im.src = p.kecil; f.append(im, 'Ganti foto', q); } else f.append('Tambah foto', q); b.append(s, f); if (p.gambar) { const h = buat('button', '', 'Hapus foto'); h.style.fontWeight = 600; h.onclick = () => { p.gambar = p.kecil = null; isiLain(); }; b.append(h); } k.append(a, b); return k; }));
  for (const r of document.querySelectorAll('[name=suasana]')) { r.checked = r.value === isi.suasana; r.onchange = () => isi.suasana = r.value; } for (const r of document.querySelectorAll('[name=ukuran]')) { r.checked = +r.value === ukuran; r.onchange = () => ukuran = +r.value; }
}
async function ambilFoto(p, f) { if (!f) return; try { const b = await createImageBitmap(f), s = Math.min(1, 900 / Math.min(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close(); p.gambar = c; p.kecil = c.toDataURL('image/jpeg', 0.5); isiLain(); } catch { kabar('Foto itu tidak bisa dibaca. Coba JPG atau PNG.'); } }

// ---------- Membuat video ----------
let proses = null, hasil = null; const kendali = { jeda: false, batal: false }, sisaKata = s => s === null ? 'Menghitung waktu…' : s > 90 ? `Sekitar ${Math.round(s / 60)} menit lagi` : s > 55 ? 'Sekitar 1 menit lagi' : `Sekitar ${Math.max(5, Math.ceil(s / 5) * 5)} detik lagi`;
async function buatSekarang() {
  if (proses || !film?.R || hilang) return; const { buatVideo, pilihKodek } = await import('./video.js'); let w = ukuran, h = w / 9 * 16; if (!await pilihKodek(w, h)) { if (w === 1080 && await pilihKodek(720, 1280)) { w = 720; h = 1280; } else return kabar('Browser ini belum bisa membuat video. Buka halaman ini di Chrome, Edge, atau Safari versi terbaru.', 8000); }
  proses = true; jalan(false); kendali.jeda = kendali.batal = false; $('sunting').hidden = true; $('kendali').hidden = true; $('proses').hidden = false; $('kePeta').style.visibility = 'hidden'; $('jFilm').textContent = 'Jangan tutup halaman ini'; $('prJeda').textContent = 'Jeda'; $('prRel').style.width = 0; $('prKet').textContent = sisaKata(null);
  const k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d', { alpha: false }), t0 = performance.now(); let blob = null, galat = null, ke = 0; kF.width = 360; kF.height = 640;
  try { film.ukur(w, h, HP ? { bayang: 1536, langkah: 8, contoh: 3 } : { bayang: 4096, langkah: 12, contoh: 5 }); film.susun(isi); blob = await buatVideo({ kanvas: k, durasi: film.R.durasi, kendali, gambar: t => { film.gambar(t, g); if (ke++ % 5 === 0) gF.drawImage(k, 0, 0, kF.width, kF.height); }, lapor: ({ i, n, sisa }) => { $('prRel').style.width = i / n * 100 + '%'; if (!kendali.jeda) $('prKet').textContent = sisaKata(sisa); } }); } catch (e) { galat = e; console.error(e); }
  proses = null; $('kePeta').style.visibility = ''; $('jFilm').textContent = 'Pratinjau'; $('kendali').hidden = false; $('proses').hidden = true; if (hilang) return; ukurPratinjau(); film.susun(isi); t = 0;
  if (blob) { window.detikRender = (performance.now() - t0) / 1000; selesai(blob, w); } else { if (galat) kabar(galat.kode === 'kodek' ? 'Browser ini belum bisa membuat video.' : 'Videonya gagal dibuat. Coba lagi dengan ukuran 720p.', 7000); jalan(true); }
}
$('buat').onclick = () => { if (contoh) return kePeta(); buatSekarang(); }; $('prBatal').onclick = () => kendali.batal = true; $('prJeda').onclick = () => { kendali.jeda = !kendali.jeda; $('prJeda').textContent = kendali.jeda ? 'Lanjutkan' : 'Jeda'; if (kendali.jeda) $('prKet').textContent = 'Dijeda'; };

// ---------- Hasil ----------
const namaBerkas = () => (isi.judul.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Jejak') + '.mp4'; let penyimpan = null; const diKlaude = !!window.claude?.use; if (diKlaude) window.claude.use('downloads').then(d => penyimpan = d).catch(() => {});
function selesai(blob, w) { if (hasil) URL.revokeObjectURL(hasil.url); hasil = { blob, url: URL.createObjectURL(blob), berkas: new File([blob], namaBerkas(), { type: 'video/mp4' }) }; const v = $('hasil'); v.src = hasil.url; $('hasilKet').textContent = `${Math.round(film.R.durasi)} detik, ${w}p, ${(blob.size / 1e6).toFixed(1).replace('.', ',')} MB. Lagunya bisa ditambah saat diunggah ke Instagram.`; let bisa = false; try { bisa = !diKlaude && !!navigator.canShare?.({ files: [hasil.berkas] }); } catch { /* tidak ada */ } $('bagikan').hidden = !bisa; buka('jadi'); v.play().catch(() => {}); }
$('unduh').onclick = async () => { if (!hasil) return; if (diKlaude) { try { penyimpan ??= await window.claude.use('downloads'); if (!penyimpan) throw 0; const r = await penyimpan.save({ filename: hasil.berkas.name, data: hasil.blob }); if (r !== null && r !== false) kabar('Video tersimpan.'); } catch { kabar('Belum bisa menyimpan dari sini. Tekan lama videonya, lalu pilih simpan.', 6000); } return; } const a = buat('a'); a.href = hasil.url; a.download = hasil.berkas.name; document.body.append(a); a.click(); a.remove(); };
$('bagikan').onclick = () => navigator.share({ files: [hasil.berkas] }).catch(e => { if (e.name !== 'AbortError') kabar('Tidak bisa dibagikan dari sini. Simpan dulu videonya.'); });

$('mulai').onclick = kePeta; $('kePembuka').onclick = () => buka('buka'); $('lanjut').onclick = keFilm; $('kePeta').onclick = () => { jalan(false); if (contoh) buka('buka'); else kePeta(); }; $('keFilm').onclick = () => { buka('film'); t = 0; ukurPratinjau(); jalan(true); };
$('lihatWahyu').onclick = () => { contoh = true; isi = WAHYU(); keFilm(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && main) jalan(false); }); addEventListener('resize', () => { if (layar === 'film' && film?.R && !proses) { ukurPratinjau(); lukis(); } });
buka('buka');
