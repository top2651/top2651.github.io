// 휴대폰 = 리모컨. 조이스틱 하나, 돌진 버튼 하나.
import { openPhone, inClaude } from './net.js';
const $ = s => document.querySelector(s), store = { get: k => { try { return localStorage.getItem('kw_' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('kw_' + k, v); } catch {} } };
const NAMES = ['산타', '루돌프', '눈사람', '진저쿠키', '펭귄', '요정', '북극곰', '토끼'], COL = ['#ff3b4a', '#ff8a1f', '#38b6ff', '#ffc91f', '#4b5dff', '#23cf6b', '#17cfc4', '#ff6fbd'];

export function startPhone(code) {
  document.body.className = 'phone';
  let ch = +(store.get('ch') ?? Math.random() * 8 | 0) % 8, net = null, joined = false, me = null, taken = [], st = {};
  const pid = store.get('pid') || Math.random().toString(36).slice(2, 10); store.set('pid', pid);
  $('#app').innerHTML = `
  <section id="join">
    <h1 class="logo" aria-label="꽈당! 크리스마스"><span class="s1"><b>꽈당!</b></span><span class="s2"><b>크리스마스</b></span></h1>
    <div class="cards">${NAMES.map((n, i) => `<button type="button" data-c="${i}" style="--c:${COL[i]}" aria-label="${n}"><img src="img/${i}.webp" alt=""><b>${n}</b></button>`).join('')}</div>
    <form id="jf"><label for="nm">이름</label><input id="nm" maxlength="6" autocomplete="off" placeholder="예: 엄마" enterkeyhint="go">
      ${inClaude ? '' : '<label for="cd">화면에 보이는 방 코드</label><input id="cd" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="4글자">'}
      <button id="go" class="gold"><b>입장하기</b></button></form><p id="jm" role="status"></p>
  </section>
  <section id="pad" hidden>
    <header><img id="pf" alt=""><div><b id="pn"></b><span id="ps"></span></div><strong id="pt"></strong></header>
    <div id="stick" aria-label="조이스틱"><i></i><em></em></div>
    <button id="dash" type="button"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle id="ring" cx="50" cy="50" r="46" pathLength="100"/></svg><b>돌진!</b></button>
    <button id="lead" type="button" class="gold" hidden><b>게임 시작</b></button>
    <div id="msg" hidden></div>
  </section>`;
  $('#nm').value = store.get('nm') || ''; if ($('#cd')) $('#cd').value = code || '';
  const pick = i => { ch = i; document.querySelectorAll('.cards button').forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); }); document.documentElement.style.setProperty('--me', COL[i]); };
  document.querySelectorAll('.cards button').forEach(b => b.onclick = () => pick(+b.dataset.c)); pick(ch);
  const vib = p => { try { navigator.vibrate?.(p); } catch {} };

  /* 연결 */
  const hi = () => net?.send({ t: 'hi', pid, n: $('#nm').value.trim() || NAMES[ch], c: ch });
  const note = s => { const m = $('#msg'); m.hidden = !s; m.textContent = s || ''; };
  const say = s => { $('#jm').textContent = s; if (joined) note(s); };
  const H = {
    onOpen() { say(''); hi(); },
    onMsg(m) {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'you') { me = m; joined = true; ch = m.c; pick(ch); $('#join').hidden = true; $('#pad').hidden = false; $('#pf').src = `img/${m.c}.webp`; $('#pn').textContent = m.n; note(''); }
      else if (m.t === 'full') say('자리가 꽉 찼어요. 8명까지 할 수 있어요.');
      else if (m.t === 'v') vib(m.p);
      else if (m.t === 's') show(m);
    },
    onClose(w) { say({ nohost: '방을 찾고 있어요. 큰 화면의 방 코드가 맞는지 확인해 주세요.', slow: '연결이 느려요. 다시 시도하고 있어요. 같은 와이파이에 있으면 더 잘 돼요.', lost: '연결이 끊겨서 다시 잇고 있어요…', net: '인터넷 연결을 확인해 주세요. 다시 시도할게요.' }[w] || '다시 연결하고 있어요…'); }
  };
  $('#jf').onsubmit = async e => {
    e.preventDefault(); const c = ($('#cd')?.value || code || '').trim().toUpperCase();
    if (!inClaude && !/^[A-Z]{4}$/.test(c)) { say('방 코드 4글자를 넣어 주세요.'); return; }
    store.set('nm', $('#nm').value.trim()); store.set('ch', ch); document.activeElement?.blur(); vib(20); wakeLock();
    try { const p = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); p?.catch(() => {}); } catch {}
    if (net?.open && net.c === c) { hi(); return; }
    net?.close(); say('연결하고 있어요…');
    try { net = await openPhone(c, H); net.c = c; } catch { say('연결할 수 없어요. 인터넷을 확인하고 다시 눌러 주세요.'); }
  };
  let wl; async function wakeLock() { try { wl = await navigator.wakeLock?.request('screen'); } catch {} }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && joined) { wakeLock(); net?.retry(); } else { jx = jy = 0; push(true); } });

  /* 상태 표시 */
  function show(m) {
    const was = st; st = m; $('#ps').textContent = m.s || ''; $('#pt').textContent = m.k || '';
    $('#pad').dataset.ph = m.ph; $('#pad').dataset.m = m.m || ''; $('#dash b').textContent = m.b || '돌진!'; $('#lead').hidden = !m.l; $('#lead b').textContent = m.l || '';
    if (was.ph !== m.ph && m.ph === 'play') vib([40, 40, 90]);
  }

  /* 조이스틱: 손가락을 댄 곳이 중심이 된다 */
  let jx = 0, jy = 0, jid = null, cx = 0, cy = 0, b = 0, last = '', sentAt = 0, cd = 0;
  const S = $('#stick'), base = $('#stick i'), knob = $('#stick em');
  const push = force => { const m = { t: 'i', x: +jx.toFixed(2), y: +jy.toFixed(2), b }, k = m.x + ',' + m.y + ',' + b, n = performance.now(); if (!force && (k === last || n - sentAt < 24)) return; last = k; sentAt = n; net?.send(m); };
  const place = () => { base.style.transform = `translate(${cx}px,${cy}px)`; const r = 58; knob.style.transform = `translate(${cx + jx * r}px,${cy + jy * r}px)`; };
  const rest = () => { const q = S.getBoundingClientRect(); cx = q.width / 2; cy = q.height / 2; jx = jy = 0; place(); };
  const mv = e => { const q = S.getBoundingClientRect(); let dx = e.clientX - q.left - cx, dy = e.clientY - q.top - cy; const d = Math.hypot(dx, dy), r = 58; if (d > r * 1.35) { cx += dx * (1 - r * 1.35 / d); cy += dy * (1 - r * 1.35 / d); dx *= r * 1.35 / d; dy *= r * 1.35 / d; } const k = Math.min(1, Math.hypot(dx, dy) / r), a = Math.atan2(dy, dx), v = k < .14 ? 0 : k; jx = Math.cos(a) * v; jy = Math.sin(a) * v; place(); push(); };
  S.addEventListener('pointerdown', e => { if (jid !== null) return; jid = e.pointerId; S.setPointerCapture(jid); const q = S.getBoundingClientRect(); cx = e.clientX - q.left; cy = e.clientY - q.top; S.classList.add('on'); mv(e); });
  S.addEventListener('pointermove', e => { if (e.pointerId === jid) mv(e); });
  const up = e => { if (e.pointerId !== jid) return; jid = null; S.classList.remove('on'); rest(); push(true); };
  S.addEventListener('pointerup', up); S.addEventListener('pointercancel', up); addEventListener('resize', () => setTimeout(rest, 80)); new ResizeObserver(() => jid === null && rest()).observe(S);
  setInterval(() => push(), 33); setInterval(() => joined && push(true), 1000);
  const D = $('#dash'), ring = $('#ring');
  D.addEventListener('pointerdown', e => { e.preventDefault(); b = (b + 1) % 1000; push(true); D.classList.add('dn'); if (cd <= 0) { cd = st.c || 1.5; vib(st.m === 'mash' ? 10 : 25); } });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) D.addEventListener(n, () => D.classList.remove('dn'));
  let pt = performance.now(); (function f(n) { const dt = (n - pt) / 1000; pt = n; if (cd > 0) { cd -= dt; if (cd <= 0) { D.classList.add('rdy'); setTimeout(() => D.classList.remove('rdy'), 200); } } ring.style.strokeDashoffset = 100 * Math.max(0, cd) / (st.c || 1.5); requestAnimationFrame(f); })(pt);
  $('#lead').onclick = () => { vib(30); net?.send({ t: 'go' }); };
  document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
}
