// カットイン：筆でひと掃きした斜めの帯に、その時の剣士の顔（3D）をそのまま映す。最後は斬られて二つに割れる
import * as THREE from 'three';
import { later } from './later.js?v=1224110249';
import { HUE } from './cast.js?v=1224110249';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), out = x => 1 - (1 - clamp(x)) ** 4;
const FS = `uniform sampler2D uFace;uniform vec2 uRes;uniform vec4 uBand;uniform float uOpen,uCut,uSide,uTime,uSeed,uGl,uFlip,uZoom,uLit;uniform vec2 uEye;uniform vec3 a,b,ink;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float A(float x){return clamp(x/max(fwidth(x),1e-4)+.5,0.,1.);}
// uBand=(真ん中の高さ, 帯の半分の太さ, 傾き, 顔の横の位置)
vec4 band(vec2 p){ float co=cos(uBand.z),si=sin(uBand.z),as=uRes.x/uRes.y; vec2 q=p-vec2(0.,uBand.x); q=vec2(q.x*co+q.y*si,-q.x*si+q.y*co); float H=uBand.y,y=q.y/H,x=q.x*uSide;
 float fib=n(vec2(uSeed+3.,y*17.))*.6+n(vec2(uSeed,y*46.))*.4; // 筆の毛の筋
 float edge=1.-abs(y)-.035*n(vec2(x*5.+uSeed,3.*sign(y)))-.05*n(vec2(x*19.,sign(y)*7.+uSeed))-.02; float head=mix(-as-.7,as+1.3,uOpen); float tip=head-x-(fib-.5)*.62-abs(y)*.10; float al=A(edge)*A(tip); if(al<.004) return vec4(0.);
 float sp=q.x*uSide-uTime*2.6; float st=n(vec2(sp*1.7,floor(y*34.)+uSeed))*.6+n(vec2(sp*4.1,floor(y*71.)))*.4; vec3 bg=mix(a,b,clamp(.55+y*.30+(n(vec2(q.x*1.2+uSeed,y*2.))-.5)*.7,0.,1.)); bg=mix(bg,mix(b,vec3(1.),.72),step(.70,st)*.85); bg=mix(bg,ink,step(st,.235)*.8);
 float ax=(x-uBand.w)*uSide; vec2 uv=vec2(ax*uFlip/(H*2.)*(1.)/(uZoom)*(1./2.6)+.5,y*.5/uZoom+.5); vec4 f=vec4(0.); float sh=0.; if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){ f=texture2D(uFace,uv); } vec2 us=uv+vec2(.018*uSide*uFlip,.035); if(us.x>0.&&us.x<1.&&us.y>0.&&us.y<1.) sh=texture2D(uFace,us).a;
 vec3 c=mix(bg,ink,sh*.78); float fa=clamp(f.a,0.,1.); vec3 fc=f.rgb/max(fa,1e-3); c=mix(c,fc*uLit,fa);
 { vec2 e=(vec2((uEye.x-.5)*2.6*2.*uZoom*H*uFlip*uSide+uBand.w,(uEye.y-.5)*2.*uZoom*H)-vec2(x,q.y))/H; float r=length(e),g=uGl; float star=max(0.,.014/(abs(e.y)+.010)-.10-abs(e.x)*.62/max(g,.05))+max(0.,.010/(abs(e.x)+.008)-.10-abs(e.y)*1.5/max(g,.05)); c=mix(c,vec3(1.),clamp(star*g*1.6,0.,1.)); c+=vec3(.9,.8,.6)*exp(-r*r*26.)*g*.5; } // 目の光
 float ln=A(.012-abs(1.-abs(y)-.115)); c=mix(c,vec3(1.,.97,.90),ln*step(.05,tip)); c=mix(c,ink,A(.055-edge)); return vec4(c,al); }
void main(){ vec2 p=(gl_FragCoord.xy/uRes-.5)*vec2(uRes.x/uRes.y,1.)*2.; vec2 nn=normalize(vec2(-.46*uSide,1.)),d=vec2(nn.y,-nn.x)*uSide; vec4 r=vec4(0.); if(uCut<=0.) r=band(p); else { float g=uCut*uCut; for(int k=0;k<2;k++){ float s=k==0?1.:-1.; vec2 q=p-d*s*g*2.6-nn*s*uCut*.16; vec4 v=band(q); v.a*=step(0.,dot(q-vec2(0.,uBand.x),nn)*s); r=mix(r,v,v.a); } float l=abs(dot(p-vec2(0.,uBand.x),nn)); r=mix(r,vec4(1.),A(.02*(1.-uCut)-l)*step(uCut,.5)); }
 if(r.a<.004) discard; gl_FragColor=vec4(r.rgb,r.a);
#include <colorspace_fragment>
}`;
const TONE = Object.fromEntries(Object.entries(HUE).map(([k, h]) => [k, h.band]));
export class Cutin {
  constructor(R, shared, scene, back, F, who) {
    Object.assign(this, { R, shared, scene, back, F, who }); this.cam = new THREE.PerspectiveCamera(20, 2.6, .05, 40); this.list = []; this.sc = new THREE.Scene(); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sz = V();
    this.slots = [0, 1].map(() => { const rt = new THREE.RenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType }), dep = new THREE.RenderTarget(4, 4, { depthTexture: new THREE.DepthTexture(4, 4), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), u = { uFace: { value: rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uBand: { value: new THREE.Vector4() }, uOpen: { value: 0 }, uCut: { value: 0 }, uSide: { value: 1 }, uTime: { value: 0 }, uSeed: { value: 0 }, uGl: { value: 0 }, uFlip: { value: 1 }, uZoom: { value: 1 }, uLit: { value: 1 }, uEye: { value: new THREE.Vector2(.5, .5) }, a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, ink: { value: new THREE.Color() } };
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), later({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FS })); m.frustumCulled = false; m.visible = false; this.sc.add(m); return { rt, dep, u, m }; }); this.old = V(); this.clr = new THREE.Color();
  }
  get on() { return this.list.length > 0; }
  // 帯を出す。T=割れるまでの時間 y=高さ(-1〜1) half=太さ
  go(i, { T = .56, y = .12, half = .40, tilt = .10, zoom = 1, x = -.30, slot = 0 } = {}) { this.list = this.list.filter(q => q.slot !== slot); this.list.push({ i, T, y, half, tilt, zoom, x, slot, t: 0, seed: Math.random() * 40, warm: 0 }); }
  skip() { for (const q of this.list) q.t = Math.max(q.t, q.T); } clear() { this.list.length = 0; for (const s of this.slots) s.m.visible = false; }
  // 顔の前に置くカメラ。頭の骨について動く
  aim(i, push) { const H = this.F[i].B.head, f = V(1, 0, 0).transformDirection(H), r = V(0, 0, 1).transformDirection(H), u = V(0, 1, 0).transformDirection(H), e = V(.075, .046, 0).applyMatrix4(H), sg = i ? -1 : 1, c = this.cam; u.lerp(V(0, 1, 0), .55).normalize(); c.position.copy(e).addScaledVector(f, .92 - push * .10).addScaledVector(r, sg * .52).addScaledVector(u, .015); c.up.copy(u); c.lookAt(e.x - f.x * .035, e.y + .004, e.z - f.z * .035); c.fov = 15.5; c.near = .3; c.far = 6; c.updateProjectionMatrix(); c.updateMatrixWorld(); return e; }
  update(dt) { for (const q of this.list) q.t += dt; this.list = this.list.filter(q => q.t < q.T + .30); }
  // main の描画のあとに呼ぶ。W,H は実際の画素数
  draw(cam, to = null) {
    const { R, shared, scene, back } = this; for (const s of this.slots) s.m.visible = false; if (!this.list.length) return; const W = R.domElement.width, H = R.domElement.height, bg = scene.background, sh = R.shadowMap.autoUpdate, scr = shared.uScr.value.clone(), cm = shared.uCam.value.clone(), dp = shared.uDep.value, imp = shared.uImp.value, fg = shared.uFog.value.w, ca = R.getClearAlpha(); R.getClearColor(this.clr); R.shadowMap.autoUpdate = false; shared.uImp.value = 0; shared.uFog.value.w = 0; scene.background = null;
    for (const q of this.list) { const s = this.slots[q.slot], u = s.u, h = Math.min(560, Math.round(H * q.half * .92)), w = Math.round(h * 2.6); if (s.w !== w) { s.w = w; s.rt.setSize(w, h); s.dep.setSize(w, h); } const e = this.aim(q.i, q.t), c = this.cam; c.layers.set(1 + q.i);
      shared.uScr.value.set(1 / w, 1 / h, c.projectionMatrix.elements[5] * h / 2, 1); shared.uCam.value.set(c.near, c.far); shared.uDep.value = s.dep.depthTexture; R.setClearColor(0, 0); R.setRenderTarget(s.dep); R.clear(); R.render(back, c); R.setRenderTarget(s.rt); R.clear(); R.render(scene, c);
      const T = TONE[this.who()[q.i]] || TONE.kuro; u.a.value.set(T[0]); u.b.value.set(T[1]); u.ink.value.set(T[2]); u.uRes.value.set(W, H); const sd = q.i ? -1 : 1, asp = W / H; u.uSide.value = sd; u.uFlip.value = sd * (q.i ? -1 : 1); u.uBand.value.set(q.y, q.half, q.tilt * sd, q.x * asp); u.uOpen.value = out(q.t / .16); u.uCut.value = clamp((q.t - q.T) / .28); u.uTime.value = q.t * 3; u.uSeed.value = q.seed; u.uZoom.value = q.zoom * (1 + .07 * q.t / q.T); u.uLit.value = 1; const g = clamp((q.t - .17) / .07) * (1 - clamp((q.t - .27) / .22)); u.uGl.value = g; e.project(c); u.uEye.value.set(e.x * .5 + .5, e.y * .5 + .5); s.m.visible = true; }
    scene.background = bg; shared.uScr.value.copy(scr); shared.uCam.value.copy(cm); shared.uDep.value = dp; shared.uImp.value = imp; shared.uFog.value.w = fg; R.shadowMap.autoUpdate = sh; R.setClearColor(this.clr, ca); R.setRenderTarget(to); const ac = R.autoClear; R.autoClear = false; R.render(this.sc, this.oc); R.autoClear = ac;
  }
}
