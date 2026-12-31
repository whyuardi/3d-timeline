// Tekstur PBR prosedural: albedo, normal, roughness, dan AO dihitung dari satu peta ketinggian.
import * as THREE from 'three';

export const BISING = `float aN(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31);}
float vN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(aN(i),aN(i+vec2(1.,0.)),f.x),mix(aN(i+vec2(0.,1.)),aN(i+vec2(1.,1.)),f.x),f.y);}
float fN(vec2 p){return vN(p)*.55+vN(p*2.13+7.1)*.3+vN(p*4.7+3.3)*.15;}`;
const muat = (f, meter, warna) => { const t = new THREE.TextureLoader().load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / meter, 1 / meter); t.anisotropy = 8; if (warna) t.colorSpace = THREE.SRGBColorSpace; return t; };
const foto = {};
export const siapkanFoto = () => { foto.r ??= muat('rumput.webp', 1, true); foto.t ??= muat('tanah.webp', 1, true); };
let bising = null; // R = derau halus, G = gabungan tiga oktaf; satu ulangan = 64 satuan
export function teksturBising() {
  if (bising) return bising; const n = 512, d = new Uint8Array(n * n * 4), s = (x, y, p, b) => derau(x / n * p, y / n * p, p, b);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = s(x, y, 64, 71), k = (y * n + x) * 4; d[k] = a * 255; d[k + 1] = (a * 0.55 + s(x, y, 128, 72) * 0.3 + s(x, y, 256, 73) * 0.15) * 255; d[k + 3] = 255; }
  bising = new THREE.DataTexture(d, n, n); bising.wrapS = bising.wrapT = THREE.RepeatWrapping; bising.magFilter = THREE.LinearFilter; bising.minFilter = THREE.LinearMipmapLinearFilter; bising.generateMipmaps = true; bising.needsUpdate = true; return bising;
}
export const BISING_T = 'uniform sampler2D bisingT;float vN(vec2 p){return texture2D(bisingT,p/64.).r;}float fN(vec2 p){return texture2D(bisingT,p/64.).g;}';
// Kotoran dan usang di ruang dunia, supaya permukaan luas tidak terlihat seragam
const USANG = {
  dinding: `{ vec3 wn=normalize(vNDunia);float dt=1.-abs(wn.y);vec2 wu=abs(wn.x)>abs(wn.z)?vDunia.zy:vDunia.xy;float a=fN(wu*.42+vDunia.xz*.03),b=fN(vec2(wu.x*2.6,wu.y*.2)),h=vDunia.y+.25;
    float ko=smoothstep(.55,.85,a)*.07+smoothstep(.56,.85,b)*.17,ba=(1.-smoothstep(.03,.35+.75*fN(wu*1.2),h))*.42;diffuseColor.rgb*=mix(vec3(1.),vec3(.6,.56,.48),clamp(ko+ba,0.,.75)*dt)*(.97+.05*vN(wu*9.)); }`,
  // Batu: lapisan, retakan, dan bintik. Daun: gumpalan terang gelap.
  batu: `{ vec3 wn=abs(normalize(vNDunia));vec2 p=wn.y>.75?vDunia.xz:wn.x>wn.z?vDunia.zy:vDunia.xy;float a=fN(p*vec2(.35,1.1)),b=fN(p*vec2(1.5,3.4)+7.),c=vN(p*9.),r=abs(fN(p*vec2(1.1,.55)+3.)-.5);diffuseColor.rgb*=(.6+.55*a)*(.74+.5*b)*(.86+.28*c)*mix(wn.y>.75?.95:.76,1.,smoothstep(.0,.035,r)); }`,
  daun: '{ vec2 p=vDunia.xz+vDunia.y*vec2(.8,-.6);diffuseColor.rgb*=.45+.8*vN(p*2.2)*(.6+.8*vN(p*7.)); }',
  kolam: '{ float a=abs(fN(vDunia.xz*1.3)-.5),b=abs(fN(vDunia.xz*2.9+5.)-.5);diffuseColor.rgb*=.62+.9*smoothstep(.09,.0,a)*.5+.5*smoothstep(.08,.0,b)+.25*vN(vDunia.xz*.5); }',
  atap: '{ float a=fN(vDunia.xz*.55),b=fN(vDunia.xz*2.7+4.);diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.42,.38),smoothstep(.45,.85,a)*.6+smoothstep(.55,.85,b)*.32)*(.85+.3*vN(vDunia.xz*3.6)); }',
  jalan: '{ float a=fN(vDunia.xz*.21),b=fN(vDunia.xz*1.4+9.);diffuseColor.rgb*=(.74+.46*a)*(.9+.2*b);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.25,.185),smoothstep(.6,.86,fN(vDunia.xz*.5+31.))*.3); }',
  tanah: `{ vec2 p=vDunia.xz,q=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8);float hi=smoothstep(.76,1.04,diffuseColor.g/max(diffuseColor.r,.001)+(fN(p*.9)-.5)*.35);
    vec3 r=(texture2D(fotoR,p/2.3).rgb+texture2D(fotoR,q/5.9).rgb)/(2.*vec3(0.0801,0.0482,0.0082)),g=(texture2D(fotoT,p/3.1).rgb+texture2D(fotoT,q/7.7).rgb)/(2.*vec3(0.2039,0.1164,0.0544));
    vec3 w=mix(vec3(.20,.155,.095),diffuseColor.rgb,.55+.45*hi);diffuseColor.rgb=w*mix(vec3(1.),mix(g,r,hi),.9)*(.62+.62*fN(p*.13)); }`
};
export const LUBANG = { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3(0, 0, -1)) }; // mulut luweng: tanah di dalam lingkaran ini tidak digambar
export function nyata(m, jenis = 'dinding') {
  m.onBeforeCompile = s => { s.uniforms.bisingT = { value: teksturBising() }; if (jenis === 'tanah') { s.uniforms.lubang = LUBANG; s.uniforms.fotoR = { value: foto.r ??= muat('rumput.webp', 1, true) }; s.uniforms.fotoT = { value: foto.t ??= muat('tanah.webp', 1, true) }; }
    s.vertexShader = 'varying vec3 vDunia,vNDunia;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wd=vec4(transformed,1.);vec3 nd=objectNormal;
      #ifdef USE_INSTANCING
      wd=instanceMatrix*wd;nd=mat3(instanceMatrix)*nd;
      #endif
      vDunia=(modelMatrix*wd).xyz;vNDunia=mat3(modelMatrix)*nd; }`);
    s.fragmentShader = `varying vec3 vDunia,vNDunia;${jenis === 'tanah' ? 'uniform sampler2D fotoR,fotoT;uniform vec3 lubang[6];' : ''}\n${BISING_T}\n` + s.fragmentShader.replace('#include <color_fragment>', (jenis === 'tanah' ? 'for(int i=0;i<6;i++)if(lubang[i].z>0.&&distance(vDunia.xz,lubang[i].xy)<lubang[i].z)discard;\n' : '') + '#include <color_fragment>\n' + USANG[jenis]); if (jenis === 'batu' || jenis === 'daun') s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 aw=abs(normalize(vNDunia));vec2 q=aw.y>.75?vDunia.xz:aw.x>aw.z?vDunia.zy:vDunia.xy;float jd=length(vViewPosition),kd=1.-smoothstep(60.,220.,jd);kd*=aw.y>.75?.22:1.;vec3 T1=aw.y>.75?vec3(1.,0.,0.):aw.x>aw.z?vec3(0.,0.,1.):vec3(1.,0.,0.),T2=aw.y>.75?vec3(0.,0.,1.):vec3(0.,1.,0.);
      #define HB(q) ${jenis === 'batu' ? '(fN((q)*vec2(1.5,3.4)+7.)*.5+vN((q)*5.)*.12)' : '(vN((q)*3.)*.5)'}
      float e=max(.03,jd*.0016),h0=HB(q),h1=HB(q+vec2(e,0.)),h2=HB(q+vec2(0.,e));vec3 gr=(viewMatrix*vec4(T1*(h1-h0)+T2*(h2-h0),0.)).xyz/e;gr-=normal*dot(gr,normal);normal=normalize(normal-gr*kd*.9); }`); };
  m.customProgramCacheKey = () => 'usang-' + jenis; return m;
}

const acak2 = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// Derau yang menyambung di tepi (p = periode)
function derau(x, y, p, s) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = n => ((n % p) + p) % p;
  const a = acak2(m(i), m(j), s), b = acak2(m(i + 1), m(j), s), c = acak2(m(i), m(j + 1), s), d = acak2(m(i + 1), m(j + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const awan = (u, v, p, s, okt = 4) => { let h = 0, a = 0.5, t = 0; for (let i = 0; i < okt; i++) { h += a * derau(u * p, v * p, p, s + i); t += a; a *= 0.5; p *= 2; } return h / t; };
const jepit = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const campur = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

// fn(u, v) mengembalikan [tinggi, [r, g, b], roughness]
function pbr(n, meter, kuat, fn) {
  const H = new Float32Array(n * n), al = new Uint8ClampedArray(n * n * 4), no = new Uint8ClampedArray(n * n * 4), or = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [h, c, r] = fn(x / n, y / n), k = y * n + x, q = k * 4; H[k] = h; al[q] = c[0]; al[q + 1] = c[1]; al[q + 2] = c[2]; al[q + 3] = or[q + 3] = no[q + 3] = 255; or[q] = 150 + 105 * jepit(h); or[q + 1] = 255 * jepit(r); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const g = (a, b) => H[((b + n) % n) * n + (a + n) % n], dx = (g(x - 1, y) - g(x + 1, y)) * kuat, dy = (g(x, y - 1) - g(x, y + 1)) * kuat, l = Math.hypot(dx, dy, 1), q = (y * n + x) * 4; no[q] = (dx / l * 0.5 + 0.5) * 255; no[q + 1] = (dy / l * 0.5 + 0.5) * 255; no[q + 2] = (1 / l * 0.5 + 0.5) * 255; }
  const jadi = (data, warna) => { const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / meter, 1 / meter); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (warna) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const orm = jadi(or); return { map: jadi(al, true), normalMap: jadi(no), roughnessMap: orm, aoMap: orm };
}
// Pola bata: kembalikan [jarak ke nat, id kolom, id baris]
const susun = (u, v, kol, bar, geser = 0.5) => { const b = Math.floor(v * bar), x = u * kol + (b % 2) * geser, k = Math.floor(x), fx = x - k, fy = v * bar - b; return [Math.min(fx, 1 - fx) / kol, Math.min(fy, 1 - fy) / bar, k % kol, b]; };

export function buatTekstur() {
  const N = 256, abu = v => [v, v, v];
  const T = {
    rumput: pbr(N, 2.6, 5, (u, v) => { const a = awan(u, v, 16, 1), b = awan(u, v, 5, 7), h = a * 0.7 + b * 0.3; return [h, abu(150 + 110 * a - 20 * b), 0.93]; }),
    paving: pbr(N, 1.2, 3, (u, v) => { const [a, b, k, r] = susun(u, v, 6, 12), d = Math.min(a, b), n = awan(u, v, 24, 5, 3), lumut = 0.75 * jepit((awan(u, v, 4, 21) - 0.5) * 4), nat = jepit((d - 0.004) / 0.012); const c = campur([112, 107, 90], [104, 118, 72], lumut), t = 118 + 34 * acak2(k, r, 8) + 34 * (n - 0.5); return [nat * 0.8 + n * 0.2, campur(c, [t, t * 0.97, t * 0.9], nat), 0.92 - 0.1 * nat]; }),
    plester: pbr(N, 1.6, 0.55, (u, v) => { const a = awan(u, v, 12, 2), b = awan(u, v, 3, 17), c = awan(u * 1, v, 2, 31); return [derau(u * 85, v * 85, 85, 61) * 0.45 + a * 0.4 + b * 0.15, abu(232 + 10 * a - 5 * b - 4 * c + 5 * derau(u * 90, v * 90, 90, 62)), 0.88 + 0.08 * a]; }),
    bata: pbr(N, 0.96, 8, (u, v) => { const [a, b, k, r] = susun(u, v, 4, 12), d = Math.min(a, b), n = awan(u, v, 20, 4, 3), t = jepit((d - 0.006) / 0.014), q = acak2(k, r, 5); return [t * 0.85 + n * 0.15, campur([168, 158, 142], campur([140, 66, 40], [186, 104, 66], q * 0.7 + n * 0.3), t), 0.9]; }),
    batako: pbr(N, 1.6, 2.4, (u, v) => { const [a, b, k, r] = susun(u, v, 4, 8), d = Math.min(a, b), n = awan(u, v, 24, 6, 3), t = jepit((d - 0.004) / 0.01), kotor = awan(u, v, 3, 41), g = 104 + 24 * acak2(k, r, 9) + 40 * (n - 0.5) - 46 * jepit((kotor - 0.5) * 3); return [t * 0.75 + n * 0.25, campur([102, 98, 90], [g, g * 0.97, g * 0.91], t), 0.95]; }),
    ubin: pbr(N, 1.2, 2.2, (u, v) => { const [a, b, k, r] = susun(u, v, 3, 3, 0), d = Math.min(a, b), t = jepit((d - 0.0035) / 0.004), n = awan(u, v, 9, 6), q = acak2(k, r, 12); return [t, campur([150, 144, 134], [224 + 14 * q + 10 * n, 220 + 14 * q + 9 * n, 210 + 14 * q + 8 * n], t), t ? 0.28 + 0.16 * n : 0.95]; }),
    beton: pbr(N, 2, 1.3, (u, v) => { const a = awan(u, v, 22, 12), b = awan(u, v, 3, 14), c = derau(u * 90, v * 90, 90, 66); return [a * 0.6 + c * 0.4, abu(164 + 22 * a + 12 * c - 16 * jepit((b - 0.5) * 3)), 0.92]; }),
    keramik: pbr(N, 0.6, 3, (u, v) => { const [a, b, k, r] = susun(u, v, 3, 3, 0), d = Math.min(a, b), t = jepit((d - 0.006) / 0.008), n = awan(u, v, 10, 3), q = acak2(k, r, 2); return [t, campur([150, 138, 126], [168 + 24 * q + 16 * n, 74 + 14 * q + 14 * n, 46 + 10 * q], t), t ? 0.34 + 0.12 * n : 0.95]; }),
    kayu: pbr(N, 0.8, 3, (u, v) => { const p = Math.floor(u * 6), f = u * 6 - p, s = derau(u * 60, v * 4, 60, 40 + p % 3), r = Math.sin((s * 2 + v * 2) * Math.PI * 2) * 0.5 + 0.5, t = jepit(Math.min(f, 1 - f) / 0.05); return [t * 0.7 + s * 0.3, abu((168 + 56 * s + 22 * r) * (0.55 + 0.45 * t)), 0.62 + 0.2 * s]; }),
    kain: pbr(128, 0.12, 2, (u, v) => { const h = (Math.sin(u * 201) * Math.sin(v * 201) + 1) / 2; return [h, abu(222 + 30 * h), 0.9]; })
  };
  T.aspal = { map: muat('aspal.webp', 3.4, true), normalMap: muat('aspal_n.webp', 3.4) }; return T;
}

// UV proyeksi kotak dalam meter, supaya ukuran tekstur sama di semua benda
export function uvMeter(g, matriks) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), nm = matriks && new THREE.Matrix3().getNormalMatrix(matriks);
  for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(n, i); if (matriks) { a.applyMatrix4(matriks); b.applyMatrix3(nm); } const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z); if (y > x && y > z) { uv[i * 2] = a.x; uv[i * 2 + 1] = a.z; } else if (x > z) { uv[i * 2] = a.z; uv[i * 2 + 1] = a.y; } else { uv[i * 2] = a.x; uv[i * 2 + 1] = a.y; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
