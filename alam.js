// Langit berawan dan pohon bertingkat: model rinci di dekat, model ringan di tengah, gambar di kejauhan.
import * as THREE from 'three';
import { BISING } from './pbr.js';

export function bahanLangit(ARAH) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { s: { value: ARAH }, atas: { value: new THREE.Color() }, bawah: { value: new THREE.Color() }, silau: { value: new THREE.Color() }, awanT: { value: new THREE.Color('#fff') }, awanG: { value: new THREE.Color('#8fa3b5') }, t: { value: 0 }, cakram: { value: 1 }, tutup: { value: 0.5 } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 s,atas,bawah,silau,awanT,awanG;uniform float t,tutup,cakram;${BISING}
      float gumpal(vec2 p){float a=.5,h=0.;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<6;i++){h+=a*vN(p);p=m*p+vec2(t*.004,0.);a*=.5;}return h;}
      void main(){
        vec3 n=normalize(d);float h=clamp(n.y,0.,1.),a=max(dot(n,s),0.);
        vec3 c=mix(bawah,atas,1.-pow(1.-h,3.2));c=mix(c,bawah*1.12,exp(-h*11.)*.75);
        c+=silau*(pow(a,4.)*.12+pow(a,28.)*.22+pow(a,260.)*.9+cakram*smoothstep(.99955,.9998,a)*16.);
        if(n.y>.015){vec2 p=n.xz/(n.y+.16)*1.25+vec2(t*.0035,t*.0012);float f=gumpal(p+gumpal(p*.5)*.6),g=gumpal(p+s.xz*.22+gumpal(p*.5+s.xz*.11)*.6);
          float r=smoothstep(tutup,tutup+.24,f)*smoothstep(.015,.17,n.y),tebal=smoothstep(tutup,tutup+.42,f),kena=clamp(.62+(f-g)*3.6-tebal*.28,0.,1.);
          vec3 w=mix(awanG,awanT,kena)+silau*pow(a,9.)*(1.-tebal)*.9;c=mix(c,mix(w,bawah*1.05,exp(-h*5.)*.55),r*.94);}
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

// Langit dihitung sekali per suasana, lalu cukup dibaca dari kubus
export class Langit {
  constructor(mesin, ARAH, sisi = 512) {
    this.mesin = mesin; this.sumber = bahanLangit(ARAH); this.rt = new THREE.WebGLCubeRenderTarget(sisi, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false }); this.kam = new THREE.CubeCamera(1, 1000, this.rt);
    this.adegan = new THREE.Scene(); this.adegan.add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 30), this.sumber));
    this.bahan = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { kubus: { value: this.rt.texture }, s: { value: ARAH }, silau: this.sumber.uniforms.silau },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 d;uniform samplerCube kubus;uniform vec3 s,silau;void main(){vec3 n=normalize(d),c=textureCube(kubus,n).rgb;c+=silau*smoothstep(.99955,.9998,dot(n,s))*16.;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  }
  panggang() { this.sumber.uniforms.cakram.value = 0; const a = this.mesin.shadowMap.autoUpdate; this.mesin.shadowMap.autoUpdate = false; this.kam.update(this.mesin, this.adegan); this.mesin.shadowMap.autoUpdate = a; this.sumber.uniforms.cakram.value = 1; }
}

const buka64 = (s, T) => { const b = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new T(b.buffer); };
function geo(d) {
  const p = buka64(d.p, Int16Array), u = buka64(d.u, Int16Array), n = buka64(d.n, Int8Array), w = buka64(d.w, Uint8Array), g = new THREE.BufferGeometry(), l = w.length, P = new Float32Array(l * 3), U = new Float32Array(l * 2), W = new Uint8Array(l * 3);
  for (let i = 0; i < l * 3; i++) { P[i] = p[i] / 25000; W[i] = w[i / 3 | 0]; } for (let i = 0; i < l * 2; i++) U[i] = u[i] / 1000;
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(W, 3, true)); g.setIndex(new THREE.BufferAttribute(buka64(d.i, d.l ? Uint32Array : Uint16Array), 1)); return g;
}
// Bentuk tanpa tekstur dengan titik 16 bit; dipakai kendaraan
export function geoKemas(d) {
  const p = buka64(d.p, Int16Array), g = new THREE.BufferGeometry(), P = new Float32Array(p.length); for (let i = 0; i < p.length; i++) P[i] = p[i] / 12000;
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(buka64(d.n, Int8Array), 3, true)); if (d.w) g.setAttribute('color', new THREE.BufferAttribute(buka64(d.w, Uint8Array), 3, true)); g.setIndex(new THREE.BufferAttribute(buka64(d.i, d.l ? Uint32Array : Uint16Array), 1)); return g;
}
const GOYANG = `#include <begin_vertex>
  #ifdef USE_INSTANCING
  { vec3 q=instanceMatrix[3].xyz;float k=position.y*position.y,f=angin*1.1+q.x*.35+q.z*.27;transformed.x+=(sin(f)+.4*sin(f*2.7+position.z*9.))*k*.012;transformed.z+=cos(f*.8)*k*.008;
    #ifdef DAUN
    transformed+=normal*sin(angin*1.5+position.x*40.+position.z*33.+q.x)*.0014;
    #endif
  }
  #endif`;
// Cahaya matahari yang menembus daun dari belakang, dan alfa yang tidak menipis di kejauhan
const TEMBUS = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);nonPerturbedNormal=normal;')
  .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0
    { vec3 L=directionalLights[0].direction;float k=pow(saturate(-dot(normalize(vViewPosition),L)),2.),b=saturate(-dot(normal,L)*.6+.4);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.25,.45)*directionalLights[0].color*(k*.16+b*.045); }
    #endif`); };

export class Hutan {
  constructor(adegan, data, { titik, semak, angin, rendah }) {
    const muat = (f, warna) => { const t = new THREE.TextureLoader().load(f); t.flipY = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (warna) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const kulit = muat('kulit.webp', true), kulitN = muat('kulit_n.webp'), daun = muat('daun.webp', true), jauh = muat('pohon_jauh.webp', true);
    this.titik = titik; this.kap = rendah ? [10, 260, 900] : [40, 900, 1400]; this.lalu = { x: 1e9, z: 0, u: 0, v: 0, n: 0 }; this.o = new THREE.Object3D(); this.warna = new THREE.Color();
    const batang = new THREE.MeshStandardMaterial({ map: kulit, normalMap: kulitN, roughness: 0.95, vertexColors: true, color: '#b9aa97' }), daunM = new THREE.MeshStandardMaterial({ map: daun, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.72, vertexColors: true, color: '#d9e6b4', envMapIntensity: 0.75, defines: { STANDARD: '', DAUN: '' } });
    this.bahanDaun = [[daunM, new THREE.Color('#d9e6b4'), new THREE.Color('#6f7a68')]]; batang.onBeforeCompile = s => { s.uniforms.angin = angin; s.vertexShader = 'uniform float angin;\n' + s.vertexShader.replace('#include <begin_vertex>', GOYANG); };
    daunM.onBeforeCompile = s => { s.uniforms.angin = angin; s.vertexShader = 'uniform float angin;\n' + s.vertexShader.replace('#include <begin_vertex>', GOYANG); TEMBUS(s); s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '{ vec2 q=fwidth(vMapUv)*512.;diffuseColor.a=min(1.,diffuseColor.a*(1.+max(0.,log2(max(q.x,q.y)))*.32)); }\n#include <alphatest_fragment>'); };
    const buat = (d, n, bayang) => ['batang', 'daun'].map(k => { const m = new THREE.InstancedMesh(geo(d[k]), k === 'daun' ? daunM : batang, n); m.count = 0; m.castShadow = bayang; m.receiveShadow = true; m.frustumCulled = false; if (k === 'daun') m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); adegan.add(m); return m; });
    this.dekat = [data.a0, data.b1, data.c0].map(d => buat(d, this.kap[0], false)); this.sedang = [data.a1, data.b1, data.c1].map(d => buat(d, this.kap[1], false));
    // Pembuat bayangan: batang ringan dan sepertiga daun yang dibesarkan. Hanya tampak di peta bayangan.
    const ringkas = (d, lewat = 3, besar = 1.65) => { const g = geo(d), p = g.attributes.position, uv = g.attributes.uv, nn = g.attributes.normal, ww = g.attributes.color, P = [], U = [], I = [], N = [], C = [], v = new THREE.Vector3(), c = new THREE.Vector3(); for (let l = 0, k = 0; l + 8 <= p.count; l += 8, k++) { if (k % lewat) continue; c.set(0, 0, 0); for (let i = 0; i < 8; i++) c.add(v.fromBufferAttribute(p, l + i)); c.multiplyScalar(1 / 8); const b = P.length / 3; for (let i = 0; i < 8; i++) { v.fromBufferAttribute(p, l + i).sub(c).multiplyScalar(besar).add(c); P.push(v.x, v.y, v.z); U.push(uv.getX(l + i), uv.getY(l + i)); N.push(nn.getX(l + i), nn.getY(l + i), nn.getZ(l + i)); C.push(ww.getX(l + i), ww.getY(l + i), ww.getZ(l + i)); } for (let q = l / 8 * 12; q < l / 8 * 12 + 12; q++) I.push(g.index.getX(q) - l + b); }
      const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); r.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); r.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); r.setIndex(I); return r; };
    const bayangB = new THREE.MeshBasicMaterial(), bayangD = new THREE.MeshBasicMaterial({ map: daun, alphaTest: 0.35, side: THREE.DoubleSide });
    this.bayang = [data.a1, data.b1, data.c1].map(d => [[geo(d.batang), bayangB], [ringkas(d.daun), bayangD]].map(([g, m]) => { const i = new THREE.InstancedMesh(g, m, rendah ? 400 : 900); i.count = 0; i.castShadow = true; i.frustumCulled = false; i.visible = false; adegan.add(i); return i; }));
    // Perdu
    const S = semak.length; this.titikS = semak.map(([x, y, z, s], i) => ({ x, y: y + 0.01, z, h: s * 1.75, r: i * 2.4, w: new THREE.Color().setHSL(0.24 + (i % 5) * 0.012, 0.35, 0.62 + (i % 3) * 0.06) }));
    const isi = (g, m, bayang, kasat) => { const i = new THREE.InstancedMesh(g, m, S); i.count = 0; i.castShadow = bayang; i.receiveShadow = kasat; i.frustumCulled = false; i.visible = false; if (kasat) i.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(S * 3).fill(1), 3); adegan.add(i); return i; };
    const gs = ringkas(data.s1.daun); this.semakD = buat(data.s1, S, false); const gs2 = ringkas(data.s1.daun, 10, 2.7); this.semakJ = isi(gs, daunM, false, true); this.semakK = isi(gs2, daunM, false, true); this.semakB = isi(gs2, bayangD, true, false); for (const m of [...this.semakD, this.semakJ, this.semakK, this.semakB]) m.layers.set(1); // tidak ikut di pantulan air
    // Gambar pohon yang selalu menghadap kamera
    const g = new THREE.PlaneGeometry(1.04, 1.04).translate(0, 0.5, 0); this.jenis = new THREE.InstancedBufferAttribute(new Float32Array(this.kap[2]), 1); g.setAttribute('jenis', this.jenis);
    const m = new THREE.MeshStandardMaterial({ map: jauh, alphaTest: 0.45, alphaToCoverage: true, roughness: 0.9, color: '#c3d49b', envMapIntensity: 0.8 }); this.bahanDaun.push([m, new THREE.Color('#c3d49b'), new THREE.Color('#66705f')]);
    m.onBeforeCompile = s => { s.vertexShader = 'attribute float jenis;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vec2((uv.x+jenis)/3.,uv.y);')
      .replace('#include <beginnormal_vertex>', 'vec3 ke=cameraPosition-instanceMatrix[3].xyz;ke.y=0.;ke=normalize(ke);vec3 kanan=vec3(ke.z,0.,-ke.x),objectNormal=normalize(ke*.55+vec3(0.,.35+position.y*.5,0.)+kanan*position.x*1.7);').replace('#include <begin_vertex>', 'vec3 transformed=kanan*position.x+vec3(0.,position.y,0.);');
      TEMBUS(s); s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.rgb*=.55+.6*smoothstep(.15,.95,vMapUv.y);{ vec2 q=fwidth(vMapUv)*vec2(1536.,512.);diffuseColor.a=min(1.,diffuseColor.a*(1.+max(0.,log2(max(q.x,q.y)))*.25)); }\n#include <alphatest_fragment>'); };
    this.gambar = new THREE.InstancedMesh(g, m, this.kap[2]); this.gambar.frustumCulled = false; this.gambar.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.kap[2] * 3), 3); adegan.add(this.gambar);
  }
  pasang(p, r) { this.o.position.set(p.x, p.y - 0.06, p.z); this.o.rotation.set(0, r, 0); this.o.scale.setScalar(p.h); this.o.updateMatrix(); }
  // Bagi pohon ke tiga tingkat menurut jaraknya dari kamera
  // u, v: arah pandang mendatar. Pohon di luar pandangan tidak dikirim ke kartu grafis.
  perbarui(x, z, batas, faktor, u, v, semua, f, luas) {
    const L = this.lalu; if (++L.n < 30 && Math.hypot(x - L.x, z - L.z) < 1.5 && u * L.u + v * L.v > 0.996) return; Object.assign(L, { x, z, u, v, n: 0 });
    const nB = [0, 0, 0], m9 = this.bayang[0][0].instanceMatrix.count; for (const p of this.titik) { p.d = Math.hypot(p.x - x, p.z - z); if (Math.abs(p.x - f.x) < luas && Math.abs(p.z - f.z) < luas && nB[p.j] < m9) { this.pasang(p, p.r); for (const m of this.bayang[p.j]) m.setMatrixAt(nB[p.j], this.o.matrix); nB[p.j]++; } }
    this.bayang.forEach((l, j) => l.forEach(m => { m.count = nB[j]; m.instanceMatrix.needsUpdate = true; }));
    { let a = 0, b = 0, c = 0, e = 0; for (const p of this.titikS) { const d = Math.hypot(p.x - x, p.z - z); this.pasang(p, p.r); if (Math.abs(p.x - f.x) < luas && Math.abs(p.z - f.z) < luas) this.semakB.setMatrixAt(c++, this.o.matrix); if (d > 420 || !(semua || d < 7 || (p.x - x) * u + (p.z - z) * v > d * 0.45)) continue; if (d < 8 * faktor + (p.l ? 1.5 : 0)) { p.l = 1; for (const m of this.semakD) m.setMatrixAt(a, this.o.matrix); this.semakD[1].setColorAt(a++, p.w); } else if (d > 38 * faktor) { p.l = 0; this.semakK.setMatrixAt(e, this.o.matrix); this.semakK.setColorAt(e++, p.w); } else { p.l = 0; this.semakJ.setMatrixAt(b, this.o.matrix); this.semakJ.setColorAt(b++, p.w); } }
      for (const [m, n] of [[this.semakD[0], a], [this.semakD[1], a], [this.semakJ, b], [this.semakK, e], [this.semakB, c]]) { m.count = n; m.visible = n > 0 && m !== this.semakB; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
    const urut = this.titik.filter(p => p.d < batas && (semua || p.d < 9 || (p.x - x) * u + (p.z - z) * v > p.d * (p.d < 30 ? 0.25 : 0.52))).sort((a, b) => a.d - b.d), nD = [0, 0, 0], nS = [0, 0, 0]; let nG = 0;
    urut.forEach(p => { const j = p.j; let k = null, i = 0; if (p.d < 22 * faktor + (p.l === 1 ? 3 : 0) && nD[j] < this.kap[0]) { k = this.dekat[j]; i = nD[j]++; p.l = 1; } else if (p.d < 58 * faktor + (p.l === 2 ? 5 : 0) && nS[j] < this.kap[1]) { k = this.sedang[j]; i = nS[j]++; p.l = 2; } else if (nG < this.kap[2]) { i = nG++; k = null; p.l = 3; } else return;
      this.pasang(p, k ? p.r : 0); this.warna.setRGB(p.w[0], p.w[1], p.w[2]);
      if (k) { for (const m of k) m.setMatrixAt(i, this.o.matrix); k[1].setColorAt(i, this.warna); } else { this.gambar.setMatrixAt(i, this.o.matrix); this.gambar.setColorAt(i, this.warna); this.jenis.setX(i, j); } });
    const akhir = (m, n) => { m.count = n; m.visible = n > 0; for (const [a, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = n > 0; } }; for (let j = 0; j < 3; j++) { this.dekat[j].forEach(m => akhir(m, nD[j])); this.sedang[j].forEach(m => akhir(m, nS[j])); } akhir(this.gambar, nG); this.jenis.needsUpdate = true;
  }
}
