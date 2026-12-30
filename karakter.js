import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uvMeter } from './pbr.js';

// Mengumpulkan bentuk per sendi dan per bahan, lalu menggabungkannya supaya ringan.
export class Rakit {
  constructor() { this.map = new Map(); }
  add(induk, bahan, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    uvMeter(g);
    if (!this.map.has(induk)) this.map.set(induk, new Map());
    const b = this.map.get(induk);
    if (!b.has(bahan)) b.set(bahan, []);
    b.get(bahan).push(g);
  }
  jadi(bayangan = true) {
    if (this.gabung) { // Benda diam digabung per bahan dan per petak dunia supaya panggilan gambar sedikit
      const petak = new Map(), akar = this.akar ?? [...this.map.keys()].find(k => k.parent && !k.parent.parent) ?? null, p = new THREE.Vector3();
      for (const [induk, b] of this.map) { induk.updateWorldMatrix(true, false); for (const [bahan, list] of b) for (const g of list) { g.applyMatrix4(induk.matrixWorld); g.computeBoundingBox(); g.boundingBox.getCenter(p); const k = bahan.uuid + Math.floor(p.x / this.gabung); if (!petak.has(k)) petak.set(k, [bahan, []]); petak.get(k)[1].push(g); } }
      for (const [bahan, list] of petak.values()) { const m = new THREE.Mesh(mergeGeometries(list), bahan); m.castShadow = bayangan; m.receiveShadow = true; akar.add(m); }
      return;
    }
    for (const [induk, b] of this.map) for (const [bahan, list] of b) {
      const m = new THREE.Mesh(mergeGeometries(list), bahan);
      m.castShadow = bayangan; m.receiveShadow = true;
      induk.add(m);
    }
  }
}

