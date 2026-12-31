// Laut: ombak yang meninggi, pecah, lalu menyapu pasir. Permukaannya dari tekstur riak dan buih yang dihitung sekali di awal, tanpa berkas gambar.
import * as THREE from 'three';
import { pecah } from './hemat.js';

const N = 256, jepit = (x, a, b) => Math.min(b, Math.max(a, x)); let tekstur = null;
// Dua tekstur yang menyambung di tepi. riak: kemiringan (RG) dan tinggi (B). buih: jaring busa (R), awan (G), gelembung (B)
function buatTekstur() {
  if (tekstur) return tekstur; let benih = 7; const acak = () => { benih = Math.imul(benih ^ benih >>> 15, benih | 1); benih ^= benih + Math.imul(benih ^ benih >>> 7, benih | 61); return ((benih ^ benih >>> 14) >>> 0) / 4294967296; };
  const pasang = d => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const G = Array.from({ length: 34 }, (_, i) => { const f = 2 + Math.floor(i * 0.62), a = acak() * 6.283; let x = Math.round(Math.cos(a) * f), y = Math.round(Math.sin(a) * f); if (!x && !y) x = f; const k = Math.hypot(x, y); return [x, y, acak() * 6.283, 1 / k ** 1.15]; }), D = new Uint8Array(N * N * 4), H = new Float32Array(N * N), sx = new Float32Array(N * N), sy = new Float32Array(N * N); let m = 0;
  const sn = new Float32Array(N), cs = new Float32Array(N); for (let i = 0; i < N; i++) { sn[i] = Math.sin(i / N * 6.2831853); cs[i] = Math.cos(i / N * 6.2831853); }
  for (const [x, y, f, a] of G) { const cf = Math.cos(f), sf = Math.sin(f); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = ((x * i + y * j) % N + N) % N, s = sn[q] * cf + cs[q] * sf, c = cs[q] * cf - sn[q] * sf, k = j * N + i; H[k] += a * s; sx[k] += a * x * c; sy[k] += a * y * c; } } for (let k = 0; k < N * N; k++) m = Math.max(m, Math.abs(sx[k]), Math.abs(sy[k])); let mh = 0; for (const v of H) mh = Math.max(mh, Math.abs(v)); for (let k = 0; k < N * N; k++) { D[k * 4] = 128 + sx[k] / m * 127; D[k * 4 + 1] = 128 + sy[k] / m * 127; D[k * 4 + 2] = 128 + H[k] / mh * 127; D[k * 4 + 3] = 255; }
  // Busa: tepi antarsel (jarak kedua dikurangi jarak pertama) membentuk jaring seperti buih yang meregang
  const sel = (n, geser) => { const P = Array.from({ length: n * n }, () => [acak(), acak()]); return (u, v) => { const x = u * n, y = v * n, a = Math.floor(x), b = Math.floor(y); let p = 9, q = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const c = P[((b + j + n) % n) * n + (a + i + n) % n], d = Math.hypot(a + i + 0.5 + (c[0] - 0.5) * geser - x, b + j + 0.5 + (c[1] - 0.5) * geser - y); if (d < p) { q = p; p = d; } else if (d < q) q = d; } return [p, q]; }; }, A = sel(7, 0.95), B = sel(17, 0.95), C = sel(40, 0.9), kisi = [4, 9, 19, 41].map(n => [n, Array.from({ length: n * n }, acak)]), awan = (u, v) => { let s = 0, w = 0.5; for (const [n, P] of kisi) { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), q = (p, r) => P[((j + r) % n) * n + (i + p) % n]; s += w * ((q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b); w *= 0.52; } return s / 0.97; }, E = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N, k = (j * N + i) * 4, w = awan(u, v), uu = (u + 0.03 * Math.sin(v * 12.566) + 1) % 1, vv = (v + 0.03 * Math.sin(u * 18.85) + 1) % 1, [a, b] = A(uu, vv), [c, d] = B(uu, vv), [e, f] = C(u, v); const jaring = Math.max(1 - (b - a) * 3.1, (1 - (d - c) * 2.6) * 0.82, (1 - (f - e) * 2.2) * 0.55); E[k] = jepit(jaring, 0, 1) * 255; E[k + 1] = jepit(w, 0, 1) * 255; E[k + 2] = jepit(1 - e * 1.5, 0, 1) * 255; E[k + 3] = 255; }
  return tekstur = { riak: pasang(D), buih: pasang(E) };
}

const UMUM = `uniform float t;
  float h1(float n){return fract(sin(n*91.7)*4745.35);}float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
  // s: jarak dari garis pantai ke arah laut (m). Hasil: letak di dalam satu ombak, nomor ombak, tinggi ombak, geser fase
  vec4 ombak(vec2 p,float s){float o=1.05*n2(p*.0095+40.)+.28*n2(p*.034+9.),G=2.6*log(1.+max(s,0.)/28.)+o+t/7.2,id=floor(G);
    float a=mix(.2,1.3,smoothstep(210.,62.,s))*smoothstep(-3.,40.,s)*(.5+.65*h1(mod(id,97.)+3.))*(.45+.8*n2(p*.017+mod(id,13.)*3.7));return vec4(G-id,mod(id,97.),a,o);}
  float hadap(vec2 a){return mix(.1,1.,smoothstep(.12,.82,a.y));} // laut lepas ada di selatan: pantai di sisi teluk yang terlindung ombaknya kecil
  float bentuk(float u){return u<.5?smoothstep(.33,.5,u):(exp(-(u-.5)*6.)-.0498)/.9502;}
  float sapuan(float o){float k=.5+.5*sin(6.2832*(o+t/7.2)-.6);return 1.4+5.2*k*sqrt(k);}`;
const VS = `attribute float s,dasarY;attribute vec2 arahL;attribute float lepas;uniform vec2 tg;uniform float muka;varying float vS,vD;varying vec2 vA,vP;varying vec3 vW;${UMUM}
  void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;float naik=p.y-position.y;vP=position.xz-tg;vS=s;vA=arahL;float y=muka;if(lepas>0.){vec4 o=ombak(vP,s);o.z*=hadap(arahL);y+=(bentuk(o.x)-.12)*o.z*lepas;}
    if(s<9.)y=max(y,dasarY+.045);vD=max(.015,y-dasarY);p.y=y+naik;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const FS = `uniform float malam,dekatK,jauhK,rinci;uniform vec3 kabut,arah,sinar,langit;uniform sampler2D riak,buih;uniform vec4 petakL[4];varying float vS,vD;varying vec2 vA,vP;varying vec3 vW;uniform vec2 tg;${UMUM}
  void main(){
    if(rinci<.5)for(int i=0;i<4;i++){vec2 q=abs(vP+tg-petakL[i].xy);if(petakL[i].z>0.&&max(q.x,q.y)<petakL[i].z&&vS<petakL[i].w)discard;}
    vec3 V=cameraPosition-vW;float d=length(V);V/=d;float s=vS;vec4 o=ombak(vP,s);float hd=hadap(vA);o.z*=hd;float R=sapuan(o.w),u=o.x,id=o.y,tepi=s+R+(texture2D(buih,vP*.11).g-.5)*2.2;
    float terang=max(arah.y,.12);vec3 cahaya=sinar*.3*terang+langit*.72;
    if(tepi<0.){ // pasir yang baru ditinggal air: gelap dan mengilap
      float b=smoothstep(-6.8,0.,s+1.2)*smoothstep(-9.,-1.,tepi-1.);if(b<.02)discard;vec3 H=normalize(V+arah);float f=pow(1.-max(V.y,0.),4.);vec3 c=mix(vec3(.10,.072,.045)*cahaya,mix(kabut,langit,.35)*.8,.1+.7*f)+sinar*pow(max(H.y,0.),60.)*.12;gl_FragColor=vec4(mix(c,kabut,smoothstep(dekatK,jauhK,d)),b*(.52+.3*f));return;}
    // Riak tiga ukuran yang saling melintas
    vec2 p=vP;vec2 a=texture2D(riak,p/6.1+vec2(t*.045,t*.03)).rg-.5,b=texture2D(riak,p.yx/15.7+vec2(-t*.021,t*.026)).rg-.5,c=texture2D(riak,p/47.+vec2(t*.011,-t*.008)).rg-.5,e=texture2D(riak,p.yx/171.-vec2(t*.003,0.)).rg-.5;float tenang=mix(.35,1.,smoothstep(0.,30.,s));
    vec2 g=(a*.62*exp(-d/150.)+b.yx*.62*exp(-d/600.)+c*.46+e.yx*.4)*tenang;
    // Kemiringan ombak besar
    float eps=.012,hh=bentuk(u),dh=(bentuk(min(u+eps,.9999))-bentuk(max(u-eps,0.)))/(2.*eps),dG=2.6/(28.+max(s,0.)),mr=clamp(dh*dG*o.z,-1.4,1.4)*(.22+.78*exp(-d/95.))*exp(-d/900.);g+=-vA*mr;
    vec3 n=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(n,V),.02),F=.02+.98*pow(1.-nv,5.);F=min(F,.82);vec3 r=reflect(-V,n);r.y=abs(r.y);
    vec3 sk=mix(kabut*1.02,langit*vec3(.52,.64,.86)+kabut*.14,smoothstep(.02,.55,r.y));sk+=sinar*(.035*pow(max(dot(r,arah),0.),6.)+.12*pow(max(dot(r,arah),0.),40.))*(1.-malam*.8);
    // Warna badan air: dasar pasir yang makin hilang ke dalam, lalu hijau kebiruan
    float dp=vD+hh*o.z*.5,ln=dp/max(.3,nv);vec3 serap=exp(-ln*vec3(.95,.24,.2)),k=vec3(.36,.27,.16)*serap+mix(vec3(.018,.135,.13),vec3(.007,.05,.085),smoothstep(8.,120.,s))*(.8+.45*texture2D(buih,p/210.).g)*(1.-exp(-ln*.55));k*=cahaya*1.15;
    k+=vec3(.05,.36,.29)*smoothstep(.35,1.,hh)*smoothstep(.25,.95,o.z)*smoothstep(150.,55.,s)*(.25+.75*max(0.,dot(-V.xz,arah.xz)))*(sinar*.2+langit*.3); // punggung ombak tembus cahaya
    vec3 w=mix(k,sk,F);vec3 H=normalize(V+arah);w+=sinar*pow(max(dot(n,H),0.),420.)*1.8*(1.-malam*.75)*exp(-d/2600.)+sinar*pow(max(dot(n,H),0.),70.)*.07*(1.-malam*.7);
    // Buih: puncak yang pecah, jejak di belakangnya, sisa buih, dan tepi sapuan
    float pecah=smoothstep(78.,48.,s)*smoothstep(-3.,6.,s)*smoothstep(.46,.7,n2(vP*.017+id*5.1)*.8+.2*n2(vP*.07+id)+.34*smoothstep(44.,12.,s))*smoothstep(.15,.8,hd),bl=u-.5,jejak=mix(.06,.26,smoothstep(62.,14.,s))*(.55+.9*n2(vP*.05+id*2.3));
    vec2 geser=vA*(-t*.55+hh*1.2)+(texture2D(riak,p/11.+t*.01).rg-.5)*2.6+(texture2D(riak,p.yx/3.1).rg-.5)*.55;vec4 T1=texture2D(buih,(p+geser)/5.3),T2=texture2D(buih,(p.yx+geser.yx)/13.9);float awan=texture2D(buih,p/33.+t*.004).g,jar=T1.r*(.42+.42*T2.g)+T2.r*(.2+.34*T1.g);
    float gulung=pecah*smoothstep(-.1,-.012,bl+(T2.g-.5)*.05)*(1.-smoothstep(jejak*.35,jejak,bl+(T1.g-.5)*.1)),sisa=pecah*step(0.,bl)*exp(-bl*4.2)*1.05+smoothstep(52.,4.,s)*.27*smoothstep(.34,.66,awan);
    float bu=max(smoothstep(.12,.55,gulung*(.62+.75*T1.g+.25*T1.b)),smoothstep(1.02-sisa,1.32-sisa*.75,jar+.28*T1.g));
    float ujung=smoothstep(1.5,.15,abs(tepi-.55))*smoothstep(12.,0.,s)*(.45+.75*T1.r);bu=max(bu,smoothstep(.3,.75,ujung));bu=max(bu,smoothstep(7.,0.,tepi)*smoothstep(.7,.98,jar+.12)*.75);
    bu*=mix(1.,.8,smoothstep(300.,1600.,d));vec3 wb=(sinar*.34*max(dot(normalize(vec3(-g.x*1.6,1.,-g.y*1.6)),arah),.08)+langit*.86)*(.74+.26*T1.b+.12*T1.r);w=mix(w,wb*mix(1.,.85,malam),clamp(bu,0.,.96));
    float tebal=smoothstep(0.,.75,tepi);float kb=smoothstep(dekatK,jauhK,d);gl_FragColor=vec4(mix(w,kabut,kb),mix(tebal*.93,1.,smoothstep(.05,.4,vD)));}`;

export function bangunLaut(kota, bumi, { dasar, akar, hp, seragam, air, P, H, nx, nz, gx, gz }) {
  const T = buatTekstur(), jauhDari = (x, z) => Math.min(...kota.titik.map(([a, b]) => Math.hypot(a - x, b - z))), utama = kota.titik.reduce((o, [x, z]) => { const d = Math.abs(bumi.laut(x, z)); return !o || d < o.d ? { d, x, z } : o; }, null), tg = new THREE.Vector2(Math.round(utama.x), Math.round(utama.z)), petak = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -1, 0)), U = { ...seragam, riak: { value: T.riak }, buih: { value: T.buih }, tg: { value: tg }, petakL: { value: petak }, muka: { value: dasar + 0.12 } };
  const bahan = rinci => new THREE.ShaderMaterial({ transparent: true, uniforms: { ...U, rinci: { value: rinci } }, vertexShader: VS, fragmentShader: FS }), pasang = (pos, s, dy, ar, lp, ix, m) => { const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', pos, 3], ['s', s, 1], ['dasarY', dy, 1], ['arahL', ar, 2], ['lepas', lp, 1]]) g.setAttribute(k, new THREE.BufferAttribute(v, n)); g.setIndex(ix); const o = new THREE.Mesh(g, m); o.layers.set(1); o.renderOrder = 3; akar.add(o); (bumi.airM ??= []).push(...pecah(o, m.uniforms.rinci.value ? 110 : 3000, 8)); };
  const halus = (d, f) => d < 4 ? d : d + (f() - d) * THREE.MathUtils.smoothstep(d, 4, 18);
  const arahDi = (x, z, e) => { const a = -(bumi.laut(x + e, z) - bumi.laut(x - e, z)), b = -(bumi.laut(x, z + e) - bumi.laut(x, z - e)), l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
  { // Laut lepas memakai kisi tanah
    const n = nx * nz, pos = new Float32Array(n * 3), s = new Float32Array(n), dy = new Float32Array(n), ar = new Float32Array(n * 2), lp = new Float32Array(n), ada = new Uint8Array(n); for (const k of air) ada[k] = 1;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (!ada[k]) continue; const x = gx[i], z = gz[j]; pos.set([x, dasar + 0.12, z], k * 3); dy[k] = dasar + H[k]; const dekat = jauhDari(x, z) < 1600; s[k] = dekat ? halus(-bumi.laut(x, z), () => bumi.ombakDi(x, z)) : Math.max(0, (-H[k] - 0.6) / 0.035); if (dekat) ar.set(arahDi(x, z, 12), k * 2); else ar[k * 2 + 1] = 1; }
    pasang(pos, s, dy, ar, lp, air, bahan(0));
  }
  // Petak rapat di depan pantai pilihan: di sini ombaknya benar-benar naik turun
  let ke = 0; for (const [x0, z0] of kota.titik) { if (ke > 3 || Math.abs(bumi.laut(x0, z0)) > 260) continue; let o = null; for (const [[a, b], [c, e]] of bumi.pantai) { const l = (c - a) ** 2 + (e - b) ** 2 || 1, t = jepit(((x0 - a) * (c - a) + (z0 - b) * (e - b)) / l, 0, 1), x = a + (c - a) * t, z = b + (e - b) * t, d = Math.hypot(x0 - x, z0 - z); if (!o || d < o.d) o = { d, x, z }; }
    const L = hp ? 150 : 190, q = hp ? 2 : 1.5, n = Math.round(L * 2 / q) + 1, maks = 150, X = Math.round(o.x), Z = Math.round(o.z), pos = new Float32Array(n * n * 3), s = new Float32Array(n * n), dy = new Float32Array(n * n), ar = new Float32Array(n * n * 2), lp = new Float32Array(n * n), ix = [], LJ = 4, nj = Math.ceil((n - 1) / LJ) + 1, J = new Float32Array(nj * nj).fill(-1), titikJ = (i, j) => J[j * nj + i] >= 0 ? J[j * nj + i] : J[j * nj + i] = bumi.ombakDi(X - L + i * LJ * q, Z - L + j * LJ * q), jarang = (i, j) => { const a = Math.min(nj - 2, Math.floor(i / LJ)), b = Math.min(nj - 2, Math.floor(j / LJ)), u = i / LJ - a, v = j / LJ - b; return (titikJ(a, b) * (1 - u) + titikJ(a + 1, b) * u) * (1 - v) + (titikJ(a, b + 1) * (1 - u) + titikJ(a + 1, b + 1) * u) * v; }; petak[ke++].set(X, Z, L - 0.5, maks - 1);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = X - L + i * q, z = Z - L + j * q; pos.set([x, dasar + 0.12, z], k * 3); s[k] = halus(-bumi.laut(x, z), () => jarang(i, j)); dy[k] = bumi.h(x, z) + (kota.diBlok(x, z) ? 0 : dasar); const e = Math.min(L - Math.abs(x - X), L - Math.abs(z - Z), maks - s[k]); lp[k] = THREE.MathUtils.smoothstep(e, 0, 34); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, a = s[j * n + Math.min(n - 1, i + 2)] - s[j * n + Math.max(0, i - 2)], b = s[Math.min(n - 1, j + 2) * n + i] - s[Math.max(0, j - 2) * n + i], l = Math.hypot(a, b) || 1; ar[k * 2] = a / l; ar[k * 2 + 1] = b / l; if (i < n - 1 && j < n - 1) { const m = Math.max(s[k], s[k + 1], s[k + n], s[k + n + 1]), r = Math.min(s[k], s[k + 1], s[k + n], s[k + n + 1]); if (m > -10 && r < maks) ix.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); } }
    if (ix.length) pasang(pos, s, dy, ar, lp, ix, bahan(1));
  }
}
