// 1980년대 신시가지 아파트를 실제 사진과 거리뷰를 보고 옮긴 모델.
// 세 종류: A 15층 계단식(긴 동), B 15층 복도식(승강기 탑 두 개), C 5층 계단식(초록 기와지붕)
import * as THREE from 'three';
import { V, C, sr, rr, NOISE, surf, plain, snowMat, merge, at, cnv, lumpy, needleMat, reseed, RoundedBoxGeometry , DAY, glow } from './kit.js';
import { bushParts } from './model.js';

export const FH = 1.96;                                  // 층 높이 2.8m
export const kindOf = b => !b.apt ? 'S' : b.f <= 6 ? 'C' : b.L > 50 ? 'A' : 'B';
export const unitW = k => ({ A: 9.1, B: 5.6, C: 6.1 }[k] || 6);

/* 창·문 한 장. 색 채널: r 불빛, g 색온도, b 종류(정수부)+무늬(소수부) */
const winMat = (FOGF, FD) => new THREE.ShaderMaterial({
  uniforms: { fd: FD, dy: DAY, t: { value: 0 } }, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 u,s; varying vec3 k,wv; varying float d,sl; void main(){u=uv;k=instanceColor;s=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));mat4 m=modelMatrix*instanceMatrix;vec4 w=m*vec4(position,1.);vec3 n=normalize(mat3(m)*vec3(0.,0.,1.));sl=max(dot(n,vec3(.44,.6,.67)),0.);vec3 v=normalize(cameraPosition-w.xyz);wv=vec3(dot(v,normalize(m[0].xyz)),v.y,dot(v,n));vec4 p=viewMatrix*w;d=-p.z;gl_Position=projectionMatrix*p;}',
  fragmentShader: NOISE + FOGF + `varying vec2 u,s; varying vec3 k,wv; varying float d,sl;
  void main(){ vec2 p=(u-.5)*s; float ty=floor(k.b+.001),q=fract(k.b); vec2 e=s*.5-abs(p); float ed=min(e.x,e.y),aw=max(fwidth(p.x),fwidth(p.y))+.002; bool on=k.r>.5; vec3 lc=k.g>.5?vec3(1.05,.72,.4):vec3(.84,.94,1.1);
    float fr=.03+.97*pow(1.-abs(wv.z),4.); vec3 sky=mix(vec3(.02,.026,.06),vec3(.17,.12,.17),smoothstep(-.3,.4,-wv.y))*(.3+fr*1.5); float dl=.36+.95*sl; if(dy>.5){lc=vec3(.95);sky=mix(vec3(.34,.35,.38),vec3(.50,.64,.86),smoothstep(-.25,.3,-wv.y+.12*vn(u*3.+q*20.)))*(.16+fr*.9);} vec3 c;
    if(ty<.5||ty>2.5){ // 미닫이창, 계단실 창
      float n=max(2.,floor(s.x/.8+.5)),px=(u.x*n); float mu=abs(fract(px)-.5); mu=(.5-mu)/n*s.x; float bal=step(1.35,s.y); float mr=bal*(1.-smoothstep(.03,.03+aw,abs(u.y-.42)*s.y));
      float cf=.62+.25*sin(u.x*s.x*22.+3.*sin(u.x*s.x*5.+q*9.)); float cw=ty>2.5?-.1:mix(-.05,1.1,q); float cu=smoothstep(cw,cw-.06,abs(u.x-.5)*2.<0.?0.:1.-abs(u.x-.5)*2.); vec3 room=lc*(.32+.5*smoothstep(0.,1.,u.y))*(ty>2.5?.55:1.);
      vec3 cc=mix(vec3(.86,.8,.7),vec3(.6,.66,.72),step(.5,fract(q*7.)))*cf; c=on?mix(room*.7,cc*lc*(.5+.3*u.y),cu):mix(vec3(.008,.011,.02),cc*.07,cu*.8); if(dy>.5)c=mix(vec3(.045,.05,.058),cc*.62*dl,cu*.85); c+=sky;
      float f=max(max(1.-smoothstep(.055,.055+aw,ed),1.-smoothstep(.022,.022+aw,mu)),mr); vec3 fc=mix(vec3(.5,.52,.56),vec3(.2,.2,.22),step(.72,fract(q*13.)))*(dy>.5?1.15*dl:.2); c=mix(c,fc+(on&&dy<.5?lc*.05:vec3(0.)),f); }
    else if(ty<1.5){ // 세대 현관문
      vec3 dc=mix(vec3(.24,.3,.28),vec3(.34,.27,.2),step(.6,q))*(dy>.5?1.3*dl:.22); float pn=max(1.-smoothstep(.03,.03+aw,abs(e.x-.09)),1.-smoothstep(.03,.03+aw,abs(e.y-.12))); c=dc*(1.-.35*pn); c+=lc*.1*(on?1.:.25)*(1.-dy); c=mix(c,vec3(.55,.5,.3)*.5,1.-smoothstep(.028,.028+aw,length(p-vec2(s.x*.34,-.05)))); c*=1.-.6*(1.-smoothstep(.02,.02+aw,ed)); }
    else { // 1층 공동현관 유리문
      float mu=abs(abs(p.x)-s.x*.25),ce=abs(p.x); vec3 in_=vec3(1.05,.86,.58)*(.55+.6*smoothstep(.0,1.,u.y)); float mb=step(.12,abs(p.x))*step(abs(p.x),s.x*.38)*step(.42,u.y)*step(u.y,.72)*(.5+.5*step(.5,fract(p.x*7.))*step(.4,fract(u.y*9.))); in_=mix(in_,vec3(.32,.34,.36),mb*.7); in_*=.75+.25*vn(p*3.); c=in_*(1.-.62*dy)+sky*.6; float f=max(1.-smoothstep(.06,.06+aw,ed),1.-smoothstep(.035,.035+aw,ce)); f=max(f,1.-smoothstep(.025,.025+aw,abs(u.y-.8)*s.y)); c=mix(c,vec3(.05,.055,.06),f); float hd=(1.-smoothstep(.018,.018+aw,abs(ce-.13)))*step(.3,u.y)*step(u.y,.55); c=mix(c,vec3(.6),hd); }
    gl_FragColor=vec4(fogit(c,d),1.); }`
});

/* 울타리 한 토막: 네모나게 다듬은 사철나무 */
const hedgeParts = () => {
  reseed(61); const P = [], N = [], U = [], K = [], A = [], I = [], m = new THREE.Matrix4(), q = V(), n = V(); const S = [.82, .42, .4];
  for (let i = 0; i < 112; i++) { const f = sr() * 10 | 0; let x = rr(-1, 1), y = rr(-1, 1), z = rr(-1, 1); if (f < 4) { y = 1; n.set(0, 1, 0); } else if (f < 9) { z = f % 2 ? 1 : -1; n.set(0, .15, z); } else { x = sr() < .5 ? 1 : -1; n.set(x, .1, 0); } n.normalize(); m.lookAt(V(), n.clone().negate().add(V(rr(-.6, .6), rr(-.4, .6), rr(-.6, .6))), V(0, 1, .01)).multiply(new THREE.Matrix4().makeRotationZ(rr(0, 6.28))); const b = P.length / 3, sc = rr(.4, .58), c = rr(.6, 1.1); for (const [a, e] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { q.set(a * sc, e * sc, 0).applyMatrix4(m).add(V(x * S[0], y * S[1], z * S[2])); P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); U.push(a + .5, e + .5); K.push(c, c, c); A.push(.55 + .45 * Math.max(0, n.y)); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('aI', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I);
  const sn = new RoundedBoxGeometry(1.72, .2, .84, 2, .09); { const p = sn.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) * (1 + .5 * Math.sin(x * 4.1 + z * 6) * .5) + .45); p.setX(i, x * (1 - .06 * Math.abs(Math.sin(z * 9)))); } sn.computeVertexNormals(); }
  return { leaf: g, core: new THREE.BoxGeometry(1.5, .72, .66), snow: sn };
};

/* 우진각 기와지붕 */
const hipGeo = (L, D, h) => {
  const x = L / 2, z = D / 2, r = Math.max(.1, x - z), P = [], I = [], q = (a, b, c, d) => { const i = P.length / 3; P.push(...a, ...b, ...c, ...(d || c)); I.push(i, i + 1, i + 2); if (d) I.push(i, i + 2, i + 3); };
  q([-x, 0, z], [x, 0, z], [r, h, 0], [-r, h, 0]); q([x, 0, -z], [-x, 0, -z], [-r, h, 0], [r, h, 0]); q([x, 0, z], [x, 0, -z], [r, h, 0]); q([-x, 0, -z], [-x, 0, z], [-r, h, 0]); q([-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
};

let KIT;
export const aptKit = (FOGF, FD) => {
  if (KIT) return KIT; const jnt = 'float fy=fract((vWQ.y-.5)/1.96);float jl=min(fy,1.-fy)*1.96;diffuseColor.rgb*=1.-.28*(1.-smoothstep(.012,.03,jl))*(1.-abs(gN.y));', drip = 'diffuseColor.rgb*=1.-.26*smoothstep(.55,.9,vn(vec2(tq.x*6.,tq.y*.42)))*(1.-abs(gN.y));';
  const BP = bushParts(), HP = hedgeParts();
  const M = {
    wall: surf({ color: '#f3ead2', roughness: .93 }, { snow: .62, dirt: .38, bump: .35, scale: 1.1, extra: jnt + drip }),
    band: surf({ color: '#f7f0de', roughness: .9 }, { snow: .5, dirt: .34, bump: .3, scale: 1.4, extra: drip }),
    lime: surf({ color: '#d0d6ac', roughness: .92 }, { snow: .6, dirt: .4, bump: .35, scale: 1.1, extra: jnt + drip }),
    sash: surf({ color: '#c3c7cb', roughness: .42, metalness: .3 }, { snow: .5, dirt: .22, bump: .1 }),
    // 세로 살 난간
    rail: surf({ color: '#3a3f45', roughness: .5, metalness: .5, side: THREE.DoubleSide }, { snow: .9, dirt: .2, bump: .1, extra: 'if(vLP.y<.36&&vLP.y>-.40&&abs(vLP.y+.12)>.03&&fract(tq.x*6.4)>.3)discard;' }),
    corr: surf({ color: '#cfc9b8', roughness: .9 }, { snow: 2, dirt: .5, bump: .3, extra: 'float lu=floor(tq.x/2.8),lf=floor((vWQ.y-.5)/1.96); float lo=step(.52,h21(vec2(lu,lf)+7.)); vec2 lp=vec2(fract(tq.x/2.8)-.5,fract((vWQ.y-.5)/1.96)-.86)*vec2(2.8,1.96); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.6)*(1.-dy)*(lo*.62/(1.+3.2*dot(lp,lp))+.03);' }),
    ac: surf({ color: '#c8c9c4', roughness: .6 }, { snow: .35, dirt: .4, bump: .15 }), fan: plain('#1b1d20'),
    deck: surf({ color: '#2f9e78', roughness: .75 }, { snow: .86, dirt: .45, bump: .5 }), edge: surf({ color: '#3aa984', roughness: .7 }, { snow: .84, dirt: .35, bump: .3 }),
    tile: surf({ color: '#3c7a5c', roughness: .72 }, { snow: .74, dirt: .4, bump: .3, extra: 'float tw=abs(fract((abs(gN.x)>abs(gN.z)?vWQ.z:vWQ.x)*2.6)-.5); diffuseColor.rgb*=.55+.9*tw; diffuseColor.rgb*=.86+.14*step(.12,fract(vWQ.y*5.2));' }),
    eave: surf({ color: '#e9e3d4', roughness: .9 }, { snow: 2, dirt: .3, bump: .2 }),
    plant: surf({ color: '#8d897f', roughness: .95 }, { snow: .5, dirt: .75, bump: .6, extra: 'diffuseColor.rgb*=mix(1.,.42+.62*smoothstep(.12,.42,abs(fract(tq.x*3.3)-.5)),1.-abs(gN.y));' }),
    step: surf({ color: '#8f8a86', roughness: .9 }, { snow: .78, dirt: .5, bump: .4 }), dark: plain('#14161a', { roughness: .9 }), steel: surf({ color: '#5f676e', roughness: .5, metalness: .7 }, { snow: .45, dirt: .5, bump: .3 }),
    lampon: glow(new THREE.MeshBasicMaterial({ color: C('#ffe2b0').multiplyScalar(3.2) })), win: winMat(FOGF, FD),
    hcore: surf({ color: '#13241a', roughness: .95 }, { snow: 2, dirt: .7, bump: 1.2, scale: 3 }), hleaf: BP.mat, hsnow: snowMat()
  };
  const ub = new THREE.BoxGeometry(1, 1, 1), acG = new RoundedBoxGeometry(.6, .44, .24, 2, .03), fanG = merge([at(new THREE.CylinderGeometry(.16, .16, .02, 18), [-.1, 0, .125], [Math.PI / 2, 0, 0]), ...[.07, .12, .155].map(r => at(new THREE.TorusGeometry(r, .006, 4, 18), [-.1, 0, .137]))]);
  const G = { win: new THREE.PlaneGeometry(1, 1), ac: acG, fan: fanG, hcore: HP.core, hleaf: HP.leaf, hsnow: HP.snow };
  return KIT = { M, G: k => G[k] || ub, shadow: k => /wall|band|lime|deck|plant|eave|dark/.test(k) };
};

/* 측벽 그림: 황토색 사선과 금색 동 번호 */
export const signTex = (n, name, low) => cnv(low ? 512 : 768, low ? 512 : 1280, (g, W, H) => {
  W = g.canvas.width; H = g.canvas.height; g.fillStyle = '#f3ead2'; g.fillRect(0, 0, W, H);
  if (!low) { g.fillStyle = '#d2bf8e'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H * .30); g.lineTo(0, H * .56); g.fill(); g.fillStyle = '#e4d8b4'; g.beginPath(); g.moveTo(0, H * .56); g.lineTo(W, H * .30); g.lineTo(W, H * .345); g.lineTo(0, H * .62); g.fill(); }
  g.strokeStyle = 'rgba(70,60,40,.25)'; g.lineWidth = 3; const st = H / (low ? 3 : 7); for (let y = st; y < H; y += st) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  for (let i = 0; i < 46; i++) { g.fillStyle = 'rgba(60,45,25,.05)'; g.fillRect(sr() * W, sr() * H * .3, rr(2, 7), rr(80, H * .6)); }
  if (!n) return; const y = low ? H * .52 : H * .31, big = low ? 210 : 330, sm = low ? 130 : 200, fam = '"Montserrat","Malgun Gothic","Apple SD Gothic Neo",sans-serif'; g.textBaseline = 'alphabetic'; const a = n[0], b = n.slice(1); g.font = `800 ${big}px ${fam}`; const wa = g.measureText(a).width; g.font = `800 ${sm}px ${fam}`; const wb = g.measureText(b).width, x = (W - wa - wb - 8) / 2;
  const put = (t, px, py, f) => { g.font = f; g.lineWidth = 12; g.strokeStyle = '#f4efe0'; g.lineJoin = 'round'; g.strokeText(t, px, py); g.fillStyle = low ? '#8a6a2c' : '#96742a'; g.fillText(t, px, py); }; g.textAlign = 'left'; put(a, x, y, `800 ${big}px ${fam}`); put(b, x + wa + 8, y, `800 ${sm}px ${fam}`); if (name && !low) put(name, x + wa + 12, y - sm * .86, `700 ${sm * .4}px ${fam}`);
});
export const plateTex = t => cnv(256, 72, g => { g.fillStyle = '#1d4f8f'; g.fillRect(0, 0, 256, 72); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(5, 5, 246, 62); g.fillStyle = '#fff'; g.font = '800 40px "Malgun Gothic","Apple SD Gothic Neo",sans-serif'; g.textAlign = 'center'; g.fillText(t, 128, 51); });

/* 한 동 짓기. put(종류, 위치, 크기, 회전, 색) 은 동 중심 좌표계 */
export function buildApt({ b, kind, W, D, H, fl, units, y0, put, mesh, sign, plate, solid }) {
  const K = aptKit(), zf = D / 2, zb = -D / 2, uw = W / units, fy = i => y0 + i * FH, R1 = sr, col = (r, g, t) => new THREE.Color().setRGB(r, g, t, THREE.LinearSRGBColorSpace), lit = p => R1() < p ? 1 : 0, win = (x, y, z, w, h, back, t = 0, p = .5) => put('win', [x, y, z], [w, h, 1], [0, back ? Math.PI : 0, 0], col(lit(p), R1(), t + R1() * .98));
  const ent = []; // 현관 위치(앞/뒤)
  const planter = (x0, x1, z, s, dep, gaps = []) => { // 세로 골 콘크리트 화단 + 울타리
    gaps = gaps.filter(g => g > x0 && g < x1).sort((a, c) => a - c); let a = x0; const seg = (p, q) => { const l = q - p; if (l < 1.2) return; const c = (p + q) / 2, zc = z + s * dep / 2; put('plant', [c, .36, zc], [l, .72, dep]); put('hsnowbed', [c, .73, zc], [l - .16, .06, dep - .16]); solid(c, zc, l / 2, dep / 2, 1.5); const n = Math.max(1, Math.round(l / 1.62)); for (let i = 0; i < n; i++) { const hx = p + (i + .5) * l / n, k = rr(.86, 1.06), sc = [l / n / 1.62, k * .92, .82]; for (const h of ['hcore', 'hleaf', 'hsnow']) put(h, [hx, .72 + .36 * k, z + s * (dep - .42)], sc); } };
    for (const g of gaps) { seg(a, g - .95); a = g + .95; } seg(a, x1);
  };
  const porch = (x, z, s, w = 2.3) => { ent.push([x, s]); put('band', [x, 1.72, z + s * .62], [w + .5, .17, 1.35]); for (const k of [-1, 1]) put('wall', [x + k * (w / 2 + .1), .86, z + s * .3], [.2, 1.72, .7]); put('win', [x, .84, z + s * .06], [w - .1, 1.6, 1], [0, s < 0 ? Math.PI : 0, 0], col(1, .8, 2.3)); put('lampon', [x, 1.6, z + s * .5], [.5, .05, .22]); put('step', [x, .07, z + s * .9], [w + .3, .16, 1.7]); if (plate) plate(x, 1.94, z + s * 1.31, s); };

  if (kind === 'A') {
    const cores = units / 2, cw = W / cores; put('wall', [0, H / 2, -.15], [W, H, D - .3]);
    for (let i = 0; i <= fl; i++) { const y = fy(i); put('band', [0, y + (i === fl ? .1 : .16), zf + .12], [W + .06, i === fl ? .5 : .38, .26]); }
    for (let u = 0; u <= units; u++) if (u % 2 === 0 || u === units) put('wall', [-W / 2 + u * uw, H / 2, zf + .16], [.5, H, .34]);
    for (let u = 0; u < units; u++) { const x = -W / 2 + u * uw; for (const [p, w] of [[.255, .05], [.745, .05]]) put('wall', [x + uw * p, H / 2, zf + .08], [uw * w, H, .18]); for (const p of [.04, .14, .235, .275, .385, .5, .615, .725, .765, .86, .955]) put('sash', [x + uw * p, H / 2, zf + .06], [.05, H, .09]); }
    for (let i = 0; i < fl; i++) for (let u = 0; u < units; u++) { const x = -W / 2 + u * uw, y = fy(i); put('rail', [x + uw * .5, y + .78, zf + .36], [uw * .46, .78, .05]); put('band', [x + uw * .5, y + .36, zf + .26], [uw * .48, .1, .3]); for (const k of [-.23, .23]) put('rail', [x + uw * (.5 + k), y + .78, zf + .24], [.24, .78, .05], [0, Math.PI / 2, 0]); for (const p of [.14, .86]) { put('band', [x + uw * p, y + .56, zf + .1], [uw * .2, .66, .2]); } if (i && R1() < .62) { const ax = x + uw * rr(.33, .66); put('ac', [ax, y + .76, zf + .53]); put('fan', [ax, y + .76, zf + .53]); } }
    for (let c = 0; c < cores; c++) { // 계단실: 연두색 골과 작은 창
      const x = -W / 2 + (c + .5) * cw; put('lime', [x, H / 2 + .2, zf + .15], [1.8, H + .4, .3]); for (const k of [-1, 1]) put('wall', [x + k * 1.03, H / 2 + .2, zf + .36], [.26, H + .4, .8]); for (let i = 1; i < fl; i++) win(x, fy(i) + .3, zf + .31, .8, .8, 0, 3, .6); porch(x, zf + .3, 1);
      // 뒤쪽: 반듯한 벽, 작은 창, 유리 발코니 줄
      for (const s of [-1, 1]) { const bx = x + s * cw * .27; put('dark', [bx, H / 2, zb - .02], [1.86, H - .4, .1]); for (let i = 0; i < fl; i++) { win(bx, fy(i) + 1.12, zb - .5, 1.7, 1.3, 1, 0, .34); put('band', [bx, fy(i) + .2, zb - .26], [1.96, .42, .56]); for (const q of [-1, 1]) put('sash', [bx + q * .86, fy(i) + 1.12, zb - .26], [.06, 1.34, .5]); } for (const [q, w] of [[.10, .95], [.40, 1.05], [.46, 0]]) if (w) for (let i = 0; i < fl; i++) win(x + s * cw * q, fy(i) + 1.14, zb - .035, w, .82, 1, 0, .42); }
      for (let i = 1; i < fl; i++) win(x, fy(i) + .4, zb - .035, .62, .62, 1, 3, .4);
      for (const [q, w, h, d] of [[-1.75, 3.1, 2.9, 4.0], [1.75, 2.9, 2.5, 3.6]]) { put('wall', [x + q, H + h / 2 + .1, -.3], [w, h, d]); put('band', [x + q, H + h + .18, -.3], [w + .24, .2, d + .24]); put('dark', [x + q, H + .85, -.3 + d / 2 + .01], [.8, 1.4, .03]); }
    }
    planter(-W / 2 + .4, W / 2 - .4, zf + .5, 1, 1.7, ent.map(e => e[0]));
  } else if (kind === 'B') {
    const cd = 1.05, zc = zb + cd, sh = W > 38 ? [-.25, .25] : [0]; put('wall', [0, H / 2, cd / 2 - .1], [W, H, D - cd - .2]); put('corr', [0, H / 2, zc - .03], [W - .1, H, .1]);
    // 남쪽: 발코니와 창
    for (let i = 0; i <= fl; i++) { const y = fy(i); put('band', [0, y + (i === fl ? .1 : .16), zf + .12], [W + .06, i === fl ? .5 : .36, .26]); }
    for (let u = 0; u <= units; u++) put('wall', [-W / 2 + u * uw, H / 2, zf + .15], [u % 2 ? .3 : .46, H, .32]);
    for (let u = 0; u < units; u++) { const x = -W / 2 + u * uw; put('wall', [x + uw * .635, H / 2, zf + .1], [uw * .05, H, .2]); for (const p of [.05, .19, .33, .47, .61, .66, .8, .94]) put('sash', [x + uw * p, H / 2, zf + .06], [.045, H, .09]); }
    for (let i = 0; i < fl; i++) for (let u = 0; u < units; u++) { const x = -W / 2 + u * uw, y = fy(i), sl = sh.some(s => Math.abs(W * s - x) < .5) ? .2 : .05, rc = (sl + .61) / 2, rw = .61 - sl; put('rail', [x + uw * rc, y + .74, zf + .34], [uw * rw, .74, .05]); put('band', [x + uw * rc, y + .34, zf + .25], [uw * (rw + .02), .1, .28]); put('band', [x + uw * .8, y + .58, zf + .1], [uw * .29, .62, .2]); if (i && R1() < .55) { const ax = x + uw * rr(.28, .5); put('ac', [ax, y + .72, zf + .5]); put('fan', [ax, y + .72, zf + .5]); } }
    for (const s of sh) { const x = W * s; put('lime', [x, H / 2 + .2, zf + .15], [1.6, H + .4, .38]); for (const k of [-1, 1]) put('wall', [x + k * .93, H / 2 + .2, zf + .36], [.26, H + .4, .8]); for (let i = 1; i < fl; i++) win(x, fy(i) + .3, zf + .35, .72, .78, 0, 3, .62); porch(x, zf + .33, 1, 1.4); }
    // 북쪽: 열린 복도
    for (let i = 0; i < fl; i++) { const y = fy(i); put('band', [0, y + .52, zb + .06], [W, .98, .13]); put('band', [0, y + .05, zb + cd / 2], [W, .13, cd]); for (let u = 0; u < units; u++) { const x = -W / 2 + u * uw, l = R1() < .3; put('win', [x + uw * .3, y + .86, zc - .1], [.66, 1.46, 1], [0, Math.PI, 0], col(l ? 1 : 0, .8, 1 + R1() * .98)); win(x + uw * .66, y + 1.16, zc - .1, 1.1, .74, 1, 0, .38); } }
    for (let u = 0; u <= units; u += 2) put('band', [-W / 2 + u * uw, H / 2, zb + cd / 2], [.16, H, cd + .1]); put('band', [0, H - .12, zb + .06], [W, .5, .14]);
    for (const e of [-1, 1]) for (let i = 0; i < fl; i++) for (let q = 0; q < 2; q++) if (R1() < .9) win(e * (W / 2 - uw * (.5 + q)), fy(i) + 1.44, zb + .02, uw - .3, .84, 1, 0, .2);
    for (const s of sh) { const x = W * s; const hh = H + 3.3; put('lime', [x, hh / 2, zb - .75], [3.1, hh, 2.1]); put('wall', [x, hh + .55, zb - .75], [3.5, 1.5, 2.5]); put('band', [x, hh + 1.36, zb - .75], [3.7, .16, 2.7]); win(x, hh + .6, zb - 2.015, .8, .7, 1, 3, .8); for (let i = 1; i < fl; i++) if (i % 2) win(x, fy(i) + .4, zb - 1.815, .5, .8, 1, 3, .5); porch(x, zb - 1.8, -1, 1.9); solid(x, zb - .75, 1.6, 1.1); put('wall', [x + (s < 0 ? 3.7 : -3.7), H + 1.35, 0], [3.0, 2.6, 3.6]); put('band', [x + (s < 0 ? 3.7 : -3.7), H + 2.72, 0], [3.24, .2, 3.84]); }
    planter(-W / 2 + .4, W / 2 - .4, zf + .5, 1, b.me ? 1.05 : 1.7, sh.map(s => W * s));
  } else { // C
    const cores = Math.max(1, Math.round(units / 2)), cw = W / cores; put('wall', [0, H / 2, -.05], [W, H, D - .1]);
    for (let i = 0; i <= fl; i++) put('band', [0, fy(i) + .1, zf + .06], [W, .3, .14]);
    for (let u = 0; u < units; u++) { const x = -W / 2 + u * uw; put('wall', [x + uw * .635, H / 2, zf + .08], [uw * .05, H, .16]); put('wall', [x, H / 2, zf + .09], [.44, H, .2]); for (const p of [.05, .19, .33, .47, .61, .66, .8, .94]) put('sash', [x + uw * p, H / 2, zf + .05], [.045, H, .08]); for (let i = 0; i < fl; i++) { const y = fy(i), q = .8; put('band', [x + uw * .33, y + .22, zf + q / 2], [uw * .6, .14, q]); put('rail', [x + uw * .33, y + .66, zf + q], [uw * .6, .76, .05]); for (const k of [.03, .63]) { put('rail', [x + uw * k, y + .66, zf + q / 2], [q, .76, .05], [0, Math.PI / 2, 0]); put('sash', [x + uw * k, y + 1.1, zf + q], [.06, 1.64, .06]); } for (const k of [.18, .33, .48]) put('sash', [x + uw * k, y + 1.46, zf + q], [.045, .9, .05]); put('sash', [x + uw * .33, y + 1.9, zf + q], [uw * .6, .07, .07]); put('band', [x + uw * .8, y + .56, zf + .08], [uw * .29, .64, .16]); if (R1() < .5) { const ax = x + uw * rr(.14, .5); put('ac', [ax, y + .66, zf + q + .17]); put('fan', [ax, y + .66, zf + q + .17]); } } }
    put('wall', [W / 2, H / 2, zf + .09], [.44, H, .2]);
    for (let c = 0; c < cores; c++) { // 뒤쪽 계단실: 연두색으로 들어간 벽, 지붕을 뚫고 솟은 기둥, 유리 발코니
      const x = -W / 2 + (c + .5) * cw; put('lime', [x, H / 2, zb - .03], [2.7, H, .1]); for (const k of [-1, 1]) { put('band', [x + k * 1.5, H / 2 + .6, zb - .3], [.5, H + 1.5, .72]); put('tile', [x + k * 1.5, H + 1.42, zb - .3], [.72, .16, .94]); }
      for (let i = 1; i < fl; i++) win(x, fy(i) + .2, zb - .09, 1.0, .72, 1, 3, .6); porch(x, zb - .1, -1, 2.1);
      for (const s of [-1, 1]) { const bx = x + s * 2.75; for (let i = 0; i < fl; i++) { const y = fy(i); put('band', [bx, y + .2, zb - .42], [1.9, .16, .84]); put('rail', [bx, y + .62, zb - .84], [1.9, .7, .05]); for (const q of [-1, 1]) { put('rail', [bx + q * .93, y + .62, zb - .42], [.84, .7, .05], [0, Math.PI / 2, 0]); } win(bx, y + 1.36, zb - .82, 1.84, 1.0, 1, 0, .4); put('dark', [bx, y + 1.1, zb - .06], [1.8, 1.6, .06]); put('band', [bx, y + 1.92, zb - .42], [1.96, .1, .9]); win(x + s * (cw * .5 - .95), y + 1.18, zb - .03, 1.05, .84, 1, 0, .42); } }
    }
    const h = 1.75, rg = hipGeo(W + 1.7, D + 1.9, h); mesh(rg, K.M.tile, [0, H + .14, 0]); put('eave', [0, H + .1, 0], [W + 1.5, .1, D + 1.7]); put('tile', [0, H + .14 + h, 0], [Math.max(.4, W - D), .22, .3]);
    planter(-W / 2 + .3, W / 2 - .3, zf + 1.05, 1, 1.5, [-W * .2, W * .24]); for (let c = 0; c < cores; c++) { const x = -W / 2 + (c + .5) * cw; planter(x - cw / 2 + .5, x - 2, zb - 1.1, -1, .85); planter(x + 2, x + cw / 2 - .5, zb - 1.1, -1, .85); }
  }
  if (kind !== 'C') { // 초록 우레탄 옥상
    put('deck', [0, H + .06, 0], [W - .2, .12, D - .2]); for (const s of [-1, 1]) { put('wall', [0, H + .4, s * (D / 2 - .1)], [W + .1, .72, .2]); put('edge', [0, H + .78, s * (D / 2 - .1)], [W + .16, .07, .28]); put('wall', [s * (W / 2 - .1), H + .4, 0], [.2, .72, D + .1]); put('edge', [s * (W / 2 - .1), H + .78, 0], [.28, .07, D + .16]); }
  }
  for (const s of [-1, 1]) sign(s);
  solid(0, 0, W / 2 + .1, D / 2 + .15); return ent;
}

/* 관리동·어린이집·상가 같은 낮은 건물 */
export function buildLow({ W, D, H, fl, put, mesh, name, solid }) {
  const col = (r, g, t) => new THREE.Color().setRGB(r, g, t, THREE.LinearSRGBColorSpace); put('wall', [0, H / 2, 0], [W, H, D]); put('deck', [0, H + .05, 0], [W - .2, .1, D - .2]); for (const s of [-1, 1]) { put('wall', [0, H + .3, s * (D / 2 - .08)], [W + .1, .6, .16]); put('edge', [0, H + .62, s * (D / 2 - .08)], [W + .16, .06, .24]); put('wall', [s * (W / 2 - .08), H + .3, 0], [.16, .6, D]); put('edge', [s * (W / 2 - .08), H + .62, 0], [.24, .06, D]); }
  for (const [len, off, r, ax] of [[W, D / 2, 0, 0], [W, D / 2, Math.PI, 0], [D, W / 2, Math.PI / 2, 1], [D, W / 2, -Math.PI / 2, 1]]) { const n = Math.max(1, Math.round(len / 2.7)), s = r === 0 || r === Math.PI / 2 ? 1 : -1; for (let i = 0; i < n; i++) for (let f = 0; f < fl; f++) { const a = -len / 2 + (i + .5) * len / n, y = .5 + f * FH + 1.05, dr = f === 0 && i === (n >> 1) && !ax; put('win', ax ? [s * (off + .02), y, a] : [a, dr ? .95 : y, s * (off + .02)], [dr ? 1.9 : 1.8, dr ? 1.7 : 1.0, 1], [0, r, 0], col(sr() < .6 ? 1 : 0, sr(), dr ? 2.2 : sr() * .98)); } for (let f = 1; f < fl; f++) if (!ax) put('band', [0, .5 + f * FH, s * (off + .03)], [W, .22, .1]); }
  if (name) { const t = cnv(1024, 128, g => { g.fillStyle = '#1f5f43'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.font = '800 78px "Malgun Gothic","Apple SD Gothic Neo",sans-serif'; g.textAlign = 'center'; g.fillText(name, 512, 92, 980); }), w = Math.min(W * .6, 8), m = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .7 }); for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(w, w / 8), m, [0, Math.min(H - .3, 2.35), s * (D / 2 + .08)], [0, s < 0 ? Math.PI : 0, 0]); }
  solid(0, 0, W / 2 + .1, D / 2 + .1);
}
