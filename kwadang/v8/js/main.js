// 큰 화면: 진행, 물리, 카메라, 연출. 종목 규칙은 games.js
import * as THREE from 'three';
import { Pipeline, patchShadows } from './post.js';
import { buildWorld, R, giftGeo, wrapMat, ribbonMat } from './stage.js';
import { loadHome, loadTour, demoTown, parseHome } from './map.js';
import { CHARS, makeRider, makeCloud } from './chars.js';
import { FX } from './fx.js';
import { sfx, music, wake, setMute, isMuted } from './audio.js';
import { openHost } from './net.js';
import { makeGames } from './games.js';
import * as UI from './ui.js';

const $ = s => document.querySelector(s), rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), pick = a => a[Math.random() * a.length | 0], V = (x, y, z) => new THREE.Vector3(x, y, z);
const store = { get: k => { try { return localStorage.getItem('kw_' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('kw_' + k, v); } catch {} } };
const outExpo = t => t >= 1 ? 1 : 1 - 2 ** (-10 * t), inOut = t => t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
const BOT = ['눈송이', '귤껍질', '붕어빵', '호빵이', '고구마', '핫초코', '털장갑', '군밤이'];
const PEN = ['가족 모두 어깨 1분씩 주물러 주기', '캐럴 한 소절을 율동과 함께 부르기', '오늘 야식 뒷정리 맡기', '5분 동안 말끝마다 "호호호" 붙이기', '한 명 한 명에게 칭찬 한마디씩 하기', '내일 아침 차리기 (라면도 인정)', '가족이 정한 포즈로 기념사진 찍기', '루돌프 흉내 내며 거실 한 바퀴 돌기', '오늘 밤 물심부름 전담하기', '모두의 이불 펴 주기'];

export async function startHost() {
  document.body.className = 'host'; UI.mount($('#app'));
  await new Promise(r => setTimeout(r, 40)); try { await Promise.race([Promise.all([document.fonts.load('40px "Black Han Sans"', '0123456789동꽈당'), document.fonts.load('20px Jua', '가')]), new Promise(r => setTimeout(r, 2500))]); } catch {}
  /* ───────── 렌더러 ───────── */
  const cv = $('#cv'), ren = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false }); patchShadows();
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.toneMapping = THREE.NoToneMapping;
  const W = buildWorld(ren), scene = W.scene, fx = new FX(scene), cam = new THREE.PerspectiveCamera(40, 1, .3, 400), post = new Pipeline(ren, scene, cam, W.moon, W.lamps), lens = post.u;
  const qp = new URLSearchParams(location.search), Q = { pr: Math.min(devicePixelRatio || 1, 1.5), min: .55, dof: 1 }; if (qp.get('q')) Q.pr = Q.min = +qp.get('q');
  let vw = 1, vh = 1; const size = () => { vw = cv.clientWidth || innerWidth; vh = cv.clientHeight || innerHeight; ren.setPixelRatio(Q.pr); ren.setSize(vw, vh, false); const w = Math.max(2, vw * Q.pr | 0), h = Math.max(2, vh * Q.pr | 0); post.size(w, h); W.size(h); cam.aspect = vw / vh; cam.updateProjectionMatrix(); }; new ResizeObserver(size).observe(cv); size();

  /* ───────── 카메라 ───────── */
  const SHOT = {
    lobby: { p: V(2, 4.3, 21), l: V(-1.2, 5.6, -12), f: 49, d: 22, a: .34, off: 1 }, play: { p: V(0, 24.6, 22.6), l: V(0, 0, -.35), f: 38, d: 33, a: .55 }, podium: { p: V(0, 3.2, 13.6), l: V(0, 4.2, -3), f: 40, d: 16, a: .5 },
    star: { p: V(-3.5, 13.4, -9.5), l: V(-8.8, 15.2, -18.6), f: 32, d: 10.5, a: .8 }, lamp: { p: V(-8.2, 3.6, -5.4), l: V(-11.6, 5.1, -11.6), f: 30, d: 7, a: 1 }, low: { p: V(-9, 1.5, 12.8), l: V(4, 2.2, -8), f: 36, d: 12, a: .8 }, gate: { p: V(6, 2.1, -14.2), l: V(-6, 6, -31), f: 40, d: 9, a: .6 },
    home: { p: V(12, 9, -4), l: V(14, 9, -31), f: 30, d: 27, a: .3 }, red: { p: V(0, 17.2, 21.4), l: V(0, .9, -1.5), f: 38, d: 27, a: .5 }, line: { p: V(0, 6.2, 20.4), l: V(0, 5.2, -4), f: 42, d: 16, a: .45 }
  };
  const Cm = { p: SHOT.lobby.p.clone(), l: SHOT.lobby.l.clone(), f: 49, d: 19, a: .34, off: 1, A: null, B: SHOT.lobby, t: 1, dur: 1, e: outExpo, tr: 0, z: 0, fx: 0, fz: 0, kick: 0 };
  const go = (s, d = 1, e = outExpo) => { Cm.A = { p: Cm.p.clone(), l: Cm.l.clone(), f: Cm.f, d: Cm.d, a: Cm.a, off: Cm.off }; Cm.B = s; Cm.t = 0; Cm.dur = d; Cm.e = e; }, cut = s => { go(s, 0); Cm.t = 1; }, shake = k => { Cm.tr = Math.min(1, Cm.tr + k); };
  const camStep = (dt, t) => {
    if (TR.on) return trStep(dt);
    Cm.t = Cm.dur ? Math.min(1, Cm.t + dt / Cm.dur) : 1; const k = Cm.e(Cm.t), A = Cm.A || Cm.B, B = Cm.B, mx = (a, b) => a + (b - a) * k; Cm.p.lerpVectors(A.p, B.p, k); Cm.l.lerpVectors(A.l, B.l, k); Cm.f = mx(A.f, B.f); Cm.d = mx(A.d, B.d); Cm.a = mx(A.a, B.a); Cm.off = mx(A.off || 0, B.off || 0);
    let x = 0, zz = 0, z = 0; if (B === SHOT.play && G.ph === 'play') { const a = P.filter(p => p.alive); if (a.length) { for (const p of a) { x += p.x; zz += p.z; } x /= a.length; zz /= a.length; z = clamp(1 - Math.max(...a.map(p => Math.hypot(p.x - x, p.z - zz))) / 10, 0, 1) * .2; } x *= .22; zz *= .22; }
    const s = 1 - Math.exp(-dt * 1.6); Cm.fx += (x - Cm.fx) * s; Cm.fz += (zz - Cm.fz) * s; Cm.z += (z - Cm.z) * s; Cm.kick *= Math.exp(-dt * 9);
    const dir = Cm.p.clone().sub(Cm.l).multiplyScalar(Math.max(1, 1.62 / cam.aspect) * (1 - Cm.z - Cm.kick * .06)); Cm.tr = Math.max(0, Cm.tr - dt * 2.1); const q = Cm.tr * Cm.tr, n = f => Math.sin(t * f) * .6 + Math.sin(t * f * 1.73 + 2) * .4, br = B === SHOT.lobby ? Math.sin(t * .23) * .5 : 0;
    cam.position.copy(Cm.l).add(dir).add(V(Cm.fx + n(41) * q * .9 + br, n(47) * q * .7, Cm.fz)); cam.lookAt(Cm.l.x + Cm.fx + n(37) * q * .5, Cm.l.y + n(43) * q * .5, Cm.l.z + Cm.fz); cam.rotateZ(n(31) * q * .025); cam.fov = Cm.f;
    const o = vw > 820 ? Cm.off * vw * .15 : 0; if (o > 1) cam.setViewOffset(vw, vh, -o, 0, vw, vh); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.focus = Cm.d * (1 - Cm.z); post.aperture = Cm.a * Q.dof;
  };

  /* ───────── 단지 둘러보기 카메라 ───────── */
  const TR = { on: false, c: null, g: null, A: null, t: 1, d: 1, auto: 1, tags: [], data: null }, FAR = { yaw: 2.05, pit: .8, dist: 335, x: -52, y: 0, z: 66, f: 44 }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const trGo = (g, d = 2.4) => { TR.A = { ...TR.c }; TR.g = { ...TR.c, ...g }; TR.g.yaw = TR.A.yaw + wrap(TR.g.yaw - TR.A.yaw); TR.t = 0; TR.d = d; };
  const trStep = dt => {
    const c = TR.c, g = TR.g; if (TR.t < 1) { TR.t = Math.min(1, TR.t + dt / TR.d); const k = TR.t < .5 ? 4 * TR.t ** 3 : 1 - (-2 * TR.t + 2) ** 3 / 2; const lr = Math.log(g.dist / TR.A.dist), kp = lr > 0 ? 1 - (1 - TR.t) ** 3 : TR.t ** 3; for (const q in g) c[q] = q === 'pit' && Math.abs(lr) > .9 ? clamp(TR.A.pit + (g.pit - TR.A.pit) * kp + .5 * Math.sin(Math.PI * TR.t) * (lr > 0 ? 1 - TR.t : TR.t), .05, 1.5) : q === 'dist' ? Math.exp(Math.log(TR.A.dist) + (Math.log(g.dist) - Math.log(TR.A.dist)) * k) : TR.A[q] + (g[q] - TR.A[q]) * k; } else { const v = (down.has('ArrowUp') || down.has('KeyW') ? 1 : 0) - (down.has('ArrowDown') || down.has('KeyS') ? 1 : 0), h = (down.has('ArrowRight') || down.has('KeyD') ? 1 : 0) - (down.has('ArrowLeft') || down.has('KeyA') ? 1 : 0); if (v || h) { TR.auto = 0; trPan(h * dt * .7, -v * dt * .7); } if (TR.auto) g.yaw += dt * .05; const k = 1 - Math.exp(-dt * 8); for (const q in g) c[q] += (g[q] - c[q]) * k; }
    const cp = Math.cos(c.pit), sp = Math.sin(c.pit), D = c.dist * Math.max(1, 1.5 / cam.aspect); cam.position.set(c.x + Math.sin(c.yaw) * cp * D, c.y + sp * D, c.z + Math.cos(c.yaw) * cp * D); if (cam.position.y < 1.6) cam.position.y = 1.6; cam.fov = c.f; cam.clearViewOffset(); cam.lookAt(c.x, c.y, c.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.focus = D; post.aperture = .28 * Q.dof;
    const v = TR.v ||= V(0, 0, 0); for (const l of TR.tags) { v.set(l.x, l.y, l.z); const dd = v.distanceTo(cam.position); v.project(cam); const vis = TR.names && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && (l.me ? D > 45 : dd < (l.sub || l.road ? (D > 130 ? 620 : 0) : Math.max(170, D * 2.6))); l.e.style.display = vis ? '' : 'none'; if (vis) { l.e.style.transform = `translate(-50%,-100%) translate(${Math.round((v.x + 1) * vw / 2)}px,${Math.round((1 - v.y) * vh / 2)}px) scale(${clamp(250 / dd, .8, 1.15).toFixed(3)})`; l.e.style.zIndex = l.me ? 9999 : 5000 - dd | 0; } }
  };
  const trPan = (a, b) => { const g = TR.g, s = g.dist, cy = Math.cos(g.yaw), sy = Math.sin(g.yaw); g.x = clamp(g.x + (a * cy + b * sy) * s, -330, 280); g.z = clamp(g.z + (-a * sy + b * cy) * s, -230, 400); };
  const tourOn = T => {
    const q = W.tour(true, T, flip); if (!q) return; TR.on = true; TR.names = true; $('#tN').classList.add('on'); if (TR.data !== T) { TR.data = T; $('#tl').replaceChildren(); TR.tags = q.labels.map(l => { const e = document.createElement('button'); e.className = l.me ? 'me' : l.road ? 'road' : l.sub ? 'sub' : ''; e.textContent = l.me ? l.t + ' 우리 집' : l.t; $('#tl').append(e); const o = { ...l, e }; e.onclick = () => { TR.auto = 0; if (l.me) return trHome(); const b = q.town.list.find(b => b.wx === l.x && b.wz === l.z); trGo({ x: l.x, z: l.z, y: l.y * .4, dist: l.road ? 110 : 40 + l.y * 2, pit: .42, yaw: b ? b.r + .35 : TR.c.yaw }); }; return o; }); const n = q.town.list.filter(b => b.own && b.apt).length; $('#ts').textContent = `아파트 ${n}개 동`; }
    cam.near = 1; cam.far = 1500; lens.ex.value = 2.1; lens.tint.value.set(1.13, 1.03, .87); document.body.classList.add('touring'); $('#tour').hidden = false; TR.c = { yaw: 0, pit: .06, dist: 34, x: 0, y: 6, z: -13, f: 46 }; TR.auto = 1; trGo(FAR, 5.2); music('lobby');
  };
  const tourOff = () => { if (!TR.on) return; TR.on = false; W.tour(false); cam.near = .3; cam.far = 400; lens.ex.value = 1; lens.tint.value.set(1, 1, 1); document.body.classList.remove('touring'); $('#tour').hidden = true; cut({ ...SHOT.lobby, p: V(2, 12, 30) }); go(SHOT.lobby, 1.6); };
  const trHome = () => { TR.auto = 0; const p = W.homeGlow.position; trGo({ x: p.x, y: p.y - .4, z: p.z, dist: 27, pit: .07, yaw: -.16, f: 40 }, 3.4); };

  /* ───────── 참가자 ───────── */
  const P = [], G = { ph: 'load', mode: null, t: 0, round: 0, order: [], slow: 1, stop: 0, rounds: +(store.get('rounds2') || 5), pen: store.get('pen') !== '0', bots: +(store.get('bots') ?? 3) };
  const spot = i => { const a = Math.PI * (.5 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .16); return [Math.cos(a) * 7.8, Math.sin(a) * 4.4 - 2.4]; };
  const freeCh = w => { const u = new Set(P.map(p => p.ch)); for (let i = 0; i < 8; i++) if (!u.has((w + i) % 8)) return (w + i) % 8; return -1; };
  const addP = (kind, name, ch, o = {}) => {
    if (kind !== 'bot') { const b = P.find(p => p.kind === 'bot' && p.ch === ch); if (b) { const n = b.name; delP(b); if (P.length < 7) setTimeout(() => { if (G.ph === 'lobby' && P.length < 8 && P.filter(p => p.kind === 'bot').length < G.bots) addP('bot', n, 0); }, 60); } }
    if (P.length >= 8) { const b = kind !== 'bot' && P.findLast(p => p.kind === 'bot'); if (!b || G.ph !== 'lobby') return null; delP(b); }
    ch = freeCh(ch); const r = makeRider(ch), cl = makeCloud(ch), [x, z] = spot(P.length); scene.add(r.root, cl); cl.visible = false; r.root.scale.setScalar(.94); const lab = UI.label(name, CHARS[ch].c);
    const p = { kind, name, ch, r, cl, lab, x, z, y: G.ph === 'load' ? 0 : 15, vx: 0, vz: 0, vy: 0, yaw: rnd(-.4, .4), ix: 0, iz: 0, b: 0, lb: 0, buf: 0, cd: 0, cdm: 1.5, dash: 0, stun: 0, inv: 0, alive: true, score: 0, ko: 0, carry: [], n: 0, by: null, byT: 0, ax: 0, az: 0, sx: 0, sz: 0, ai: { t: 0, x: 0, z: 0, d: rnd(.75, 1.05) }, drop: 0, col: new THREE.Color(CHARS[ch].c), ...o };
    P.push(p); if (G.ph !== 'load') { sfx('join'); vib(p, 60); } cards(); return p;
  };
  const delP = p => { const i = P.indexOf(p); if (i < 0) return; P.splice(i, 1); scene.remove(p.r.root, p.cl); p.lab.remove(); if (p.sb) scene.remove(p.sb); cards(); };
  const cards = () => UI.cards(P, G.bots), setBots = n => { n = clamp(n, 0, 8 - P.filter(p => p.kind !== 'bot').length); let b = P.filter(p => p.kind === 'bot'); while (b.length > n) delP(b.pop()); while (b.length < n) { const u = P.map(p => p.name); b.push(addP('bot', BOT.find(x => !u.includes(x)), [2, 4, 7, 6, 3, 5, 1, 0].find(c => !P.some(p => p.ch === c)) ?? 0)); } G.bots = n; store.set('bots', n); cards(); };
  const rankOf = p => 1 + P.filter(q => q.score > p.score).length;

  /* ───────── 휴대폰 ───────── */
  let net = null; const say = (p, m) => { if (p?.id && net) net.send(p.id, m); }, vib = (p, v) => p.kind === 'phone' && say(p, { t: 'v', p: v }), leader = () => P.find(p => p.kind === 'phone' && p.id), W8 = new Map();
  const H = {
    onJoin() {}, onNet() {},
    onMsg(id, m) {
      if (!m || typeof m !== 'object') return; let p = P.find(q => q.id === id);
      if (m.t === 'hi') {
        const pid = String(m.pid || id).slice(0, 24), n = String(m.n || '손님').replace(/\s+/g, ' ').slice(0, 6), c = clamp(+m.c | 0, 0, 7);
        if (!p) { p = P.find(q => q.pid === pid); if (p) p.id = id; else { if (G.ph !== 'lobby') { net.send(id, { t: 'you', c, n, wait: 1 }); W8.set(id, { pid, n, c }); return; } p = addP('phone', n, c, { id, pid }); if (!p) { net.send(id, { t: 'full' }); return; } } }
        else if (G.ph === 'lobby' && p.ch !== c && !P.some(q => q !== p && q.ch === c && q.kind !== 'bot')) { delP(p); p = addP('phone', n, c, { id, pid }); }
        p.name = n; UI.rename(p.lab, n); p.lab.classList.remove('off'); p.last = ''; p.b0 = undefined; net.send(id, { t: 'you', c: p.ch, n: p.name }); cards();
      } else if (p && m.t === 'i') { const x = +m.x || 0, y = +m.y || 0, k = Math.max(1, Math.hypot(x, y)); p.ix = x / k; p.iz = y / k; if (Number.isFinite(m.b)) { if (p.b0 === undefined) p.b0 = m.b; const d = (m.b - p.b0 + 1000) % 1000; if (d) { p.b0 = m.b; p.b += Math.min(d, 6); } } }
      else if (p && m.t === 'go' && p === leader()) advance();
    },
    onLeave(id) { W8.delete(id); const p = P.find(q => q.id === id); if (!p) return; p.id = null; p.ix = p.iz = 0; p.lab.classList.add('off'); if (G.ph === 'lobby') setTimeout(() => { if (!p.id && G.ph === 'lobby') delP(p); }, 12000); }
  };
  const tell = () => { if (!net) return; const L = leader(); for (const [id, w] of W8) net.send(id, { t: 's', ph: 'wait', s: '이번 판이 끝나면 자동으로 들어가요', k: '', l: '', b: '대기' }); for (const p of P) if (p.id) { let s = '', k = '', ph = G.ph, l = '', b = '돌진!', c = 1.5; const m = G.mode; if (ph === 'lobby') { s = '움직여 보세요! 다 모이면 시작'; if (p === L) l = '게임 시작'; } else if (ph === 'intro') { s = m.n + ' · ' + m.tip; k = '준비'; b = m.b || b; } else if (ph === 'play') { s = m.n; b = m.b || b; c = m.cd || 1.5; if (!p.alive) { ph = 'ghost'; s = '눈구름이 됐어요! 눈덩이로 방해하세요'; b = '눈덩이!'; c = 2.4; } else k = m.tag ? m.tag(p) : ''; } else if (ph === 'result') { s = `지금 ${rankOf(p)}등`; k = p.score + '점'; if (p === L) l = '다음 경기'; } else if (ph === 'podium') { s = `최종 ${rankOf(p)}등`; k = p.score + '점'; if (p === L) l = '한 번 더'; } const o = { t: 's', ph, s, k, l, b, c, m: m?.id || '' }, j = JSON.stringify(o); if (j !== p.last) { p.last = j; say(p, o); } } };
  setInterval(tell, 120);

  /* ───────── 물건 ───────── */
  const GMAX = 240, gg = giftGeo(), gb = new THREE.InstancedMesh(gg.box, wrapMat(), GMAX), gr = new THREE.InstancedMesh(gg.rib, ribbonMat(), GMAX); for (const o of [gb, gr]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; scene.add(o); } gb.setColorAt(0, new THREE.Color());
  const gm = new THREE.Matrix4(), gq = new THREE.Quaternion(), ge = new THREE.Euler(), gp = V(0, 0, 0), gs = V(1, 1, 1); let gn = 0, mn = 0;
  const putGift = (x, y, z, rx, ry, rz, s, c) => { if (gn >= GMAX) return; gm.compose(gp.set(x, y, z), gq.setFromEuler(ge.set(rx, ry, rz)), gs.set(s, s, s)); gb.setMatrixAt(gn, gm); gr.setMatrixAt(gn, gm); gb.setColorAt(gn, c); gn++; };
  const mark = new THREE.InstancedMesh(new THREE.RingGeometry(.78, .88, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }), 60); mark.count = 0; mark.frustumCulled = false; scene.add(mark); mark.setColorAt(0, new THREE.Color());
  const putMark = (x, z, s, c) => { if (mn < 60) { gm.makeScale(s, 1, s).setPosition(x, .2, z); mark.setMatrixAt(mn, gm); mark.setColorAt(mn, c); mn++; } };
  const balls = Array.from({ length: 10 }, () => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(.62, 4), new THREE.MeshStandardMaterial({ color: '#dfe8f8', roughness: .95 })); o.castShadow = true; o.visible = false; scene.add(o); return { o, l: 0 }; });
  const pod = new THREE.Group(); pod.visible = false; scene.add(pod);
  [[0, 2.2, '#e0a62e'], [-2.9, 1.5, '#b9c6d6'], [2.9, 1, '#b8703e']].forEach(([x, h, c], i) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.58, h, 6, 1), new THREE.MeshPhysicalMaterial({ color: '#5f9cc4', roughness: .08, clearcoat: 1, envMapIntensity: 1.6, emissive: c, emissiveIntensity: .05 })); b.position.set(x, h / 2, 0); b.rotation.y = Math.PI / 6; b.castShadow = b.receiveShadow = true; pod.add(b);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, .16, 6), new THREE.MeshPhysicalMaterial({ color: c, roughness: .22, metalness: 1, envMapIntensity: 1.6 })); t.position.set(x, h + .02, 0); t.rotation.y = Math.PI / 6; t.castShadow = t.receiveShadow = true; pod.add(t);
    const k = document.createElement('canvas'); k.width = k.height = 128; const g = k.getContext('2d'); g.font = '110px "Black Han Sans",sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(i + 1, 64, 104); const n = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(k), transparent: true })); n.position.set(x, h * .5, 1.42); pod.add(n);
  }); pod.position.set(0, .05, -3);

  /* ───────── 물리와 손맛 ───────── */
  const hitstop = (s, k = .05) => { G.stop = Math.max(G.stop, s); G.stopK = k; }, push = (p, x, z, k, by) => { p.vx += x * k; p.vz += z * k; if (by && by !== p) { p.by = by; p.byT = 4; } };
  const v3 = V(0, 0, 0), proj = (x, y, z) => { v3.set(x, y, z).project(cam); return [(v3.x * .5 + .5) * vw, (-v3.y * .5 + .5) * vh, v3.z]; }, pop = (t, p, c = '#fff', big = 0) => { const [x, y, z] = proj(p.x, (p.y || 0) + 2.6, p.z); if (z < 1) UI.pop(t, x, y, c, big); };
  const doDash = (p, k = 1) => { const m = Math.hypot(p.ix, p.iz), a = m > .1 ? Math.atan2(p.ix, p.iz) : p.yaw, f = (G.mode?.lake ? 11.5 : 14.5) * k; p.yaw = a; p.vx = p.vx * .35 + Math.sin(a) * f; p.vz = p.vz * .35 + Math.cos(a) * f; p.dash = .3; p.r.bump(-.5); sfx('dash'); fx.snow(p.x - Math.sin(a), p.z - Math.cos(a), 26, 4, -Math.sin(a) * 7, -Math.cos(a) * 7); };
  const clash = (a, b, vn, A) => { const k = clamp(vn / 15, .3, 1.25), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; fx.hit(mx, .9, mz, CHARS[(A ? a : b).ch].c, k); a.r.bump(k); b.r.bump(k); sfx('hit', k); shake(k * .32); if (vn > 12) { hitstop(.06); lens.ca.value = .5; Cm.kick = 1; fx.ring(mx, .5, mz, 3.4, '#fff3d0', .35); pop(pick(['꽝!', '쿵!', '퍽!']), { x: mx, y: -.5, z: mz }, '#ffe14d', 1); } vib(a, Math.round(25 + k * 50)); vib(b, Math.round(25 + k * 50)); };
  const step = dt => {
    const M = G.mode, lake = M?.lake, play = G.ph === 'play', act = play || G.ph === 'lobby';
    for (const p of P) {
      p.cd = Math.max(0, p.cd - dt); p.dash = Math.max(0, p.dash - dt); p.stun = Math.max(0, p.stun - dt); p.inv = Math.max(0, p.inv - dt); p.drop = Math.max(0, p.drop - dt); p.byT = Math.max(0, p.byT - dt); p.buf = Math.max(0, p.buf - dt); if (G.ph === 'podium') continue;
      const presses = p.b - p.lb; p.lb = p.b; if (presses > 0) p.buf = .16; let ix = act ? p.ix : 0, iz = act ? p.iz : 0;
      if (!p.alive) { if (p.cl.visible) { p.x = clamp(p.x + ix * 11 * dt, -R, R); p.z = clamp(p.z + iz * 11 * dt, -R, R); if (p.buf > 0 && p.cd <= 0 && act) { p.buf = 0; dropBall(p); } } else if (p.fly) { p.vy -= 24 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y = Math.max(-3, p.y + p.vy * dt); p.spin += dt * 9; } continue; }
      if (p.stun > 0) ix = iz = 0; if (play && M.hold) ix = iz = 0;
      if (play && M.mash) { if (presses > 0) M.mash(p, presses); }
      else if (act && p.buf > 0 && p.cd <= 0 && p.stun <= 0) { p.buf = 0; if (play && M.act) M.act(p); else { doDash(p); p.cd = 1.5; } p.cdm = p.cd; }
      const sp = (play && M.speed?.(p)) || 1, ac = (lake ? 15.5 : 23) * sp, dr = lake ? 1.35 : play && M.dr || 2.6, ox = p.vx, oz = p.vz;
      if (p.y > .02 || p.vy) { p.vy -= (play && M.grav || 24) * dt; p.y += p.vy * dt; if (p.y <= 0 && !p.fall) { if (p.vy < -5) { fx.snow(p.x, p.z, 30, 5); fx.ring(p.x, .25, p.z, 2.6, '#dfeaff', .4); p.r.bump(1.3); sfx('hit', .45); } p.y = 0; p.vy = 0; } }
      if (p.fall) { p.vx *= 1 - dt * 2; p.vz *= 1 - dt * 2; if (p.y < -.7 && !p.wet) { p.wet = 1; fx.splash(p.x, p.z); sfx('splash'); shake(.35); ko(p); } }
      else {
        p.vx += ix * ac * dt; p.vz += iz * ac * dt; const f = Math.exp(-dr * dt); p.vx *= f; p.vz *= f; const m = Math.hypot(ix, iz); if (m > .1) { let d = Math.atan2(ix, iz) - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * Math.min(1, dt * 11); }
        if (lake && play && !W.tiles.some(k => k.s < 1 && (k.x - p.x) ** 2 + (k.z - p.z) ** 2 < 1.21)) { p.air = (p.air || 0) + dt; if (p.air > .08) { p.fall = 1; p.vy = -1.5; vib(p, [200]); } } else p.air = 0;
        if (!lake) { const d = Math.hypot(p.x, p.z), lim = R - 1.1; if (d > lim) { const nx = p.x / d, nz = p.z / d, vn = p.vx * nx + p.vz * nz; p.x = nx * lim; p.z = nz * lim; if (vn > 0) { p.vx -= nx * vn * 1.75; p.vz -= nz * vn * 1.75; if (vn > 7) { fx.snow(p.x + nx, p.z + nz, 14, 4); p.r.bump(.7); sfx('boing'); vib(p, 25); } } } }
        if (Gm.bumpers[0].g.visible) for (const b of Gm.bumpers) { const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || .01; if (d < b.r + 1.22 && p.y < 1) { const nx = dx / d, nz = dz / d; p.x = b.x + nx * (b.r + 1.23); p.z = b.z + nz * (b.r + 1.23); const vn = Math.max(0, -(p.vx * nx + p.vz * nz)); p.vx += nx * (vn * 1.1 + 9.5); p.vz += nz * (vn * 1.1 + 9.5); b.k = 1; p.r.bump(1); sfx('boing'); fx.hit(b.x + nx * b.r, .7, b.z + nz * b.r, '#ffffff', .6); vib(p, 30); } }
      }
      p.x += p.vx * dt; p.z += p.vz * dt; p.ax += ((p.vx - ox) / dt - p.ax) * Math.min(1, dt * 14); p.az += ((p.vz - oz) / dt - p.az) * Math.min(1, dt * 14); const v = Math.hypot(p.vx, p.vz); if (p.y < .3 && !p.fall) { W.trails.stamp(p.x, p.z, 1.62); if (v > 5 && Math.random() < v * dt * 2.6) fx.snow(p.x - p.vx / v, p.z - p.vz / v, 1, 2.6, p.vx * .15, p.vz * .15, .15); }
    }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (!a.alive || !b.alive || a.fall || b.fall || Math.abs(a.y - b.y) > 1.2 || a.y > 4 || b.y > 4 || G.ph === 'podium' || play && M.hold) continue; let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d > 2.44) continue; dx /= d; dz /= d; const o = (2.45 - d) / 2; a.x -= dx * o; a.z -= dz * o; b.x += dx * o; b.z += dz * o;
      const vn = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz; if (play && M.touch) M.touch(a, b); if (vn <= 0) continue; const jx = vn * .93; a.vx -= dx * jx; a.vz -= dz * jx; b.vx += dx * jx; b.vz += dz * jx; const A = a.dash > 0, B = b.dash > 0, K = lake ? 7.5 : 7; if (A && !B) { push(b, dx, dz, K, a); a.vx *= .55; a.vz *= .55; } if (B && !A) { push(a, -dx, -dz, K, b); b.vx *= .55; b.vz *= .55; } if (A && B) { push(a, -dx, -dz, 4, b); push(b, dx, dz, 4, a); }
      if (vn > 2) { a.by = b; b.by = a; a.byT = b.byT = 3.5; } if (vn > 4.5) { clash(a, b, vn, A); if (play && M.tackle) { if (A) M.tackle(a, b); if (B) M.tackle(b, a); } }
    }
    for (const b of balls) if (b.l > 0) { b.l -= dt; b.o.position.y = .4 + b.l * b.l * 24; b.o.rotation.x += dt * 5; if (b.l <= 0) { b.o.visible = false; const { x, z } = b.o.position; blast(x, z, 3.1, 11, b.p, .25); } }
  };
  const blast = (x, z, r, k, by, stun = 0) => { fx.snow(x, z, 46, 8); fx.ring(x, .3, z, r * 1.1, by ? CHARS[by.ch].c : '#dfeaff', .45); sfx('hit', .8); shake(.18); for (const p of P) if (p.alive && p !== by) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || .01; if (d < r && p.y < 1.5) { push(p, dx / d, dz / d, k * (1 - d / (r * 1.2)) + 2.5, by); p.stun = Math.max(p.stun, stun); p.r.bump(1); vib(p, 60); } } };
  const dropBall = p => { const b = balls.find(q => q.l <= 0); if (!b) return; p.cd = p.cdm = 2.4; b.l = .5; b.p = p; b.o.position.set(p.x, 6, p.z); b.o.visible = true; sfx('throw'); };
  const ko = (p, how) => {
    if (!p.alive) return; p.alive = false; p.place = P.filter(q => q.alive).length; const by = p.byT > 0 && p.by && p.by !== p ? p.by : null; if (by) { by.ko++; UI.feed(by.name, p.name, CHARS[by.ch].c); vib(by, [30, 30, 30]); } else UI.feed(null, p.name, CHARS[p.ch].c); pop('꽈당!', p, CHARS[p.ch].c, 1); vib(p, [80, 40, 160]);
    setTimeout(() => { if (!p.alive && G.ph === 'play') { p.r.root.visible = false; p.fly = 0; p.x = clamp(p.x, -R, R); p.z = clamp(p.z, -R, R); p.y = 0; p.cl.visible = true; p.cl.position.set(p.x, 0, p.z); p.cd = 1; fx.pop(p.x, 1, p.z, CHARS[p.ch].c); } }, 900); hud(); if (P.filter(q => q.alive).length <= 1) { G.slow = .2; setTimeout(() => G.slow = 1, 1000); lens.ca.value = 1; Cm.kick = 2.5; endPlay(1.5); }
  };
  const launch = (p, dx, dz, k = 13, up = 14) => { p.vx = dx * k; p.vz = dz * k; p.vy = up; p.fly = 1; p.spin = 0; p.y = Math.max(p.y, .2); hitstop(.09); shake(.6); lens.ca.value = .8; fx.hit(p.x, 1, p.z, CHARS[p.ch].c, 1.3); sfx('hit', 1.2); ko(p); };

  const near = (p, L, f = () => 1) => { let b = null, m = 1e9; for (const q of L) if (q !== p && f(q)) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < m) { m = d; b = q; } } return [b, m]; };
  const hud = () => UI.hud(P, G.mode);
  const Gm = makeGames({ THREE, scene, W, P, G, R, fx, sfx, music, UI, vib, pop, push, blast, launch, ko, near, hud, putGift, putMark, shake, hitstop, lens, Cm, doDash, CHARS, rnd, clamp, pick, V, endPlay: d => endPlay(d) }), MODES = Gm.modes;

  const bots = dt => { for (const p of P) if (p.kind === 'bot') { const a = p.ai; a.t -= dt; if (a.t > 0) continue; a.t = rnd(.08, .2) / a.d; a.hit = false; a.x = a.z = 0; if (G.ph === 'lobby') { if (Math.random() < .1 || !a.go) { a.go = 1; a.tx = rnd(-8, 8); a.tz = rnd(-5, 6); a.idle = Math.random() < .5; } if (!a.idle) { a.x = (a.tx - p.x) * .5; a.z = (a.tz - p.z) * .5; a.hit = Math.random() < .03; } } else if (G.ph === 'play') { if (!p.alive) { const [e, d] = near(p, P, q => q.alive); if (e) { a.x = e.x - p.x; a.z = e.z - p.z; a.hit = d < 1.4 && Math.random() < .5; } } else G.mode.bot(p, a); } const k = Math.hypot(a.x, a.z) || 1, s = Math.min(1, k) * (G.ph === 'lobby' ? .55 : .97), n = rnd(-.28, .28); p.ix = (a.x / k * Math.cos(n) - a.z / k * Math.sin(n)) * s; p.iz = (a.x / k * Math.sin(n) + a.z / k * Math.cos(n)) * s; if (a.hit && p.cd <= 0) p.b++; } };

  /* ───────── 키보드 ───────── */
  const KEYS = [{ u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', b: 'Enter', n: '방향키' }, { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', b: 'Space', n: 'WASD' }], down = new Set(), kp = [null, null];
  const keyJoin = i => { if (G.ph !== 'lobby') return; const b = $('#k' + (i + 1)); if (kp[i] && P.includes(kp[i])) { delP(kp[i]); kp[i] = null; } else kp[i] = addP('key', KEYS[i].n, i ? 1 : 0); b.classList.toggle('on', !!kp[i]); b.blur(); }, keys = () => KEYS.forEach((k, i) => { const p = kp[i]; if (!p) return; const x = down.has(k.r) - down.has(k.l), z = down.has(k.d) - down.has(k.u), m = Math.hypot(x, z) || 1; p.ix = x / m; p.iz = z / m; });
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; wake(); if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; down.add(e.code); KEYS.forEach((k, i) => { if (kp[i] && e.code === k.b) { kp[i].b++; e.preventDefault(); } }); if (e.code === 'KeyM') $('#snd').click(); if (e.code === 'Enter' && !TR.on && document.activeElement === document.body && (!kp[0] || G.ph !== 'play' && G.ph !== 'lobby')) advance(); }); addEventListener('keyup', e => down.delete(e.code)); addEventListener('blur', () => down.clear());

  /* ───────── 진행 ───────── */
  const T = new Set(), later = (f, s) => { const o = { t: s, f }; T.add(o); return o; };
  const reset = () => P.forEach((p, i) => { const M = G.mode, a = -Math.PI / 2 + i / P.length * Math.PI * 2 + Math.PI, r = M?.lake ? 6.2 : M?.ring || 8.4; Object.assign(p, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0, vy: 0, vx: 0, vz: 0, alive: true, fall: 0, fly: 0, spin: 0, wet: 0, air: 0, cd: 0, dash: 0, stun: 0, inv: 0, buf: 0, ko: 0, carry: [], n: 0, by: null, byT: 0, place: 0, lb: p.b, ax: 0, az: 0, sx: 0, sz: 0 }); p.yaw = Math.atan2(-p.x, -p.z); if (M?.line) { p.x = (i - (P.length - 1) / 2) * 2.9; p.z = 4.5; p.yaw = Math.PI; } M?.place?.(p, i, P.length); p.r.root.visible = true; p.cl.visible = false; });
  const clearStage = () => { Gm.clear(); balls.forEach(b => { b.l = 0; b.o.visible = false; }); pod.visible = false; G.slow = 1; W.U.pOn.value = 0; };
  const startGame = () => { if (G.ph !== 'lobby') return; tourOff(); if (P.length < 2) setBots(3); P.forEach(p => { p.score = p.was = p.add = 0; }); G.round = 0; const main = MODES.map((m, i) => i).filter(i => !MODES[i].fin).sort(() => Math.random() - .5), fin = MODES.findIndex(m => m.fin); const seen = JSON.parse(store.get('seen') || '[]'); main.sort((a, b) => seen.includes(a) - seen.includes(b)); G.order = G.rounds >= 10 ? [...main, fin] : [...main.slice(0, G.rounds - 1), fin]; store.set('seen', JSON.stringify([...G.order, ...seen].slice(0, 9))); UI.show('ing'); nextRound(); };
  const INTRO = ['star', 'low', 'lamp', 'gate'];
  const nextRound = () => {
    T.clear(); ending = false; UI.show('ing'); clearStage(); G.mode = MODES[G.order[G.round++]]; const M = G.mode; G.ph = 'intro'; G.t = 0; W.setLake(!!M.lake); W.trails.wipe = true; Gm.stage(M); reset(); music(M.mu ?? 'play'); const s = SHOT[INTRO[(G.round - 1) % 4]]; cut({ ...s, p: s.p.clone().add(V(.5, .2, .6)) }); go(s, 3.1, t => t); UI.card(M, G.round, G.order.length); sfx('card');
    later(() => { go(M.line ? SHOT.line : SHOT[M.shot] || SHOT.play, 1.15); sfx('throw'); W.trails.wipe = false; }, 3.1); later(() => UI.cardOut(), 3.0); [3, 2, 1].forEach((n, i) => later(() => { UI.banner(String(n)); sfx('count'); }, 4.2 + i * .72)); later(() => { UI.banner('출발!'); sfx('go'); G.ph = 'play'; G.t = 0; M.init?.(); hud(); P.forEach(p => { p.lb = p.b; vib(p, [40, 40, 120]); }); }, 6.36);
  };
  let ending = false; const endPlay = d => { if (ending) return; ending = true; later(() => { UI.banner('그만!'); sfx('go'); }, d * .4); later(showResult, d + .7); };
  const showResult = () => {
    if (G.ph !== 'play') return; ending = false; G.ph = 'result'; const M = G.mode, val = p => M.val ? M.val(p) : p.alive ? 99 : -p.place, s = [...P].sort((a, b) => val(b) - val(a)), pts = [5, 3, 2, 1, 1, 0, 0, 0]; s.forEach(p => { const r = P.filter(q => val(q) > val(p)).length; p.rk = r; p.add = pts[r] + (M.koPt ? Math.min(3, p.ko) : 0); p.was = p.score; p.score += p.add; }); Gm.over?.(); UI.show('ing'); music('lobby'); sfx('win'); const w = s.filter(p => p.rk === 0), last = G.round >= G.order.length; UI.result(M.who ? M.who() : w.map(p => p.name).join(', '), s, last, M); w.forEach(p => { if (p.alive) fx.confetti(p.x, 2, p.z, 70, 12); vib(p, [60, 40, 60, 40, 160]); }); go({ ...(M.line ? SHOT.line : SHOT[M.shot] || SHOT.play), off: .9 }, .9); later(() => advance(), 11);
  };
  const podium = () => {
    T.clear(); UI.show('ing'); clearStage(); G.ph = 'podium'; G.mode = null; W.setLake(false); W.trails.wipe = true; later(() => W.trails.wipe = false, .6); reset(); pod.visible = true; music('end'); const s = [...P].sort((a, b) => b.score - a.score); s.forEach((p, i) => { const q = [[0, 2.35], [-2.9, 1.65], [2.9, 1.15]][i]; if (q) Object.assign(p, { x: q[0], z: -3, py: q[1] }); else { const n = s.length - 3, k = i - 3; Object.assign(p, { x: (k - (n - 1) / 2) * 2.7, z: 2.4, py: 0 }); } p.yaw = 0; p.y = 15; p.vy = 0; p.land = 1.2 + (i < 3 ? (2 - i) * .75 + .4 : (i - 3) * .12); p.r.root.visible = false; });
    cut({ ...SHOT.podium, p: V(-7, 1.4, 9) }); go(SHOT.podium, 3.1, inOut); const win = s.filter(p => p.score === s[0].score); later(() => { UI.final(win.map(p => p.name).join(', '), win[0].ch); sfx('win'); for (const x of [-7, 7]) fx.confetti(x, .5, 0, 130, 17); shake(.3); win.forEach(p => vib(p, [100, 50, 100, 50, 300])); }, 3.6); for (let i = 0; i < 4; i++) later(() => fx.confetti(rnd(-6, 6), 9, -2, 50, 8), 5 + i * 1.6);
    const hum = P.filter(p => p.kind !== 'bot'), lo = Math.min(...hum.map(p => p.score)), L = hum.filter(p => p.score === lo); if (G.pen && hum.length > 1 && L.length < hum.length) later(() => { const v = pick(L); UI.pen(v.name); let i = 0; const f = () => { UI.penRoll(pick(PEN), ++i >= 20); sfx('roll', i); if (i < 20) later(f, .05 + i * i * .0011); else { sfx('win'); vib(v, 300); } }; f(); }, 6.4);
  };
  const lobby = () => { T.clear(); clearStage(); G.ph = 'lobby'; G.mode = null; W.setLake(false); reset(); P.forEach((p, i) => { const [x, z] = spot(i); p.x = x; p.z = z; p.yaw = 0; }); UI.show('lobby'); music('lobby'); go(SHOT.lobby, 1.1); for (const [id, w] of W8) { const p = addP('phone', w.n, w.c, { id, pid: w.pid }); net.send(id, p ? { t: 'you', c: p.ch, n: p.name } : { t: 'full' }); } W8.clear(); for (const p of [...P]) if (p.kind === 'phone' && !p.id) delP(p); cards(); };
  const advance = () => { wake(); if (G.ph === 'lobby') startGame(); else if (G.ph === 'result') { if (G.round >= G.order.length) podium(); else nextRound(); } else if (G.ph === 'podium' && UI.finalShown()) lobby(); };

  /* ───────── 버튼과 우리 집 ───────── */
  for (const i of ['#start', '#next', '#again']) $(i).onclick = advance; $('#k1').onclick = () => { wake(); keyJoin(0); }; $('#k2').onclick = () => { wake(); keyJoin(1); }; $('#bm').onclick = () => setBots(G.bots - 1); $('#bp').onclick = () => setBots(G.bots + 1);
  const tg = () => { for (const n of [3, 5, 10]) $('#r' + n).classList.toggle('on', G.rounds === n); $('#pnb').classList.toggle('on', G.pen); $('#pnb').textContent = G.pen ? '있음' : '없음'; store.set('rounds2', G.rounds); store.set('pen', G.pen ? 1 : 0); }; for (const n of [3, 5, 10]) $('#r' + n).onclick = () => { G.rounds = n; tg(); }; $('#pnb').onclick = () => { G.pen = !G.pen; tg(); }; tg();
  const hm = $('#home'), hs = $('#hs'), hf = $('#hf'), tv = $('#tv'); hm.value = store.get('home') || ''; let flip = store.get('flip') === '1', town = null; const place = () => W.setTown(town || demoTown(), flip), lookHome = () => { if (G.ph !== 'lobby' || TR.on) return; const p = W.homeGlow.position; SHOT.home.l.copy(p); SHOT.home.p.set(p.x * .75 + 2, Math.max(4, p.y - .5), -5); go(SHOT.home, 1.6); setTimeout(() => { if (G.ph === 'lobby' && !TR.on) go(SHOT.lobby, 1.5); }, 4200); };
  const findHome = async look => { const v = hm.value.trim(); store.set('home', v); if (!v) { town = null; hs.textContent = '단지 이름과 동·호수를 넣으면 실제 동 배치로 바뀌어요'; hf.hidden = tv.hidden = true; place(); return; } if (!parseHome(v).dong) { hs.textContent = '예: 행복마을 101동 203호 처럼 넣어 주세요'; return; } hs.textContent = '지도에서 찾고 있어요…'; try { const t = await loadHome(v); if (t) { town = t; place(); hs.textContent = '우리 단지로 지었어요. 지도 © OpenStreetMap'; hf.hidden = tv.hidden = false; if (look) lookHome(); } else hs.textContent = '지도에서 못 찾았어요. 단지 이름을 확인해 주세요'; } catch (e) { console.warn(e); hs.textContent = '지도를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요'; } };
  $('#hform').onsubmit = e => { e.preventDefault(); hm.blur(); findHome(true); }; hf.onclick = () => { flip = !flip; store.set('flip', flip ? 1 : 0); if (town) W.setHo(town.ho, flip); lookHome(); };
  let tb = 0; const openTour = async () => { if (tb || TR.on || G.ph !== 'lobby') return; tb = 1; wake(); const old = hs.textContent; hs.textContent = '단지 전체를 짓고 있어요…'; try { const T = await loadTour(hm.value); await new Promise(r => setTimeout(r, 60)); if (T && G.ph === 'lobby') { tourOn(T); hs.textContent = old; } else hs.textContent = '지도에서 단지를 찾지 못했어요'; } catch (e) { console.warn(e); hs.textContent = '지도를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요'; } tb = 0; }; tv.onclick = openTour;
  $('#tX').onclick = tourOff; $('#tA').onclick = () => { TR.auto = 0; trGo(FAR); }; $('#tH').onclick = trHome; $('#tY').onclick = () => { TR.auto = 0; trGo({ x: 0, y: 0, z: -8, dist: 105, pit: .62, yaw: .95, f: 44 }, 3); }; $('#tS').onclick = () => { trGo({ ...FAR, yaw: TR.c.yaw, pit: .5, dist: 300 }); TR.auto = 1; }; $('#tN').onclick = e => { TR.names = !TR.names; e.currentTarget.classList.toggle('on', TR.names); e.currentTarget.blur(); };
  { const el = $('#tour'), pts = new Map(); let pd = 0; el.oncontextmenu = e => e.preventDefault(); el.onpointerdown = e => { if (e.target.closest('button')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); if (TR.t < 1) { TR.t = 1; TR.g = { ...TR.c }; } TR.auto = 0; pd = 0; };
    el.onpointermove = e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); const g = TR.g; if (pts.size > 1) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) g.dist = clamp(g.dist * pd / d, 24, 620); pd = d; trPan(-dx / vh * .5, -dy / vh * .5); } else if (e.buttons & 6 || e.shiftKey) trPan(-dx / vh * .9, -dy / vh * .9); else { g.yaw -= dx / vh * 2.6; g.pit = clamp(g.pit + dy / vh * 1.8, .05, 1.5); } }; el.onpointerup = el.onpointercancel = e => { pts.delete(e.pointerId); pd = 0; };
    el.addEventListener('wheel', e => { e.preventDefault(); if (TR.t < 1) { TR.t = 1; TR.g = { ...TR.c }; } TR.auto = 0; TR.g.dist = clamp(TR.g.dist * Math.exp(clamp(e.deltaY, -120, 120) * .0014), 24, 620); }, { passive: false }); addEventListener('keydown', e => { if (e.code === 'Escape') tourOff(); }); }
  $('#snd').onclick = e => { wake(); setMute(!isMuted()); e.currentTarget.textContent = isMuted() ? '소리 켜기' : '소리 끄기'; e.currentTarget.blur(); }; $('#fs').onclick = e => { e.currentTarget.blur(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); }; addEventListener('pointerdown', () => { wake(); if (G.ph === 'lobby') music('lobby'); });

  /* ───────── 그리기 ───────── */
  const draw = (dt, t) => {
    gn = mn = 0; Gm.draw(dt, t);
    for (const p of P) {
      const o = p.r.root; if (G.ph === 'podium') { p.land -= dt; if (p.land <= 0) { o.visible = true; if (p.y > p.py || p.vy) { p.vy -= 46 * dt; p.y += p.vy * dt; if (p.y <= p.py) { p.y = p.py; if (p.vy < -4) { p.r.bump(1.6); fx.snow(p.x, p.z, 26, 5, 0, 0, p.py + .1); fx.ring(p.x, p.py + .15, p.z, 3, CHARS[p.ch].c, .5); sfx('hit', .9); shake(.25); } p.vy = 0; } } if (rankOf(p) === 1 && p.y === p.py && UI.finalShown() && Math.random() < dt * 1.4) { p.vy = 8; p.y += .01; } } }
      o.position.set(p.x, p.y, p.z); o.rotation.set(p.fall ? clamp(-p.y * .5, 0, .7) : p.fly ? p.spin : 0, p.yaw, 0); if (p.inv > 0 && p.alive) o.visible = Math.sin(t * 40) > -.4; else if (p.alive && G.ph !== 'podium') o.visible = true; p.r.update(dt, t, { ax: p.ax, az: p.az, sp: Math.hypot(p.vx, p.vz), dash: p.dash * 3, dizzy: p.stun > 0 || p.fall || p.fly });
      if (p.cl.visible) { const k = Math.min(1, dt * 12); p.cl.position.x += (p.x - p.cl.position.x) * k; p.cl.position.z += (p.z - p.cl.position.z) * k; p.cl.position.y += (5.4 + Math.sin(t * 2.4 + p.ch) * .3 - p.cl.position.y) * Math.min(1, dt * 3); p.cl.scale.setScalar(.85 - .15 * clamp(p.cd / 2.4, 0, 1)); putMark(p.x, p.z, 1.9, p.col); }
      p.pk = Math.max(0, (p.pk || 0) - dt * 6); const k = 1 - Math.exp(-dt * 7); p.sx += (-p.ax * .0045 - p.sx) * k; p.sz += (-p.az * .0045 - p.sz) * k; const nc = Math.min(18, p.carry.length); if (p.alive) for (let i = 0; i < nc; i++) { const g = p.carry[i], q = (i + 1) ** 1.45 * .16, w = Math.sin(t * 5 + i * .5) * .006 * i; putGift(p.x + p.sx * q + w, p.y + 2.42 + i * .37 + (i === nc - 1 ? p.pk * .35 : 0), p.z + p.sz * q, p.sz * .5, p.yaw + i * .5, -p.sx * .5, .52, g.c); }
      const hide = TR.on || G.ph === 'result' || G.ph === 'intro' && G.t < 3.3 || G.ph === 'podium' && !o.visible || Cm.B === SHOT.home || (!p.alive && !p.cl.visible), [x, y, z] = p.cl.visible ? proj(p.cl.position.x, p.cl.position.y + 1.1, p.cl.position.z) : proj(p.x, p.y + 2.75 + nc * .37, p.z); p.lab.style.opacity = hide || z > 1 ? 0 : 1; p.lab.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; p.lab.lastChild.style.width = p.cd > 0 && p.kind !== 'bot' ? (1 - p.cd / p.cdm) * 100 + '%' : '0';
    }
    gb.count = gr.count = gn; mark.count = mn; gb.instanceMatrix.needsUpdate = gr.instanceMatrix.needsUpdate = mark.instanceMatrix.needsUpdate = gb.instanceColor.needsUpdate = mark.instanceColor.needsUpdate = true; lens.ca.value *= Math.exp(-dt * 7); lens.fl.value *= Math.exp(-dt * 9);
  };
  const sim = (rdt, t) => {
    rdt = Math.max(rdt, 1e-3); for (const o of [...T]) { o.t -= rdt; if (o.t <= 0 && T.delete(o)) o.f(); } let dt = rdt * G.slow; if (G.stop > 0) { G.stop -= rdt; dt *= G.stopK; } G.t += dt; keys(); bots(dt); const n = Math.max(1, Math.ceil(dt / .0168)); for (let i = 0; i < n; i++) { step(dt / n); if (G.ph === 'play' && !ending) G.mode.step?.(dt / n); }
    if (G.ph === 'play' && G.mode.time) { const l = Math.max(0, G.mode.time - G.t), c = Math.ceil(l); if (c !== G.lc) { G.lc = c; UI.clock(c); if (c <= 5 && c > 0) sfx('count'); if (c % 2 === 0) hud(); } if (l <= 0) endPlay(.8); } else if (G.lc !== '') { G.lc = ''; UI.clock(''); }
    camStep(rdt, t); draw(dt, t); fx.update(dt, vh * Q.pr); W.update(dt, t, cam);
  };
  let acc = 0, fr = 0; const tune = ms => { acc += ms; if (++fr < 45) return; const a = acc / fr; acc = fr = 0; if (a < 27) return; if (Q.pr > 1) { Q.pr = Math.max(1, Q.pr * .85); size(); } else if (Q.dof) { Q.dof = 0; } else if (Q.pr > .75) { Q.pr = .75; size(); } else if (W.moon.shadow.mapSize.x > 1600) { W.moon.shadow.mapSize.set(1536, 1536); W.moon.shadow.map?.dispose(); W.moon.shadow.map = null; } else if (post.q.ao) post.q.ao = 0; else if (Q.pr > Q.min) { Q.pr = Q.min; size(); } };
  // 그래픽카드에 주문이 두 장 넘게 쌓이지 않게 한다. 안 그러면 고주사율 모니터에서 밀렸다가 0.3초씩 멈춘다
  let pt = 0, T0 = 0, warm = 0, fno = 0; const gl = ren.getContext(), fen = [];
  const loop = now => {
    if (!window.__still) requestAnimationFrame(loop); while (fen.length && gl.clientWaitSync(fen[0], 0, 0) !== gl.TIMEOUT_EXPIRED) gl.deleteSync(fen.shift());
    const gap = now - (pt || now - 17); if (gap < 14.6 || fen.length > 1 && gap < 600) return; const ms = Math.min(200, gap); pt = now; T0 += ms / 1000; fno++; W.spots.forEach((s, i) => { s.shadow.needsUpdate = fno % 2 === i; });
    sim(Math.min(.05, ms / 1000), T0); post.render(T0); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (f) fen.push(f); gl.flush(); if (++warm > 40 && ms < 190 && !TR.on && !document.hidden && !qp.get('q')) tune(ms);
  };
  place(); setBots(G.bots); P.forEach((p, i) => { const [x, z] = spot(i); p.x = x; p.z = z; p.yaw = 0; }); G.ph = 'lobby'; cards(); if (hm.value) findHome(false).then(() => { if (qp.has('map') && !tv.hidden) openTour(); });
  window.__kw = { TR, tourOn, tourOff, trGo, trHome, FAR, G, P, W, sim, post, SHOT, cut, go, Cm, advance, nextRound, podium, lobby, MODES, fx, ren, cam, T, Q, setBots, findHome, step: n => { for (let i = 0; i < n; i++) { T0 += 1 / 60; sim(1 / 60, T0); } post.render(T0); } };
  // 모든 종목의 셰이더를 미리 만들어 두어 경기 중에 멈칫하지 않게 한다
  const tip = $('#load b'); let sec = 0; const tick = setInterval(() => { sec++; if (sec > 3) tip.textContent = `단지에 눈을 쌓는 중 (처음엔 20초쯤 걸려요)`; }, 1000);
  if (!qp.get('q')) try { ren.setRenderTarget(post.main); await Promise.race([ren.compileAsync(scene, cam), new Promise(r => setTimeout(r, 45000))]); ren.setRenderTarget(null); W.setLake(true); Gm.warm(); P.forEach(p => p.cl.visible = true); post.render(0); Gm.clear(); P.forEach(p => p.cl.visible = false); W.setLake(false); await new Promise(r => setTimeout(r, 30)); post.render(0); } catch (e) { console.warn(e); } clearInterval(tick);
  W.spots.forEach(s => { s.shadow.autoUpdate = false; s.shadow.needsUpdate = true; }); requestAnimationFrame(t => { loop(t); $('#load').classList.add('bye'); setTimeout(() => $('#load')?.remove(), 700); });

  /* ───────── 방 열기 ───────── */
  try {
    net = await openHost(H, store.get('code')); if (net.kind === 'peer') { store.set('code', net.code); const u = location.origin + location.pathname + location.search + '#' + net.code; await new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; e.onload = ok; e.onerror = no; document.head.append(e); }); const s = qrcode(0, 'M'); s.addData(u); s.make(); UI.qr(s, net.code); } else UI.noqr('휴대폰에서 이 페이지를 열고 "리모컨"을 고르면 자동으로 연결돼요.');
  } catch (e) { console.warn(e); UI.noqr('휴대폰 연결을 열지 못했어요. 인터넷을 확인하고 새로고침해 주세요. 지금은 키보드와 로봇으로 할 수 있어요.'); }
}
