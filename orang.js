// Manusia realistis: model berangka dengan animasi rekaman gerak, dimuat saat dibutuhkan.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const pemuat = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export class Orang {
  constructor(nama, { tinggi = 1.68, duduk = false, benih = 0, bicara = false } = {}) {
    Object.assign(this, { nama, tinggi, duduk, benih, bicara }); this.akar = new THREE.Group(); this.a = {}; this.bobot = {}; this.janji = null;
  }
  muat() {
    return this.janji ??= (async () => {
      const r = await fetch(`kar/${this.nama}.json`); if (!r.ok) throw new Error(this.nama + ' ' + r.status);
      const [{ base64 }] = await r.json(), g = await pemuat.parseAsync(Uint8Array.from(atob(base64), c => c.charCodeAt(0)).buffer, '');
      g.scene.updateMatrixWorld(true); let atas = 0; g.scene.traverse(o => { if (o.name === 'HeadTop_End') atas = o.getWorldPosition(new THREE.Vector3()).y; this.tulang ??= {}; if (o.isBone) this.tulang[o.name] = o; });
      this.skala = this.tinggi / (atas || 1.7); g.scene.scale.setScalar(this.skala);
      g.scene.traverse(m => { if (!m.isMesh) return; m.frustumCulled = false; m.receiveShadow = true; const b = m.material, n = b.name.toLowerCase(); m.castShadow = !b.transparent;
        if (b.map) b.map.anisotropy = 4;
        if (n === 'hair') { b.alphaTest = 0.4; b.side = THREE.DoubleSide; b.roughness = 0.55; b.envMapIntensity = 0.7; } else if (n === 'skin') { b.roughness = 0.62; kulit(b); } else if (n === 'eyes') b.roughness = 0.15; else if (n === 'kerudung' || n === 'outfit' || n.startsWith('suit')) { b.roughness = 0.92; b.envMapIntensity = 0.75; } });
      this.putar = new THREE.AnimationMixer(g.scene);
      for (const k of g.animations) { const n = k.name.toLowerCase(), j = n.startsWith('walk') ? 'jalan' : n.startsWith('run') ? 'lari' : n.startsWith('ride') ? 'motor' : n.startsWith('wave') ? 'lambai' : n.startsWith('talk') ? 'bicara' : 'diam', a = this.putar.clipAction(k); a.play(); a.setEffectiveWeight(0); a.time = (this.benih * 0.37) % k.duration; this.a[j] = a; this.bobot[j] = 0; }
      this.bobot.diam = 1; this.akar.add(g.scene); this.siap = true; return this;
    })();
  }
  // laju: meter per detik. Kecepatan putar animasi mengikuti laju supaya kaki tidak terlihat meluncur.
  gerak(dt, laju, t, keadaan) {
    if (!this.siap) return; const { a } = this, tuju = { diam: 1, jalan: 0, lari: 0, motor: 0, lambai: 0, bicara: 0 };
    if (keadaan === 'motor' && a.motor) { tuju.motor = 1; tuju.diam = 0; }
    else if (laju > 0.05 && a.jalan) { const s = laju / this.skala, l = THREE.MathUtils.smoothstep(s, 2.1, 3.2), j = Math.min(1, s / 0.8); tuju.lari = l; tuju.jalan = (1 - l) * j; tuju.diam = 1 - Math.max(l, j); a.jalan.timeScale = Math.max(0.5, s / 1.48); a.lari.timeScale = Math.max(0.6, s / 3.63); if (l > 0 && l < 1) a.lari.time = a.jalan.time / a.jalan.getClip().duration * a.lari.getClip().duration; }
    else if (keadaan === 'sapa' && a.lambai) { tuju.lambai = 1; tuju.diam = 0; } else if (this.bicara && a.bicara && Math.sin(t * 0.35 + this.benih) > -0.2) { tuju.bicara = 1; tuju.diam = 0; }
    let n = 0; for (const k in a) { this.bobot[k] += (tuju[k] - this.bobot[k]) * Math.min(1, dt * 9); n += this.bobot[k]; } for (const k in a) a[k].setEffectiveWeight(this.bobot[k] / (n || 1));
    this.putar.update(dt); if (keadaan === 'motor') this.pegangStang?.();
  }
}
// Kulit: cahaya menembus tipis di batas terang dan bayangan
function kulit(b) {
  b.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0
    { float w=dot(normal,directionalLights[0].direction);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.9,.28,.16)*directionalLights[0].color*exp(-w*w*22.)*.055; }
    #endif`); };
}
