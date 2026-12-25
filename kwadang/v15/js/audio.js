// 효과음과 캐럴. 파일 없이 전부 그 자리에서 합성한다. (캐럴은 저작권이 끝난 옛 곡)
let ac, out, mus, sfxBus, noise, muted = false, cur = null, timer = 0;
const mtof = m => 440 * 2 ** ((m - 69) / 12);

export function wake() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = muted ? 0 : .9; out.connect(comp);
    mus = ac.createGain(); mus.gain.value = .34; sfxBus = ac.createGain(); sfxBus.gain.value = .8; mus.connect(out); sfxBus.connect(out);
    // 짧은 잔향
    const n = ac.sampleRate * 1.6, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    const cv = ac.createConvolver(); cv.buffer = b; const w = ac.createGain(); w.gain.value = .22; mus.connect(cv); sfxBus.connect(cv); cv.connect(w); w.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
  if (cur) music(cur, true);
}
export const setMute = m => { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : .9, ac.currentTime, .05); };
export const isMuted = () => muted;

const tone = (t, f, d, o = {}) => {
  const { type = 'sine', v = .3, to = f, a = .004, bus = sfxBus, det = 0 } = o, s = ac.createOscillator(), g = ac.createGain();
  s.type = type; s.detune.value = det; s.frequency.setValueAtTime(f, t); if (to !== f) s.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  s.connect(g); g.connect(bus); s.start(t); s.stop(t + d + .02);
};
const hiss = (t, d, f, q, v, to = f, bus = sfxBus, type = 'bandpass') => {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b); b.connect(g); g.connect(bus); s.start(t, Math.random() * .5); s.stop(t + d + .02);
};
const bell = (t, m, d = .9, v = .2, bus = mus) => { const f = mtof(m); tone(t, f, d, { v, bus }); tone(t, f * 2.76, d * .45, { v: v * .32, bus }); tone(t, f * 5.4, d * .2, { v: v * .16, bus }); };

const FX = {
  hit: (t, k = 1) => { tone(t, 230, .16, { type: 'triangle', v: .5 * k, to: 70 }); tone(t, 620, .22, { v: .22 * k, to: 190 }); hiss(t, .1, 1800, .7, .35 * k, 500); },
  dash: t => { hiss(t, .32, 500, .8, .38, 3200); tone(t, 190, .2, { type: 'triangle', v: .18, to: 480 }); },
  splash: t => { hiss(t, .9, 2600, .5, .6, 300); tone(t, 150, .5, { v: .4, to: 48 }); tone(t + .12, 420, .3, { v: .16, to: 900 }); },
  boom: t => { hiss(t, 1.1, 900, .4, 1, 60, sfxBus, 'lowpass'); tone(t, 120, .9, { v: .9, to: 28 }); tone(t, 70, .5, { type: 'square', v: .16, to: 30 }); },
  tick: (t, k = 0) => tone(t, 900 + k * 700, .05, { type: 'square', v: .1 }),
  pick: (t, k = 0) => { const m = 76 + Math.min(12, k) * 1; bell(t, m, .3, .22, sfxBus); bell(t + .06, m + 7, .4, .2, sfxBus); },
  gold: t => [79, 83, 86, 91].forEach((m, i) => bell(t + i * .05, m, .6, .2, sfxBus)),
  crack: t => { hiss(t, .12, 4200, 3, .3, 1500); tone(t, 1300, .05, { type: 'square', v: .05, to: 300 }); },
  pass: t => { tone(t, 330, .1, { type: 'square', v: .14, to: 660 }); tone(t + .08, 660, .12, { type: 'square', v: .12, to: 990 }); },
  join: t => [72, 76, 79].forEach((m, i) => bell(t + i * .07, m, .5, .22, sfxBus)),
  count: t => { bell(t, 76, .35, .35, sfxBus); tone(t, 330, .12, { type: 'triangle', v: .3 }); },
  go: t => { [79, 84, 88].forEach(m => bell(t, m, 1.1, .24, sfxBus)); hiss(t, .5, 800, .6, .3, 5000); },
  card: t => { hiss(t, .28, 300, .8, .5, 4000); tone(t + .2, 95, .3, { v: .7, to: 45 }); },
  win: t => [67, 72, 76, 79, 84].forEach((m, i) => { bell(t + i * .1, m, 1.2, .26, sfxBus); tone(t + i * .1, mtof(m - 12), .3, { type: 'triangle', v: .2 }); }),
  step: (t, k = .5) => { hiss(t, .1, 1500, .7, .34 * k, 500); hiss(t + .045, .07, 3200, .8, .2 * k, 1400); },
  jump: t => tone(t, 300, .16, { type: 'triangle', v: .2, to: 620 }),
  roll: (t, k = 0) => tone(t, 500 + k * 25, .05, { type: 'triangle', v: .25 }),
  boing: t => { tone(t, 180, .28, { v: .4, to: 520 }); tone(t, 360, .2, { type: 'triangle', v: .16, to: 900 }); },
  throw: t => { hiss(t, .4, 2400, 1, .22, 500); tone(t, 900, .4, { v: .1, to: 260 }); }
};
export const sfx = (n, k) => { if (ac && !muted && ac.state === 'running') FX[n]?.(ac.currentTime + .001, k); };

/* ── 음악 ── [음높이, 박자] */
const T = {
  // Deck the Halls (웨일스 전통)
  lobby: { bpm: 104, m: '79/1.5 77/.5 76 74 72 74 76 72 74/.5 76/.5 77/.5 74/.5 76/1.5 74/.5 72 71 72/2 79/1.5 77/.5 76 74 72 74 76 72 74/.5 76/.5 77/.5 74/.5 76/1.5 74/.5 72 71 72/2 74/1.5 76/.5 77 74 76/1.5 77/.5 79 74 76/.5 78/.5 79 81/.5 83/.5 84 83 81 79/2 79/1.5 77/.5 76 74 72 74 76 72 81/.5 81/.5 81/.5 81/.5 79/1.5 77/.5 76 74 72/2', c: 'C C G C C C G C G C D G C C F C' },
  // Jingle Bells 후렴 (J. Pierpont, 1857)
  play: { bpm: 176, m: '76 76 76/2 76 76 76/2 76 79 72/1.5 74/.5 76/4 77 77 77/1.5 77/.5 77 76 76 76/.5 76/.5 76 74 74 76 74/2 79/2 76 76 76/2 76 76 76/2 76 79 72/1.5 74/.5 76/4 77 77 77/1.5 77/.5 77 76 76 76/.5 76/.5 79 79 77 74 72/4', c: 'C C C C F C D G C C C C F C G C' },
  // Joy to the World (1719/1839)
  end: { bpm: 132, m: '84/2 83/1.5 81/.5 79/3 77 76/2 74/2 72/3 79 81/3 81 83/3 83 84/3 84 84 83 81 79 79/1.5 77/.5 76 84 84 83 81 79 79/1.5 77/.5 76 76 76 76 76 76/.5 77/.5 79/3 77/.5 76/.5 74 74 74 74/.5 76/.5 77/3 76/.5 74/.5 72 84/2 81 79/1.5 77/.5 76 77 76/2 74/2 72/4', c: 'C C G C F G C C C C C C C C G G C F C G C' }
};
T.fast = { ...T.play, bpm: 208, up: 2 }; T.bomb = { ...T.play, bpm: 190, up: -3, minor: 1 };
const parse = s => s.split(' ').map(x => { const [m, b] = x.split('/'); return [+m, b ? +b : 1]; });
const CH = { C: [48, 52, 55], F: [53, 57, 60], G: [43, 47, 50], D: [50, 54, 57] };

export function music(name, force) {
  if (cur === name && timer && !force) return; cur = name; clearInterval(timer); timer = 0; if (!ac || !name) return;
  const tr = T[name], notes = parse(tr.m), chords = tr.c.split(' '), up = tr.up || 0, spb = 60 / tr.bpm, fix = m => tr.minor && (m % 12 === 4 || m % 12 === 9 || m % 12 === 11) ? m - 1 : m;
  let i = 0, tN = ac.currentTime + .12, b = 0, tB = tN;
  timer = setInterval(() => {
    const lim = ac.currentTime + .25;
    while (tN < lim) { const [m, d] = notes[i % notes.length]; const L = d * spb; bell(tN, fix(m) + up, Math.min(1.4, L * 1.5 + .2), .3); tone(tN, mtof(fix(m) + up - 12), L * .9, { type: 'triangle', v: .13, bus: mus, a: .012 }); tN += L; i++; }
    while (tB < lim) {
      const c = CH[chords[(b >> 3) % chords.length]], e = b % 8;       // 8분음표 단위
      if (e % 4 === 0) { tone(tB, mtof(fix(c[0]) + up - 12), spb * 1.4, { type: 'triangle', v: .42, bus: mus }); tone(tB, 120, .12, { v: .5, to: 45, bus: mus }); }
      if (e % 4 === 2) { c.forEach(m => tone(tB, mtof(fix(m) + up + 12), .22, { type: 'triangle', v: .1, bus: mus })); hiss(tB, .1, 2400, .7, .16, 1500, mus); }
      hiss(tB, .07, 8200, 5, e % 2 ? .09 : .17, 8200, mus); if (e % 2 === 0) hiss(tB + .045, .05, 9400, 6, .08, 9400, mus);
      tB += spb / 2; b++;
    }
  }, 60);
}
