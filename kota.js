// Memuat potongan peta di sekitar tempat pilihan. Semua koordinat dalam meter dari titik nol kota; x ke timur, z ke selatan.
import { gayaTempat } from './gaya.js';
export const RINCI = 500, KASAR = 2000;
export const LEBAR = [7.4, 8, 5, 5.8, 4.8, 4.6, 2.8, 3.2, 1.6, 2.4, 8]; // per kelas jalan
const jepit = (x, a, b) => Math.min(b, Math.max(a, x));
export const buka = (a, i) => { const p = []; let x = 0, z = 0; for (; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; p.push([x / 10, z / 10]); } return p; };
export const luasDenah = p => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(s) / 2; };
// Denah yang dimaksud oleh sebuah titik: ikon didahulukan, lalu denah terkecil yang memuatnya
export const denahDi = (l, x, z, denah = q => q.p, ikon = q => q.j === 9) => { let o = null; for (const q of l) { const p = denah(q); if (!didalam(p, x, z)) continue; const n = ikon(q) ? -1 : luasDenah(p); if (!o || n < o.n) o = { n, q }; } return o?.q ?? null; };
export const didalam = (p, x, z) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [c, e] = p[j]; if ((b > z) !== (e > z) && x < (c - a) * (z - b) / (e - b) + a) d = !d; } return d; };

const ambil = async (f, jenis = 'json') => { for (let n = 0; ; n++) { try { const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status); return await r[jenis](); } catch (e) { if (n > 1) throw e; await new Promise(r => setTimeout(r, 500 * (n + 1))); } } };
// Berkas peta diingat, paling banyak sekian petak supaya memori HP tidak penuh
const simpanan = new Map(), sekali = (k, f) => { let p = simpanan.get(k); if (p) simpanan.delete(k); else { p = f(); p.catch(() => simpanan.delete(k)); } simpanan.set(k, p); if (simpanan.size > 220) for (const l of simpanan.keys()) if (l[0] === 'r') { simpanan.delete(l); break; } return p; };
export const utama = () => sekali('utama', async () => { const u = await ambil('peta/utama.json'); u.R = new Set(u.r.map(q => q.join())); u.K = new Set(u.k.map(q => q.join())); u.batas = u.batas.map(v => v / 10); u.ikon = (u.ikon ?? []).map(([id, x, z, putar, l, d, h, ket], n) => ({ n, id, x: x / 10, z: z / 10, putar, l: l / 10, d: d / 10, h: h / 10, ket })); return u; });
export const tempatUmum = () => sekali('tempat', () => ambil('peta/tempat.json'));
export const petakRinci = (i, j) => sekali(`r${i},${j}`, async () => { if (!(await utama()).R.has(i + ',' + j)) return { b: [], p: [] }; const d = await ambil(`peta/r_${i}_${j}.json`); return { b: d.b.map(a => ({ j: a[0], n: a[1], p: buka(a, 2) })), p: d.p }; });
export const petakKasar = (i, j) => sekali(`k${i},${j}`, async () => {
  if (!(await utama()).K.has(i + ',' + j)) return { j: [], a: [], l: [], g: [], o: new Float32Array(0) }; const [d, b] = await Promise.all([ambil(`peta/k_${i}_${j}.json`), ambil(`peta/k_${i}_${j}.bin`, 'arrayBuffer').catch(() => new ArrayBuffer(0))]);
  const v = new DataView(b), n = Math.floor(b.byteLength / 10), o = new Float32Array(n * 7); for (let k = 0; k < n; k++) { const q = k * 10, f = v.getUint8(q + 9); o.set([i * KASAR + v.getUint16(q, true) / 10, j * KASAR + v.getUint16(q + 2, true) / 10, v.getUint16(q + 4, true) / 10, v.getUint16(q + 6, true) / 10, v.getUint8(q + 8) / 255 * Math.PI, f & 31, f >> 5], k * 7); }
  return { j: d.j.map(a => ({ id: a[0], k: a[1], satu: !!a[2], nama: d.n[a[3]], p: buka(a, 4) })), a: d.a.map(a => ({ id: a[0], besar: a[1], p: buka(a, 2) })), l: d.l.map(a => ({ id: a[0], j: a[1], p: buka(a, 2) })), g: d.g.map(a => ({ j: a[0], n: a[1], p: buka(a, 2) })), o };
});
const petakDi = ([x0, x1, z0, z1], s) => { const o = []; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) o.push([i, j]); return o; };
export const rinciDi = k => Promise.all(petakDi(k, RINCI).map(q => petakRinci(...q)));
export const kasarDi = k => Promise.all(petakDi(k, KASAR).map(q => petakKasar(...q)));

// Memotong garis ke dalam persegi
function potong(P, [x0, x1, z0, z1]) {
  const o = []; let kini = null; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], dx = P[i][0] - a, dz = P[i][1] - b; let t0 = 0, t1 = 1, ok = true; for (const [p, q] of [[-dx, a - x0], [dx, x1 - a], [-dz, b - z0], [dz, z1 - b]]) { if (!p) { if (q < 0) ok = false; } else { const t = q / p; if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); } }
    if (!ok || t0 >= t1) { kini = null; continue; } if (!kini || t0 > 0) o.push(kini = [[a + dx * t0, b + dz * t0]]); kini.push([a + dx * t1, b + dz * t1]); if (t1 < 1) kini = null; } return o;
}
const dalamK = ([a, b, c, d], x, z, t = 0) => x > a - t && x < b + t && z > c - t && z < d + t, luasK = ([a, b, c, d]) => (b - a) * (d - c);
// Persegi yang bertumpuk disatukan, atau dipangkas supaya tidak saling menutupi
function rapikan(B) {
  for (let ulang = true; ulang;) { ulang = false; ulangi: for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j], lx = Math.min(a[1], b[1]) - Math.max(a[0], b[0]), lz = Math.min(a[3], b[3]) - Math.max(a[2], b[2]); if (lx <= 0 || lz <= 0) continue; const g = [Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3])];
      if (luasK(g) < (luasK(a) + luasK(b)) * 1.12) { B.splice(j, 1); B[i] = g; } else if (lx < lz) { const t = (Math.max(a[0], b[0]) + Math.min(a[1], b[1])) / 2, k = a[0] + a[1] < b[0] + b[1]; (k ? a : b)[1] = t; (k ? b : a)[0] = t; } else { const t = (Math.max(a[2], b[2]) + Math.min(a[3], b[3])) / 2, k = a[2] + a[3] < b[2] + b[3]; (k ? a : b)[3] = t; (k ? b : a)[2] = t; } ulang = true; break ulangi; } } return B;
}

// Menyiapkan isi dunia untuk daftar tempat. Hasilnya memakai koordinat dunia: titik kota dikurangi `pusat`.
export async function siapkanKota(tempat, { hp = false } = {}) {
  const X = tempat.map(t => t.x), Z = tempat.map(t => t.z), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), pusat = [Math.round((x0 + x1) / 2), Math.round((z0 + z1) / 2)], [CX, CZ] = pusat, rentang = Math.max(x1 - x0, z1 - z0), U = await utama();
  // Kawasan rinci di sekitar tiap tempat, lebih luas untuk gedung besar
  const dasar = (hp ? 140 : 185) - (tempat.length > 4 ? 15 : 0), blokG = rapikan(await Promise.all(tempat.map(async t => { const d = (await rinciDi([t.x - 60, t.x + 60, t.z - 60, t.z + 60])).flatMap(q => q.b); const d1 = denahDi(d, t.x, t.z); let r = 20; if (d1) r = Math.max(...d1.p.map(([a, b]) => Math.hypot(a - t.x, b - t.z))); r = dasar + jepit(r - 12, 0, 90); return [t.x - r, t.x + r, t.z - r, t.z + r].map(Math.round); })));
  const tepi = Math.max(hp ? 750 : 950, rentang * 0.4), B = U.batas, wilayahG = [Math.max(B[0], x0 - tepi), Math.min(B[1], x1 + tepi), Math.max(B[2], z0 - tepi), Math.min(B[3], z1 + tepi)], [rinci, kasar] = await Promise.all([Promise.all(blokG.map(rinciDi)), kasarDi(wilayahG)]);
  const G = ([x, z]) => [x - CX, z - CZ], K = ([a, b, c, d]) => [a - CX, b - CX, c - CZ, d - CZ], unik = f => { const m = new Map(); for (const k of kasar) for (const v of k[f]) if (!m.has(v.id)) m.set(v.id, v); return [...m.values()]; }, blok = blokG.map(K), wilayah = K(wilayahG), diBlok = (x, z) => blok.some(b => dalamK(b, x, z));
  const jalan = unik('j').map(j => ({ ...j, l: LEBAR[j.k], p: j.p.map(G) })), air = unik('a').map(a => ({ ...a, p: a.p.map(G) })), lahan = unik('l').map(l => ({ ...l, p: l.p.map(G) })), tengah = p => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  const data = { blok, bangunan: [], jalan: [], air: [], sawah: lahan.filter(l => l.j === 0).map(l => l.p), kolam: lahan.filter(l => l.j === 3).map(l => l.p), pohon: [] };
  rinci.forEach((R, n) => { const b = blokG[n]; for (const d of R) { for (const q of d.b) { const [x, z] = tengah(q.p); if (dalamK(b, x, z, -1)) data.bangunan.push({ j: q.j, n: q.n, p: q.p.map(G) }); } for (let i = 0; i < d.p.length; i += 2) { const x = d.p[i] / 10, z = d.p[i + 1] / 10; if (dalamK(b, x, z, -3)) data.pohon.push(G([x, z])); } } for (const j of jalan) for (const p of potong(j.p, blok[n])) data.jalan.push({ ...j, p }); for (const a of air) for (const p of potong(a.p, blok[n])) data.air.push({ ...a, p }); });
  // Bangunan versi ringan di luar kawasan rinci
  const kotak = [], sulit = [], tinggi = new Map(), catat = (x, z, r, h) => { if (h < 11) return; for (let i = Math.floor((x - r) / 40); i <= Math.floor((x + r) / 40); i++) for (let j = Math.floor((z - r) / 40); j <= Math.floor((z + r) / 40); j++) { const k = i + ',' + j; tinggi.set(k, Math.max(tinggi.get(k) ?? 0, h)); } };
  for (const { o, g } of kasar) { for (let i = 0; i < o.length; i += 7) { if (!dalamK(wilayahG, o[i], o[i + 1])) continue; const x = o[i] - CX, z = o[i + 1] - CZ; if (diBlok(x, z)) continue; kotak.push([x, z, o[i + 2], o[i + 3], o[i + 4], o[i + 5], o[i + 6]]); catat(x, z, o[i + 2], (o[i + 5] || 1) * 3.4); } for (const q of g) { const [x, z] = tengah(q.p); if (!dalamK(wilayahG, x, z) || diBlok(x - CX, z - CZ)) continue; sulit.push({ j: q.j, n: q.n, p: q.p.map(G) }); catat(x - CX, z - CZ, 30, (q.n || 1) * 3.7); } }
  const ikon = U.ikon.filter(i => dalamK(wilayahG, i.x, i.z)).map(i => { const o = { ...i, x: i.x - CX, z: i.z - CZ }; if (Array.isArray(i.ket)) { const p = []; for (let k = 0; k < i.ket.length; k += 2) p.push([i.ket[k] / 10, i.ket[k + 1] / 10]); o.jalur = { dx: -CX, dz: -CZ, p }; o.ket = ''; } return o; }); data.ikon = new Map(ikon.map(i => [i.n, i]));
  // Papan nama dan gaya muka: jenisnya dari peta kalau ada, selain itu dari nama yang ditulis
  const daftarT = await tempatUmum().catch(() => []), papan = tempat.map(t => { const d = t.papan && !t.samar ? daftarT.filter(q => q[0].slice(0, 40) === t.papan).sort((a, b) => Math.hypot(a[2] - t.x, a[3] - t.z) - Math.hypot(b[2] - t.x, b[3] - t.z))[0] : null, gaya = gayaTempat(t, d?.[1]), rumah = gaya === 'rumah' || gaya === 'kos'; return t.papan || gaya ? { teks: rumah ? '' : t.papan || t.nama, x: t.x - CX, z: t.z - CZ, gaya, rumah } : null; }).filter(Boolean);
  // Tempat yang di peta hanya berupa titik, tanpa denah: diberi bangunan sederhana yang menghadap jalan terdekat, kalau lahannya kosong
  for (const t of papan) { if (!t.gaya || t.rumah || denahDi(data.bangunan, t.x, t.z)) continue; let o = null; for (const j of data.jalan) for (let i = 1; i < j.p.length; i++) { const [a, b] = j.p[i - 1], [c, d] = j.p[i], q = (c - a) ** 2 + (d - b) ** 2 || 1, k = jepit(((t.x - a) * (c - a) + (t.z - b) * (d - b)) / q, 0, 1), x = a + (c - a) * k, z = b + (d - b) * k, r = Math.hypot(x - t.x, z - t.z) - j.l / 2; if (r > 0.5 && (!o || r < o.r)) o = { r, x, z }; }
    const l = o ? Math.hypot(o.x - t.x, o.z - t.z) || 1 : 1, fx = o ? (o.x - t.x) / l : 0, fz = o ? (o.z - t.z) / l : 1; for (const [w, d] of t.gaya === 'makan' ? [[10, 8], [7.5, 6]] : [[14, 11], [11, 9], [8, 6.5]]) { const p = (a, b) => [t.x - fz * a + fx * b, t.z + fx * a + fz * b]; let bebas = true; for (let a = -w / 2 - 1; bebas && a <= w / 2 + 1; a += 1) for (let b = -d / 2 - 1; bebas && b <= d / 2 + 2; b += 1) { const [x, z] = p(a, b); bebas = !denahDi(data.bangunan, x, z) && !data.jalan.some(j => j.p.some((e, i) => { if (!i) return false; const [g, h] = j.p[i - 1], q = (e[0] - g) ** 2 + (e[1] - h) ** 2 || 1, k = jepit(((x - g) * (e[0] - g) + (z - h) * (e[1] - h)) / q, 0, 1); return Math.hypot(x - g - (e[0] - g) * k, z - h - (e[1] - h) * k) < j.l / 2 + 0.6; })); }
      if (bebas) { data.bangunan.push({ j: t.gaya === 'lobi' ? 1 : 0, n: t.gaya === 'hotel' ? 3 : t.gaya === 'lobi' ? 2 : 1, p: [p(-w / 2, -d / 2), p(-w / 2, d / 2), p(w / 2, d / 2), p(w / 2, -d / 2)] }); break; } } }
  for (const i of ikon) if (!diBlok(i.x, i.z)) catat(i.x + CX, i.z + CZ, Math.max(i.l, i.d) / 2, i.h);
  return { ikon, papan, pusat, titik: tempat.map(t => G([t.x, t.z])), blok, wilayah, rentang, data, jalan, air, lahan, kotak, sulit, tinggiDi: (x, z) => tinggi.get(Math.floor(x / 40) + ',' + Math.floor(z / 40)) ?? 0, diBlok, G };
}
