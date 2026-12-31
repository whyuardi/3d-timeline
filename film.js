// Menggabungkan dunia 3D, rencana kamera, garis jejak, tokoh, dan tulisan menjadi satu gambar pada detik tertentu.
import * as THREE from 'three';
import { Suasana } from './suasana.js';
import { Perencana, kamera, licin } from './jalur.js';
import { Tulisan } from './tulis.js';
import { Orang } from './orang.js';
import { siapkanKota } from './kota.js';
import { gayaTempat } from './gaya.js';

const GARIS_V = 'attribute vec3 sisi;attribute float s;uniform float lebar,skala;varying float vS,vX;void main(){vS=s;vX=sisi.z;vec3 q0=(modelMatrix*vec4(position,1.)).xyz;float d=distance(cameraPosition,q0);vec3 q=q0+vec3(sisi.x,0.,sisi.y)*sisi.z*max(lebar,d*skala)*1.9;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}';
const GARIS_F = 'uniform float maju,kuat,redup,muncul;uniform vec3 warna;varying float vS,vX;void main(){float x=abs(vX)*1.9,k=1.-smoothstep(.55,.72,x),h=exp(-max(x-.6,0.)*4.)*.28*(1.-smoothstep(1.4,1.9,x));if(vS>maju||muncul<.01)discard;float e=exp(-(maju-vS)/26.);vec3 c=mix(warna,vec3(1.,.93,.78),e*.8+k*.12)*kuat*(.8+1.4*e);float a=max(k,h);gl_FragColor=vec4(c*a*redup,k*redup*.95)*muncul;}';

// Tinggi acuan dunia pada tiap saat. Di dekat tanah sama dengan lantai tempat yang dilihat; saat terbang mengikuti puncak bukit di sekitar lintasan.
function buatDatum(R, D) {
  const h = D.bumi.h; if (D.bumi.datar) return () => 0; const dt = 1 / 15, n = Math.ceil(R.durasi / dt) + 3, a = new Float32Array(n), tetap = new Float32Array(n);
  for (let i = 0; i < n; i++) { const { p, arah } = kamera(R, i * dt), l = Math.hypot(arah.x, arah.z) || 1, r = Math.max(20, p.y * 0.8); let m = h(p.x, p.z); for (let k = 0; k < 10; k++) m = Math.max(m, h(p.x + Math.cos(k * 0.628) * r, p.z + Math.sin(k * 0.628) * r) - p.y * 0.35, h(p.x + arah.x / l * r * k * 0.22, p.z + arah.z / l * r * k * 0.22) - p.y * 0.3); a[i] = m; }
  for (const s of R.S) { const y = h(...s.pusat); for (let i = 0; i < n; i++) { const t = i * dt; if (t > s.a - 0.25 && t < s.b + 0.25) { a[i] = y; tetap[i] = 1; } } }
  let b = a; for (let u = 0; u < 3; u++) { const c = new Float32Array(n); for (let i = 0; i < n; i++) { if (tetap[i]) { c[i] = a[i]; continue; } let s = 0, w = 0; for (let k = -9; k <= 9; k++) { const j = Math.min(n - 1, Math.max(0, i + k)), g = Math.exp(-k * k / 30); s += b[j] * g; w += g; } c[i] = s / w; } b = c; }
  return t => { const f = Math.min(n - 1.001, Math.max(0, t / dt)), i = Math.floor(f), q = f - i, p0 = b[Math.max(0, i - 1)], p1 = b[i], p2 = b[i + 1], p3 = b[Math.min(n - 1, i + 2)]; return 0.5 * (2 * p1 + (p2 - p0) * q + (2 * p0 - 5 * p1 + 4 * p2 - p3) * q * q + (3 * p1 - p0 - 3 * p2 + p3) * q ** 3); };
}

export class Film {
  constructor(D, opsi = {}) { this.D = D; this.hp = opsi.hp; this.suasana = new Suasana(D, opsi); this.tulisan = new Tulisan(); this.garis = []; this.u = { warna: { value: new THREE.Color('#ff9a24') }, kuat: { value: 3 }, lebar: { value: 0.34 }, skala: { value: 0.0015 }, muncul: { value: 1 } }; this.tembus = { value: 0.2 }; this.kini = [1, 1]; }
  ukur(w, h, o) { this.suasana.ukur(w, h, o); }
  // Membangun dunia untuk tempat di `isi`. Tidak mengerjakan apa pun kalau tempatnya masih sama.
  siapkan(isi, lapor) { return this.antre = (this.antre ?? Promise.resolve()).catch(() => {}).then(() => this.bangun(isi, lapor)); }
  async bangun(isi, lapor = () => {}) {
    const kunci = isi.tempat.map(t => Math.round(t.x) + ',' + Math.round(t.z) + ',' + (t.samar ? '' : t.papan ?? '') + ',' + (gayaTempat(t) ?? '')).sort().join(' '); if (kunci === this.kunci) return; this.kunci = null; this.R = null; lapor(0.05, 'Mengambil peta sekitarnya');
    const kota = await siapkanKota(isi.tempat, { hp: this.hp }); await this.D.bangun(kota, (a, s) => lapor(0.25 + a * 0.7, s)); this.suasana.gantiKota(); this.perencana = new Perencana(this.D); this.kunci = kunci; lapor(1);
  }
  susun(isi) {
    const [CX, CZ] = this.D.kota.pusat; this.isi = isi; this.R = this.perencana.susun(isi.tempat.map(t => ({ ...t, x: t.x - CX, z: t.z - CZ })), { suasana: isi.suasana }); this.D.tepikanTiang(this.R, kamera); this.suasana.tataLampu(); this.D.J.bersihJalur = kena => { const H = this.D.hutan; H.titikS = H.titikS.filter(q => !kena([q.x, q.z])); H.lalu.n = 99; }; this.suasana.sembunyi.push(...this.D.J.jalurKamera(this.R.S)); this.D.pejalan.siapkan(this.R, this.D.J, { laut: !this.D.bumi.datar && this.D.bumi.pantai.length ? this.D.bumi.laut : null, ramai: s => s.alam ? 0.8 : 1 }); for (const g of this.garis) { this.D.adegan.remove(...g.m); g.m[0].geometry.dispose(); g.m.forEach(m => m.material.dispose()); }
    this.garis = this.R.garis.map(q => { const p = [], s = [], a = [], ix = [], P = q.P, loncat = Math.max(1, Math.round(P.length / 5000)); let nk = 0; P.forEach(([x, z], i) => { if (i % loncat && i < P.length - 1) return; const A = P[Math.max(0, i - 1)], B = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / l, nz = (B[0] - A[0]) / l, y = this.D.DASAR + 0.42 + this.D.bumi.h(x, z); p.push(x, y, z, x, y, z); a.push(nx, nz, -1, nx, nz, 1); s.push(i, i); if (nk++) { const k = (nk - 1) * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('sisi', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(ix); const maju = { value: -1 };
      const m = [true, false].map(tembus => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !tembus, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...this.u, maju, redup: tembus ? this.tembus : { value: 1 } }, vertexShader: GARIS_V, fragmentShader: GARIS_F })); m.frustumCulled = false; m.renderOrder = tembus ? 20 : 21; this.D.adegan.add(m); return m; }); return { ...q, m, maju, L: P.length - 1 }; }); this.datum = buatDatum(this.R, this.D);
    return this.R;
  }
  async muatTokoh() { if (!this.tokoh) { this.tokoh = new Orang('tokoh', { tinggi: 1.7 }); this.D.adegan.add(this.tokoh.akar); } await this.tokoh.muat(); }
  // g: konteks 2D tujuan. Tulisan ikut digambar kecuali tanpaTulisan.
  gambar(t, g, { tulisan = true, n = 1 } = {}) {
    for (let i = 0; i < n; i++) this.lukis(n > 1 ? t + ((i + 0.5) / n - 0.5) / 100 : t, i, n);
    this.salin(t, g, tulisan);
  }
  lukis(t, ke, dari) {
    const { R, D } = this, k = kamera(R, t), l = kamera(R, t - 1 / 30), m = R.malam(t), dt = this.datum(t); if (!D.bumi.datar) { D.ikutDatum(dt); l.p.y += this.datum(t - 1 / 30) - dt; for (const q of this.garis) for (const m of q.m) m.position.y = -dt; } let S = R.S[0]; for (const s of R.S) if (t > s.a - 0.75) S = s;
    const jauh = Math.max(12, Math.min(120, k.p.y / Math.max(0.12, -k.arah.y))), fokus = t > S.a - 0.6 && t < S.b + 0.2 ? S.pusat : [k.p.x + k.arah.x * jauh, k.p.z + k.arah.z * jauh], udara = k.p.y;
    for (const q of this.garis) q.maju.value = t < q.a ? -1 : t > q.b ? q.L + 80 : q.L * licin(q.a - 0.05, q.b, t); this.u.kuat.value = m > 0.5 ? (udara > 40 ? 3.2 : 1.1) : 3.2; this.u.skala.value = udara > 60 ? 0.0032 : 0.0015; this.tembus.value = 0.2 * licin(13, 30, udara); this.u.muncul.value = licin(5, 15, udara); for (const q of this.garis) for (const m of q.m) m.visible = this.u.muncul.value > 0.01 && q.maju.value > -1;
    if (this.tokoh?.siap) { const s = this.isi.tokoh ? R.S.find(s => s.tokoh && t > s.a - 1.1 && t < s.b + 0.45) : null; this.tokoh.akar.visible = !!s; if (s) { const [x, z] = s.tokoh; this.tokoh.akar.position.set(x, D.lantaiTanah(x, z) - dt, z); this.tokoh.akar.rotation.set(0, Math.atan2(s.p.x - x, s.p.z - z), 0); this.tokoh.putar.setTime(0); for (const n in this.tokoh.bobot) this.tokoh.bobot[n] = n === 'diam' ? 1 : 0; this.tokoh.gerak(Math.max(0.001, t - s.a + 1.2), 0, t, ''); } }
    D.pejalan.gerak(t, k.p); this.suasana.gambar({ ...k, lama: l, fokus, m, t, ke, dari, S, alam: Math.max(0, ...R.S.map(s => s.alam ? Math.min(licin(s.a - 1.6, s.a - 0.3, t), 1 - licin(s.b + 0.3, s.b + 1.6, t)) : 0)) });
  }
  salin(t, g, tulisan) {
    const { R, D } = this, c = g.canvas; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingQuality = 'high'; g.drawImage(D.mesin.domElement, 0, 0, c.width, c.height);
    if (tulisan) { const v = new THREE.Vector3(), titik = R.titik.map(([x, z]) => { v.set(x, D.DASAR + 4 + D.bumi.h(x, z) - (D.datum ?? 0), z).project(D.kamera); return [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5, v.z]; }); this.tulisan.gambar(g, R, this.isi, t, titik); }
  }
}
