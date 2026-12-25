// 가까이서 봐도 버티는 모델들: 가지에 얹힌 눈, 회양목, 자동차, 전구 사슴
import * as THREE from 'three';
import { V, C, sr, rr, reseed, M4, NOISE, merge, at, tube, lathe, surf, lumpy, cnv, needleMat, RoundedBoxGeometry } from './kit.js';

const h1 = x => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); }, n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), h = (a, b) => h1(a + b * 57.3 + .31); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
const mesh = (P, I, extra) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (extra) for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k][0], extra[k][1])); g.setIndex(I); g.computeVertexNormals(); return g; };

/* 가지 카드(kit.firGeo)의 휘어짐을 그대로 따라가는 눈.
   손가락처럼 갈라진 가장자리, 끊어진 덩어리, 끝에서 처지는 무게까지 넣는다 */
export const drape = (frames, { h = .1, w = .3, nz = 11, nx = 6, z0 = .2, sd = 5 } = {}) => {
  const P = [], I = []; const v = V(); let q = 0;
  frames.forEach((m, f) => {
    const s = sd + f * 3.17, base = P.length / 3, a = z0 + h1(s) * .16, b = .9 + h1(s + 1) * .12, cut = .3 + h1(s + 2) * .5, ww = w * (.75 + h1(s + 3) * .5);
    for (let i = 0; i <= nz; i++) {
      const t = i / nz, z = a + (b - a) * t, end = Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, t * .93 + .035))), .55), gap = 1 - .75 * Math.exp(-Math.pow((t - cut) * 13, 2)) * (f % 3 ? 1 : 0);
      for (let j = 0; j <= nx; j++) {
        const u = j / nx * 2 - 1, lobe = .62 + .62 * n2(z * 9 + s, u > 0 ? 3 + s : 11 + s), x = u * ww * end * (.45 + .55 * gap) * lobe * (1 - .35 * t), dome = Math.sqrt(Math.max(0, 1 - u * u)), y = -z * z * .22 - Math.abs(x) * .14 + h * dome * end * gap * (.65 + .8 * n2(x * 14 + s, z * 11)) * (1 - .45 * t) - .012;
        v.set(x, y, z).applyMatrix4(m); P.push(v.x, v.y, v.z);
      }
    }
    for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const k = base + i * (nx + 1) + j, l = k + nx + 1; I.push(k, l, k + 1, k + 1, l, l + 1); } q++;
  });
  return mesh(P, I);
};

/* 회양목: 잎 카드로 덮은 둥근 덤불 + 위에 얹힌 눈 */
const leafTex = () => cnv(256, 256, g => {
  reseed(77); g.lineCap = 'round'; for (let i = 0; i < 9; i++) { g.strokeStyle = '#3a2c1f'; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 250); g.quadraticCurveTo(128 + rr(-30, 30), 150, 128 + rr(-90, 90), rr(20, 120)); g.stroke(); }
  for (let i = 0; i < 230; i++) { const a = rr(0, 6.28), r = Math.sqrt(sr()) * 112, v = rr(.5, 1.15); g.save(); g.translate(128 + Math.cos(a) * r, 124 + Math.sin(a) * r); g.rotate(rr(0, 6.28)); const w = rr(6, 9.5), l = rr(10, 16); g.fillStyle = `rgb(${30 + 34 * v | 0},${58 + 58 * v | 0},${30 + 26 * v | 0})`; g.beginPath(); g.moveTo(0, -l); g.bezierCurveTo(w, -l * .6, w, l * .6, 0, l); g.bezierCurveTo(-w, l * .6, -w, -l * .6, 0, -l); g.fill(); g.strokeStyle = 'rgba(170,200,140,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -l * .8); g.lineTo(0, l * .8); g.stroke(); if (sr() < .24) { g.fillStyle = 'rgba(222,232,250,.95)'; g.beginPath(); g.ellipse(rr(-2, 2), -l * .3, w * .8, l * .5, 0, 0, 7); g.fill(); } g.restore(); }
});
export const bushParts = () => {
  reseed(515); const P = [], N = [], U = [], K = [], A = [], I = [], q = V(), n = V(), m = new THREE.Matrix4(); const cnt = 74;
  for (let i = 0; i < cnt; i++) {
    const t = (i + .5) / cnt, y = 1 - t * 1.35, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, sc = rr(.62, .92), c = rr(.65, 1.15); n.set(Math.cos(a) * r, Math.max(y, -.2), Math.sin(a) * r).normalize();
    m.lookAt(V(), n.clone().negate().add(V(rr(-.7, .7), rr(-.5, .7), rr(-.7, .7))), V(0, 1, 0)).multiply(new THREE.Matrix4().makeRotationZ(rr(0, 6.28))); const b = P.length / 3;
    for (const [x, z] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { q.set(x * sc, z * sc, 0).applyMatrix4(m).addScaledVector(n, .74); q.y *= .92; P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); U.push(x + .5, z + .5); K.push(c, c, c); A.push(.55 + .45 * Math.max(0, n.y)); } I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('aI', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I);
  // 눈 모자: 위쪽만 덮고 가장자리는 잎 사이로 흩어진다
  const R = 10, S = 26, p = [], ix = []; for (let j = 0; j <= R; j++) for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2, e = .55 + .85 * n2(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2 + 5), th = j / R * .92 * e, k = j / R, lift = .13 * Math.sqrt(Math.max(0, 1 - k * k)) * (.45 + 1.3 * n2(Math.cos(a) * th * 3.4 + 9, Math.sin(a) * th * 3.4)), rad = .98 + lift; p.push(Math.sin(th) * Math.cos(a) * rad, Math.cos(th) * rad * .95 - (j === R ? .06 : 0), Math.sin(th) * Math.sin(a) * rad); }
  for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S; ix.push(a, b, a + S, b, b + S, a + S); }
  const mat = needleMat(.42); mat.map = leafTex(); mat.alphaTest = .45; return { leaf: g, core: lumpy(.78, 6), snow: mesh(p, ix), mat };
};

/* 자동차: 옆모습 곡선을 따라 단면을 이어 붙인 한 장의 곡면.
   유리·문틈·등·번호판은 셰이더에서 곡면 좌표로 그려 어느 거리에서도 선이 또렷하다 */
const curve = K => x => { let i = 1; while (i < K.length - 1 && x > K[i][0]) i++; const a = K[Math.max(0, i - 2)], b = K[i - 1], c = K[i], d = K[Math.min(K.length - 1, i + 1)], h = c[0] - b[0], t = Math.max(0, Math.min(1, (x - b[0]) / h)), m0 = (c[1] - a[1]) / (c[0] - a[0] || 1) * h, m1 = (d[1] - b[1]) / (d[0] - b[0] || 1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m1; };
const SPEC = {
  sedan: { T: [[-2.24, .8], [-2.2, .93], [-2.05, 1.02], [-1.7, 1.05], [-1.42, 1.07], [-1.0, 1.29], [-.62, 1.42], [-.2, 1.46], [.2, 1.44], [.5, 1.36], [.82, 1.18], [1.14, 1.02], [1.35, .98], [1.8, .9], [2.08, .8], [2.2, .7], [2.24, .62]], B: .98, rear: [-1.4, -.72], front: [.46, 1.12], sg: [-1.16, .98, .42, .46] },
  suv: { T: [[-2.24, .9], [-2.21, 1.08], [-2.12, 1.3], [-1.98, 1.58], [-1.78, 1.7], [-1.2, 1.76], [-.4, 1.77], [.2, 1.73], [.5, 1.63], [.8, 1.42], [1.1, 1.16], [1.32, 1.1], [1.8, 1.03], [2.08, .92], [2.2, .8], [2.24, .7]], B: 1.09, rear: [-2.17, -1.96], front: [.5, 1.1], sg: [-1.92, .98, .16, .44] }
};
export const carModel = (suv, q = 1) => {
  const Q = SPEC[suv ? 'suv' : 'sedan'], T = curve(Q.T), B = Q.B, xs = []; { let px = -2.24, py = T(px), acc = 0; xs.push(px); for (let i = 1; i <= 900; i++) { const x = -2.24 + 4.48 * i / 900, y = T(x); acc += Math.hypot(x - px, (y - py) * 1.5); px = x; py = y; if (acc > .062 * q) { xs.push(x); acc = 0; } } xs.push(2.24); }
  const wid = x => { const e = Math.max(0, (Math.abs(x) - 1.82) / .42); return .9 * (1 - .035 * Math.pow(Math.abs(x) / 2.24, 2)) * (1 - .26 * e * e); }, bot = x => .29 + .1 * Math.pow(Math.max(0, (Math.abs(x) - 1.75) / .49), 2);
  const P = [], I = [], A = [], sec = x => { const W = wid(x), t = T(x), b = Math.min(B, t - .05), g = Math.max(0, Math.min(1, (t - B) / .36)), y0 = bot(x), top = W * (.93 - .2 * g), pts = [[y0, W * .9], [y0 + .13, W * .985], [Math.min(.64, b - .06), W], [b, W * .962], [t - .045 - .02 * g, top], [t + .006, top - .13], [t + .03, 0]]; return pts; };
  const smooth = (p, v) => { const i = Math.min(p.length - 2, Math.floor(v)), f = v - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], k = .5, e = n => { const m0 = (c[n] - a[n]) * k * (i === 3 || i === 4 ? .5 : 1), m1 = (d[n] - b[n]) * k * (i === 3 || i === 2 ? .5 : 1), f2 = f * f, f3 = f2 * f; return (2 * f3 - 3 * f2 + 1) * b[n] + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * c[n] + (f3 - f2) * m1; }; return [e(0), e(1)]; };
  const VS = q > 1 ? [0, 1, 2, 3, 3.5, 4, 5, 6] : [0, .5, 1, 1.35, 1.7, 2, 2.3, 2.65, 2.88, 3, 3.12, 3.35, 3.6, 3.85, 4, 4.25, 4.5, 4.75, 5, 5.5, 6], nv = VS.length * 2 - 1;
  xs.forEach(x => { const p = sec(x); for (let j = 0; j < nv; j++) { const l = j < VS.length, v = l ? VS[j] : VS[2 * VS.length - 2 - j], [y, z] = smooth(p, v); P.push(x, y, l ? z : -z); A.push(x, v); } });
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = i * nv + j, b = a + nv; I.push(a, b, a + 1, a + 1, b, b + 1); }
  for (const e of [0, xs.length - 1]) { const o = e * nv, c = P.length / 3, x = xs[e] + (e ? .012 : -.012); for (let j = 0; j < nv; j++) { P.push(x, P[(o + j) * 3 + 1], P[(o + j) * 3 + 2] * .985); A.push(x * 1.01, -1); } P.push(x, .62, 0); A.push(x * 1.01, -1); for (let j = 0; j < nv - 1; j++) e ? I.push(c + j, c + nv, c + j + 1) : I.push(c + j + 1, c + nv, c + j); }
  const body = mesh(P, I, { aC: [A, 2] });
  // 눈: 지붕·보닛·트렁크에 두께를 가진 이불처럼
  const sheet = (x0, x1, hh, k, edge) => { const nx = 26 / q | 0, nz = 14 / q | 0, p = [], ix = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const s = i / nx, u = j / nz * 2 - 1, wob = (n2(u * 2.4 + k, 4) - .5) * .16 * (s < .5 ? 1 : -1), x = x0 + (x1 - x0) * s + wob * Math.pow(Math.abs(s * 2 - 1), 3), t = T(x), g = Math.max(0, Math.min(1, (t - B) / .36)), zl = wid(x) * (.93 - .2 * g) * edge * (.96 + .07 * n2(s * 7 + k, u > 0 ? 1 : 8)), e = 1 - Math.pow(Math.max(Math.abs(s * 2 - 1), Math.abs(u)), 7), z = u * zl; p.push(x, t + .012 - (Math.abs(u) > .99 || s < .01 || s > .99 ? .03 : 0) - .035 * Math.pow(Math.abs(u), 6) + hh * Math.sqrt(Math.max(0, e)) * (.7 + .5 * n2(x * 2.2 + k, z * 2.2 + 3) + .16 * n2(x * 8, z * 8 + k)), z); } for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + nz + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } return mesh(p, ix); };
  const snow = merge(suv ? [sheet(-1.86, .5, .17, 1, .98), sheet(1.12, 2.06, .1, 5, .93), sheet(.86, 1.14, .05, 9, .8)] : [sheet(-.78, .42, .15, 2, .97), sheet(1.16, 2.04, .1, 6, .93), sheet(-2.08, -1.34, .11, 8, .92), sheet(.92, 1.18, .045, 9, .78)]);
  const wh = [], rim = []; for (const x of [-1.36, 1.36]) for (const s of [-1, 1]) { const z = s * .77; wh.push(at(lathe([[.2, -.1], [.3, -.115], [.345, -.09], [.362, -.03], [.362, .03], [.345, .09], [.3, .115], [.2, .1]], q > 1 ? 14 : 40), [x, .36, z], [Math.PI / 2, 0, 0])); for (let k = 0; k < 7; k++) rim.push(at(new THREE.BoxGeometry(.2, .036, .03), [x, .36, z], [0, 0, k * Math.PI * 2 / 7], 1).translate(Math.cos(k * Math.PI * 2 / 7) * .11, Math.sin(k * Math.PI * 2 / 7) * .11, s * .1)); rim.push(at(new THREE.TorusGeometry(.212, .018, 8, 36), [x, .36, z + s * .105]), at(new THREE.CylinderGeometry(.05, .06, .05, 16), [x, .36, z + s * .1], [Math.PI / 2, 0, 0])); }
  const under = merge([new THREE.BoxGeometry(3.9, .5, 1.36).translate(0, .52, 0), ...[-1.36, 1.36].flatMap(x => [-1, 1].map(s => at(new THREE.CylinderGeometry(.2, .2, .04, 20), [x, .36, s * .8], [Math.PI / 2, 0, 0])))]);
  const trim = []; for (const s of [-1, 1]) { trim.push(at(new RoundedBoxGeometry(.13, .13, .2, 3, .045), [.78, B + .1, s * (wid(.78) + .09)], [0, s * -.12, 0]), at(new THREE.BoxGeometry(.05, .03, .12), [.8, B + .03, s * (wid(.8) - .01)])); for (const x of [-.02, -1.02]) trim.push(at(new RoundedBoxGeometry(.17, .032, .03, 2, .012), [x, .86, s * (wid(x) * .985 + .008)])); if (suv) trim.push(tube([[-1.7, 1.72, s * .6], [-1.6, 1.82, s * .62], [.1, 1.83, s * .62], [.25, 1.74, s * .6]], .02, 20, 6)); }
  for (const s of [.12, -.42]) trim.push(tube([[1.14, T(1.14) + .02, s], [.98, T(.98) + .035, s + .22], [.86, T(.86) + .035, s + .46]], .009, 8, 5));
  return { body, snow, wh: merge(wh), rim: merge(rim), under, trim: merge(trim), suv };
};
export const carPaint = suv => {
  const Q = SPEC[suv ? 'suv' : 'sedan'], f = x => x.toFixed(3), m = surf({ color: '#fff', roughness: .3, metalness: .25, clearcoat: 1, clearcoatRoughness: .06 }, {
    snow: .8, dirt: .16, bump: .03, scale: 1, extra: `
    float cx=vC.x,cv=vC.y,aa=fwidth(cv)+.01,ax=fwidth(cx)+.004; float cap=step(cv,-.02), sd=step(0.,cv);
    #define BD(v,a,b,e) (smoothstep(a-e,a+e,v)*(1.-smoothstep(b-e,b+e,v)))
    if(cap<.5&&cv<2.95){float w=min(length(vec2(cx-1.36,vLP.y-.36)),length(vec2(cx+1.36,vLP.y-.36))); if(w<.405) discard; diffuseColor.rgb*=mix(.35,1.,smoothstep(.41,.46,w));}
    float k=cv-3.; float xr=${f(Q.sg[0])}+k*${f(Q.sg[2])},xf=${f(Q.sg[1])}-k*${f(Q.sg[3])};
    float so=BD(cv,3.06,3.94,aa)*BD(cx,xr-.035,xf+.035,ax), si=BD(cv,3.13,3.88,aa)*BD(cx,xr,xf,ax);
    float pil=BD(cx,-.2,-.09,ax)${suv ? '+BD(cx,-1.22,-1.12,ax)' : ''}; float gs=si*(1.-pil);
    float wf=BD(cv,4.32,7.,aa)*BD(cx,${f(Q.front[0])},${f(Q.front[1])},ax),wr=BD(cv,4.36,7.,aa)*BD(cx,${f(Q.rear[0])},${f(Q.rear[1])},ax);
    float gls=clamp(gs+wf+wr,0.,1.), blk=clamp(si*pil+(BD(cv,4.24,7.,aa)*(BD(cx,${f(Q.front[0] - .03)},${f(Q.front[1] + .03)},ax)+BD(cx,${f(Q.rear[0] - .03)},${f(Q.rear[1] + .03)},ax))-wf-wr),0.,1.), chr=clamp(so-si,0.,1.);
    float gap=0.; for(int i=0;i<3;i++){float gx=i==0?-.14:(i==1?1.02:${suv ? '-1.2' : '-1.1'}); gap=max(gap,(1.-smoothstep(.004,.004+ax*1.4,abs(cx-gx)))*BD(cv,.95,3.02,aa));} gap=max(gap,(1.-smoothstep(.02,.02+aa,abs(cv-.95)))*BD(cx,-1.1,1.02,ax)); gap=max(gap,(1.-smoothstep(.004,.004+ax*1.4,abs(cx-${f(Q.front[1] + .06)})))*step(3.6,cv)); gap=max(gap,(1.-smoothstep(.03,.03+aa,abs(cv-3.75)))*step(${f(Q.front[1] + .06)},cx)*(1.-step(2.06,cx)));
    float lam=0.,tl=0.; float nose=step(0.,vLP.x);
    { float az=abs(vLP.z); float hl=nose*(cap*BD(az,.3,.66,.012)*BD(vLP.y,${suv ? '.62,.74' : '.54,.655'},.01)+sd*BD(cx,1.96,2.3,.012)*BD(cv,2.2,${suv ? '2.95' : '2.9'},.05)); lam=clamp(hl,0.,1.); float tr=(1.-nose)*(cap*BD(az,.26,.68,.012)*BD(vLP.y,${suv ? '.72,.86' : '.66,.78'},.01)+sd*BD(cx,-2.3,-1.98,.012)*BD(cv,2.25,2.92,.05)); tl=clamp(tr,0.,1.);
      float gr=nose*cap*BD(az,-1.,.27,.01)*BD(vLP.y,${suv ? '.56,.76' : '.48,.64'},.01); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02)+.1*step(.6,fract(vLP.y*32.)),gr);
      float lowb=cap*(1.-smoothstep(.42,.44,vLP.y)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03),lowb);
      float pl=cap*BD(az,-1.,.24,.006)*BD(vLP.y,.44,.53,.005)*(1.-nose*.0); float ch=step(.42,fract(vLP.z*17.))*BD(vLP.y,.46,.51,.004)*BD(az,-1.,.205,.004)*step(.25,h21(floor(vec2(vLP.z*17.,3.)))); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.82,.84,.86),vec3(.03),ch),pl); }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.026,.03),clamp(blk+gap*.92+sd*(1.-smoothstep(.72,.8,cv)),0.,1.));
    vec3 gc=vec3(.012,.017,.026); float sil=BD(fract(cx*1.1+.36),.2,.5,.03)*BD(cv,3.13,3.5,.06)*gs; gc=mix(gc,vec3(.004),sil); diffuseColor.rgb=mix(diffuseColor.rgb,gc,gls); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.65,.7),chr+lam*.6); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.006,.008)*(.5+.7*step(.5,fract(vLP.y*26.))),tl);`
  });
  const o = m.onBeforeCompile; m.onBeforeCompile = s => {
    o(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aC; varying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=aC;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <normal_fragment_begin>', '{float q=(gls+lam*.7+tl*.5)*(1.-sn); roughnessFactor=mix(roughnessFactor,.045,q); metalnessFactor=mix(metalnessFactor,0.,clamp(q+blk+gap,0.,1.)); float c=chr*(1.-sn); roughnessFactor=mix(roughnessFactor,.18,c); metalnessFactor=mix(metalnessFactor,1.,c); roughnessFactor=mix(roughnessFactor,.8,blk);}\n#include <normal_fragment_begin>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.55,.012,.008)*tl*(1.-sn)*.07;');
  };
  const key = 'car' + suv; m.customProgramCacheKey = () => key; return m;
};

/* 전구로 엮은 사슴 조형물 */
export const ledDeer = (graze = 0) => {
  const L = []; const ring = (c, rx, ry, tilt, n = 20) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, y = Math.sin(a) * ry, z = Math.cos(a) * rx; p.push([c[0] - y * tilt, c[1] + y, c[2] + z]); } L.push([p, true]); };
  const S = [[-1.0, 1.52, .18, .2], [-.78, 1.55, .3, .33], [-.4, 1.52, .34, .37], [0, 1.5, .33, .36], [.4, 1.54, .33, .4], [.68, 1.62, .25, .36]]; S.forEach(([x, y, a, b]) => ring([x, y, 0], a, b, 0));
  for (const a of [0, .8, 1.57, 2.35, 3.14, 3.93, 4.71, 5.5]) L.push([[[-1.12, 1.55, 0], ...S.map(([x, y, rx, ry]) => [x, y + Math.sin(a) * ry, Math.cos(a) * rx]), [.84, 1.78, Math.cos(a) * .15]]]);
  const H = graze ? [1.72, .62] : [1.34, 2.62], nk = graze ? [[.7, 1.86, 0], [1.12, 1.62, 0], [1.48, 1.0, 0], [H[0], H[1], 0]] : [[.62, 1.92, 0], [.86, 2.2, 0], [1.04, 2.5, 0], [H[0], H[1], 0]], nl = graze ? [[.82, 1.42, 0], [1.16, 1.2, 0], [1.36, .74, 0], [1.6, .48, 0]] : [[.84, 1.62, 0], [1.08, 1.95, 0], [1.22, 2.3, 0], [1.34, 2.42, 0]]; L.push([nk], [nl]); for (const s of [-1, 1]) L.push([nk.map(([x, y], i) => [(x + nl[i][0]) / 2, (y + nl[i][1]) / 2, s * (.16 - i * .025)])]);
  const f = graze ? [.35, -.42] : [.5, -.12], [hx, hy] = H; ring([hx, hy - .08, 0], .13, .15, 0, 12); L.push([[[hx - .08, hy + .1, 0], [hx + f[0] * .6, hy + f[1] * .5 + .03, 0], [hx + f[0], hy + f[1], 0], [hx + f[0] * .8, hy + f[1] - .12, 0], [hx, hy - .22, 0]]]); for (const s of [-1, 1]) { L.push([[[hx, hy, s * .12], [hx + f[0] * .6, hy + f[1] * .7, s * .09], [hx + f[0], hy + f[1] - .04, 0]]], [[[hx - .06, hy + .1, s * .08], [hx - .16, hy + .2, s * .26], [hx - .04, hy + .12, s * .2]]]);
    if (!graze) { const b = [hx - .06, hy + .12, s * .07]; L.push([[b, [hx - .2, hy + .42, s * .22], [hx - .32, hy + .8, s * .46], [hx - .18, hy + 1.16, s * .52]]], [[[hx - .17, hy + .36, s * .18], [hx + .1, hy + .6, s * .26]]], [[[hx - .27, hy + .62, s * .36], [hx + .02, hy + .92, s * .42]]], [[[hx - .31, hy + .8, s * .46], [hx - .52, hy + 1.08, s * .5]]]); }
    for (const [x, d, y] of [[.58, .08, 1.3], [-.82, -.1, 1.34]]) for (const o of [-.07, .07]) L.push([[[x + o, y, s * .2], [x + o * .7 + d * .4, .82, s * .22], [x + o * .5 - d * .6, .72, s * .22], [x + o * .4 + d * .2, .06, s * .22]]]); }
  L.push([[[-1.08, 1.68, 0], [-1.24, 1.72, 0], [-1.2, 1.5, 0], [-1.06, 1.46, 0]]]);
  const wire = [], pos = [], col = []; L.forEach(([p, closed]) => { const c = new THREE.CatmullRomCurve3(p.map(q => V(...q)), !!closed), n = Math.max(6, Math.ceil(c.getLength() * 9)); wire.push(new THREE.TubeGeometry(c, n, .013, 5, !!closed)); const k = Math.ceil(c.getLength() * 11); for (let i = 0; i < k; i++) { const q = c.getPointAt(i / k); pos.push(q.x, q.y, q.z); C('#ffd9a0').lerp(C('#fff1d8'), h1(i + pos.length)).multiplyScalar(1.05).toArray(col, col.length); } });
  return { wire: merge(wire), pos, col };
};

/* 평평한 곳에 쌓인 눈 이불 */
export const quilt = (w, d, h, k = 1) => { const nx = 30, nz = 12, p = [], ix = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const u = i / nx * 2 - 1, v = j / nz * 2 - 1, e = 1 - Math.pow(Math.max(Math.abs(u), Math.abs(v)), 8), x = u * w / 2 * (1 + .03 * n2(v * 3 + k, 2)), z = v * d / 2 * (.94 + .12 * n2(u * 6 + k, v > 0 ? 3 : 9)); p.push(x, -.02 + h * Math.sqrt(Math.max(0, e)) * (.55 + .7 * n2(x * 1.6 + k, z * 2 + 4) + .2 * n2(x * 6, z * 6 + k)), z); } for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + nz + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } return mesh(p, ix); };
