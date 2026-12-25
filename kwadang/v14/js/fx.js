// 눈가루·물보라·불꽃·색종이·충격파
import * as THREE from 'three';
const rnd = (a, b) => a + Math.random() * (b - a);

export class FX {
  constructor(scene) {
    const N = this.N = 1800;
    this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.c = new Float32Array(N * 4); this.s = new Float32Array(N); this.o = new Array(N).fill(null).map(() => ({ l: 0, L: 1, g: 0, d: 1, s0: 1, s1: 1, a: 1 })); this.k = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('siz', new THREE.BufferAttribute(this.s, 1).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { h: { value: 900 } },
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 col; attribute float siz; uniform float h; varying vec4 c; void main(){c=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=siz<=0.?0.:clamp(siz*h*1.5/-m.z,1.,220.);}',
      // alpha>1 은 '빛나는 입자' 표시: 더하기 합성
      fragmentShader: 'varying vec4 c; void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;bool e=c.a>1.;float a=e?c.a-1.:c.a;float s=e?pow(1.-r,1.6):smoothstep(1.,.15,r);float lit=e?1.:.72+.42*(1.-gl_PointCoord.y);gl_FragColor=vec4(c.rgb*lit*s*a,e?0.:s*a);}'
    });
    this.pts = new THREE.Points(g, this.m); this.pts.frustumCulled = false; this.pts.renderOrder = 8; scene.add(this.pts);

    // 색종이
    this.CN = 420; this.cf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .32), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .35, metalness: .25, emissive: '#ffffff', emissiveIntensity: .08 }), this.CN); this.cf.frustumCulled = false; this.cf.visible = false; scene.add(this.cf);
    this.cd = Array.from({ length: this.CN }, (_, i) => { this.cf.setColorAt(i, new THREE.Color(['#ff3b4a', '#ffc531', '#2f8cff', '#22c07a', '#ff7ac6', '#ffffff'][i % 6])); return { x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, r: rnd(0, 6), w: rnd(3, 9), l: 0 }; }); this.ck = 0;

    // 충격파
    this.rings = Array.from({ length: 10 }, () => {
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 }, c: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float k; uniform vec3 c; void main(){float r=length(u);float w=.02+.3*(1.-k);float a=smoothstep(k-w,k,r)*(1.-smoothstep(k,k+.025,r));gl_FragColor=vec4(c*a*(1.-k)*(1.-k)*3.4,1.);}' });
      const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.rotation.x = -Math.PI / 2; o.visible = false; o.renderOrder = 7; scene.add(o); return { o, m, t: 9, d: 1 };
    }); this.rk = 0;
    this.C = new THREE.Color();
  }
  put(x, y, z, vx, vy, vz, c, a, s0, s1, L, g = 9, d = 1.5) {
    const i = this.k = (this.k + 1) % this.N, o = this.o[i]; this.C.set(c);
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    const gl = a > 1 ? 2.4 : 1; this.c[i * 4] = this.C.r * gl; this.c[i * 4 + 1] = this.C.g * gl; this.c[i * 4 + 2] = this.C.b * gl;
    Object.assign(o, { l: L, L, g, d, s0, s1, a });
  }
  snow(x, z, n, sp = 4, dx = 0, dz = 0, y = .3) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(.2, 1) * sp; this.put(x + Math.cos(a) * .7, y + rnd(0, .3), z + Math.sin(a) * .7, Math.cos(a) * v + dx, rnd(.5, 1) * sp * .8, Math.sin(a) * v + dz, '#dfeaff', rnd(.5, .95), rnd(.05, .16), rnd(.25, .5), rnd(.35, .85), 8, 2.4); } }
  hit(x, y, z, c, k = 1) {
    for (let i = 0; i < 16 * k; i++) { const a = rnd(0, 6.28), v = rnd(4, 13); this.put(x, y, z, Math.cos(a) * v, rnd(1, 8), Math.sin(a) * v, i % 3 ? '#ffe9b0' : c, 2, rnd(.12, .24), .01, rnd(.2, .45), 16, 2.5); }
    this.put(x, y, z, 0, 0, 0, '#fff2cf', 1.9, 1.7 * k, .2, .13, 0, 0); this.snow(x, z, 12 * k | 0, 5);
  }
  splash(x, z) {
    for (let i = 0; i < 90; i++) { const a = rnd(0, 6.28), v = rnd(.5, 5.5); this.put(x + Math.cos(a) * .8, -1, z + Math.sin(a) * .8, Math.cos(a) * v, rnd(5, 15) * (1 - v / 9), Math.sin(a) * v, i % 4 ? '#9fe0ff' : '#ffffff', rnd(.5, .9), rnd(.1, .26), rnd(.03, .1), rnd(.6, 1.2), 19, .5); }
    this.ring(x, -1, z, 5, '#8fe6ff', 1.1);
  }
  boom(x, y, z, c) {
    for (let i = 0; i < 70; i++) { const a = rnd(0, 6.28), e = rnd(-.3, 1.5), v = rnd(5, 21); this.put(x, y, z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, ['#ffdf6b', '#ff7a2a', '#ff3b4a', c][i % 4], 2, rnd(.2, .5), .02, rnd(.35, .9), 12, 2.6); }
    for (let i = 0; i < 36; i++) { const a = rnd(0, 6.28), v = rnd(1, 7); this.put(x, y, z, Math.cos(a) * v, rnd(1, 6), Math.sin(a) * v, i % 2 ? '#6b5a78' : '#a792ad', .7, rnd(.4, .8), rnd(1.2, 2.2), rnd(.7, 1.4), -1.5, 2.4); }
    this.put(x, y, z, 0, 0, 0, '#ffe2a8', 2, 6, 1, .2, 0, 0); this.ring(x, .3, z, 9, '#ffb35c', .7); this.ring(x, .3, z, 6, '#ffffff', .5); this.snow(x, z, 50, 9);
  }
  pop(x, y, z, c) { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; this.put(x, y, z, Math.cos(a) * 4, rnd(2, 5), Math.sin(a) * 4, c, 1.9, .16, .02, .4, 9, 2); } this.put(x, y, z, 0, 0, 0, c, 1.6, 1, .1, .15, 0, 0); }
  spark(x, y, z) { for (let i = 0; i < 2; i++) this.put(x, y, z, rnd(-3, 3), rnd(1, 5), rnd(-3, 3), i ? '#ffd35c' : '#ff8a2a', 2, .13, .01, rnd(.15, .4), 9, 1); }
  ring(x, y, z, r, c, d = .5) { const g = this.rings[this.rk = (this.rk + 1) % this.rings.length]; g.t = 0; g.d = d; g.o.position.set(x, y, z); g.o.scale.setScalar(r); g.m.uniforms.c.value.set(c); g.o.visible = true; }
  confetti(x, y, z, n, sp = 14) { this.cf.visible = true; for (let i = 0; i < n; i++) { const c = this.cd[this.ck = (this.ck + 1) % this.CN], a = rnd(0, 6.28), v = rnd(.1, .6) * sp; Object.assign(c, { x, y, z, vx: Math.cos(a) * v, vy: rnd(.6, 1.2) * sp, vz: Math.sin(a) * v, l: rnd(4, 7) }); } }
  update(dt, h) {
    this.m.uniforms.h.value = h * .5;
    for (let i = 0; i < this.N; i++) {
      const o = this.o[i]; if (o.l <= 0) { this.s[i] = 0; continue; }
      o.l -= dt; const q = i * 3, k = Math.max(0, o.l / o.L), f = Math.exp(-o.d * dt);
      this.v[q] *= f; this.v[q + 2] *= f; this.v[q + 1] = this.v[q + 1] * f - o.g * dt;
      this.p[q] += this.v[q] * dt; this.p[q + 1] += this.v[q + 1] * dt; this.p[q + 2] += this.v[q + 2] * dt;
      this.s[i] = o.s1 + (o.s0 - o.s1) * k; const e = Math.min(1, k * 2.2);
      this.c[i * 4 + 3] = o.a > 1 ? 1.0001 + (o.a - 1) * e : o.a * e;
    }
    const a = this.pts.geometry.attributes; a.position.needsUpdate = a.col.needsUpdate = a.siz.needsUpdate = true;
    for (const r of this.rings) if (r.o.visible) { r.t += dt; const k = r.t / r.d; if (k >= 1) r.o.visible = false; else r.m.uniforms.k.value = 1 - Math.pow(1 - k, 3); }
    if (this.cf.visible) {
      let any = false; const m = this._m ??= new THREE.Matrix4(), e = this._e ??= new THREE.Euler(), Q = this._q ??= new THREE.Quaternion(), P = this._p ??= new THREE.Vector3(), S = this._s ??= new THREE.Vector3(1, 1, 1);
      this.cd.forEach((c, i) => { if (c.l > 0) { any = true; c.l -= dt; const f = Math.exp(-dt * 1.8); c.vx *= f; c.vz *= f; c.vy = c.vy * Math.exp(-dt * (c.vy < 0 ? 3 : 1.2)) - 9 * dt; c.x += (c.vx + Math.sin(c.r) * .9) * dt; c.y = Math.max(.08, c.y + c.vy * dt); c.z += c.vz * dt; if (c.y > .1) c.r += c.w * dt; } else c.y = -50; e.set(c.r, c.r * .7, c.r * .4); m.compose(P.set(c.x, c.y, c.z), Q.setFromEuler(e), S); this.cf.setMatrixAt(i, m); });
      this.cf.instanceMatrix.needsUpdate = true; if (!any) this.cf.visible = false;
    }
  }
}
