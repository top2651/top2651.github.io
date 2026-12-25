// 단지 걸어다니기: 삼인칭 카메라, 부딪힘, 발자국, 작은 지도
import * as THREE from 'three';
import { makeWalker, CHARS } from './chars.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), CELL = 9;

export function makeWalk({ W, scene, cam, post, P, down, sfx, vib, proj, store, $ }) {
  const S = { on: false }, who = new Map(), v = new THREE.Vector3(); let grid = null, D = null, solo = null, hist = 0;
  const cy = { yaw: 0, pit: .2, d: 5.4, gy: 0, gp: .2, gd: 5.4, cd: 5.4, free: 9, x: 0, y: 0, z: 0 };

  /* 발자국: 지나간 자리에 눌린 눈 */
  const FN = 420, foot = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1d2a52', transparent: true, opacity: .34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), FN); foot.count = 0; foot.frustumCulled = false; foot.visible = false; scene.add(foot); let fi = 0; const mx = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const print = (x, z, yaw, k) => { mx.compose(v.set(x, .085, z), qt.setFromAxisAngle(up, yaw), new THREE.Vector3(.085 * k, 1, .145 * k)); foot.setMatrixAt(fi, mx); fi = (fi + 1) % FN; foot.count = Math.max(foot.count, fi || FN); foot.instanceMatrix.needsUpdate = true; };

  /* 부딪힘: 건물·화단·차는 돌아간 네모, 나무·가로등은 동그라미 */
  const build = tt => { grid = new Map(); const add = (o, r) => { for (let i = Math.floor((o.x - r) / CELL); i <= Math.floor((o.x + r) / CELL); i++) for (let j = Math.floor((o.z - r) / CELL); j <= Math.floor((o.z + r) / CELL); j++) { const k = i * 4096 + j; (grid.get(k) || grid.set(k, []).get(k)).push(o); } }; for (const o of tt.solids) { o.c = Math.cos(o.r); o.s = Math.sin(o.r); add(o, Math.hypot(o.hx, o.hz) + 1); } for (const [x, z, r] of tt.circles) add({ x, z, rad: r }, r + 1); };
  const near = (x, z) => grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || [];
  const hit = (p, R) => { let c = 0; for (let k = 0; k < 2; k++) for (const o of near(p.x, p.z)) { const dx = p.x - o.x, dz = p.z - o.z; if (o.rad) { const d = Math.hypot(dx, dz) || .01, m = o.rad + R; if (d < m) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; c = 1; } continue; } if (o.h && p.y > o.h) continue; const a = dx * o.c - dz * o.s, b = dx * o.s + dz * o.c, qx = clamp(a, -o.hx, o.hx), qz = clamp(b, -o.hz, o.hz); let ex = a - qx, ez = b - qz, d = Math.hypot(ex, ez), nx, nz, pen; if (d > R) continue; if (d > 1e-4) { nx = ex / d; nz = ez / d; pen = R - d; } else { const px = o.hx - Math.abs(a), pz = o.hz - Math.abs(b); if (px < pz) { nx = Math.sign(a) || 1; nz = 0; pen = px + R; } else { nx = 0; nz = Math.sign(b) || 1; pen = pz + R; } } const wx = nx * o.c + nz * o.s, wz = -nx * o.s + nz * o.c; p.x += wx * pen; p.z += wz * pen; const vn = p.vx * wx + p.vz * wz; if (vn < 0) { p.vx -= wx * vn; p.vz -= wz * vn; } c = 1; } return c; };
  const wall = (x, z, y = 9) => { for (const o of near(x, z)) { if (o.rad) { if (Math.hypot(x - o.x, z - o.z) < (o.rad > 3 ? 5 : o.rad > .9 ? o.rad + .45 : o.rad + .1)) return true; continue; } if (o.h && y > o.h + .3) continue; const dx = x - o.x, dz = z - o.z; if (Math.abs(dx * o.c - dz * o.s) < o.hx + .25 && Math.abs(dx * o.s + dz * o.c) < o.hz + .25) return true; } return false; };

  /* 발밑 그림자: 달빛 쪽으로 길게 */
  const bt = (() => { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(8,10,34,.72)'); q.addColorStop(.5, 'rgba(8,10,34,.42)'); q.addColorStop(1, 'rgba(8,10,34,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), bg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), bm = new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const spawn = (key, ch, x, z) => { const r = makeWalker(ch); r.root.traverse(o => { o.castShadow = false; }); r.sh = new THREE.Mesh(bg, bm); scene.add(r.sh); scene.add(r.root); const w = { r, x, z, y: 0, vx: 0, vz: 0, vy: 0, yaw: Math.PI, air: 0, b: 0, ph: 0, ai: { t: 0, x, z } }; who.set(key, w); return w; }, gone = key => { const w = who.get(key); if (w) { scene.remove(w.r.root, w.r.sh); who.delete(key); } };
  const chOf = p => { if (p.kind !== 'bot' || lead() || p.ch !== solo?.ch) return p.ch; const u = new Set(P.map(q => q.ch)); for (let i = 0; i < 8; i++) if (!u.has(i)) return i; return p.ch; };
  const lead = () => P.find(p => p.kind === 'phone' && p.id) || P.find(p => p.kind === 'key') || null;

  // 셰이더를 미리 만들 때 여덟 캐릭터를 잠깐 세워 둔다
  const all = () => { const L = CHARS.map((_, i) => { const r = makeWalker(i); r.root.position.set(i, 0, 0); scene.add(r.root); return r.root; }); foot.visible = true; foot.count = 1; return () => { L.forEach(o => scene.remove(o)); foot.visible = false; }; };
  const on = (T, tt, at) => {
    D = tt; if (S.tt !== tt) { build(tt); S.tt = tt; mini(); } S.on = true; S.sx = 1e9; foot.count = fi = 0; foot.visible = true; const [x, z] = at || tt.start; if (!solo) solo = { kind: 'solo', ch: +(store.get('wch') || 2) }; for (const k of [...who.keys()]) gone(k); let i = 0; const L = lead(); if (!L) spawn(solo, solo.ch, x, z);
    for (const p of P) { if (p.kind === 'bot' && i > 6) continue; const a = p.kind === 'bot' ? -.25 + i++ * .32 : i++ * 2.4, r = p === L ? 0 : p.kind === 'bot' ? 4 + i * .5 : 1.6 + i * .25; spawn(p, chOf(p), x + Math.cos(a) * r, z + Math.sin(a) * r).b = p.b; } Object.assign(cy, { gy: 0, yaw: 0, gp: .16, pit: .16, gd: 5.2, d: 5.2, cd: 5.2, free: 9, x, y: 1.2, z }); S.t = 0;
  };
  const off = () => { S.on = false; foot.visible = false; for (const k of [...who.keys()]) gone(k); };

  /* 작은 지도 */
  const mc = () => $('#mini'), mini = () => {}; const drawMini = me => {
    const c = mc(), g = c.getContext('2d'), n = c.width, R = 62, m = D.map, k = m.cv.width / m.span; g.save(); g.clearRect(0, 0, n, n); g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 5, 0, 7); g.clip(); g.fillStyle = '#28324f'; g.fillRect(0, 0, n, n); const sx = (me.x - R - m.ox) * k + m.cv.width / 2, sy = (me.z - R - m.oz) * k + m.cv.height / 2; g.filter = 'brightness(1.25) saturate(.8)'; g.drawImage(m.cv, sx, sy, R * 2 * k, R * 2 * k, 0, 0, n, n); g.filter = 'none';
    const to = (x, z) => [(x - me.x + R) / (R * 2) * n, (z - me.z + R) / (R * 2) * n]; g.textAlign = 'center'; g.font = '700 17px "Malgun Gothic",sans-serif'; for (const b of D.town.list) if (b.own && b.n && Math.hypot(b.wx - me.x, b.wz - me.z) < R + 20) { const [x, y] = to(b.wx, b.wz); g.save(); g.translate(x, y); g.rotate(-b.r); const s = n / (R * 2); g.fillStyle = b.me ? '#ffe02e' : '#e9edf8'; g.fillRect(-b.L / 2 * s, -b.D / 2 * s, b.L * s, b.D * s); g.restore(); g.fillStyle = '#141230'; g.fillText(b.n, x, y + 6); }
    for (const [p, w] of who) if (w !== me) { const [x, y] = to(w.x, w.z); g.fillStyle = CHARS[p.ch].c; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
    g.translate(n / 2, n / 2); g.rotate(-me.yaw + Math.PI); g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fillStyle = '#ff3b4a'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore(); g.strokeStyle = '#0c0b16'; g.lineWidth = 8; g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 5, 0, 7); g.stroke();
  };
  const place = me => { let b = null, bd = 9e9; for (const o of D.town.list) if (o.own && (o.n || o.nm)) { const dx = me.x - o.wx, dz = me.z - o.wz, c = Math.cos(o.r), s = Math.sin(o.r), a = Math.abs(dx * c - dz * s) - o.L / 2, e = Math.abs(dx * s + dz * c) - o.D / 2, d = Math.hypot(Math.max(a, 0), Math.max(e, 0)); if (d < bd) { bd = d; b = { o, f: dx * s + dz * c > 0 }; } } if (D.inYard(me.x, me.z) && Math.hypot(me.x, me.z) < 20) return '우리 집 마당'; if (!b || bd > 16) return '단지 길'; const dr = (b.o.doors || []).some(q => q[1] > 0 === b.f); return b.o.me ? (dr ? '우리 동 현관 앞' : '우리 동 뒤') : b.o.n ? b.o.n + '동 ' + (dr ? '현관 앞' : '베란다 쪽') : b.o.nm + ' 앞'; };

  const step = (dt, t) => {
    S.t += dt; const L = lead(), key = L || solo; if (L && who.has(solo)) gone(solo); if (!L && !who.has(solo)) { const a = [...who.values()][0]; spawn(solo, solo.ch, a ? a.x : D.start[0], a ? a.z : D.start[1]); }
    for (const p of P) if (!who.has(p) && p.kind !== 'bot') { const a = who.get(key) || [...who.values()][0]; spawn(p, p.ch, a ? a.x + 1.4 : D.start[0], a ? a.z + .6 : D.start[1]).b = p.b; } for (const p of [...who.keys()]) if (p !== solo && !P.includes(p)) gone(p); for (const [p, w] of who) if (chOf(p) !== w.r.i) { const { x, z, yaw } = w; gone(p); spawn(p, chOf(p), x, z).yaw = yaw; }
    const me = who.get(key), cs = Math.cos(cy.yaw), sn = Math.sin(cy.yaw); let gx = 0, gz = 0;
    for (const [p, w] of who) {
      let ix = 0, iz = 0, run = 0, jump = 0, world = 0;
      if (p.kind === 'solo' || p.kind === 'key') { const o = p.kind === 'solo' ? ['KeyD', 'KeyA', 'KeyS', 'KeyW'] : p.name === 'WASD' ? ['KeyD', 'KeyA', 'KeyS', 'KeyW'] : ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']; ix = down.has(o[0]) - down.has(o[1]); iz = down.has(o[2]) - down.has(o[3]); if (p.kind === 'solo') { ix = clamp(ix + down.has('ArrowRight') - down.has('ArrowLeft'), -1, 1); iz = clamp(iz + down.has('ArrowDown') - down.has('ArrowUp'), -1, 1); } if (p.kind === 'solo' && S.stick) { ix = clamp(ix + S.stick[0], -1, 1); iz = clamp(iz + S.stick[1], -1, 1); } run = Math.hypot(...(S.stick || [0, 0])) > .93 || down.has('ShiftLeft') || down.has('ShiftRight') ? 1 : 0; jump = S.hop || down.has(p.name === '방향키' ? 'Enter' : 'Space'); }
      else if (p.kind === 'phone') { ix = p.ix || 0; iz = p.iz || 0; run = Math.hypot(ix, iz) > .86 ? 1 : 0; if (p.b !== w.b) { w.b = p.b; jump = 1; } }
      else { world = 1; const a = w.ai; a.t -= dt; const dx = a.x - w.x, dz = a.z - w.z, d = Math.hypot(dx, dz); if (a.t < 0 || d < .8) { a.t = 6 + Math.random() * 9; a.rest = Math.random() < .3 ? 1.5 + Math.random() * 3 : 0; const c = me || w, q = D.walkTo(c.x, c.z, 26, 5); a.x = q[0]; a.z = q[1]; } a.rest = (a.rest || 0) - dt; if (a.rest < 0 && d > .8) { ix = dx / d; iz = dz / d; if (w.stuck > .7) { a.t = 0; w.stuck = 0; } } if (me && Math.hypot(me.x - w.x, me.z - w.z) > 46) { const q = D.walkTo(me.x, me.z, 24); w.x = q[0]; w.z = q[1]; } }
      let m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; m = 1; } const sp = world ? 1.7 : run ? 6.6 : 3.3, tx = (world ? ix : ix * cs + iz * sn) * sp, tz = (world ? iz : -ix * sn + iz * cs) * sp, k = 1 - Math.exp(-dt * (w.air ? 2.5 : m > .1 ? 9 : 12)); w.vx += (tx - w.vx) * k; w.vz += (tz - w.vz) * k;
      if (jump && !w.air && w.y <= 0) { w.vy = 7.4; w.air = 1; sfx('jump'); w.r.bump(-.6); } if (w.air) { w.vy -= 21 * dt; w.y += w.vy * dt; if (w.y <= 0) { w.y = 0; w.air = 0; w.vy = 0; w.r.bump(.8); S.fx?.snow(w.x, w.z, 14, 3); sfx('step', 1); if (p.kind === 'phone') vib(p, 20); } }
      const ox = w.x, oz = w.z; w.x += w.vx * dt; w.z += w.vz * dt; hit(w, .36); w.x = clamp(w.x, -300, 260); w.z = clamp(w.z, -200, 380); const v0 = Math.hypot(w.x - ox, w.z - oz) / Math.max(dt, 1e-4); w.stuck = m > .3 && v0 < .3 ? (w.stuck || 0) + dt : 0; if (m > .12) { const d = wrap(Math.atan2(tx, tz) - w.yaw); w.yaw += d * (1 - Math.exp(-dt * 11)); }
      w.r.root.position.set(w.x, .06 + w.y, w.z); { const q = 1 / (1 + w.y * .8); w.r.sh.position.set(w.x + W.sun.x * .34, .092, w.z + W.sun.z * .34); w.r.sh.rotation.y = Math.atan2(W.sun.x, W.sun.z); w.r.sh.scale.set(.95 * q, 1, 1.75 * q); } w.r.root.rotation.y = w.yaw; w.r.update(dt, t, { sp: Math.min(v0, 7), air: w.air, step: s => { const c = Math.cos(w.yaw), n = Math.sin(w.yaw); print(w.x + c * .15 * s, w.z - n * .15 * s, w.yaw, 1); if (D.inYard(w.x, w.z)) W.trails.stamp(w.x + c * .15 * s, w.z - n * .15 * s, .22); const near = me ? Math.hypot(me.x - w.x, me.z - w.z) : 0; if (near < 9) sfx('step', w === me ? .55 : .2); if (v0 > 5) S.fx?.snow(w.x, w.z, 2, 1.4); } });
    }
    const A = [...who.values()]; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d < .8 && Math.abs(a.y - b.y) < 1) { const q = (.8 - d) / 2; a.x -= dx / d * q; a.z -= dz / d * q; b.x += dx / d * q; b.z += dz / d * q; } }
    for (const [p, w] of who) if (me && w !== me && p.kind !== 'bot' && Math.hypot(w.x - me.x, w.z - me.z) > 26) { w.x = me.x + 1.3; w.z = me.z + .8; S.fx?.snow(w.x, w.z, 30, 5); }

    if (Math.hypot(me.x - (S.sx ?? 1e9), me.z - (S.sz ?? 1e9)) > 17) { S.sx = me.x; S.sz = me.z; W.nearShadow(me.x, me.z); }

    S.hop = 0;
    /* 카메라 */
    cy.free += dt; const mv = Math.hypot(me.vx, me.vz); if (cy.free > 1.4 && mv > .8) { const d = wrap(me.yaw + Math.PI - cy.gy); if (Math.abs(d) < 2.5) cy.gy += d * dt * .85 * Math.min(1, mv / 3.3); cy.gp += (.16 - cy.gp) * dt * .5; }
    if (S.t < 2.6 && cy.free > 2) cy.gd = 5.2; const q = 1 - Math.exp(-dt * 11); cy.yaw += wrap(cy.gy - cy.yaw) * q; cy.pit += (cy.gp - cy.pit) * q; cy.d += (cy.gd - cy.d) * q; const f = 1 - Math.exp(-dt * 13); cy.x += (me.x - cy.x) * f; cy.z += (me.z - cy.z) * f; cy.y += (1.28 + me.y * .55 - cy.y) * (1 - Math.exp(-dt * 8));
    const cp = Math.cos(cy.pit), dx = Math.sin(cy.yaw) * cp, dy = Math.sin(cy.pit), dz = Math.cos(cy.yaw) * cp; let free = cy.d; for (let s = .5; s <= cy.d; s += .22) if (wall(cy.x + dx * s, cy.z + dz * s, cy.y + dy * s)) { free = Math.max(1.1, s - .35); break; } cy.cd += (free - cy.cd) * (free < cy.cd ? 1 - Math.exp(-dt * 26) : 1 - Math.exp(-dt * 3)); const y = Math.max(.35, cy.y + dy * cy.cd);
    cam.position.set(cy.x + dx * cy.cd, y, cy.z + dz * cy.cd); cam.fov = 56 + Math.min(6, mv) * .9; cam.clearViewOffset(); cam.lookAt(cy.x, cy.y + .12, cy.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.focus = Math.max(3, cy.cd + 1); post.aperture = 0; me.r.root.visible = cy.cd > 1.3;
    for (const [p, w] of who) if (p.lab) { const [x, y, z] = proj(w.x, w.y + 1.86, w.z); p.lab.style.opacity = z > 1 || Math.hypot(w.x - cam.position.x, w.z - cam.position.z) > 34 ? 0 : 1; p.lab.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(.8)`; p.lab.lastChild.style.width = '0'; }
    for (const [p, w] of who) if (w !== me) w.r.root.visible = w.r.sh.visible = Math.hypot(w.x - cam.position.x, w.z - cam.position.z) > 1.9;
    if ((hist -= dt) < 0) { hist = .1; drawMini(me); const n = place(me); if (n !== S.pn) { S.pn = n; const e = $('#wp'); e.textContent = n; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); } }
  };
  const look = (dx, dy) => { cy.free = 0; cy.gy -= dx * 2.7; cy.gp = clamp(cy.gp + dy * 1.7, -.22, 1.25); }, zoom = k => { cy.gd = clamp(cy.gd * k, 2.6, 16); }, setCh = c => { solo.ch = c; store.set('wch', c); };
  return Object.assign(S, { all, start: on, stop: off, step, look, zoom, setCh, who, cy, get ch() { return solo?.ch ?? 2; }, me: () => who.get(lead() || solo), hasLead: () => !!lead() });
}
