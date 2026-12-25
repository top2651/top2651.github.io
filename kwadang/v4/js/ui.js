// 화면 위 그래픽: 조각 로고, 물감, 테이프, 흐르는 띠, 순위표
import { CHARS } from './chars.js';
const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, img = i => { const m = el('img'); m.src = `img/${i}.webp`; m.alt = ''; return m; };
let sd = 5; const sr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

/* 물감 튀김: 뾰족하게 뻗은 줄기와 방울을 매번 새로 그린다 */
export const splat = (seed, c1, c2) => {
  sd = seed; const n = 26, P = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = i % 2 ? 58 + sr() * 16 : 88 + Math.pow(sr(), 2) * 104; P.push([200 + Math.cos(a) * r * 1.12, 200 + Math.sin(a) * r * .92, a, r]); }
  let d = `M${P[0][0]} ${P[0][1]}`; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], k = .24; d += `C${p[0] - Math.sin(p[2]) * p[3] * k} ${p[1] + Math.cos(p[2]) * p[3] * k} ${q[0] + Math.sin(q[2]) * q[3] * k} ${q[1] - Math.cos(q[2]) * q[3] * k} ${q[0]} ${q[1]}`; }
  let o = ''; for (let i = 0; i < 16; i++) { const a = sr() * 6.28, r = 135 + sr() * 72, s = 2 + Math.pow(sr(), 2) * 12; o += `<ellipse cx="${200 + Math.cos(a) * r}" cy="${200 + Math.sin(a) * r}" rx="${s * 1.5}" ry="${s}" transform="rotate(${a * 57.3} ${200 + Math.cos(a) * r} ${200 + Math.sin(a) * r})"/>`; }
  const id = 'sp' + seed; return `<svg viewBox="0 0 400 400" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset=".1" stop-color="${c1}"/><stop offset=".9" stop-color="${c2}"/></linearGradient></defs><g fill="url(#${id})"><path d="${d}Z"/>${o}</g></svg>`;
};
const tape = (t, c) => { const e = el('div', 'tape ' + (c || '')), i = el('div'); for (let k = 0; k < 14; k++) i.append(el('span', '', t), el('i')); e.append(i); return e; };
const shards = (host, n = 26, cols = ['#33e6ff', '#ffe02e', '#ffffff', '#b8ff3c', '#ff5fa8']) => { for (let i = 0; i < n; i++) { const e = el('u', 'shard'), a = Math.random() * 6.28, r = 26 + Math.random() * 44; e.style.cssText = `--x:${Math.cos(a) * r}vw;--y:${Math.sin(a) * r * .62}vh;--r:${Math.random() * 720 - 360}deg;--s:${.5 + Math.random() * 1.5};--d:${Math.random() * .12}s;background:${cols[i % cols.length]}`; host.append(e); } };
const FLOW = id => `<svg class="flow" viewBox="0 0 1600 400" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1600" y2="0"><stop offset="0" stop-color="#ffe21f"/><stop offset=".22" stop-color="#8dff3a"/><stop offset=".42" stop-color="#19e6e0"/><stop offset=".62" stop-color="#2f7dff"/><stop offset=".8" stop-color="#8a4dff"/><stop offset="1" stop-color="#ff5fb0"/></linearGradient></defs><path fill="url(#${id})" d="M-40 210C160 70 330 60 560 170S960 330 1180 190 1500 60 1660 150V262C1500 190 1390 210 1220 300S820 420 580 292 180 214 -40 330Z"/><path fill="#fff" opacity=".28" d="M-40 232C160 100 330 96 560 200S960 350 1180 214 1500 92 1660 176V186C1500 110 1380 130 1190 236S820 372 566 226 170 130 -40 262Z"/></svg>`;
const STAR = '<svg class="star" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0C54 36 64 46 100 50 64 54 54 64 50 100 46 64 36 54 0 50 36 46 46 36 50 0Z"/></svg>';
const GIFT = '<svg class="gift" viewBox="0 0 120 110" aria-hidden="true"><defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff7fa6"/><stop offset="1" stop-color="#e3194f"/></linearGradient></defs><g transform="rotate(-10 60 55)"><rect x="14" y="40" width="92" height="62" rx="15" fill="url(#gg)"/><rect x="7" y="26" width="106" height="28" rx="13" fill="#ff94b5"/><path d="M60 26C36-6 14 12 26 22 34 29 50 28 60 26 84-6 106 12 94 22 86 29 70 28 60 26Z" fill="none" stroke="#ffd93b" stroke-width="9" stroke-linejoin="round"/><path d="M60 36c3 15 8 20 23 23-15 3-20 8-23 23-3-15-8-20-23-23 15-3 20-8 23-23Z" fill="#ffe14a"/></g></svg>';

export function mount(app) {
  app.innerHTML = `<canvas id="cv"></canvas><div id="labels"></div><div id="pops"></div>
  <div id="hud" hidden><div id="bar"><ol class="L"></ol><div id="clock"><b></b></div><ol class="R"></ol></div><div id="feed"></div></div>
  <div id="card" hidden></div><div id="count"></div>
  <section id="lobby"><div class="col">
    <h1 class="logo" aria-label="꽈당! 크리스마스"><span class="s1"><b>꽈당!</b></span><span class="s2"><b>크리스마스</b></span>${STAR}</h1>
    <div id="joinbox"><div id="qr"></div><div><p id="jt">휴대폰 연결을 준비하고 있어요…</p><p id="code"></p></div></div>
    <form id="hform"><label for="home">우리 집</label><input id="home" placeholder="예: 행복마을 101동 203호" autocomplete="off"><button>짓기</button><p><span id="hs">단지 이름과 동·호수를 넣으면 실제 동 배치로 바뀌어요</span> <button type="button" id="hf" hidden>좌우 반대</button></p></form>
    <div class="set"><span>경기</span><button id="r3">3판</button><button id="r5">5판</button><button id="r10">전 종목</button><span>벌칙</span><button id="pnb">있음</button></div>
    <button id="start" class="gold">${GIFT}<b>게임 시작</b></button>
  </div>
  <div class="foot"><ol id="cards"></ol><p class="keys"><span>로봇</span><button id="bm" aria-label="로봇 빼기">−</button><b id="bn">3</b><button id="bp" aria-label="로봇 추가">+</button><span>키보드로 참가</span><button id="k1">방향키 + Enter</button><button id="k2">WASD + Space</button></p></div></section>
  <section id="result" hidden>${FLOW('fg1')}<div class="win"><small></small><h2></h2>${STAR}</div><ol></ol><button id="next" class="gold"><b>다음 경기</b></button></section>
  <section id="final" hidden>${FLOW('fg2')}<div class="win"><small>오늘의 우승</small><h2></h2>${STAR}</div><div id="pen" hidden><p></p><strong></strong></div><button id="again" class="gold"><b>한 번 더</b></button></section>
  <div id="tools"><button id="snd">소리 끄기</button><button id="fs">전체 화면</button></div>
  <div id="load"><div><b>단지에 눈을 쌓는 중</b><i></i></div></div>`;
  $('#joinbox').append(tape('폰으로 찍고 바로 입장'));
}
export const show = w => { $('#lobby').hidden = w !== 'lobby'; $('#result').hidden = $('#final').hidden = true; $('#hud').hidden = true; $('#card').hidden = true; document.body.classList.toggle('ing', w !== 'lobby'); $('#clock').className = ''; };
export const label = (n, c) => { const l = el('div', 'lab'); l.style.setProperty('--c', c); l.append(el('b', '', n), el('i')); $('#labels').append(l); return l; }, rename = (l, n) => { l.firstChild.textContent = n; };
export const cards = (P, bots) => { $('#bn').textContent = P.filter(p => p.kind === 'bot').length; $('#cards').replaceChildren(...Array.from({ length: 8 }, (_, i) => { const p = P[i], li = el('li', p ? p.kind : 'no'); if (p) { li.style.setProperty('--c', CHARS[p.ch].c); li.append(img(p.ch), el('b', '', p.name)); if (p.kind === 'bot') li.append(el('small', '', '로봇')); } else li.append(el('b', '', '빈자리')); return li; })); };
export const qr = (s, code) => { const n = s.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (s.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; $('#qr').innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="입장 QR 코드"><path d="${d}"/></svg>`; $('#jt').textContent = '휴대폰이 조이스틱이 돼요. 카메라로 QR을 찍으세요'; $('#code').replaceChildren(el('small', '', '방 코드'), el('b', '', code)); }, noqr = t => { $('#jt').textContent = t; $('#joinbox').classList.add('noqr'); };

export const pop = (t, x, y, c, big) => { const e = el('b', 'pop' + (big ? ' big' : ''), t); e.dataset.t = t; e.style.cssText = `left:${x}px;top:${y}px;--c:${c};--r:${Math.random() * 16 - 8}deg`; $('#pops').append(e); setTimeout(() => e.remove(), big ? 950 : 750); while ($('#pops').children.length > 16) $('#pops').firstChild.remove(); };
export const feed = (a, b, c) => { const e = el('p'); e.style.setProperty('--c', c); if (a) e.append(el('b', '', a), el('i')); e.append(el('b', '', b), el('span', '', a ? '꽈당!' : '혼자 꽈당!')); $('#feed').prepend(e); while ($('#feed').children.length > 3) $('#feed').lastChild.remove(); setTimeout(() => e.remove(), 3000); };
export const hud = (P, M) => { $('#hud').hidden = false; const L = $('#bar .L'), Rr = $('#bar .R'), h = Math.ceil(P.length / 2), top = M?.chip ? Math.max(...P.map(p => parseFloat(M.chip(p)) || 0)) : -1, mk = p => { const li = el('li', p.alive ? '' : 'dead'); li.style.setProperty('--c', CHARS[p.ch].c); const v = el('span'); v.append(img(p.ch)); li.append(v, el('b', '', p.name)); if (M?.chip) { const s = M.chip(p); li.append(el('strong', '', s)); if (top > 0 && parseFloat(s) === top) li.classList.add('top'); } return li; }; L.replaceChildren(...P.slice(0, h).map(mk)); Rr.replaceChildren(...P.slice(h).map(mk)); };
export const clock = c => { $('#clock b').textContent = c; $('#clock').className = c === '' ? '' : 'on' + (c <= 5 ? ' hot' : ''); };
export const banner = s => { const c = $('#count'); c.className = ''; void c.offsetWidth; c.replaceChildren(); if (s.length > 2) { c.append(el('div', 'slash')); } const b = el('b', '', s); b.dataset.t = s; c.append(b); if (s === '출발!') shards(c, 18); c.className = s.length > 2 ? 'wide' : 'num'; };

export const card = (M, no, all) => {
  const c = $('#card'); c.hidden = false; c.className = ''; c.replaceChildren(); c.style.setProperty('--k', M.c); const g = el('div', 'ghost'); for (let i = 0; i < 3; i++) g.append(el('b', '', M.n)); const bg = el('div', 'bg'); bg.append(g, el('i', 'st a'), el('i', 'st b'), el('i', 'st c')); const art = el('div', 'art'); art.innerHTML = splat(no * 7 + 3, '#1fe4ff', '#b9ff2f'); const im = el('img'); im.src = `img/m-${M.id}.webp`; im.alt = ''; art.append(im);
  const tx = el('div', 'tx'), h = el('h2'); [...M.n].forEach((x, i) => { const k = el('i', x === ' ' ? 'sp' : '', x); k.dataset.t = x; k.style.setProperty('--i', i); h.append(k); }); tx.append(el('span', 'no', `${no} / ${all} 경기`), h, el('p', '', M.r), el('small', '', M.tip)); c.append(bg, tape(M.n, 't1'), art, tape('조심! 미끄러움', 't2'), tx); void c.offsetWidth; c.className = 'in';
}, cardOut = () => { const c = $('#card'); c.className = 'in out'; setTimeout(() => { if (c.classList.contains('out')) c.hidden = true; }, 480); };

export const result = (w, s, last, M) => {
  const r = $('#result'), h = r.querySelector('h2'); r.hidden = false; h.textContent = h.dataset.t = w + ' 승리!'; h.style.setProperty('--n', Math.max(5, h.textContent.length)); r.querySelector('small').textContent = M.n; const mx = Math.max(1, ...s.map(p => p.score));
  r.querySelector('ol').replaceChildren(...s.map((p, i) => { const li = el('li', i ? '' : 'one'); li.style.cssText = `--c:${CHARS[p.ch].c};--i:${i}`; const v = el('span', 'pf'); v.append(img(p.ch)); const b = el('div', 'gauge'), f = el('i'), g = el('u'); f.style.width = p.was / mx * 100 + '%'; g.style.width = p.add / mx * 100 + '%'; b.append(f, g); li.append(el('em', '', p.rk + 1), v, el('b', '', p.name), b, el('span', 'add', p.add ? '+' + p.add : ''), el('strong', '', p.score)); return li; })); $('#next b').textContent = last ? '시상식 보기' : '다음 경기'; r.querySelectorAll('.shard').forEach(e => e.remove()); shards(r, 30); re(r);
}, re = r => { r.classList.remove('go'); void r.offsetWidth; r.classList.add('go'); };
export const final = w => { const r = $('#final'), h = r.querySelector('h2'); $('#pen').hidden = true; r.hidden = false; h.textContent = h.dataset.t = w; h.style.setProperty('--n', Math.max(4, w.length)); r.querySelectorAll('.shard').forEach(e => e.remove()); shards(r, 40); re(r); }, finalShown = () => !$('#final').hidden;
export const pen = n => { $('#pen').hidden = false; $('#pen p').textContent = n + '의 벌칙'; $('#pen strong').className = ''; }, penRoll = (t, end) => { $('#pen strong').textContent = t; $('#pen strong').className = end ? 'on' : ''; };
