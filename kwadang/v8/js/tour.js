// 단지 둘러보기: 지도의 길·놀이터·산책로·이웃 건물까지 한 장면으로 짓는다.
// 가운데 우리 집 마당(경기장)은 게임 무대를 그대로 쓰고, 그 자리만큼 둘레를 조금 벌린다.
import * as THREE from 'three';
import { V, C, sr, rr, reseed, M4, NOISE, inst, merge, at, lathe, surf, plain, snowMat, iron, needleMat, firGeo, barkMat } from './kit.js';
import { drape, carModel, carPaint } from './model.js';

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const warp = (x, z) => [x + 15 * ss(18, 42, x) - 9 * ss(20, 50, -x), z + 20 * ss(6, 40, z)];
export const YARD = 'float yd(vec2 p){vec2 q=abs(p-vec2(0.,-6.))-vec2(28.,19.);return length(max(q,0.))+min(max(q.x,q.y),0.)-6.;}';
const yard = (x, z) => { const a = Math.abs(x) - 28, b = Math.abs(z + 6) - 19; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 6; };
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

/* 잎 떨어진 나무: 굵은 줄기에서 잔가지까지 */
const bareGeo = (sd, depth = 5) => {
  reseed(sd); const L = [], UP = V(0, 1, 0), cy = [new THREE.CylinderGeometry(.7, 1, 1, 6, 1, true), new THREE.CylinderGeometry(.6, 1, 1, 4, 1, true), new THREE.CylinderGeometry(.5, 1, 1, 3, 1, true)];
  const go = (p, d, len, r, n) => { const e = p.clone().addScaledVector(d, len); L.push(cy[n > 3 ? 0 : n > 1 ? 1 : 2].clone().applyMatrix4(new THREE.Matrix4().compose(p.clone().lerp(e, .5), new THREE.Quaternion().setFromUnitVectors(UP, d), V(r, len * 1.04, r)))); if (n) for (let i = 0, k = n > 3 ? 4 : n > 2 ? 3 : n > 1 ? 2 : 2; i < k; i++) go(e, d.clone().add(V(rr(-.75, .75), rr(.0, .5), rr(-.75, .75))).normalize(), len * rr(.62, .82), r * .6, n - 1); };
  go(V(0, 0, 0), V(rr(-.05, .05), 1, rr(-.05, .05)).normalize(), 2.3, .2, depth); return merge(L);
};

export function buildTour({ scene, U, T, town, led, ren, slide, city }) {
  const g = new THREE.Group(); scene.add(g); const me = T.list.find(b => b.me), X0 = 1.5, Z0 = -31.5 - me.D / 2, W = ([x, z]) => { const [a, b] = warp(x, z); return [a + X0, b + Z0]; };
  const dense = (p, st = 6) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const n = Math.max(1, Math.ceil(Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) / st)); for (let k = 0; k < n; k++) o.push(W([p[i][0] + (p[i + 1][0] - p[i][0]) * k / n, p[i][1] + (p[i + 1][1] - p[i][1]) * k / n])); } o.push(W(p[p.length - 1])); return o; };
  const roads = T.roads.map(r => ({ ...r, p: dense(r.p), big: /trunk|primary|secondary|tertiary/.test(r.k), foot: /foot|path|steps|cycle|pedes/.test(r.k), svc: /service|residential|unclass|living/.test(r.k) })), areas = T.areas.map(a => ({ ...a, p: a.p.map(W) })), own = T.own.map(p => dense(p, 12)), B = town.list, isOwn = (x, z) => own.some(p => inside(p, x, z));
  const walk = (p, st, f, o = 0) => { let acc = o; for (let i = 0; i < p.length - 1; i++) { const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dz) || 1e-6; while (acc < l) { f(p[i][0] + dx * acc / l, p[i][1] + dz * acc / l, dx / l, dz / l); acc += st; } acc -= l; } };

  // 마당 앞길을 단지 길과 잇는다
  { let b = null; for (const r of roads) if (r.svc) for (const q of r.p) if (q[0] > 33 && Math.abs(q[1] + 27) < 9 && (!b || q[0] < b[0])) b = q; if (b) roads.push({ k: 'service', w: 5, svc: 1, p: [[30, -27], [(30 + b[0]) / 2, -27], b] }); }

  /* 점유 지도: 나무·차·가로등이 건물이나 길 위에 서지 않게 */
  const OS = 760, ON = 1520, ocv = Object.assign(document.createElement('canvas'), { width: ON, height: ON }), oc = ocv.getContext('2d', { willReadFrequently: true }), OC = [-40, 90]; oc.setTransform(ON / OS, 0, 0, ON / OS, ON / 2 - OC[0] * ON / OS, ON / 2 - OC[1] * ON / OS);
  const path = (c, p, close) => { c.beginPath(); p.forEach(([x, z], i) => i ? c.lineTo(x, z) : c.moveTo(x, z)); if (close) c.closePath(); };
  oc.fillStyle = '#000'; oc.fillRect(-900, -900, 1800, 1800); oc.lineCap = oc.lineJoin = 'round'; oc.strokeStyle = oc.fillStyle = '#fff'; const box = (c, b, m) => { c.save(); c.translate(b.wx, b.wz); c.rotate(-b.r); c.fillRect(-b.L / 2 - m, -b.D / 2 - m, b.L + m * 2, b.D + m * 2); c.restore(); }; B.forEach(b => box(oc, b, 1.6)); for (const r of roads) { path(oc, r.p); oc.lineWidth = r.w + (r.foot ? .8 : 1.6); oc.stroke(); } for (const a of areas) if (/playground|pitch|parking|school/.test(a.k)) { path(oc, a.p, 1); oc.fill(); }
  let od = oc.getImageData(0, 0, ON, ON).data; const occ = (x, z) => { const i = (x - OC[0]) * ON / OS + ON / 2 | 0, j = (z - OC[1]) * ON / OS + ON / 2 | 0; return i < 0 || j < 0 || i >= ON || j >= ON || od[(j * ON + i) * 4] > 90 || yard(x, z) < 1.5; }, mark = () => { od = oc.getImageData(0, 0, ON, ON).data; };

  /* 주차: 단지 길 양쪽에 직각으로 */
  const cc = ['#d8dade', '#15171b', '#7a7f86', '#e6e4de', '#26344f', '#4b1318', '#a9adb2', '#1b2620', '#c9ccd1', '#2b2d31'], CL = [[], []], CK = [[], []], bays = []; reseed(2024);
  for (const r of roads) if (r.svc) for (const s of [-1, 1]) walk(r.p, 1.86, (x, z, dx, dz) => { const nx = -dz * s, nz = dx * s, q = r.w / 2 + 2.15, cx = x + nx * q, cz = z + nz * q; if (!isOwn(cx, cz)) return; for (const [a, b] of [[0, 0], [1.7, 0], [-1.2, .8], [-1.2, -.8], [1.7, .8], [1.7, -.8]]) if (occ(cx + nx * a + dx * b, cz + nz * a + dz * b)) return; bays.push([cx, cz, nx, nz]); if (sr() < .74) { const k = sr() < .42 ? 1 : 0; CL[k].push(M4([cx + rr(-.08, .08), .1, cz + rr(-.08, .08)], [0, Math.atan2(-nz, nx) + (sr() < .5 ? Math.PI : 0) + rr(-.03, .03), 0], .7)); CK[k].push(C(cc[sr() * 10 | 0])); } });
  oc.lineCap = 'butt'; oc.lineWidth = 2; for (const [x, z, nx, nz] of bays) { path(oc, [[x - nx * 1.8, z - nz * 1.8], [x + nx * 1.9, z + nz * 1.9]]); oc.stroke(); } mark();

  /* 가로등 자리와 빛 웅덩이 */
  const LP = [], far = (x, z, d) => LP.every(l => Math.hypot(l[0] - x, l[1] - z) > d); roads.forEach((r, i) => { let k = 0; const st = r.big ? 17 : r.foot ? 15 : 14; if (r.x || Math.hypot(r.p[0][0], r.p[0][1]) > 420) return; walk(r.p, st, (x, z, dx, dz) => { for (const s of k++ % 2 ? [1, -1] : [-1, 1]) { const q = r.w / 2 + (r.big ? .9 : r.foot ? .8 : .7), lx = x - dz * s * q, lz = z + dx * s * q; if (yard(lx, lz) < 3 || !far(lx, lz, r.big ? 12 : 10) || B.some(b => Math.hypot(b.wx - lx, b.wz - lz) < b.L && (() => { const c = Math.cos(-b.r), t = Math.sin(-b.r), a = (lx - b.wx), e = (lz - b.wz); return Math.abs(a * c + e * t) < b.L / 2 + .4 && Math.abs(-a * t + e * c) < b.D / 2 + .4; })())) continue; LP.push([lx, lz, r.big ? 1 : 0, Math.atan2(dz * s, -dx * s * 0 + dx * s) , -dz * s, dx * s]); if (!r.big) return; } }, 5 + i % 5); });

  /* 바닥 그림: 안쪽(단지)은 촘촘하게, 바깥(도시)은 성글게 */
  const paint = (N, span, ox, oz, fine) => {
    const cv = Object.assign(document.createElement('canvas'), { width: N, height: N }), c = cv.getContext('2d'), k = N / span; c.setTransform(k, 0, 0, k, N / 2 - ox * k, N / 2 - oz * k); c.lineCap = c.lineJoin = 'round';
    c.fillStyle = '#7e8aa8'; c.fillRect(-2000, -2000, 4000, 4000); own.forEach(p => { path(c, p, 1); c.fillStyle = '#b3bfd8'; c.fill(); });
    for (const a of areas) { const F = { pitch: '#b49c7a', school: '#a0977f', parking: '#565d70', grass: '#a9b6cd', park: '#a9b6cd', garden: '#a9b6cd', commercial: '#747d95', playground: null }[a.k]; if (!F) continue; path(c, a.p, 1); c.fillStyle = F; c.fill(); if (a.k === 'pitch') { c.strokeStyle = 'rgba(235,240,250,.8)'; c.lineWidth = .25; c.stroke(); } }
    reseed(5); areas.filter(a => a.k === 'playground').forEach((a, i) => { path(c, a.p, 1); c.save(); c.strokeStyle = '#d5deef'; c.lineWidth = 1.2; c.stroke(); c.clip(); c.fillStyle = ['#b86a48', '#4b93a1', '#b08a48'][i % 3]; c.fill(); const cx = a.p.reduce((s, q) => s + q[0], 0) / a.p.length, cz = a.p.reduce((s, q) => s + q[1], 0) / a.p.length; for (let j = 0; j < 3; j++) { c.fillStyle = ['#e0a452', '#6fb4c0', '#cf6a50'][(i + j) % 3]; c.beginPath(); c.ellipse(cx + rr(-6, 6), cz + rr(-4, 4), rr(2, 5), rr(1.6, 3.4), rr(0, 3), 0, 7); c.fill(); } c.restore(); });
    for (const r of roads) if (r.foot && !r.x) { path(c, r.p); c.strokeStyle = '#d3dcee'; c.lineWidth = r.w + .9; c.stroke(); c.strokeStyle = '#7f7f8e'; c.lineWidth = r.w * .82; c.stroke(); if (fine) { c.strokeStyle = 'rgba(60,60,80,.35)'; c.lineWidth = r.w * .3; c.stroke(); } }
    for (const big of [0, 1]) { const L = roads.filter(r => !r.foot && !!r.big === !!big); for (const r of L) { path(c, r.p); c.strokeStyle = '#cbd5ea'; c.lineWidth = r.w + 1.5; c.stroke(); } if (!big) { c.strokeStyle = '#4a5166'; for (const [x, z, nx, nz] of bays) { c.lineCap = 'butt'; path(c, [[x - nx * 2.4, z - nz * 2.4], [x + nx * 1.9, z + nz * 1.9]]); c.lineWidth = 1.95; c.stroke(); } if (fine) { c.strokeStyle = 'rgba(225,232,245,.75)'; c.lineWidth = .12; for (const [x, z, nx, nz] of bays) for (const s of [-.93, .93]) { path(c, [[x - nx * 1.8 - nz * s, z - nz * 1.8 + nx * s], [x + nx * 1.9 - nz * s, z + nz * 1.9 + nx * s]]); c.stroke(); } } c.lineCap = 'round'; } for (const r of L) { path(c, r.p); c.strokeStyle = big ? '#3d4356' : '#4b5267'; c.lineWidth = r.w; c.stroke(); } for (const r of L) { const n = Math.max(1, Math.round(r.w / 2.5)); for (let i = 0; i < n; i++) for (const q of [-.55, .55]) { const o = (i + .5) / n * r.w - r.w / 2 + q, P = r.p.map(([x, z], j) => { const a = r.p[Math.max(0, j - 1)], b = r.p[Math.min(r.p.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - (b[1] - a[1]) / l * o, z + (b[0] - a[0]) / l * o]; }); path(c, P); c.strokeStyle = 'rgba(20,23,34,.62)'; c.lineWidth = .42; c.stroke(); } if (big) { path(c, r.p); c.strokeStyle = '#c08a34'; c.lineWidth = .22; c.stroke(); } } }
    c.lineCap = 'butt'; for (const r of roads) if (r.x) walk(r.p, .95, (x, z, dx, dz) => { path(c, [[x + dz * 1.3, z - dx * 1.3], [x - dz * 1.3, z + dx * 1.3]]); c.strokeStyle = 'rgba(232,238,250,.85)'; c.lineWidth = .46; c.stroke(); }, .3);
    for (const b of B) { c.fillStyle = b.own ? '#8b97b4' : '#6d7893'; box(c, b, 1.1); c.fillStyle = '#4b5470'; box(c, b, .2); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t;
  };
  const S1 = 560, O1 = [-52, 100], S2 = 1300, tA = paint(4096, S1, O1[0], O1[1], 1), tB = paint(2048, S2, 0, 60, 0);
  const lcv = Object.assign(document.createElement('canvas'), { width: 2048, height: 2048 }), lx = lcv.getContext('2d'), lk = 2048 / 760; lx.fillStyle = '#000'; lx.fillRect(0, 0, 2048, 2048); lx.setTransform(lk, 0, 0, lk, 1024 - OC[0] * lk, 1024 - OC[1] * lk); lx.globalCompositeOperation = 'lighter';
  for (const [x, z, big, , nx, nz] of LP) { const X = x - nx * (big ? 1.6 : .6), Z = z - nz * (big ? 1.6 : .6), r = big ? 13 : 9.5, gd = lx.createRadialGradient(X, Z, .3, X, Z, r); const a = big ? '255,196,140' : '255,160,84'; gd.addColorStop(0, `rgba(${a},.62)`); gd.addColorStop(.18, `rgba(${a},.36)`); gd.addColorStop(.5, `rgba(${a},.1)`); gd.addColorStop(1, `rgba(${a},0)`); lx.fillStyle = gd; lx.fillRect(X - r, Z - r, r * 2, r * 2); }
  for (const b of B) { lx.save(); lx.translate(b.wx, b.wz); lx.rotate(-b.r); for (const s of [1, -1]) { const gd = lx.createLinearGradient(0, s * b.D / 2, 0, s * (b.D / 2 + 7)); gd.addColorStop(0, `rgba(255,190,120,${s > 0 ? .2 : .1})`); gd.addColorStop(1, 'rgba(255,190,120,0)'); lx.fillStyle = gd; lx.fillRect(-b.L / 2, s > 0 ? b.D / 2 : -b.D / 2 - 7, b.L, 7); } lx.restore(); }
  const tL = new THREE.CanvasTexture(lcv); tL.flipY = false; tL.colorSpace = THREE.SRGBColorSpace;

  const gm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .92 }); gm.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tA: { value: tA }, tB: { value: tB }, tL: { value: tL }, uT: U.t }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG; uniform sampler2D tA,tB,tL; uniform float uT;' + NOISE + YARD + `
      vec3 alb(vec2 p){vec2 w=p+(vec2(vn(p*1.7),vn(p*1.7+9.))-.5)*.55+(vec2(vn(p*.6+3.),vn(p*.6+5.))-.5)*.5; vec2 a=(w-vec2(${O1[0]}.,${O1[1]}.))/${S1}.+.5,b=(w-vec2(0.,60.))/${S2}.+.5; vec3 o=texture2D(tB,b).rgb,i=texture2D(tA,a).rgb; vec2 e=abs(a-.5); return mix(o,i,1.-smoothstep(.47,.495,max(e.x,e.y)));}`)
      .replace('#include <color_fragment>', `if(yd(vG.xz)<0.) discard;
        vec3 al=alb(vG.xz); float lum=dot(al,vec3(.3,.6,.1)), sn=smoothstep(.1,.2,lum), dk=exp(-length(cameraPosition-vG)*.006); float f1=fbm(vG.xz*.9),f2=vn(vG.xz*4.);
        al=mix(al,vec3(.42,.49,.66),smoothstep(.5,.72,f1)*.55*(1.-sn)); al*=mix(.75+.5*f2,.8+.32*f1,sn); diffuseColor.rgb=al*mix(1.,1.22,sn); float wet=(1.-sn)*(1.-smoothstep(.45,.7,f1))*(.35+.65*dk);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.34,wet);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {vec2 p=vG.xz; float e=.35; float a=fbm(p*.34),b=fbm((p+vec2(e,0.))*.34),c=fbm((p+vec2(0.,e))*.34); vec3 wn=normalize(vec3((a-b)*2.6*sn,1.,(a-c)*2.6*sn)+vec3(vn(p*3.)-.5,0.,vn(p*3.+7.)-.5)*.16*dk); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {vec3 L=texture2D(tL,(vG.xz-vec2(${OC[0]}.,${OC[1]}.))/760.+.5).rgb; vec2 e=abs((vG.xz-vec2(${OC[0]}.,${OC[1]}.))/760.); L*=1.-smoothstep(.46,.5,max(e.x,e.y)); totalEmissiveRadiance+=diffuseColor.rgb*L*6.;}`);
  };
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(1300, 1300, 1, 1).rotateX(-Math.PI / 2), gm); gr.position.y = .06; gr.receiveShadow = true; g.add(gr);

  /* 가로등 */
  {
    const post = merge([lathe([[0, 0], [.16, 0], [.14, .3], [.06, .5], [.05, 4.2], [0, 4.2]], 8)]), head = at(new THREE.SphereGeometry(.24, 10, 8), [0, 4.4, 0]), arm = merge([lathe([[0, 0], [.18, 0], [.12, .6], [.08, 6.6], [0, 6.6]], 8), at(new THREE.CylinderGeometry(.05, .06, 2.2, 6), [-1, 6.65, 0], [0, 0, Math.PI / 2]), at(new THREE.BoxGeometry(.8, .12, .3), [-1.9, 6.62, 0])]), ah = at(new THREE.BoxGeometry(.7, .05, .24), [-1.9, 6.54, 0]);
    const L = [[], []], p = [], c = []; for (const [x, z, big, , nx, nz] of LP) { L[big].push(M4([x, .05, z], [0, Math.atan2(-nz, nx), 0], 1)); const y = big ? 6.5 : 4.4; p.push(x - (big ? nx * 1.9 : 0), y, z - (big ? nz * 1.9 : 0)); (big ? C('#ffd2a0') : C('#ffa050')).multiplyScalar(big ? .8 : .7).toArray(c, c.length); }
    g.add(inst(post, iron(), L[0]), inst(head, new THREE.MeshBasicMaterial({ color: C('#ffb468').multiplyScalar(5) }), L[0]), inst(arm, plain('#4a5058', { metalness: .6, roughness: .5 }), L[1]), inst(ah, new THREE.MeshBasicMaterial({ color: C('#ffe0b8').multiplyScalar(6) }), L[1])); led(p, c, 34, .15, g);
  }

  /* 놀이터마다 미끄럼틀 */
  for (const a of areas) if (a.k === 'playground' && slide) { const x = a.p.reduce((s, q) => s + q[0], 0) / a.p.length, z = a.p.reduce((s, q) => s + q[1], 0) / a.p.length; if (yard(x, z) < 6) continue; const o = slide.clone(); o.position.set(x, .1, z); o.rotation.y = x * .37; o.scale.setScalar(1.15); g.add(o); }

  /* 나무: 단지 안은 울창하게, 큰길에는 가로수 */
  {
    reseed(909); const fir = [[], [], []], bare = [[], [], []], lp = [], lc = [], put = (x, z, big) => { const k = sr(); if (!big && k < .4) { const s = rr(.75, 1.25); fir[sr() * 3 | 0].push(M4([x, .1, z], [0, sr() * 6, 0], [s, s * rr(.9, 1.25), s])); } else { const s = big ? rr(.75, .95) : rr(.7, 1.15); bare[sr() * 3 | 0].push(M4([x, .1, z], [rr(-.05, .05), sr() * 6, rr(-.05, .05)], s)); if (!big && sr() < .13 && Math.hypot(x, z) < 210) for (let i = 0; i < 130; i++) { const a = rr(0, 6.28), h = rr(1.4, 6.6) * s, r = Math.sqrt(sr()) * 2.5 * s * ss(1, 3.6, h) * (1 - ss(5, 7.6, h) * .6); lp.push(x + Math.cos(a) * r, h, z + Math.sin(a) * r); C(sr() < .8 ? '#ffc27a' : '#ff9b45').multiplyScalar(1.1).toArray(lc, lc.length); } } };
    const bb = own.flat(), x0 = Math.min(...bb.map(p => p[0])), x1 = Math.max(...bb.map(p => p[0])), z0 = Math.min(...bb.map(p => p[1])), z1 = Math.max(...bb.map(p => p[1])), st = 5.1; for (let x = x0; x < x1; x += st) for (let z = z0; z < z1; z += st) { const a = x + rr(-2.1, 2.1), b = z + rr(-2.1, 2.1); if (sr() < .9 && isOwn(a, b) && !occ(a, b) && !occ(a + 1.3, b) && !occ(a - 1.3, b) && !occ(a, b + 1.3) && !occ(a, b - 1.3)) put(a, b, 0); }
    for (const r of roads) if (r.big && Math.hypot(...r.p[r.p.length >> 1]) < 420) for (const s of [-1, 1]) walk(r.p, 7.5, (x, z, dx, dz) => { const q = r.w / 2 + 1.9, a = x - dz * s * q, b = z + dx * s * q; if (!occ(a, b)) put(a, b, 1); }, 2);
    const nm = needleMat(.42); fir.forEach((L, v) => { const f = firGeo(74, 7.4, 2.2, 71 + v * 13), d = drape(f.userData.fr.filter((_, i) => i % 3), { sd: 9 + v * 31, nz: 5, nx: 4, h: .15, w: .36 }); const a = inst(f, nm, L), b = inst(d, snowMat(), L); g.add(a, b, inst(at(new THREE.CylinderGeometry(.07, .2, 6.4, 6), [0, 3.1, 0]), barkMat(), L)); }); bare.forEach((L, v) => g.add(inst(bareGeo(40 + v * 9), barkMat(), L))); if (lp.length) led(lp, lc, 3.6, .6, g); g.userData.trees = [fir.map(l => l.length), bare.map(l => l.length)];
  }

  /* 주차된 차와 달리는 차 */
  [0, 1].forEach(k => { const q = carModel(!!k, 3.2); g.add(inst(q.body, carPaint(!!k), CL[k], CK[k]), inst(q.wh, plain('#101114', { roughness: .92 }), CL[k]), inst(q.snow, snowMat(), CL[k])); });
  const mv = [], RL = roads.filter(r => r.big && r.p.length > 6).map(r => { let l = 0; const s = [0]; for (let i = 1; i < r.p.length; i++) s.push(l += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1])); return { ...r, s, l }; }).filter(r => r.l > 60); reseed(31); RL.forEach((r, i) => { const n = Math.min(7, Math.ceil(r.l / 55)); for (let k = 0; k < n; k++) mv.push({ r, u: sr() * r.l, d: k % 2 ? 1 : -1, v: rr(8, 13), o: r.w * (.17 + .16 * (sr() < .5 ? 0 : 1)) }); });
  const mq = carModel(false, 3.2), mb = inst(mq.body, carPaint(false), mv.map(() => M4([0, 0, 0])), mv.map((_, i) => C(cc[i * 3 % 10]))), mw = inst(mq.wh, plain('#101114'), mv.map(() => M4([0, 0, 0]))); g.add(mb, mw); const hp = new Float32Array(mv.length * 12), hc = []; mv.forEach(() => { hc.push(2.2, 2, 1.6, 2.2, 2, 1.6, 1.6, .06, .04, 1.6, .06, .04); }); const hl = led(Array.from(hp), hc, 9, 0, g), ha = hl.geometry.attributes.position; hl.frustumCulled = false;
  // 앞길을 비추는 전조등 빛
  const bm = inst(new THREE.PlaneGeometry(9, 4.6).rotateX(-Math.PI / 2).translate(6.2, .16, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; void main(){float y=abs(u.y-.5)*2.;float w=.25+.75*u.x;float a=smoothstep(w,0.,y)*smoothstep(0.,.12,u.x)*pow(1.-u.x,1.4);gl_FragColor=vec4(vec3(1.,.86,.62)*a*.55,1.);}' }), mv.map(() => M4([0, 0, 0]))); bm.castShadow = bm.receiveShadow = false; g.add(bm);
  const mm = new THREE.Matrix4(), v = V(); const drive = dt => { mv.forEach((c, i) => { c.u += c.v * c.d * dt; if (c.u < 0) c.u += c.r.l; if (c.u > c.r.l) c.u -= c.r.l; let k = 1; while (k < c.r.s.length - 1 && c.r.s[k] < c.u) k++; const a = c.r.p[k - 1], b = c.r.p[k], t = (c.u - c.r.s[k - 1]) / (c.r.s[k] - c.r.s[k - 1] || 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l * c.d, dz = (b[1] - a[1]) / l * c.d, x = a[0] + (b[0] - a[0]) * t - dz * c.o, z = a[1] + (b[1] - a[1]) * t + dx * c.o; mm.makeRotationY(Math.atan2(-dz, dx)); mm.scale(v.set(.7, .7, .7)); mm.setPosition(x, .1, z); mb.setMatrixAt(i, mm); mw.setMatrixAt(i, mm); bm.setMatrixAt(i, mm); [[2.2, .58], [2.2, -.58], [-2.25, .6], [-2.25, -.6]].forEach(([q, w], j) => { v.set(q, .72, w).applyMatrix4(mm); ha.setXYZ(i * 4 + j, v.x, v.y, v.z); }); }); mb.instanceMatrix.needsUpdate = mw.instanceMatrix.needsUpdate = bm.instanceMatrix.needsUpdate = ha.needsUpdate = true; }; drive(0);

  /* 지도에 건물이 비어 있는 이웃 동네는 낮은 집들로 채운다 */
  const cap = []; const fillL = [], fillK = []; { reseed(404); for (let x = -420; x < 400; x += 15) for (let z = -300; z < 500; z += 13) { const a = x + rr(-1.5, 1.5), b = z + rr(-1.5, 1.5), w = rr(8, 11.5), d = rr(7, 9.5); if (sr() < .12 || Math.hypot(a + 40, b - 90) > 430 || isOwn(a, b) || own.some(p => p.some(q => Math.hypot(q[0] - a, q[1] - b) < 13))) continue; let hit = 0; for (const [i, j] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (occ(a + i * (w / 2 + 1.6), b + j * (d / 2 + 1.6))) { hit = 1; break; } if (hit) continue; const h = rr(6, 11) * (sr() < .06 ? 2.2 : 1), r = rr(-.04, .04); fillL.push(M4([a, h / 2, b], [0, r, 0], [w, h, d])); fillK.push(C(0).setRGB(sr(), sr(), sr())); cap.push(M4([a, h + .12, b], [0, r, 0], [w + .3, .34, d + .3])); } }
  { const u = new THREE.BoxGeometry(1, 1, 1), cm = city.clone(); cm.uniforms.fd = city.uniforms.fd; cm.fragmentShader = cm.fragmentShader.replace('(.18+.5*h21(i+9.))', '(.1+.3*h21(i+9.))'); const a = inst(u, cm, fillL, fillK); a.userData.no = 1; g.add(a, inst(u, snowMat(), cap)); }

  /* 둘레의 먼 도시 */
  const ring = { L: [], K: [] }; reseed(77); for (let i = 0; i < 520; i++) { const a = rr(0, 6.2832), r = rr(395, 640), h = Math.pow(sr(), 2.4) * 44 + 9; ring.L.push(M4([Math.cos(a) * r - 30, h / 2 - 1, Math.sin(a) * r + 70], [0, rr(-.3, .3) + (i % 2) * 1.57, 0], [rr(12, 34), h, rr(8, 14)])); ring.K.push(C(0).setRGB(sr(), sr(), sr())); }

  /* 이름표 */
  const labels = B.filter(b => b.own && b.n).map(b => ({ t: b.n + '동', me: b.me, x: b.wx, y: b.H + (b.f > 6 ? 5 : 3), z: b.wz })), nms = new Set(); for (const b of B) if (!b.own && b.nm && !/^\d+$|^[A-Z]동$/.test(b.nm) && !nms.has(b.nm.replace(/\s|\d차.*|아파트/g, '')) && Math.hypot(b.wx, b.wz) < 330 && labels.length < 48) { nms.add(b.nm.replace(/\s|\d차.*|아파트/g, '')); labels.push({ t: b.nm, sub: 1, x: b.wx, y: b.H + 3, z: b.wz }); }
  for (const a of areas) if (a.nm && /school|residential/.test(a.k) && !T.own.includes(a) && !nms.has(a.nm.replace(/\s|\d차.*|아파트/g, '')) && !labels.some(l => l.t === a.nm)) { const x = a.p.reduce((s, q) => s + q[0], 0) / a.p.length, z = a.p.reduce((s, q) => s + q[1], 0) / a.p.length; if (Math.hypot(x, z) < 420 && !isOwn(x, z)) { nms.add(a.nm); labels.push({ t: a.nm, sub: 1, x, y: 14, z }); } }
  const rn = new Set(); for (const r of roads) if (r.big && r.nm && !rn.has(r.nm)) { const c = r.p.filter(q => Math.hypot(q[0] + 40, q[1] - 90) < 300); if (c.length < 3) continue; rn.add(r.nm); const q = c[c.length >> 1]; labels.push({ t: r.nm, road: 1, x: q[0], y: 2, z: q[1] }); }
  g.traverse(o => { if (o.userData.no) { o.castShadow = o.receiveShadow = false; return; } if (o.isMesh && o !== gr && o.material.blending !== THREE.AdditiveBlending) o.castShadow = !o.material.isMeshBasicMaterial; }); mb.castShadow = mw.castShadow = false; g.visible = false;
  return { g, labels, drive, ring, stat: { lamps: LP.length, cars: CL.map(l => l.length), trees: g.userData.trees, move: mv.length } };
}
