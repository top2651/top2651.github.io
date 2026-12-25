// 우리 집 주변 실제 동 배치를 지도(OpenStreetMap)에서 불러온다.
// 주소는 이 코드에 없다. 화면에서 입력한 값으로만 찾고, 결과는 그 기기에만 저장한다.
export const S = .7;                 // 1m = 0.7칸
const KEY = 'kw_map2';
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

export const parseHome = s => {
  s = String(s || '').trim(); const m = s.match(/(\d{1,4})\s*동(?!\s*\d*\s*단지)/g), dm = m && m[m.length - 1].match(/\d+/)[0];
  const h = s.match(/(\d{3,4})\s*호/); const name = s.replace(/\d{1,4}\s*동\s*(\d{3,4}\s*호)?\s*$/, '').replace(/\d{3,4}\s*호/, '').trim();
  return { name, dong: dm || '', ho: h ? +h[1] : 0 };
};

const getJSON = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.json(); };

export async function loadHome(text) {
  const q = parseHome(text); if (!q.name || !q.dong) return null;
  const id = q.name.replace(/\s/g, '') + '/' + q.dong, hit = store.get(KEY); if (hit?.id === id) return { ...hit, ho: q.ho, name: q.name };
  const tries = [q.name + (/아파트/.test(q.name) ? '' : ' 아파트'), q.name]; let P = [];
  for (const t of tries) { P = await getJSON('https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=kr&q=' + encodeURIComponent(t)); if (P.length) break; }
  for (const p of P.slice(0, 3)) {
    const la = +p.lat, lo = +p.lon, a = .0031, b = .0038, J = await getJSON(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${(lo - b).toFixed(5)},${(la - a).toFixed(5)},${(lo + b).toFixed(5)},${(la + a).toFixed(5)}`);
    const r = arrange(J.elements, q.dong, la, lo); if (r) { const o = { id, ...r }; store.set(KEY, o); return { ...o, ho: q.ho, name: q.name }; }
  }
  return null;
}

function arrange(E, dong, la, lo) {
  const N = new Map(); for (const e of E) if (e.type === 'node') N.set(e.id, e);
  const kx = 111320 * Math.cos(la * Math.PI / 180), kz = 110940, B = [];
  for (const w of E) {
    if (w.type !== 'way' || !w.tags?.building) continue; const p = w.nodes.map(i => N.get(i)).filter(Boolean).map(n => [(n.lon - lo) * kx, -(n.lat - la) * kz]); if (p.length < 4) continue;
    let L = 0, ux = 1, uz = 0; for (let i = 0; i < p.length - 1; i++) { const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dz); if (l > L) { L = l; ux = dx / l; uz = dz / l; } }
    if (ux < 0) { ux = -ux; uz = -uz; } let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, z] of p) { const a = x * ux + z * uz, b = -x * uz + z * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2; B.push({ n: (String(w.tags.name || w.tags.ref || '').match(/^(\d{1,4})\s*동?$/) || [])[1] || '', f: +w.tags['building:levels'] || 0, L: a1 - a0, D: b1 - b0, x: ca * ux - cb * uz, z: ca * uz + cb * ux, ux, uz, apt: w.tags.building === 'apartments' || /아파트|동$/.test(w.tags.name || '') });
  }
  const h = B.find(b => b.n === dong); if (!h) return null;
  // 우리 동의 긴 면(남쪽)이 화면을 보도록 돌린다
  const c = h.ux, s = h.uz, out = []; for (const b of B) {
    const dx = b.x - h.x, dz = b.z - h.z, x = (dx * c + dz * s) * S, z = (-dx * s + dz * c) * S, r = Math.atan2(b.uz * c - b.ux * s, b.ux * c + b.uz * s);
    const f = b.f || (b.apt ? 12 : 2); if (Math.hypot(x, z) > 190 || b.L < 9) continue; out.push({ n: b.n, f, L: +(b.L * S).toFixed(1), D: +(b.D * S).toFixed(1), x: +x.toFixed(1), z: +z.toFixed(1), r: +(-r).toFixed(3), apt: b.apt ? 1 : 0, me: b === h ? 1 : 0 });
  }
  return { list: out };
}

/* 단지 둘러보기: 전체 동·길·놀이터·학교까지. 좌표계는 arrange와 같다(우리 동이 원점, 긴 면이 앞) */
export async function loadTour(text) {
  const q = parseHome(text); if (!q.name || !q.dong) return null; const KEY2 = 'kw_tour2', id = q.name.replace(/\s/g, '') + '/' + q.dong, hit = store.get(KEY2); if (hit?.id === id) return { ...hit, ho: q.ho, name: q.name };
  let P = []; for (const t of [q.name + (/아파트/.test(q.name) ? '' : ' 아파트'), q.name]) { P = await getJSON('https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=kr&q=' + encodeURIComponent(t)); if (P.length) break; } if (!P.length) return null;
  const la = +P[0].lat, lo = +P[0].lon, N = P.filter(p => Math.hypot((p.lat - la) * 111, (p.lon - lo) * 88) < .8), A = N.map(p => +p.lat), O = N.map(p => +p.lon), J = await getJSON(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${(Math.min(...O) - .0042).toFixed(5)},${(Math.min(...A) - .003).toFixed(5)},${(Math.max(...O) + .0042).toFixed(5)},${(Math.max(...A) + .0036).toFixed(5)}`);
  const r = arrangeTour(J.elements, q.dong, la, lo, q.name); if (!r) return null; const o = { id, ...r }; store.set(KEY2, o); return { ...o, ho: q.ho, name: q.name };
}
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const RW = { trunk: 14, primary: 13, secondary: 15, tertiary: 9, residential: 6.5, unclassified: 6, service: 5.4, primary_link: 5, secondary_link: 5, living_street: 5.5, footway: 2.4, path: 2, pedestrian: 5, cycleway: 1.8, steps: 2 };
export function arrangeTour(E, dong, la, lo, name) {
  const N = new Map(); for (const e of E) if (e.type === 'node') N.set(e.id, e); const kx = 111320 * Math.cos(la * Math.PI / 180), kz = 110940, W = [];
  for (const w of E) if (w.type === 'way' && w.tags) { const p = w.nodes.map(i => N.get(i)).filter(Boolean).map(n => [(n.lon - lo) * kx, -(n.lat - la) * kz]); if (p.length > 1) W.push({ t: w.tags, p }); }
  const box = p => { let L = 0, ux = 1, uz = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length], dx = q[0] - p[i][0], dz = q[1] - p[i][1], l = Math.hypot(dx, dz); if (l > L) { L = l; ux = dx / l; uz = dz / l; } } if (ux < 0) { ux = -ux; uz = -uz; } let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, z] of p) { const a = x * ux + z * uz, b = -x * uz + z * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); } const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2; return { L: a1 - a0, D: b1 - b0, x: ca * ux - cb * uz, z: ca * uz + cb * ux, ux, uz }; };
  const num = t => (String(t.name || t.ref || '').match(/(?:^|\s)(\d{2,4})\s*동?$/) || [])[1] || '', key = s => String(s || '').replace(/\s|아파트/g, ''), me = key(name);
  const own = W.filter(w => /residential/.test(w.t.landuse || '') && key(w.t.name).includes(me)).map(w => w.p), B = W.filter(w => w.t.building && w.p.length > 3).map(w => ({ ...box(w.p), t: w.t })); B.forEach(b => { b.o = 1 + own.findIndex(p => inside(p, b.x, b.z)); b.apt = b.t.building === 'apartments'; b.n = b.o && b.apt ? num(b.t) : ''; });
  const h = B.find(b => b.o && b.n === dong) || B.find(b => num(b.t) === dong && b.apt); if (!h) return null; h.n = dong;
  // 지도에 이름이 빠진 동이 하나뿐이고 번호도 하나만 비면 그 번호다
  own.forEach((_, i) => { const L = B.filter(b => b.o === i + 1 && b.apt), K = L.filter(b => b.n).map(b => +b.n), U = L.filter(b => !b.n); if (K.length < 5 || U.length !== 1) return; const miss = []; for (let n = Math.min(...K); n <= Math.max(...K); n++) if (!K.includes(n)) miss.push(n); if (miss.length === 1) U[0].n = String(miss[0]); });
  const c = h.ux, s = h.uz, r1 = v => Math.round(v * 10) / 10, tf = ([x, z]) => { const dx = x - h.x, dz = z - h.z; return [r1((dx * c + dz * s) * S), r1((-dx * s + dz * c) * S)]; };
  const list = []; for (const b of B) { const [x, z] = tf([b.x, b.z]); if (Math.hypot(x, z) > 380 || b.L < 7 || b.D < 4) continue; const r = -Math.atan2(b.uz * c - b.ux * s, b.ux * c + b.uz * s); list.push({ n: b.n, f: +b.t['building:levels'] || (b.apt ? 15 : /commercial/.test(b.t.building) ? 5 : 3), L: r1(b.L * S), D: r1(b.D * S), x, z, r: Math.round(r * 1000) / 1000, apt: b.apt ? 1 : 0, own: b.o, me: b === h ? 1 : 0, nm: b.o && b.apt ? '' : String(b.t.name || '').slice(0, 14) }); }
  const cut = p => p.some(q => Math.hypot(q[0], q[1]) < 420), roads = [], areas = []; for (const w of W) { const p = w.p.map(tf), t = w.t; if (!cut(p)) continue; if (t.highway && RW[t.highway] && !/yes/.test(t.tunnel || '') && !/지하/.test(t.name || '')) roads.push({ k: t.highway, w: r1(RW[t.highway] * S), x: t.footway === 'crossing' ? 1 : 0, nm: t.name || '', p }); else if (!t.building && p.length > 3 && (t.leisure || t.amenity || t.landuse || t.natural)) areas.push({ k: t.leisure || t.amenity || t.natural || t.landuse, nm: t.name || '', p }); }
  return { list, roads, areas, own: own.map(p => p.map(tf)) };
}

/* 지도를 못 불러왔을 때 쓰는 가상의 단지 */
export const demoTown = () => ({
  list: [
    { n: '101', f: 15, L: 45, D: 8.4, x: 0, z: 0, r: 0, apt: 1, me: 1 }, { n: '102', f: 15, L: 45, D: 8.4, x: -58, z: 7, r: .05, apt: 1 }, { n: '103', f: 15, L: 52, D: 8.4, x: 60, z: 9, r: -.04, apt: 1 },
    { n: '104', f: 15, L: 45, D: 8.4, x: -26, z: -52, r: 0, apt: 1 }, { n: '105', f: 15, L: 45, D: 8.4, x: 34, z: -56, r: 0, apt: 1 }, { n: '106', f: 5, L: 40, D: 8, x: -66, z: 46, r: .1, apt: 1 }, { n: '107', f: 5, L: 40, D: 8, x: 68, z: 47, r: -.08, apt: 1 }, { n: '108', f: 15, L: 45, D: 8.4, x: 92, z: -44, r: .2, apt: 1 }, { n: '109', f: 15, L: 45, D: 8.4, x: -94, z: -40, r: -.15, apt: 1 }
  ], ho: 503
});
