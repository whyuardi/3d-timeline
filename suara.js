// Suara video, seluruhnya dihitung dari kode tanpa rekaman: hujan, angin, mobil lewat, satwa, dan nada saat tiba di tiap tempat.
// Hasilnya hanya bergantung pada rencana video, jadi pratinjau dan file MP4 bunyinya sama persis.
import { kamera } from './jalur.js';
export const SR = 48000;
const B = 960, TAU = Math.PI * 2, jepit = (x, a, b) => Math.min(b, Math.max(a, x)), licin = (a, b, x) => { x = jepit((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const PELOG = [0, 120, 270, 540, 675, 785, 1200, 1320].map(c => 2 ** (c / 1200)); // laras pelog, dalam sen
const acakDari = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, s | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const napas = () => new Promise(r => setTimeout(r));

// Saringan dua kutub; f boleh berubah di tiap blok
class Saring { constructor() { this.a = this.b = 0; } atur(f, q) { this.g = Math.tan(Math.PI * jepit(f, 20, 20000) / SR); this.k = 1 / q; this.d = 1 / (1 + this.g * (this.g + this.k)); return this; }
  hitung(x) { const v3 = x - this.b, v1 = this.d * (this.a + this.g * v3), v2 = this.b + this.g * v1; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.rendah = v2; this.pita = v1 * this.k; this.tinggi = x - this.k * v1 - v2; return this; } }

export async function racik(R, tempat, D, batal = () => false) {
  const n = Math.round(R.durasi * SR), nb = Math.ceil(n / B) + 1, L = new Float32Array(n), Rr = new Float32Array(n), G = new Float32Array(n), acak = acakDari(4711 + tempat.length * 97), W = () => acak() * 2 - 1;
  // Kendali per 20 ms: ketinggian, laju kamera, malam, dan mobil di sekitar
  const dekat = new Float32Array(nb), laju = new Float32Array(nb), malam = new Float32Array(nb), mL = new Float32Array(nb), mR = new Float32Array(nb), pantai = new Float32Array(nb), mobil = new Map(); let lama = null;
  for (let i = 0; i < nb; i++) { const t = Math.min(R.durasi, i * B / SR), { p, arah: a } = kamera(R, t); dekat[i] = 1 - licin(4, 55, p.y); malam[i] = R.malam(t); laju[i] = lama ? jepit(Math.hypot(p.x - lama[0], p.y - lama[1], p.z - lama[2]) * SR / B / (p.y + 25) / 3.2, 0, 1) : 0; lama = [p.x, p.y, p.z]; if (D.bumi?.pantai?.length) { const d = Math.max(0, D.bumi.laut(p.x, p.z)); pantai[i] = d < 900 ? Math.exp(-Math.max(0, p.y - 3) / 70) / (1 + (d / 45) ** 2) : 0; }
    for (const [c, x, z, v] of D.dengarMobil?.(t, p) ?? []) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz, p.y), g = 1 / (1 + (d / 7) ** 2), kn = jepit((dz * a.x - dx * a.z) / (Math.hypot(dx, dz) + 3), -1, 1); mL[i] += g * Math.sqrt((1 - kn * 0.8) / 2); mR[i] += g * Math.sqrt((1 + kn * 0.8) / 2); if (!mobil.has(c)) mobil.set(c, { g: new Float32Array(nb), k: new Float32Array(nb), d: new Float32Array(nb), v }); const q = mobil.get(c); q.g[i] = g; q.k[i] = kn; q.d[i] = d; } }
  for (let i = 1; i < nb; i++) laju[i] = laju[i - 1] + (laju[i] - laju[i - 1]) * (laju[i] > laju[i - 1] ? 0.07 : 0.1);
  await napas(); if (batal()) return null;

  // Hamparan: hujan, angin gerak kamera, ban di jalan basah, dan dengung kota
  { const S = Array.from({ length: 20 }, () => new Saring()); let ayun = 0; for (const s of [0, 1]) { S[s].atur(1500, 0.6); S[2 + s].atur(6200, 0.6); S[8 + s].atur(210, 0.5); S[14 + s].atur(420, 0.55); S[16 + s].atur(1500, 0.5); S[18 + s].atur(5200, 0.6); }
    const ub = (A, b, f) => A[b] + (A[b + 1] - A[b]) * f;
    for (let b = 0; b < nb - 1; b++) { const v = laju[b], fc = 150 + 620 * v; S[12].atur(fc * 1.7, 0.6); S[13].atur(fc * 1.8, 0.6); S[4].atur(fc, 0.9); S[5].atur(fc * 1.13, 0.9); S[6].atur(1750, 0.55); S[7].atur(1750, 0.55); ayun = 0.72 + 0.28 * Math.sin(b * 0.0131 + 1) * Math.sin(b * 0.0077); if (b % 400 === 399) { await napas(); if (batal()) return null; }
      for (let j = 0, i = b * B; j < B && i < n; j++, i++) { const f = j / B, m = ub(malam, b, f), dk = ub(dekat, b, f), w = ub(laju, b, f), a = W(), c = W(), hj = m * (0.05 + 0.075 * dk), an = 0.5 * w ** 1.3 + 0.03, br = 0.02 * (1 - m) * (0.4 + 0.6 * dk), om = ub(pantai, b, f);
        const h0 = S[2].hitung(S[0].hitung(a).tinggi).rendah, h1 = S[3].hitung(S[1].hitung(c).tinggi).rendah, x0 = S[6].hitung(a).pita, x1 = S[7].hitung(c).pita, dg = (0.34 + 0.12 * dk) * ayun;
        L[i] += h0 * (hj + br) + S[12].hitung(S[4].hitung(a).pita).rendah * an + x0 * ub(mL, b, f) * (0.42 + 0.3 * m) + S[8].hitung(a).rendah * dg * 0.6; Rr[i] += h1 * (hj + br) + S[13].hitung(S[5].hitung(c).pita).rendah * an + x1 * ub(mR, b, f) * (0.42 + 0.3 * m) + S[9].hitung(c).rendah * dg * 0.6;
        if (om > 0.004) { const t = i / SR, u = (t / 7.2 + 0.12) % 1, v = (t / 7.2 + 0.55) % 1, debur = (x => x < 0.16 ? (x / 0.16) ** 2 : Math.exp(-(x - 0.16) * 5.2)), g0 = 0.22 + 0.95 * debur(u) + 0.4 * debur(v), g1 = 0.1 + 0.75 * debur((u + 0.93) % 1) + 0.45 * debur((v + 0.9) % 1); L[i] += om * (S[14].hitung(a).rendah * g0 * 0.62 + S[18].hitung(S[16].hitung(a).tinggi).rendah * g1 * 0.13); Rr[i] += om * (S[15].hitung(c).rendah * g0 * 0.62 + S[19].hitung(S[17].hitung(c).tinggi).rendah * g1 * 0.13); } } } } // debur ombak, seirama dengan gambarnya
  // Mesin mobil: nada rendah yang meninggi saat mendekat dan turun saat menjauh
  for (const q of [...mobil.values()].sort((a, b) => Math.max(...b.g) - Math.max(...a.g)).slice(0, 4)) { let f = 0; const dasar = 52 + (q.v % 1) * 22, S = new Saring().atur(260, 0.8); for (let b = 0; b < nb - 1; b++) { if (q.g[b] + q.g[b + 1] < 0.004) continue; const vr = q.d[b] && q.d[b + 1] ? (q.d[b] - q.d[b + 1]) * SR / B : 0, fr = dasar * (1 + jepit(vr, -25, 25) / 340); for (let j = 0, i = b * B; j < B && i < n; j++, i++) { f = (f + fr / SR) % 1; const g = (q.g[b] + (q.g[b + 1] - q.g[b]) * j / B) * 0.3, x = S.hitung((f * 2 - 1) + 0.6 * ((f * 2 % 1) * 2 - 1)).rendah * g; L[i] += x * (1 - q.k[b] * 0.5); Rr[i] += x * (1 + q.k[b] * 0.5); } } }
  await napas(); if (batal()) return null;

  // bunyi(t, lama, f, pan, gema): f(detik) menghasilkan satu sampel
  const bunyi = (t, lm, f, pan = 0, gema = 0) => { const a = Math.round(t * SR), l = Math.sqrt((1 - pan) / 2), r = Math.sqrt((1 + pan) / 2); for (let i = Math.max(0, -a), k = Math.min(Math.round(lm * SR), n - a); i < k; i++) { const x = f(i / SR); L[a + i] += x * l; Rr[a + i] += x * r; G[a + i] += x * gema; } };
  const di = (A, t) => A[jepit(Math.round(t * SR / B), 0, nb - 1)], sin = Math.sin;
  // Tetes hujan yang jatuh dekat kamera
  for (let t = 0; t < R.durasi; t += -Math.log(1 - acak()) / 55) { const g = di(malam, t) * di(dekat, t) ** 2; if (g < 0.05) continue; const f = 700 + 3300 * acak() ** 2, k = 90 + acak() * 260, v = g * (0.012 + 0.05 * acak() ** 3), naik = f * 5; bunyi(t, 0.05, x => v * sin(TAU * (f + naik * x) * x) * Math.exp(-x * k) * Math.min(1, x * 3000), acak() * 1.8 - 0.9, 0.12); }
  // Sore: burung. Malam: jangkrik dan katak sesudah hujan
  for (let t = 0.3 + acak(); t < R.durasi - 0.4; t += 0.5 + acak() * 1.5) { const g = (1 - di(malam, t)) * (0.35 + 0.65 * di(dekat, t)); if (g < 0.1) continue; const f = 2700 + acak() * 1900, m = 2 + Math.floor(acak() * 4), pan = acak() * 1.7 - 0.85, v = g * (0.035 + acak() * 0.05), arah = acak() < 0.5 ? -1 : 1, jd = 0.085 + acak() * 0.06; for (let i = 0; i < m; i++) { const f0 = f * (1 + 0.1 * (acak() - 0.5)); bunyi(t + i * jd, 0.07, x => { const u = x / 0.07; return v * sin(Math.PI * u) ** 2 * sin(TAU * (f0 * x + arah * f0 * 0.16 * x * u) + 1.6 * sin(TAU * 34 * x)); }, pan, 0.5); } }
  for (const [f, tempo, pan, geser] of [[4150, 0.62, -0.7, 0.1], [4620, 0.79, 0.65, 0.37]]) for (let t = geser; t < R.durasi - 0.2; t += tempo) { const g = di(malam, t) * (0.25 + 0.75 * di(dekat, t)) * 0.026; if (g > 0.002) bunyi(t, 0.15, x => g * sin(TAU * f * x) * Math.max(0, sin(TAU * 21 * x)) ** 0.7, pan, 0.15); }
  for (let t = 1 + acak() * 1.5; t < R.durasi - 0.6; t += 1.6 + acak() * 2.4) { const g = di(malam, t) * di(dekat, t) * 0.05, f = 70 + acak() * 35, S = new Saring().atur(620 + acak() * 500, 5), pan = acak() < 0.5 ? -0.6 : 0.6; if (g > 0.01) for (const j of [0, 0.3]) bunyi(t + j, 0.2, x => g * S.hitung(((x * f) % 1) < 0.14 ? 1 : -0.16).pita * sin(Math.PI * x / 0.2) ** 0.6, pan, 0.35); }
  await napas(); if (batal()) return null;

  // Nada logam ala saron, dan gong di penutup
  const saron = (t, f, v, pan = 0) => bunyi(t, 1.9, x => 0.8 * v * Math.min(1, x * 300) * (sin(TAU * f * x) * Math.exp(-x * 2.6) + 0.42 * sin(TAU * f * 2.76 * x) * Math.exp(-x * 6) + 0.2 * sin(TAU * f * 5.4 * x) * Math.exp(-x * 14) + 0.1 * sin(TAU * f * 8.93 * x) * Math.exp(-x * 34)), pan, 0.55);
  const N = 293.7; [0, 3, 4].forEach((k, i) => saron(0.2 + i * 0.2, N * PELOG[k], 0.1 + i * 0.012, (i - 1) * 0.35));
  R.S.forEach((s, i) => { const k = [0, 2, 3, 4, 5, 6][i % 6], t = s.a + 0.1; saron(t, N * PELOG[k], 0.15, -0.2); saron(t + 0.13, N * PELOG[Math.min(7, k + 2)], 0.11, 0.25); bunyi(t - 0.02, 0.4, x => 0.3 * sin(TAU * (46 * x + 3.2 * (1 - Math.exp(-x * 26)))) * Math.exp(-x * 11), 0, 0.1);
    // Bunyi kecil sesuai jenis tempatnya
    const nm = `${tempat[i]?.nama ?? ''} ${tempat[i]?.papan ?? ''}`, u = s.a + 0.75; if (/spbu|pom bensin/i.test(nm)) for (const j of [0, 0.17]) bunyi(u + j, 0.1, x => 0.05 * (sin(TAU * 1960 * x) + 0.3 * sin(TAU * 5880 * x)) * Math.min(1, x * 400, (0.1 - x) * 400), 0.3, 0.3);
    else if (/stasiun|station/i.test(nm)) for (const [j, l] of [[0, 0.32], [0.45, 0.9]]) bunyi(u + j, l, x => 0.035 * [311, 370, 466, 554].reduce((a, f) => a + sin(TAU * f * x + 0.5 * sin(TAU * f * x)), 0) * Math.min(1, x * 14, (l - x) * 9), -0.45, 0.9);
    else if (/kafe|cafe|kopi|coffee|warung|warmindo|angkring|resto|makan|soto|bakso|mie|ayam|gudeg|dapur|kantin/i.test(nm)) for (const [j, f] of [[0, 2310], [0.19, 2790], [0.63, 2480], [0.95, 3120]]) bunyi(u + j, 0.35, x => 0.035 * (sin(TAU * f * x) * Math.exp(-x * 17) + 0.6 * sin(TAU * f * 2.32 * x) * Math.exp(-x * 30) + 0.4 * sin(TAU * f * 4.25 * x) * Math.exp(-x * 60)), acak() - 0.5, 0.35);
    else if (/kampus|univ|sekolah|\b(sd|smp|sma|smk|ugm|uny|uty|uin|upn|umy|uad|uii|isi)\b/i.test(nm)) for (const j of [0, 0.34]) bunyi(u + j, 0.5, x => 0.03 * (sin(TAU * 2870 * x) + 0.6 * sin(TAU * 4310 * x)) * (0.55 + 0.45 * sin(TAU * 23 * x)) * Math.exp(-x * 7) * Math.min(1, x * 600), 0.45, 0.4); });
  const pt = R.teks.find(q => q.jenis === 'penutup'); if (pt) { const t = pt.a; bunyi(t, 4, x => 0.3 * Math.min(1, x * 120) * (sin(TAU * 73.4 * x) * Math.exp(-x * 0.9) + 0.6 * sin(TAU * 74.6 * x) * Math.exp(-x * 1) + 0.4 * sin(TAU * 111.5 * x) * Math.exp(-x * 1.7) + 0.32 * sin(TAU * 147.9 * x) * Math.exp(-x * 1.5) + 0.16 * sin(TAU * 202 * x) * Math.exp(-x * 3) + 0.08 * sin(TAU * 311 * x) * Math.exp(-x * 5)), 0, 0.4); [0, 3, 6].forEach((k, i) => saron(t + 0.06 + i * 0.11, N * PELOG[k], 0.1, (i - 1) * 0.4)); }
  // Satu guntur jauh begitu malam hujannya mulai
  { let i = malam.findIndex(m => m > 0.6); if (i >= 0) { const t = i * B / SR + 0.9, S = new Saring().atur(130, 0.6), Q = new Saring().atur(90, 0.6); if (t < R.durasi - 1.5) bunyi(t, 3.6, x => 2.3 * Q.hitung(S.hitung(W()).rendah).rendah * Math.min(1, x * 5) * Math.exp(-x * 1.1) * (0.6 + 0.4 * sin(7.3 * x + 2 * sin(3.1 * x))), -0.25, 0.2); } }
  await napas(); if (batal()) return null;

  // Gema ruang terbuka: empat gelung tunda dan dua lapis pengabur per telinga
  for (const [K, geser] of [[L, 0], [Rr, 29]]) { const C = [1687, 1961, 2293, 2531].map(l => ({ b: new Float32Array(l + geser), i: 0, h: 0 })), P = [347, 113].map(l => ({ b: new Float32Array(l + geser), i: 0 })); for (let i = 0; i < n; i++) { let y = 0; for (const c of C) { const o = c.b[c.i]; c.h += (o - c.h) * 0.55; c.b[c.i] = G[i] + c.h * 0.79; if (++c.i === c.b.length) c.i = 0; y += o; } for (const p of P) { const o = p.b[p.i], v = y + o * 0.6; p.b[p.i] = v; y = o - v * 0.6; if (++p.i === p.b.length) p.i = 0; } K[i] += y * 0.16; } await napas(); if (batal()) return null; }
  // Batas lembut di puncak, lalu masuk dan keluar perlahan
  let e2 = 0; for (let i = 0; i < n; i += 7) e2 += L[i] * L[i] + Rr[i] * Rr[i]; const kuat = jepit(0.105 / Math.sqrt(e2 / (n / 7 * 2) + 1e-9), 1.2, 4); // video sore yang tenang tidak kalah keras dari malam hujan
  const m0 = 0.12 * SR, m1 = 0.7 * SR; for (let i = 0; i < n; i++) { const e = Math.min(1, i / m0, (n - 1 - i) / m1) * kuat; L[i] = Math.tanh(L[i] * e) * 0.89; Rr[i] = Math.tanh(Rr[i] * e) * 0.89; }
  return { kiri: L, kanan: Rr, n };
}

// Pemutar untuk pratinjau: mengikuti detik gambar, dan menyusul sendiri kalau gambarnya tersendat
export class Pemutar {
  constructor() { this.nyala = true; }
  buka() { // harus dipanggil dari ketukan, aturan semua browser
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; this.k ??= new (window.AudioContext ?? window.webkitAudioContext)(); if (this.k.state !== 'running') this.k.resume().catch(() => {}); } catch { /* tanpa suara */ } }
  isi(h) { this.henti(); this.buf = null; if (!h || !this.k) { this.nanti = h; return; } this.nanti = null; const b = this.k.createBuffer(2, h.n, SR); b.copyToChannel(h.kiri, 0); b.copyToChannel(h.kanan, 1); this.buf = b; }
  ikuti(t) { if (this.nanti && this.k) this.isi(this.nanti); if (!this.nyala || !this.buf || this.k?.state !== 'running') return this.henti(); if (this.s && Math.abs(this.k.currentTime - this.mulai - t) < 0.18) return; this.henti(); if (t >= this.buf.duration) return; const s = this.k.createBufferSource(), g = this.k.createGain(); s.buffer = this.buf; s.connect(g).connect(this.k.destination); g.gain.setValueAtTime(0, this.k.currentTime); g.gain.linearRampToValueAtTime(1, this.k.currentTime + 0.03); s.start(0, Math.max(0, t)); this.s = s; this.g = g; this.mulai = this.k.currentTime - t; }
  henti() { if (!this.s) return; const { s, g, k } = this; this.s = null; try { g.gain.setTargetAtTime(0, k.currentTime, 0.012); s.stop(k.currentTime + 0.06); } catch { /* sudah berhenti */ } }
}
