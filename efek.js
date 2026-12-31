// Rantai efek: adegan HDR -> cahaya volumetrik -> bloom -> color grading.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { BISING } from './pbr.js';

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const bahan = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), vertexShader: VS, fragmentShader, defines, depthTest: false, depthWrite: false, toneMapped: false });

export const NL = 14; // lampu terdekat yang berpendar di kabut
export class Efek {
  constructor(mesin, kamera, surya) {
    Object.assign(this, { mesin, kamera, surya });
    const opsi = { type: THREE.HalfFloatType, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' }; // 4 bita per piksel, separuh RGBA16F
    this.rt = new THREE.WebGLRenderTarget(4, 4, { ...opsi, samples: 4 });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.vol = new THREE.WebGLRenderTarget(4, 4, { ...opsi, depthBuffer: false });
    this.kom = new THREE.WebGLRenderTarget(4, 4, { ...opsi, depthBuffer: false });
    this.UL = { lp: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -900, 0, 1)) }, lc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) }, nl: { value: 0 } };
    // Menyusuri sinar pandang dan memeriksa peta bayangan di tiap langkah: berkas cahaya muncul di sela daun dan atap
    this.mVol = bahan({ tD: null, tS: null, balik: new THREE.Matrix4(), mS: new THREE.Matrix4(), kam: new THREE.Vector3(), arah: new THREE.Vector3(), warna: new THREE.Color(), padat: 1, t: 0 }, `
      #include <packing>
      varying vec2 vUv;uniform sampler2D tD,tS;uniform mat4 balik,mS;uniform vec3 kam,arah,warna;uniform float padat,t;
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){
        float d=texture2D(tD,vUv).r;vec4 w=balik*vec4(vec3(vUv,d)*2.-1.,1.);vec3 v=w.xyz/w.w-kam;float L=length(v);vec3 r=v/L;L=min(L,46.);
        float s=L/float(LANGKAH),g=ign(gl_FragCoord.xy),a=0.;
        for(int i=0;i<LANGKAH;i++){vec3 p=kam+r*(s*(float(i)+g));vec4 q=mS*vec4(p,1.);vec3 c=q.xyz/q.w;float n=1.;
          if(c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.&&c.z<1.)n=step(c.z-.0025,unpackRGBAToDepth(texture2D(tS,c.xy)));
          float kabut=exp(-max(p.y+.2,0.)*.17)*(.75+.25*sin(p.x*.35+t*.12)*sin(p.z*.4-t*.09));a+=n*kabut;}
        float m=dot(r,arah),f=.10+.9*pow(max(m,0.),5.)+.25*max(m,0.);
        gl_FragColor=vec4(warna*(a*s*padat*f),1.);
      }`, { LANGKAH: 22 });
    // Perata setengah resolusi: menghapus pola acak pada berkas cahaya dan oklusi, menjaga batas benda
    this.volR = this.vol.clone(); this.aoR = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.mRV = bahan({ tV: null, px: new THREE.Vector2() }, `varying vec2 vUv;uniform sampler2D tV;uniform vec2 px;void main(){vec3 v=vec3(0.);for(int i=0;i<2;i++)for(int j=0;j<2;j++)v+=texture2D(tV,vUv+(vec2(float(i),float(j))*2.-.5-.5)*px).rgb;gl_FragColor=vec4(v*.25,1.);}`);
    this.mRO = bahan({ tO: null, px: new THREE.Vector2() }, `varying vec2 vUv;uniform sampler2D tO;uniform vec2 px;void main(){vec2 p=texture2D(tO,vUv).rg;float o=0.,w=0.;for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){vec2 q=texture2D(tO,vUv+vec2(float(i),float(j))*px).rg;float k=exp(-abs(q.g-p.g)*90.)+1e-3;o+=q.r*k;w+=k;}gl_FragColor=vec4(o/w,p.g,0.,1.);}`);
    this.mKom = bahan({ tA: null, tV: null, tO: null, tD: null, px: new THREE.Vector2(), balik: new THREE.Matrix4(), kam: new THREE.Vector3(), kabutW: new THREE.Color(), kabutK: 0, t: 0, bobot: 1, dekat: 0.1, tL: null, kL: 0, bL: new THREE.Vector4() }, `varying vec2 vUv;uniform sampler2D tA,tV,tO,tD;uniform vec2 px;uniform mat4 balik;uniform vec3 kam,kabutW;uniform float kabutK,t,bobot,dekat,kL;uniform sampler2D tL;uniform vec4 bL;uniform vec4 lp[NL];uniform vec3 lc[NL];uniform int nl;${BISING}
      void main(){float dz=texture2D(tD,vUv).r,z=sqrt(min(dekat/max(1.-dz,1e-6)/100.,1.)),o=0.,w=0.;vec3 v=vec3(0.);for(int i=0;i<2;i++)for(int j=0;j<2;j++){vec2 q=texture2D(tO,vUv+(vec2(float(i),float(j))-.5)*px).rg;float k=exp(-abs(q.g-z)*90.)+1e-3;o+=q.r*k;v+=texture2D(tV,vUv+(vec2(float(i),float(j))-.5)*px).rgb*k;w+=k;}
        o=mix(1.,o/w,.85);vec3 c=min(texture2D(tA,vUv).rgb,vec3(48.));c=c*mix(vec3(o),vec3(1.),min(c*.12,1.))+v/w;
        // Kabut: selimut tipis di dekat tanah, lalu pendar tiap lampu dihitung langsung dari jarak sinar pandang ke lampunya
        vec4 q=balik*vec4(vec3(vUv,dz)*2.-1.,1.);vec3 a=q.xyz/q.w-kam;float L=length(a);vec3 r=a/L;
        if(kL>0.&&dz<1.){vec3 P=kam+a;vec2 u=(P.xz-bL.xy)*bL.zw;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)c+=(mix(min(c,vec3(.4)),vec3(dot(min(c,vec3(.4)),vec3(.3,.5,.2))),.35)*6.+.014)*texture2D(tL,u).rgb*kL*exp(-max(P.y-1.,0.)*.12);} // cahaya lampu jalan pada rumah, pohon, dan tanah
        if(kabutK>0.)c=mix(c,kabutW*(1.+1.5*exp(-max(r.y,0.)*9.)),1.-exp(-min(L,260.)*kabutK));
        if(nl>0){L=min(L,160.);vec3 u=vec3(0.);for(int i=0;i<NL;i++){if(i>=nl)break;vec3 e=kam-lp[i].xyz;float b=dot(r,e),h=sqrt(max(dot(e,e)-b*b,0.))+.1,I=(atan((L+b)/h)-atan(b/h))/h;vec3 s=e+r*clamp(-b,0.,L);u+=lc[i]*I*mix(1.,mix(.22,1.,smoothstep(-.05,.6,-s.y/(length(s)+.02))),lp[i].w);}
          c+=u*.0085*(.72+.56*fN(vec2(dot(r,vec3(3.,1.,2.))*3.+t*.05,r.y*6.)));}
        gl_FragColor=vec4(c*bobot,1.);}`, { NL }); Object.assign(this.mKom.uniforms, this.UL);
    this.mWarna = bahan({ tA: null, paparan: 1, gelap: new THREE.Color(1, 1, 1), terang: new THREE.Color(1, 1, 1), jenuh: 1.08, kontras: 1.06, vinyet: 0.26, t: 0, mini: 0, rasio: 1, px: new THREE.Vector2(), tajam: 0.22 }, `
      varying vec2 vUv;uniform sampler2D tA;uniform vec2 px;uniform float tajam;uniform float paparan,jenuh,kontras,vinyet,t,mini,rasio;uniform vec3 gelap,terang;
      vec3 lensa(vec2 u){float r=mini*smoothstep(.09,.46,abs(u.y-.47))*.0125;vec3 c=texture2D(tA,u).rgb;if(r<.0004){
      #ifdef HALUSKAN
      {vec3 L=vec3(.299,.587,.114);
      #define Y(q) dot((q)/(1.+(q)),L)
      float nw=Y(texture2D(tA,u-px).rgb),ne=Y(texture2D(tA,u+vec2(px.x,-px.y)).rgb),sw=Y(texture2D(tA,u+vec2(-px.x,px.y)).rgb),se=Y(texture2D(tA,u+px).rgb),m=Y(c),lo=min(m,min(min(nw,ne),min(sw,se))),hi=max(m,max(max(nw,ne),max(sw,se)));
      if(hi-lo>max(.035,hi*.12)){vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));float k=1./(min(abs(d.x),abs(d.y))+max((nw+ne+sw+se)*.03125,.0078));d=clamp(d*k,-8.,8.)*px;vec3 A=.5*(texture2D(tA,u-d/6.).rgb+texture2D(tA,u+d/6.).rgb),B=A*.5+.25*(texture2D(tA,u-d*.5).rgb+texture2D(tA,u+d*.5).rgb);float y=Y(B);return y<lo||y>hi?A:B;}}
      #endif
      vec3 a=texture2D(tA,u+vec2(px.x,0.)).rgb,b=texture2D(tA,u-vec2(px.x,0.)).rgb,d=texture2D(tA,u+vec2(0.,px.y)).rgb,e=texture2D(tA,u-vec2(0.,px.y)).rgb,lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e)));return clamp(c+(c-(a+b+d+e)*.25)*tajam*2.,lo*.92,hi*1.08);}float n=1.,g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.28;for(int i=0;i<26;i++){float a=float(i)*2.39996+g,q=sqrt((float(i)+.5)/26.)*r;vec3 s=min(texture2D(tA,u+vec2(cos(a)/rasio,sin(a))*q).rgb,vec3(3.));c+=s;n+=1.;}return c/n;}
      vec3 rrt(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
      vec3 aces(vec3 c){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);return clamp(B*rrt(A*(c/.6)),0.,1.);}
      void main(){
        vec3 c=aces(lensa(vUv)*paparan);
        float l=dot(c,vec3(.2126,.7152,.0722));
        c*=mix(gelap,terang,smoothstep(.02,.62,l));           // bayangan dan sorotan diberi rona berbeda
        l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,jenuh);
        c=mix(vec3(.18),c,kontras);c=max(c,0.);
        vec2 q=vUv-.5;c*=1.-vinyet*smoothstep(.18,.78,dot(q,q)*2.);
        c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
        c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.004;
        gl_FragColor=vec4(c,1.);
      }`);
    // Oklusi ambien: sudut dan celah yang terhalang jadi lebih gelap
    this.ao = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.mAo = bahan({ tD: null, proy: new THREE.Matrix4(), balikP: new THREE.Matrix4(), px: new THREE.Vector2() }, `
      varying vec2 vUv;uniform sampler2D tD;uniform mat4 proy,balikP;uniform vec2 px;
      vec3 P(vec2 u){vec4 v=balikP*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.);return v.xyz/v.w;}
      void main(){vec3 p=P(vUv);float z=-p.z;if(z>60.){gl_FragColor=vec4(1.,sqrt(min(z/100.,1.)),0.,1.);return;}
        vec3 a=P(vUv+vec2(px.x,0.))-p,b=p-P(vUv-vec2(px.x,0.)),c=P(vUv+vec2(0.,px.y))-p,d=p-P(vUv-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
        float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,o=0.,w=0.;
        for(int i=0;i<CONTOH;i++){float f=(float(i)+.5)/float(CONTOH),R=mix(.12,1.5,f*f),s=g+float(i)*2.39996;vec2 u=vUv+vec2(cos(s)*proy[0][0],sin(s)*proy[1][1])*R*.5/max(z,.6);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)continue;vec3 v=P(u)-p;float l=length(v);
          float k=smoothstep(R*2.6+.05,R*.9,l);o+=max(dot(n,v)/(l+1e-4)-.09-z*.0012,0.)*k;w+=1.;}
        gl_FragColor=vec4(mix(clamp(1.-o/max(w,1.)*2.5,0.,1.),1.,smoothstep(25.,58.,z)),sqrt(min(z/100.,1.)),0.,1.);}`, { CONTOH: 14 });
    // Pendar: gambar diperkecil bertahap lalu dibesarkan lagi, hasilnya bulat dan lembut
    const S = '#define S(x,y) texture2D(tA,vUv+vec2(x,y)*px).rgb\n', TB = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true };
    this.mTurun = bahan({ tA: null, px: new THREE.Vector2(), awal: 0 }, `varying vec2 vUv;uniform sampler2D tA;uniform vec2 px;uniform float awal;\n${S}void main(){vec3 c=S(0.,0.)*.125+(S(-1.,1.)+S(1.,1.)+S(-1.,-1.)+S(1.,-1.))*.125+(S(-2.,0.)+S(2.,0.)+S(0.,2.)+S(0.,-2.))*.0625+(S(-2.,2.)+S(2.,2.)+S(-2.,-2.)+S(2.,-2.))*.03125;if(awal>.5){c=min(c,vec3(40.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(.8,2.3,l);}gl_FragColor=vec4(c,1.);}`);
    this.mNaik = Object.assign(bahan({ tA: null, px: new THREE.Vector2(), k: 1 }, `varying vec2 vUv;uniform sampler2D tA;uniform vec2 px;uniform float k;\n${S}void main(){gl_FragColor=vec4((S(0.,0.)*4.+(S(-1.,0.)+S(1.,0.)+S(0.,1.)+S(0.,-1.))*2.+S(-1.,1.)+S(1.,1.)+S(-1.,-1.)+S(1.,-1.))/16.*k,1.);}`), TB);
    this.pir = []; this.kuatPendar = 0.075; this.mSalin = bahan({ tA: null, k: 1 }, 'varying vec2 vUv;uniform sampler2D tA;uniform float k;void main(){gl_FragColor=vec4(texture2D(tA,vUv).rgb*k,1.);}'); this.mTambah = Object.assign(this.mSalin.clone(), TB);
    this.fs = new FullScreenQuad(); this.volumetrik = true;
  }
  ukur(w, h) { this.mWarna.uniforms.rasio.value = w / h; this.rt.setSize(w, h); this.kom.setSize(w, h); this.vol.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); for (const x of [this.ao, this.aoR, this.volR]) x.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.mRV.uniforms.px.value.set(2 / w, 2 / h); this.mRO.uniforms.px.value.set(2 / w, 2 / h); this.mAo.uniforms.px.value.set(1 / w, 1 / h); this.pir.forEach(x => x.dispose()); this.pir = []; for (let k = 1; k < 9 && (h >> k) > 3; k++) this.pir.push(new THREE.WebGLRenderTarget(Math.max(2, w >> k), Math.max(2, h >> k), { type: THREE.HalfFloatType, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F', depthBuffer: false })); this.mWarna.uniforms.px.value.set(1 / w, 1 / h); this.mKom.uniforms.px.value.set(2 / w, 2 / h); }
  miniatur(m) { this.mWarna.uniforms.mini.value = m; }
  mutu(langkah, contoh) { this.mVol.defines.LANGKAH = langkah; this.mVol.needsUpdate = true; if (contoh) delete this.mWarna.defines.HALUSKAN; else this.mWarna.defines.HALUSKAN = ''; this.mWarna.needsUpdate = true; this.mAo.defines.CONTOH = contoh > 2 ? 12 : 7; this.mAo.needsUpdate = true; if (this.rt.samples !== contoh) { this.rt.samples = contoh; this.rt.dispose(); } }
  tahap(m, ke) { this.fs.material = m; this.mesin.setRenderTarget(ke); this.fs.render(this.mesin); }
  pendar(sumber) { // hasilnya ditambahkan ke gambar sumber
    const { mesin, mTurun: T, mNaik: N, pir } = this, B = [0.5, 0.6, 0.75, 0.85, 0.9, 0.85, 0.7, 0.5]; let a = sumber; pir.forEach((r, k) => { T.uniforms.tA.value = a.texture; T.uniforms.px.value.set(1 / a.width, 1 / a.height); T.uniforms.awal.value = k ? 0 : 1; this.tahap(T, r); a = r; });
    const ac = mesin.autoClear; mesin.autoClear = false; for (let k = pir.length - 1; k >= 0; k--) { N.uniforms.tA.value = pir[k].texture; N.uniforms.px.value.set(1 / pir[k].width, 1 / pir[k].height); N.uniforms.k.value = k ? B[k] : this.kuatPendar; this.tahap(N, k ? pir[k - 1] : sumber); } mesin.autoClear = ac;
  }
}
