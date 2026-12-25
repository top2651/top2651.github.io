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
  const id = q.name.replace(/\s/g, '') + '/' + q.dong, hit = store.get(KEY); if (hit?.id === id) return { ...hit, ho: q.ho };
  const tries = [q.name + (/아파트/.test(q.name) ? '' : ' 아파트'), q.name]; let P = [];
  for (const t of tries) { P = await getJSON('https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=kr&q=' + encodeURIComponent(t)); if (P.length) break; }
  for (const p of P.slice(0, 3)) {
    const la = +p.lat, lo = +p.lon, a = .0031, b = .0038, J = await getJSON(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${(lo - b).toFixed(5)},${(la - a).toFixed(5)},${(lo + b).toFixed(5)},${(la + a).toFixed(5)}`);
    const r = arrange(J.elements, q.dong, la, lo); if (r) { const o = { id, ...r }; store.set(KEY, o); return { ...o, ho: q.ho }; }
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

/* 지도를 못 불러왔을 때 쓰는 가상의 단지 */
export const demoTown = () => ({
  list: [
    { n: '101', f: 15, L: 45, D: 8.4, x: 0, z: 0, r: 0, apt: 1, me: 1 }, { n: '102', f: 15, L: 45, D: 8.4, x: -58, z: 7, r: .05, apt: 1 }, { n: '103', f: 15, L: 52, D: 8.4, x: 60, z: 9, r: -.04, apt: 1 },
    { n: '104', f: 15, L: 45, D: 8.4, x: -26, z: -52, r: 0, apt: 1 }, { n: '105', f: 15, L: 45, D: 8.4, x: 34, z: -56, r: 0, apt: 1 }, { n: '106', f: 5, L: 40, D: 8, x: -66, z: 46, r: .1, apt: 1 }, { n: '107', f: 5, L: 40, D: 8, x: 68, z: 47, r: -.08, apt: 1 }, { n: '108', f: 15, L: 45, D: 8.4, x: 92, z: -44, r: .2, apt: 1 }, { n: '109', f: 15, L: 45, D: 8.4, x: -94, z: -40, r: -.15, apt: 1 }
  ], ho: 503
});
