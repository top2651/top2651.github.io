// 캐릭터와 튜브 썰매. 전부 코드로 만든 모델이다.
import * as THREE from 'three';

export const CHARS = [
  { n: '산타', c: '#ff3b4a' },
  { n: '루돌프', c: '#ff8a1f' },
  { n: '눈사람', c: '#38b6ff' },
  { n: '진저쿠키', c: '#ffc91f' },
  { n: '펭귄', c: '#4b5dff' },
  { n: '요정', c: '#23cf6b' },
  { n: '북극곰', c: '#17cfc4' },
  { n: '토끼', c: '#ff6fbd' }
];

/* ── 천·털·플라스틱 질감 ── */
const canvasTex = (w, h, draw, rep = 1) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4;
  return t;
};
let KNIT, FUR;
const tex = () => {
  KNIT ??= canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#333'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
    for (let x = 0; x < 4; x++) for (let y = -1; y < 5; y++) {
      for (const s of [-1, 1]) {
        g.lineWidth = 7; g.strokeStyle = '#bbb'; g.beginPath();
        g.moveTo(x * 16 + 8 + s * 1, y * 16 + 14); g.lineTo(x * 16 + 8 + s * 6, y * 16 + 2); g.stroke();
        g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
      }
    }
  }, 5);
  FUR ??= canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#777'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const x = Math.random() * w, y = Math.random() * h, v = 60 + Math.random() * 195 | 0;
      g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = .9; g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + (Math.random() - .5) * 5, y + 5 + Math.random() * 6); g.stroke();
    }
  }, 2);
};
const col = c => new THREE.Color(c);
/* 털 껍질: 같은 구를 바깥으로 조금씩 키우며 노이즈로 깎아 한 올씩 남긴다 */
const light = (c, k = .5) => col(c).lerp(col('#ffffff'), k);
const SN = 10, shells = {};
const shell = c => shells[c] ??= (() => {
  const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 1, sheen: 1, sheenRoughness: .4, sheenColor: light(c, .65) });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; varying float vK;').replace('#include <begin_vertex>', `vK=float(gl_InstanceID)/${SN - 1}.; vB=position; vec3 transformed=position*(1.+vK*.1); transformed.y-=vK*vK*.03; transformed.x+=vK*vK*.03*sin(position.y*7.+position.z*5.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vB; varying float vK; float hh(vec3 p){p=fract(p*.3183+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float nn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q=normalize(vB); float cl=nn(q*7.); float st=nn(q*34.)*.75+cl*.35; if(vK>.01&&st<vK*.85+.12)discard; diffuseColor.rgb*=mix(.42,1.12,pow(vK,.7))*(.85+.3*cl);`);
  };
  m.customProgramCacheKey = () => 'shell'; return m;
})();
const FSPH = new THREE.SphereGeometry(1, 24, 18), ID = new THREE.Matrix4();
const cloth = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .92, sheen: 1, sheenRoughness: .45, sheenColor: light(c, .45), bumpMap: KNIT, bumpScale: 2.2, ...o });
const fur = (c, o = {}) => { const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 1, sheen: 1, sheenRoughness: .35, sheenColor: light(c, .6), bumpMap: FUR, bumpScale: 2.6, ...o }); m.userData.fur = shell(c); return m; };
const skin = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .55, sheen: .6, sheenRoughness: .5, sheenColor: col('#ff9d86'), clearcoat: .15, clearcoatRoughness: .5 });
const gloss = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .22, clearcoat: 1, clearcoatRoughness: .1, ...o });

const SPH = new THREE.SphereGeometry(1, 36, 26), LOW = new THREE.SphereGeometry(1, 16, 12);
const mesh = (g, m, p, s = 1, r) => {
  const o = new THREE.Mesh(g, m); o.position.set(...p);
  Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s);
  if (r) o.rotation.set(...r); o.castShadow = true; o.receiveShadow = true; return o;
};
const ball = (m, p, s, r) => {
  const o = mesh(SPH, m, p, s, r); if (!m.userData.fur) return o;
  const f = new THREE.InstancedMesh(FSPH, m.userData.fur, SN); for (let i = 0; i < SN; i++) f.setMatrixAt(i, ID); f.receiveShadow = true; f.frustumCulled = false; o.add(f); return o;
};
const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 18);
const tubeAlong = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 24, r, 10);

/* 도톰하게 부푼 고무 튜브: 마디마다 살짝 잘록하고 색이 번갈아 든다 */
let TUBE;
const tubeGeo = () => {
  if (TUBE) return TUBE;
  const N = 144, M = 30, SEG = 12, R = .92, r0 = .4, P = [], C = [], I = [], U = [];
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2, k = i / N * SEG, f = k - Math.floor(k);
    const seam = Math.pow(Math.abs(Math.cos(f * Math.PI)), 14), r = r0 * (1 - .13 * seam);
    const stripe = Math.floor(k) % 3 === 2 ? 1 : 0;
    for (let j = 0; j <= M; j++) {
      const b = j / M * Math.PI * 2, cx = R + Math.cos(b) * r;
      P.push(Math.cos(a) * cx, Math.sin(b) * r * .86, Math.sin(a) * cx);
      C.push(stripe, seam, 0); U.push(i / N, j / M);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = i * (M + 1) + j, b = a + M + 1; I.push(a, a + 1, b, b, a + 1, b + 1);
  }
  TUBE = new THREE.BufferGeometry();
  TUBE.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  TUBE.setAttribute('aS', new THREE.Float32BufferAttribute(C, 3));
  TUBE.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  TUBE.setIndex(I); TUBE.computeVertexNormals();
  return TUBE;
};
const tubeMat = c => {
  const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: .24, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.5 });
  m.userData.hot = { value: 0 };
  m.onBeforeCompile = s => {
    s.uniforms.uHot = m.userData.hot;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aS; varying vec3 vS;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aS;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vS; uniform float uHot;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 base=diffuseColor.rgb;
        diffuseColor.rgb=mix(base,vec3(.93,.95,1.),smoothstep(.45,.55,vS.x));
        diffuseColor.rgb*=1.-.45*smoothstep(.25,1.,vS.y);`)
      // 얇은 비닐에 빛이 스며드는 느낌 + 맞았을 때 번쩍
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fr=pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),2.2);
        totalEmissiveRadiance+=base*(.015+.16*fr)+vec3(1.,.8,.55)*uHot*(.16+.6*fr);`);
  };
  return m;
};

const blushTex = () => canvasTex(64, 64, g => {
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,90,110,.85)'); r.addColorStop(1, 'rgba(255,90,110,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});
let BLUSH, EYE, SHINE;

const face = (h, o = {}) => {
  const { y = 0, z = .5, gap = .2, s = .075, blush = true, mouth = true } = o;
  const eyes = [];
  for (const k of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(gap * k, y, z);
    e.add(mesh(LOW, EYE, [0, 0, 0], [s, s * 1.35, s * .6]));
    e.add(mesh(LOW, SHINE, [s * .28, s * .5, s * .5], s * .32), mesh(LOW, SHINE, [-s * .25, -s * .35, s * .52], s * .16));
    h.add(e); eyes.push(e);
    if (blush) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(.24, .17), BLUSH); b.position.set(gap * 1.72 * k, y - .15, z - .065); b.rotation.y = .62 * k; h.add(b);
    }
  }
  if (mouth) {
    const m = mesh(new THREE.TorusGeometry(.07, .017, 8, 18, Math.PI), EYE, [0, y - .13, z + .035], 1, [0, 0, Math.PI]); h.add(m);
  }
  return eyes;
};

const santaHat = (h, c, s = 1, p = [0, .34, -.02]) => {
  const g = new THREE.Group(); g.position.set(...p); g.scale.setScalar(s);
  const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(.52 * Math.pow(1 - t, .8) + .02, t * .85)); }
  const cone = new THREE.LatheGeometry(pts, 32), P = cone.attributes.position;
  for (let i = 0; i < P.count; i++) { const t = P.getY(i) / .85, b = t * t; P.setX(i, P.getX(i) + b * .42); P.setY(i, P.getY(i) - b * .26); }
  cone.computeVertexNormals();
  g.add(mesh(cone, cloth(c), [0, 0, 0]));
  g.add(mesh(new THREE.TorusGeometry(.5, .125, 16, 44), fur('#fffaf5'), [0, .02, 0], 1, [Math.PI / 2, 0, 0]));
  g.add(ball(fur('#fffaf5'), [.46, .56, 0], .155));
  h.add(g); return g;
};
const scarf = (g, c) => {
  const m = cloth(c);
  g.add(mesh(new THREE.TorusGeometry(.36, .125, 14, 40), m, [0, .93, .02], [1, 1, .85], [Math.PI / 2, 0, 0]));
  g.add(mesh(capsule(.1, .34), m, [.24, .7, .36], [1, 1, .5], [-.25, 0, .15]));
};

/* 캐릭터별 머리와 몸 */
const BUILD = [
  (g, h) => { // 산타
    h.add(ball(skin('#ffcfae'), [0, 0, 0], [.55, .52, .52])); santaHat(h, '#e3202f');
    const w = fur('#ffffff');
    [[0, -.3, .33, .27], [-.23, -.23, .33, .2], [.23, -.23, .33, .2], [-.4, -.08, .24, .16], [.4, -.08, .24, .16], [0, -.45, .24, .22]].forEach(([x, y, z, s]) => h.add(ball(w, [x, y, z], s)));
    h.add(ball(w, [-.1, -.1, .5], [.13, .07, .08], [0, 0, .3]), ball(w, [.1, -.1, .5], [.13, .07, .08], [0, 0, -.3]));
    h.add(ball(skin('#ff9f86'), [0, -.02, .54], .085));
    g.add(ball(cloth('#e3202f'), [0, .5, 0], [.52, .55, .48]), mesh(new THREE.TorusGeometry(.5, .06, 10, 40), gloss('#241a1a'), [0, .45, 0], [1, .94, 1], [Math.PI / 2, 0, 0]), mesh(new THREE.BoxGeometry(.2, .16, .06), gloss('#ffc94d', { metalness: .8 }), [0, .45, .5]));
    return { eyes: face(h, { y: .1, z: .475, mouth: false, gap: .19 }), arm: cloth('#e3202f'), mit: gloss('#1f6b45', { roughness: .7, clearcoat: 0 }) };
  },
  (g, h) => { // 루돌프
    const f = fur('#9a5a2c'), l = fur('#e2b483'), a = new THREE.MeshPhysicalMaterial({ color: '#5a3a22', roughness: .7 });
    h.add(ball(f, [0, 0, 0], [.54, .53, .52]), ball(l, [0, -.17, .34], [.33, .25, .27]));
    const nose = ball(new THREE.MeshPhysicalMaterial({ color: '#ff1a1a', emissive: '#ff1505', emissiveIntensity: 2.6, roughness: .15, clearcoat: 1 }), [0, -.06, .64], .125); h.add(nose);
    for (const k of [-1, 1]) {
      h.add(mesh(tubeAlong([[.18 * k, .42, 0], [.32 * k, .7, -.02], [.38 * k, 1.0, .04]], .05), a, [0, 0, 0]));
      h.add(mesh(tubeAlong([[.3 * k, .64, 0], [.5 * k, .76, .03], [.62 * k, .95, .02]], .04), a, [0, 0, 0]));
      h.add(mesh(tubeAlong([[.35 * k, .84, 0], [.24 * k, .96, .04], [.22 * k, 1.1, .05]], .034), a, [0, 0, 0]));
      h.add(ball(f, [.55 * k, .2, -.06], [.24, .11, .08], [0, 0, .45 * k]));
    }
    g.add(ball(f, [0, .5, 0], [.5, .54, .46]), ball(l, [0, .48, .2], [.34, .4, .32])); scarf(g, '#1fa35c');
    return { eyes: face(h, { y: .13, z: .5, gap: .2, mouth: false, s: .085 }), arm: f, mit: gloss('#3b2416', { roughness: .5 }), nose };
  },
  (g, h) => { // 눈사람
    const s = new THREE.MeshPhysicalMaterial({ color: '#f4f9ff', roughness: .8, sheen: 1, sheenColor: col('#bfe0ff'), bumpMap: FUR, bumpScale: .8 }), k = gloss('#16181f');
    h.add(ball(s, [0, 0, 0], [.55, .52, .53]));
    h.add(mesh(new THREE.ConeGeometry(.075, .42, 18), gloss('#ff7a1a', { roughness: .5 }), [0, -.05, .7], 1, [Math.PI / 2, 0, 0]));
    const hat = new THREE.Group(); hat.position.set(.06, .4, -.02); hat.rotation.z = -.16;
    const hm = new THREE.MeshPhysicalMaterial({ color: '#1c2033', roughness: .5, sheen: 1, sheenColor: col('#6f86ff') });
    hat.add(mesh(new THREE.CylinderGeometry(.56, .58, .06, 40), hm, [0, 0, 0]), mesh(new THREE.CylinderGeometry(.38, .34, .5, 40), hm, [0, .27, 0]), mesh(new THREE.CylinderGeometry(.362, .352, .13, 40), cloth('#ff3b4a'), [0, .1, 0]));
    h.add(hat);
    g.add(ball(s, [0, .48, 0], [.55, .55, .5])); [.62, .44, .27].forEach((y, i) => g.add(ball(k, [0, y, .47 + (i === 1 ? .03 : 0)], .05)));
    scarf(g, '#38b6ff');
    return { eyes: face(h, { y: .12, z: .485, gap: .2 }), arm: new THREE.MeshPhysicalMaterial({ color: '#6b442a', roughness: .9 }), mit: cloth('#ff3b4a'), thin: 1 };
  },
  (g, h) => { // 진저쿠키
    const b = new THREE.MeshPhysicalMaterial({ color: '#b8692c', roughness: .78, sheen: .5, sheenColor: col('#ffcf8f'), bumpMap: FUR, bumpScale: 1.1 }), ice = gloss('#fffaf2', { roughness: .35 });
    h.add(ball(b, [0, 0, 0], [.6, .56, .42]));
    const wav = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * (.12 + .76 * i / 40), r = .47 + Math.sin(i * 1.55) * .035; wav.push([Math.cos(a) * r * 1.02, Math.sin(a) * r * .95, .3 - Math.abs(i - 20) * .0045]); }
    h.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wav.map(p => new THREE.Vector3(...p))), 120, .035, 8), ice, [0, 0, 0]));
    g.add(ball(b, [0, .5, 0], [.52, .56, .38]));
    g.add(ball(gloss('#ff3b4a'), [0, .66, .37], [.075, .075, .05]), ball(gloss('#23cf6b'), [0, .45, .385], [.075, .075, .05]));
    const bow = gloss('#ff3b4a', { roughness: .45 });
    g.add(ball(bow, [-.16, .92, .34], [.16, .11, .08], [0, 0, .35]), ball(bow, [.16, .92, .34], [.16, .11, .08], [0, 0, -.35]), ball(bow, [0, .92, .38], .07));
    return { eyes: face(h, { y: .03, z: .4, gap: .2, s: .08 }), arm: b, mit: b, cuff: ice };
  },
  (g, h) => { // 펭귄
    const d = fur('#232a55', { roughness: .7 }), w = fur('#ffffff');
    h.add(ball(d, [0, 0, 0], [.56, .54, .53]), ball(w, [-.15, 0, .24], [.31, .36, .375]), ball(w, [.15, 0, .24], [.31, .36, .375]), ball(w, [0, -.17, .24], [.38, .29, .365]));
    h.add(mesh(new THREE.ConeGeometry(.13, .27, 20), gloss('#ffa21f', { roughness: .4 }), [0, -.06, .7], [1.1, 1, .7], [Math.PI / 2, 0, 0]));
    const e = cloth('#4b5dff'); h.add(mesh(new THREE.TorusGeometry(.57, .045, 10, 40, Math.PI), gloss('#dfe5ff'), [0, .02, 0]));
    for (const k of [-1, 1]) h.add(ball(fur('#7d8bff'), [.56 * k, .02, 0], [.13, .21, .21]));
    g.add(ball(d, [0, .5, 0], [.53, .56, .48]), ball(w, [0, .46, .16], [.4, .47, .38])); scarf(g, '#ffc91f');
    return { eyes: face(h, { y: .1, z: .615, gap: .17, mouth: false, s: .085 }), arm: d, mit: d, e };
  },
  (g, h) => { // 요정
    h.add(ball(skin('#ffd8ba'), [0, 0, 0], [.53, .51, .5]));
    const hair = new THREE.MeshPhysicalMaterial({ color: '#e8842c', roughness: .5, sheen: 1, sheenColor: col('#ffd9a0') });
    h.add(ball(hair, [0, .1, -.1], [.565, .5, .5])); [-.32, -.13, .08, .29].forEach((x, i) => h.add(ball(hair, [x, .3 - Math.abs(x) * .28, .36], [.16, .12, .12], [0, 0, .4 - i * .28])));
    for (const k of [-1, 1]) h.add(mesh(new THREE.ConeGeometry(.12, .42, 16), skin('#ffc7a4'), [.63 * k, .02, -.02], [1, 1, .5], [0, 0, -1.25 * k]));
    const hat = santaHat(h, '#149c4b'); hat.children[1].material = cloth('#e3202f'); hat.children[2].material = gloss('#ffd257', { metalness: .85, roughness: .25 });
    g.add(ball(cloth('#149c4b'), [0, .5, 0], [.5, .55, .46]));
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.add(mesh(new THREE.ConeGeometry(.13, .28, 10), cloth('#e3202f'), [Math.cos(a) * .38, .84, Math.sin(a) * .34], [1, 1, .45], [Math.PI, -a + Math.PI / 2, 0])); }
    return { eyes: face(h, { y: .03, z: .46, gap: .19 }), arm: cloth('#149c4b'), mit: cloth('#e3202f') };
  },
  (g, h) => { // 북극곰
    const f = fur('#f3f7fb'), n = gloss('#1a1c24');
    h.add(ball(f, [0, 0, 0], [.57, .53, .53]), ball(f, [0, -.15, .36], [.27, .21, .25]), ball(n, [0, -.07, .635], [.09, .065, .05]));
    for (const k of [-1, 1]) h.add(ball(f, [.42 * k, .4, -.04], [.17, .17, .11]), ball(skin('#ffb7ae'), [.42 * k, .4, .04], [.095, .095, .05]));
    const b = cloth('#17cfc4'), pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * .46 + .001, Math.sin(a) * .36)); }
    h.add(mesh(new THREE.LatheGeometry(pts, 36), b, [0, .3, -.03]), mesh(new THREE.TorusGeometry(.45, .085, 12, 40), cloth('#ffffff'), [0, .32, -.03], 1, [Math.PI / 2, 0, 0]), ball(fur('#ffffff'), [0, .72, -.03], .13));
    g.add(ball(f, [0, .5, 0], [.55, .57, .5])); scarf(g, '#17cfc4');
    return { eyes: face(h, { y: .08, z: .53, gap: .2, mouth: false, s: .085 }), arm: f, mit: f };
  },
  (g, h) => { // 토끼
    const f = fur('#ffc2dd'), w = fur('#fff4f8'), i2 = skin('#ff8fb8');
    h.add(ball(f, [0, 0, 0], [.54, .52, .51]), ball(w, [-.09, -.15, .4], [.15, .12, .13]), ball(w, [.09, -.15, .4], [.15, .12, .13]), ball(gloss('#ff5c93'), [0, -.07, .565], [.055, .04, .04]));
    const ears = [];
    for (const k of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(.22 * k, .4, -.06); e.rotation.z = -.17 * k;
      e.add(ball(f, [0, .4, 0], [.15, .48, .1]), ball(i2, [0, .4, .06], [.085, .36, .06])); h.add(e); ears.push(e);
    }
    g.add(ball(f, [0, .5, 0], [.5, .54, .46]), ball(w, [0, .46, .18], [.34, .4, .32])); scarf(g, '#ff3b4a');
    return { eyes: face(h, { y: .1, z: .505, gap: .2, mouth: false, s: .085 }), arm: f, mit: w, ears };
  }
];

export function makeRider(i) {
  tex();
  BLUSH ??= new THREE.MeshBasicMaterial({ map: blushTex(), transparent: true, depthWrite: false, opacity: .75 });
  EYE ??= new THREE.MeshPhysicalMaterial({ color: '#0d0a12', roughness: .08, clearcoat: 1 });
  SHINE ??= new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const root = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  const c = CHARS[i].c, tm = tubeMat(c), tube = new THREE.Mesh(tubeGeo(), tm);
  tube.position.y = .36; tube.castShadow = tube.receiveShadow = true;
  const seat = mesh(new THREE.CylinderGeometry(.7, .66, .12, 36), gloss(col(c).multiplyScalar(.35)), [0, .2, 0]);
  tilt.add(tube, seat); root.add(tilt); tilt.add(body); head.position.set(0, 1.4, .02); body.add(head); body.position.y = .12;
  const b = BUILD[i](body, head);
  // 손잡이와 팔
  const hm = gloss('#ffffff', { roughness: .4 });
  for (const k of [-1, 1]) {
    tilt.add(mesh(new THREE.TorusGeometry(.13, .035, 10, 20, Math.PI), hm, [.66 * k, .68, .42], 1, [0, .55 * k, 0]));
    const t = b.thin ? .05 : .115;
    body.add(mesh(tubeAlong([[.36 * k, .76, .06], [.58 * k, .66, .22], [.64 * k, .62, .4]], t), b.arm, [0, 0, 0]));
    body.add(ball(b.mit, [.65 * k, .62, .44], .15)); if (b.cuff) body.add(ball(b.cuff, [.62 * k, .63, .36], [.13, .13, .05]));
  }
  const st = { sq: 0, sqv: 0, lx: 0, lz: 0, vx: 0, vz: 0, blink: 1 + Math.random() * 3, look: 0 };
  return {
    root, tilt, head, tube, mat: tm, i,
    bump(k = 1) { st.sqv -= 9 * k; tm.userData.hot.value = Math.max(0, Math.min(1.4, .9 * k)); },
    // ax, az: 월드 가속도(기울기용), sp: 속도
    update(dt, t, o) {
      const { ax = 0, az = 0, sp = 0, dash = 0, dizzy = 0 } = o;
      // 스프링으로 눌림·기울기. 빠르게 튀고 천천히 가라앉는다
      st.sqv += (-st.sq * 210 - st.sqv * 11) * dt; st.sq += st.sqv * dt; st.sq = Math.max(-.42, Math.min(.42, st.sq));
      const s = st.sq + dash * .12, bob = Math.sin(t * 9 + i) * .012 * Math.min(1, sp / 6);
      tilt.scale.set(1 - s * .5, 1 + s + bob, 1 - s * .5 + dash * .2);
      const yaw = root.rotation.y, lx = ax * Math.cos(yaw) - az * Math.sin(yaw), lz = ax * Math.sin(yaw) + az * Math.cos(yaw);
      const k = 60, d = 8;
      st.vx += ((lz * .014 - st.lx) * k - st.vx * d) * dt; st.lx += st.vx * dt;
      st.vz += ((-lx * .014 - st.lz) * k - st.vz * d) * dt; st.lz += st.vz * dt;
      tilt.rotation.x = st.lx * .5; tilt.rotation.z = st.lz * .5;
      body.rotation.x = -st.lx * .8 + (dizzy ? Math.sin(t * 13) * .15 : 0); body.rotation.z = -st.lz * .8 + (dizzy ? Math.cos(t * 11) * .2 : 0);
      head.rotation.x = -st.lx * .9; head.rotation.z = -st.lz * 1.1 + (dizzy ? Math.sin(t * 9) * .3 : Math.sin(t * 2.1 + i) * .03);
      head.rotation.y = Math.sin(t * .9 + i * 2) * .12;
      if (b.ears) b.ears.forEach((e, j) => { e.rotation.x = -st.lx * 2.2 - .1 - sp * .02; e.rotation.z = (j ? -.17 : .17) + st.lz * 1.5; });
      if (b.nose) b.nose.material.emissiveIntensity = 2.2 + Math.sin(t * 5) * .8;
      st.blink -= dt; if (st.blink < 0) st.blink = 1.6 + Math.random() * 3.4;
      const e = st.blink < .1 ? .12 : 1; b.eyes.forEach(q => q.scale.y = dizzy ? .35 : e);
      tm.userData.hot.value *= Math.exp(-dt * 7);
    }
  };
}

/* 두 발로 걷는 모습. 몸과 얼굴은 튜브를 탈 때와 같은 모델이다 */
export function makeWalker(i) {
  tex(); BLUSH ??= new THREE.MeshBasicMaterial({ map: blushTex(), transparent: true, depthWrite: false, opacity: .75 }); EYE ??= new THREE.MeshPhysicalMaterial({ color: '#0d0a12', roughness: .08, clearcoat: 1 }); SHINE ??= new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const root = new THREE.Group(), hip = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); root.scale.setScalar(.6); root.add(hip); hip.add(body); body.position.y = .5; head.position.set(0, 1.4, .02); body.add(head); const b = BUILD[i](body, head), legs = [], arms = [], boot = b.thin ? cloth('#2b3350') : b.mit;
  for (const k of [-1, 1]) {
    const l = new THREE.Group(); l.position.set(.21 * k, .66, 0); l.add(mesh(capsule(b.thin ? .1 : .16, .26), b.arm, [0, -.26, 0]), ball(boot, [0, -.52, .07], [.185, .14, .27]), mesh(new THREE.TorusGeometry(.15, .05, 8, 20), b.cuff || cloth('#ffffff'), [0, -.4, 0], 1, [Math.PI / 2, 0, 0])); hip.add(l); legs.push(l);
    const a = new THREE.Group(); a.position.set(.4 * k, .82, .02); const t = b.thin ? .05 : .115; a.add(mesh(tubeAlong([[0, 0, 0], [.15 * k, -.2, .03], [.2 * k, -.42, .07]], t), b.arm, [0, 0, 0]), ball(b.mit, [.21 * k, -.5, .09], .145)); if (b.cuff) a.add(ball(b.cuff, [.2 * k, -.42, .08], [.13, .06, .13])); body.add(a); arms.push(a);
  }
  const st = { ph: 0, sq: 0, sqv: 0, blink: 2, amp: 0, air: 0, last: 1 };
  return {
    root, head, i, bump(k = 1) { st.sqv -= 8 * k; },
    update(dt, t, { sp = 0, air = 0, step } = {}) {
      st.sqv += (-st.sq * 210 - st.sqv * 12) * dt; st.sq = Math.max(-.35, Math.min(.35, st.sq + st.sqv * dt)); const mv = sp > .25; st.ph += dt * (mv ? 5.2 + sp * 1.55 : 0); if (!mv) st.ph += (Math.round(st.ph / Math.PI) * Math.PI - st.ph) * Math.min(1, dt * 9);
      const e = 1 - Math.exp(-dt * 10); st.amp += ((mv ? Math.min(1, .42 + sp * .11) : 0) - st.amp) * e; st.air += ((air ? 1 : 0) - st.air) * e; const s = Math.sin(st.ph), A = st.amp * .95;
      legs[0].rotation.x = s * A * (1 - st.air) - st.air * .7; legs[1].rotation.x = -s * A * (1 - st.air) + st.air * .45; arms[0].rotation.x = -s * A * 1.05 * (1 - st.air) - st.air * 2.2; arms[1].rotation.x = s * A * 1.05 * (1 - st.air) - st.air * 2.2; arms[0].rotation.z = -.05 - st.amp * .12 - st.air * .4; arms[1].rotation.z = .05 + st.amp * .12 + st.air * .4;
      const br = Math.sin(t * 2.2 + i) * .012 * (1 - st.amp); hip.position.y = Math.abs(Math.cos(st.ph)) * .09 * st.amp; hip.rotation.x = sp * .032; hip.rotation.z = Math.sin(st.ph) * .045 * st.amp; hip.rotation.y = s * .1 * st.amp; hip.scale.set(1 - st.sq * .5, 1 + st.sq + br, 1 - st.sq * .5);
      head.rotation.x = -hip.rotation.x * .8; head.rotation.y = -hip.rotation.y + (mv ? 0 : Math.sin(t * .7 + i * 2) * .28); head.rotation.z = -hip.rotation.z * .6; if (b.ears) b.ears.forEach((q, j) => { q.rotation.x = -.1 - sp * .06 + Math.abs(Math.cos(st.ph)) * .22 * st.amp + st.air * .5; q.rotation.z = j ? -.17 : .17; }); if (b.nose) b.nose.material.emissiveIntensity = 2.2 + Math.sin(t * 5) * .8;
      const sg = Math.sign(Math.cos(st.ph)) || 1; if (sg !== st.last) { st.last = sg; if (mv && !air) step?.(s > 0 ? 1 : -1); } st.blink -= dt; if (st.blink < 0) st.blink = 1.6 + Math.random() * 3.4; const y = st.blink < .1 ? .12 : 1; b.eyes.forEach(q => { q.scale.y = y; });
    }
  };
}

/* 탈락한 사람이 타는 눈구름 */
export function makeCloud(i) {
  const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: light(CHARS[i].c, .62), roughness: 1, sheen: 1, sheenColor: col('#ffffff'), emissive: col(CHARS[i].c), emissiveIntensity: .22 });
  [[0, 0, 0, .8], [.75, -.1, 0, .56], [-.75, -.1, .05, .6], [.35, .35, -.1, .58], [-.35, .3, .1, .55], [0, -.12, .45, .55], [.1, -.1, -.45, .5]].forEach(([x, y, z, s]) => g.add(ball(m, [x, y, z], s)));
  face(g, { y: .05, z: .97, gap: .24, s: .1 });
  g.traverse(o => { o.receiveShadow = false; });
  return g;
}
