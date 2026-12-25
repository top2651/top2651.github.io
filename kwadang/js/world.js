// 무대: 눈 내린 밤의 아파트 단지. 하늘(오로라)·눈밭(자국이 남음)·연못·아파트·나무·조명
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const R = 12.2;                         // 경기장 반지름
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;
const SKY = NOISE + `
vec3 sky(vec3 d,float t){
  float y=max(d.y,0.);
  vec3 c=mix(vec3(.075,.06,.22),vec3(.02,.04,.17),smoothstep(0.,.26,y));
  c=mix(c,vec3(.012,.018,.085),smoothstep(.28,.95,y));
  c+=vec3(.9,.27,.3)*exp(-y*17.)*.26;
  vec2 p=d.xz/(max(d.y,0.)+.22); vec3 au=vec3(0.);
  for(int i=0;i<3;i++){float fi=float(i);
    vec2 q=p*(.42+fi*.13)+vec2(t*.013+fi*2.3,fi*3.7);
    float w=fbm(q*1.1+t*.025);
    float n=vn(q*vec2(.8,1.5)+w*1.5);
    float band=smoothstep(.13,.0,abs(n-.5)); band*=band;
    float rays=.45+.75*vn(vec2(q.x*15.+w*9.,t*.35+fi*5.));
    vec3 k=mix(vec3(.03,1.,.6),vec3(.5,.16,1.),clamp(fi*.5+w*.7-.55,0.,1.));
    au+=band*rays*k;}
  c+=au*smoothstep(.04,.2,d.y)*(1.-.75*smoothstep(.6,1.,d.y))*.95;
  return c;}`;
const FOG_C = new THREE.Color('#25275f'), FOG_D = .0098;
const FOGF = `vec3 fogit(vec3 c,float d){return mix(c,vec3(${FOG_C.r.toFixed(4)},${FOG_C.g.toFixed(4)},${FOG_C.b.toFixed(4)}),1.-exp(-d*d*${(FOG_D * FOG_D).toFixed(8)}));}`;

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), rnd = (a, b) => a + Math.random() * (b - a);
let seed = 7; const sr = () => (seed = (seed * 16807) % 2147483647) / 2147483647, srr = (a, b) => a + sr() * (b - a);

/* 위를 보는 면에 저절로 눈이 쌓이는 재질 */
export const snowy = (m, edge = .45, thick = 1) => {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWN,vWQ;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { mat4 mm=modelMatrix;
      #ifdef USE_INSTANCING
        mm=modelMatrix*instanceMatrix;
      #endif
      vWN=normalize(mat3(mm)*objectNormal); vWQ=(mm*vec4(transformed,1.)).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWN,vWQ;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float sn=smoothstep(${edge.toFixed(2)},${(edge + .16).toFixed(2)},normalize(vWN).y+(vn(vWQ.xz*3.1+vWQ.y*2.)-.5)*.55)*${thick.toFixed(2)};
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.87,1.),sn);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.93,sn);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-sn;');
  };
  m.customProgramCacheKey = () => 'snowy' + edge + thick;
  return m;
};
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o });
const add = (p, g, m, pos = [0, 0, 0], rot, sc) => { const o = new THREE.Mesh(g, m); o.position.set(...pos); if (rot) o.rotation.set(...rot); if (sc) o.scale.set(...sc); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const inst = (g, m, list, colors) => { const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((x, i) => { o.setMatrixAt(i, x); if (colors) o.setColorAt(i, colors[i]); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; };
const M = (p, r = [0, 0, 0], s = [1, 1, 1]) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...s));

/* ───── 눈 자국 기록판 ───── */
class Trails {
  constructor(size = 1024, span = 44) {
    this.span = span;
    this.rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter });
    this.cam = new THREE.OrthographicCamera(-span / 2, span / 2, span / 2, -span / 2, -10, 10);
    this.scene = new THREE.Scene(); this.fadeS = new THREE.Scene();
    this.fade = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .004, depthTest: false }));
    this.fadeS.add(this.fade);
    this.max = 40; this.n = 0;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u; void main(){float r=length(u);float d=1.-smoothstep(.5,.74,r);float rim=smoothstep(.62,.8,r)*(1.-smoothstep(.82,1.,r));gl_FragColor=vec4(d,rim,0.,1.);}'
    });
    this.im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, this.max); this.im.frustumCulled = false; this.scene.add(this.im);
    this.mx = new THREE.Matrix4(); this.first = true;
  }
  stamp(x, z, r) { if (this.n < this.max) { this.mx.makeScale(r * 2, r * 2, 1).setPosition(x, -z, 0); this.im.setMatrixAt(this.n++, this.mx); } }
  render(ren, dt) {
    const old = ren.getRenderTarget(), ac = ren.autoClear; ren.setRenderTarget(this.rt); ren.autoClear = false;
    if (this.first) { ren.setClearColor(0, 1); ren.clear(); this.first = false; }
    this.fade.material.opacity = Math.min(1, dt * (this.wipe ? 3 : .045)); ren.render(this.fadeS, this.cam);
    this.im.count = this.n; if (this.n) { this.im.instanceMatrix.needsUpdate = true; ren.render(this.scene, this.cam); }
    this.n = 0; ren.setRenderTarget(old); ren.autoClear = ac;
  }
}

/* ───── 전나무 ───── */
const pineGeo = (n, H, RB, seedv, sides = 6) => {
  seed = seedv; const gs = [];
  const trunk = new THREE.CylinderGeometry(H * .022, H * .04, H * .22, 8).toNonIndexed(); trunk.translate(0, H * .06, 0); paint(trunk, C('#4a2f22')); gs.push(trunk);
  for (let i = 0; i < n; i++) {
    const t = Math.pow((i + .5) / n, .82), y = H * (.12 + .86 * t), rr = RB * Math.pow(1 - t, .92) * srr(.78, 1.08) + .02 * H, a = i * 2.39996 + srr(-.2, .2), len = Math.max(.1 * H, rr * .95);
    const g = new THREE.ConeGeometry(len * srr(.2, .27), len, sides, 1).toNonIndexed();
    g.rotateX(Math.PI / 2 + srr(.18, .42)); g.scale(1, .55, 1); g.translate(0, 0, len * .5); g.rotateY(-a + Math.PI / 2 + srr(-.1, .1));
    g.translate(Math.cos(a) * (rr - len * .8), y, Math.sin(a) * (rr - len * .8));
    paint(g, C('#0f5a45').lerp(C('#1f8a5c'), sr()).multiplyScalar(srr(.65, 1.1))); gs.push(g);
  }
  const top = new THREE.ConeGeometry(H * .035, H * .14, 7).toNonIndexed(); top.translate(0, H, 0); paint(top, C('#1f8a5c')); gs.push(top);
  gs.forEach(g => g.deleteAttribute('uv'));
  const g = mergeGeometries(gs); g.computeVertexNormals(); return g;
};
function paint(g, c) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }

/* ───── 반짝이 전구(점) ───── */
export const ledPoints = (pos, cols, size = 1, tw = 1) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, s: { value: size }, h: { value: 1 }, tw: { value: tw } }, vertexColors: true,
    vertexShader: `uniform float t,s,h,tw; varying vec3 c; void main(){vec4 m=modelViewMatrix*vec4(position,1.);float ph=fract(sin(dot(position,vec3(12.9,78.2,37.7)))*4375.5);
      float k=mix(1.,.45+.75*pow(.5+.5*sin(t*(1.6+ph*2.)+ph*40.),2.),tw); c=color*k; gl_Position=projectionMatrix*m; gl_PointSize=max(1.5,s*h*.085/-m.z);}`,
    fragmentShader: `varying vec3 c; void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-r),2.6);float k=smoothstep(.3,.12,r);gl_FragColor=vec4(c*(a*.8+k*2.6),1.);}`
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
};

/* ───── 아파트 창문: 유리 너머에 방이 실제로 있는 것처럼 보이는 셰이더 ───── */
const roomMat = (units, floors, W, H) => new THREE.ShaderMaterial({
  uniforms: { n: { value: new THREE.Vector2(units * 2, floors) }, cell: { value: V(W / units / 2, H / floors, 2.4) }, cam: { value: V(0, 0, 1) }, home: { value: new THREE.Vector2(-9, -9) }, t: { value: 0 }, sd: { value: srr(0, 90) } },
  vertexShader: 'varying vec2 u; varying vec3 l; varying float d; void main(){u=uv;l=position;vec4 m=modelViewMatrix*vec4(position,1.);d=-m.z;gl_Position=projectionMatrix*m;}',
  fragmentShader: NOISE + FOGF + `
  uniform vec2 n,home; uniform vec3 cell,cam; uniform float t,sd; varying vec2 u; varying vec3 l; varying float d;
  void main(){
    vec2 q=u*n,id=floor(q),f=fract(q); vec2 un=vec2(floor(id.x/2.),id.y);
    bool mine=un.x==home.x&&un.y==home.y; float hU=h21(un+sd),hC=h21(id+sd*1.7);
    vec3 rd=normalize(l-cam)/cell; rd.z=-rd.z; vec3 o=vec3(f,0.);
    vec3 tt=(step(0.,rd)-o)/rd; float tm=min(min(tt.x,tt.y),tt.z); vec3 h=o+rd*tm;
    bool on=mine||(hU>.36&&hC>.2);
    vec3 wall=mix(vec3(.95,.72,.46),mix(vec3(.72,.82,1.),vec3(1.,.55,.38),h21(un+3.)),step(.68,h21(un+9.))*.7);
    float lamp=1./(1.+7.*dot(h-vec3(.5,1.,.5),h-vec3(.5,1.,.5)));
    vec3 c=wall*(.35+1.5*lamp);
    if(tm==tt.y&&rd.y<0.)c*=vec3(.62,.42,.3);
    if(tm==tt.z){vec2 w=h.xy; float pic=step(.25,w.x)*step(w.x,.6)*step(.42,w.y)*step(w.y,.72); c=mix(c,mix(vec3(.12,.35,.9),vec3(.9,.3,.25),h21(un+5.))*1.1,pic*step(.45,hC));
      c=mix(c,wall*.3,step(w.y,.26)*step(.12,w.x)*step(w.x,.88));}
    // 거실 트리
    float zt=.45; vec2 p=o.xy+rd.xy*(zt/rd.z); if(rd.z>0.&&zt<tm&&(mine?mod(id.x,2.)<.5:(hC>.86))){
      vec2 r=vec2(abs(p.x-.52),p.y); float tr=step(r.x,(.92-r.y)*.36*(1.-.25*fract(r.y*4.)))*step(.1,r.y)*step(r.y,.9);
      vec3 tc=vec3(.02,.22,.12); vec2 g=floor(p*vec2(16.,16.)); float bl=step(.7,h21(g+un))*(.5+.5*sin(t*3.+h21(g)*30.));
      tc+=bl*mix(vec3(1.6,.9,.3),vec3(1.8,.2,.25),step(.5,h21(g+7.))); c=mix(c,tc,tr);
      c+=vec3(2.6,1.8,.6)*smoothstep(.06,.0,length(p-vec2(.52,.92)));}
    if(mine&&mod(id.x,2.)>.5){ // 창가에 모인 가족 실루엣
      vec2 pp=o.xy+rd.xy*(.16/rd.z); for(int i=0;i<4;i++){float fi=float(i);vec2 b=vec2(.17+fi*.22,.36+.09*sin(fi*2.4)+.018*sin(t*2.+fi*1.7));
        float s=min(length((pp-b)*vec2(1.,.8))-.075,max(abs(pp.x-b.x)-.085,pp.y-b.y+.07)); c=mix(c,vec3(.16,.05,.05),smoothstep(.02,.0,s));}}
    float cw=mine?.06:.06+.3*h21(id+21.); float cu=max(smoothstep(cw,cw-.02,f.x),smoothstep(1.-cw,1.-cw+.02,f.x));
    vec3 cc=mix(vec3(.9,.8,.68),vec3(.75,.35,.35),step(.75,h21(un+31.)))*(.65+.25*sin(f.x*90.)); c=mix(c,cc*wall*.9,cu*.9);
    c=on?c*(mine?1.5:.32+.55*h21(un+13.)):vec3(.012,.016,.04)+cc*cu*.03;
    // TV 불빛
    if(!mine&&h21(un+55.)>.86)c=vec3(.08,.17,.5)*(.8+.5*vn(vec2(t*6.,un.x)))*(1.-cu*.6);
    vec3 v=normalize(l-cam); float fr=pow(1.-abs(v.z),3.); c+=mix(vec3(.05,.07,.2),vec3(.1,.35,.4),u.y)*(.12+fr*.9);
    float fx=min(min(f.x,1.-f.x)*cell.x,abs(f.x-.5)*cell.x*1.2),fy=min(f.y,1.-f.y)*cell.y; float fm=1.-smoothstep(.035,.05,min(fx,fy)); c=mix(c,vec3(.23,.25,.38),fm);
    gl_FragColor=vec4(fogit(c,d),1.);}`
});

export function buildWorld(ren) {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(FOG_C, FOG_D);
  const U = { t: { value: 0 }, lake: { value: 0 }, trail: { value: null }, span: { value: 44 } };
  const trails = new Trails(); U.trail.value = trails.rt.texture;
  const rooms = [], leds = [], tick = [];

  /* 하늘 */
  const dome = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: U.t },
    vertexShader: 'varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: SKY + `varying vec3 d; uniform float t; void main(){vec3 n=normalize(d);vec3 c=sky(n,t);
      vec2 g=vec2(atan(n.x,n.z)*60.,n.y*90.);vec2 i=floor(g);float h=h21(i);vec2 o=fract(g)-.5-(vec2(h21(i+3.),h21(i+5.))-.5)*.6;
      c+=smoothstep(.985,1.,h)*smoothstep(.17,0.,length(o))*(.6+.6*sin(t*2.+h*900.))*smoothstep(.12,.4,n.y)*vec3(1.4,1.5,2.);
      vec3 m=normalize(vec3(-.285,.262,-.92));float k=dot(n,m);c+=vec3(1.,.92,.75)*(smoothstep(.9988,.99905,k)*2.4*(.82+.25*fbm((n.xy-m.xy)*70.))+pow(max(k,0.),420.)*.65+pow(max(k,0.),40.)*.16);
      gl_FragColor=vec4(c,1.);}`
  })); dome.renderOrder = -10; scene.add(dome);

  /* 반사용 환경: 작은 스튜디오 조명을 오로라 하늘에 띄워 광택을 만든다 */
  {
    const es = new THREE.Scene(), d2 = dome.clone(); es.add(d2);
    const box = (c, k, p, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(k) })); m.position.set(...p); m.lookAt(0, 0, 0); es.add(m); };
    box('#ffd9b0', 7, [16, 14, 10], [12, 6, .2]); box('#b8d4ff', 6, [-18, 18, 6], [14, 5, .2]); box('#ff86c8', 3.2, [-10, 6, -20], [10, 9, .2]); box('#5dffd0', 3, [16, 9, -16], [12, 5, .2]); box('#ffffff', 5, [0, 26, 0], [8, 8, .2]);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(60, 32), new THREE.MeshBasicMaterial({ color: '#5a67a8' })); fl.rotation.x = -Math.PI / 2; fl.position.y = -4; es.add(fl);
    const pg = new THREE.PMREMGenerator(ren); scene.environment = pg.fromScene(es, .02, .1, 300).texture; scene.environmentIntensity = .5; pg.dispose();
  }

  /* 빛 */
  const moon = new THREE.DirectionalLight('#a3baff', 1.3); moon.position.set(-15, 26, 9); moon.target.position.set(0, 0, -1); moon.castShadow = true;
  Object.assign(moon.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 2, far: 70 }); moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -.0004; moon.shadow.normalBias = .035; moon.shadow.radius = 4;
  scene.add(moon, moon.target, new THREE.HemisphereLight('#6f86ff', '#7f7bc8', .3));

  /* 눈밭 */
  {
    const A = 300, B = 200, P = [], I = [];
    for (let j = 0; j <= B; j++) { const r = 110 * Math.pow(j / B, 2.1); for (let i = 0; i < A; i++) { const a = i / A * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A, c = a + A, d = b + A; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
    const m = new THREE.MeshStandardMaterial({ color: '#e9f0ff', roughness: .88 });
    const H = NOISE + `uniform sampler2D uTrail; uniform float uLake,uSpan;
      float sg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,r=b-a;return length(q-r*clamp(dot(q,r)/dot(r,r),0.,1.));}
      float flake(vec2 p){float a=atan(p.y,p.x),k=1.0471976;a=abs(mod(a+k*.5,k)-k*.5);vec2 q=length(p)*vec2(cos(a),sin(a));float d=sg(q,vec2(0.),vec2(4.7,0.));
        d=min(d,sg(q,vec2(1.5,0.),vec2(2.1,1.04)));d=min(d,sg(q,vec2(2.7,0.),vec2(3.4,1.21)));d=min(d,sg(q,vec2(3.8,0.),vec2(4.3,.87)));return smoothstep(.2,.09,d)+smoothstep(.13,.05,abs(length(p)-10.6))*.8;}
      float gh(vec2 p){float d=length(p);float e=smoothstep(${(R + .8).toFixed(1)},${(R + 6).toFixed(1)},d);
        float n=(vn(p*.32)*.9+vn(p*.9)*.25)*e*(1.-.55*smoothstep(24.,40.,d))+vn(p*1.7)*.035+e*.25;
        vec2 k=texture2D(uTrail,vec2(p.x,-p.y)/uSpan+.5).rg; float dp=smoothstep(0.,.85,k.r);
        n-=flake(p)*.055*(1.-dp)*step(d,11.2)*(1.-uLake); n+=-dp*.17+k.g*(1.-smoothstep(.05,.45,k.r))*.13;
        n-=uLake*(1.-smoothstep(${(R + .7).toFixed(1)},${(R + 2.4).toFixed(1)},d+vn(p*.8)*.9))*3.2; return n;}`;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTrail: U.trail, uLake: U.lake, uSpan: U.span, uT: U.t });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;' + H).replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.y=gh(position.xz); vG=transformed;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG; uniform float uT;' + H)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 tk=texture2D(uTrail,vec2(vG.x,-vG.z)/uSpan+.5).rg; float pressed=smoothstep(.0,.8,tk.r);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.57,.93),pressed*.55); diffuseColor.rgb*=.9+.08*vn(vG.xz*5.)+.1*vn(vG.xz*.45); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.66,1.),flake(vG.xz)*.42*(1.-pressed)*step(length(vG.xz),11.2)*(1.-uLake));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.36,.55),uLake*smoothstep(-.35,-1.2,vG.y));`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {float e=.045; float a=gh(vG.xz+vec2(e,0.)),b=gh(vG.xz-vec2(e,0.)),c=gh(vG.xz+vec2(0.,e)),d=gh(vG.xz-vec2(0.,e));
          vec3 wn=normalize(vec3(b-a,2.*e,d-c)); float dist=length(cameraPosition-vG);
          float g1=vn(vG.xz*23.)+vn(vG.xz*47.)*.6, g2=vn(vG.zx*23.+9.)+vn(vG.zx*47.+4.)*.6; wn=normalize(wn+vec3(g1-.8,0.,g2-.8)*.2*exp(-dist*.02));
          normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          {vec2 q=vG.xz*17.,i=floor(q);vec2 o=fract(q)-.5-(vec2(h21(i+2.),h21(i+4.))-.5)*.7;vec3 v=normalize(cameraPosition-vG);
          float s=pow(max(0.,sin(h21(i)*620.+dot(v,vec3(91.,57.,73.))+uT*.35)),36.)*step(.55,h21(i+8.))*smoothstep(.14,.02,length(o));
          totalEmissiveRadiance+=s*vec3(1.3,1.6,2.4)*(1.-pressed)+vec3(.02,.05,.14)*pressed;}`);
    };
    const gr = new THREE.Mesh(g, m); gr.receiveShadow = true; gr.frustumCulled = false; scene.add(gr);
  }

  /* 연못 물 */
  const water = new THREE.Mesh(new THREE.CircleGeometry(R + 3, 64), new THREE.ShaderMaterial({
    uniforms: { t: U.t }, vertexShader: 'varying vec3 w; void main(){vec4 m=modelMatrix*vec4(position,1.);w=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;}',
    fragmentShader: SKY + FOGF + `varying vec3 w; uniform float t; void main(){
      vec2 p=w.xz; float e=.12; vec2 q=p*.75+vec2(t*.18,-t*.13); float a=fbm(q),b=fbm(q+vec2(e,0.)),c=fbm(q+vec2(0.,e));
      vec3 n=normalize(vec3((a-b)*1.5,e*1.6,(a-c)*1.5)); vec3 v=normalize(cameraPosition-w); vec3 r=reflect(-v,n); r.y=abs(r.y)*.6+.12;
      float f=.06+.94*pow(1.-max(dot(n,v),0.),4.); vec3 col=mix(vec3(.004,.05,.085),vec3(.01,.16,.2),a);
      col+=sky(normalize(r),t)*(f*1.1+.28); float s=pow(max(dot(normalize(v+normalize(vec3(-15.,26.,9.))),n),0.),220.); col+=s*vec3(1.5,1.7,2.2);
      col=mix(col,vec3(.55,.8,.95),smoothstep(${(R - .2).toFixed(1)},${(R + 2.2).toFixed(1)},length(p)+fbm(p*2.)*1.2)*.4);
      gl_FragColor=vec4(fogit(col,length(cameraPosition-w)),1.);}`
  })); water.rotation.x = -Math.PI / 2; water.position.y = -1.15; water.visible = false; scene.add(water);

  /* 얼음판: 육각 타일 */
  const tiles = [];
  const S = 1.02, hx = Math.sqrt(3) * S, hz = 1.5 * S;
  for (let q = -9; q <= 9; q++) for (let r = -9; r <= 9; r++) { const x = hx * (q + r / 2), z = hz * r, d = Math.hypot(x, z); if (d < R - .35) tiles.push({ x, z, d, y: 0, vy: 0, s: 0, hot: 0, rx: 0, rz: 0, t: 0 }); }
  const sh = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * (S - .1), Math.sin(a) * (S - .1)); }
  const tg = new THREE.ExtrudeGeometry(sh, { depth: .62, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 3 }); tg.rotateX(-Math.PI / 2); tg.translate(0, -.69, 0);
  const tm = new THREE.MeshPhysicalMaterial({ color: '#6db6ea', roughness: .13, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.2 });
  tm.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTrail: U.trail, uSpan: U.span, uT: U.t });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aH; varying vec2 vH; varying vec3 vL,vI; ').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=aH; vL=position; vI=(instanceMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vH; varying vec3 vL,vI; uniform sampler2D uTrail; uniform float uSpan,uT;` + NOISE + `
      float crk(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=g+vec2(h21(i+g),h21(i+g+7.))-f;float d=dot(o,o);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 P=vI.xz; float dust=smoothstep(.42,.68,fbm(P*.55+3.))*.6*step(-.08,vL.y); dust*=1.-smoothstep(0.,.6,texture2D(uTrail,vec2(P.x,-P.y)/uSpan+.5).r);
      float ck=1.-smoothstep(0.,.045,crk(P*.62)); float ck2=1.-smoothstep(0.,.07+vH.x*.12,crk(P*1.7+4.));
      diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.6*fbm(P*1.3)),vec3(.05,.2,.38),.25);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.95,1.),clamp(dust+ck*.55+ck2*vH.x*.9+smoothstep(.78,.93,length(vL.xz))*.35,0.,1.));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.1,.75,dust);')
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float ff=pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),2.); totalEmissiveRadiance+=vec3(.01,.12,.26)*(.35+ff*1.6)*(1.-dust*.7);
      totalEmissiveRadiance+=vH.x*(vec3(1.9,.22,.08)*(.35+.65*ck2)*(.6+.4*sin(uT*18.)));`);
  };
  const aH = new THREE.InstancedBufferAttribute(new Float32Array(tiles.length * 2), 2).setUsage(THREE.DynamicDrawUsage); tg.setAttribute('aH', aH);
  const ice = new THREE.InstancedMesh(tg, tm, tiles.length); ice.castShadow = ice.receiveShadow = true; ice.frustumCulled = false; ice.visible = false; scene.add(ice);
  const e0 = new THREE.Euler(), q0 = new THREE.Quaternion(), p0 = V(0, 0, 0), s1 = V(1, 1, 1), m0 = new THREE.Matrix4();
  const syncTiles = () => { tiles.forEach((k, i) => { e0.set(k.rx, 0, k.rz); q0.setFromEuler(e0); p0.set(k.x, k.y, k.z); ice.setMatrixAt(i, m0.compose(p0, q0, s1)); aH.setXY(i, k.hot, k.s); }); ice.instanceMatrix.needsUpdate = true; aH.needsUpdate = true; };

  /* 아파트 단지 */
  const conc = snowy(new THREE.MeshStandardMaterial({ color: '#d9cdbd', roughness: .92 }), .62), par = snowy(new THREE.MeshStandardMaterial({ color: '#cbbfb1', roughness: .9 }), .5), roofM = snowy(std('#6a5a5c'), .3);
  const ubox = new THREE.BoxGeometry(1, 1, 1), parM = [], divM = [], signs = [];
  const apt = (x, z, ry, units, floors, main) => {
    const uw = 2.15, fh = 1.14, W = units * uw, H = floors * fh, D = 4.2, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); g.updateMatrixWorld();
    add(g, ubox, conc, [0, H / 2, -.03], null, [W, H, D - .06]);
    const rm = roomMat(units, floors, W, H), f = new THREE.Mesh(new THREE.PlaneGeometry(W, H), rm); f.position.set(0, H / 2, D / 2); g.add(f); rooms.push(f);
    for (let i = 0; i <= floors; i++) parM.push(g.matrixWorld.clone().multiply(M([0, i * fh + (i === floors ? .08 : .13), D / 2 + .16], [0, 0, 0], [W + .1, i === floors ? .26 : .36, .34])));
    for (let i = 0; i <= units; i++) divM.push(g.matrixWorld.clone().multiply(M([-W / 2 + i * uw, H / 2, D / 2 + .13], [0, 0, 0], [i % 2 ? .1 : .26, H, i % 2 ? .24 : .4])));
    add(g, new RoundedBoxGeometry(W + 1.1, .7, D + 1.1, 3, .3), roofM, [0, H + .3, 0]);
    for (let i = 0; i + 3 <= units; i += 3) { add(g, ubox, conc, [-W / 2 + uw * (i + 1.5), H + 1.3, -.6], null, [2.2, 1.7, 2]); add(g, new RoundedBoxGeometry(2.6, .4, 2.4, 3, .18), roofM, [-W / 2 + uw * (i + 1.5), H + 2.25, -.6]); }
    // 옆벽 동 번호
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const sm = new THREE.MeshStandardMaterial({ map: tx, roughness: .9, transparent: true });
    for (const k of [-1, 1]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(D, D * 2), sm); s.position.set((W / 2 + .02) * k, H - D * 1.06, 0); s.rotation.y = Math.PI / 2 * k; g.add(s); }
    const sign = { cv, tx, main, rm, units, floors, draw(n) { const c = cv.getContext('2d'); c.clearRect(0, 0, 512, 1024); c.fillStyle = '#b5473c'; c.fillRect(0, 60, 512, 26); c.fillStyle = '#2f6f63'; c.fillRect(0, 100, 512, 14); c.fillStyle = '#3a3340'; c.font = '900 230px "Black Han Sans","Noto Sans CJK KR",sans-serif'; c.textAlign = 'center'; c.fillText(n, 256, 380, 470); tx.needsUpdate = true; } };
    signs.push(sign); return { g, W, H, D };
  };
  const mainB = apt(1.5, -41, 0, 10, 15, true);
  apt(-33, -27, .62, 7, 15); apt(35, -28, -.6, 7, 15); apt(-42, 4, 1.25, 7, 5); apt(43, 3, -1.25, 7, 5); apt(-20, -66, .1, 8, 13); apt(27, -68, -.1, 8, 15);
  scene.add(inst(ubox, par, parM), inst(ubox, conc, divM));
  const setHome = str => {
    const n = String(str || '').match(/\d+/g) || [], dong = n[0] || '1', ho = +(n[1] || 0), base = +dong || 1; let fl = Math.floor(ho / 100) - 1, un = ho % 100 - 1;
    signs.forEach((s, i) => s.draw(s.main ? (n[0] ? dong : '눈꽃') : n[0] ? String(Math.max(1, base + [0, -1, 1, -2, 2, -3, 3][i])) : ['', '가', '나', '다', '라', '마', '바'][i]));
    const h = signs[0].rm.uniforms.home.value; if (ho > 100) h.set(Math.min(9, Math.max(0, un)), Math.min(14, Math.max(0, fl))); else h.set(5, 4);
    homeGlow.position.set(mainB.g.position.x - mainB.W / 2 + (h.x + .5) * 2.15, (h.y + .55) * 1.14, -41 + mainB.D / 2 + .9);
  };
  const homeGlow = new THREE.Group(); scene.add(homeGlow);
  { const p = [], c = []; for (let i = 0; i < 46; i++) { const a = i / 46 * 4, s = Math.floor(a), f = a - s, w = 1.1, h = .58; const [x, y] = [[-w + f * 2 * w, h], [w, h - f * 2 * h], [w - f * 2 * w, -h], [-w, -h + f * 2 * h]][s]; p.push(x, y, 0); C(['#ffb84d', '#ff4b55', '#5dffb0', '#6fb7ff'][i % 4]).multiplyScalar(3).toArray(c, i * 3); } const l = ledPoints(p, c, 8); homeGlow.add(l); leds.push(l); }

  /* 나무 */
  const treeM = snowy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }), .5, .92);
  for (let v = 0; v < 3; v++) {
    const g = pineGeo(120, 6.5, 2.1, 11 + v * 77, 5), L = []; seed = 500 + v * 31;
    for (let i = 0; i < 12; i++) { let a, r, x, z, k = 0; do { a = srr(0, Math.PI * 2); r = srr(20, 34); x = Math.cos(a) * r; z = Math.sin(a) * r * .9 - 2; } while (k++ < 30 && (z > 9 || (Math.abs(x) < 7 && z < 0))); const s = srr(.7, 1.35); L.push(M([x, .1, z], [srr(-.03, .03), srr(0, 6), srr(-.03, .03)], [s, s * srr(.9, 1.15), s])); }
    scene.add(inst(g, treeM, L));
  }
  /* 주인공 트리 */
  const hero = new THREE.Group(); hero.position.set(0, .3, -19); scene.add(hero);
  {
    const H = 13, RB = 4.7; add(hero, pineGeo(760, H, RB, 4242, 6), treeM);
    const oc = ['#ff2f45', '#ffbf2e', '#38b6ff', '#ff6fbd', '#ffffff', '#23cf8b'], L = [], K = [], lp = [], lc = [];
    for (let i = 0; i < 120; i++) { const t = Math.pow((i + .5) / 120, .8), a = i * 2.39996 + .8, r = RB * Math.pow(1 - t, .92) * .97 + .12, s = srr(.15, .3) * (1.1 - t * .45); L.push(M([Math.cos(a) * r, H * (.11 + .84 * t) - .12, Math.sin(a) * r], [0, 0, 0], [s, s, s])); K.push(C(oc[i % 6])); }
    const orb = inst(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshPhysicalMaterial({ color: '#fff', metalness: .55, roughness: .12, clearcoat: 1, envMapIntensity: 2.2 }), L, K); hero.add(orb);
    for (let i = 0; i < 620; i++) { const t = i / 620, a = t * Math.PI * 2 * 11, r = RB * Math.pow(1 - t, .92) * 1.03 + .1; lp.push(Math.cos(a) * r, H * (.1 + .87 * t) + Math.sin(a * 5) * .08, Math.sin(a) * r); C(i % 5 ? '#ffc36b' : oc[i / 5 % 6 | 0]).multiplyScalar(1.5).toArray(lc, i * 3); }
    const l = ledPoints(lp, lc, 7); hero.add(l); leds.push(l);
    const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .42 : 1; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const sg = new THREE.ExtrudeGeometry(st, { depth: .16, bevelEnabled: true, bevelSize: .1, bevelThickness: .16, bevelSegments: 4 }); sg.center();
    const star = add(hero, sg, new THREE.MeshPhysicalMaterial({ color: '#ffcf4a', emissive: '#ffae1f', emissiveIntensity: 2.4, metalness: .4, roughness: .2 }), [0, H + .95, 0]); tick.push((dt, t) => { star.rotation.y = Math.sin(t * .7) * .5; });
    const pl = new THREE.PointLight('#ffb25e', 70, 22, 1.6); pl.position.set(0, 7, 7); hero.add(pl);
    const st2 = new THREE.PointLight('#ffcf70', 26, 14, 2); st2.position.set(0, H + .5, 1.8); hero.add(st2);
  }

  /* 꼬마전구를 감은 가로수 */
  {
    const seg = [], lp = [], lc = []; seed = 99;
    const branch = (p, d, len, r, n) => {
      const e = p.clone().addScaledVector(d, len), mid = p.clone().lerp(e, .5), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d); seg.push(new THREE.Matrix4().compose(mid, q, V(r, len, r)));
      const k = Math.ceil(len * 6.5); for (let i = 0; i < k; i++) { const a = i * 2.2, b = V(Math.cos(a), 0, Math.sin(a)).applyQuaternion(q).multiplyScalar(r * 1.15 + .02), w = p.clone().lerp(e, i / k).add(b); lp.push(w.x, w.y, w.z); C('#ffd9a0').lerp(C('#ffb35c'), sr()).multiplyScalar(1.15).toArray(lc, lc.length); }
      if (n) for (let i = 0; i < (n > 2 ? 4 : 3); i++) branch(e, d.clone().add(V(srr(-.75, .75), srr(-.05, .5), srr(-.75, .75))).normalize(), len * srr(.62, .82), r * .62, n - 1);
    };
    [[-17.5, -9], [17.8, -10], [-20.5, 1.5], [20.5, .5], [-9.5, -21], [10.2, -21.5]].forEach(([x, z]) => branch(V(x, 0, z), V(srr(-.05, .05), 1, srr(-.05, .05)).normalize(), srr(2, 2.5), .19, 4));
    const b = inst(new THREE.CylinderGeometry(.75, 1, 1, 7), snowy(std('#4b3833'), .35), seg); scene.add(b); const l = ledPoints(lp, lc, 3.4); scene.add(l); leds.push(l);
  }

  /* 가로등 + 빛기둥 */
  const cone = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalMatrix*normal;vec4 m=modelViewMatrix*vec4(position,1.);v=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec2 u;varying vec3 n,v;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),1.8);gl_FragColor=vec4(vec3(1.,.66,.33)*f*pow(clamp(u.y,0.,1.),1.6)*.34,1.);}' });
  const pole = snowy(std('#23303a', { metalness: .6, roughness: .45 }), .5);
  [[-14.6, -8.4], [14.6, -8.4], [-15.2, 7.6], [15.2, 7.6]].forEach(([x, z]) => {
    const g = new THREE.Group(); g.position.set(x, .3, z); g.rotation.y = Math.atan2(-x, -z); scene.add(g);
    add(g, new THREE.CylinderGeometry(.09, .15, 6, 12), pole, [0, 3, 0]); add(g, new THREE.TorusGeometry(.7, .07, 10, 20, Math.PI), pole, [0, 6, .7], [0, Math.PI / 2, 0]);
    add(g, new THREE.ConeGeometry(.5, .42, 24, 1, true), pole, [0, 5.95, 1.4]); add(g, new RoundedBoxGeometry(.7, .18, .7, 3, .09), snowy(std('#fff'), -2), [0, 6.17, 1.4]);
    const bl = new THREE.Mesh(new THREE.SphereGeometry(.25, 20, 14), new THREE.MeshBasicMaterial({ color: C('#ffc27a').multiplyScalar(5) })); bl.position.set(0, 5.8, 1.4); g.add(bl);
    const c = new THREE.Mesh(new THREE.ConeGeometry(2.9, 5.7, 40, 1, true), cone); c.position.set(0, 2.95, 1.4); g.add(c);
    const l = new THREE.PointLight('#ff8f3d', 78, 18, 1.75); l.position.set(0, 5.3, 1.6); g.add(l);
  });

  /* 줄전구 */
  {
    const poles = [], pn = 10, bulbs = [], bc = [], cols = ['#ff4350', '#ffc23d', '#39d98a', '#4aa8ff', '#ff7ac6'], hp = [], hc = [], wire = [];
    for (let i = 0; i < pn; i++) { const a = Math.PI * (.93 + 1.14 * i / (pn - 1)); poles.push(V(Math.cos(a) * 15.6, 3.4, Math.sin(a) * 15.4)); }
    const stripe = new THREE.CylinderGeometry(.12, .12, 3.6, 14, 20), sc = []; for (let i = 0; i < stripe.attributes.position.count; i++) { const y = stripe.attributes.position.getY(i), x = stripe.attributes.position.getX(i), z = stripe.attributes.position.getZ(i); C(Math.sin(y * 7 + Math.atan2(z, x)) > 0 ? '#ff2f40' : '#ffffff').toArray(sc, i * 3); } stripe.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    scene.add(inst(stripe, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .25, clearcoat: 1 }), poles.map(p => M([p.x, 1.75, p.z]))));
    scene.add(inst(new THREE.SphereGeometry(.2, 16, 12), snowy(std('#fff'), -2), poles.map(p => M([p.x, 3.6, p.z], [0, 0, 0], [1.1, .8, 1.1]))));
    for (let i = 0; i < pn - 1; i++) { const a = poles[i], b = poles[i + 1], pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * .85; pts.push(p); if (k && k < 12) { const c = C(cols[bulbs.length % 5]); bulbs.push(M([p.x, p.y - .12, p.z], [0, 0, 0], [.09, .125, .09])); bc.push(c.clone().multiplyScalar(2.6)); hp.push(p.x, p.y - .12, p.z); c.multiplyScalar(.9).toArray(hc, hc.length); } } wire.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .02, 5)); }
    add(scene, mergeGeometries(wire), std('#101418')); const b = inst(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff' }), bulbs, bc); b.castShadow = false; scene.add(b); const l = ledPoints(hp, hc, 13, .5); scene.add(l); leds.push(l);
  }

  /* 경기장 테두리: 눈둑 위 지팡이 사탕 */
  const rim = new THREE.Group(); scene.add(rim);
  {
    const crv = new THREE.CatmullRomCurve3([[0, 0, 0], [0, .55, 0], [0, 1, 0], [.09, 1.25, 0], [.3, 1.33, 0], [.48, 1.2, 0], [.52, 1, 0]].map(p => V(...p))), g = new THREE.TubeGeometry(crv, 48, .1, 12), n = g.attributes.uv.count, c = []; for (let i = 0; i < n; i++) C(((g.attributes.uv.getX(i) * 9 + g.attributes.uv.getY(i)) % 1) < .5 ? '#ff2f40' : '#ffffff').toArray(c, i * 3); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const L = [], N = 44; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; L.push(M([Math.cos(a) * (R + .75), .05, Math.sin(a) * (R + .75)], [0, -a + (i % 2 ? 0 : Math.PI), 0], [1.05, 1, 1.05])); }
    rim.add(inst(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .2, clearcoat: 1 }), L));
  }

  /* 놀이터·자동차·벤치·눈사람 */
  {
    const red = snowy(new THREE.MeshPhysicalMaterial({ color: '#ff4a3d', roughness: .35, clearcoat: .6 }), .55), yel = snowy(new THREE.MeshPhysicalMaterial({ color: '#ffc531', roughness: .35, clearcoat: .6 }), .55), blu = snowy(new THREE.MeshPhysicalMaterial({ color: '#3a7bff', roughness: .35, clearcoat: .6 }), .55), white = snowy(std('#ffffff'), -2);
    const s = new THREE.Group(); s.position.set(-13.6, .35, -14.8); s.rotation.y = .75; s.scale.setScalar(1.15); scene.add(s);
    for (const [x, z] of [[-.8, -.8], [.8, -.8], [-.8, .8], [.8, .8]]) add(s, new THREE.CylinderGeometry(.09, .09, 4, 10), blu, [x, 2, z]);
    add(s, new RoundedBoxGeometry(2, .18, 2, 3, .08), yel, [0, 2.1, 0]); add(s, new THREE.ConeGeometry(1.75, 1.1, 4), red, [0, 4.5, 0], [0, Math.PI / 4, 0]);
    const sl = new THREE.Shape(); sl.absarc(0, 0, .55, Math.PI, 0, false); sl.absarc(0, 0, .47, 0, Math.PI, true);
    add(s, new THREE.ExtrudeGeometry(sl, { steps: 40, bevelEnabled: false, extrudePath: new THREE.CatmullRomCurve3([V(0, 2.25, .9), V(0, 2.1, 1.5), V(0, 1.2, 2.7), V(0, .45, 3.8), V(0, .3, 4.6)]) }), red, [0, .25, 0]);
    for (let i = 0; i < 6; i++) add(s, new THREE.CylinderGeometry(.05, .05, 1.3, 8), yel, [0, .3 + i * .33, -1.6 + i * .13], [0, 0, Math.PI / 2]);
    const w = new THREE.Group(); w.position.set(13.6, .35, -15); w.rotation.y = -.6; w.scale.setScalar(1.15); scene.add(w);
    for (const x of [-2, 2]) for (const k of [-1, 1]) add(w, new THREE.CylinderGeometry(.08, .08, 3.7, 10), yel, [x, 1.75, .6 * k], [.33 * -k, 0, 0]);
    add(w, new THREE.CylinderGeometry(.08, .08, 4.3, 10), blu, [0, 3.45, 0], [0, 0, Math.PI / 2]);
    [-.9, .9].forEach((x, i) => { const p = new THREE.Group(); p.position.set(x, 3.4, 0); w.add(p); for (const k of [-.3, .3]) add(p, new THREE.CylinderGeometry(.02, .02, 2.5, 5), std('#222'), [k, -1.25, 0]); add(p, new RoundedBoxGeometry(.8, .1, .36, 2, .05), red, [0, -2.5, 0]); tick.push((dt, t) => { p.rotation.x = Math.sin(t * 1.3 + i * 1.8) * .16; }); });
    const carB = new RoundedBoxGeometry(3.6, .85, 1.7, 5, .3), carT = new RoundedBoxGeometry(2.1, .8, 1.5, 5, .3), wh = new THREE.CylinderGeometry(.36, .36, .28, 20);
    [[-27, -13.5, 1.0, '#e84a4a'], [-24.4, -17.6, 1.0, '#f4f6ff'], [27, -14.5, -1.0, '#3f6dff'], [24.6, -18.4, -1.0, '#2b2f3c'], [-11.5, -33.5, 0, '#ffd34d'], [-6, -33.5, 0, '#dfe6f2'], [9.5, -33.5, 0, '#1fae93'], [15, -33.5, 0, '#f2f2f2']].forEach(([x, z, r, c]) => {
      const g = new THREE.Group(); g.position.set(x, .35, z); g.rotation.y = r; scene.add(g); const m = snowy(new THREE.MeshPhysicalMaterial({ color: c, roughness: .3, clearcoat: 1, metalness: .2 }), .6);
      add(g, carB, m, [0, .7, 0]); add(g, carT, std('#141a2a', { roughness: .1, metalness: .4 }), [-.15, 1.3, 0]); add(g, new RoundedBoxGeometry(1.9, .3, 1.45, 4, .15), white, [-.15, 1.75, 0]); add(g, new RoundedBoxGeometry(1, .18, 1.4, 4, .09), white, [1.25, 1.13, 0]);
      for (const a of [-1.1, 1.1]) for (const b of [-.8, .8]) add(g, wh, std('#15161a'), [a, .36, b], [Math.PI / 2, 0, 0]);
    });
    const sm = new THREE.Group(); sm.position.set(-9.2, .35, -15.6); sm.rotation.y = .35; scene.add(sm); const sn = std('#eef4ff', { roughness: .95 });
    add(sm, new THREE.SphereGeometry(1.05, 28, 20), sn, [0, .85, 0]); add(sm, new THREE.SphereGeometry(.74, 28, 20), sn, [0, 2.2, 0]); add(sm, new THREE.ConeGeometry(.09, .6, 12), std('#ff7a1a'), [0, 2.2, .95], [Math.PI / 2, 0, 0]);
    for (const k of [-1, 1]) { add(sm, new THREE.SphereGeometry(.08, 10, 8), std('#111'), [.24 * k, 2.4, .67]); add(sm, new THREE.CylinderGeometry(.04, .05, 1.3, 6), std('#5a3a26'), [1.2 * k, 1.5, 0], [0, 0, -.95 * k]); } add(sm, new THREE.TorusGeometry(.6, .15, 12, 30), std('#e3202f'), [0, 1.65, 0], [Math.PI / 2, 0, 0]);
    add(sm, new THREE.CylinderGeometry(.5, .56, .5, 24), std('#ff4a3d'), [0, 2.95, 0], [0, 0, -.1]);
    for (const [x, z, r] of [[9.4, -15.8, -.35], [-17.8, 4.2, 1.4], [17.8, 4.4, -1.4]]) { const b = new THREE.Group(); b.position.set(x, .3, z); b.rotation.y = r; scene.add(b); const wd = snowy(std('#9a6236'), .5); for (let i = 0; i < 3; i++) { add(b, new RoundedBoxGeometry(2.6, .1, .24, 2, .04), wd, [0, .75, -.28 + i * .28]); add(b, new RoundedBoxGeometry(2.6, .22, .09, 2, .04), wd, [0, 1.05 + i * .27, -.45 - i * .05]); } for (const k of [-1, 1]) add(b, ubox, std('#2a333c'), [k, .38, -.05], null, [.12, .75, .75]); }
    // 선물 더미
    const gc = ['#ff3b4a', '#ffc531', '#2f8cff', '#22c07a', '#ff7ac6']; for (let i = 0; i < 16; i++) { const a = srr(.1, 3), r = srr(2.6, 5.2), k = srr(.55, 1.05); const g = new THREE.Group(); g.position.set(Math.cos(a) * r, .1 + k * .4, -19 + Math.sin(a) * r); g.rotation.y = srr(0, 3); g.scale.setScalar(k); scene.add(g); add(g, giftGeo().box, new THREE.MeshPhysicalMaterial({ color: gc[i % 5], roughness: .35, clearcoat: .7 })); add(g, giftGeo().rib, ribM()); }
  }

  /* 눈송이 */
  const flakes = (() => {
    const n = 2600, p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([rnd(-32, 32), rnd(0, 26), rnd(-34, 30)], i * 3); k[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, h: { value: 900 }, w: { value: 0 } }, vertexShader: 'attribute float k; uniform float t,h,w; varying float a; void main(){vec3 p=position;p.y=mod(p.y-t*(1.1+k*1.5),26.);p.x+=sin(t*.6+k*40.)*.8+w*sin(p.y);p.z+=cos(t*.5+k*60.)*.6;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(h*(.045+k*.06)/-m.z,1.,26.);a=(.35+.55*k)*smoothstep(1.,7.,-m.z);}', fragmentShader: 'varying float a; void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.86,.92,1.1,smoothstep(1.,.1,r)*a);}' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; scene.add(o); return o;
  })();

  let lakeT = 0;
  setHome('');
  return {
    homeGlow, scene, trails, tiles, ice, water, rim, hero, moon, setHome, U,
    setLake(on, now) { lakeT = on ? 1 : 0; if (now) U.lake.value = lakeT; water.visible = ice.visible = on; rim.visible = !on; if (on) { tiles.forEach(k => Object.assign(k, { y: 0, vy: 0, s: 0, hot: 0, rx: 0, rz: 0, t: 0 })); syncTiles(); } },
    size(h) { leds.forEach(l => l.material.uniforms.h.value = h); flakes.material.uniforms.h.value = h; },
    update(dt, t, cam) {
      U.t.value = t; U.lake.value += (lakeT - U.lake.value) * Math.min(1, dt * 6);
      leds.forEach(l => l.material.uniforms.t.value = t); tick.forEach(f => f(dt, t)); dome.position.copy(cam.position);
      for (const f of rooms) { f.material.uniforms.t.value = t; f.worldToLocal(f.material.uniforms.cam.value.copy(cam.position)); }
      if (ice.visible) syncTiles();
      trails.render(ren, dt);
    }
  };
}

/* 선물 상자 */
let GG, RM;
export const giftGeo = () => {
  if (GG) return GG;
  const box = mergeGeometries([new RoundedBoxGeometry(.86, .66, .86, 4, .07), new RoundedBoxGeometry(.96, .2, .96, 4, .06).translate(0, .34, 0)]);
  const loop = k => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, .46, 0), V(.2 * k, .74, .04), V(.38 * k, .66, 0), V(.3 * k, .5, -.03), V(0, .46, 0)]), 26, .05, 8);
  const rib = mergeGeometries([new RoundedBoxGeometry(.2, .88, .985, 2, .02).translate(0, .055, 0), new RoundedBoxGeometry(.985, .88, .2, 2, .02).translate(0, .055, 0), loop(1), loop(-1), new THREE.SphereGeometry(.085, 14, 10).translate(0, .5, 0)].map(g => g.index ? g.toNonIndexed() : g));
  return GG = { box, rib };
};
export const ribM = () => RM ??= new THREE.MeshPhysicalMaterial({ color: '#fff3da', roughness: .3, sheen: 1, sheenColor: C('#ffd36b'), clearcoat: .6 });
