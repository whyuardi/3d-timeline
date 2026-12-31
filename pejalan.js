// Orang di sekitar tempat yang dikunjungi: pejalan kaki dan yang sedang mengobrol. Bentuknya sederhana, tanpa wajah, dan geraknya hanya bergantung pada detik video.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Tabung berpenampang lonjong mengikuti daftar [x, y, z, rx, rz]
function badan(P, n) {
  const p = [], ix = []; P.forEach(([x, y, z, a, b], i) => { for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2; p.push(x + Math.cos(t) * a, y, z + Math.sin(t) * b); if (i) { const c = i * n + k, d = i * n + (k + 1) % n; ix.push(c - n, c, d, c - n, d, d - n); } } }); const a = p.length / 3; p.push(P[0][0], P[0][1], P[0][2]); const b = a + 1, e = P.at(-1); p.push(e[0], e[1], e[2]); const m = (P.length - 1) * n; for (let k = 0; k < n; k++) { const q = (k + 1) % n; ix.push(a, k, q, b, m + q, m + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// Bagian: 0 kulit, 1 baju, 2 bawahan, 3 rambut atau kerudung, 4 sepatu. ayun: x = arah ayun, y = tinggi engsel, z = 1 kalau kaki
function rangka(hijab, halus) {
  const n = halus ? 14 : 9, g = [], taruh = (q, bagian, ayun = [0, 0, 0]) => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); const c = q.attributes.position.count; q.setAttribute('bagian', new THREE.BufferAttribute(new Float32Array(c).fill(bagian), 1)); const a = new Float32Array(c * 3); for (let i = 0; i < c; i++) a.set(ayun, i * 3); q.setAttribute('ayun', new THREE.BufferAttribute(a, 3)); g.push(q); };
  for (const s of [-1, 1]) { const k = [s, 0.9, 1]; taruh(badan([[s * 0.088, 0.07, -0.005, 0.05, 0.055], [s * 0.088, 0.26, -0.012, 0.056, 0.062], [s * 0.088, 0.48, 0, 0.06, 0.066], [s * 0.09, 0.7, 0.004, 0.078, 0.084], [s * 0.088, 0.92, 0, 0.09, 0.1]], n), 2, k); taruh(new THREE.SphereGeometry(1, n, 6).scale(0.05, 0.045, 0.125).translate(s * 0.09, 0.045, 0.045), 4, k);
    const l = [-s, 1.4, 0]; taruh(badan([[s * 0.255, 0.86, 0.075, 0.03, 0.034], [s * 0.25, 1.0, 0.035, 0.036, 0.04], [s * 0.238, 1.14, 0, 0.042, 0.046], [s * 0.215, 1.3, -0.005, 0.05, 0.056], [s * 0.185, 1.42, 0, 0.05, 0.06]], n), 1, l); taruh(new THREE.SphereGeometry(1, n, 7).scale(0.062, 0.062, 0.072).translate(s * 0.178, 1.405, 0), 1, l); taruh(new THREE.SphereGeometry(1, 8, 6).scale(0.032, 0.06, 0.038).translate(s * 0.256, 0.81, 0.09), 0, l); }
  taruh(badan(hijab ? [[0, 0.52, 0, 0.2, 0.165], [0, 0.72, 0, 0.19, 0.155], [0, 0.94, 0, 0.172, 0.135], [0, 1.1, 0, 0.15, 0.112], [0, 1.28, 0.006, 0.17, 0.125], [0, 1.4, 0, 0.175, 0.1], [0, 1.46, 0, 0.1, 0.075]] : [[0, 0.86, 0, 0.165, 0.12], [0, 0.95, 0, 0.17, 0.122], [0, 1.1, 0, 0.16, 0.108], [0, 1.28, 0.006, 0.186, 0.122], [0, 1.4, 0, 0.19, 0.1], [0, 1.46, 0, 0.1, 0.075], [0, 1.48, 0, 0.065, 0.06]], n + 2), 1);
  taruh(badan([[0, 1.42, 0, 0.052, 0.054], [0, 1.54, 0.008, 0.05, 0.053]], n), hijab ? 3 : 0); taruh(new THREE.SphereGeometry(1, n + 2, n).scale(0.081, 0.115, 0.095).translate(0, 1.615, 0.012), 0);
  if (hijab) { taruh(new THREE.SphereGeometry(1, n + 2, n, Math.PI * 0.72, Math.PI * 1.56).scale(0.1, 0.132, 0.115).translate(0, 1.618, 0), 3); taruh(badan([[0, 1.24, 0.02, 0.17, 0.135], [0, 1.36, 0.008, 0.185, 0.128], [0, 1.45, 0, 0.135, 0.108], [0, 1.54, 0, 0.09, 0.098]], n + 2), 3); }
  else { taruh(new THREE.SphereGeometry(1, n + 2, n, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(-0.42).scale(0.09, 0.118, 0.108).translate(0, 1.632, -0.002), 3); taruh(new THREE.SphereGeometry(1, n, 6).scale(0.082, 0.08, 0.06).translate(0, 1.6, -0.045), 3); }
  return mergeGeometries(g);
}
const BAJU = ['#c8402f', '#2f6fa8', '#e8b53a', '#3f8a5a', '#ece6d6', '#7a4a8c', '#23282c', '#d9826a', '#5f8fa8', '#8c9a5a'], BAWAH = ['#2c3440', '#3a4654', '#5a4a3a', '#1f2326', '#6a6f74', '#40506a'], KULIT = ['#a9744f', '#b98562', '#96643f', '#c4936e'], KERUDUNG = ['#e8dccb', '#7f8fa6', '#b97f86', '#2f3a44', '#9aa98a', '#5a3f52'];

// Orang diam untuk pemandangan yang digabung menjadi satu bentuk: daftar geometri berwarna per titik
const pola = {}; export function orangDiam(x, y, z, ry, baju, tidur, hijab = false) {
  const g = (pola[hijab] ??= rangka(hijab, false)).clone(), p = g.attributes.position, b = g.attributes.bagian, n = p.count, w = new Float32Array(n * 3), i0 = Math.abs(Math.round(x * 7.3 + z * 3.1 + ry * 5)), W = [KULIT[i0 % 4], baju, BAWAH[i0 % 6], hijab ? KERUDUNG[i0 % 6] : '#191514', '#22201f'].map(c => new THREE.Color(c)); for (let i = 0; i < n; i++) { const c = W[b.getX(i)]; w.set([c.r, c.g, c.b], i * 3); } g.deleteAttribute('bagian'); g.deleteAttribute('ayun'); g.setAttribute('color', new THREE.BufferAttribute(w, 3)); if (tidur) g.translate(0, -1, 0).rotateX(-1.25).translate(0, 0.42, 0.1); return g.rotateY(ry).translate(x, y, z);
}

export class Pejalan {
  constructor({ induk, hp, tinggi }) {
    this.tinggi = tinggi; const N = this.N = hp ? 26 : 48; this.daftar = []; const mat = new THREE.MeshStandardMaterial({ roughness: 0.82, envMapIntensity: 0.85 }); this.t = { value: 0 };
    mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float bagian;attribute vec3 ayun,wBaju,wBawah,wKulit,wKepala;attribute vec2 langkah;varying vec3 vW;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float gy=0.;if(ayun.x!=0.){float f=sin(langkah.x)*ayun.x*langkah.y;gy=f*(ayun.z>.5?.38:.34);if(ayun.z>.5&&position.y<.5)gy-=0.;}float cg=cos(gy),sg=sin(gy);objectNormal.yz=mat2(cg,sg,-sg,cg)*objectNormal.yz;`)
      .replace('#include <begin_vertex>', `vec3 transformed=position;if(ayun.x!=0.){float ey=ayun.y;if(ayun.z>.5){float tk=max(0.,-cos(langkah.x)*ayun.x)*langkah.y*.75,b=smoothstep(.54,.42,position.y);float a=tk*b,c2=cos(a),s2=sin(a);vec2 q=transformed.yz-vec2(.48,0.);transformed.yz=mix(transformed.yz,vec2(.48,0.)+vec2(c2*q.x+s2*q.y,s2*q.x+c2*q.y)*vec2(1.,1.),step(.001,b));}
        vec2 q=transformed.yz-vec2(ey,0.);transformed.yz=vec2(ey,0.)+mat2(cg,sg,-sg,cg)*q;}transformed.y+=(abs(cos(langkah.x))-.5)*.03*langkah.y;
        vW=bagian<.5?wKulit:bagian<1.5?wBaju:bagian<2.5?wBawah:bagian<3.5?wKepala:vec3(.02);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <color_fragment>', 'diffuseColor.rgb*=vW;'); };
    this.m = [false, true].map(h => { const g = rangka(h, !hp), m = new THREE.InstancedMesh(g, mat, N); for (const [k, u] of [['wBaju', 3], ['wBawah', 3], ['wKulit', 3], ['wKepala', 3], ['langkah', 2]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(N * u), u)); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.userData.sudah = true; induk.add(m); return m; });
    // Bayangan lembut di kaki
    this.b = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -20, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float r=length(u);gl_FragColor=vec4(0.,0.,0.,.5*pow(max(0.,1.-r),1.5));}' }), N * 2); this.b.frustumCulled = false; this.b.count = 0; this.b.userData.sudah = true; this.b.layers.set(1); this.b.renderOrder = 3; induk.add(this.b); this.o = new THREE.Object3D();
  }
  // Memilih tempat berjalan yang masuk layar di tiap perhentian, di jalan, halaman, atau pasir yang kosong
  siapkan(R, J, { laut = null, ramai = () => 1 } = {}) {
    this.daftar = []; const c = new THREE.Color(), acak = (i, n) => { let h = Math.imul(Math.round(i * 2) ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(n + 1, 0xc2b2ae35) | 0; h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
    const boleh = (x, z) => { const k = J.kode(x, z); return [1, 6, 8, 9].includes(k) && (!laut || laut(x, z) > 3.5); }, lega = (x, z) => boleh(x, z) && [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].every(([a, b]) => ![2, 3, 7].includes(J.kode(x + a, z + b))) && !(J.bulat ?? []).some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + 0.45) && !J.parkir.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.1);
    R.S.forEach((s, no) => { const n = Math.round((this.N > 30 ? 9 : 7) * ramai(s)); if (!n || s.tanpaOrang) return; const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), tm = (s.a + s.b) / 2, T = (s.b - s.a) / 2 + 1.3, pakai = []; let u = 0;
      for (let i = 0; i < 260 && u < n; i++) { const b = no * 1000 + i + Math.round(s.p.x * 3.7 + s.p.z * 1.9), d = 8.6 + acak(b, 1) ** 1.2 * 24, w = (acak(b, 2) - 0.5) * 2 * (0.36 * d), x = s.p.x + fx * d - fz * w, z = s.p.z + fz * d + fx * w; if (d < 10.5 && Math.abs(w) < d * 0.13) continue; if (!lega(x, z) || pakai.some(q => Math.hypot(q[0] - x, q[1] - z) < 2.2)) continue;
        const jenis = acak(b, 3); if (jenis < 0.3) { // berdua, berhadapan, diam
          const r = acak(b, 4) * 6.28, x2 = x + Math.cos(r) * 0.85, z2 = z + Math.sin(r) * 0.85; if (!lega(x2, z2)) continue; const h = Math.atan2(x2 - x, z2 - z); this.daftar.push({ x, z, r: h, v: 0, b }, { x: x2, z: z2, r: h + Math.PI, v: 0, b: b + 0.5 }); pakai.push([x, z]); u += 2; continue; }
        let baik = null; for (let q = 0; q < 8 && !baik; q++) { const r = (q + acak(b, 5)) * Math.PI / 4, v = 1.05 + acak(b, 6) * 0.35, dx = Math.sin(r), dz = Math.cos(r); let ok = true; for (let l = -T; l <= T && ok; l += 0.4) { const X = x + dx * v * l, Z = z + dz * v * l; ok = lega(X, Z) && Math.hypot(X - s.p.x, Z - s.p.z) > 7.4; } if (ok) baik = { r, v }; } if (!baik) continue; const j = { x, z, ...baik, tm, b }; this.daftar.push(j); pakai.push([x, z]); u++;
        if (acak(b, 7) < 0.35) { const g = 0.62, X = x + Math.cos(j.r) * g, Z = z - Math.sin(j.r) * g; if (lega(X, Z)) { this.daftar.push({ ...j, x: X, z: Z, b: b + 0.5 }); u++; } } } });
    this.daftar = this.daftar.map(q => ({ ...q, h: acak(q.b, 8) < 0.42 ? 1 : 0, s: 0.93 + acak(q.b, 9) * 0.1, w: [BAJU, BAWAH, KULIT, null].map((l, i) => { const h = acak(q.b, 8) < 0.42; l ??= h ? KERUDUNG : ['#191514', '#241a15', '#0f0e0e']; return c.set(l[Math.floor(acak(q.b, 10 + i) * l.length)]).toArray(); }) }));
  }
  gerak(t, p, malam) {
    const n = [0, 0], o = this.o; let b = 0; for (const q of this.daftar) { const x = q.x + (q.v ? Math.sin(q.r) * q.v * (t - q.tm) : 0), z = q.z + (q.v ? Math.cos(q.r) * q.v * (t - q.tm) : 0), d = Math.hypot(x - p.x, z - p.z); if (d > 90 || (q.v && Math.abs(t - q.tm) > 6)) continue; const m = this.m[q.h], i = n[q.h]; if (i >= this.N) continue; n[q.h]++; const y = this.tinggi(x, z);
      o.position.set(x, y, z); o.rotation.set(0, q.r + (q.v ? 0 : Math.sin(t * 0.7 + q.b) * 0.08), 0); o.scale.set(q.s, q.s, q.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const a = m.geometry.attributes; ['wBaju', 'wBawah', 'wKulit', 'wKepala'].forEach((k, j) => a[k].array.set(q.w[j], i * 3)); a.langkah.array.set(q.v ? [t * q.v * 4.35 + q.b, 1] : [Math.sin(t * 1.1 + q.b) * 0.25, 0.3], i * 2);
      o.position.y = y + 0.02; o.rotation.set(0, 0, 0); o.scale.set(1.15, 1, 1.15); o.updateMatrix(); this.b.setMatrixAt(b++, o.matrix); }
    this.m.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; for (const k of ['wBaju', 'wBawah', 'wKulit', 'wKepala', 'langkah']) m.geometry.attributes[k].needsUpdate = true; }); this.b.count = b; this.b.visible = b > 0; this.b.instanceMatrix.needsUpdate = true;
  }
}
