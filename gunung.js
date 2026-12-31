// Puncak gunung api: alur lahar yang mengikuti lereng sungguhan, dan kepulan asap tipis dari kawahnya.
import * as THREE from 'three';
const acak = (i, n) => { const s = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); };

// Dilukis di atas gambar tanah. Tiap garis turun mengikuti arah paling curam, jadi berkumpul di lembahnya sendiri.
export function lukisPuncak(g, bumi, x0, x1, z0, z1) {
  const h = bumi.asli; let p = null; for (const [x, z] of bumi.puncak ?? []) if (x > x0 - 6000 && x < x1 + 6000 && z > z0 - 6000 && z < z1 + 6000) p = [x, z]; if (!p) return; const [cx, cz] = p, H = h(cx, cz), e = 22; g.save(); g.lineCap = g.lineJoin = 'round';
  { const q = g.createRadialGradient(cx, cz, 0, cx, cz, 2700); for (const [s, w] of [[0, 'rgba(92,86,80,1)'], [0.35, 'rgba(104,97,88,.97)'], [0.62, 'rgba(112,106,88,.75)'], [1, 'rgba(96,104,70,0)']]) q.addColorStop(s, w); g.fillStyle = q; g.fillRect(cx - 2700, cz - 2700, 5400, 5400); }
  for (let i = 0; i < 1500; i++) { const a = acak(i, 1) * 6.2832, r = 40 + acak(i, 2) ** 0.8 * 1700; let x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, vx = Math.cos(a), vz = Math.sin(a); const n = 14 + acak(i, 3) * 34, t = acak(i, 4), w = i < 60 ? 26 + acak(i, 5) * 34 : 3 + acak(i, 5) ** 2 * 17; g.beginPath(); g.moveTo(x, z);
    for (let k = 0; k < n; k++) { const dx = h(x - e, z) - h(x + e, z), dz = h(x, z - e) - h(x, z + e), l = Math.hypot(dx, dz) || 1; vx = vx * 0.45 + dx / l * 0.55 + (acak(i * 61 + k, 6) - 0.5) * 0.22; vz = vz * 0.45 + dz / l * 0.55 + (acak(i * 61 + k, 7) - 0.5) * 0.22; const m = Math.hypot(vx, vz) || 1; x += vx / m * 24; z += vz / m * 24; g.lineTo(x, z); if (h(x, z) < 1500) break; }
    g.lineWidth = w; g.strokeStyle = i < 60 ? `rgba(58,54,52,${0.22 + t * 0.2})` : t < 0.56 ? `rgba(46,42,40,${0.2 + acak(i, 8) * 0.34})` : `rgba(168,158,144,${0.12 + acak(i, 8) * 0.26})`; g.stroke(); }
  { const q = g.createRadialGradient(cx, cz, 0, cx, cz, 170); q.addColorStop(0, 'rgba(48,40,38,.95)'); q.addColorStop(0.55, 'rgba(62,54,50,.75)'); q.addColorStop(1, 'rgba(70,62,56,0)'); g.fillStyle = q; g.fillRect(cx - 170, cz - 170, 340, 340); } g.restore(); void H;
}

export function kepulan(kota, bumi, { dasar, induk, angin }) {
  for (const [x, z] of bumi.puncak ?? []) { const y = dasar + bumi.asli(x, z), L = 760, T = 620, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { t: angin, kabut: bumi.seragam.kabut, sinar: bumi.seragam.sinar, langit: bumi.seragam.langit }, vertexShader: `varying vec2 u;void main(){u=uv;vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz,d=cameraPosition-c;d.y=0.;vec3 k=normalize(cross(vec3(0.,1.,0.),d));gl_Position=projectionMatrix*viewMatrix*vec4(c+k*(position.x+.18)*${L}.+vec3(0.,(position.y+.46)*${T}.,0.),1.);}`,
      fragmentShader: `varying vec2 u;uniform float t;uniform vec3 kabut,sinar,langit;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float f(vec2 p){float a=0.,b=.5;for(int i=0;i<5;i++){a+=b*n(p);p=p*2.03+7.;b*=.5;}return a;}
      void main(){float y=u.y,s=.32+.42*y*y,w=.035+.2*pow(y,.8);vec2 q=vec2((u.x-s)*7.,y*5.-t*.16);float a=f(q+f(q*1.7)*1.2),b=f(q+vec2(.25,.2)+f(q*1.7+.2)*1.2),d=abs(u.x-s+(a-.5)*.16*(.3+y))/w;float k=smoothstep(1.,.2,d)*smoothstep(.22,.62,a+.16*(1.-y))*smoothstep(0.,.05,y)*smoothstep(1.,.45,y);vec3 c=mix(kabut*.9,sinar*.2+langit*.5,clamp(.55+(a-b)*3.,0.,1.));gl_FragColor=vec4(c,k*.8);}` })); m.position.set(x, y - 18, z); m.frustumCulled = false; m.layers.set(1); m.renderOrder = 5; m.userData.sudah = true; induk.add(m); }
}
