// 화면 합성 파이프라인
// 장면(HDR·MSAA·깊이) → 차폐광 + 볼륨 조명(반해상도) → 합성 → 심도 → 블룸 → 필름 톤
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/* 접촉면은 또렷하고 멀어질수록 부드러워지는 그림자(PCSS)로 교체 */
export function patchShadows() {
  const C = THREE.ShaderChunk, k = 'shadowmap_pars_fragment'; if (C[k].includes('pcssRot')) return;
  C[k] = C[k].replace('float getShadow(', `float pcssRot(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))*6.2831853;}
	float getShadow(`).replace(/#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_VSM \)/, `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 tx=shadowRadius/shadowMapSize; float a0=pcssRot(gl_FragCoord.xy),bs=0.,bn=0.;
      for(int i=0;i<6;i++){float r=sqrt((float(i)+.5)/6.),a=a0+float(i)*2.399963;float d=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+vec2(cos(a),sin(a))*r*tx*5.));if(d<shadowCoord.z){bs+=d;bn+=1.;}}
      if(bn>0.){float pen=clamp((shadowCoord.z-bs/bn)*60.,.35,5.);shadow=0.;
        for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.),a=a0+float(i)*2.399963;shadow+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(a),sin(a))*r*tx*pen,shadowCoord.z);}shadow/=10.;}
		#elif defined( SHADOWMAP_TYPE_VSM )`);
}

const VS = 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DEPTH = `uniform sampler2D tD; uniform vec4 pj; uniform float nr,fr;
float vz(vec2 p){float d=texture2D(tD,p).r;return nr*fr/((fr-nr)*d-fr);}
vec3 vp(vec2 p){float z=vz(p);vec2 n=p*2.-1.;return vec3((n+pj.zw)*pj.xy*-z,z);}`;
const LMAX = 10;

export class Pipeline {
  constructor(ren, scene, cam, moon, lamps) {
    Object.assign(this, { ren, scene, cam, moon, lamps, q: { ao: 1, dof: 1 } });
    const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.a = new THREE.WebGLRenderTarget(4, 4, HF); this.b = new THREE.WebGLRenderTarget(4, 4, HF); this.c = new THREE.WebGLRenderTarget(4, 4, HF); this.d = new THREE.WebGLRenderTarget(4, 4, HF);
    const D = this.D = { tD: { value: this.main.depthTexture }, pj: { value: new THREE.Vector4() }, nr: { value: .1 }, fr: { value: 400 }, res: { value: new THREE.Vector2() }, t: { value: 0 } };
    const mat = (f, u = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: { ...D, ...u }, depthTest: false, depthWrite: false, toneMapped: false });
    this.lp = Array.from({ length: LMAX }, () => new THREE.Vector4()); this.lc = Array.from({ length: LMAX }, () => new THREE.Vector3());
    this.mAO = mat(DEPTH + `
      uniform vec2 res; uniform float t; varying vec2 u; uniform mat4 cw,sm; uniform sampler2D tS; uniform vec3 cp,mc,md; uniform vec4 L[${LMAX}]; uniform vec3 Lc[${LMAX}]; uniform float dens,hasS;
      #include <packing>
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){
        vec3 P=vp(u); float rn=ign(gl_FragCoord.xy); float ao=1.;
        if(-P.z<120.){ vec3 dx=dFdx(P),dy=dFdy(P); vec3 N=normalize(cross(dx,dy)); float R=1.25+.018*-P.z, R2=R*R; vec2 pr=vec2(res.y/res.x,1.)*R/(-P.z*pj.y)*.5; float s=0.;
          for(int i=0;i<14;i++){float r=(float(i)+rn)/14.,a=(float(i)*2.399963+rn*6.2832);vec3 v=vp(u+vec2(cos(a),sin(a))*pr*r)-P;float vv=dot(v,v),n=dot(v,N)-.02-.0015*-P.z,f=max(R2-vv,0.)/R2;s+=f*f*max(n,0.)/(sqrt(vv)+.04);}
          ao=clamp(1.-s*2.5/14.,0.,1.); ao=mix(ao*ao,1.,smoothstep(70.,120.,-P.z)); }
        // 볼륨 조명
        vec3 W=(cw*vec4(P,1.)).xyz, r=W-cp; float T=min(length(r),75.); r=normalize(r); vec3 sum=vec3(0.);
        if(hasS>.5){float st=T/18.; for(int i=0;i<18;i++){vec3 q=cp+r*(float(i)+rn)*st; vec4 s=sm*vec4(q,1.); s.xyz/=s.w; float lit=1.; if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.)lit=step(s.z-.002,unpackRGBAToDepth(texture2D(tS,s.xy)));
            float h=exp(-max(q.y,0.)*.13)*(.55+.9*n3(q*.16+vec3(t*.12,0.,t*.05))); sum+=lit*h*st*mc;}
          sum*=dens*(.35+1.3*pow(max(dot(r,md),0.),5.)); }
        for(int i=0;i<${LMAX};i++){ if(L[i].w<=0.)continue; vec3 o=cp-L[i].xyz; float b=dot(o,r),h=sqrt(max(dot(o,o)-b*b,.012)); sum+=Lc[i]*(atan((T+b)/h)-atan(b/h))/h*L[i].w; }
        gl_FragColor=vec4(sum,ao);}`, { cw: { value: new THREE.Matrix4() }, sm: { value: new THREE.Matrix4() }, tS: { value: null }, hasS: { value: 0 }, cp: { value: new THREE.Vector3() }, mc: { value: new THREE.Vector3(.35, .5, 1) }, md: { value: new THREE.Vector3() }, L: { value: this.lp }, Lc: { value: this.lc }, dens: { value: .0065 } });
    this.mBlur = mat(DEPTH + `uniform vec2 res; uniform sampler2D tA; varying vec2 u; void main(){float z=vz(u);vec4 s=vec4(0.);float w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 p=u+(vec2(x,y)+.5)*2./res;float k=exp(-abs(vz(p)-z)*3./(1.+.05*-z))+.0001;s+=texture2D(tA,p)*k;w+=k;}gl_FragColor=s/w;}`, { tA: { value: this.a.texture } });
    this.mMix = mat(DEPTH + `uniform sampler2D tC,tA; varying vec2 u; uniform float foc,ap,on;
      void main(){vec3 c=texture2D(tC,u).rgb; bvec3 k=greaterThanEqual(c,vec3(0.)); c=all(k)?min(c,vec3(60.)):vec3(0.); vec4 a=on>.5?texture2D(tA,u):vec4(0.,0.,0.,1.); float l=dot(c,vec3(.3,.6,.1)); vec3 ac=mix(vec3(.05,.07,.16)*.35+a.a*.92,vec3(1.),a.a); c*=mix(ac,vec3(1.),smoothstep(.7,2.2,l)); c+=a.rgb;
      float z=-vz(u); float co=clamp((z-foc)/z*ap,-1.,1.); gl_FragColor=vec4(c,co);}`, { tC: { value: this.main.texture }, tA: { value: this.b.texture }, foc: { value: 25 }, ap: { value: 1 }, on: { value: 1 } });
    this.mDof = mat(`uniform sampler2D tC; uniform vec2 res; varying vec2 u; void main(){vec4 c=texture2D(tC,u);vec3 s=c.rgb;float w=1.;float mx=res.y*.011;vec2 px=1./res;
      for(int i=1;i<25;i++){float r=sqrt(float(i)/25.),a=float(i)*2.399963;vec4 q=texture2D(tC,u+vec2(cos(a),sin(a))*r*mx*px);float qa=abs(q.a),need=r; float cov=q.a<c.a?qa:min(qa,abs(c.a)+.02); float k=smoothstep(need-.12,need+.12,cov);s+=q.rgb*k;w+=k;}
      gl_FragColor=vec4(s/w,1.);}`, { tC: { value: this.c.texture } });
    this.mOut = mat(`uniform sampler2D tC; uniform vec2 res; uniform float t,ca,fl,dim,ex,gr,vg; uniform vec3 tint; varying vec2 u;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 aces(vec3 v){v*=ex/.6;const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);v=A*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return clamp(B*v,0.,1.);}
      void main(){vec2 c=u-.5;float e=dot(c,c)*(.0028*vg*vg+ca*.06);vec3 s=vec3(texture2D(tC,u+c*e).r,texture2D(tC,u).g,texture2D(tC,u-c*e).b);
        s*=mix(1.,.3,vg*smoothstep(.22,1.05,length(c*vec2(1.,1.08))*1.25)); s=aces(s);
        float l=dot(s,vec3(.2126,.7152,.0722)); s=mix(s,s*vec3(.88,.96,1.16),(1.-smoothstep(0.,.45,l))*gr); s=mix(s,s*vec3(1.06,1.,.92),smoothstep(.45,.95,l)*.7); s=mix(vec3(l),s,1.1); s*=tint;
        s=pow(max(s,0.),vec3(1./2.2)); s=s*s*(3.-2.*s)*.22+s*.78; s+=(h(u*res+fract(t)*91.)-.5)*.018; s=mix(s,vec3(1.,.96,.9),fl); gl_FragColor=vec4(s*(1.-dim),1.);}`, { tC: { value: this.d.texture }, ca: { value: 0 }, fl: { value: 0 }, gr: { value: .75 }, vg: { value: 1 }, dim: { value: 0 }, ex: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) } });
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .78, .95);
    this.fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mAO); this.fsS = new THREE.Scene(); this.fsS.add(this.fs); this.fsC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.fs.frustumCulled = false;
    this.u = this.mOut.uniforms; this.focus = 25; this.aperture = 1;
  }
  size(w, h) { this.main.setSize(w, h); const W = Math.max(2, w >> 1), H = Math.max(2, h >> 1); this.a.setSize(W, H); this.b.setSize(W, H); this.c.setSize(w, h); this.d.setSize(w, h); this.bloom.setSize(w, h); this.w = w; this.h = h; this.hw = W; this.hh = H; }
  pass(m, to, w, h) { this.fs.material = m; this.D.res.value.set(w, h); this.ren.setRenderTarget(to); this.ren.render(this.fsS, this.fsC); }
  render(t) {
    const { ren, cam, D, q } = this; ren.setRenderTarget(this.main); ren.clear(); ren.render(this.scene, cam);
    const e = cam.projectionMatrix.elements; D.pj.value.set(1 / e[0], 1 / e[5], e[8], e[9]); D.nr.value = cam.near; D.fr.value = cam.far; D.t.value = t;
    const A = this.mAO.uniforms, sh = this.moon.shadow; A.cw.value.copy(cam.matrixWorld); A.cp.value.setFromMatrixPosition(cam.matrixWorld); A.tS.value = sh.map?.texture || null; A.hasS.value = sh.map ? 1 : 0; A.sm.value.copy(sh.matrix); A.md.value.copy(this.moon.position).sub(this.moon.target.position).normalize();
    this.lamps.forEach((l, i) => { if (i < LMAX) { this.lp[i].set(l.p.x, l.p.y, l.p.z, l.k); this.lc[i].set(l.c.r, l.c.g, l.c.b); } });
    const sm = ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate = false; const ac = ren.autoClear; ren.autoClear = false;
    if (q.ao) { this.pass(this.mAO, this.a, this.hw, this.hh); this.pass(this.mBlur, this.b, this.hw, this.hh); }
    const M = this.mMix.uniforms; M.foc.value = this.focus; M.ap.value = this.aperture; M.on.value = q.ao; this.pass(this.mMix, this.c, this.w, this.h);
    let src = this.c; if (q.dof && this.aperture > .01) { this.pass(this.mDof, this.d, this.w, this.h); src = this.d; }
    this.bloom.render(ren, null, src, 0, false); ren.autoClear = false;
    this.u.tC.value = src.texture; this.pass(this.mOut, null, this.w, this.h); ren.shadowMap.autoUpdate = sm; ren.autoClear = ac;
  }
}
