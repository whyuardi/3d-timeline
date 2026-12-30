// Dari daftar tempat menjadi rencana video: rute jalan, sudut pandang tiap bangunan, dan gerak kamera.
import * as THREE from 'three';
import { Jogja } from './jogja.js';
import { denahDi } from './kota.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), jepit = THREE.MathUtils.clamp, TAU = Math.PI * 2;
export const licin = (a, b, x) => { const t = jepit((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const beda = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const pandang = (p, l) => { const d = V(l.x - p.x, l.y - p.y, l.z - p.z), h = Math.hypot(d.x, d.z); return { yaw: Math.atan2(d.x, d.z), pitch: Math.atan2(d.y, h) }; };

export class Perencana {
  constructor(D) {
    this.D = D; this.J = D.J; this.kota = D.kota; this.simpul = new Map(); this.ruas = []; const [CX, CZ] = this.kota.pusat, U = (x, z) => [x - 2870.57 - CX, z - 4907.92 - CZ], UV = (x, y, z) => { const [a, b] = U(x, z); return V(a, y, b); }, K = (x, z) => { const [a, b] = U(x, z); return { x: a, z: b }; };
    // Jauh dari tempat pilihan cukup jalan yang agak besar; jalan raya hanya untuk perjalanan jauh dan sedikit dihindari
    const dekat = ([x, z]) => this.kota.titik.some(([a, b]) => Math.abs(x - a) < 700 && Math.abs(z - b) < 700);
    for (const j of this.kota.jalan) { if (j.k === 10 || (j.k > 5 && !dekat(j.p[0]) && !dekat(j.p.at(-1)))) continue; for (let i = 1; i < j.p.length; i++) { const a = this.tambah(j.p[i - 1]), b = this.tambah(j.p[i]), l = Math.hypot(a.x - b.x, a.z - b.z); if (l < 0.01) continue; const w = l * (j.k ? 1 : 1.35); a.t.push([b, w]); b.t.push([a, w]); if (j.k && dekat(j.p[i])) this.ruas.push([a, b, l]); } }
    // Hanya jaringan terbesar yang dipakai, supaya selalu ada rute
    let besar = []; const sudah = new Set(); for (const s of this.simpul.values()) { if (sudah.has(s)) continue; const g = [s]; sudah.add(s); for (let i = 0; i < g.length; i++) for (const [n] of g[i].t) if (!sudah.has(n)) { sudah.add(n); g.push(n); } if (g.length > besar.length) besar = g; } const ok = new Set(besar); this.ruas = this.ruas.filter(r => ok.has(r[0]));
    for (const o of this.J.poligon) if (o.tinggi < 1 && !o.kecil) { const x = o.p[0][0] + 2870.57 + CX, z = o.p[0][1] + 4907.92 + CZ, l = Math.hypot(o.p[1][0] - o.p[0][0], o.p[1][1] - o.p[0][1]); o.tinggi = x > 660 && x < 760 && z > 185 && z < 206 && l > 40 ? 17 : x > 506 && x < 522 && z > 375 && z < 405 && l > 5 ? 7.2 : x > 296 && x < 306 && z > 555 && z < 575 && l > 5 ? 4.4 : o.tinggi; } // bangunan bermodel khusus
    this.pohon = new Map(); for (const p of [...D.hutan.titik, ...this.J.kelapa.map(([x, z, k]) => ({ x, z, h: 10 * k }))]) { const k = Math.floor(p.x / 8) + ',' + Math.floor(p.z / 8); if (!this.pohon.has(k)) this.pohon.set(k, []); this.pohon.get(k).push(p); }
    this.khusus = [ // Tiga bangunan yang dimodelkan dari foto punya sudut pandang pilihan
      { id: 'kos', ...K(512.6, 395), r: 9, p: UV(528.2, 8.6, 388.9), l: UV(510.4, 2.4, 401.6), fov: 62, tokoh: U(521.5, 396.3), pusat: U(515.6, 395.5) },
      { id: 'kampus', ...K(711, 200), r: 46, p: UV(700.8, 10.4, 119.5), l: UV(711.7, 11.7, 190), fov: 59, tokoh: null, pusat: U(711.7, 192) },
      { id: 'kontrakan', ...K(301.6, 566), r: 7, p: UV(274.6, 7.6, 561.8), l: UV(297.6, 3.6, 565.8), fov: 53, tokoh: U(292.8, 564.5), pusat: U(299.6, 566) } ];
  }
  tambah([x, z]) { const k = Math.round(x * 10) * 1e6 + Math.round(z * 10); let s = this.simpul.get(k); if (!s) this.simpul.set(k, s = { x, z, t: [] }); return s; }
  keJalan(x, z) { let o = null; for (const [a, b, l] of this.ruas) { const t = jepit(((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (l * l), 0, 1), px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t, d = Math.hypot(x - px, z - pz); if (!o || d < o.d) o = { d, x: px, z: pz, a, b, l, t }; } return o; }
  rute(A, B) {
    const p = this.keJalan(...A), q = this.keJalan(...B); if (p.a === q.a && p.b === q.b) return [[p.x, p.z], [q.x, q.z]];
    const D = new Map(), P = new Map(), H = [], masuk = (s, d, dari) => { if (d < (D.get(s) ?? 1e9)) { D.set(s, d); P.set(s, dari); let i = H.push([d, s]) - 1; while (i) { const j = (i - 1) >> 1; if (H[j][0] <= H[i][0]) break; [H[i], H[j]] = [H[j], H[i]]; i = j; } } }, ambil = () => { const a = H[0], b = H.pop(); if (H.length) { H[0] = b; for (let i = 0; ;) { let k = i; for (const j of [2 * i + 1, 2 * i + 2]) if (j < H.length && H[j][0] < H[k][0]) k = j; if (k === i) break; [H[i], H[k]] = [H[k], H[i]]; i = k; } } return a; }; masuk(p.a, p.l * p.t); masuk(p.b, p.l * (1 - p.t)); let akhir = null, dA = 1e9;
    while (H.length) { const [d, s] = ambil(); if (d > D.get(s)) continue; if (d >= dA) break; for (const [e, u] of [[q.a, q.l * q.t], [q.b, q.l * (1 - q.t)]]) if (s === e && d + u < dA) { dA = d + u; akhir = s; } for (const [n, l] of s.t) masuk(n, d + l, s); }
    if (!akhir) return [[p.x, p.z], [q.x, q.z]]; const o = [[q.x, q.z]]; for (let s = akhir; s; s = P.get(s)) o.push([s.x, s.z]); o.push([p.x, p.z]); return o.reverse();
  }
  static ratakan(P, sig = 7) { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = S.at(-1), n = Math.max(2, Math.round(L)), Q = []; for (let k = 0, j = 0; k <= n; k++) { const s = L * k / n; while (j < P.length - 2 && S[j + 1] < s) j++; const f = (s - S[j]) / (S[j + 1] - S[j] || 1); Q.push([P[j][0] + (P[j + 1][0] - P[j][0]) * f, P[j][1] + (P[j + 1][1] - P[j][1]) * f]); }
    return Q.map((_, i) => { let x = 0, z = 0, w = 0; const r = Math.min(Math.round(sig * 3), i, n - i); for (let d = -r; d <= r; d++) { const g = Math.exp(-d * d / (2 * sig * sig)); x += Q[i + d][0] * g; z += Q[i + d][1] * g; w += g; } return [x / w, z / w]; }); }
  // Bangunan yang berisi, atau paling dekat dengan, sebuah titik
  bangunan(x, z) { const pas = denahDi(this.J.poligon.filter(q => !q.kecil && !q.kamera), x, z, q => q.p, q => q.ikon); if (pas) return { d: 0, q: pas }; let o = null; for (const q of this.J.poligon) { if (q.kecil || q.kamera) continue; const d = Jogja.didalam(q.p, x, z) ? 0 : Math.min(...q.p.map(([a, b], i) => { const [c, e] = q.p[(i + 1) % q.p.length], l = (c - a) ** 2 + (e - b) ** 2 || 1, t = jepit(((x - a) * (c - a) + (z - b) * (e - b)) / l, 0, 1); return Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t); })); if (!o || d < o.d || (d === o.d && q.tinggi > o.q.tinggi)) o = { d, q }; } return o; }
  halang(x, y, z, kecuali) { for (const o of this.J.sekitar(x, z)) if (o !== kecuali && !o.kecil && y < o.tinggi + (o.tinggi > 9 ? 1.5 : 2.6) && y > (o.bawah ?? -9) && Jogja.didalam(o.p, x, z)) return 1; const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const p of this.pohon.get((i + a) + ',' + (j + b)) ?? []) if (y < p.h * 1.02 && y > p.h * 0.2 && Math.hypot(p.x - x, p.z - z) < p.h * 0.36) return 0.8; return 0; }
  sudut(x, z) { // Mencari tempat kamera terbaik untuk satu bangunan
    const K = this.khusus.find(k => Math.hypot(k.x - x, k.z - z) < k.r); if (K) { const v = pandang(K.p, K.l); return { ...K, ...v, tinggi: 8 }; }
    // Titik di luar bangunan (lapangan, taman) dibingkai sebagai area terbuka, tidak dialihkan ke rumah tetangga
    const b = this.bangunan(x, z), ada = b && b.d < 3, q = ada ? b.q : null, pom = q?.ikon?.id === 'spbu', P = pom ? this.kanopi(q.ikon) : ada ? q.p : [[x - 11, z - 11], [x + 11, z - 11], [x + 11, z + 11], [x - 11, z + 11]], H = ada ? q.tinggi : 4; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [a, c] of P) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); z0 = Math.min(z0, c); z1 = Math.max(z1, c); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = Math.max(...P.map(([a, c]) => Math.hypot(a - cx, c - cz))), j = this.keJalan(cx, cz), muka = q?.arah ?? Math.atan2(j.x - cx, j.z - cz), miring = pom ? 0.75 : 0, kuat = q?.ikon ? 2.6 : q?.depan ? 1.5 : 1.1, S = this.D.ARAH, maks = q?.ikon ? 235 : 130; let o = null;
    const terhalang = (px, py, pz) => this.J.dalam(px, pz, 2) ? this.halang(px, py, pz, q) : py < (this.kota.tinggiDi(px, pz) || 8) + 1.5 ? 1 : 0;
    for (let i = 0; i < 48; i++) { const a = muka + i / 48 * TAU, dx = Math.sin(a), dz = Math.cos(a); let lebar = 0, dekat = -1e9; for (const [px, pz] of P) { lebar = Math.max(lebar, Math.abs((px - cx) * dz - (pz - cz) * dx)); dekat = Math.max(dekat, (px - cx) * dx + (pz - cz) * dz); }
      const pas = Math.min(maks, Math.max(17, dekat + (lebar + 0.6) / (pom ? 0.305 : 0.28), dekat * 0.5 + H / 0.46)); for (const kd of [1, 1.18, 1.42]) for (const kt of [0, 3, 7, 13, 21]) { const d = pas * kd, naik = kt * Math.max(1, pas / 60), p = V(cx + dx * d, H * 0.4 + d * 0.16 + 1.6 + naik, cz + dz * d); let n = terhalang(p.x, p.y, p.z) * 40; if (!this.J.dalam(p.x, p.z, 4)) n += 0.25; else if (this.J.sekitar(p.x, p.z).some(o => o !== q && !o.kecil && Jogja.didalam(o.p, p.x, p.z))) n += 1.6;
        // Garis pandang ke tengah, ke kedua sisi, dan ke kaki bangunan
        const N = Math.max(18, Math.min(44, Math.round(d / 3))), henti = 1 - dekat / d; for (let s = 1; s < N; s++) { const f = s / N * henti, bobot = 26 / N; for (const [ty, sisi, w] of [[H * 0.8, 0, 1.1], [H * 0.3, 0, 0.8], [H * 0.5, 0.8, 0.6], [H * 0.5, -0.8, 0.6], [0.6, 0, 0.4]]) { const h = terhalang(p.x + (cx + dz * lebar * sisi - p.x) * f, p.y + (ty - p.y) * f, p.z + (cz - dx * lebar * sisi - p.z) * f); if (h) n += (h === 1 ? 1 : 0.18) * w * bobot * (f < 0.3 ? 2.4 : 1.3); } }
        n += Math.max(0, Math.abs(beda(a, muka)) - miring) * kuat + naik * (pom ? 0.09 : 0.05) + (kd - 1) * 1.1 - (dx * S.x + dz * S.z) * 0.7 + (pom ? (Math.abs(beda(a, muka)) < 0.3 ? 0.35 : 0) : q?.ikon && Math.abs(beda(a, muka)) < 0.1 ? 0.12 : 0); if (!o || n < o.n) o = { n, p, a, dekat }; } }
    // Arah pandang: puncak bangunan di bawah judul, kakinya tetap masuk layar
    const jr = Math.hypot(o.p.x - cx, o.p.z - cz), dk = Math.max(6, jr - o.dekat), puncak = Math.atan2(H - o.p.y, Math.max(8, jr - o.dekat * 0.4)), kaki = Math.atan2(-o.p.y, dk), tuju = Math.max(puncak - 0.15, Math.min((puncak + kaki) / 2 + 0.2, kaki + 0.44)), l = V(cx, o.p.y + Math.tan(jepit(tuju, -0.62, 0.3)) * jr, cz), kd = [cx + Math.sin(o.a) * (o.dekat + 2.4), cz + Math.cos(o.a) * (o.dekat + 2.4)];
    return { p: o.p, l, fov: 58, ...pandang(o.p, l), pusat: q?.ikon ? [q.ikon.x, q.ikon.z] : ada ? [cx, cz] : [x, z], tinggi: H, tokoh: this.J.kode(...kd) === 2 ? null : kd, nilai: o.n, P, H };
  }
  samar(x, z) { let s = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, C = []; for (const [a, b, l] of this.ruas) for (let d = 0; d < l; d += 8) { const px = a.x + (b.x - a.x) * d / l, pz = a.z + (b.z - a.z) * d / l, q = Math.hypot(px - x, pz - z); if (q > 45 && q < 95) C.push([px, pz]); } return C.length ? C[Math.floor(s * C.length)] : [x, z]; }
  // Adegan akhir: sudut dari udara yang memuat semua titik di layar tegak
  penutup(T, yawLama) {
    const cx = (Math.min(...T.map(t => t[0])) + Math.max(...T.map(t => t[0]))) / 2, cz = (Math.min(...T.map(t => t[1])) + Math.max(...T.map(t => t[1]))) / 2, fov = 60, ty = Math.tan(fov * Math.PI / 360), tx = ty * 9 / 16, k = this.kota.wilayah; let o = null;
    for (let i = 0; i < 48; i++) { const yaw = i / 48 * TAU, pitch = -0.43, f = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), kn = V(-Math.cos(yaw), 0, Math.sin(yaw)), at = kn.clone().cross(f); let D = 190, p; for (; D < 24000; D = Math.max(D + 15, D * 1.03)) { p = V(cx, 0, cz).addScaledVector(f, -D).addScaledVector(at, D * 0.03); if (T.every(([x, z]) => { const d = V(x, 5, z).sub(p), w = d.dot(f), u = d.dot(kn) / w / tx, v = d.dot(at) / w / ty; return Math.abs(u) < 0.7 && v < 0.3 && v > -0.52; })) break; }
      const luar = Math.max(0, k[0] - 30 - p.x, p.x - k[1] - 30, k[2] - 30 - p.z, p.z - k[3] - 30), dg = V(0, 0, 0).add(p).addScaledVector(V(Math.sin(yaw), 0, Math.cos(yaw)), D * 1.6), luar2 = Math.max(0, k[0] - dg.x, dg.x - k[1], k[2] - dg.z, dg.z - k[3]), n = D + luar * 3 + luar2 * 0.5 + Math.abs(beda(yawLama, yaw)) * 55; if (!o || n < o.n) o = { n, p, yaw, pitch, fov, D }; } return o;
  }
  // Menyusun seluruh video. tempat: [{ x, z, nama, ket, samar, foto }]
  susun(tempat, { suasana = 'soremalam', tokoh = false } = {}) {
    const n = tempat.length, S = tempat.map(t => this.sudut(t.x, t.z)), titik = tempat.map((t, i) => t.samar ? this.samar(...S[i].pusat) : S[i].pusat), kunci = [], teks = [], garis = [], DIAM = n > 4 ? 1.5 : 1.7; let yaw = null;
    const K = (t, p, y, pitch, fov) => { if (yaw !== null) y = yaw + beda(yaw, y); yaw = y; kunci.push({ t, p, yaw: y, pitch, fov }); }, mundur = (s, k) => s.l.clone().add(s.p.clone().sub(s.l).multiplyScalar(s.P ? 1 + (k - 1) * 0.55 : k));
    // Pembuka: dari udara menghadap matahari, lalu turun ke tempat pertama
    const A = this.D.ARAH, ym = Math.atan2(A.x, A.z), y1 = S[0].yaw, y0 = ym + jepit(beda(ym, y1), -1.75, 1.75) * (Math.abs(beda(ym, y1)) < 1.75 ? 0.15 : 0.3), C0 = S[0].l, awal = (d, h) => V(C0.x - Math.sin(y0) * d, h, C0.z - Math.cos(y0) * d);
    yaw = y1; const u = y1 - beda(y0, y1); yaw = u; K(-0.6, awal(168, 96), u, -0.30, 56); K(0, awal(156, 88), u, -0.30, 56); K(1.15, awal(118, 64), u, -0.33, 56); { const p = mundur(S[0], 1).lerp(awal(70, 36), 0.55); p.y = Math.max(p.y, S[0].p.y + 16); K(2.05, p, y1 - beda(u, y1) * 0.35, -0.36, 58); }
    let t = 2.95 + Math.abs(beda(u, y1)) * 0.12; teks.push({ jenis: 'judul', a: 0.12, b: 1.85 });
    for (let i = 0; i < n; i++) {
      const s = S[i], a = t, b = t + DIAM; K(a, mundur(s, 1.09), s.yaw, s.pitch, s.fov + 1); K(a + 0.65, mundur(s, 1.02), s.yaw, s.pitch, s.fov); K(b, mundur(s, 0.95), s.yaw, s.pitch, s.fov - 1); s.a = a; s.b = b; teks.push({ jenis: 'tempat', i, a: a + 0.12, b: b - 0.08 }); t = b; if (i === n - 1) break;
      const e = S[i + 1], R = this.rute(titik[i], titik[i + 1]), P = Perencana.ratakan(R), L = P.length - 1, lurus = Math.hypot(s.l.x - e.l.x, s.l.z - e.l.z), ikut = L > 90 && L < 950 && L < lurus * 2.4 && (i === 0 || (n > 4 && i === 2)), dy = (x, y) => Math.abs(beda(x, y));
      if (ikut) { // Menyusuri jalan
        const Q = Perencana.ratakan(R, 34), di = d => { const f = jepit(d, 0, Q.length - 1.001), k = Math.floor(f), m = f - k; return [Q[k][0] + (Q[k + 1][0] - Q[k][0]) * m, Q[k][1] + (Q[k + 1][1] - Q[k][1]) * m]; }, d0 = Math.min(16, L * 0.1), d1 = Math.max(d0 + 20, L - 58), jd = Math.min(52, L * 0.4), di3 = d => { const [x, z] = di(d), [lx, lz] = di(d + jd), h = 19 + 8 * Math.sin(Math.PI * d / L), p = V(x, h, z); return [p, pandang(p, V(lx, 2.5, lz))]; };
        const [p0, v0] = di3(d0), [p1, v1] = di3(d1), ta = t + 0.42 + dy(s.yaw, v0.yaw) * 0.2, lama = jepit(L / 235, 1.3, 3), tb = ta + lama; for (let q = 0; q <= Math.ceil(lama / 0.11); q++) { const f = q / Math.ceil(lama / 0.11), g = f * f * (3 - 2 * f) * 0.75 + f * 0.25, [p, v] = di3(d0 + (d1 - d0) * g); K(ta + lama * f, p, v.yaw, v.pitch, 66); }
        t = tb + 0.42 + dy(v1.yaw, e.yaw) * 0.22; garis.push({ P, a: b - 0.12, b: tb + 0.18 }); teks.push({ jenis: 'jarak', L, ke: i + 1, a: ta - 0.05, b: tb - 0.15, mulai: ta - 0.05, sampai: tb - 0.3 });
      } else if (lurus > 900) { // Terbang tinggi di atas kota, lalu turun di tempat berikutnya
        const w = Math.atan2(e.p.x - s.p.x, e.p.z - s.p.z), d = Math.hypot(e.p.x - s.p.x, e.p.z - s.p.z), putar = dy(s.yaw, w) + dy(w, e.yaw), lama = jepit(2.5 + Math.log2(d / 900) * 0.7 + putar * 0.16, 2.5, 5), h = jepit(d * 0.24, 170, 1300), tg = (f, y) => V(s.p.x + (e.p.x - s.p.x) * f, y, s.p.z + (e.p.z - s.p.z) * f), w2 = w + beda(w, e.yaw) * 0.35;
        K(b + lama * 0.2, tg(0.05, h * 0.3 + 14), s.yaw + beda(s.yaw, w) * 0.6, -0.34, 62); K(b + lama * 0.4, tg(0.27, h * 0.92), w, -0.62, 62); K(b + lama * 0.6, tg(0.66, h * 0.95), w, -0.62, 62); K(b + lama * 0.82, tg(0.93, h * 0.3 + 16), w2, -0.46, 61); t = b + lama; garis.push({ P, a: b + lama * 0.12, b: t - lama * 0.2 }); teks.push({ jenis: 'jarak', L, ke: i + 1, a: b + lama * 0.2, b: t - lama * 0.22, mulai: b + lama * 0.22, sampai: t - lama * 0.3 });
      } else { // Terbang di atas atap
        const w = Math.atan2(e.p.x - s.p.x, e.p.z - s.p.z), d = Math.hypot(e.p.x - s.p.x, e.p.z - s.p.z), putar = dy(s.yaw, w) + dy(w, e.yaw), lama = jepit(0.75 + d / 620 + putar * 0.17, 1.0, 2.6), h = 16 + Math.min(34, d * 0.09), tg = (f, y) => V(s.p.x + (e.p.x - s.p.x) * f, y, s.p.z + (e.p.z - s.p.z) * f);
        if (d > 60) { K(b + lama * 0.38, tg(0.33, h), w, -0.2, 64); K(b + lama * 0.68, tg(0.7, h * 0.9), w + beda(w, e.yaw) * 0.45, -0.26, 63); } t = b + lama; garis.push({ P, a: b, b: t - 0.05 });
      }
    }
    // Penutup
    const z = S[n - 1], F = this.penutup(titik, z.yaw), maju = V(Math.sin(F.yaw), 0, Math.cos(F.yaw)), naik = 1.55 + Math.abs(beda(z.yaw, F.yaw)) * 0.12, t2 = t + naik; { const p = z.p.clone().lerp(F.p, 0.16); p.y = Math.max(z.p.y + 26, p.y * 0.8); K(t + naik * 0.38, p, z.yaw + beda(z.yaw, F.yaw) * 0.35, -0.5, 60); const p2 = z.p.clone().lerp(F.p, 0.7); K(t + naik * 0.74, p2, z.yaw + beda(z.yaw, F.yaw) * 0.85, F.pitch, 60); }
    K(t2, F.p.clone().addScaledVector(maju, 14), F.yaw, F.pitch, 60); K(t2 + 1.9, F.p.clone().addScaledVector(maju, -10), F.yaw, F.pitch, 60); const durasi = Math.round((t2 + 1.3) * 30) / 30; K(durasi + 1, F.p.clone().addScaledVector(maju, -12), F.yaw, F.pitch, 60);
    teks.push({ jenis: 'pin', a: t2 - 0.55 }, { jenis: 'penutup', a: t2 - 0.4, b: 999 });
    // Pergantian sore ke malam terjadi saat menuju tempat terakhir
    const g = n > 1 ? [S[n - 2].b + 0.15, S[n - 1].a - 0.1] : [0, 1], malam = suasana === 'malam' ? () => 1 : suasana === 'sore' ? () => 0 : x => licin(g[0], g[1], x);
    const R = { durasi, kunci, teks, garis, malam, S, titik }; this.bersihkan(S); this.hindari(R); return R;
  }
  // SPBU dibingkai pada kanopi, pompa, dan papan harganya, bukan seluruh lahan
  kanopi({ x, z, putar, l, d }) { const s = Math.sin(putar), c = Math.cos(putar), k = Math.min(22, l * 0.66) / 2 + 0.6; return [[-l / 2 + 1, d / 2 - 0.5], [k, d / 2 - 0.5], [k, -d / 2 + 8], [-l / 2 + 1, -d / 2 + 8]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); }
  // Pohon di antara kamera dan bangunan pilihan dicabut supaya bangunannya terlihat
  bersihkan(S) { const T = this.D.hutan.titik; for (let i = T.length; i--;) { const t = T[i]; if (t.h > 13.5) continue; for (const s of S) { if (!s.P) continue; const [cx, cz] = s.pusat, dx = cx - s.p.x, dz = cz - s.p.z, L = Math.hypot(dx, dz) || 1, u = ((t.x - s.p.x) * dx + (t.z - s.p.z) * dz) / L, v = Math.abs((t.x - s.p.x) * dz - (t.z - s.p.z) * dx) / L; if (u > -3 && u < L && v < 2.5 + u * 0.27 && t.h * 1.05 > s.p.y + (0.5 - s.p.y) * u / L) { T.splice(i, 1); break; } } } this.pohon.clear(); for (const p of T) { const k = Math.floor(p.x / 8) + ',' + Math.floor(p.z / 8); if (!this.pohon.has(k)) this.pohon.set(k, []); this.pohon.get(k).push(p); } }
  // Mengangkat kamera dengan halus kalau jalurnya menembus atap atau pohon
  hindari(R) {
    const dt = 1 / 20, n = Math.ceil(R.durasi / dt) + 3, a = new Float32Array(n), puncak = (x, z) => { let h = this.kota.tinggiDi(x, z); if (h) h += 5; for (const o of this.J.sekitar(x, z)) if (!o.kecil && !o.kamera) for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (Jogja.didalam(o.p, x + dx, z + dz)) h = Math.max(h, o.tinggi + 3.4); const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (const t of this.pohon.get((i + p) + ',' + (j + q)) ?? []) if (Math.hypot(t.x - x, t.z - z) < t.h * 0.42 + 1.4) h = Math.max(h, t.h * 1.05 + 1.5); return h; };
    for (let i = 0; i < n; i++) { const t = i * dt, { p } = kamera(R, t); a[i] = Math.max(0, puncak(p.x, p.z) - p.y); } for (const s of R.S) for (let i = Math.floor((s.a + 0.2) / dt); i <= s.b / dt; i++) a[i] = 0;
    const b = a.map((_, i) => { let m = 0; for (let k = -4; k <= 4; k++) m = Math.max(m, (a[i + k] ?? 0)); return m; }); R.angkat = b.map((_, i) => { let h = 0, w = 0; for (let k = -7; k <= 7; k++) { const g = Math.exp(-k * k / 18); h += (b[i + k] ?? 0) * g; w += g; } return h / w; }); R.angkatDt = dt;
  }
}
const naik = (R, t) => { if (!R.angkat) return 0; const f = jepit(t / R.angkatDt, 0, R.angkat.length - 1.001), i = Math.floor(f); return R.angkat[i] + (R.angkat[i + 1] - R.angkat[i]) * (f - i); };
// Kurva halus melewati semua kunci kamera
export function kamera(R, t) {
  const K = R.kunci; let i = 0; while (i < K.length - 2 && K[i + 1].t <= t) i++; const a = K[i], b = K[i + 1], h = b.t - a.t, u = jepit((t - a.t) / h, 0, 1), u2 = u * u, u3 = u2 * u, A = 2 * u3 - 3 * u2 + 1, B = (u3 - 2 * u2 + u) * h, C = 3 * u2 - 2 * u3, D = (u3 - u2) * h;
  const nilai = f => { const m = q => { const o = K[q], p = K[Math.max(0, q - 1)], n = K[Math.min(K.length - 1, q + 1)]; if (!q || q === K.length - 1) return (f(n) - f(p)) / (n.t - p.t); const w1 = n.t - o.t, w2 = o.t - p.t, d1 = (f(o) - f(p)) / w2, d2 = (f(n) - f(o)) / w1; if (d1 * d2 <= 0) return 0; const g = (d1 * w1 + d2 * w2) / (w1 + w2), b = 2.6 * Math.min(Math.abs(d1), Math.abs(d2)); return jepit(g, -b, b); }; return A * f(a) + B * m(i) + C * f(b) + D * m(i + 1); };
  const p = V(nilai(k => k.p.x), Math.max(2.4, nilai(k => k.p.y)) + naik(R, t), nilai(k => k.p.z)), yaw = nilai(k => k.yaw), pitch = nilai(k => k.pitch), c = Math.cos(pitch); return { p, arah: V(Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c), fov: nilai(k => k.fov) };
}
