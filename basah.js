// Permukaan basah: genangan dari derau, riak hujan, dan pantulan datar yang makin kabur makin jauh bendanya.
import * as THREE from 'three';
import { BISING_T, teksturBising } from './pbr.js';

const M4 = () => ({ value: new THREE.Matrix4() }), A = v => ({ value: v });
export const U = { tR: A(null), tRD: A(null), mVP: M4(), mVPi: M4(), wkt: A(0), benih: A(0), hujan: A(0), tinggiR: A(400), basahK: A(0.8), kuatR: A(1), langitR: A(new THREE.Color('#8a7a86')) };

// jenis: aspal, paving, beton, cat (marka jalan)
export function basah(m, jenis = 'aspal', taps = 3) {
  m.normalScale.setScalar(jenis === 'aspal' ? 0.4 : jenis === 'beton' ? 0.22 : 0.6); m.customProgramCacheKey = () => 'basah-' + jenis + taps;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { bisingT: { value: teksturBising() } });
    s.vertexShader = 'varying vec3 vDunia;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvDunia=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = `varying vec3 vDunia;uniform sampler2D tR,tRD;uniform mat4 mVP,mVPi;uniform float wkt,benih,hujan,tinggiR,basahK,kuatR;uniform vec3 langitR;\n${BISING_T}
      vec2 hh(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
      vec2 riak(vec2 w){vec2 g=vec2(0.);for(int k=0;k<2;k++){vec2 p=w*(k==0?3.1:5.3)+float(k)*17.3,i=floor(p);float h=hh(i).x*7.;vec2 c=i+.25+.5*hh(i+floor(wkt*1.6+h)*3.7);float f=fract(wkt*1.6+h),d=length(p-c),a=d-f*.42;g+=(p-c)/(d+1e-3)*sin(a*46.)*exp(-a*a*190.)*(1.-f)*(1.-f);}return g;}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 w=vDunia.xz;float jr=distance(vDunia,cameraPosition),na=fN(w*.21),nb=fN(w*1.4+9.),nc=fN(w*.62+17.);
        diffuseColor.rgb*=(.62+.62*na)*(.86+.28*nb);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.17,.13),smoothstep(.6,.86,fN(w*.5+31.))*.25);
        float gen=smoothstep(${jenis === 'aspal' ? '.485,.545' : jenis === 'paving' ? '.52,.575' : '.53,.58'},fN(w*.17+3.)*.66+nc*.34)*basahK;
        ${jenis === 'aspal' ? 'float rt=abs(fN(w*.37+40.)-.5);diffuseColor.rgb*=mix(.5,1.,smoothstep(.0,.007,rt));{vec2 q=floor(w*vec2(.11,.13)+vec2(3.1,.6));diffuseColor.rgb*=hh(q).x>.84?.74:1.;}' : ''}
        ${jenis === 'cat' ? 'diffuseColor.rgb*=mix(.45,1.,smoothstep(.34,.5,fN(w*3.)));gen*=.7;' : ''}
        diffuseColor.rgb*=mix(1.,.56,basahK)*(1.-.5*gen);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,mix(.42,.1,gen),basahK);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 nW=normalize((vec4(normal,0.)*viewMatrix).xyz);if(nW.y<0.)nW=-nW;nW=normalize(mix(nW,vec3(0.,1.,0.),max(gen*.97,smoothstep(8.,45.,jr)*.8)));if(hujan>.01&&jr<11.)nW.xz+=riak(w)*(1.-smoothstep(3.,11.,jr))*hujan*mix(.05,.2,gen);
        nW=normalize(nW);normal=normalize((viewMatrix*vec4(nW,0.)).xyz);`)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance*=0.;')
      .replace('#include <opaque_fragment>', `
        {vec3 V=normalize(cameraPosition-vDunia),z=langitR;float c0=clamp(dot(V,nW),0.,1.),F=mix(.045,1.,pow(1.-c0,mix(4.6,3.4,gen)));
        if(kuatR>.01){vec4 a=mVP*vec4(vDunia,1.);vec2 u0=clamp(a.xy/a.w*.5+.5,.002,.998);vec4 h=mVPi*vec4(vec3(u0,texture2D(tRD,u0).r)*2.-1.,1.);float d=clamp(distance(h.xyz/h.w,vDunia),.2,70.),al=mix(.085,.006,gen),lod=clamp(log2(al*d/(d+jr)*tinggiR*${taps > 1 ? '.8' : '1.15'}),0.,5.),mulai=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+benih*.618);vec3 q=vec3(0.);
          for(int i=0;i<${taps};i++){float e=(${taps > 1 ? `(float(i)+mulai)/${taps}.*2.-1.` : '0.'})*al*1.7;vec3 n=normalize(nW*vec3(.8,1.,.8)-vec3(V.x,0.,V.z)/max(length(V.xz),.01)*e),R=reflect(-V,n);R.y=abs(R.y)+.001;vec4 k=mVP*vec4(vDunia+R*d,1.);q+=min(textureLod(tR,clamp(k.xy/k.w*.5+.5,.002,.998),lod).rgb,vec3(14.));}z=mix(z,q/${taps}.,kuatR);}
        float kr=basahK*F*mix(.55+.45*smoothstep(.3,.6,nb),1.08,gen);outgoingLight=outgoingLight*(1.-kr*.8)+z*kr;}
        #include <opaque_fragment>`); };
  return m;
}

// Di pantulan yang kabur, benda yang lebih jauh dari ini tidak terbedakan dari langitnya
export const D_JAUH = { v: 1400 };
// Kamera yang dicerminkan terhadap permukaan jalan
export class Cermin {
  constructor(D) { this.D = D; this.kam = new THREE.PerspectiveCamera(); this.kam.layers.enable(1); this.Y = D.DASAR + 0.075; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); }
  lepas() { U.tR.value = U.tRD.value = null; } // jangan sampai tekstur yang sudah dibuang masih terpasang di bahan jalan
  ukur(w, h) { this.lepas(); this.rt.setSize(Math.max(4, Math.round(w)), Math.max(4, Math.round(h))); U.tinggiR.value = this.rt.height; }
  gambar(sembunyi) {
    const { mesin, adegan, kamera, langit } = this.D, c = this.kam, Y = this.Y, m = kamera.matrixWorld.elements, p = kamera.position, maju = [-m[8], -m[9], -m[10]], atas = [m[4], m[5], m[6]];
    c.fov = 2 * Math.atan(Math.tan(kamera.fov * Math.PI / 360) * 1.1) * 180 / Math.PI; c.aspect = kamera.aspect; c.near = kamera.near; c.far = Math.min(kamera.far, D_JAUH.v); c.position.set(p.x, 2 * Y - p.y, p.z); c.up.set(-atas[0], atas[1], -atas[2]); c.lookAt(p.x + maju[0], 2 * Y - p.y - maju[1], p.z + maju[2]); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    // Bidang dekat miring tepat di permukaan: semua yang ada di bawahnya tidak ikut tergambar
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(Y + 0.012)).applyMatrix4(c.matrixWorldInverse), b = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(b.x) + e[8]) / e[0], (Math.sign(b.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); b.multiplyScalar(2 / b.dot(q)); e[2] = b.x; e[6] = b.y; e[10] = b.z + 1; e[14] = b.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const l = sembunyi.filter(o => o.visible); for (const o of l) o.visible = false; U.tR.value = U.tRD.value = null; if (langit) { langit.position.copy(c.position); langit.scale.setScalar(Math.min(1, c.far / 1000)); } mesin.setRenderTarget(this.rt); mesin.clear(); mesin.render(adegan, c); for (const o of l) o.visible = true; if (langit) { langit.position.copy(p); langit.scale.setScalar(1); }
    U.tR.value = this.rt.texture; U.tRD.value = this.rt.depthTexture; U.mVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.mVPi.value.copy(U.mVP.value).invert();
  }
}

// Gerimis: garis air tipis di sekitar kamera, terlihat saat dekat lampu
export function buatHujan(n, UL, NL) {
  const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); let s = 1; for (let i = 0; i < a.length; i++) { s = s * 16807 % 2147483647; a[i] = s / 2147483647; } g.setAttribute('acak', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, defines: { NL }, uniforms: { ...UL, wkt: U.wkt, pusatH: { value: new THREE.Vector3() }, kuat: { value: 1 } }, vertexShader: `attribute vec4 acak;uniform float wkt;uniform vec3 pusatH;uniform vec4 lp[NL];uniform vec3 lc[NL];uniform int nl;varying vec3 vC;varying float vA;
    void main(){vec3 B=vec3(22.,12.,22.),v=vec3(.9,-7.6-2.*acak.w,.5);vec3 p=mod(acak.xyz*B+v*mod(wkt,1200.)-pusatH+B*.5,B)-B*.5+pusatH;vec3 a=p-cameraPosition,s=normalize(cross(a,v));float d=length(a);p+=s*position.x*max(.0011,d*.0006)+v*position.y*.024;
    vec3 c=vec3(.03,.034,.045);for(int i=0;i<NL;i++){if(i>=nl)break;vec3 e=p-lp[i].xyz;c+=lc[i]/(dot(e,e)+1.2);}vC=c;vA=smoothstep(.7,2.,d)*(1.-smoothstep(9.,11.,d));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: 'uniform float kuat;varying vec3 vC;varying float vA;void main(){gl_FragColor=vec4(vC*.9*vA*kuat,1.);}' })); m.frustumCulled = false; m.renderOrder = 30; m.visible = false; m.layers.set(1); return m;
}
