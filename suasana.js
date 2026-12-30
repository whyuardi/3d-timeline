// Cahaya, langit, dan rantai efek. Dua suasana (sore dan malam) dipanggang sekali, lalu dicampur sesuai waktu video.
import * as THREE from 'three';
import { Efek } from './efek.js';
import { Langit } from './alam.js';

const SORE = { sinar: '#ffc48c', kuat: 6.4, atas: '#3a66a8', bawah: '#ffc58e', silau: '#ff9a48', kabut: '#dcae8e', jauh: 760, dekat: 90, kubah: 1.1, kubahW: '#e6dcf0', lingkungan: 0.9, awan: '#ffd0a4', awanK: 1.5, awanG: '#8c86a6', tutup: 0.47, volum: '#ffb878', padat: 0.0036, paparan: 1.0, gelap: [0.93, 0.99, 1.12], terang: [1.05, 1.0, 0.93], jenuh: 0.98, kontras: 1.08, tinggiS: 0.125, lampu: 0.12 };
const MALAM = { sinar: '#8ea6e0', kuat: 0.95, atas: '#1a4596', bawah: '#a9613f', silau: '#ff8a3c', kabut: '#2c3a5c', jauh: 1500, dekat: 200, kubah: 1.25, kubahW: '#a9b2e6', lingkungan: 1.15, awan: '#a3605c', awanK: 0.6, awanG: '#22356a', tutup: 0.53, volum: '#8f9be0', padat: 0.0009, paparan: 1.35, gelap: [0.92, 1.0, 1.1], terang: [1.05, 1.0, 0.93], jenuh: 0.92, kontras: 1.04, tinggiS: -0.03, lampu: 1 };
const campur = (a, b, m) => a + (b - a) * m, W = c => new THREE.Color(c), jepit = THREE.MathUtils.clamp;
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

export class Suasana {
  constructor(D, { hp = false } = {}) {
    Object.assign(this, { D, hp }); const { mesin, adegan, kamera, surya, ARAH } = D;
    ARAH.set(-0.80, 0.27, -0.53).normalize(); this.efek = new Efek(mesin, kamera, surya); this.efek.bloom.strength = 0.42;
    const pmrem = new THREE.PMREMGenerator(mesin); mesin.shadowMap.autoUpdate = false;
    this.s = [SORE, MALAM].map(o => { const arah = new THREE.Vector3(ARAH.x, 0, ARAH.z).normalize().setY(o.tinggiS).normalize(), L = new Langit(mesin, arah, hp ? 384 : 768), u = L.sumber.uniforms;
      u.atas.value.set(o.atas); u.bawah.value.set(o.bawah); u.silau.value.set(o.silau); u.awanT.value.set(o.awan).multiplyScalar(o.awanK); u.awanG.value.set(o.awanG); u.tutup.value = o.tutup; L.panggang();
      const sc = new THREE.Scene(), tanah = new THREE.Mesh(new THREE.CircleGeometry(800, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: W('#8d8060').multiplyScalar(o.lampu > 0.5 ? 0.35 : 0.7) })); tanah.position.y = -30; sc.add(new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), L.sumber), tanah);
      return { ...o, arahL: arah, kubus: L.rt.texture, env: pmrem.fromScene(sc, 0.03, 0.1, 1200).texture, w: Object.fromEntries(['sinar', 'kabut', 'kubahW', 'volum', 'silau'].map(k => [k, W(o[k])])) }; });
    this.langit = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 30), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: this.s[0].kubus }, b: { value: this.s[1].kubus }, m: { value: 0 }, s: { value: this.s[0].arahL }, silau: { value: this.s[0].w.silau } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 d;uniform samplerCube a,b;uniform float m;uniform vec3 s,silau;void main(){vec3 n=normalize(d),c=mix(textureCube(a,n).rgb,textureCube(b,n).rgb,m);c+=silau*smoothstep(.9994,.9998,dot(n,s))*16.*(1.-m);gl_FragColor=vec4(c,1.);}' })); this.langit.renderOrder = -2; adegan.add(this.langit);
    adegan.fog.color = new THREE.Color(); kamera.far = 2400; kamera.layers.enable(1);
    { const sm = mesin.shadowMap, asli = sm.render; sm.render = (l, a, k) => { const H = D.hutan; if (!H) return; if (a !== adegan || !sm.needsUpdate) return; const b = [...H.bayang.flat(), H.semakB]; for (const m of b) m.visible = m.count > 0; asli.call(sm, l, a, k); for (const m of b) m.visible = false; }; }
    this.titik = Array.from({ length: hp ? 4 : 9 }, () => { const l = new THREE.PointLight('#ffae62', 0, 20, 1.6); adegan.add(l); return l; });
    this.siapkanGerak(); this.bay = {};
    for (const m of D.gunungMat) m.opacity = 1;
  }
  // Dipanggil tiap kali isi dunia diganti
  gantiKota() { this.bay = {}; this.jl = this.lp = this.urut = this.m = undefined; this.lampuKampung(); this.D.mesin.shadowMap.needsUpdate = true; }
  // Genangan cahaya di tanah dan titik lampu yang terlihat dari udara
  lampuKampung() {
    const { lampu, lampuKota, DASAR, adegan } = this.D; for (const m of [this.genang, this.bintik]) if (m) { adegan.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose?.(); }
    const o = new THREE.Object3D(), g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const m = this.genang = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;void main(){float r=length(u);if(r>1.)discard;gl_FragColor=vec4(vec3(1.,.52,.2)*pow(1.-r,2.2)*k,1.);}' }), lampu.length);
    lampu.forEach(([x, , z], i) => { o.position.set(x, DASAR + 0.34, z); o.scale.setScalar(17); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; m.renderOrder = 10; adegan.add(m);
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([...lampu, ...lampuKota].flat(), 3));
    const p = this.bintik = new THREE.Points(b, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, H: { value: this.h ?? 1920 } }, vertexShader: 'uniform float H;varying float t;void main(){vec4 q=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_Position.z-=.0004*gl_Position.w;gl_PointSize=clamp(H*1.43/-q.z,H*.0042,H*.05);t=smoothstep(3.,24.,-q.z)*mix(1.,.55,smoothstep(500.,3500.,-q.z));}', fragmentShader: 'uniform float k;varying float t;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;gl_FragColor=vec4(vec3(1.,.66,.34)*(pow(1.-r,3.)*3.+smoothstep(.22,.1,r)*5.)*k*t,1.);}' })); p.frustumCulled = false; p.renderOrder = 11; adegan.add(p);
  }
  // Kabur gerak dari perpindahan kamera, ditambah semburat matahari
  siapkanGerak() {
    this.rtG = this.efek.kom.clone(); this.PV = new THREE.Matrix4();
    this.kb = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, defines: { N: this.hp ? 10 : 18 }, uniforms: { tA: { value: null }, tD: { value: null }, balik: { value: new THREE.Matrix4() }, dulu: { value: new THREE.Matrix4() }, kuat: { value: 0.5 }, mt: { value: new THREE.Vector4() }, mw: { value: W('#ff9b4a') } }, vertexShader: VS, fragmentShader: `varying vec2 vUv;uniform sampler2D tA,tD;uniform mat4 balik,dulu;uniform float kuat;uniform vec4 mt;uniform vec3 mw;void main(){float d=texture2D(tD,vUv).r;vec4 w=balik*vec4(vec3(vUv,d)*2.-1.,1.);vec4 p=dulu*vec4(w.xyz/w.w,1.);vec2 v=(vUv-(p.xy/p.w*.5+.5))*kuat;float l=length(v);if(l>.09)v*=.09/l;float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 c=vec3(0.);
      if(l<.0006)c=min(texture2D(tA,vUv).rgb,vec3(20.));else{for(int i=0;i<N;i++)c+=min(texture2D(tA,vUv+v*((float(i)+g)/float(N)-.5)).rgb,vec3(20.));c/=float(N);}
      float ds=length((vUv-mt.xy)*vec2(mt.w,1.));c+=mw*mt.z*(.95*exp(-ds*21.)+.24*exp(-ds*5.5)+.045*exp(-ds*1.7));gl_FragColor=vec4(c,1.);}` });
  }
  ukur(w, h, { bayang = 2048, langkah = 10, contoh = 4 } = {}) {
    const { mesin, kamera, surya } = this.D, e = this.efek; mesin.setPixelRatio(1); mesin.setSize(w, h, false); e.ukur(w, h); this.rtG.setSize(w, h); e.mutu(langkah, contoh); kamera.aspect = w / h; this.w = w; this.h = h;
    if (surya.shadow.mapSize.x !== bayang) { surya.shadow.mapSize.setScalar(bayang); surya.shadow.map?.dispose(); surya.shadow.map = null; this.bay = {}; } if (this.bintik) this.bintik.material.uniforms.H.value = h;
  }
  pakai(m) { // 0 = sore, 1 = malam
    if (this.m === m) return; this.m = m; const [a, b] = this.s, { D, efek } = this, q = k => campur(a[k], b[k], m), c = (t, k) => t.copy(a.w[k]).lerp(b.w[k], m), g = efek.mWarna.uniforms, V = efek.mVol.uniforms, l = q('lampu');
    c(D.surya.color, 'sinar'); D.surya.intensity = q('kuat'); c(D.adegan.fog.color, 'kabut'); D.kubah.intensity = q('kubah'); c(D.kubah.color, 'kubahW'); D.adegan.environment = m < 0.5 ? a.env : b.env; D.adegan.environmentIntensity = m < 0.5 ? campur(a.lingkungan, 0.6, m * 2) : campur(0.75, b.lingkungan, m * 2 - 1);
    this.langit.material.uniforms.m.value = m; c(V.warna.value, 'volum').multiplyScalar(q('kuat')); V.arah.value.copy(D.ARAH); g.paparan.value = q('paparan'); g.gelap.value.setRGB(...a.gelap.map((x, i) => campur(x, b.gelap[i], m))); g.terang.value.setRGB(...a.terang.map((x, i) => campur(x, b.terang[i], m))); g.jenuh.value = q('jenuh'); g.kontras.value = q('kontras');
    D.LAMPU.emissiveIntensity = l * 9; D.REM.emissiveIntensity = l * 3; D.LAMPUM.emissiveIntensity = 0.25; D.kaca.emissiveIntensity = l * 1.5; for (const k of [D.J.kacaR, ...(D.J.kacaLain ?? [])]) if (k) k.emissiveIntensity = l * 2.6; D.ringan.nyala.value = l * l * 1.5; D.siluet.material.color.copy(D.adegan.fog.color).lerp(W('#6f8a8c'), 0.22 * (1 - m)).multiplyScalar(campur(0.97, 0.62, m)); for (const k of D.gunungMat) k.color.copy(W('#ffd9c0')).lerp(W('#4a5a8c'), m);
  }
  gambar({ p, arah, fov, lama, fokus, m, t }) {
    const { D } = this, { kamera, surya, hutan, J, mesin, adegan } = D, udara = p.y; this.pakai(m);
    { const jauh = Math.max(1500, D.kota.rentang * 0.8 + udara * 2.2 + 900), d = jauh / 690; D.merapi.scale.setScalar(d); D.merapi.position.set(p.x, udara * 0.9, p.z); D.siluet.scale.set(jauh * 1.05, jauh * 1.05, jauh * 1.05); D.siluet.position.set(p.x, udara * 0.985, p.z); kamera.far = Math.max(2400, jauh * 2.4); }
    kamera.near = udara > 80 ? 1.5 : 0.1; const pasang = o => { kamera.position.copy(o.p); kamera.fov = o.fov; kamera.up.set(0, 1, 0); kamera.lookAt(o.p.x + o.arah.x, o.p.y + o.arah.y, o.p.z + o.arah.z); kamera.updateProjectionMatrix(); kamera.updateMatrixWorld(true); };
    pasang(lama); this.PV.copy(kamera.projectionMatrix).multiply(kamera.matrixWorldInverse); pasang({ p, arah, fov });
    const f = udara > 25 ? { x: campur(fokus[0], p.x, 0.35), z: campur(fokus[1], p.z, 0.35) } : { x: fokus[0], z: fokus[1] }; D.isiPetak(f, udara < 30);
    // Bayangan hanya dihitung ulang saat pusatnya bergeser
    surya.shadow.intensity = 1 - THREE.MathUtils.smoothstep(udara, 260, 460); const j = Math.min(260, Math.max(46, udara * 2.6 + 26)), q = Math.pow(2, Math.ceil(Math.log2(j / 46) * 2) / 2) * 46, lk = q / 5, bx = Math.round(f.x / lk) * lk, bz = Math.round(f.z / lk) * lk, B = this.bay, ganti = B.q !== q || B.x !== bx || B.z !== bz;
    if (ganti) { if (B.q !== q) { Object.assign(surya.shadow.camera, { left: -q, right: q, top: q, bottom: -q, near: 1, far: 900 }); surya.shadow.camera.updateProjectionMatrix(); surya.shadow.normalBias = q / 700; } this.bay = { q, x: bx, z: bz }; surya.target.position.set(bx, 0, bz); surya.position.copy(D.ARAH).multiplyScalar(420).add(surya.target.position); surya.target.updateMatrixWorld(); mesin.shadowMap.needsUpdate = true; }
    const h = Math.hypot(arah.x, arah.z) || 1; if (ganti) hutan.lalu.n = 99; hutan.perbarui(p.x, p.z, udara > 40 ? 900 : 520, this.hp ? (udara > 40 ? 3 : 2) : 6, arah.x / h, arah.z / h, udara > 40, { x: bx, z: bz }, q + 6);
    for (const k of D.cerita3D) { const [x, z, r] = k.userData.dekat; k.visible = Math.hypot(x - p.x, z - p.z) < (udara > 60 ? Math.max(r, 2500) : r); } if (this.jl !== (this.jl = Math.round(p.x / 6) + ',' + Math.round(p.z / 6) + (udara > 60))) J.jauhDekat(p.x, p.z, udara > 60 ? 1e6 : 1100); // dari udara semua kawasan rinci terlihat, supaya tidak ada petak kosong
    D.aturParkir(f);
     { const tinggi = jepit((udara - 90) / 200, 0, 1.6); adegan.fog.near = campur(this.s[0].dekat, this.s[1].dekat, m) + tinggi * 330 + Math.max(0, udara - 240) * 1.6; adegan.fog.far = campur(this.s[0].jauh, this.s[1].jauh, m) + tinggi * 900 * (1 - m) + Math.max(0, udara - 240) * 5; } D.angin.value = t; this.langit.position.copy(p);
    this.efek.mVol.uniforms.padat.value = campur(this.s[0].padat, this.s[1].padat, m) * (udara > 30 ? 0.6 : 1) / (1 + Math.max(0, udara - 90) / 45);
    { const nyala = m * m, k = this.lp !== (this.lp = Math.round(f.x / 4) + ',' + Math.round(f.z / 4)) ? (this.urut = [...D.lampu, ...Array(this.titik.length).fill([0, -500, 0])].map(a => [Math.hypot(a[0] - f.x, a[2] - f.z), a]).sort((a, b) => a[0] - b[0]).slice(0, this.titik.length)) : this.urut; this.titik.forEach((c, i) => { c.position.set(...k[i][1]); c.intensity = nyala * 30; }); this.genang.visible = this.bintik.visible = m > 0.02; this.genang.material.uniforms.k.value = nyala * (udara > 25 ? 0.42 : 0.16); this.bintik.material.uniforms.k.value = nyala; }
    this.rantai(t);
  }
  rantai(t) {
    const e = this.efek, { mesin, kamera, surya, adegan } = this.D, V = e.mVol.uniforms, O = e.mAo.uniforms, K = this.kb.uniforms, balik = kamera.matrixWorld.clone().multiply(kamera.projectionMatrixInverse); mesin.info.reset();
    mesin.setRenderTarget(e.rt); mesin.render(adegan, kamera);
    V.tD.value = e.rt.depthTexture; V.tS.value = surya.shadow.map.texture; V.mS.value = surya.shadow.matrix; V.balik.value.copy(balik); V.kam.value.copy(kamera.position); V.t.value = t; e.tahap(e.mVol, e.vol); e.mRV.uniforms.tV.value = e.vol.texture; e.tahap(e.mRV, e.volR);
    O.tD.value = e.rt.depthTexture; O.proy.value.copy(kamera.projectionMatrix); O.balikP.value.copy(kamera.projectionMatrixInverse); e.tahap(e.mAo, e.ao); e.mRO.uniforms.tO.value = e.ao.texture; e.tahap(e.mRO, e.aoR);
    Object.assign(e.mKom.uniforms, { tO: { value: e.aoR.texture }, tD: { value: e.rt.depthTexture }, tA: { value: e.rt.texture }, tV: { value: e.volR.texture } }); e.tahap(e.mKom, e.kom);
    K.tA.value = e.kom.texture; K.tD.value = e.rt.depthTexture; K.balik.value.copy(balik); K.dulu.value.copy(this.PV); const a = this.s[0].arahL, d = kamera.getWorldDirection(new THREE.Vector3()).dot(a), q = a.clone().multiplyScalar(800).add(kamera.position).project(kamera); K.mt.value.set(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5, d > 0 ? THREE.MathUtils.smoothstep(d, 0, 0.5) * (1 - this.m) : 0, kamera.aspect);
    e.tahap(this.kb, this.rtG); e.bloom.render(mesin, null, this.rtG, 0, false); e.mWarna.uniforms.tA.value = this.rtG.texture; e.mWarna.uniforms.t.value = 0; e.tahap(e.mWarna, null);
  }
}
