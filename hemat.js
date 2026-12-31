// Penghemat beban kartu grafis: permukaan besar dipecah supaya yang di luar pandangan tidak ikut diolah, dan salinan di memori dilepas setelah terkirim.
import * as THREE from 'three';

// Tingkat penghematan: 0 biasa, 1 ringan, 2 paling ringan. Dinaikkan app.js setiap kali perangkat menghentikan gambarnya.
export const HEMAT = { n: 0 };

// Memecah satu permukaan menjadi potongan per kawasan. Titik sudutnya tetap dipakai bersama, hanya daftar segitiganya yang dibagi.
export function pecah(m, sel = 2600, lebih = 4) {
  const G = m.geometry, I = G.index?.array, P = G.attributes.position.array; if (!I || I.length < 6000 || !m.parent) return [m];
  const isi = new Map(); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, x = Math.max(-1e5, Math.min(1e5, P[a])), z = Math.max(-1e5, Math.min(1e5, P[a + 2])), k = Math.floor(x / sel) * 4096 + Math.floor(z / sel); let l = isi.get(k); if (!l) isi.set(k, l = []); l.push(I[i], I[i + 1], I[i + 2]); }
  if (isi.size < 2) return [m]; const o = [], b = new THREE.Box3(), v = new THREE.Vector3(); for (const l of isi.values()) { const g = new THREE.BufferGeometry(); for (const n in G.attributes) g.setAttribute(n, G.attributes[n]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(l), 1)); b.makeEmpty(); for (const i of l) b.expandByPoint(v.fromArray(P, i * 3)); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += lebih;
    const q = new THREE.Mesh(g, m.material); q.position.copy(m.position); q.renderOrder = m.renderOrder; q.layers.mask = m.layers.mask; q.receiveShadow = m.receiveShadow; q.castShadow = m.castShadow; q.userData = m.userData; m.parent.add(q); o.push(q); }
  m.parent.remove(m); return o;
}

// Begitu gambar terkirim ke kartu grafis, kanvas asalnya dikosongkan
export const sekaliKirim = tx => { tx.onUpdate = () => { const c = tx.image; tx.onUpdate = null; if (c instanceof HTMLCanvasElement) c.width = c.height = 1; }; return tx; };

// Angka titik sudut yang tidak akan dibaca lagi dilepas setelah terkirim
const lepas = function () { this.array = new this.array.constructor(0); };
export function lepasSalinan(akar) {
  akar.traverse(o => { const G = o.geometry; if (!G || o.isInstancedMesh || o.isPoints || G.userData.tetap) return; if (!G.boundingSphere && !G.isInstancedBufferGeometry) G.computeBoundingSphere(); for (const a of [G.index, ...Object.values(G.attributes)]) if (a && !a.isInterleavedBufferAttribute && a.usage === THREE.StaticDrawUsage && a.array.byteLength > 24000) a.onUpload(lepas); });
}
