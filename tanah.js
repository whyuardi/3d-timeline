// Tinggi tanah, laut, dan bentang alam di kejauhan. Data ketinggian: Copernicus DEM GLO-30.
// Di sekitar tiap tempat tanahnya diratakan supaya bangunan dan kamera berdiri di lantai yang datar; di luarnya mengikuti ketinggian asli.
import * as THREE from 'three';
import { utama, ubinTanah, tanahJauh, buka } from './kota.js';
import { nyata } from './pbr.js';
import { JENIS } from './tebing.js';

const UBIN = 8000, RAPAT = 40, N = UBIN / RAPAT + 1, jepit = (x, a, b) => Math.min(b, Math.max(a, x)), licin = (a, b, x) => { const t = jepit((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const acakDi = (x, z, n = 0) => { const s = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453; return s - Math.floor(s); };
const DATAR = { datar: true, h: () => 0, laut: () => 1e9 };

export async function siapkanTanah(kota, { hp = false } = {}) {
  const U = await utama(), [CX, CZ] = kota.pusat, W = kota.wilayah, titik = kota.titik, dekatW = (x, z) => Math.min(...titik.map(([a, b]) => Math.hypot(a - x, b - z)));
  // Ubin halus untuk daerah sekitar tempat; sisanya cukup memakai data jarang
  const T = new Map(), perlu = U.t.filter(([i, j]) => { const x0 = i * UBIN - CX, z0 = j * UBIN - CZ; return x0 < W[1] && x0 + UBIN > W[0] && z0 < W[3] && z0 + UBIN > W[2] && titik.some(([a, b]) => Math.hypot(Math.max(x0 - a, 0, a - x0 - UBIN), Math.max(z0 - b, 0, b - z0 - UBIN)) < (hp ? 2200 : 4500)); });
  const [jauh] = await Promise.all([tanahJauh(), ...perlu.map(async ([i, j]) => T.set(i + ',' + j, await ubinTanah(i, j)))]), [jx, jz, jn, , jr] = U.jauh, jm = jauh.length / jn;
  const kasar = (X, Z) => { const u = jepit((X - jx) / jr, 0, jn - 1.001), v = jepit((Z - jz) / jr, 0, jm - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * jn + i; return (jauh[q] * (1 - a) + jauh[q + 1] * a) * (1 - b) + (jauh[q + jn] * (1 - a) + jauh[q + jn + 1] * a) * b; };
  const asli = (x, z) => { const X = x + CX, Z = z + CZ, i = Math.floor(X / UBIN), j = Math.floor(Z / UBIN), t = T.get(i + ',' + j); if (!t) return kasar(X, Z); const u = jepit((X - i * UBIN) / RAPAT, 0, N - 1.001), v = jepit((Z - j * UBIN) / RAPAT, 0, N - 1.001), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, k = b * N + a; return ((t[k] * (1 - p) + t[k + 1] * p) * (1 - q) + (t[k + N] * (1 - p) + t[k + N + 1] * p) * q) / 10; };
  // Garis pantai di dekat tempat pilihan
  const pantai = []; for (const a of U.pantai) { const p = buka(a, 0).map(([x, z]) => [x - CX, z - CZ]); for (let i = 1; i < p.length; i++) if (Math.min(dekatW(...p[i - 1]), dekatW(...p[i])) < 3200) pantai.push([p[i - 1], p[i]]); }
  if (kota.rentang < 7000 && !pantai.length && !kota.alam?.some(a => JENIS[a])) { // Kota: kalau tanahnya nyaris satu bidang datar, tidak perlu dibentuk
    const P = []; for (const [a, b] of titik) for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const x = a + i * 120, z = b + j * 120; P.push([x, z, asli(x, z)]); } let n = P.length, mx = 0, mz = 0, mh = 0; for (const [x, z, h] of P) { mx += x / n; mz += z / n; mh += h / n; } let xx = 0, zz = 0, xz = 0, xh = 0, zh = 0; for (const [x, z, h] of P) { const a = x - mx, b = z - mz, c = h - mh; xx += a * a; zz += b * b; xz += a * b; xh += a * c; zh += b * c; } const D = xx * zz - xz * xz || 1, ax = (xh * zz - zh * xz) / D, az = (zh * xx - xh * xz) / D; let s = 0; for (const [x, z, h] of P) s += (h - mh - ax * (x - mx) - az * (z - mz)) ** 2; if (Math.hypot(ax, az) < 0.03 && Math.sqrt(s / n) < 4.5) return DATAR; }
  const rupa = await new Promise((ya, tidak) => { const g = new Image(); g.onload = () => ya(g); g.onerror = () => tidak(new Error('peta/rupa.jpg')); g.src = 'peta/rupa.jpg'; });
  // Lantai di sekitar tempat
  const lantai = titik.map(([x, z], i) => { const b = kota.blok.find(k => x >= k[0] && x <= k[1] && z >= k[2] && z <= k[3]), r = b ? Math.min(b[1] - b[0], b[3] - b[2]) / 2 : 160, bandara = kota.ikon.some(k => k.id === 'yia' && Math.hypot(k.x - x, k.z - z) < 260), khas = JENIS[kota.alam?.[i]], r1 = bandara ? 480 : khas ? khas.r1 : kota.alam?.[i] ? 34 : Math.max(62, r * 0.55); return { x, z, r1, r2: r1 + (bandara ? 260 : kota.alam?.[i] ? 60 : 120), h: Math.max(asli(x, z), kota.alam?.[i] === 'Pantai' ? 2.2 : 1.6) }; });
  const jarakPantai = (x, z) => { let d = 1e9; for (const [[a, b], [c, e]] of pantai) { const l = (c - a) ** 2 + (e - b) ** 2 || 1, t = jepit(((x - a) * (c - a) + (z - b) * (e - b)) / l, 0, 1), q = Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t); if (q < d) d = q; } return d; };
  const bentuk = (x, z) => { let h = asli(x, z); if (h < 0) return h; let w = 0, s = 0, m = 0; for (const q of lantai) { const d = Math.hypot(x - q.x, z - q.z); if (d > q.r2) continue; const k = 1 - licin(q.r1, q.r2, d); s += k * q.h; w += k; m = Math.max(m, k); } if (w > 0) h += (s / w - h) * m; if (pantai.length && h < 60) { const d = jarakPantai(x, z); if (d < 34) h = Math.min(h, Math.max(0.25 + d * 0.085, h * licin(6, 34, d))); } return Math.max(0.2, h); };
  // Kisi: rapat di dekat tempat, makin jarang ke luar
  const garis = (a, b, P, k) => { const o = [a]; let x = a; while (x < b) { const d = Math.min(...P.map(p => Math.abs(p - x))); x += k * (d < 260 ? 9 : d < 700 ? 16 : d < 1500 ? 30 : Math.min(260, 30 + (d - 1500) * 0.05)); o.push(Math.min(x, b)); } return o; };
  const maks = hp ? 60000 : 170000; let k = 1, gx, gz; do { gx = garis(W[0], W[1], titik.map(p => p[0]), k); gz = garis(W[2], W[3], titik.map(p => p[1]), k); k *= 1.18; } while (gx.length * gz.length > maks);
  const nx = gx.length, nz = gz.length, H = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = bentuk(gx[i], gz[j]);
  // Pencarian petak kisi lewat tabel, supaya cepat dipanggil jutaan kali
  const tabel = g => { const n = 4096, a = g[0], s = (g.at(-1) - a) / n, o = new Uint16Array(n + 1); let i = 0; for (let k = 0; k <= n; k++) { while (i < g.length - 2 && g[i + 1] <= a + k * s) i++; o[k] = i; } return x => { let i = o[jepit(Math.floor((x - a) / s), 0, n)]; while (i < g.length - 2 && g[i + 1] < x) i++; return i; }; }, ix = tabel(gx), iz = tabel(gz);
  const h = (x, z) => { if (x < W[0] || x > W[1] || z < W[2] || z > W[3]) return Math.max(-14, asli(x, z)); const i = ix(x), j = iz(z), u = (x - gx[i]) / (gx[i + 1] - gx[i]), v = (z - gz[j]) / (gz[j + 1] - gz[j]), q = j * nx + i, a = H[q], b = H[q + 1], c = H[q + nx], d = H[q + nx + 1]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); }; // sama persis dengan segitiga tanahnya
  return { datar: false, rupa, h, asli, kasar, laut: pantai.length ? (x, z) => { const d = jarakPantai(x, z); return asli(x, z) < 0 ? -d : d; } : () => 1e9, pantai, lantai, gx, gz, H, W, pusat: kota.pusat, U };
}

// Menggeser semua benda diam mengikuti tinggi tanah. Benda yang sudah memakai tinggi tanah sendiri ditandai userData.sudah.
export function ikutiTanah(akar, h) {
  akar.updateMatrixWorld(true); const v = new THREE.Vector3(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), sudah = new Map();
  const jalan = o => { if (o.userData.sudah) return; if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); const e = M.elements; e[13] += h(e[12], e[14]); M.premultiply(I.copy(o.matrixWorld).invert()); o.setMatrixAt(i, M); } o.instanceMatrix.needsUpdate = true; o.boundingSphere = null; o.computeBoundingSphere(); }
    else if (o.geometry?.attributes.position && !o.geometry.isInstancedBufferGeometry) { let g = o.geometry; const kunci = g.uuid; if (sudah.has(kunci)) g = o.geometry = g.clone(); sudah.set(kunci, 1); const p = g.attributes.position; I.copy(o.matrixWorld).invert(); const nn = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const x = v.x, z = v.z; v.y += h(x, z); v.applyMatrix4(I); p.setXYZ(i, v.x, v.y, v.z); if (nn && nn.getY(i) > 0.98) { v.set(h(x - 5, z) - h(x + 5, z), 10, h(x, z - 5) - h(x, z + 5)).normalize(); if (v.y < 0.9995) nn.setXYZ(i, v.x, v.y, v.z); } } if (nn) nn.needsUpdate = true; p.needsUpdate = true; g.boundingSphere = g.boundingBox = null; }
    for (const c of o.children) jalan(c); }; for (const c of akar.children) jalan(c);
}
export const TN = { acakDi, jepit, licin };
