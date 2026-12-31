// Mesin dunia: kampung dari OpenStreetMap di sekitar tempat pilihan, plus kos, kampus, dan kontrakan yang dimodelkan khusus.
// `buatDunia` menyiapkan panggung sekali; `bangun(kota)` mengisi dunia untuk satu daftar tempat dan membuang isi sebelumnya.
// Berkas ini dirakit dari proyek "Pergi, Lalu Pulang".
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rakit } from './karakter.js';
import { motorMatik } from './motor.js';
import { gentengNyata, sofaKulit, kursiUkir, pohonKering, RB, polos } from './hiasan.js';
import { Hutan } from './alam.js';
import { buatTekstur, uvMeter, nyata, siapkanFoto, LUBANG } from './pbr.js';
import { Jogja } from './jogja.js';
import { bangunRingan } from './ringan.js';
import { bangunIkon } from './ikon.js';
import { buatMpv } from './mpv.js';
import { buatSpbu } from './spbu.js';
import { buatMuka } from './muka.js';
import { Pejalan } from './pejalan.js';
import { HEMAT, lepasSalinan } from './hemat.js';
import { kepulan } from './gunung.js';
import { siapkanTanah, ikutiTanah } from './tanah.js';
import { bangunCandi } from './candi.js';
import { siapkanTebing, lapangkanTebing, bangunTebing } from './tebing.js';
import { isiPantai, bersihkanPantai } from './pantai.js';

// Menyambung potongan jalan sekelas menjadi jalur panjang untuk kendaraan
function jalurKendaraan(R, n, acak) {
  const K = p => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2), ujung = new Map(), catat = (k, v) => { if (!ujung.has(k)) ujung.set(k, []); ujung.get(k).push(v); }; for (const j of R) { catat(K(j.p[0]), { j, p: j.p }); if (!j.satu) catat(K(j.p.at(-1)), { j, p: [...j.p].reverse() }); }
  const o = []; for (let i = 0; i < n && R.length; i++) { const j = R[Math.floor(acak() * R.length)], balik = !j.satu && acak() < 0.5; let p = balik ? [...j.p].reverse() : [...j.p], L = 0; const pakai = new Set([j]); for (let q = 0; q < 14; q++) { L = 0; for (let k = 1; k < p.length; k++) L += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); if (L > 420) break; const a = p.at(-2), b = p.at(-1), w = Math.atan2(b[0] - a[0], b[1] - a[1]); let t = null; for (const c of ujung.get(K(b)) ?? []) { if (pakai.has(c.j)) continue; const e = c.p[1], v = Math.abs(Math.atan2(Math.sin(Math.atan2(e[0] - b[0], e[1] - b[1]) - w), Math.cos(Math.atan2(e[0] - b[0], e[1] - b[1]) - w))); if (v < 0.9 && (!t || v < t.v)) t = { v, c }; } if (!t) break; pakai.add(t.c.j); p = [...p, ...t.c.p.slice(1)]; }
    p = p.filter((q, k) => !k || Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]) > 0.3); if (p.length < 2 || L < 25) continue; const S = [0]; for (let k = 1; k < p.length; k++) S.push(S[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1])); o.push({ p, S, L: S.at(-1), s0: acak() * S.at(-1), v: 7 + acak() * 5, g: j.satu ? (acak() < 0.5 ? -1 : 1) * j.l * 0.24 : -j.l * 0.24 }); } return o;
}
const titikJalur = ({ p, S, L }, s) => { s = Math.min(L, Math.max(0, s)); let i = 1; while (i < S.length - 1 && S[i] < s) i++; const f = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f]; };

{ const k = 'shadowmap_pars_fragment', t = THREE.ShaderChunk[k], a = t.indexOf('vec2 texelSize', t.indexOf('SHADOWMAP_TYPE_PCF_SOFT')), b = t.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', a);
  THREE.ShaderChunk[k] = t.slice(0, a) + `vec2 texelSize = 1. / shadowMapSize, uv = shadowCoord.xy - texelSize * .5, f = smoothstep( 0., 1., fract( uv * shadowMapSize ) ); uv = ( floor( uv * shadowMapSize ) + .5 ) * texelSize;
			shadow = mix( mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( texelSize.x, 0. ), shadowCoord.z ), f.x ), mix( texture2DCompare( shadowMap, uv + vec2( 0., texelSize.y ), shadowCoord.z ), texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ), f.x ), f.y );
		` + t.slice(b); }
export async function buatDunia(kanvas, { hp = false, hemat = 0, lapor = () => {} } = {}) {
HEMAT.n = hemat;
const sentuh = hp, R_ = { rumput: hp ? 0.5 : 1 };
const jeda = () => new Promise(r => setTimeout(r)); // memberi kesempatan layar menggambar di antara pekerjaan berat
let sibuk = false; const PM = THREE.DefaultLoadingManager; PM.onStart = () => { sibuk = true; }; const gambarSiap = new Promise(r => { PM.onLoad = () => { sibuk = false; r(); }; setTimeout(r, 15000); });
const ambil = async f => { const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); };

const jepit = THREE.MathUtils.clamp, halus = THREE.MathUtils.smoothstep;
let benih = 42; const acak = () => { let t = benih = benih + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- Dasar ----------
const mesin = new THREE.WebGLRenderer({ canvas: kanvas, antialias: false, stencil: false, powerPreference: 'high-performance' });
mesin.setPixelRatio(1);
mesin.shadowMap.enabled = true; mesin.info.autoReset = false;
mesin.shadowMap.type = THREE.PCFSoftShadowMap;
mesin.toneMapping = THREE.ACESFilmicToneMapping;
mesin.toneMappingExposure = 1.02;
const panggung = new THREE.Scene(), adegan = panggung;
const KABUT = new THREE.Color('#c3d9d8');
adegan.fog = new THREE.Fog(KABUT.clone(), 70, 330);
const T = buatTekstur();
const kamera = new THREE.PerspectiveCamera(50, 1, 0.1, 1200);
const kubah = new THREE.HemisphereLight('#dcecf4', '#b8a07a', 0.85); adegan.add(kubah);
const ARAH = new THREE.Vector3(-0.62, 0.5, -0.6).normalize();
const surya = new THREE.DirectionalLight('#ffe6bd', 3.3);
surya.castShadow = true;
surya.shadow.mapSize.setScalar(sentuh ? 1024 : 2048);
Object.assign(surya.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 110 });
surya.shadow.normalBias = 0.05; surya.shadow.bias = -0.0004;
adegan.add(surya, surya.target);

const bahan = (color, roughness = 0.9, lain = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...lain });
const pbr = (color, t, lain = {}) => { const m = bahan(color, t.roughnessMap ? 1 : 0.95, { ...t, ...lain }); return t === T.kayu || t === T.kain || t === T.keramik ? m : nyata(m, [T.aspal, T.paving, T.rumput].includes(t) ? 'jalan' : 'dinding'); };
function kanvasTekstur(n, gambar, ulang) {
  const c = document.createElement('canvas'); c.width = c.height = n; gambar(c.getContext('2d'), n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (ulang) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ulang, ulang); }
  return t;
}
const muatTekstur = (f, warna) => { const t = new THREE.TextureLoader().load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 8; if (warna) t.colorSpace = THREE.SRGBColorSpace; return t; };
const GENTENG = bahan('#ffffff', 0.85, { map: muatTekstur('genteng.webp', true), normalMap: muatTekstur('genteng_n.webp') });
nyata(GENTENG, 'atap');
let bumi = { datar: true, h: () => 0 };
const DASAR = -0.25, GANG = 150, tinggi = (x, z) => DASAR + bumi.h(x, z), ombak = (x, z) => Math.sin(x * 0.043 + 1.3) * Math.cos(z * 0.051) + 0.5 * Math.sin(x * 0.11 + z * 0.07) + 0.25 * Math.sin(z * 0.19 - x * 0.13);
const PAVING = pbr('#ffffff', T.paving, { side: THREE.DoubleSide });

const gunungMat = [];
// Sumbing dan Sindoro: lereng cekung dengan alur lava
function gunung(x, z, R, H, k) {
  const na = 150, nr = 44, pos = [], w = [], idx = [], c = new THREE.Color(), bawah = new THREE.Color('#7f9c88'), tengah = new THREE.Color('#56707a'), atas = new THREE.Color('#6b7a8a');
  const normalArah = ARAH.clone();
  for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) {
    const r = i / nr, a = j / na * Math.PI * 2;
    const alur = Math.abs(Math.sin(a * 9 + k + Math.sin(r * 5 + a * 3) * 0.7)) * 0.6 + Math.abs(Math.sin(a * 23 + k * 3 + r * 4)) * 0.28;
    const puncak = r < 0.045 ? 0.985 - (0.045 - r) * 0.6 : Math.pow(1 - (r - 0.045) / 0.955, 1.95) * (1 - 0.016 * Math.sin(a * 2 + k) * (1 - halus(r, 0.05, 0.25)));
    const h = H * puncak * (1 - alur * 0.2 * halus(r, 0.05, 0.4) * (1 - halus(r, 0.6, 1)));
    pos.push(x + Math.cos(a) * r * R, h - 6, z + Math.sin(a) * r * R);
  }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < N.count; i++) { const t = jepit((pos[i * 3 + 1] + 6) / H, 0, 1); v.fromBufferAttribute(N, i);
    c.copy(bawah).lerp(tengah, halus(t, 0.02, 0.35)).lerp(atas, halus(t, 0.5, 0.95)); c.multiplyScalar(0.74 + 0.42 * Math.max(0, v.dot(normalArah))); { const r = Math.floor(i / (na + 1)) / nr, a = i % (na + 1) / na * 6.28319, h = Math.sin(a * 61 + r * 70) * Math.sin(a * 37 - r * 90 + 2) + 0.6 * Math.sin(a * 140 + r * 33); c.multiplyScalar(1 + 0.05 * h); } c.lerp(KABUT, 0.34 + 0.5 * (1 - halus(t, 0, 0.45))); w.push(c.r, c.g, c.b, halus(t, 0.01, 0.2)); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(w, 4)); // kaki gunung memudar ke kabut
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, transparent: true }); gunungMat.push(m); m.userData.merapi = k > 5; const o = new THREE.Mesh(g, m); o.renderOrder = -1; merapi.add(o);
}
const merapi = new THREE.Group(); adegan.add(merapi); // Sumbing dan Sindoro di Temanggung, Merapi di utara Jogja
gunung(120, -690, 380, 165, 6.2);
// Siluet perbukitan di batas pandang, menutupi ujung tanah
const siluet = (() => { const n = 240, p = [], ix = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, h = 0.016 + 0.012 * Math.sin(a * 5 + 1) + 0.009 * Math.sin(a * 13 + 2) + 0.005 * Math.sin(a * 31) + 0.003 * Math.sin(a * 67 + 4); p.push(Math.cos(a), Math.max(0.004, h), Math.sin(a), Math.cos(a), -0.6, Math.sin(a)); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ fog: false, side: THREE.DoubleSide, uniforms: { warna: { value: new THREE.Color('#8b9aa0') }, kabut: { value: new THREE.Color() } }, vertexShader: 'varying float y;void main(){y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 warna,kabut;varying float y;void main(){gl_FragColor=vec4(mix(kabut,warna,smoothstep(-.014,.02,y)),1.);}' })); m.material.color = m.material.uniforms.warna.value; m.frustumCulled = false; m.renderOrder = -1; panggung.add(m); return m; })();
lapor(0.1, 'Memuat bahan');
const dataPohon = (await ambil('pohon.json'))[0], uRem = { value: 0.4 }, uDepan = { value: 0 }; let mobil = null;
const LAMPU = bahan('#fff1d6', 0.4, { emissive: '#ffb65e', emissiveIntensity: 0 }), kaca = bahan('#2c3f48', 0.08, { metalness: 0.5, emissive: '#ffb765', emissiveIntensity: 0 }), angin = { value: 0 };
const BAN = bahan('#1b1b1d', 0.85), KROM = bahan('#aeb3b6', 0.25, { metalness: 0.9 }), KACAM = bahan('#10171b', 0.06, { metalness: 0.6 }), REM = bahan('#7d1512', 0.4, { emissive: '#ff2a18', emissiveIntensity: 0 }), LAMPUM = bahan('#eef3f5', 0.08, { emissive: '#fff3d8', emissiveIntensity: 0.25 });
siapkanFoto(); await gambarSiap; GENTENG.color.multiply(new THREE.Color(0.86, 0.95, 1.02));
const tetap = new Set([PAVING, GENTENG, LAMPU, kaca, BAN, KROM, KACAM, REM, LAMPUM]), D = { THREE, mesin, adegan: panggung, kamera, surya, kubah, ARAH, T, LAMPU, REM, LAMPUM, kaca, merapi, siluet, gunungMat, angin, bahan, DASAR };
let isiLama = null;
D.bangun = async (kota, lapor = () => {}) => {
if (isiLama) { D.ringan?.udara.buang(); panggung.remove(isiLama); isiLama.traverse(o => { if (!mobil?.geo.has(o.geometry)) o.geometry?.dispose(); o.dispose?.(); for (const m of [o.material, o.customDepthMaterial].flat()) if (m && !tetap.has(m) && !mobil?.semua.includes(m)) { for (const n of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) m[n]?.dispose(); m.dispose(); } // tekstur bersama aman: diunggah ulang saat dipakai lagi
 }); isiLama = null; }
const adegan = isiLama = new THREE.Group(), [CX, CZ] = kota.pusat, ada = (x, z, r) => kota.blok.some(b => x - CX > b[0] - r && x - CX < b[1] + r && z - CZ > b[2] - r && z - CZ < b[3] + r); benih = 42;
const adaKos = ada(-2352, -4513, 0), adaKampus = ada(-2159, -4712, 20), adaKT = ada(-2571, -4342, 0);
bumi = D.bumi = await siapkanTanah(kota, { hp }); D.datum = 0; bumi.puncak = kota.titik.filter((_, i) => kota.alam?.[i] === 'Gunung' && !bumi.datar); siluet.visible = merapi.visible = bumi.datar; const tebing = bumi.datar ? [] : siapkanTebing(kota, bumi, ARAH); lapangkanTebing(kota, tebing, LUBANG); bersihkanPantai(kota, bumi);
lapor(0.1, 'Menyusun rumah dan jalan'); await jeda();
const kotak = [], bulat = [], tembok = [];

const statis = new THREE.Group(); adegan.add(statis);
const lampu = [];
const J = new Jogja(kota.data, { DASAR, adegan, T, GENTENG, PAVING, LAMPU, kaca, sentuh, bumi }); { const jauhDari = l => { for (let i = l.length; i--;) if (kota.titik.some(([x, z]) => Math.hypot(l[i][0] - x, l[i][1] - z) < 42)) l.splice(i, 1); }; D.lapangkan = () => { jauhDari(J.pisangH); jauhDari(J.kelapa); }; } J.lantai = []; J.layar = []; J.bebasTiang = [[-2345.6 - CX, -4515.9 - CZ]];
// Model kos, kampus, dan kontrakan digambar di koordinat lama, lalu dipindah ke kawasan ini (posisi kos dan kontrakan sengaja bukan yang asli): titik (cx, cz) jatuh di (nx, nz)
function pindahkan(cx, cz, nx, nz, putar, skala = 1, denahAsli = true) {
  const co = Math.cos(putar), si = Math.sin(putar), ke = (x, z) => { const a = (x - cx) * skala, b = (z - cz) * skala; return [nx + a * co + b * si, nz - a * si + b * co]; }, dari = (x, z) => { const a = x - nx, b = z - nz; return [cx + (a * co - b * si) / skala, cz + (a * si + b * co) / skala]; };
  const wadah = new THREE.Group(); wadah.matrixAutoUpdate = false; wadah.matrix.makeTranslation(nx, DASAR, nz).multiply(new THREE.Matrix4().makeRotationY(putar)).multiply(new THREE.Matrix4().makeScale(skala, skala, skala)).multiply(new THREE.Matrix4().makeTranslation(-cx, -DASAR, -cz)); statis.add(wadah);
  const segi = ([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]].map(([x, z]) => ke(x, z)), kotakAABB = k => { const p = segi(k), x = p.map(q => q[0]), z = p.map(q => q[1]); return [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)]; };
  return { ke, dari, putar, wadah, kotak: { push: (...l) => l.forEach(k => denahAsli ? J.tambahPoligon(segi(k), 0.4) : kotak.push(kotakAABB(k))) }, tembok: { push: (...l) => l.forEach(k => denahAsli ? J.layar.push({ p: segi(k), tinggi: k[4] * skala }) : tembok.push([...kotakAABB(k), k[4]])) }, bulat: { push: (...l) => l.forEach(([x, z, t]) => bulat.push([...ke(x, z), t * skala])) }, lampu: { push: (...l) => l.forEach(([x, y, z]) => { const [a, b] = ke(x, z); lampu.push([a, DASAR + (y - DASAR) * skala, b]); }) },
    semak: { push: (...l) => l.forEach(([x, y, z, t]) => { const [a, b] = ke(x, z); semak.push([a, DASAR + (y - DASAR) * skala, b, t * skala]); }) }, bendera: (x, z, w, t, d) => pasangBendera(x, z, w, t, d, wadah, ke), lantaiPaving: (a, b, c, d, m, y) => { pasangLantai(a, b, c, d, m, y, wadah); if (denahAsli) J.lantai.push(segi([a, b, c, d])); else keras.push(kotakAABB([a, b, c, d])); } };
}
const diKos = pindahkan(153.4, 7.5, -2351.77 - CX, -4512.92 - CZ, Math.PI), diKampus = pindahkan(240, 11.2, -2158.97 - CX, -4719.92 - CZ, -0.1414, 1.15), diKT = pindahkan(187, -21.2, -2575.57 - CX, -4341.92 - CZ, Math.PI * 1.5);
const RS = new Rakit(), kayu = pbr('#8a5733', T.kayu), krem = pbr('#ded8c6', T.beton), batu = pbr('#c9c5ba', T.batako), bambu = bahan('#b79a5b', 0.6), putihCat = pbr('#f4f1ea', T.plester);
const besi = bahan('#7f8584', 0.5, { metalness: 0.5 }), beton2 = pbr('#cbc5b8', T.beton), lantaiPark = (x, z) => tinggi(x, z) + 0.03;
const B2 = (l, t, d) => new THREE.BoxGeometry(l, t, d);
const semak = []; // titik tanaman perdu, dibuat dengan instancing di bagian Tanaman
const keras = []; // area berlantai: tidak ditumbuhi rumput
const atapGeo = [];
// Bidang atap: UV mengikuti arah kemiringan supaya baris genteng selalu rebah ke bawah
// Genteng bubungan di sepanjang pertemuan bidang atap
const BUBUNG = pbr('#a85a40', T.beton);
function bubung(g, a, b, tebal = 0.085) { const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), d = v.clone().sub(u), l = d.length(); if (l < 0.05) return; const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())), n = Math.max(2, Math.round(l / 0.42)); for (let i = 0; i < n; i++) { const p = u.clone().lerp(v, (i + 0.5) / n); RS.add(g, BUBUNG, new THREE.CylinderGeometry(tebal, tebal * 1.18, l / n * 1.06, 8), p.toArray(), [e.x, e.y, e.z]); } }
function atap(g, muka, daftar = atapGeo) {
  const pos = [], uv = [];
  for (const v of muka) { const [o, q, r] = v.map(t => new THREE.Vector3(...t)), nm = q.clone().sub(o).cross(r.clone().sub(o)).normalize(), t = new THREE.Vector3(nm.z, 0, -nm.x).normalize(), bt = nm.clone().cross(t);
    for (const k of [o, q, r]) { pos.push(k.x, k.y, k.z); uv.push(k.dot(t) / 1.5, -k.dot(bt) / 1.5); } }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ag.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ag.computeVertexNormals(); g.updateWorldMatrix(true, false); daftar.push(ag.applyMatrix4(g.matrixWorld));
}
// ---------- Kos di Jogja, dibuat dari foto jalan ----------
// Sumbu lokal: x menyusuri fasad (kiri ke kanan), z keluar ke arah gang.
const KOS = { x: GANG + 3.4, z: 0 };
const tanggaKos = (u, v) => { const [x, z] = diKos.dari(u, v), lx = z - KOS.z, lz = KOS.x - x; return lx > 6.45 && lx < 8.6 && lz > -0.3 && lz < 1.75 ? Math.ceil(jepit((1.75 - lz) / 0.29, 0, 6)) * 0.16 : 0; };
if (adaKos) { const { kotak, tembok, lampu, wadah } = diKos;
  const g = new THREE.Group(); g.position.set(KOS.x, DASAR, KOS.z); g.rotation.y = -Math.PI / 2; wadah.add(g);
  const B = (l, t, d) => new THREE.BoxGeometry(l, t, d), batako = pbr('#ffffff', T.batako), bata = pbr('#ffffff', T.bata), putih = pbr('#ffffff', T.plester), beton = pbr('#d8d0be', T.beton), merah = pbr('#ffffff', T.keramik), pintu = pbr('#7d3f26', T.kayu), gelap = bahan('#1c1a17', 0.95), lis = pbr('#b5543b', T.beton), hijauB = bahan('#4fc23a', 0.45, { metalness: 0.3 }), balok = pbr('#9a7148', T.kayu);
  // Dinding batako gelap di kiri, lalu bagian belakangnya
  const kosen = pbr('#6a4a30', T.kayu), betonT = pbr('#b3aa99', T.beton), nat = polos('#d9b9a4', 0.6);
  RS.add(g, betonT, B(6.1, 0.1, 0.34), [3, 5.24, -0.12]); RS.add(g, betonT, B(0.34, 0.1, 8), [0.12, 5.24, -4]); for (const x of [0.16, 3, 5.86]) RS.add(g, betonT, B(0.28, 5.24, 0.3), [x, 2.62, -0.13]); RS.add(g, betonT, B(6, 0.2, 0.28), [3, 2.75, -0.12]);
  // Sisi tangga putih berundak, nat dan bibir keramik
  for (let i = 0; i < 6; i++) { for (const x of [6.4, 8.64]) RS.add(g, putih, B(0.1, 0.16 * (i + 1) + 0.03, 0.3), [x, 0.08 * (i + 1) + 0.01, 1.6 - i * 0.29]); RS.add(g, nat, B(2.15, 0.014, 0.012), [7.52, 0.16 * (i + 1) - 0.012, 1.749 - i * 0.29]); }
  // Rangka beton lantai dua, jendela kosong berkusen kayu, dan bekas adukan
  for (const x of [4.42, 7.6, 10.78]) RS.add(g, betonT, B(0.28, 2.75, 0.3), [x, 5.45, -0.96]); RS.add(g, betonT, B(6.7, 0.24, 0.32), [7.6, 6.72, -0.96]); RS.add(g, betonT, B(0.28, 2.75, 0.28), [10.92, 5.45, -3.4]);
  RS.add(g, gelap, B(1.3, 1.25, 0.05), [5.9, 5.75, -0.885]); for (const x of [5.22, 5.9, 6.58]) RS.add(g, kosen, B(0.08, 1.38, 0.12), [x, 5.75, -0.86]); for (const y of [5.08, 6.42]) RS.add(g, kosen, B(1.46, 0.08, 0.12), [5.9, y, -0.86]);
  // Talang, pipa, meteran, lampu, keset, sandal, dan pot di depan pintu
  const pvc = polos('#c4c3bc', 0.5); RS.add(g, pvc, new THREE.CylinderGeometry(0.045, 0.045, 3.9, 10), [6.02, 1.95, 0.07]); RS.add(g, polos('#8d9296', 0.5), B(0.24, 0.36, 0.14), [6.2, 2.6, 0.16]); RS.add(g, polos('#5a3a34', 1), B(0.75, 0.02, 0.42), [7.5, 0.97, -0.02]);
  for (const [x, z, a, w] of [[6.75, 0.07, 0.2, '#2f5f9a'], [6.88, 0.09, 0.05, '#2f5f9a'], [8.2, 0.05, -0.3, '#2b2b2d'], [8.33, 0.06, -0.1, '#2b2b2d']]) RS.add(g, polos(w, 0.8), RB(0.085, 0.025, 0.24, 0.012), [x, 0.975, z], [0, a, 0]);
  { const d = J.daunPot(), md = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), tembikar = polos('#a4552f', 0.9); for (const [x, z, s] of [[5.7, 0.42, 1.15], [5.15, 0.36, 0.85], [9.2, 0.55, 1], [10.6, 0.5, 1.2], [12.2, 0.4, 0.9], [19.6, 0.45, 1.25], [18.9, 0.4, 0.95]]) { RS.add(g, tembikar, new THREE.CylinderGeometry(0.19 * s, 0.13 * s, 0.32 * s, 16), [x, 0.16 * s, z]); const m = new THREE.Mesh(d, md); m.position.set(x, 0, z); m.scale.setScalar(s * 1.1); m.rotation.y = x * 7; m.castShadow = true; g.add(m); } }
  RS.add(g, putih, B(9.1, 0.4, 0.1), [15.9, 0.2, 0.04]); RS.add(g, pvc, new THREE.CylinderGeometry(0.05, 0.05, 3.9, 10), [20.3, 1.95, 0.08]);
  RS.add(g, batako, B(6, 5.2, 0.24), [3, 2.6, -0.12]); RS.add(g, batako, B(0.24, 5.2, 8), [0.12, 2.6, -4]);
  // Pintu masuk di atas enam anak tangga merah
  for (let i = 0; i < 6; i++) RS.add(g, merah, B(2.15, 0.16 * (i + 1), 0.29), [7.52, 0.08 * (i + 1), 1.6 - i * 0.29]);
  RS.add(g, merah, B(2.6, 0.96, 0.5), [7.5, 0.48, -0.1]);
  RS.add(g, putih, B(0.42, 4, 0.5), [6.2, 2, -0.15]); RS.add(g, putih, B(0.42, 4, 0.5), [8.8, 2, -0.15]); RS.add(g, putih, B(2.3, 0.75, 0.3), [7.5, 3.6, -0.2]);
  for (let i = 0; i < 5; i++) RS.add(g, gelap, B(0.15, 0.19, 0.02), [6.72 + i * 0.39, 3.45, -0.045]);
  RS.add(g, gelap, B(2.2, 2.3, 0.05), [7.5, 2.1, -0.34]); for (let i = 0; i < 8; i++) RS.add(g, pintu, B(0.262, 2.26, 0.05), [6.54 + i * 0.274, 2.09, -0.3 + (i % 2) * 0.012]);
  for (const y of [1.25, 2.9]) RS.add(g, pintu, B(2.2, 0.09, 0.03), [7.5, y, -0.26]); RS.add(g, bahan('#c9c4b6', 0.3, { metalness: 0.8 }), B(0.03, 0.2, 0.05), [7.44, 2, -0.24]);
  RS.add(g, beton, B(4.3, 0.14, 1.5), [7.5, 4.05, 0.35]); RS.add(g, beton, B(4.3, 0.42, 0.1), [7.5, 4.25, 1.1]); for (const x of [5.4, 9.6]) RS.add(g, beton, B(0.1, 0.42, 1.5), [x, 4.25, 0.35]);
  RS.add(g, LAMPU, new THREE.SphereGeometry(0.09, 14, 10), [7.5, 3.88, 0.6]); lampu.push([KOS.x - 0.8, DASAR + 3.6, KOS.z + 7.5]);
  // Lantai dua bata yang belum diplester, dengan rangka atap kayu
  RS.add(g, putih, B(6, 4.1, 5.5), [8, 2.05, -3.25]); RS.add(g, bata, B(6.6, 2.6, 0.2), [7.6, 5.4, -5.9]); RS.add(g, beton, B(6.9, 0.18, 5.2), [7.6, 4.1, -3.45]); RS.add(g, bata, B(6.6, 2.6, 0.2), [7.6, 5.4, -1]); RS.add(g, bata, B(0.2, 2.6, 5), [4.3, 5.4, -3.5]); RS.add(g, bata, B(0.2, 2.6, 5), [10.9, 5.4, -3.5]); RS.add(g, beton, B(6.8, 0.22, 0.3), [7.6, 5.55, -0.98]);
  RS.add(g, gelap, B(1.7, 1, 0.06), [8.7, 6.2, -0.92]); for (let i = 0; i < 9; i++) RS.add(g, bambu, B(0.05, 1, 0.04), [7.95 + i * 0.19, 6.2, -0.87]);
  for (let i = 0; i < 6; i++) RS.add(g, balok, B(0.07, 0.12, 6.4), [4.4 + i * 1.28, 7.42, -3.1], [0.2, 0, 0]);
  atap(g, [[[3.8, 6.75, 0.3], [11.4, 6.75, 0.3], [11.4, 8.25, -6.4]], [[3.8, 6.75, 0.3], [11.4, 8.25, -6.4], [3.8, 8.25, -6.4]]]);
  // Pagar bawah dan spanduk
  RS.add(g, putih, B(1.9, 1.5, 0.2), [9.95, 0.75, 0.1]); for (let i = 0; i < 10; i++) RS.add(g, gelap, B(0.03, 1.9, 0.03), [9.1 + i * 0.19, 2.4, 0.1]); RS.add(g, gelap, B(1.8, 0.04, 0.04), [9.95, 3.25, 0.1]);
  const c = document.createElement('canvas'); c.width = 512; c.height = 704; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const lukis = () => { const k = c.getContext('2d'), q = k.createLinearGradient(0, 0, 0, 704); q.addColorStop(0, '#7cc3e6'); q.addColorStop(1, '#4c9ccc'); k.fillStyle = q; k.fillRect(0, 0, 512, 704); k.strokeStyle = '#17324a'; k.lineWidth = 16; k.lineJoin = 'round'; k.beginPath(); k.moveTo(130, 190); k.lineTo(220, 95); k.lineTo(290, 170); k.lineTo(340, 120); k.lineTo(400, 190); k.stroke(); k.fillStyle = '#17263a'; k.textAlign = 'center'; k.font = '600 92px Figtree, Arial, sans-serif'; k.fillText('TERIMA', 256, 350); k.fillText('KOS', 256, 450); k.font = '600 74px Figtree, Arial, sans-serif'; k.fillText('PUTRA', 256, 550); t.needsUpdate = true; };
  lukis(); document.fonts?.ready.then(lukis);
  const sp = new THREE.PlaneGeometry(1.62, 2.2, 14, 14), p = sp.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.03 * Math.sin(p.getX(i) * 5 + p.getY(i) * 2.4)); sp.computeVertexNormals();
  const m = new THREE.Mesh(sp, bahan('#ffffff', 0.55, { map: t, side: THREE.DoubleSide })); m.position.set(9.95, 2.15, 0.25); m.castShadow = true; g.add(m);
  RS.add(g, putih, B(0.55, 3.3, 0.5), [11.15, 1.65, 0]);
  // Bangunan putih beratap miring dengan lis merah bata
  const bentuk = new THREE.Shape([[11.4, 0], [20.4, 0], [20.4, 4.5], [18, 5.6], [11.4, 3.5]].map(v => new THREE.Vector2(...v)));
  RS.add(g, putih, new THREE.ExtrudeGeometry(bentuk, { depth: 6.4, bevelEnabled: false }), [0, 0, -6.4]);
  RS.add(g, gelap, B(0.42, 0.17, 0.03), [14.9, 3.75, 0]); RS.add(g, putih, B(0.5, 0.05, 0.1), [14.9, 3.87, 0.03]);
  const a = [10.9, 3.42], b = [18, 5.7], d = [21, 4.32];
  atap(g, [[[...a, 0.55], [...b, 0.55], [...b, -6.8]], [[...a, 0.55], [...b, -6.8], [...a, -6.8]], [[...b, 0.55], [...d, 0.55], [...d, -6.8]], [[...b, 0.55], [...d, -6.8], [...b, -6.8]]]);
  for (const [u, v] of [[a, b], [b, d]]) { const l = Math.hypot(v[0] - u[0], v[1] - u[1]); RS.add(g, lis, B(l, 0.26, 0.09), [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2 - 0.12, 0.52], [0, 0, Math.atan2(v[1] - u[1], v[0] - u[0])]); }
  // Lorong samping dengan gerbang hijau dan tembok kebun
  RS.add(g, PAVING, B(3.6, 0.06, 7.4), [22.3, 0.01, -3.7]); RS.add(g, putih, B(0.2, 2.1, 7.4), [24.2, 1.05, -3.7]);
  RS.add(g, hijauB, B(1.7, 1.75, 0.06), [23.2, 0.95, -5.4]); for (let i = 0; i < 8; i++) RS.add(g, hijauB, B(0.05, 1.95, 0.1), [22.42 + i * 0.22, 1, -5.4]); RS.add(g, putih, B(3.8, 2.4, 0.2), [22.4, 1.2, -7.4]);
  const dunia = (x0, x1, z0, z1, h) => { const k = [KOS.x - z1, KOS.x - z0, KOS.z + x0, KOS.z + x1]; kotak.push(k); if (h) tembok.push([...k, h]); };
  dunia(0, 6.42, -8, 0, 5); dunia(6.4, 8.62, -6, -0.35, 6.5); dunia(8.6, 11.4, -6, 0.22, 6.5); dunia(11.4, 20.4, -6.4, 0, 4.6); dunia(24.1, 24.4, -7.4, 0, 2.1); dunia(20.4, 24.2, -7.6, -5.2, 2.4); dunia(6.2, 6.42, 0, 1.75); dunia(8.62, 8.85, 0, 1.75);
}
const gelapRoda = bahan("#232220", 0.8), pisangBungkus = bahan("#5f7a35", 0.7);
// Angkringan di mulut gang
if (adaKos) {
  const g = new THREE.Group(), x = -2342.77 - CX, z = -4503.92 - CZ; g.position.set(x, DASAR, z); g.rotation.y = -Math.PI / 2; statis.add(g); const B = (l, t, d) => new THREE.BoxGeometry(l, t, d), papan = pbr('#a06a3c', T.kayu), terpal = bahan('#d4601f', 0.6, { side: THREE.DoubleSide }), cerek = bahan('#b9bcbd', 0.25, { metalness: 0.9 });
  RS.add(g, papan, B(2.3, 0.9, 0.95), [0, 0.62, 0]); RS.add(g, papan, B(2.6, 0.05, 1.3), [0, 1.09, 0]); for (const s of [-1, 1]) { RS.add(g, gelapRoda, new THREE.TorusGeometry(0.3, 0.035, 8, 24), [s * 0.75, 0.33, 0.56]); for (const k of [-1, 1]) RS.add(g, bambu, new THREE.CylinderGeometry(0.03, 0.03, 2.5, 8), [s * 1.3, 1.25, k * 0.9]); }
  RS.add(g, terpal, B(3.1, 0.03, 1.4), [0, 2.62, 0.62], [0.22, 0, 0]); RS.add(g, terpal, B(3.1, 0.03, 1.4), [0, 2.62, -0.62], [-0.22, 0, 0]);
  for (let i = 0; i < 3; i++) { RS.add(g, cerek, new THREE.SphereGeometry(0.13, 16, 12), [-0.8 + i * 0.34, 1.25, -0.2]); RS.add(g, cerek, new THREE.CylinderGeometry(0.02, 0.03, 0.16, 8), [-0.8 + i * 0.34, 1.3, -0.02], [1, 0, 0]); }
  for (let i = 0; i < 14; i++) RS.add(g, i % 3 ? pisangBungkus : krem, new THREE.SphereGeometry(0.055, 8, 6), [0.25 + (i % 5) * 0.17, 1.15 + (i > 9 ? 0.05 : 0), -0.25 + Math.floor(i / 5) * 0.2], [0, i, 0], [1.3, 0.7, 0.9]);
  RS.add(g, papan, B(2.2, 0.05, 0.28), [0, 0.48, 1.35]); for (const s of [-1, 1]) RS.add(g, papan, B(0.06, 0.46, 0.24), [s * 0.95, 0.23, 1.35]);
  RS.add(g, LAMPU, new THREE.SphereGeometry(0.075, 14, 10), [0, 2.12, 0]); lampu.push([x, 1.9, z]); J.tambahPoligon([[x - 1.5, z - 1.35], [x + 0.7, z - 1.35], [x + 0.7, z + 1.35], [x - 1.5, z + 1.35]], 0.5);
}
// ---------- Alat bantu bangunan ----------
const kotakGeo = (l, t, d) => new THREE.BoxGeometry(l, t, d);
const atapGelap = [];
// Atap limasan: a, b = setengah lebar dan dalam, n = setengah panjang bubungan
function limasan(g, cx, cz, a, b, y, h, n, daftar) {
  const A = [cx - a, y, cz - b], B = [cx + a, y, cz - b], C = [cx + a, y, cz + b], D = [cx - a, y, cz + b], P = [cx - n, y + h, cz], Q = [cx + n, y + h, cz];
  atap(g, n > 0.01 ? [[A, P, B], [B, P, Q], [B, Q, C], [C, Q, P], [C, P, D], [D, P, A]] : [[A, P, B], [B, P, C], [C, P, D], [D, P, A]], daftar);
  for (const [u, v] of [[A, P], [B, Q], [C, Q], [D, P], [P, Q]]) bubung(g, u, v, a > 7 ? 0.15 : 0.1);
}
// Tulisan polos di bidang, menghadap arah z negatif
function tulisan(induk, teks, l, t, x, y, z, warna, putar = Math.PI, nyala = 0) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * t / l); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const lukis = () => { const k = c.getContext('2d'); k.clearRect(0, 0, c.width, c.height); k.fillStyle = '#fff'; k.textAlign = 'center'; k.textBaseline = 'middle'; let u = c.height * 0.8; do { k.font = `600 ${u}px Figtree, Arial, sans-serif`; u *= 0.95; } while (k.measureText(teks).width > c.width * 0.97); k.fillText(teks, c.width / 2, c.height / 2); tx.needsUpdate = true; };
  lukis(); document.fonts?.ready.then(lukis);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(l, t), bahan(warna, 0.45, { map: tx, alphaTest: 0.4, emissive: warna, emissiveIntensity: nyala })); m.position.set(x, y, z); m.rotation.y = putar; induk.add(m); return m;
}
const benderaMat = new Map();
function pasangBendera(x, z, warna, tinggiTiang, dwi, induk, ke) {
  const y = DASAR; RS.add(induk, bahan('#e8eae8', 0.35, { metalness: 0.4 }), new THREE.CylinderGeometry(0.035, 0.06, tinggiTiang, 10), [x, y + tinggiTiang / 2, z]); bulat.push([...ke(x, z), 0.12]);
  const g = new THREE.PlaneGeometry(1.7, 1.1, 14, 8).translate(0.88, 0, 0), p = g.attributes.position, w = [], a = new THREE.Color(warna), b = new THREE.Color(dwi ? '#f7f6f2' : warna); for (let i = 0; i < p.count; i++) { const c = p.getY(i) > 0.001 ? a : b; w.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(w, 3));
  if (!benderaMat.has('m')) { const m = bahan('#ffffff', 0.75, { vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.angin = angin; s.vertexShader = 'uniform float angin;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat k=position.x;float f=modelMatrix[3].x;transformed.z+=sin(k*4.2-angin*4.6+f)*.13*k;transformed.y-=k*k*.13+sin(k*3.-angin*3.8+f)*.05*k;'); }; benderaMat.set('m', m); }
  const m = new THREE.Mesh(g, benderaMat.get('m')); m.position.set(x, y + tinggiTiang - 0.65, z); m.rotation.y = 0.35; m.castShadow = true; induk.add(m);
}
function pasangLantai(x0, x1, z0, z1, mat = PAVING, y = 0.052, induk = adegan) { const g = uvMeter(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2)), m = new THREE.Mesh(g, mat); m.position.y = DASAR + y; m.receiveShadow = true; induk.add(m); }

// ---------- Kampus UTY, dibuat dari foto jalan ----------
const KX = 240;
if (adaKampus) { const { kotak, tembok, bulat, semak, lampu, bendera, lantaiPaving, wadah } = diKampus;
  const g = new THREE.Group(); g.position.set(KX, DASAR, 0); wadah.add(g); const B = kotakGeo;
  const putih = pbr('#f3f1ec', T.plester), hitam = pbr('#3b4049', T.beton), batuH = pbr('#8b93a2', T.batako), abuM = pbr('#c9c7c2', T.beton), rangka = bahan('#f7f7f4', 0.5), gelap = bahan('#17181a', 0.7), besiH = bahan('#1a1b1d', 0.45, { metalness: 0.5 });
  const jendela = (x, y, z, l, t, kol) => { RS.add(g, kaca, B(l, t, 0.08), [x, y, z]); for (let i = 0; i <= kol; i++) RS.add(g, rangka, B(0.09, t, 0.16), [x - l / 2 + l * i / kol, y, z - 0.04]); for (const k of [-0.5, 0.12, 0.5]) RS.add(g, rangka, B(l + 0.09, 0.09, 0.16), [x, y + t * k, z - 0.04]); };
  // Gedung tengah: lantai dasar batu hitam, dua lantai putih, atap limasan bertingkat
  RS.add(g, hitam, B(24, 4.6, 14), [0, 2.3, 24]); RS.add(g, putih, B(23, 7.6, 13.4), [0, 8.4, 24.2]);
  for (const [y, l, t, d] of [[4.7, 24.6, 0.35, 0.7], [12.2, 24.8, 0.4, 1.3], [12.75, 25.6, 0.5, 1.8]]) RS.add(g, y > 12 ? putih : abuM, B(l, t, 14 + d), [0, y, 24 - d / 2 + 0.35]);
  for (const s of [-1, 1]) {
    RS.add(g, putih, B(6.6, 7.4, 1.2), [s * 7.9, 8.4, 17]); for (const y of [6.7, 9.8]) for (let i = 0; i < 4; i++) jendela(s * (5.6 + i * 1.52), y, 16.36, 1.1, 2.4, 2);
    for (let i = 0; i < 5; i++) RS.add(g, putih, B(0.3, 6.6, 0.4), [s * (4.85 + i * 1.52), 8.3, 16.25]); RS.add(g, putih, B(7, 0.45, 1.5), [s * 7.9, 11.6, 16.9]);
    jendela(s * 7.6, 2.4, 16.94, 5, 2.5, 5); for (const x of [4.6, 10.8]) RS.add(g, batuH, B(0.8, 4.6, 0.9), [s * x, 2.3, 16.7]);
  }
  jendela(0, 7.2, 17.4, 7.4, 2.8, 8); jendela(0, 10.1, 17.4, 7.4, 1.2, 8); for (let i = 0; i < 11; i++) RS.add(g, gelap, B(0.36, 0.36, 0.05), [-3.5 + i * 0.7, 11.3, 17.46]);
  limasan(g, 0, 24, 9.4, 7.6, 12.9, 6.4, 1.6, atapGelap); RS.add(g, besi, new THREE.CylinderGeometry(0.03, 0.05, 3.4, 8), [0, 20.6, 24]);
  // Serambi masuk
  RS.add(g, hitam, B(9.6, 1.1, 5.6), [0, 4.3, 14]); RS.add(g, abuM, B(10, 0.16, 6), [0, 4.92, 14]); for (const x of [-4.3, -2.2, 2.2, 4.3]) { RS.add(g, batuH, B(0.7, 3.8, 0.7), [x, 1.9, 11.7]); kotak.push([KX + x - 0.38, KX + x + 0.38, 11.3, 12.1]); }
  limasan(g, 0, 14.2, 4.6, 3.4, 5, 2.9, 0.9, atapGelap); jendela(0, 1.95, 16.9, 3.6, 3.1, 4); RS.add(g, LAMPU, B(6, 0.05, 0.3), [0, 3.72, 14]); lampu.push([KX, 3.2, 13.4]);
  tulisan(g, 'UTY', 3, 0.95, 0, 4.32, 11.17, '#e2571e', Math.PI, 0.35);
  // Sayap kiri dan kanan dengan selasar panjang, lalu paviliun di ujung
  for (const s of [-1, 1]) {
    RS.add(g, hitam, B(18, 3.8, 9), [s * 21, 1.9, 25.5]); RS.add(g, putih, B(18, 6.8, 8), [s * 21, 7.2, 26]);
    for (const y of [3.9, 7.3, 10.7]) RS.add(g, putih, B(18.4, 0.35, 10.6), [s * 21, y, 25]); for (const y of [4.55, 7.95]) RS.add(g, putih, B(18.2, 0.95, 0.18), [s * 21, y, 19.9]);
    for (let i = 0; i < 7; i++) { const x = s * (12.6 + i * 2.8); RS.add(g, putih, B(0.4, 6.8, 0.4), [x, 7.3, 20]); RS.add(g, batuH, B(0.55, 3.8, 0.55), [x, 1.9, 20.3]); if (i < 6) { for (const y of [6, 9.3]) jendela(x + s * 1.4, y, 21.95, 2, 1.9, 3); jendela(x + s * 1.4, 2, 20.95, 2, 2, 3); } }
    limasan(g, s * 21, 25, 10, 6.2, 10.9, 3.9, 6, atapGelap);
    RS.add(g, hitam, B(8, 3.8, 11), [s * 33.6, 1.9, 23.5]); RS.add(g, putih, B(7.6, 7.4, 10.6), [s * 33.6, 7.5, 23.5]); RS.add(g, putih, B(8.8, 0.45, 12), [s * 33.6, 11.3, 23.5]); for (const y of [5.9, 9.2]) for (const x of [-1.8, 1.8]) jendela(s * 33.6 + x, y, 18.16, 2.2, 2, 3); jendela(s * 33.6, 2, 17.96, 4.4, 2, 5);
    limasan(g, s * 33.6, 23.5, 5, 6.6, 11.5, 4.4, 0.6, atapGelap);
  }
  kotak.push([KX - 37.8, KX + 37.8, 16.6, 31]); tembok.push([KX - 12.5, KX + 12.5, 16.4, 31, 13], [KX - 37.8, KX + 37.8, 18, 31, 11.5], [KX - 5, KX + 5, 11.2, 16.6, 5]);
  // Halaman depan: trotoar, jalan masuk, pagar besi, pilar batu dengan bola dunia
  lantaiPaving(KX - 38, KX + 38, -13.4, -10.1); lantaiPaving(KX - 5, KX + 5, -19.6, 16.8); lantaiPaving(KX - 37, KX - 5, 9.5, 15.5); lantaiPaving(KX + 5, KX + 37, 9.5, 15.5);
  const pilar = (x, bola) => { RS.add(g, batuH, B(1.5, 2.5, 1.5), [x, 1.25, -9.6]); RS.add(g, hitam, B(1.75, 0.16, 1.75), [x, 2.58, -9.6]); kotak.push([KX + x - 0.75, KX + x + 0.75, -10.35, -8.85]); if (bola) { RS.add(g, hitam, new THREE.CylinderGeometry(0.28, 0.45, 0.4, 16), [x, 2.86, -9.6]); RS.add(g, hitam, new THREE.SphereGeometry(0.62, 28, 20), [x, 3.6, -9.6]); for (let i = 0; i < 3; i++) RS.add(g, batuH, new THREE.TorusGeometry(0.63, 0.018, 6, 32), [x, 3.6, -9.6], [0, i * 1.05, 0]); RS.add(g, batuH, new THREE.TorusGeometry(0.63, 0.022, 6, 32), [x, 3.6, -9.6], [Math.PI / 2, 0, 0]); } };
  pilar(5.8, true); pilar(-5.8, true); pilar(36.5, false); pilar(-36.5, false);
  RS.add(g, abuM, B(29.2, 0.55, 0.4), [21.2, 0.27, -9.6]); for (let i = 0; i < 122; i++) RS.add(g, besiH, B(0.035, 1.5, 0.035), [6.8 + i * 0.24, 1.25, -9.6]); for (const y of [0.75, 1.2, 1.95]) RS.add(g, besiH, B(29.2, 0.05, 0.05), [21.2, y, -9.6]);
  kotak.push([KX + 6.5, KX + 36, -9.85, -9.35]);
  // Dinding nama yang melengkung dengan bak tanaman
  const N = 14; for (let i = 0; i < N; i++) { const f = (i + 0.5) / N, x = -7 - f * 28.6, z = -9.6 + Math.sin(f * Math.PI) * 1.5, r = -Math.cos(f * Math.PI) * 1.5 * Math.PI / 28.6; RS.add(g, batuH, B(2.12, 1.75, 0.35), [x, 0.87, z], [0, -r, 0]); RS.add(g, hitam, B(2.14, 0.12, 0.55), [x, 1.8, z], [0, -r, 0]); RS.add(g, batuH, B(2.12, 0.5, 0.2), [x, 0.25, z - 1.7], [0, -r, 0]); RS.add(g, pbr('#6b4e34', T.rumput), B(2.12, 0.42, 1.5), [x, 0.2, z - 0.9], [0, -r, 0]); semak.push([KX + x + 0.4, DASAR + 0.4, z - 0.8, 0.3 + (i % 3) * 0.06], [KX + x - 0.6, DASAR + 0.4, z - 1.15, 0.26]); }
  { const m = tulisan(g, 'UNIVERSITAS TEKNOLOGI YOGYAKARTA', 19, 0.68, -21.3, 1.32, 0, '#e4e2dc'), q = new THREE.PlaneGeometry(19, 0.68, 48, 1), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 9.6 - Math.sin((14.3 + p.getX(i)) / 28.6 * Math.PI) * 1.5 + 0.24); q.computeVertexNormals(); m.geometry = q; }
  kotak.push([KX - 36, KX - 6.5, -11.4, -7.9]);
  ['#e9e7e0', '#2f6bb3', '#e9e7e0', '#c8372d', '#dcdad2', '#2f6bb3', '#e08a2e', '#2f6bb3'].forEach((w, i) => bendera(KX - 9 - i * 3.6, -6, w, 8.5)); bendera(KX + 13, 2, '#c81e28', 10, true);
  for (let i = 0; i < 22; i++) { semak.push([KX + 7.4 + i * 1.32, DASAR + 0.05, -8.6, 0.42]); if (i < 20) { semak.push([KX + 7 + i * 1.5, DASAR, 8.6, 0.4], [KX - 7 - i * 1.5, DASAR, 8.6, 0.4]); } } for (const s of [-1, 1]) for (let i = 0; i < 7; i++) semak.push([KX + s * 5.9, DASAR, -6 + i * 2, 0.38]);
}

// ---------- Rumah kontrakan, dibuat dari foto jalan ----------
// Sumbu lokal seperti rumah lain: depan = z negatif. Rumah diputar menghadap jalan, jadi x lokal terbalik.
const KT = { x: 187, z: -24 };
const lantaiKontrakan = (u, v) => { const [x, z] = diKT.dari(u, v); return Math.abs(x - KT.x) < 4.6 && z > KT.z && z < KT.z + 2.3 ? 0.3 : 0; };
if (adaKT) { const { kotak, tembok, bulat, semak, lampu, bendera, lantaiPaving, wadah } = diKT;
  const g = new THREE.Group(); g.position.set(KT.x, DASAR, KT.z); g.rotation.y = Math.PI; wadah.add(g); const B = kotakGeo;
  const krem2 = pbr('#f3e4bd', T.plester), marun = pbr('#5a231c', T.kayu), lisM = pbr('#8a3328', T.kayu), kulitH = bahan('#211f20', 0.42), ubinP = pbr('#fbf9f4', T.ubin), kacaT = J.kacaRumah(), putihL = pbr('#efece4', T.beton), rotan = pbr('#8d5a32', T.kayu), pagar = bahan('#b9bbb9', 0.4, { metalness: 0.6 }), tiang = pbr('#eadfc4', T.plester);
  RS.add(g, krem2, B(9, 3.1, 7), [0, 1.75, 3.5]); RS.add(g, ubinP, B(9.2, 0.3, 2.3), [0, 0.15, -1.15]); RS.add(g, batu, B(9.3, 0.24, 7.2), [0, 0.12, 3.5]);
  const teralis = (x, l, t, y) => { RS.add(g, marun, B(l + 0.24, t + 0.24, 0.1), [x, y, -0.03]); { const q = new THREE.Mesh(new THREE.PlaneGeometry(l, t), kacaT.clone()); q.material.onBeforeCompile = () => {}; q.material.map = kacaT.map.clone(); q.material.map.repeat.set(0.25, 1); q.material.map.offset.set(x > 0 ? 0 : 0.75, 0); q.material.emissiveMap = q.material.map; q.position.set(x, y, -0.085); q.rotation.y = Math.PI; g.add(q); (J.kacaLain ??= []).push(q.material); } const n = Math.round(l / 0.48); for (let i = 0; i <= n; i++) RS.add(g, marun, B(0.07, t, 0.1), [x - l / 2 + l * i / n, y, -0.1]); for (let i = 1; i < 5; i++) RS.add(g, marun, B(l, 0.035, 0.05), [x, y - t / 2 + t * i / 5, -0.12]); };
  teralis(2.1, 1.9, 1.85, 1.75); teralis(-1.75, 1.4, 1.85, 1.75); RS.add(g, marun, B(0.98, 2.3, 0.1), [0.1, 1.45, -0.03]); for (const y of [0.95, 1.95]) RS.add(g, marun, B(0.62, 0.78, 0.05), [0.1, y, -0.1]); RS.add(g, pagar, B(0.03, 0.14, 0.05), [0.48, 1.4, -0.12]);
  for (const x of [4.35, 0, -4.35]) { RS.add(g, tiang, B(0.26, 2.6, 0.26), [x, 1.6, -2.1]); RS.add(g, tiang, B(0.42, 0.14, 0.42), [x, 2.78, -2.1]); RS.add(g, tiang, B(0.36, 0.2, 0.36), [x, 0.4, -2.1]); bulat.push([KT.x - x, KT.z + 2.1, 0.17]); }
  // Lis merah lebar mengelilingi tepi atap
  RS.add(g, lisM, B(10.6, 0.72, 0.14), [0, 3.1, -2.95]); for (const s of [-1, 1]) RS.add(g, lisM, B(0.14, 0.72, 10.6), [s * 5.25, 3.1, 2.35]); RS.add(g, lisM, B(10.6, 0.72, 0.14), [0, 3.1, 7.6]); RS.add(g, putihL, B(10.4, 0.06, 3.1), [0, 2.95, -1.45]);
  limasan(g, 0, 2.35, 5.5, 5.5, 3.42, 2.35, 1.3, atapGelap); RS.add(g, lisM, B(2.8, 0.16, 0.24), [0, 5.76, 2.35]);
  // Sofa kulit hitam empat dudukan, kursi rotan, dan sofa tunggal
  const sofa = (x, n) => sofaKulit(RS, g, kulitH, marun, x, 0.3, -0.62, n);
  sofa(2.65, 4); sofa(-1.9, 1); const sofaKotak = (a, b) => kotak.push([KT.x - b, KT.x - a, KT.z, KT.z + 1.02]); sofaKotak(1.25, 4.05); sofaKotak(-2.4, -1.4);
  kursiUkir(RS, g, rotan, pbr('#c49a62', T.kain), 0.92, 0.3, -0.62);
  // Talang patah di pojok, tiang dengan alur, bangku putih dan tumpukan seng di samping rumah
  const pvc2 = polos('#d3d0c4', 0.55); RS.add(g, pvc2, new THREE.CylinderGeometry(0.05, 0.05, 2.5, 10), [4.62, 1.5, -2.2]); RS.add(g, pvc2, new THREE.CylinderGeometry(0.05, 0.05, 0.4, 10), [4.62, 2.78, -2.02], [0.9, 0, 0]);
  RS.add(g, putihL, B(0.62, 0.62, 1.5), [5.05, 0.31, 0.3]); RS.add(g, putihL, B(0.74, 0.09, 1.64), [5.05, 0.66, 0.3]); for (let i = 0; i < 4; i++) RS.add(g, polos('#3a3b3b', 0.7, { metalness: 0.3 }), B(0.7, 0.025, 1.7 - i * 0.1), [5.06, 0.72 + i * 0.03, 0.3], [0, i * 0.05 - 0.08, 0.02 * (i % 2)]); for (let i = 0; i < 5; i++) RS.add(g, kayu, B(0.13, 0.045, 2.6), [4.98 + (i % 3) * 0.15, 0.1 + (i > 2 ? 0.05 : 0), 2.9], [0, 0.03 * i, 0]);
  // Hiasan dinding, plat nomor rumah, keset, sandal, jam makan kucing
  RS.add(g, marun, B(0.22, 0.4, 0.04), [0.98, 1.95, -0.03]); RS.add(g, polos('#3f8f7a', 0.5), B(0.24, 0.14, 0.02), [0.72, 2.05, -0.02]); RS.add(g, polos('#6b3f34', 1), B(0.7, 0.02, 0.42), [0.1, 0.31, -0.4]);
  for (const [x, z, a, w] of [[-0.25, -0.85, 0.2, '#2b2b2d'], [-0.12, -0.83, 0.05, '#2b2b2d'], [0.4, -1.0, -0.4, '#a33a2c'], [0.53, -0.96, -0.2, '#a33a2c'], [0.05, -1.15, 0.6, '#3a6a9a'], [0.17, -1.1, 0.5, '#3a6a9a']]) RS.add(g, polos(w, 0.8), RB(0.09, 0.026, 0.25, 0.012), [x, 0.313, z], [0, a, 0]);
  // Taman kecil: tanaman daun lebar, ban bekas, dan pecahan paving
  { const d = J.daunPot(), md = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }); [[4.1, -2.75, 2.1], [3.5, -2.95, 1.7], [2.95, -2.7, 1.9], [2.3, -2.85, 1.5], [3.8, -3.3, 1.3], [1.7, -2.7, 1.2], [4.75, -3.1, 1.6], [-4.7, -2.8, 1.5]].forEach(([x, z, s], i) => { const m = new THREE.Mesh(d, md); m.position.set(x, -0.28 * s + 0.02, z); m.scale.set(s, s * (0.9 + (i % 3) * 0.12), s); m.rotation.y = i * 1.7; m.castShadow = m.receiveShadow = true; g.add(m); }); }
  RS.add(g, gelapRoda, new THREE.TorusGeometry(0.27, 0.09, 12, 28), [2.55, 0.09, -3.35], [Math.PI / 2, 0, 0]); for (let i = 0; i < 9; i++) RS.add(g, batu, RB(0.3 + (i % 3) * 0.08, 0.06, 0.24, 0.02), [0.9 - (i % 5) * 0.42, 0.02, -2.75 - (i > 4 ? 0.42 : 0) - (i % 2) * 0.1], [0, i * 0.7, 0]);
  pohonKering(RS, g, pbr('#a8927a', T.kayu), 5.5, -3.0); bulat.push([KT.x - 5.5, KT.z + 3.0, 0.16]);
  for (let i = 0; i < 15; i++) RS.add(g, pagar, B(0.02, 0.95, 0.045), [-4.35, 0.85, -0.15 - i * 0.13]); for (const y of [0.45, 1.32]) RS.add(g, pagar, B(0.05, 0.05, 1.95), [-4.35, y, -1.08]);
  RS.add(g, LAMPU, new THREE.SphereGeometry(0.08, 14, 10), [0, 2.82, -1.3]); lampu.push([KT.x, 2.2, KT.z + 1.4]);
  const c = [KT.x - 4.6, KT.x + 4.6, KT.z - 7.1, KT.z]; kotak.push(c); tembok.push([KT.x - 5.3, KT.x + 5.3, KT.z - 7.7, KT.z + 0.1, 4.2]); kotak.push([KT.x + 4.25, KT.x + 4.45, KT.z, KT.z + 2.1]);
  J.lantai.push([[KT.x - 4.6, KT.z], [KT.x + 4.6, KT.z], [KT.x + 4.6, KT.z + 2.6], [KT.x - 4.6, KT.z + 2.6]].map(p => diKT.ke(...p))); // gang dan jalannya sudah ada di peta
  for (const [x, z, s] of [[-5.6, -23.1, 0.5], [5.7, -22.8, 0.55], [5.4, -21.3, 0.42]]) semak.push([KT.x + x, DASAR, z, s]);
  bendera(KT.x + 1.9, -21.2, '#c81e28', 4.6, true);
}
J.namai = kota.papan; J.tempat = kota.titik.map(([x, z], i) => ({ x, z, alam: kota.alam?.[i], jenis: kota.jenis?.[i] })); if (kota.bandara?.length) J.larang = kota.diBandara; J.bangun({ lantai: J.lantai }); D.lapangkan(); lampu.push(...J.lampu); lapor(0.4, 'Menggambar kotanya'); await jeda();
const ringan = bangunRingan(kota, { DASAR, T, nyata, hp, induk: adegan, bumi, rupa: bumi.rupa }); bangunCandi(kota, { DASAR, nyata, T, induk: adegan, bumi, hp }); isiPantai(kota, { DASAR, induk: adegan, bumi, J, hp }); D.tebing = bangunTebing(tebing, { DASAR, nyata, T, induk: adegan, bumi, hp }); bulat.push(...J.bulat);
const pomRinci = kota.ikon.filter(i => i.id === 'spbu' && kota.titik.some(([x, z]) => Math.hypot(x - i.x, z - i.z) < 30)).slice(0, 3), ikon = bangunIkon({ ...kota, ikon: kota.ikon.filter(i => !pomRinci.includes(i)), diBlok: kota.diBlok }, { DASAR, nyata, GENTENG, LAMPU, kaca, induk: adegan }); lampu.push(...ikon.lampu);
D.spbu = pomRinci.map(i => { const m = new THREE.Matrix4().makeRotationY(i.putar).setPosition(i.x, DASAR, i.z), s = buatSpbu(adegan, m, { T, ringan: sentuh, nomor: String(i.ket || 'SPBU').slice(0, 16) }); lampu.push(...s.lampu); return s; });
for (const m of J.mukaU) { const s = buatMuka(adegan, m, { T, DASAR, ringan: sentuh, daun: J.daunPot(), GENTENG }); lampu.push(...s.lampu); D.spbu.push(s); } // muka usaha ikut menyala dan memantul seperti SPBU
const PUTIHJ = bahan('#e9e7df', 0.75), HITAMJ = bahan('#2a2b2d', 0.85), KUNINGJ = bahan('#d9a321', 0.6), trotoarM = pbr('#ded6c6', T.paving);
lapor(0.65, 'Memasang genteng'); await jeda();
RS.akar = statis; RS.gabung = 70; RS.jadi();
const cerita3D = []; // hiasan rapat yang hanya digambar saat dekat
const hiasDekat = (m, x, z, r = 85) => { m.userData.dekat = [x, z, r]; m.visible = false; cerita3D.push(m); if (!m.parent) adegan.add(m); return m; };
{ const [bx, bz] = diKT.ke(KT.x, KT.z - 3), [kx, kz] = diKos.ke(KOS.x + 3, KOS.z + 12);
  if (adaKT || adaKampus) hiasDekat(gentengNyata(atapGelap.map(geo => ({ geo })), (x, z) => Math.hypot(x - bx, z - bz) < 9, ['#7d6553', '#6b5647', '#8a6a55', '#74604f', '#5e5146'], 0.55), bx, bz);
  if (adaKos) hiasDekat(gentengNyata(atapGeo.map(geo => ({ geo })), (x, z) => Math.hypot(x - kx, z - kz) < 14, ['#b0644a', '#a35a42', '#bd7255', '#95543f', '#a8684f'], 0.4), kx, kz); }
if (atapGelap.length) { const m = new THREE.Mesh(mergeGeometries(atapGelap), GENTENG.clone()); m.material.color.set('#8f6a5a'); nyata(m.material, 'atap'); m.material.side = THREE.DoubleSide; m.castShadow = m.receiveShadow = true; adegan.add(m); }
if (atapGeo.length) { const m = new THREE.Mesh(mergeGeometries(atapGeo), nyata(GENTENG.clone(), 'atap')); m.material.side = THREE.DoubleSide; m.castShadow = m.receiveShadow = true; adegan.add(m); }

if (!bumi.datar) { ikutiTanah(adegan, bumi.h); for (const q of lampu) q[1] += bumi.h(q[0], q[2]); } lampu.push(...D.tebing.lampu);
lapor(0.75, 'Menanam pohon'); await jeda();
const boneka = new THREE.Object3D();
function sebar(geo, mat, titik, bayang = false) {
  const m = new THREE.InstancedMesh(geo, mat, titik.length), c = new THREE.Color();
  titik.forEach((t, i) => { boneka.position.set(t.x, t.y ?? tinggi(t.x, t.z), t.z); boneka.rotation.set(0, t.r ??= acak() * 6.28, 0); boneka.scale.setScalar(t.s ?? 1); boneka.updateMatrix(); m.setMatrixAt(i, boneka.matrix); const v = 0.82 + acak() * 0.32; m.setColorAt(i, c.setRGB(v, v, v * 0.94)); });
  m.castShadow = bayang; m.receiveShadow = true; m.computeBoundingSphere(); adegan.add(m); return m; // InstancedMesh: satu panggilan gambar untuk semua salinan
}
// Helai daun: warna gelap di pangkal, terang di ujung
function helai(jumlah, t, l, sebaran, gelap, terang) {
  const pos = [], nor = [], w = [], a = new THREE.Color(gelap), b = new THREE.Color(terang);
  for (let i = 0; i < jumlah; i++) { const f = i / jumlah * 6.28 + acak(), r = acak() * sebaran, x = Math.cos(f) * r, z = Math.sin(f) * r, h = t * (0.7 + acak() * 0.5), c = Math.cos(f + 1.57) * l, s = Math.sin(f + 1.57) * l, m = sebaran * 1.3 + h * 0.18;
    pos.push(x - c, 0, z - s, x + c, 0, z + s, x + Math.cos(f) * m, h, z + Math.sin(f) * m); for (let k = 0; k < 3; k++) nor.push(Math.cos(f) * 0.3, 0.95, Math.sin(f) * 0.3); w.push(a.r, a.g, a.b, a.r, a.g, a.b, b.r, b.g, b.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(w, 3)); return g;
}
const daunMat = lain => { const m = bahan('#ffffff', 0.85, { vertexColors: true, side: THREE.DoubleSide, ...lain });
  m.onBeforeCompile = s => { s.uniforms.angin = angin; s.vertexShader = 'uniform float angin;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat gy=max(position.y,0.);transformed.x+=sin(angin*1.6+instanceMatrix[3].x*.6+instanceMatrix[3].z*.4)*gy*gy*.05;\n#endif'); }; return m; };
const hijau = D.hijau = daunMat();
const bebas = (x, z) => J.dalam(x, z) && [0, 4].includes(J.kode(x, z)) && (bumi.datar || bumi.h(x, z) < 2300);

const SEL = 11, RAD = sentuh ? 2 : 4, ISI = sentuh ? 260 : 1150, petakRumput = [], antre = [];
{
  const kerikil = new THREE.DodecahedronGeometry(0.05, 0), geoR = helai(9, 0.2, 0.0075, 0.13, '#5d7a33', '#a9b95e');
  const bunga = (() => { const g = [], w = (q, c) => { const k = new THREE.Color(c); q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); q.setAttribute('color', new THREE.Float32BufferAttribute(Array(q.attributes.position.count).fill([k.r, k.g, k.b]).flat(), 3)); return q; };
    for (let i = 0; i < 3; i++) { const x = Math.cos(i * 2.1) * 0.07, z = Math.sin(i * 2.1) * 0.07, h = 0.16 + i * 0.05; g.push(w(new THREE.CylinderGeometry(0.004, 0.005, h, 4).translate(x, h / 2, z), '#5d7a33'), w(new THREE.SphereGeometry(0.012, 5, 3).translate(x, h, z), '#e8b53a')); for (let k = 0; k < 5; k++) g.push(w(new THREE.CircleGeometry(0.018, 5).rotateX(-Math.PI / 2 + 0.3).scale(1.2, 1, 0.8).rotateY(-k * 1.257).translate(x + Math.cos(k * 1.257) * 0.021, h, z + Math.sin(k * 1.257) * 0.021), '#fbf6ea')); }
    return mergeGeometries(g); })();
  const batuM = pbr('#a49d8e', T.beton);
  for (let i = 0; i < (RAD * 2 + 1) ** 2; i++) { const m = [[geoR, hijau, ISI], [bunga, hijau, 14], [kerikil, batuM, 16]].map(([g, b, n]) => { const x = new THREE.InstancedMesh(g, b, n); x.count = 0; x.receiveShadow = true; x.layers.set(1); x.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); x.boundingSphere = new THREE.Sphere(new THREE.Vector3(), SEL * 0.85); adegan.add(x); return x; }); petakRumput.push({ m, kunci: null }); }
}
kamera.layers.enable(1);
function isiSatu(p, i, j) {
  let b = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 0x5bd1e995; const r = () => { b = b + 0x6D2B79F5 | 0; let t = Math.imul(b ^ b >>> 15, b | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }, c = new THREE.Color();
  p.kunci = i + ',' + j; const subur = 0.45 + 0.55 * jepit(0.5 + ombak(i * 9, j * 9), 0, 1);
  p.m.forEach((m, n) => { let k = 0; const total = Math.floor(m.instanceMatrix.count * (n ? 0.4 + r() * 0.6 : subur) * R_.rumput);
    for (let q = 0; q < total; q++) { const x = (i + r()) * SEL, z = (j + r()) * SEL, s = 0.4 + r() * r() * 1.1, a = r() * 6.28, v = 0.8 + r() * 0.35; if (!bebas(x, z, 0)) continue;
      boneka.position.set(x, tinggi(x, z), z); boneka.rotation.set(0, a, 0); boneka.scale.setScalar(s * (n === 2 ? 0.5 + v : !n && J.kode(x, z) === 4 ? 1.9 : 1)); boneka.updateMatrix(); m.setMatrixAt(k, boneka.matrix); m.setColorAt(k++, c.setRGB(v, v, v * 0.93)); }
    m.userData.k = k; m.count = k; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; m.boundingSphere.center.set((i + 0.5) * SEL, tinggi((i + 0.5) * SEL, (j + 0.5) * SEL), (j + 0.5) * SEL); });
}
let selKini = '', jarang = '';
function isiPetak(f, semua) {
  const ci = Math.floor(f.x / SEL), cj = Math.floor(f.z / SEL), kini = ci + ',' + cj;
  if (kini !== selKini) { selKini = kini; const perlu = new Map(); for (let i = -RAD; i <= RAD; i++) for (let j = -RAD; j <= RAD; j++) perlu.set((ci + i) + ',' + (cj + j), [ci + i, cj + j, Math.hypot(i, j)]);
    const bebasP = petakRumput.filter(p => !(p.kunci && perlu.delete(p.kunci))); antre.length = 0; [...perlu.values()].sort((a, b) => a[2] - b[2]).forEach((v, n) => antre.push([bebasP[n], v[0], v[1]])); }
  for (let n = semua ? antre.length : 2; n-- > 0 && antre.length;) isiSatu(...antre.shift());
  if (jarang !== kini && !antre.length) { jarang = kini; for (const p of petakRumput) if (p.kunci) { const [i, j] = p.kunci.split(',').map(Number), d = Math.hypot(i - ci, j - cj), k = d < 1.5 ? 1 : d < 2.3 ? 0.7 : d < 3.3 ? 0.4 : 0.22; p.m.forEach(m => { m.count = Math.ceil(m.userData.k * k); }); } }
}
let hutan = null;
{
  const titik = [], t = (x, z, s, y = tinggi(x, z)) => { const v = 0.8 + acak() * 0.3; titik.push({ x, z, y, h: s * 6.3, r: acak() * 6.28, j: Math.floor(acak() * 3), w: [v * (0.92 + acak() * 0.2), v, v * (0.8 + acak() * 0.2)] }); };
  [...(adaKampus ? [[212, 3, 1], [220, 6, 0.9], [262, 3, 1.1], [270, -2, 1.2], [254, 5.5, 0.9], [205, 6, 1.15]] : []).map(([x, z, s]) => [...diKampus.ke(x, z), s]), ...(adaKT ? [[...diKT.ke(190.4, -13.4), 1.05]] : [])].forEach(([x, z, s]) => { t(x, z, s); bulat.push([x, z, 0.24 * s]); });
  for (const [x, z, q] of ringan.pohon) t(x, z, q, DASAR - 0.3 + bumi.h(x, z)); for (const [x, z, q] of ikon.pohon) t(x, z, q);
  for (const p of J.pohon()) { t(p.x, p.z, p.s, DASAR + bumi.h(p.x, p.z)); bulat.push([p.x, p.z, 0.24 * p.s]); }
  { const S = [[-2169.8, -4788.4, -2158.9, -4726, 9], [-2342.4, -4519, -2356, -4510, 6], [-2595.9, -4346.1, -2576, -4342.5, 6]].map(([a, b, c, d, r]) => [a - CX, b - CZ, c - CX, d - CZ, r]); for (let i = titik.length; i--;) { const { x, z, h } = titik[i]; if (S.some(([a, b, c, d, r]) => { const l = (c - a) ** 2 + (d - b) ** 2, k = jepit(((x - a) * (c - a) + (z - b) * (d - b)) / l, 0, 1); return Math.hypot(x - a - (c - a) * k, z - b - (d - b) * k) < r + h * 0.2; })) titik.splice(i, 1); } } // jalur pandang kamera ke tiga bangunan khusus
  hutan = new Hutan(adegan, dataPohon, { titik, semak: bumi.datar ? [...semak, ...J.semakH] : [...semak, ...J.semakH].map(([x, y, z, ...q]) => [x, y + bumi.h(x, z), z, ...q]), angin, rendah: sentuh });
}
// Pisang dan kelapa
{
  const v = new THREE.Vector3(), jadi = (p, w, n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(w, 3)); if (n) g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); else g.computeVertexNormals(); return g; };
  const batang = (titik, jari, ruas, wa, wb, cincin = 0) => { const p = [], w = [], n = [], N = 9, a = new THREE.Color(wa), b = new THREE.Color(wb), c = new THREE.Color(), kur = new THREE.CatmullRomCurve3(titik.map(q => new THREE.Vector3(...q))), P = i => kur.getPoint(i / ruas), t = (i, k) => { const o = P(i), f = k / N * 6.2832, r = jari(i / ruas) * (1 + cincin * (i % 2)); return [[o.x + Math.cos(f) * r, o.y, o.z + Math.sin(f) * r], [Math.cos(f), 0.1, Math.sin(f)], i]; }; for (let i = 0; i < ruas; i++) for (let k = 0; k < N; k++) for (const [q, l] of [[i, k], [i + 1, k], [i, k + 1], [i, k + 1], [i + 1, k], [i + 1, k + 1]]) { const [x, y, z] = t(q, l); p.push(...x); n.push(...y); c.copy(a).lerp(b, z / ruas).multiplyScalar(0.82 + 0.3 * ((q * 7 + (l % N) * 3) % 5) / 5); w.push(c.r, c.g, c.b); } return jadi(p, w, n); };
  // Pisang: daun lebar melengkung, tepinya robek
  const g = [batang([[0, 0, 0], [0.03, 1, 0.02], [0, 2.1, 0]], f => 0.15 - 0.075 * f, 6, '#7a7a45', '#a3ad62')], hT = new THREE.Color('#2f6426'), hU = new THREE.Color('#9dc04c'), kering = new THREE.Color('#a88a4a');
  for (let i = 0; i < 10; i++) { const p = [], w = [], S = 12, L = 1.75 + (i * 5 % 4) * 0.2, naik = 1.25 - i * 0.115, turun = 0.9 + i * 0.1, a = i * 2.4, tua = i > 8, c = new THREE.Color(); let x = 0.05, y = 2.02, k = naik; const tt = [];
    for (let q = 0; q <= S; q++) { const t = q / S, l = q < 2 ? 0.03 : 0.31 * Math.sin(Math.min(1, (t - 0.1) * 1.08) * Math.PI) ** 0.55 * (0.86 + 0.24 * ((q * 13 + i * 7) % 5) / 4) + 0.012; tt.push([x, y, l]); k -= turun / S * 1.9 * (0.4 + t); x += Math.cos(k) * L / S; y += Math.sin(k) * L / S; }
    for (let q = 0; q < S; q++) for (const s of [-1, 1]) { const [x0, y0, l0] = tt[q], [x1, y1, l1] = tt[q + 1], A = [x0, y0, 0], B = [x1, y1, 0], C = [x0 + 0.05, y0 + l0 * 0.32, s * l0], D = [x1 - 0.01, y1 + l1 * 0.32 - 0.03, s * l1 * 0.93]; for (const [m, e] of s > 0 ? [[A, 0], [C, 1], [B, 0], [B, 0], [C, 1], [D, 1]] : [[A, 0], [B, 0], [C, 1], [C, 1], [B, 0], [D, 1]]) { p.push(...m); c.copy(tua ? kering : hT).lerp(hU, e * 0.28 + (q / S) * 0.32); if (!e) c.lerp(hU, 0.35); w.push(c.r, c.g, c.b); } }
    g.push(jadi(p, w).rotateY(a)); }
  // Kelapa: batang bercincin, pelepah dengan anak daun menjuntai, dan buahnya
  const k = [batang([[0, 0, 0], [0.12, 2.6, 0.04], [0.42, 5.4, 0.08], [0.55, 8, 0.06]], f => 0.2 * (1 - f) ** 3 + 0.135 - 0.03 * f, 26, '#6e6352', '#988b76', 0.07)], kT = new THREE.Color('#37601f'), kU = new THREE.Color('#b7c25a');
  for (let i = 0; i < 18; i++) { const p = [], w = [], n = [], S = 19, L = 3.1 + (i * 3 % 4) * 0.18, a = i * 2.39996, lapis = i / 18, c = new THREE.Color(); let x = 0.05, y = 0, m = 1.2 - lapis * 1.45; const R = []; for (let q = 0; q <= S; q++) { R.push([x, y, m]); m -= (0.75 + lapis * 0.35) / S * 1.9 * (0.5 + q / S); x += Math.cos(m) * L / S; y += Math.sin(m) * L / S; }
    for (let q = 0; q < S; q++) { const [x0, y0, m0] = R[q], [x1, y1] = R[q + 1], b = 0.03 * (1 - q / S) + 0.006; for (const [A, B] of [[-b, b]]) { for (const e of [[x0, y0, A], [x1, y1, A], [x0, y0, B], [x0, y0, B], [x1, y1, A], [x1, y1, B]]) { p.push(...e); n.push(0, 1, 0); w.push(0.42, 0.44, 0.16); } }
      if (q < 2) continue; const pj = 0.72 * Math.sin((q / S * 0.86 + 0.12) * Math.PI) ** 0.6; for (const s of [-1, 1]) for (const h of [0.25]) { const xa = x0 + (x1 - x0) * h, ya = y0 + (y1 - y0) * h, ux = Math.cos(m0), uy = Math.sin(m0), gl = 0.42 + ((q * 5 + i) % 3) * 0.1, T1 = [xa + ux * pj * 0.45, ya + uy * pj * 0.4 - pj * gl * 0.35, s * pj * 0.55], T2 = [xa + ux * pj * 0.62, ya + uy * pj * 0.5 - pj * gl * 1.15, s * pj * 0.86], l = 0.04; const O = [xa - ux * l, ya, 0], Q = [xa + ux * l, ya, 0], U = [T1[0] - ux * l, T1[1], T1[2]], V = [T1[0] + ux * l, T1[1], T1[2]]; for (const [e, f] of [[O, 0], [Q, 0], [U, 0.5], [U, 0.5], [Q, 0], [V, 0.5], [U, 0.5], [V, 0.5], [T2, 1]]) { p.push(...e); n.push(e[0] * 0.25, 0.9, e[2] * 0.6); c.copy(kT).lerp(kU, f * 0.42 + (1 - lapis) * 0.22 + (lapis > 0.88 ? 0.35 : 0)); w.push(c.r, c.g, c.b); } } }
    k.push(jadi(p, w, n).rotateY(a).translate(0.55, 8, 0.06)); }
  for (let i = 0; i < 7; i++) { const b = new THREE.SphereGeometry(0.13, 9, 7).toNonIndexed().scale(1, 1.18, 1).translate(0.55 + Math.cos(i * 0.9) * 0.24, 7.82 - (i % 2) * 0.13, 0.06 + Math.sin(i * 0.9) * 0.24); b.deleteAttribute('uv'); const c = new THREE.Color(i % 3 ? '#8a9a3a' : '#b08a3e'); b.setAttribute('color', new THREE.Float32BufferAttribute(Array(b.attributes.position.count).fill([c.r, c.g, c.b]).flat(), 3)); k.push(b); }
  const matP = daunMat({ roughness: 0.6 }), matK = daunMat({ roughness: 0.62 }), GP = mergeGeometries(g), GK = mergeGeometries(k), petakP = new Map(), taruh = (jenis, x, z, s, r) => { bulat.push([x, z, jenis ? 0.2 * s : 0.17]); const q = jenis + ',' + Math.floor(x / 90) + ',' + Math.floor(z / 90); if (!petakP.has(q)) petakP.set(q, []); petakP.get(q).push({ x, z, s, r }); };
  [...(adaKampus ? [[228, 10.8], [252, 10.8]] : []).map(p => diKampus.ke(...p)), ...J.pisangH].forEach(([x, z], i) => taruh(0, x, z, 0.85 + (i * 7 % 5) * 0.12));
  for (const [x, z, s, r] of J.kelapa) taruh(1, x, z, s, r);
  for (const [q, l] of petakP) { const m = sebar(q[0] === '1' ? GK : GP, q[0] === '1' ? matK : matP, l, true), c = m.boundingSphere.center, w = new THREE.Group(); w.userData = { x: c.x, z: c.z }; w.add(m); adegan.add(w); J.grup.push(w); }
}

function model(susun) { const m = new Map(), t = (b, g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => { g = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s))); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (!m.has(b)) m.set(b, []); m.get(b).push(g); }; susun(t); return [...m].map(([b, l]) => [mergeGeometries(l), b]); }
const CATP = null, CATM = null, DOFF = bahan('#2b2d30', 0.62, { metalness: 0.25 }), HITAMM = bahan('#17181a', 0.42), JOK = bahan('#1c1c1e', 0.78), SEIN = bahan('#e08a1e', 0.25), PEGAS = bahan('#b3261f', 0.4), CATMOTOR = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.34, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
const BMOTOR = { cat: CATMOTOR, hitam: HITAMM, doff: DOFF, ban: BAN, krom: KROM, lampu: LAMPUM, rem: REM, sein: SEIN, pegas: PEGAS, kaca: KACAM, plat: PUTIHJ, jok: JOK };
const skuter = (orang, rinci = true) => model(t => {
  motorMatik(t, BMOTOR, rinci);
});
function armada(bagian, n, warna) { const c = new THREE.Color(), m = bagian.map(([g, b]) => { const i = new THREE.InstancedMesh(g, b, n); i.castShadow = b !== LAMPU; i.receiveShadow = true; i.frustumCulled = false; i.layers.set(1); if (b === CATM || b === CATP || b === CATMOTOR) for (let k = 0; k < n; k++) i.setColorAt(k, c.set(warna[(k + (b === CATP ? 3 : 0)) % warna.length])); adegan.add(i); return i; }); return { bayang(b) { for (const i of m) i.castShadow = b && i.material !== LAMPU; }, taruh(k, x, y, z, r, w = k) { for (const i of m) { const j = i.material === CATP ? 3 : 0; if (i.material === CATM || i.material === CATP || i.material === CATMOTOR) { i.setColorAt(k, c.set(warna[(w + j) % warna.length])); i.instanceColor.needsUpdate = true; } } boneka.position.set(x, y, z); boneka.rotation.set(0, r, 0); boneka.scale.setScalar(1); boneka.updateMatrix(); for (const i of m) i.setMatrixAt(k, boneka.matrix); }, kirim(n) { for (const i of m) { i.instanceMatrix.needsUpdate = true; if (n !== undefined) i.count = n; } } }; }
const WMOBIL = ['#e9ebec', '#23262b', '#9a1f22', '#8b9094', '#2b4a78', '#d8d2c2', '#4a5a4a'], WMOTOR = ['#b3261f', '#1f2125', '#e8e8e6', '#2a5aa8', '#3f4247', '#c8a02c', '#6b7a45'];
let aturParkir = () => {}, lalin = () => [];
{ const p = [], t = (d, x, z, r) => p.push([...d.ke(x, z), r + d.putar]); if (adaKos) for (let i = 0; i < 4; i++) t(diKos, GANG + 2.7, 13.4 + i * 0.85, 0.12); if (adaKT) for (let i = 0; i < 4; i++) t(diKT, KT.x + 6.6 + i * 0.85, -22.4, 1.5); if (adaKampus) for (let i = 0; i < 14; i++) t(diKampus, KX + 13 + i * 0.8, 12.6, 1.62); if (adaKos) p.push([-2343.07 - CX, -4500.52 - CZ, 0.2], [-2343.07 - CX, -4499.52 - CZ, 0.2]); p.push(...J.parkir.slice(0, sentuh ? 24 : 60));
  const N = sentuh ? 14 : 30, DEKAT = sentuh ? 2 : 4, a = armada(skuter(false), DEKAT, WMOTOR), a2 = armada(skuter(false, false), N - DEKAT, WMOTOR); for (const [x, z] of p) bulat.push([x, z, 0.36]); // hanya motor parkir terdekat yang digambar
  aturParkir = f => { const d = p.map(q => [Math.hypot(q[0] - f.x, q[1] - f.z), q]).filter(q => q[0] < 95).sort((u, v) => u[0] - v[0]).slice(0, N); d.forEach(([, q], i) => { const [x, z, r] = q, w = p.indexOf(q); if (i < DEKAT) a.taruh(i, x, tinggi(x, z) + 0.03, z, r, w); else a2.taruh(i - DEKAT, x, tinggi(x, z) + 0.03, z, r, w); }); a.kirim(Math.min(DEKAT, d.length)); a2.kirim(Math.max(0, d.length - DEKAT)); };
  // Mobil: tiga parkir di kampus, sisanya berjalan menyusuri jalan besar. Posisinya hanya bergantung pada detik video.
  mobil ??= buatMpv(uRem, uDepan, { kasar: hp ? 0.075 : 0.05, ringan: hp }); const nJ = hp ? 9 : 22, m = mobil.armada(3 + nJ, WMOBIL, adegan), diam = []; if (adaKampus) for (const [a, b, r] of [[15, 12.4, 1.57], [18.2, 12.4, 1.57], [24.6, 12.4, -1.57]]) { const [x, z] = diKampus.ke(KX - a, b), q = r + diKampus.putar; diam.push([x, z, q]); for (const d of [-1.2, 0, 1.2]) bulat.push([x + Math.cos(q) * d, z - Math.sin(q) * d, 0.95]); }
  const lin = jalurKendaraan(J.jalan.filter(j => j.k <= 4 && j.p.length > 1), nJ, acak); lalin = (t, p) => { let n = 0; for (const [x, z, r] of diam) m.taruh(n++, x, tinggi(x, z) + 0.04, z, r); const dekat = [];
    for (const c of lin) { if (c.sembunyi) continue; const s = ((c.s0 + c.v * t) % c.L + c.L) % c.L, a = titikJalur(c, s - 1.4), b = titikJalur(c, s + 1.4), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, hx = (b[0] - a[0]) / l, hz = (b[1] - a[1]) / l, x = (a[0] + b[0]) / 2 - hz * c.g, z = (a[1] + b[1]) / 2 + hx * c.g, d = Math.hypot(x - p.x, z - p.z); if (d > 420) continue; m.taruh(n++, x, tinggi(x, z) + 0.075, z, Math.atan2(-hz, hx), Math.max(0.01, Math.min(1, s / 4, (c.L - s) / 4))); dekat.push([d, x, z, hx, hz]); }
    m.kirim(n); return dekat.sort((a, b) => a[0] - b[0]); };
  // Untuk suara: mobil dalam 90 m dari kamera
  D.dengarMobil = (t, p) => lin.flatMap((c, i) => { if (c.sembunyi) return []; const [x, z] = titikJalur(c, ((c.s0 + c.v * t) % c.L + c.L) % c.L); return Math.hypot(x - p.x, z - p.z) < 90 ? [[i, x, z, c.v]] : []; });
  // Tiang yang lewat tepat di depan lensa disembunyikan, lampunya ikut padam
  { const daftar = (J.tiangI ?? []).map(o => { const asli = new THREE.Matrix4(); o.m.getMatrixAt(o.i, asli); const l = J.lampu.find(q => q.tiang && q.tiang[0] === o.x && q.tiang[1] === o.z); return { ...o, asli, l, y: l?.[1] }; }), nol = new THREE.Matrix4().makeScale(0, 0, 0); let hilang = [];
    D.tepikanTiang = (R, kamera) => { const kena = new Set(hilang.map(o => o.m)); for (const o of hilang) { o.m.setMatrixAt(o.i, o.asli); if (o.l) o.l[1] = o.y; } hilang = []; const ada = new Set(); for (let t = 0; t < R.durasi; t += 1 / 30) { const { p, arah: a } = kamera(R, t), h = Math.hypot(a.x, a.z) || 1; if (p.y > 10.5) continue; for (const o of daftar) { if (ada.has(o)) continue; const dx = o.x - p.x, dz = o.z - p.z, u = (dx * a.x + dz * a.z) / h, v = Math.abs(dx * a.z - dz * a.x) / h; if (u > -0.4 && u < 9 && v < 0.5 + Math.max(0, u) * 0.38) ada.add(o); } }
      for (const o of ada) { o.m.setMatrixAt(o.i, nol); kena.add(o.m); if (o.l) o.l[1] = -500; hilang.push(o); } for (const m of kena) m.instanceMatrix.needsUpdate = true; return hilang.length; }; }
  // Mobil yang akan menutupi bangunan pilihan saat kameranya di tepi jalan tidak ikut lewat
  D.sepikan = (R, kamera) => { for (const c of lin) c.sembunyi = false; for (const s of R.S) if (s.rendah) for (let t = s.a - 0.7; t < s.b + 0.3; t += 0.12) { const { p, arah: a } = kamera(R, t); for (const c of lin) { if (c.sembunyi) continue; const [x, z] = titikJalur(c, ((c.s0 + c.v * t) % c.L + c.L) % c.L), dx = x - p.x, dz = z - p.z, u = dx * a.x + dz * a.z, v = Math.abs(dx * a.z - dz * a.x); if (u > -3 && u < 11 && v < 3 + Math.max(0, u) * 0.45) c.sembunyi = true; } } }; }

for (let i = 0; sibuk && i < 160; i++) await new Promise(r => setTimeout(r, 50)); // tunggu gambar daun dan genteng supaya tidak ada pohon gundul
panggung.add(adegan); lapor(1);
lepasSalinan(ringan.akar); for (const g of J.grup) lepasSalinan(g);
if (bumi.puncak.length) kepulan(kota, bumi, { dasar: DASAR, induk: adegan, angin: D.angin });
D.pejalan = new Pejalan({ induk: adegan, hp, tinggi: (x, z) => D.lantaiTanah(x, z) });
return Object.assign(D, { kota, J, hutan, lampu, lampuKota: ringan.lampu, ringan, cerita3D, isiPetak, aturParkir, lalin, uRem, uDepan, ikutDatum: v => { D.datum = v; adegan.position.y = -v; }, lantaiTanah: (x, z) => tinggi(x, z) + ([1, 5].includes(J.kode(x, z)) ? 0.055 : 0) + (J.kode(x, z) === 7 ? 0.14 : 0) });
};
return D;
}
