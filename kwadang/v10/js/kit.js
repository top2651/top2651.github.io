// 모델 공방: 재질과 소품. 나무·가로등·리스·리본·자동차·선물을 하나씩 만든다.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { mergeGeometries, RoundedBoxGeometry };

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c);
let seed = 7; export const reseed = s => { seed = s; }; export const sr = () => (seed = (seed * 16807) % 2147483647) / 2147483647; export const rr = (a, b) => a + sr() * (b - a);
export const M4 = (p, r = [0, 0, 0], s = [1, 1, 1]) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...(Array.isArray(s) ? s : [s, s, s])));
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;

export const add = (p, g, m, pos = [0, 0, 0], rot, sc) => { const o = new THREE.Mesh(g, m); o.position.set(...pos); if (rot) o.rotation.set(...rot); if (sc) o.scale.set(...(Array.isArray(sc) ? sc : [sc, sc, sc])); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
export const inst = (g, m, list, cols) => { const o = new THREE.InstancedMesh(g, m, Math.max(1, list.length)); o.count = list.length; list.forEach((x, i) => { o.setMatrixAt(i, x); if (cols) o.setColorAt(i, cols[i]); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; };
export const paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
export const merge = gs => { gs = gs.map(g => g.index ? g.toNonIndexed() : g); const keep = Object.keys(gs[0].attributes).filter(k => gs.every(g => g.attributes[k])); gs.forEach(g => Object.keys(g.attributes).forEach(k => { if (!keep.includes(k)) g.deleteAttribute(k); })); return mergeGeometries(gs); };
export const at = (g, p, r, s) => { g = g.clone(); g.applyMatrix4(M4(p, r, s)); return g; };
export const tube = (pts, r, seg = 24, rad = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => Array.isArray(p) ? V(...p) : p), closed), seg, r, rad, closed);
export const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r + .0005, y)), seg);

/* ── 재질: 세월의 때, 요철, 쌓인 눈까지 한 번에 ──
   snow: 눈이 앉기 시작하는 기울기(낮을수록 많이), dirt: 얼룩, bump: 표면 요철 */
/* 낮밤(0 밤, 1 낮)과, 걸을 때 카메라 바로 앞의 나무를 비쳐 보이게 하는 거리 */
export const DAY = { value: 0 }, NEAR = { value: 0 }, GLOW = [], glow = (m, d = .7) => { GLOW.push([m, m.color.clone(), d]); return m; };
const NF = '#include <clipping_planes_fragment>\nif(uNr>0.){float nq=length(vViewPosition);if(nq<uNr&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>smoothstep(uNr*.66,uNr,nq))discard;}';
export const surf = (o = {}, { snow = .5, amt = 1, dirt = .35, bump = .5, scale = 2.4, extra = '', head = '', near = 0 } = {}) => {
  const m = new THREE[o.clearcoat ? 'MeshPhysicalMaterial' : 'MeshStandardMaterial'](o); const f = x => x.toFixed(3);
  m.onBeforeCompile = s => {
    s.uniforms.dy = DAY; s.uniforms.uNr = NEAR; if (near) s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', NF);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWN,vWQ,vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { mat4 mm=modelMatrix;
      #ifdef USE_INSTANCING
        mm=modelMatrix*instanceMatrix;
      #endif
      vWN=normalize(mat3(mm)*objectNormal); vWQ=(mm*vec4(transformed,1.)).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float dy,uNr; varying vec3 vWN,vWQ,vLP;' + NOISE + head + `
      vec2 tri(vec3 p,vec3 n){n=abs(n);return n.y>n.x&&n.y>n.z?p.xz:(n.x>n.z?p.zy:p.xy);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 gN=normalize(vWN); vec2 tq=tri(vWQ,gN); float grime=fbm(tq*vec2(1.3,.55)*.7+3.)*.6+fbm(tq*5.)*.4;
      diffuseColor.rgb*=mix(1.,.45+grime*1.05,${f(dirt)});${extra}
      float sn=smoothstep(${f(snow)},${f(snow + .2)},gN.y+(vn(vWQ.xz*2.7+vWQ.y*1.7)-.5)*.6)*${f(amt)};
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.72,.79,.93),vec3(.86,.88,.92),dy)*(.86+.2*vn(tq*9.)),sn);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(clamp(roughnessFactor+(grime-.5)*.35,.04,1.),.92,sn);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-sn;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float e=.02; vec2 q=tq*${f(scale)}*4.; float a=fbm(q),b=fbm(q+vec2(e*8.,0.)),c=fbm(q+vec2(0.,e*8.)); vec3 g=vec3(a-b,a-c,0.)*${f(bump)}*(1.+sn*1.6); vec3 ax=abs(gN); vec3 wg=ax.y>ax.x&&ax.y>ax.z?vec3(g.x,0.,g.y):(ax.x>ax.z?vec3(0.,g.y,g.x):vec3(g.x,g.y,0.)); normal=normalize(normal+(viewMatrix*vec4(wg,0.)).xyz); }`);
  };
  const key = 'surf' + [snow, amt, dirt, bump, scale, extra, near].join(); m.customProgramCacheKey = () => key; return m;
};
export const plain = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o });
export const snowMat = () => SN ??= surf({ color: '#cfdcf2', roughness: .9 }, { snow: -2, dirt: 0, bump: .55, scale: 1.4, near: 1 }); let SN;
export const iron = () => IR ??= surf({ color: '#11161c', roughness: .42, metalness: .75 }, { snow: .62, dirt: .3, bump: .3, scale: 5 }); let IR;

/* 넓게 흩어진 묶음을 구역으로 나눠, 보이지 않는 구역은 그리지 않게 한다 */
export const zones = (par, cell = 120, min = 9e4) => {
  for (const o of [...par.children]) {
    if (!o.isInstancedMesh || o.userData.no || o.userData.live) continue; const ge = o.geometry, t = (ge.index ? ge.index.count : ge.attributes.position.count) / 3; if (t * o.count < min || o.count < 24) continue; const M = o.instanceMatrix.array, K = o.instanceColor?.array, Z = new Map(); for (let i = 0; i < o.count; i++) { const k = Math.floor(M[i * 16 + 12] / cell) + ',' + Math.floor(M[i * 16 + 14] / cell); (Z.get(k) || Z.set(k, []).get(k)).push(i); }
    for (const L of Z.values()) { const n = new THREE.InstancedMesh(ge, o.material, L.length); if (K) n.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 3), 3); L.forEach((i, j) => { n.instanceMatrix.array.set(M.subarray(i * 16, i * 16 + 16), j * 16); if (K) n.instanceColor.array.set(K.subarray(i * 3, i * 3 + 3), j * 3); }); n.castShadow = o.castShadow; n.receiveShadow = o.receiveShadow; n.renderOrder = o.renderOrder; n.position.copy(o.position); n.visible = o.visible; par.add(n); } par.remove(o); o.dispose();
  }
};

/* ── 전구 ── */
export const leds = (pos, cols, size = 1, tw = 1) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, s: { value: size }, h: { value: 1 }, tw: { value: tw }, on: { value: 1 }, dy: DAY }, vertexColors: true,
    vertexShader: `uniform float t,s,h,tw,on,dy; varying vec3 c; void main(){vec4 m=modelViewMatrix*vec4(position,1.);float ph=fract(sin(dot(position,vec3(12.9,78.2,37.7)))*4375.5);
      float k=mix(1.,.4+.8*pow(.5+.5*sin(t*(1.1+ph*1.6)+ph*40.),2.),tw); c=color*k*on*(1.-.82*dy); gl_Position=projectionMatrix*m; gl_PointSize=max(1.6,s*h*.075/-m.z);}`,
    fragmentShader: `varying vec3 c; void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-r),3.);float k=smoothstep(.26,.1,r);gl_FragColor=vec4(c*(a*.35+k*3.4),1.);}`
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.userData.led = 1; return p;
};

/* ── 바늘잎 가지 텍스처 ── */
const cnv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const branchTex = snow => cnv(512, 512, (g, w, h) => {
  reseed(91 + snow * 100 | 0); g.lineCap = 'round';
  const needle = (x, y, a, l, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
  const twig = (x, y, a, len, lw, pass) => {
    const n = len / 3.2 | 0; if (!pass) { g.strokeStyle = '#4b3524'; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); }
    for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t; for (const s of [-1, 1]) { const l = rr(13, 21) * (1 - t * .45), v = rr(.55, 1.1), c = `rgb(${18 + 34 * v | 0},${52 + 62 * v | 0},${36 + 34 * v | 0})`; needle(px, py, a + s * rr(.55, .95), l, c, rr(1.5, 2.6)); } }
    needle(x + Math.cos(a) * len * .95, y + Math.sin(a) * len * .95, a, 18, '#4f8a5c', 2.5);
  };
  const T = []; for (let i = 0; i < 13; i++) { const t = i / 13, y = h - 20 - t * (h - 90); for (const s of [-1, 1]) T.push([w / 2, y + rr(-6, 6), -Math.PI / 2 + s * rr(.78, 1.02), (1 - t * .78) * rr(170, 215), 4 - t * 2]); } T.push([w / 2, h, -Math.PI / 2, h - 34, 7]);
  T.forEach(q => twig(...q));
  if (snow) for (const [x, y, a, len] of T) { const n = len / 9 | 0; for (let i = 1; i < n; i++) { if (sr() > snow) continue; const t = i / n, r = rr(5, 13) * (1 - t * .35), px = x + Math.cos(a) * len * t + rr(-4, 4), py = y + Math.sin(a) * len * t + rr(-4, 4), q = g.createRadialGradient(px - r * .2, py - r * .3, r * .15, px, py, r); q.addColorStop(0, 'rgba(236,243,255,1)'); q.addColorStop(.7, 'rgba(196,212,238,.96)'); q.addColorStop(1, 'rgba(160,182,220,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(px, py, r * 1.35, r, a, 0, 7); g.fill(); } }
});
const TX = {}; const bt = k => TX[k] ??= branchTex(k);

/* 카드 가지 재질: 알파 컷 + 안쪽에서 새어 나오는 빛(glow) */
export const needleMat = (snow = .35, glow = null) => {
  const m = new THREE.MeshStandardMaterial({ map: bt(snow), alphaTest: .42, side: THREE.DoubleSide, roughness: .85, vertexColors: true, alphaToCoverage: true });
  m.userData.g = { value: glow ? 1 : 0 };
  m.onBeforeCompile = s => {
    s.uniforms.uG = m.userData.g; s.uniforms.dy = DAY; s.uniforms.uNr = NEAR;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aI; varying float vI; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvI=aI; vWN=objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vI; varying vec3 vWN; uniform float uG,dy,uNr;').replace('#include <clipping_planes_fragment>', NF)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance+=(1.-.9*dy)*uG*vec3(1.5,.52,.1)*pow(1.-vI,2.2)*(.35+diffuseColor.rgb*1.6); diffuseColor.rgb*=.35+.65*vI;`);
  };
  m.customProgramCacheKey = () => 'needle'; return m;
};
/* 전나무: 가지마다 휘어진 카드 두 장을 엇갈려 끼운다. aI = 바깥쪽 정도(0 안쪽, 1 끝) */
const card = (() => { let g; return () => { if (g) return g; g = new THREE.PlaneGeometry(1, 1, 2, 5); g.translate(0, .5, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); p.setXYZ(i, x * .82, -y * y * .22 - Math.abs(x) * .14, y); } return g; }; })();
export const firGeo = (n, H, R, sd, o = {}) => {
  reseed(sd); const { y0 = .07, pow = .9, len = 1 } = o, P = [], N = [], U = [], K = [], A = [], I = []; const b = card(), bp = b.attributes.position, bu = b.attributes.uv, bi = b.index.array, m = new THREE.Matrix4(), v = V(), nn = V();
  const top = [], fr = []; for (let i = 0; i < n; i++) {
    const t = Math.pow((i + .5) / n, .8), y = H * (y0 + (.99 - y0) * t), r = (R * Math.pow(1 - t, pow) + .012 * H) * rr(.82, 1.12), a = i * 2.39996 + rr(-.25, .25), L = Math.max(H * .075, r * .92) * len, tl = rr(-.05, .28) + (1 - t) * .16 - t * .55;
    for (let k = 0; k < 2; k++) {
      const c = rr(.7, 1.12), w = L * rr(.72, .95); m.makeRotationFromEuler(new THREE.Euler(tl, Math.PI / 2 - a, 0, 'YXZ')).multiply(new THREE.Matrix4().makeRotationZ(k ? rr(.6, 1.1) : rr(-.35, .1))).scale(V(w, L, L)); m.setPosition(Math.cos(a) * (r - L * .9), y, Math.sin(a) * (r - L * .9)); if (!k) fr.push(m.clone()); const base = P.length / 3;
      for (let q = 0; q < bp.count; q++) { v.fromBufferAttribute(bp, q); const e = v.z; v.applyMatrix4(m); P.push(v.x, v.y, v.z); nn.set(Math.cos(a) * .75, .8, Math.sin(a) * .75).normalize(); N.push(nn.x, nn.y, nn.z); U.push(bu.getX(q), bu.getY(q)); K.push(c, c, c); A.push(Math.min(1, Math.hypot(v.x, v.z) / (R * Math.pow(Math.max(.02, 1 - v.y / H), pow) + .3))); }
      for (const q of bi) I.push(base + q);
    }
    if (i % 2 === 0) top.push([Math.cos(a) * r * .8, y - L * .02, Math.sin(a) * r * .8, L * rr(.13, .24), a]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('aI', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); g.userData.pads = top; g.userData.fr = fr; return g;
};
/* 가지에 얹힌 눈더미 */
export const padGeo = pads => { const s0 = new THREE.IcosahedronGeometry(1, 4); s0.deleteAttribute('uv'); s0.deleteAttribute('normal'); const s = mergeVertices(s0), G = []; for (const [x, y, z, r, a] of pads) { const g = s.clone(), p = g.attributes.position, k = sr() * 50; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), f = 1 + .2 * Math.sin(X * 3 + k) * Math.cos(Z * 2.6 + k) + .09 * Math.sin(X * 8 + k * 2) * Math.sin(Z * 7 + k) + .05 * Math.sin(X * 17 + Z * 13 + k); p.setXYZ(i, p.getX(i) * f, Math.max(-.25, p.getY(i)) * f, p.getZ(i) * f); } g.applyMatrix4(M4([x, y + r * .1, z], [0, -a, -.22], [r * 1.45, r * .42, r])); g.computeVertexNormals(); G.push(g); } return merge(G); };
export const barkMat = () => BK ??= surf({ color: '#4a3a30', roughness: .95 }, { snow: .45, dirt: .6, bump: 1.6, scale: 3, extra: 'diffuseColor.rgb*=.6+.7*vn(tq*vec2(14.,2.5));', near: 1 }); let BK;

/* ── 리본과 리스 ── */
export const velvet = () => VL ??= new THREE.MeshPhysicalMaterial({ color: '#8e0b16', roughness: .75, sheen: 1, sheenRoughness: .35, sheenColor: C('#ff5a55'), side: THREE.DoubleSide }); let VL;
export const bowGeo = () => {
  if (BW) return BW; const rib = (pts, w) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n = 26, P = [], I = []; for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPoint(t), q = w * (1 - .35 * Math.pow(Math.abs(t * 2 - 1), 6)); P.push(p.x, p.y + q, p.z + .02, p.x, p.y, p.z + .055, p.x, p.y - q, p.z + .02); } for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const L = s => rib([[0, 0, 0], [.22 * s, .12, .13], [.5 * s, .17, .1], [.6 * s, .02, .02], [.45 * s, -.1, .06], [.2 * s, -.04, .12], [0, 0, .03]], .12), T = s => { const g = rib([[0, 0, .05], [.12 * s, -.2, .1], [.17 * s, -.5, .05], [.27 * s, -.85, .09], [.25 * s, -1.05, .05]], .001); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = i % 3 - 1; p.setX(i, p.getX(i) + k * .1); } g.computeVertexNormals(); return g; };
  return BW = merge([L(1), L(-1), T(1), T(-1), new THREE.SphereGeometry(.1, 14, 10).scale(1, 1.15, .8).translate(0, 0, .09)]);
}; let BW;
/* 바늘잎 화환 띠: 곡선을 따라 작은 가지를 빽빽하게 심는다 */
export const garlandGeo = (curve, n, r, sd = 5) => {
  reseed(sd); const b = card(), G = []; for (let i = 0; i < n; i++) { const t = i / n, p = curve.getPointAt(t), d = curve.getTangentAt(t), a = i * 2.4, u = V(0, 1, .01).cross(d).normalize(), w = d.clone().cross(u), o = u.multiplyScalar(Math.cos(a)).add(w.multiplyScalar(Math.sin(a))).add(d.clone().multiplyScalar(.55)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), o), s = r * rr(.8, 1.3), g = b.clone(); g.applyMatrix4(new THREE.Matrix4().compose(p, q, V(s, s, s))); const N = g.attributes.normal, k = N.count; for (let j = 0; j < k; j++) N.setXYZ(j, o.x, o.y * .6 + .5, o.z); paint(g, C('#ffffff').multiplyScalar(rr(.7, 1.15))); g.setAttribute('aI', new THREE.Float32BufferAttribute(new Float32Array(k).fill(1), 1)); G.push(g); } return merge(G);
};

/* ── 클래식 가로등: 주철 기둥, 유리 랜턴, 눈 모자, 화환, 리스, 벨벳 리본 ── */
export const lampParts = () => {
  const H = 5.6, post = [], c4 = (r0, r1, h, y) => at(new THREE.CylinderGeometry(r1, r0, h, 4, 1), [0, y, 0], [0, Math.PI / 4, 0]);
  post.push(at(new THREE.CylinderGeometry(.36, .42, .3, 8), [0, .15, 0]), lathe([[.32, .3], [.34, .42], [.24, .52], [.27, .62], [.27, .95], [.2, 1.06], [.23, 1.14], [.15, 1.24], [.115, 1.5], [.1, 3.6], [.095, 4.35], [.16, 4.42], [.17, 4.5], [.1, 4.58], [.12, 4.66], [.2, 4.78], [.22, 4.84], [.05, 4.86]], 20));
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; post.push(at(new THREE.CylinderGeometry(.018, .022, 2.8, 5), [Math.cos(a) * .108, 2.95, Math.sin(a) * .108])); }
  for (const s of [-1, 1]) post.push(tube([[.1 * s, 4.2, 0], [.42 * s, 4.24, 0], [.55 * s, 4.4, 0], [.44 * s, 4.52, 0], [.33 * s, 4.42, 0], [.4 * s, 4.34, 0]], .026, 26, 7));
  // 랜턴 틀
  const b = .24, t = .4, y0 = 4.88, y1 = 5.6; for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) post.push(tube([[x * b, y0, z * b], [x * t, y1, z * t]], .026, 4, 6)); for (const [r, y] of [[b, y0], [t, y1]]) for (let i = 0; i < 4; i++) post.push(at(new THREE.BoxGeometry(r * 2 + .06, .06, .06), [i % 2 ? 0 : 0, 0, r], undefined).applyMatrix4(M4([0, y, 0], [0, i * Math.PI / 2, 0])));
  for (let i = 0; i < 4; i++) post.push(tube([[0, y0, b], [0, y1, t]], .013, 3, 5).applyMatrix4(M4([0, 0, 0], [0, i * Math.PI / 2, 0])));
  const roof = lathe([[.56, 5.6], [.5, 5.66], [.3, 5.86], [.16, 6.08], [.12, 6.16], [.15, 6.2], [.09, 6.26], [.03, 6.36], [.055, 6.42], [.0, 6.52]], 4); roof.rotateY(Math.PI / 4); roof.computeVertexNormals(); post.push(roof);
  const glass = c4(b * 1.38, t * 1.38, y1 - y0 - .04, (y0 + y1) / 2);
  // 눈 모자
  const cap = new THREE.SphereGeometry(1, 30, 16, 0, Math.PI * 2, 0, Math.PI * .55), p = cap.attributes.position; reseed(3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sq = 1 / Math.max(Math.abs(x), Math.abs(z), .72), n = .05 * Math.sin(x * 9 + 1) * Math.cos(z * 8); p.setXYZ(i, x * .46 * Math.min(1.18, sq * .85), 5.68 + y * .4 + n + (y < .25 ? -.05 * Math.abs(Math.sin(Math.atan2(z, x) * 5)) : 0), z * .46 * Math.min(1.18, sq * .85)); } cap.computeVertexNormals();
  const snow = [cap, at(new THREE.SphereGeometry(1, 16, 10), [0, .33, 0], [0, 0, 0], [.4, .13, .4])];
  const hel = []; for (let i = 0; i <= 60; i++) { const k = i / 60, a = k * Math.PI * 2 * 4.2; hel.push(V(Math.cos(a) * .2, 1.25 + k * 2.75, Math.sin(a) * .2)); } const hc = new THREE.CatmullRomCurve3(hel);
  const wc = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return V(Math.cos(a) * .52, 3.45 + Math.sin(a) * .52, .26); }), true);
  const green = merge([garlandGeo(hc, 230, .3, 8), garlandGeo(wc, 190, .3, 21)]);
  const lp = [], lc = []; for (let i = 0; i < 70; i++) { const q = hc.getPointAt(i / 70), k = 1.55; lp.push(q.x * k, q.y, q.z * k); C('#ffb45a').multiplyScalar(1.1).toArray(lc, lc.length); } for (let i = 0; i < 26; i++) { const q = wc.getPointAt(i / 26); lp.push(q.x * 1.02, q.y, q.z + .14); C(i % 3 ? '#ffb45a' : '#ff3b2a').multiplyScalar(1.1).toArray(lc, lc.length); }
  const ber = []; reseed(77); for (let i = 0; i < 26; i++) { const q = wc.getPointAt(sr()), k = rr(.045, .075); ber.push(at(new THREE.SphereGeometry(k, 10, 8), [q.x + rr(-.1, .1), q.y + rr(-.1, .1), q.z + rr(.1, .17)])); } for (let i = 0; i < 30; i++) { const q = hc.getPointAt(sr()); ber.push(at(new THREE.SphereGeometry(rr(.035, .06), 8, 6), [q.x * 1.6, q.y + rr(-.06, .06), q.z * 1.6])); }
  const bow = merge([at(bowGeo(), [0, 2.98, .42], [0, 0, 0], .62), at(bowGeo(), [0, 4.62, .2], [0, 0, 0], .5)]);
  const ici = []; for (let i = 0; i < 14; i++) { const s = i % 4, k = rr(-.42, .42), l = rr(.08, .24); ici.push(at(new THREE.ConeGeometry(.02, l, 6), [0, 0, 0], [Math.PI, 0, 0]).applyMatrix4(M4([k, 5.6 - l / 2, .5])).applyMatrix4(M4([0, 0, 0], [0, s * Math.PI / 2, 0]))); }
  return { H, post: merge(post), glass, snow: merge(snow), green, lp, lc, berry: merge(ber), bow, ice: merge(ici), bulb: [0, 5.22, 0] };
};
export const glassMat = () => GL ??= new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 p; varying float o; void main(){p=position;vec4 w=vec4(position,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;o=fract(instanceMatrix[3].x*3.7);\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*w;}', fragmentShader: NOISE + 'varying vec3 p; varying float o; uniform float t; void main(){float y=(p.y-4.88)/.72;vec2 q=vec2(atan(p.x,p.z)*3.,p.y*5.);float d=length(vec2((fract(atan(p.x,p.z)/1.5708+.5)-.5)*1.3,(y-.45)*.9));float fl=.93+.07*sin(t*9.+o*40.)*sin(t*5.3+o*9.);vec3 c=vec3(1.,.42,.1)*(.9+1.5*exp(-d*3.))+vec3(4.2,2.5,1.)*exp(-d*d*18.);c*=.75+.5*fbm(q*1.4);gl_FragColor=vec4(c*fl*1.25,1.);}' }); let GL;

/* ── 자동차: 옆모습 윤곽을 깎아서 만든다 ── */
export const carParts = suv => {
  const S = new THREE.Shape(), P = suv ? [[-2.1, .35], [-2.15, .95], [-2.0, 1.12], [-1.86, 1.62], [-1.6, 1.74], [.35, 1.74], [.62, 1.66], [1.02, 1.16], [1.85, 1.02], [2.12, .82], [2.15, .4], [1.9, .3], [-1.95, .3]] : [[-2.15, .4], [-2.18, .86], [-2.02, 1.0], [-1.42, 1.06], [-.92, 1.45], [-.6, 1.52], [.28, 1.5], [.55, 1.42], [1.12, 1.02], [1.95, .9], [2.18, .7], [2.18, .38], [1.9, .28], [-1.95, .28]];
  S.moveTo(...P[0]); S.splineThru(P.slice(1).map(p => new THREE.Vector2(...p))); S.closePath(); const body = new THREE.ExtrudeGeometry(S, { depth: 1.42, bevelEnabled: true, bevelSize: .13, bevelThickness: .2, bevelSegments: 5, curveSegments: 26 }); body.translate(0, 0, -.71);
  { const p = body.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 1) p.setZ(i, p.getZ(i) * (1 - (y - 1) * .24)); } body.computeVertexNormals(); }
  const W = new THREE.Shape(); (suv ? [[-1.72, 1.12], [-1.58, 1.58], [.3, 1.6], [.55, 1.52], [.9, 1.12]] : [[-1.22, 1.04], [-.84, 1.38], [.25, 1.4], [.5, 1.32], [.95, 1.02]]).forEach((p, i) => W[i ? 'lineTo' : 'moveTo'](...p)); W.closePath(); const win = new THREE.ExtrudeGeometry(W, { depth: 1.86, bevelEnabled: false }); win.translate(0, 0, -.93); { const p = win.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - Math.max(0, p.getY(i) - 1) * .24)); win.computeVertexNormals(); }
  const wh = [], rim = []; for (const x of [-1.32, 1.36]) for (const z of [-.84, .84]) { wh.push(at(new THREE.TorusGeometry(.27, .1, 10, 26), [x, .36, z])); rim.push(at(new THREE.CylinderGeometry(.22, .22, .1, 18), [x, .36, z], [Math.PI / 2, 0, 0])); for (let k = 0; k < 5; k++) rim.push(at(new THREE.BoxGeometry(.05, .4, .13), [x, .36, z], [0, 0, k * Math.PI / 5])); }
  const slab = (x0, x1, y0, y1, h, w) => { const g = new THREE.BoxGeometry(1, 1, 1, 10, 2, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i) + .5, y = p.getY(i), z = p.getZ(i) * 2, e = 1 - Math.pow(Math.max(Math.abs(x * 2 - 1), Math.abs(z)), 5); p.setXYZ(i, x0 + (x1 - x0) * x, y0 + (y1 - y0) * x + (y > 0 ? h * (.25 + .75 * e) * (1 + .3 * Math.sin(x * 9 + z * 4)) : -.05), z * w / 2); } g.computeVertexNormals(); return g; };
  const sn = suv ? [slab(-1.75, .45, 1.8, 1.78, .22, 1.35), slab(.95, 2.1, 1.22, .98, .13, 1.6)] : [slab(-.95, .4, 1.55, 1.55, .2, 1.32), slab(1.05, 2.15, 1.08, .84, .12, 1.6), slab(-2.1, -1.35, 1.0, 1.1, .12, 1.5)];
  const tail = merge([at(new RoundedBoxGeometry(.06, .13, .4, 2, .02), [-2.29, .82, .6]), at(new RoundedBoxGeometry(.06, .13, .4, 2, .02), [-2.29, .82, -.6])]), head = merge([at(new RoundedBoxGeometry(.08, .14, .42, 2, .03), [2.26, .74, .58]), at(new RoundedBoxGeometry(.08, .14, .42, 2, .03), [2.26, .74, -.58])]);
  return { body, win, wh: merge(wh), rim: merge(rim), snow: merge(sn), tail, head };
};

/* ── 선물 상자 ── */
let GG; export const giftGeo = () => {
  if (GG) return GG; const box = merge([new RoundedBoxGeometry(.86, .66, .86, 4, .035), new RoundedBoxGeometry(.94, .2, .94, 4, .03).translate(0, .34, 0)]);
  const rib = merge([new RoundedBoxGeometry(.17, .885, .965, 2, .01).translate(0, .048, 0), new RoundedBoxGeometry(.965, .885, .17, 2, .01).translate(0, .048, 0), at(bowGeo(), [0, .55, 0], [-.5, 0, 0], [.62, .62, .62]), at(bowGeo(), [0, .55, 0], [-.5, Math.PI / 2, 0], [.55, .55, .55])]); return GG = { box, rib };
};
export const wrapMat = () => WM ??= (() => { const t = cnv(256, 256, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(255,235,190,.9)'; reseed(5); for (let i = 0; i < 42; i++) { const x = sr() * 256, y = sr() * 256, r = rr(4, 11); g.save(); g.translate(x, y); g.rotate(sr() * 6); g.strokeStyle = 'rgba(255,240,205,.85)'; g.lineWidth = 1.8; for (let k = 0; k < 3; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); } g.restore(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshPhysicalMaterial({ color: '#fff', map: t, roughness: .34, clearcoat: .55, clearcoatRoughness: .25 }); })(); let WM;
export const ribbonMat = () => RB ??= new THREE.MeshPhysicalMaterial({ color: '#d9a441', roughness: .32, metalness: .55, sheen: .6, sheenColor: C('#ffe2a0'), side: THREE.DoubleSide }); let RB;
export { cnv };

/* 손으로 뭉친 듯 울퉁불퉁한 눈덩이 */
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }, n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), l = (a, b, t) => a + (b - a) * t; return l(l(l(h3(i, j, k), h3(i + 1, j, k), u), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); };
export const lumpy = (R, d) => { let g = new THREE.IcosahedronGeometry(1, d); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i).normalize(), n = R * (.88 + .16 * n3(v.x * 2.2 + 5, v.y * 2.2 + 5, v.z * 2.2 + 5) + .07 * n3(v.x * 6 + 9, v.y * 6 + 9, v.z * 6 + 9) + .025 * n3(v.x * 17 + 20, v.y * 17 + 20, v.z * 17 + 20)); p.setXYZ(i, v.x * n, v.y * n, v.z * n); } g.computeVertexNormals(); return g; };
