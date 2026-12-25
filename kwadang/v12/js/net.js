// 연결 담당. 두 가지 길을 같은 모양으로 감싼다.
//  - peer: 공개 웹 주소에서 열렸을 때. PeerJS(WebRTC)로 휴대폰과 직접 연결, 로그인 필요 없음
//  - room: Claude 아티팩트 안에서 열렸을 때. 같은 아티팩트를 볼 수 있는 사람끼리 연결
// 호스트: {onJoin(id), onMsg(id, m), onLeave(id), send(id, m), all(m)}
// 휴대폰: {onOpen(), onMsg(m), onClose(), send(m)}

const PREFIX = 'kwadang-xmas-';
const q = new URLSearchParams(location.search);
export const inClaude = /claude|anthropic/i.test(location.hostname) || !!window.claude?.use;

const peerOpts = () => {
  const o = { debug: 1 };
  const local = q.get('peer');            // 로컬 테스트용 ?peer=9000
  if (local) Object.assign(o, { host: location.hostname, port: +local, path: '/', secure: false });
  return o;
};

const loadScript = src => new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => no(new Error('load ' + src));
  document.head.append(s);
});
const needPeer = () => window.Peer ? Promise.resolve()
  : loadScript('https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js');

export const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.random() * 23 | 0]).join('');

/* ───────── 호스트 ───────── */
export async function openHost(h, savedCode) {
  if (inClaude) return hostRoom(h);
  await needPeer();
  return new Promise((ok, no) => {
    let code = savedCode || newCode(), tries = 0;
    const conns = new Map();
    const api = {
      kind: 'peer', get code() { return code; },
      send(id, m) { const c = conns.get(id); if (c?.open) try { c.send(m); } catch {} },
      all(m) { for (const c of conns.values()) if (c.open) try { c.send(m); } catch {} },
      drop(id) { conns.get(id)?.close(); }
    };
    const boot = () => {
      const p = new Peer(PREFIX + code, peerOpts());
      let opened = false;
      p.on('open', () => { opened = true; h.onNet?.(true); ok(api); });
      p.on('connection', c => {
        const id = c.connectionId;
        c.on('open', () => { conns.set(id, c); h.onJoin(id); });
        c.on('data', m => h.onMsg(id, m));
        const bye = () => { if (conns.delete(id)) h.onLeave(id); };
        c.on('close', bye); c.on('error', bye);
        c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') bye(); });
      });
      p.on('disconnected', () => { h.onNet?.(false); setTimeout(() => { if (!p.destroyed) p.reconnect(); }, 1500); });
      p.on('error', e => {
        if (e.type === 'unavailable-id') { p.destroy(); code = newCode(); if (++tries < 6) boot(); else no(e); }
        else if (!opened && ['network', 'server-error', 'socket-error', 'browser-incompatible'].includes(e.type)) { p.destroy(); no(e); }
      });
      addEventListener('pagehide', () => p.destroy());
    };
    boot();
  });
}

async function hostRoom(h) {
  const room = await window.claude?.use('room');
  if (!room) throw new Error('room unavailable');
  const code = newCode(), seen = new Map();
  const api = {
    kind: 'room', code,
    send(id, m) { room.emit('to', { c: code, to: id, m }).catch(() => {}); },
    all(m) { room.emit('to', { c: code, m }).catch(() => {}); },
    drop() {}
  };
  room.presence({ host: code });
  room.onPeers(({ peers }) => {
    const now = new Set();
    for (const p of peers) {
      const s = p.presence;
      if (p.sameTab || s.join !== code) continue;
      now.add(p.peer);
      if (!seen.has(p.peer)) { seen.set(p.peer, null); h.onJoin(p.peer); }
      if (s.hi && seen.get(p.peer) !== s.hi) { seen.set(p.peer, s.hi); h.onMsg(p.peer, s.hi); }
      if (s.i) h.onMsg(p.peer, s.i);
    }
    for (const id of seen.keys()) if (!now.has(id)) { seen.delete(id); h.onLeave(id); }
  }, () => h.onNet?.(false));
  room.on('fr', msg => { if (msg.data?.c === code) h.onMsg(msg.peer, msg.data.m); });
  h.onNet?.(true);
  return api;
}

/* ───────── 휴대폰 ───────── */
export async function openPhone(code, h) {
  if (inClaude) return phoneRoom(code, h);
  await needPeer();
  const p = new Peer(peerOpts());
  let c = null, dead = false, timer = 0;
  const dial = () => {
    if (dead) return;
    clearTimeout(timer);
    try { c?.close(); } catch {}
    c = p.connect(PREFIX + code, { reliable: true, serialization: 'json' });
    const mine = c;
    timer = setTimeout(() => { if (mine === c && !mine.open) { h.onClose('slow'); dial(); } }, 9000);
    c.on('open', () => { clearTimeout(timer); h.onOpen(); });
    c.on('data', m => h.onMsg(m));
    c.on('close', () => { if (mine !== c || dead) return; h.onClose('lost'); setTimeout(dial, 1200); });
  };
  p.on('open', dial);
  p.on('disconnected', () => setTimeout(() => { if (!p.destroyed) p.reconnect(); }, 1000));
  p.on('error', e => {
    if (e.type === 'peer-unavailable') { h.onClose('nohost'); clearTimeout(timer); timer = setTimeout(dial, 2500); }
    else if (!c?.open) h.onClose('net');
  });
  return {
    kind: 'peer',
    send(m) { if (c?.open) try { c.send(m); } catch {} },
    get open() { return !!c?.open; },
    retry() { if (!c?.open) p.disconnected ? p.reconnect() : dial(); },
    close() { dead = true; p.destroy(); }
  };
}

async function phoneRoom(code, h) {
  const room = await window.claude?.use('room');
  if (!room) throw new Error('room unavailable');
  let live = false, me = null, find = !code;
  const tie = c => { code = c; room.presence({ join: c }); };
  if (code) tie(code);
  room.onPeers(({ peers }) => {
    me = peers.find(p => p.sameTab)?.peer || me;
    const hosts = peers.filter(p => typeof p.presence.host === 'string');
    if (find && hosts.length) { find = false; tie(hosts[hosts.length - 1].presence.host); }
    const ok = hosts.some(p => p.presence.host === code);
    if (ok && !live) { live = true; h.onOpen(); }
    if (!ok && live) { live = false; find = true; h.onClose('lost'); }
  }, () => h.onClose('net'));
  room.on('to', msg => { const d = msg.data; if (d?.c === code && (!d.to || d.to === me)) h.onMsg(d.m); });
  return {
    kind: 'room',
    send(m) {
      if (m.t === 'i') room.presence({ i: m });
      else if (m.t === 'hi') room.presence({ hi: { ...m, k: Date.now() } });
      else room.emit('fr', { c: code, m }).catch(() => {});
    },
    get open() { return live; }, retry() {}, close() { room.presence({ join: null }); }
  };
}
