// 큰 화면: 게임 진행, 물리, 카메라, 연출
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { buildWorld, R, giftGeo, ribM } from './world.js';
import { CHARS, makeRider, makeCloud } from './chars.js';
import { FX } from './fx.js';
import { sfx, music, wake, setMute, isMuted } from './audio.js';
import { openHost, inClaude } from './net.js';

const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), pick = a => a[Math.random() * a.length | 0];
const store = { get: k => { try { return localStorage.getItem('kw_' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('kw_' + k, v); } catch {} } };
const outExpo = t => t >= 1 ? 1 : 1 - 2 ** (-10 * t), inOutQ = t => t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
const BOT = ['눈송이', '귤껍질', '붕어빵', '호빵이', '고구마', '핫초코', '털장갑', '군밤이'];
const PEN = ['가족 모두 어깨 1분씩 주물러 주기', '캐럴 한 소절을 율동과 함께 부르기', '오늘 야식 뒷정리 맡기', '5분 동안 말끝마다 "호호호" 붙이기', '한 명 한 명에게 칭찬 한마디씩 하기', '내일 아침 차리기 (라면도 인정)', '가족이 정한 포즈로 기념사진 찍기', '루돌프 흉내 내며 거실 한 바퀴 돌기', '오늘 밤 물심부름 전담하기', '모두의 이불 펴 주기'];

export async function startHost() {
  document.body.className = 'host';
  /* ───────── 화면 틀 ───────── */
  $('#app').innerHTML = `
  <canvas id="cv"></canvas><div id="labels"></div>
  <div id="hud" hidden><ol id="chips"></ol><div id="clock"><b></b></div><div id="feed"></div></div>
  <div id="card" hidden></div><div id="count"></div>
  <section id="lobby">
    <h1><span>꽈당!</span><span>크리스마스</span></h1>
    <div id="joinbox"><div id="qr"></div><p id="jt">휴대폰 연결을 준비하고 있어요…</p><p id="code"></p></div>
    <div class="set">
      <div><span>로봇</span><button id="bm" aria-label="로봇 빼기">−</button><b id="bn">3</b><button id="bp" aria-label="로봇 추가">+</button></div>
      <div><span>경기</span><button id="r3" class="tg">3판</button><button id="r6" class="tg">6판</button></div>
      <div><span>벌칙</span><button id="pn1" class="tg">뽑기</button><button id="pn0" class="tg">없음</button></div>
      <div><label for="home">우리 집</label><input id="home" placeholder="예: 101동 203호" autocomplete="off"></div>
      <small>뒤에 보이는 아파트에 우리 집 불이 켜져요. 이 기기에만 저장돼요.</small>
    </div>
    <button id="start">게임 시작</button>
    <p class="keys">휴대폰이 없으면 키보드로도 돼요: <button id="k1">방향키 + Enter</button> <button id="k2">WASD + Space</button></p>
  </section>
  <section id="result" hidden><h2></h2><ol></ol><button id="next">다음 경기</button></section>
  <section id="final" hidden><h2></h2><div id="pen" hidden><p></p><strong></strong></div><div class="row"><button id="again">한 번 더</button></div></section>
  <div id="tools"><button id="snd" aria-label="소리">소리 끄기</button><button id="fs">전체 화면</button></div>
  <div id="load"><b>눈을 쌓는 중…</b></div>`;

  /* ───────── 렌더러 ───────── */
  const cv = $('#cv'), ren = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false });
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = .84;
  await new Promise(r => setTimeout(r, 30));
  const W = buildWorld(ren), scene = W.scene, fx = new FX(scene), cam = new THREE.PerspectiveCamera(40, 1, .1, 420);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(ren, rt);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .5, .7, .92);
  const lens = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1, 1) }, t: { value: 0 }, tilt: { value: 1 }, foc: { value: .46 }, ca: { value: 0 }, fl: { value: 0 }, dim: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform vec2 res; uniform float t,tilt,foc,ca,fl,dim;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 c=u-.5; float b=tilt*smoothstep(.2,.56,abs(u.y-foc)); vec3 s=texture2D(tDiffuse,u).rgb;
        if(b>.01){vec3 a=s;float w=1.;for(int i=1;i<22;i++){float r=sqrt(float(i)/22.),k=float(i)*2.39996;vec3 q=texture2D(tDiffuse,u+vec2(cos(k)*res.y/res.x,sin(k))*r*b*.0105).rgb;float m=1.+dot(q,q)*1.6;a+=q*m;w+=m;}s=a/w;}
        float e=dot(c,c)*(.0035+ca*.05); s.r=mix(s.r,texture2D(tDiffuse,u+c*e).r,1.-b); s.b=mix(s.b,texture2D(tDiffuse,u-c*e).b,1.-b);
        float v=1.-smoothstep(.25,.95,length(c*vec2(1.05,1.15)))*.62; s*=v; s=mix(s,s*vec3(.97,1.,1.05),.6);
        s=(s-.5)*1.1+.505; float l=dot(s,vec3(.3,.6,.1)); s=mix(vec3(l),s,1.14); s+=(h(u*res+fract(t)*91.)-.5)*.014; s=mix(s,vec3(1.,.96,.9),fl); s*=1.-dim; gl_FragColor=vec4(s,1.);}`
  });
  comp.addPass(new RenderPass(scene, cam));
  comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u; uniform sampler2D tDiffuse; void main(){vec3 c=texture2D(tDiffuse,u).rgb; bvec3 k=greaterThanEqual(c,vec3(0.)); gl_FragColor=vec4(all(k)?min(c,vec3(40.)):vec3(0.),1.);}' })); comp.addPass(bloom); comp.addPass(new OutputPass()); comp.addPass(lens);
  const Q = { pr: Math.min(devicePixelRatio || 1, 2), min: .6, tilt: 1 }; if (new URLSearchParams(location.search).get('q')) Q.pr = Q.min = +new URLSearchParams(location.search).get('q');
  let vw = 1, vh = 1;
  const size = () => {
    vw = cv.clientWidth || innerWidth; vh = cv.clientHeight || innerHeight; ren.setPixelRatio(Q.pr); ren.setSize(vw, vh, false); comp.setPixelRatio(Q.pr); comp.setSize(vw, vh); lens.uniforms.res.value.set(vw * Q.pr, vh * Q.pr); W.size(vh * Q.pr); cam.aspect = vw / vh; cam.updateProjectionMatrix();
  };
  new ResizeObserver(size).observe(cv); size();

  /* ───────── 카메라: 필요한 순간에만, 짧고 굵게 ───────── */
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const SHOT = { lobby: { p: V(0, 8.4, 21.5), l: V(0, 5, -5), f: 45, y: .4, off: 1, k: .3 }, play: { p: V(0, 21.6, 20.4), l: V(0, 0, .9), f: 38, y: .47, k: .9 }, podium: { p: V(0, 3.4, 13.4), l: V(0, 3.9, -3), f: 38, y: .42, k: .5 }, star: { p: V(3.5, 12.6, -10.5), l: V(0, 14.2, -19), f: 30, y: .5 }, low: { p: V(-9, 1.7, 12.5), l: V(3, 1.5, -6), f: 34, y: .45 }, home: { p: V(13, 9, 0), l: V(1.5, 9, -41), f: 22, y: .5, k: 0 } };
  const C = { p: SHOT.lobby.p.clone(), l: SHOT.lobby.l.clone(), f: 40, y: .4, off: 1, k: .3, a: null, b: SHOT.lobby, t: 1, d: 1, e: outExpo, tr: 0, z: 0, fx: 0, fz: 0 };
  const go = (s, d = 1, e = outExpo) => { C.a = { p: C.p.clone(), l: C.l.clone(), f: C.f, y: C.y, k: C.k, off: C.off }; C.b = s; C.t = 0; C.d = d; C.e = e; }, cut = s => { go(s, 0); C.t = 1; };
  const shake = k => { C.tr = Math.min(1, C.tr + k); };
  const camStep = (dt, t) => {
    C.t = C.d ? Math.min(1, C.t + dt / C.d) : 1; const k = C.e(C.t), A = C.a || C.b, B = C.b;
    C.p.lerpVectors(A.p, B.p, k); C.l.lerpVectors(A.l, B.l, k); C.f = A.f + (B.f - A.f) * k; C.y = A.y + (B.y - A.y) * k; C.k = (A.k ?? .6) + ((B.k ?? .6) - (A.k ?? .6)) * k; C.off = (A.off || 0) + ((B.off || 0) - (A.off || 0)) * k;
    // 경기 중에는 살아 있는 사람들 쪽으로만 아주 조금 따라간다
    let fxx = 0, fz = 0, z = 0; if (B === SHOT.play && G.ph === 'play') { const a = P.filter(p => p.alive); if (a.length) { for (const p of a) { fxx += p.x; fz += p.z; } fxx /= a.length; fz /= a.length; const sp = Math.max(...a.map(p => Math.hypot(p.x - fxx, p.z - fz))); z = clamp(1 - sp / 10, 0, 1) * .16; } fxx *= .2; fz *= .2; }
    const s = 1 - Math.exp(-dt * 1.6); C.fx += (fxx - C.fx) * s; C.fz += (fz - C.fz) * s; C.z += (z - C.z) * s;
    const asp = Math.max(1, 1.62 / cam.aspect), dir = C.p.clone().sub(C.l).multiplyScalar(asp * (1 - C.z));
    C.tr = Math.max(0, C.tr - dt * 1.9); const q = C.tr * C.tr, n = f => Math.sin(t * f) * .6 + Math.sin(t * f * 1.73 + 2) * .4;
    cam.position.copy(C.l).add(dir).add(V(C.fx + n(41) * q * .9, n(47) * q * .7, C.fz)); cam.lookAt(C.l.x + C.fx + n(37) * q * .5, C.l.y + n(43) * q * .5, C.l.z + C.fz); cam.rotateZ(n(31) * q * .02);
    cam.fov = C.f; const o = vw > 820 ? C.off * vw * .15 : 0; if (o > 1) cam.setViewOffset(vw, vh, -o, 0, vw, vh); else cam.clearViewOffset(); cam.updateProjectionMatrix(); lens.uniforms.foc.value = C.y; lens.uniforms.tilt.value = Q.tilt * C.k;
  };

  /* ───────── 참가자 ───────── */
  const P = []; const G = { ph: 'load', mode: null, t: 0, round: 0, order: [], slow: 1, stop: 0, rounds: +(store.get('rounds') || 3), pen: store.get('pen') !== '0', bots: +(store.get('bots') ?? 3) };
  const homeSpot = i => { const a = Math.PI * (.5 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .22); return [Math.cos(a) * 5.6, Math.sin(a) * 5.6 - 1.5]; };
  const freeCh = w => { const u = new Set(P.map(p => p.ch)); if (!u.has(w)) return w; for (let i = 0; i < 8; i++) if (!u.has((w + i) % 8)) return (w + i) % 8; return -1; };
  const addP = (kind, name, ch, o = {}) => {
    if (P.length >= 8) { const b = kind !== 'bot' && P.findLast(p => p.kind === 'bot'); if (!b || G.ph !== 'lobby') return null; delP(b); }
    if (kind !== 'bot') { const b = P.find(p => p.kind === 'bot' && p.ch === ch); if (b) { const n = b.name; delP(b); if (P.length < 7) setTimeout(() => { if (G.ph === 'lobby' && P.length < 8 && P.filter(p => p.kind === 'bot').length < G.bots) addP('bot', n, 0); }, 60); } } ch = freeCh(ch); const r = makeRider(ch), cl = makeCloud(ch), [x, z] = homeSpot(P.length); scene.add(r.root, cl); cl.visible = false; r.root.scale.setScalar(.94);
    const lab = el('div', 'lab'); lab.style.setProperty('--c', CHARS[ch].c); lab.append(el('b', '', name), el('i')); $('#labels').append(lab);
    const p = { kind, name, ch, r, cl, lab, x, z, y: kind === 'bot' && G.ph === 'load' ? 0 : 13, vx: 0, vz: 0, vy: 0, yaw: Math.PI * 0 + rnd(-.4, .4), ix: 0, iz: 0, b: 0, lb: 0, cd: 0, dash: 0, stun: 0, alive: true, out: false, score: 0, ko: 0, carry: [], n: 0, by: null, byT: 0, ax: 0, az: 0, sx: 0, sz: 0, ai: { t: 0, x: 0, z: 0, d: rnd(.75, 1.05) }, drop: 0, ...o };
    P.push(p); if (G.ph !== 'load') sfx('join'); drawCount(); return p;
  };
  const delP = p => { const i = P.indexOf(p); if (i < 0) return; P.splice(i, 1); scene.remove(p.r.root, p.cl); p.lab.remove(); drawCount(); };
  const drawCount = () => { $('#bn').textContent = P.filter(p => p.kind === 'bot').length; };
  const setBots = n => { n = clamp(n, 0, 8 - P.filter(p => p.kind !== 'bot').length); let b = P.filter(p => p.kind === 'bot'); while (b.length > n) delP(b.pop()); while (b.length < n) { const u = P.map(p => p.name); b.push(addP('bot', BOT.find(x => !u.includes(x)), [2, 4, 7, 6, 3, 5, 1, 0].find(c => !P.some(p => p.ch === c)) ?? 0)); } G.bots = n; store.set('bots', n); };

  /* ───────── 휴대폰 ───────── */
  let net = null; const say = (p, m) => { if (p?.id && net) net.send(p.id, m); }, vib = (p, v) => p.kind === 'phone' && say(p, { t: 'v', p: v });
  const leader = () => P.find(p => p.kind === 'phone' && p.id);
  const H = {
    onJoin() {}, onNet() {},
    onMsg(id, m) {
      if (!m || typeof m !== 'object') return; let p = P.find(q => q.id === id);
      if (m.t === 'hi') {
        const pid = String(m.pid || id).slice(0, 24), n = String(m.n || '손님').replace(/\s+/g, ' ').slice(0, 6), c = clamp(+m.c | 0, 0, 7);
        if (!p) { p = P.find(q => q.pid === pid); if (p) { p.id = id; } else { if (G.ph !== 'lobby') { net.send(id, { t: 'you', c, n, wait: 1 }); W8.set(id, { pid, n, c }); return; } p = addP('phone', n, c, { id, pid }); if (!p) { net.send(id, { t: 'full' }); return; } } }
        else if (G.ph === 'lobby' && p.ch !== c && !P.some(q => q !== p && q.ch === c && q.kind !== 'bot')) { const b = P.find(q => q !== p && q.ch === c); delP(p); if (b) delP(b); p = addP('phone', n, c, { id, pid }); }
        p.name = n; p.lab.firstChild.textContent = n; p.lab.classList.remove('off'); p.last = ''; net.send(id, { t: 'you', c: p.ch, n: p.name });
      } else if (p && m.t === 'i') { const x = +m.x || 0, y = +m.y || 0, k = Math.max(1, Math.hypot(x, y)); p.ix = x / k; p.iz = y / k; if (Number.isFinite(m.b)) { if (p.b0 === undefined) p.b0 = m.b; if (m.b !== p.b0) { p.b0 = m.b; p.b++; } } }
      else if (p && m.t === 'go' && p === leader()) advance();
    },
    onLeave(id) { W8.delete(id); const p = P.find(q => q.id === id); if (!p) return; p.id = null; p.ix = p.iz = 0; p.lab.classList.add('off'); if (G.ph === 'lobby') setTimeout(() => { if (!p.id && G.ph === 'lobby') delP(p); }, 12000); }
  }, W8 = new Map();
  const seatWaiting = () => { for (const [id, w] of W8) { const p = addP('phone', w.n, w.c, { id, pid: w.pid }); net.send(id, p ? { t: 'you', c: p.ch, n: p.name } : { t: 'full' }); } W8.clear(); };
  const tell = () => {
    if (!net) return; const L = leader();
    for (const p of P) if (p.id) {
      let s = '', k = '', ph = G.ph, l = '';
      if (ph === 'lobby') { s = '움직여 보세요! 다 모이면 시작'; if (p === L) l = '게임 시작'; }
      else if (ph === 'intro') { s = G.mode.n; k = '준비'; }
      else if (ph === 'play') { s = G.mode.n; if (!p.alive) { ph = 'ghost'; s = '눈구름이 됐어요! 눈덩이로 방해하세요'; } else k = G.mode.id === 'gift' ? p.n + '개' : G.mode.id === 'bomb' && bombs.some(b => b.p === p) ? '폭탄!' : ''; }
      else if (ph === 'result') { s = `지금 ${rankOf(p)}등`; k = p.score + '점'; if (p === L) l = '다음 경기'; }
      else if (ph === 'podium') { s = `최종 ${rankOf(p)}등`; k = p.score + '점'; if (p === L) l = '한 번 더'; }
      const m = { t: 's', ph, s, k, l }, j = JSON.stringify(m); if (j !== p.last) { p.last = j; say(p, m); }
    }
  };
  setInterval(tell, 150);
  const rankOf = p => 1 + P.filter(q => q.score > p.score).length;

  /* ───────── 물건들 ───────── */
  const GMAX = 220, gg = giftGeo(), gb = new THREE.InstancedMesh(gg.box, new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: .28, clearcoat: .9, clearcoatRoughness: .1 }), GMAX), gr = new THREE.InstancedMesh(gg.rib, ribM(), GMAX);
  for (const o of [gb, gr]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; scene.add(o); } gb.setColorAt(0, new THREE.Color());
  const GC = ['#ff3348', '#2f8cff', '#1fc276', '#ff6fbd', '#8a5bff'].map(c => new THREE.Color(c)), GOLD = new THREE.Color('#ffb400');
  const gm = new THREE.Matrix4(), gq = new THREE.Quaternion(), ge = new THREE.Euler(), gp = V(0, 0, 0), gs = V(1, 1, 1); let gifts = [], gn = 0;
  const putGift = (x, y, z, rx, ry, rz, s, c) => { if (gn >= GMAX) return; gm.compose(gp.set(x, y, z), gq.setFromEuler(ge.set(rx, ry, rz)), gs.set(s, s, s)); gb.setMatrixAt(gn, gm); gr.setMatrixAt(gn, gm); gb.setColorAt(gn, c); gn++; };
  const mark = new THREE.InstancedMesh(new THREE.RingGeometry(.72, .88, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false }), 60); mark.count = 0; mark.frustumCulled = false; scene.add(mark); mark.setColorAt(0, new THREE.Color());
  let mn = 0; const putMark = (x, z, s, c) => { if (mn < 60) { gm.makeScale(s, 1, s).setPosition(x, .16, z); mark.setMatrixAt(mn, gm); mark.setColorAt(mn, c); mn++; } };

  // 박하사탕 범퍼
  const bumpers = [0, 1, 2].map(i => {
    const a = -Math.PI / 2 + i * Math.PI * 2 / 3, g = new THREE.Group(), c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.translate(128, 128); x.fillStyle = '#fff'; x.fillRect(-128, -128, 256, 256);
    for (let k = 0; k < 6; k++) { x.rotate(Math.PI / 3); x.fillStyle = ['#ff2f45', '#17b96a', '#2f8cff'][i]; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(40, -20, 70, 20, 128, 0); x.lineTo(112, 70); x.bezierCurveTo(70, 60, 40, 20, 0, 0); x.fill(); }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const pts = [[0, .62], [.7, .6], [.98, .5], [1.1, .3], [1.05, .08], [.9, 0]].map(([r, y]) => new THREE.Vector2(r + .001, y)), geo = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(20), 56), ps = geo.attributes.position, uv = geo.attributes.uv; for (let k = 0; k < ps.count; k++) uv.setXY(k, .5 + ps.getX(k) / 2.3, .5 + ps.getZ(k) / 2.3);
    const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: tx, roughness: .12, clearcoat: 1, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: .1 })); m.castShadow = m.receiveShadow = true; g.add(m); g.position.set(Math.cos(a) * 5.4, .06, Math.sin(a) * 5.4); g.visible = false; scene.add(g); return { g, m, x: g.position.x, z: g.position.z, r: 1.1, k: 0 };
  });
  const showBumpers = on => bumpers.forEach(b => b.g.visible = on);

  // 선물 폭탄
  let bombs = [];
  const bombMesh = () => {
    const g = new THREE.Group(), bm = new THREE.MeshPhysicalMaterial({ color: '#17151f', roughness: .14, clearcoat: 1, emissive: '#ff1a10', emissiveIntensity: 0 }), s = new THREE.Mesh(new THREE.SphereGeometry(.62, 40, 28), bm); s.castShadow = true;
    const rb = new THREE.MeshPhysicalMaterial({ color: '#ff2f45', roughness: .3, clearcoat: .8 }); for (const r of [0, Math.PI / 2]) { const o = new THREE.Mesh(new THREE.TorusGeometry(.625, .06, 10, 60), rb); o.scale.z = 1.9; o.rotation.y = r; g.add(o); }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.17, .2, .16, 20), new THREE.MeshPhysicalMaterial({ color: '#caa45a', metalness: 1, roughness: .25 })); cap.position.y = .66; const fuse = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, .7, 0), V(.05, .9, 0), V(.2, 1.02, 0), V(.34, 1.0, .05)]), 16, .035, 8), new THREE.MeshStandardMaterial({ color: '#e8d6b0' }));
    const pl = new THREE.PointLight('#ff4a2a', 30, 9, 1.8); pl.position.y = .4; g.add(s, cap, fuse, pl); g.visible = false; scene.add(g); return { g, bm, pl };
  };
  const BM = [bombMesh(), bombMesh()];
  // 눈덩이
  const balls = Array.from({ length: 10 }, () => { const o = new THREE.Mesh(new THREE.SphereGeometry(.62, 24, 18), new THREE.MeshStandardMaterial({ color: '#eef5ff', roughness: .95, emissive: '#8fb4ff', emissiveIntensity: .12 })); o.castShadow = true; o.visible = false; scene.add(o); return { o, l: 0 }; });
  // 시상대
  const pod = new THREE.Group(); pod.visible = false; scene.add(pod);
  [[0, 2.2, '#ffc531'], [-2.9, 1.5, '#cfe0f5'], [2.9, 1, '#ff9b62']].forEach(([x, h, c], i) => {
    const m = new THREE.MeshPhysicalMaterial({ color: '#a9dcff', roughness: .08, clearcoat: 1, emissive: c, emissiveIntensity: .16 }), b = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.6, h, 6, 1), m); b.position.set(x, h / 2, 0); b.rotation.y = Math.PI / 6; b.castShadow = b.receiveShadow = true; pod.add(b);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, .16, 6), new THREE.MeshPhysicalMaterial({ color: c, roughness: .2, metalness: .7, clearcoat: 1 })); t.position.set(x, h + .02, 0); t.rotation.y = Math.PI / 6; t.castShadow = t.receiveShadow = true; pod.add(t);
    const k = document.createElement('canvas'); k.width = k.height = 128; const g = k.getContext('2d'); g.font = '110px "Black Han Sans",sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(i + 1, 64, 104); const tx = new THREE.CanvasTexture(k), n = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshBasicMaterial({ map: tx, transparent: true })); n.position.set(x, h * .5, 1.42); pod.add(n);
  }); pod.position.set(0, .05, -3);

  /* ───────── 물리 ───────── */
  const hitstop = (s, k = .05) => { G.stop = Math.max(G.stop, s); G.stopK = k; };
  const push = (p, x, z, k, by) => { p.vx += x * k; p.vz += z * k; if (by && by !== p) { p.by = by; p.byT = 4; } };
  const support = p => { if (!G.mode?.lake) return true; for (const k of W.tiles) if (k.s < 1 && (k.x - p.x) ** 2 + (k.z - p.z) ** 2 < 1.21) return true; return false; };
  const step = dt => {
    const lake = G.mode?.lake, act = G.ph === 'play' || G.ph === 'lobby';
    for (const p of P) {
      p.cd = Math.max(0, p.cd - dt); p.dash = Math.max(0, p.dash - dt); p.stun = Math.max(0, p.stun - dt); p.drop = Math.max(0, p.drop - dt); p.byT = Math.max(0, p.byT - dt);
      if (G.ph === 'podium') continue;
      const press = p.b !== p.lb; p.lb = p.b; let ix = act ? p.ix : 0, iz = act ? p.iz : 0;
      if (!p.alive) { if (p.cl.visible) { p.x = clamp(p.x + ix * 11 * dt, -R, R); p.z = clamp(p.z + iz * 11 * dt, -R, R); if (press && p.cd <= 0 && act) dropBall(p); } continue; }
      if (p.stun > 0) ix = iz = 0;
      const load = G.mode?.id === 'gift' ? Math.max(.68, .988 ** p.carry.length) : G.mode?.id === 'bomb' && bombs.some(b => b.p === p) ? 1.16 : 1, ac = (lake ? 15.5 : 23) * load, dr = lake ? 1.35 : 2.6;
      const ox = p.vx, oz = p.vz;
      if (p.y > .02 || p.vy) { p.vy -= 24 * dt; p.y += p.vy * dt; if (p.y <= 0 && !p.fall) { if (p.vy < -6) { fx.snow(p.x, p.z, 36, 6); fx.ring(p.x, .2, p.z, 3, '#ffffff', .4); p.r.bump(1.4); sfx('hit', .6); } p.y = 0; p.vy = 0; } }
      if (p.fall) { p.vx *= 1 - dt * 2; p.vz *= 1 - dt * 2; if (p.y < -.7 && !p.wet) { p.wet = 1; fx.splash(p.x, p.z); sfx('splash'); shake(.35); ko(p); } }
      else {
        p.vx += ix * ac * dt; p.vz += iz * ac * dt; const f = Math.exp(-dr * dt); p.vx *= f; p.vz *= f;
        const m = Math.hypot(ix, iz); if (m > .1) { let d = Math.atan2(ix, iz) - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * Math.min(1, dt * 11); }
        if (press && act && p.cd <= 0 && p.stun <= 0) { const a = m > .1 ? Math.atan2(ix, iz) : p.yaw; p.yaw = a; const k = lake ? 11.5 : 14.5; p.vx = p.vx * .35 + Math.sin(a) * k; p.vz = p.vz * .35 + Math.cos(a) * k; p.dash = .3; p.cd = 1.5; p.r.bump(-.5); sfx('dash'); fx.snow(p.x - Math.sin(a), p.z - Math.cos(a), 22, 4, -Math.sin(a) * 7, -Math.cos(a) * 7); }
        if (lake && G.ph === 'play' && !support(p)) { p.air = (p.air || 0) + dt; if (p.air > .07) { p.fall = 1; p.vy = -1.5; vib(p, [200]); } } else p.air = 0;
        if (!lake) { const d = Math.hypot(p.x, p.z), lim = R - 1.1; if (d > lim) { const nx = p.x / d, nz = p.z / d, vn = p.vx * nx + p.vz * nz; p.x = nx * lim; p.z = nz * lim; if (vn > 0) { p.vx -= nx * vn * 1.75; p.vz -= nz * vn * 1.75; if (vn > 7) { fx.snow(p.x + nx, p.z + nz, 14, 4); p.r.bump(.7); sfx('boing'); } } } }
        if (bumpers[0].g.visible) for (const b of bumpers) { const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || .01; if (d < b.r + 1.22) { const nx = dx / d, nz = dz / d; p.x = b.x + nx * (b.r + 1.23); p.z = b.z + nz * (b.r + 1.23); const vn = p.vx * nx + p.vz * nz; p.vx += nx * (Math.max(0, -vn) * 1.1 + 9.5); p.vz += nz * (Math.max(0, -vn) * 1.1 + 9.5); b.k = 1; p.r.bump(1); sfx('boing'); fx.hit(b.x + nx * b.r, .7, b.z + nz * b.r, '#ffffff', .6); vib(p, 30); } }
      }
      p.x += p.vx * dt; p.z += p.vz * dt; p.ax += ((p.vx - ox) / dt - p.ax) * Math.min(1, dt * 14); p.az += ((p.vz - oz) / dt - p.az) * Math.min(1, dt * 14);
      const v = Math.hypot(p.vx, p.vz); if (p.y < .3 && !p.fall) { W.trails.stamp(p.x, p.z, 1.62); if (v > 5 && Math.random() < v * dt * 2.2) fx.snow(p.x - p.vx / v, p.z - p.vz / v, 1, 2.6, p.vx * .15, p.vz * .15, .15); }
    }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (!a.alive || !b.alive || a.fall || b.fall || a.y > 1.3 || b.y > 1.3 || G.ph === 'podium') continue;
      let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d > 2.44) continue; dx /= d; dz /= d; const o = (2.45 - d) / 2; a.x -= dx * o; a.z -= dz * o; b.x += dx * o; b.z += dz * o;
      const vn = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz; if (vn <= 0) continue; const jx = vn * .93; a.vx -= dx * jx; a.vz -= dz * jx; b.vx += dx * jx; b.vz += dz * jx;
      const A = a.dash > 0, B = b.dash > 0, K = lake ? 7.5 : 7; if (A && !B) { push(b, dx, dz, K, a); a.vx *= .55; a.vz *= .55; } if (B && !A) { push(a, -dx, -dz, K, b); b.vx *= .55; b.vz *= .55; } if (A && B) { push(a, -dx, -dz, 4, b); push(b, dx, dz, 4, a); }
      if (vn > 2) { a.by = b; b.by = a; a.byT = b.byT = 3.5; }
      if (vn > 4.5) {
        const k = clamp(vn / 15, .3, 1.25), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; fx.hit(mx, .9, mz, CHARS[(A ? a : b).ch].c, k); a.r.bump(k); b.r.bump(k); sfx('hit', k); shake(k * .32); if (vn > 12) { hitstop(.055); lens.uniforms.ca.value = .5; fx.ring(mx, .5, mz, 3.4, '#fff3d0', .35); }
        vib(a, Math.round(25 + k * 50)); vib(b, Math.round(25 + k * 50)); if (G.mode?.id === 'gift' && G.ph === 'play') { if (A) spill(b, a); if (B) spill(a, b); }
      }
      if (G.mode?.id === 'bomb' && G.ph === 'play') passBomb(a, b);
    }
    for (const b of balls) if (b.l > 0) { b.l -= dt; b.o.position.y = .4 + b.l * b.l * 24; if (b.l <= 0) { b.o.visible = false; const { x, z } = b.o.position; fx.snow(x, z, 46, 8); fx.ring(x, .3, z, 3.4, CHARS[b.p.ch].c, .45); sfx('hit', .8); shake(.18); for (const p of P) if (p.alive) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || .01; if (d < 3.1) { push(p, dx / d, dz / d, 11 * (1 - d / 3.6) + 2.5, b.p); p.stun = .25; p.r.bump(1); vib(p, 60); } } } }
  };
  const dropBall = p => { const b = balls.find(q => q.l <= 0); if (!b) return; p.cd = 2.4; b.l = .5; b.p = p; b.o.position.set(p.x, 6, p.z); b.o.visible = true; sfx('throw'); };
  const feed = (h, c) => { const e = el('p'); e.style.setProperty('--c', c); e.append(...h); $('#feed').prepend(e); while ($('#feed').children.length > 3) $('#feed').lastChild.remove(); setTimeout(() => e.remove(), 3200); };
  const ko = p => {
    p.alive = false; p.place = P.filter(q => q.alive).length; const by = p.byT > 0 && p.by; if (by && by !== p) { by.ko++; feed([el('b', '', by.name), document.createTextNode(' → '), el('b', '', p.name), document.createTextNode(' 꽈당!')], CHARS[by.ch].c); vib(by, [30, 30, 30]); } else feed([el('b', '', p.name), document.createTextNode(' 혼자 꽈당!')], CHARS[p.ch].c);
    vib(p, [80, 40, 160]); setTimeout(() => { if (!p.alive && G.ph === 'play') { p.r.root.visible = false; p.cl.visible = true; p.cl.position.set(p.x, 0, p.z); p.cd = 1; p.x = clamp(p.x, -R, R); p.z = clamp(p.z, -R, R); fx.pop(p.x, 1, p.z, CHARS[p.ch].c); } }, 750); chips();
    const left = P.filter(q => q.alive).length; if (left <= 1) { G.slow = .22; setTimeout(() => G.slow = 1, 950); lens.uniforms.ca.value = 1; endPlay(1.5); }
  };
  const spill = (p, by) => { if (p.drop > 0 || !p.carry.length) return; p.drop = .5; const n = Math.min(6, Math.ceil(p.carry.length * .4)); for (let i = 0; i < n; i++) { const g = p.carry.pop(), a = rnd(0, 6.28), v = rnd(4, 9); p.n -= g.v; gifts.push({ ...g, x: p.x, y: 2 + i * .3, z: p.z, vx: Math.cos(a) * v, vy: rnd(6, 10), vz: Math.sin(a) * v, w: rnd(-6, 6), wait: .55, age: 0 }); } by.ko++; feed([el('b', '', by.name), document.createTextNode('가 '), el('b', '', p.name), document.createTextNode(` 선물 ${n}개를 털었어요`)], CHARS[by.ch].c); };

  /* ───────── 종목 ───────── */
  const sched = () => { for (const k of W.tiles) k.t = 9 + 56 * Math.pow(1 - k.d / R, .85) + rnd(-2.5, 4); };
  const spawnBomb = (skip) => { const a = P.filter(p => p.alive && !bombs.some(b => b.p === p)); if (!a.length) return; const p = pick(a.filter(q => q !== skip).length ? a.filter(q => q !== skip) : a), m = BM.find(b => !bombs.some(q => q.m === b)); if (!m) return; m.g.visible = true; bombs.push({ p, m, t: rnd(8.5, 13), cd: .8, beep: 0, L: 13 }); sfx('pass'); fx.pop(p.x, 3, p.z, '#ff5a3a'); vib(p, [60, 40, 60]); };
  const passBomb = (a, b) => { for (const k of bombs) { if (k.cd > 0) continue; const o = k.p === a ? b : k.p === b ? a : null; if (o && !bombs.some(q => q.p === o)) { k.p = o; k.cd = .65; sfx('pass'); fx.pop(o.x, 3, o.z, '#ff5a3a'); vib(o, [60, 40, 60]); return; } } };
  const near = (p, L, f = () => 1) => { let b = null, m = 1e9; for (const q of L) if (q !== p && f(q)) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < m) { m = d; b = q; } } return [b, m]; };
  const MODES = [
    { id: 'sumo', n: '빙판 밀치기', r: '들이받아서 물에 빠뜨리세요. 얼음은 바깥부터 깨져요!', tip: '마지막까지 남은 사람이 승리', lake: 1, mu: 'play', time: 0,
      init() { sched(); },
      step(dt) {
        for (const k of W.tiles) {
          if (k.s < 1) { const w = k.t - G.t; if (w < 1.7) { if (!k.hot) { if (Math.random() < .25) sfx('crack'); } k.hot = clamp(1 - w / 1.7, .15, 1); k.y = Math.sin(G.t * 50 + k.x) * .02 * k.hot; } if (w <= 0) { k.s = 1; k.vy = 0; k.wx = rnd(-2, 2); k.wz = rnd(-2, 2); fx.snow(k.x, k.z, 5, 2.5, 0, 0, 0); } }
          else if (k.y > -6) { k.vy -= 15 * dt; k.y += k.vy * dt; k.rx += k.wx * dt; k.rz += k.wz * dt; if (k.y < -1.1 && !k.w) { k.w = 1; if (Math.random() < .5) fx.ring(k.x, -1.05, k.z, 1.8, '#8fe6ff', .7); k.vy *= .2; } }
        }
      },
      bot(p, a) {
        const [e, d] = near(p, P, q => q.alive); let bx = 0, bz = 0, n = 0; for (const k of W.tiles) if (k.s < 1 && k.t - G.t > 2.6) { const w = 1 / (1 + ((k.x - p.x) ** 2 + (k.z - p.z) ** 2) * .12); bx += k.x * w; bz += k.z * w; n += w; } if (n) { bx /= n; bz /= n; }
        const edge = !W.tiles.some(k => k.s < 1 && k.t - G.t > 1.6 && (k.x - p.x - p.vx * .6) ** 2 + (k.z - p.z - p.vz * .6) ** 2 < 1.1);
        if (edge) { a.x = bx * .7 - p.x - p.vx * .7; a.z = bz * .7 - p.z - p.vz * .7; return; } if (e) { const ed = Math.hypot(e.x, e.z), pd = Math.hypot(p.x, p.z); a.x = e.x + e.vx * .2 - p.x; a.z = e.z + e.vz * .2 - p.z; if (pd > ed + 1.5) { a.x = -p.x; a.z = -p.z; } const L = Math.hypot(p.x + (e.x - p.x) / d * 6, p.z + (e.z - p.z) / d * 6); a.hit = d < 4.6 && ed > pd - 1 && L < 9 - G.t * .06 && Math.random() < .4; }
      } },
    { id: 'gift', n: '선물 쓸어담기', r: '하늘에서 떨어지는 선물을 모으세요. 돌진으로 들이받으면 뺏을 수 있어요!', tip: '금색 선물은 3개로 쳐요', mu: 'play', time: 60, bump: 1,
      init() { gifts = []; this.sp = 0; this.gold = 0; },
      step(dt) {
        const left = 60 - G.t, gt = left < 14; if (gt && !this.gold) { this.gold = 1; banner('골든 타임!'); music('fast'); sfx('gold'); }
        this.sp -= dt; if (this.sp <= 0 && gifts.length < 34 && left > .6) { this.sp = (gt ? .2 : .42) * 5 / Math.max(3, P.length); const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * (R - 2), au = Math.random() < (gt ? .5 : .1); gifts.push({ v: au ? 3 : 1, c: au ? GOLD : pick(GC), x: Math.cos(a) * r, z: Math.sin(a) * r, y: 15, vx: 0, vz: 0, vy: -5, w: rnd(-3, 3), wait: 0, age: 0, ry: rnd(0, 6) }); }
        for (let i = gifts.length - 1; i >= 0; i--) {
          const g = gifts[i]; g.age += dt; g.wait -= dt; g.vy = Math.max(-11, g.vy - 22 * dt); g.x += g.vx * dt; g.z += g.vz * dt; g.y += g.vy * dt; const d = Math.hypot(g.x, g.z); if (d > R - 1) { g.x *= (R - 1) / d; g.z *= (R - 1) / d; g.vx *= -.5; g.vz *= -.5; }
          if (g.y < .42) { if (g.vy < -5) { fx.snow(g.x, g.z, 7, 3); g.sq = 1; } g.y = .42; g.vy = g.vy < -4 ? -g.vy * .32 : 0; g.vx *= .7; g.vz *= .7; g.w *= .6; } g.ry = (g.ry || 0) + g.w * dt;
          if (g.wait <= 0 && g.y < 2) for (const p of P) if (p.alive && (p.x - g.x) ** 2 + (p.z - g.z) ** 2 < 2.5) { gifts.splice(i, 1); p.carry.push({ v: g.v, c: g.c }); p.n += g.v; sfx(g.v > 1 ? 'gold' : 'pick', p.carry.length % 12); fx.pop(g.x, 1, g.z, g.v > 1 ? '#ffd35c' : '#' + g.c.getHexString()); vib(p, 18); p.pk = 1; chips(); break; }
        }
      },
      bot(p, a) { const [g, d] = near(p, gifts, q => q.y < 9), [e, ed] = near(p, P, q => q.alive && q.carry.length > p.carry.length + 2); let q = g; if (g) { let best = -1; for (const k of gifts) { const s = k.v / (2 + Math.hypot(k.x - p.x, k.z - p.z) + k.y * .3); if (s > best) { best = s; q = k; } } a.x = q.x - p.x; a.z = q.z - p.z; } else { a.x = -p.x; a.z = -p.z; } if (e && (ed < 6 || !g)) { a.x = e.x + e.vx * .25 - p.x; a.z = e.z + e.vz * .25 - p.z; a.hit = ed < 5.5 && Math.random() < .55; } } },
    { id: 'bomb', n: '폭탄 돌리기', r: '폭탄을 들고 있으면 아무나 들이받아서 넘기세요. 터지기 전에!', tip: '폭탄을 든 사람이 조금 더 빨라요', mu: 'bomb', time: 0, bump: 1,
      init() { bombs = []; this.w = .6; },
      step(dt) {
        const n = P.filter(p => p.alive).length; if (bombs.length < (n >= 6 ? 2 : 1) && n > 1) { this.w -= dt; if (this.w <= 0) { spawnBomb(this.last); this.w = 1.5; } }
        for (let i = bombs.length - 1; i >= 0; i--) {
          const b = bombs[i]; if (!b) continue; b.t -= dt; b.cd -= dt; const k = 1 - clamp(b.t / 10, 0, 1); b.beep -= dt; if (b.beep <= 0) { b.beep = .75 - k * .63; b.fl = 1; sfx('tick', k); if (k > .6) vib(b.p, 30); }
          if (b.t <= 0) { bombs.splice(i, 1); b.m.g.visible = false; const p = b.p; this.last = p; fx.boom(p.x, 1.6, p.z, CHARS[p.ch].c); sfx('boom'); shake(1); hitstop(.11); lens.uniforms.fl.value = .5; lens.uniforms.ca.value = 1; for (const q of P) if (q !== p && q.alive) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01; if (d < 8) { push(q, dx / d, dz / d, 17 * (1 - d / 9)); q.r.bump(1.2); vib(q, 80); } } p.byT = 0; p.vy = 17; p.y = .1; p.vx *= .3; p.vz *= .3; ko(p); this.w = 1.5; }
        }
      },
      bot(p, a) { const m = bombs.find(b => b.p === p), h = bombs.filter(b => b.p !== p).map(b => b.p); if (m) { const [e, d] = near(p, P, q => q.alive && !h.includes(q)); if (e) { a.x = e.x + e.vx * .3 - p.x; a.z = e.z + e.vz * .3 - p.z; a.hit = d < 6 && Math.random() < .6; } } else { const [e, d] = near(p, h); if (e && d < 9) { let x = p.x - e.x, z = p.z - e.z; const r = Math.hypot(p.x, p.z); if (r > 7.5) { const s = Math.sign(p.x * z - p.z * x) || 1; x = x * .3 - p.x * .6 - p.z * s * .6; z = z * .3 - p.z * .6 + p.x * s * .6; } a.x = x; a.z = z; a.hit = d < 3.8 && Math.random() < .4; } else { a.x = Math.cos(G.t * .7 + p.ch) * 6 - p.x; a.z = Math.sin(G.t * .7 + p.ch) * 6 - p.z; } } } }
  ];
  const bots = dt => { for (const p of P) if (p.kind === 'bot') { const a = p.ai; a.t -= dt; if (a.t > 0) continue; a.t = rnd(.09, .22) / a.d; a.hit = false; if (G.ph === 'lobby') { if (Math.random() < .12 || !a.go) { a.go = 1; a.tx = rnd(-6, 6); a.tz = rnd(-6, 4); a.idle = Math.random() < .45; } a.x = a.idle ? 0 : (a.tx - p.x) * .5; a.z = a.idle ? 0 : (a.tz - p.z) * .5; a.hit = !a.idle && Math.random() < .03; } else if (G.ph === 'play') { if (!p.alive) { const [e, d] = near(p, P, q => q.alive); if (e) { a.x = e.x - p.x; a.z = e.z - p.z; a.hit = d < 1.4 && Math.random() < .5; } } else G.mode.bot(p, a); } const k = Math.hypot(a.x, a.z) || 1, s = Math.min(1, k) * (G.ph === 'lobby' ? .6 : .97), n = rnd(-.28, .28); p.ix = (a.x / k * Math.cos(n) - a.z / k * Math.sin(n)) * s; p.iz = (a.x / k * Math.sin(n) + a.z / k * Math.cos(n)) * s; if (a.hit && p.cd <= 0) p.b++; } };

  /* ───────── 키보드 ───────── */
  const KEYS = [{ u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', b: 'Enter', n: '방향키' }, { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', b: 'Space', n: 'WASD' }], down = new Set(), kp = [null, null];
  const keyJoin = i => { if (G.ph !== 'lobby') return; const b = $('#k' + (i + 1)); if (kp[i] && P.includes(kp[i])) { delP(kp[i]); kp[i] = null; b.classList.remove('on'); } else { kp[i] = addP('key', KEYS[i].n, i ? 1 : 0); b.classList.toggle('on', !!kp[i]); } b.blur(); };
  const keys = () => KEYS.forEach((k, i) => { const p = kp[i]; if (!p) return; const x = down.has(k.r) - down.has(k.l), z = down.has(k.d) - down.has(k.u), m = Math.hypot(x, z) || 1; p.ix = x / m; p.iz = z / m; });
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; wake(); if (e.repeat) { if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); return; } down.add(e.code); KEYS.forEach((k, i) => { if (kp[i] && e.code === k.b) { kp[i].b++; e.preventDefault(); } }); if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.code === 'KeyM') $('#snd').click(); if (e.code === 'Enter' && !kp[0] && document.activeElement === document.body) advance(); });
  addEventListener('keyup', e => down.delete(e.code)); addEventListener('blur', () => down.clear());

  /* ───────── 진행 ───────── */
  const T = new Set(), later = (f, s) => { const o = { t: s, f }; T.add(o); return o; };
  const banner = s => { const c = $('#count'); c.className = ''; void c.offsetWidth; c.textContent = s; c.className = s.length > 2 ? 'wide' : 'num'; };
  const card = m => { const c = $('#card'); c.hidden = false; c.className = ''; c.replaceChildren(); c.style.setProperty('--k', { sumo: '#2aa7ff', gift: '#ffb400', bomb: '#ff3b3b' }[m.id]); const s = el('span', 'no', `${G.round}번째 경기`), h = el('h2'); [...m.n].forEach((x, i) => { const k = el('i', x === ' ' ? 'sp' : '', x); k.style.setProperty('--i', i); h.append(k); }); c.append(el('div', 'slab'), s, h, el('p', '', m.r), el('small', '', m.tip)); void c.offsetWidth; c.className = 'in'; sfx('card'); };
  const reset = (y = 0) => P.forEach((p, i) => { const a = -Math.PI / 2 + i / P.length * Math.PI * 2 + Math.PI, r = G.mode?.lake ? 6.2 : 8.4; Object.assign(p, { x: Math.cos(a) * r, z: Math.sin(a) * r, y, vy: 0, vx: 0, vz: 0, alive: true, fall: 0, wet: 0, air: 0, cd: 0, dash: 0, stun: 0, ko: 0, carry: [], n: 0, by: null, byT: 0, place: 0, lb: p.b, ax: 0, az: 0, sx: 0, sz: 0 }); p.yaw = Math.atan2(-p.x, -p.z); p.r.root.visible = true; p.cl.visible = false; });
  const clearStage = () => { gifts = []; bombs = []; BM.forEach(b => b.g.visible = false); balls.forEach(b => { b.l = 0; b.o.visible = false; }); showBumpers(false); pod.visible = false; G.slow = 1; };
  const startGame = () => {
    if (G.ph !== 'lobby') return; if (P.length < 2) setBots(3); P.forEach(p => p.score = 0); G.round = 0; const a = [0, 1, 2]; G.order = G.rounds > 3 ? [...a, ...a] : a; $('#lobby').hidden = true; $('#labels').hidden = false; document.body.classList.add('ing'); nextRound();
  };
  const nextRound = () => {
    T.clear(); $('#result').hidden = true; clearStage(); G.mode = MODES[G.order[G.round++]]; G.ph = 'intro'; G.t = 0; W.setLake(!!G.mode.lake, true); W.trails.wipe = true; showBumpers(!!G.mode.bump); reset(); music(G.mode.mu); $('#hud').hidden = true;
    // 컷 → 멈춤 → 확 내려꽂히는 무빙 한 번
    cut(G.round % 2 ? SHOT.star : SHOT.low); go({ ...C.b, p: C.b.p.clone().add(V(-.7, -.25, .5)) }, 3.2, t => t); card(G.mode);
    later(() => { go(SHOT.play, 1.15); sfx('throw'); W.trails.wipe = false; }, 2.9); later(() => { $('#card').className = 'out'; }, 3.5); later(() => $('#card').hidden = true, 3.9);
    [3, 2, 1].forEach((n, i) => later(() => { banner(String(n)); sfx('count'); }, 4.1 + i * .75));
    later(() => { banner('출발!'); sfx('go'); G.ph = 'play'; G.t = 0; G.mode.init(); $('#hud').hidden = false; chips(); P.forEach(p => vib(p, [40, 40, 120])); }, 6.35);
  };
  let ending = false;
  const endPlay = d => { if (ending) return; ending = true; later(() => { banner('그만!'); sfx('go'); }, d * .4); later(() => { ending = false; showResult(); }, d + .6); };
  const showResult = () => {
    if (G.ph !== 'play') return; G.ph = 'result'; bombs.forEach(b => b.m.g.visible = false); bombs = []; $('#hud').hidden = true; music('lobby');
    const val = p => G.mode.id === 'gift' ? p.n : p.alive ? 99 : -p.place, s = [...P].sort((a, b) => val(b) - val(a)), pts = [5, 3, 2, 1, 1, 0, 0, 0];
    s.forEach(p => { const r = P.filter(q => val(q) > val(p)).length; p.rk = r; p.add = pts[r] + (G.mode.id === 'sumo' ? Math.min(3, p.ko) : 0); p.was = p.score; p.score += p.add; });
    sfx('win'); const w = s.filter(p => p.rk === 0); $('#result h2').textContent = `${w.map(p => p.name).join(', ')} 승리!`; board($('#result ol'), s);
    w.forEach(p => { if (p.alive) fx.confetti(p.x, 2, p.z, 60, 11); vib(p, [60, 40, 60, 40, 160]); }); go({ ...SHOT.play, off: .9 }, .9);
    const last = G.round >= G.order.length; $('#next').textContent = last ? '시상식 보기' : '다음 경기'; $('#result').hidden = false; later(() => advance(), 11);
  };
  const board = (ol, s) => { const mx = Math.max(1, ...P.map(p => p.score)); ol.replaceChildren(...s.map((p, i) => { const li = el('li'); li.style.cssText = `--c:${CHARS[p.ch].c};--i:${i}`; const im = el('img'); im.src = `img/${p.ch}.webp`; im.alt = ''; const b = el('div', 'bar'), f = el('i'), g = el('u'); f.style.width = p.was / mx * 72 + '%'; g.style.width = p.add / mx * 72 + '%'; b.append(f, g); li.append(im, el('b', '', p.name), b, el('span', '', p.add ? '+' + p.add : ''), el('strong', '', p.score)); return li; })); };
  const podium = () => {
    T.clear(); $('#result').hidden = true; clearStage(); G.ph = 'podium'; G.mode = null; W.setLake(false, true); W.trails.wipe = true; later(() => W.trails.wipe = false, .6); reset(); pod.visible = true; music('end'); const s = [...P].sort((a, b) => b.score - a.score);
    s.forEach((p, i) => { const q = [[0, 2.35], [-2.9, 1.65], [2.9, 1.15]][i]; if (q) { Object.assign(p, { x: q[0], z: -3, py: q[1] }); } else { const n = s.length - 3, k = i - 3; Object.assign(p, { x: (k - (n - 1) / 2) * 2.7, z: 2.4 + Math.abs(k - (n - 1) / 2) * -.3, py: 0 }); } p.yaw = 0; p.y = 14 + (s.length - i) * 0; p.vy = 0; p.land = 1.2 + (i < 3 ? (2 - i) * .75 + .4 : k0(i)); p.r.root.visible = false; });
    function k0(i) { return (i - 3) * .12; }
    cut({ ...SHOT.podium, p: V(-7, 1.4, 9) }); go(SHOT.podium, 3.1, inOutQ); const win = s.filter(p => p.score === s[0].score);
    later(() => { $('#final h2').textContent = `${win.map(p => p.name).join(', ')} 우승!`; $('#final').hidden = false; sfx('win'); for (const x of [-7, 7]) fx.confetti(x, .5, 0, 130, 17); shake(.3); win.forEach(p => vib(p, [100, 50, 100, 50, 300])); }, 3.6);
    for (let i = 0; i < 3; i++) later(() => fx.confetti(rnd(-6, 6), 8, -2, 50, 8), 5 + i * 1.6);
    const hum = P.filter(p => p.kind !== 'bot'), lo = Math.min(...hum.map(p => p.score)), L = hum.filter(p => p.score === lo); $('#pen').hidden = true;
    if (G.pen && hum.length > 1 && L.length < hum.length) later(() => { const v = pick(L), b = $('#pen strong'); $('#pen').hidden = false; $('#pen p').textContent = `${v.name}의 벌칙`; let i = 0; const f = () => { b.textContent = pick(PEN); sfx('roll', i); if (++i < 20) later(f, .05 + i * i * .0011); else { b.classList.add('on'); sfx('win'); vib(v, 300); } }; b.classList.remove('on'); f(); }, 6.2);
  };
  const lobby = () => { T.clear(); clearStage(); G.ph = 'lobby'; G.mode = null; W.setLake(false, true); reset(); P.forEach((p, i) => { const [x, z] = homeSpot(i); p.x = x; p.z = z; p.yaw = 0; }); $('#final').hidden = $('#result').hidden = $('#hud').hidden = true; $('#lobby').hidden = false; document.body.classList.remove('ing'); music('lobby'); go(SHOT.lobby, 1.1); seatWaiting(); for (const p of [...P]) if (p.kind === 'phone' && !p.id) delP(p); };
  const advance = () => { wake(); if (G.ph === 'lobby') startGame(); else if (G.ph === 'result') { if (G.round >= G.order.length) podium(); else nextRound(); } else if (G.ph === 'podium' && !$('#final').hidden) lobby(); };
  const chips = () => { const gm = G.mode?.id === 'gift', s = gm ? [...P].sort((a, b) => b.n - a.n) : P; $('#chips').replaceChildren(...s.map(p => { const li = el('li', p.alive ? '' : 'dead'); li.style.setProperty('--c', CHARS[p.ch].c); const im = el('img'); im.src = `img/${p.ch}.webp`; im.alt = ''; li.append(im, el('b', '', p.name)); if (gm) li.append(el('strong', '', p.n)); return li; })); };

  /* ───────── 버튼 ───────── */
  $('#start').onclick = advance; $('#next').onclick = advance; $('#again').onclick = advance; $('#k1').onclick = () => { wake(); keyJoin(0); }; $('#k2').onclick = () => { wake(); keyJoin(1); };
  $('#bm').onclick = () => setBots(G.bots - 1); $('#bp').onclick = () => setBots(G.bots + 1);
  const tg = () => { $('#r3').classList.toggle('on', G.rounds === 3); $('#r6').classList.toggle('on', G.rounds === 6); $('#pn1').classList.toggle('on', G.pen); $('#pn0').classList.toggle('on', !G.pen); store.set('rounds', G.rounds); store.set('pen', G.pen ? 1 : 0); }; $('#r3').onclick = () => { G.rounds = 3; tg(); }; $('#r6').onclick = () => { G.rounds = 6; tg(); }; $('#pn1').onclick = () => { G.pen = true; tg(); }; $('#pn0').onclick = () => { G.pen = false; tg(); }; tg();
  const hm = $('#home'); hm.value = store.get('home') || ''; let hT; hm.oninput = () => { store.set('home', hm.value); W.setHome(hm.value); SHOT.home.l.lerpVectors(V(1.5, 9, -41), W.homeGlow.position, .7); clearTimeout(hT); if (G.ph === 'lobby') { if (C.b !== SHOT.home) go(SHOT.home, 1.4); hT = setTimeout(() => G.ph === 'lobby' && go(SHOT.lobby, 1.4), 2600); } }; hm.onkeydown = e => { if (e.key === 'Enter') hm.blur(); };
  $('#snd').onclick = e => { wake(); setMute(!isMuted()); e.currentTarget.textContent = isMuted() ? '소리 켜기' : '소리 끄기'; e.currentTarget.blur(); }; $('#fs').onclick = e => { e.currentTarget.blur(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); };
  addEventListener('pointerdown', () => { wake(); if (G.ph === 'lobby') music('lobby'); });

  /* ───────── 그리기 ───────── */
  const v3 = V(0, 0, 0), white = new THREE.Color('#ffffff'), goldM = new THREE.Color('#ffc531');
  const draw = (dt, t) => {
    gn = mn = 0;
    for (const g of gifts) { g.sq = Math.max(0, (g.sq || 0) - dt * 5); putGift(g.x, g.y, g.z, g.y > 1 ? Math.sin(g.age * 3) * .25 : 0, g.ry, 0, .98 - g.sq * .15, g.c); if (g.y > 1.5 && g.vy < 0 && !g.vx) putMark(g.x, g.z, 1.6 - g.y * .05, g.v > 1 ? goldM : white); }
    for (const p of P) {
      const o = p.r.root;
      if (G.ph === 'podium') { p.land -= dt; if (p.land <= 0) { o.visible = true; if (p.y > p.py || p.vy) { p.vy -= 46 * dt; p.y += p.vy * dt; if (p.y <= p.py) { p.y = p.py; if (p.vy < -4) { p.r.bump(1.6); fx.snow(p.x, p.z, 26, 5, 0, 0, p.py + .1); fx.ring(p.x, p.py + .15, p.z, 3, CHARS[p.ch].c, .5); sfx('hit', .9); shake(.25); } p.vy = 0; } } if (rankOf(p) === 1 && p.y === p.py && !$('#final').hidden && Math.random() < dt * 1.4) { p.vy = 8; p.y += .01; } } }
      o.position.set(p.x, p.y, p.z); o.rotation.y = p.yaw; if (p.fall) o.rotation.x = clamp(-p.y * .5, 0, .7); else o.rotation.x = 0;
      p.r.update(dt, t, { ax: p.ax, az: p.az, sp: Math.hypot(p.vx, p.vz), dash: p.dash * 3, dizzy: p.stun > 0 || p.fall });
      if (p.cl.visible) { p.cl.position.x += (p.x - p.cl.position.x) * Math.min(1, dt * 12); p.cl.position.z += (p.z - p.cl.position.z) * Math.min(1, dt * 12); p.cl.position.y += (5.4 + Math.sin(t * 2.4 + p.ch) * .3 - p.cl.position.y) * Math.min(1, dt * 3); p.cl.scale.setScalar(.85 - .15 * clamp(p.cd / 2.4, 0, 1)); putMark(p.x, p.z, 1.9, p.r.mat.color); }
      // 머리 위에 쌓은 선물 탑: 관성 때문에 휘청거린다
      p.pk = Math.max(0, (p.pk || 0) - dt * 6); const k = 1 - Math.exp(-dt * 7); p.sx += (-p.ax * .0045 - p.sx) * k; p.sz += (-p.az * .0045 - p.sz) * k;
      if (p.alive) p.carry.forEach((g, i) => { if (i > 17) return; const q = (i + 1) ** 1.45 * .16, w = Math.sin(t * 5 + i * .5) * .006 * i; putGift(p.x + p.sx * q + w, p.y + 2.42 + i * .37 + (i === Math.min(17, p.carry.length - 1) ? p.pk * .35 : 0), p.z + p.sz * q, p.sz * .5, p.yaw + i * .5, -p.sx * .5, .52, g.c); });
      // 이름표
      const hide = G.ph === 'intro' && G.t < 3.2 || G.ph === 'podium' && !o.visible || C.b === SHOT.home; v3.set(p.cl.visible ? p.cl.position.x : p.x, p.cl.visible ? p.cl.position.y + 1.1 : p.y + 2.75 + Math.min(18, p.carry.length) * .37, p.cl.visible ? p.cl.position.z : p.z).project(cam);
      p.lab.style.opacity = hide || v3.z > 1 || (!p.alive && !p.cl.visible) ? 0 : 1; p.lab.style.transform = `translate(-50%,-100%) translate(${((v3.x * .5 + .5) * vw).toFixed(1)}px,${((-v3.y * .5 + .5) * vh).toFixed(1)}px)`; p.lab.lastChild.style.width = p.cd > 0 && p.kind !== 'bot' ? (1 - p.cd / (p.alive ? 1.5 : 2.4)) * 100 + '%' : '0';
    }
    BM.forEach(m => { const b = bombs.find(q => q.m === m); if (!b) return; const p = b.p, k = 1 - clamp(b.t / 10, 0, 1); b.fl = Math.max(0, (b.fl || 0) - dt * 7); v3.set(p.x, p.y + 3.1, p.z); if (!m.on) m.g.position.copy(v3); m.g.position.lerp(v3, Math.min(1, dt * 16)); m.g.rotation.y += dt * 2; const s = 1 + b.fl * (.12 + k * .2) + k * .15; m.g.scale.setScalar(s); m.bm.emissiveIntensity = b.fl * (1 + k * 2.4); m.pl.intensity = 25 + b.fl * 130; m.on = 1; fx.spark(m.g.position.x + Math.cos(-m.g.rotation.y) * .34 * s, m.g.position.y + 1.02 * s, m.g.position.z + Math.sin(-m.g.rotation.y) * .34 * s); });
    BM.forEach(m => { if (!m.g.visible) m.on = 0; });
    bumpers.forEach(b => { b.k = Math.max(0, b.k - dt * 5); const s = 1 + Math.sin(b.k * 9) * b.k * .16; b.m.scale.set(s, 1 + b.k * .35, s); b.m.rotation.y += dt * .4; b.m.material.emissiveIntensity = .1 + b.k * .9; });
    gb.count = gr.count = gn; mark.count = mn; gb.instanceMatrix.needsUpdate = gr.instanceMatrix.needsUpdate = mark.instanceMatrix.needsUpdate = true; gb.instanceColor.needsUpdate = mark.instanceColor.needsUpdate = true;
    const u = lens.uniforms; u.t.value = t; u.ca.value *= Math.exp(-dt * 7); u.fl.value *= Math.exp(-dt * 9);
  };
  const sim = (rdt, t) => {
    for (const o of [...T]) { o.t -= rdt; if (o.t <= 0 && T.delete(o)) o.f(); }
    rdt = Math.max(rdt, 1e-3); let dt = rdt * G.slow; if (G.stop > 0) { G.stop -= rdt; dt *= G.stopK; } G.t += dt; keys(); bots(dt);
    const n = Math.max(1, Math.ceil(dt / .0168)); for (let i = 0; i < n; i++) { step(dt / n); if (G.ph === 'play') G.mode.step(dt / n); }
    if (G.ph === 'play' && G.mode.time) { const l = Math.max(0, G.mode.time - G.t), c = Math.ceil(l); if (c !== G.lc) { G.lc = c; $('#clock b').textContent = c; $('#clock').className = c <= 5 ? 'hot' : ''; if (c <= 5 && c > 0) sfx('count'); } if (l <= 0) endPlay(.8); } else if (G.lc !== '') { G.lc = ''; $('#clock b').textContent = ''; }
    camStep(rdt, t); draw(dt, t); fx.update(dt, vh * Q.pr); W.update(dt, t, cam);
  };
  /* 느리면 화질을 스스로 낮춘다 */
  let acc = 0, fr = 0, good = 0; const tune = ms => { acc += ms; if (++fr < 50) return; const a = acc / fr; acc = fr = 0; if (a > 24 && Q.pr > Q.min) { Q.pr = Math.max(Q.min, Q.pr * .82); size(); } else if (a > 26 && Q.tilt) { Q.tilt = 0; W.moon.shadow.mapSize.set(1024, 1024); W.moon.shadow.map?.dispose(); W.moon.shadow.map = null; } };
  let pt = 0, T0 = 0; const loop = now => { const ms = Math.min(120, now - (pt || now)); pt = now; T0 += ms / 1000; sim(Math.min(.05, ms / 1000), T0); comp.render(); if (ms > 0 && ms < 120 && !document.hidden) tune(ms); if (!window.__still) requestAnimationFrame(loop); };

  setBots(G.bots); P.forEach((p, i) => { const [x, z] = homeSpot(i); p.x = x; p.z = z; }); G.ph = 'lobby'; W.setHome(hm.value);
  document.fonts?.load('40px "Black Han Sans"', '눈꽃711').then(() => W.setHome(hm.value)).catch(() => {});
  window.__kw = { G, P, W, sim, comp, SHOT, cut, go, C, advance, nextRound, podium, lobby, MODES, fx, lens, scene, ren, cam, size, T, step: n => { for (let i = 0; i < n; i++) { T0 += 1 / 60; sim(1 / 60, T0); } comp.render(); } };
  requestAnimationFrame(t => { loop(t); $('#load').classList.add('bye'); setTimeout(() => $('#load').remove(), 700); });

  /* ───────── 방 열기 ───────── */
  try {
    net = await openHost(H, store.get('code')); if (net.kind === 'peer') {
      store.set('code', net.code); const u = location.origin + location.pathname + location.search + '#' + net.code; const s = await new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; e.onload = () => { const q = qrcode(0, 'M'); q.addData(u); q.make(); ok(q); }; e.onerror = no; document.head.append(e); });
      const n = s.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (s.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; $('#qr').innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="입장 QR 코드"><path d="${d}"/></svg>`; $('#jt').textContent = '휴대폰 카메라로 찍으면 바로 입장'; $('#code').textContent = '방 코드 ' + net.code;
    } else { $('#jt').textContent = '휴대폰에서 이 페이지를 열고 "리모컨"을 고르면 자동으로 연결돼요.'; $('#joinbox').classList.add('noqr'); }
  } catch (e) { console.warn(e); $('#jt').textContent = '휴대폰 연결을 열지 못했어요. 인터넷을 확인한 뒤 새로고침해 주세요. 지금은 키보드와 로봇으로 할 수 있어요.'; $('#joinbox').classList.add('noqr'); }
}
