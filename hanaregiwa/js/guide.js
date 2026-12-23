// 読みの手がかりを、野の中に描く：来る太刀筋（墨＝弾く・朱＝かわす・金＝下がる）と、足もとの間合いの扇（一歩で刃が届く広さ。赤=相手 白金=自分）
import * as THREE from 'three';
import { pose, kin, pts } from './duel.js';
import { K, KEYS } from './keys.js';
const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float A(float x){return clamp(x/max(fwidth(x),1e-4)+.5,0.,1.);}';
const brush = (fs, u, o = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, ...o, uniforms: u, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;${NOISE}${fs}` });
const FAN = [['#fff1c9', '#fffaf0'], ['#d8301c', '#b3140c']], INK = new THREE.Color('#1b1622'), RED = new THREE.Color('#d1281a'), GOLD = new THREE.Color('#e2a018'), SEG = 46;
export class Guide {
  constructor(scene) {
    const g = this.g = new THREE.BufferGeometry(), uv = [], ix = []; for (let i = 0; i <= SEG; i++) uv.push(i / SEG, 0, i / SEG, 1); for (let i = 0; i < SEG; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    // 筆の一筆：はじめは細くかすれ、当たる所へ向けて太く濃くなる。縁に紙の色を残して、暗い着物の上でも読める
    this.m = new THREE.Mesh(g, brush('uniform float go,al,wide,sd;uniform vec3 c;void main(){float x=u.x,y=u.y;float st=n(vec2(x*3.+sd,y*24.))*.62+n(vec2(x*9.,y*58.+sd))*.38,w=mix(.30,1.,smoothstep(0.,.55,x))*(1.-smoothstep(.94,1.,x)*.7),e=w*.5-abs(y-.5);float f=e-(st-.35)*.24*(1.-.55*smoothstep(.35,.9,x)),k=A((go-x)*.5+(st-.5)*.05);float a=A(f)*k;float r=A(f+.070)*k;if(r<.01)discard;vec3 q=mix(vec3(1.,.97,.90),c,a);gl_FragColor=vec4(q,max(a*(.62+.26*st),(r-a)*.85)*al);\n#include <colorspace_fragment>\n}', { go: { value: 0 }, al: { value: 0 }, wide: { value: 0 }, sd: { value: 0 }, c: { value: INK.clone() } }, { depthTest: false })); this.m.frustumCulled = false; this.m.renderOrder = 17; this.m.visible = false; scene.add(this.m); this.on = 0; this.go = 0; this.al = 0; this.pow = 1;
    // 間合いの扇：足もとの地面に、一歩で刃が届く広さを描く。縁は筆の弧。相手が中にいれば、濃くなる
    const fan = new THREE.BufferGeometry(), fu = [], fi = [], A = 44, B = 6; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) fu.push(i / A, j / B); for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * (B + 1) + j; fi.push(a, a + 1, a + B + 1, a + 1, a + B + 2, a + B + 1); } fan.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); fan.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(fu.length / 2 * 3), 3)); fan.setIndex(fi);
    this.fans = [0, 1].map(i => { const m = new THREE.Mesh(fan, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { at: { value: new THREE.Vector3() }, dir: { value: new THREE.Vector2(1, 0) }, L: { value: 1.8 }, al: { value: 0 }, k: { value: 0 }, t: { value: 0 }, c: { value: new THREE.Color(FAN[i][0]) }, d: { value: new THREE.Color(FAN[i][1]) }, foe: { value: i } },
      vertexShader: 'varying vec2 u,w;uniform vec3 at;uniform vec2 dir;uniform float L;void main(){u=uv;float a=(uv.x-.5)*1.36,r=mix(.20,L,uv.y);vec2 q=vec2(cos(a),sin(a))*r;w=at.xz+vec2(dir.x*q.x-dir.y*q.y,dir.y*q.x+dir.x*q.y);gl_Position=projectionMatrix*viewMatrix*vec4(w.x,at.y,w.y,1.);}',
      fragmentShader: `varying vec2 u,w;uniform float L,al,k,t,foe;uniform vec3 c,d;${NOISE}void main(){float r=(1.-u.y)*(L-.20),s=min(u.x,1.-u.x)*1.36*mix(.20,L,u.y),st=n(vec2(u.x*26.+foe*9.,u.y*7.))*.6+n(w*9.)*.4;float edge=smoothstep(.085,.030,r+(st-.5)*.05),side=smoothstep(.030,.008,s)*.55*smoothstep(.0,.35,u.y);float h=smoothstep(.44,.56,abs(fract((w.x+w.y*.6)*4.6)-.5)*2.);float fill=mix(.10,.30,u.y*u.y)*(1.+.55*k)+h*.07*foe;float wave=smoothstep(.10,.0,abs(fract(u.y*1.-t*.55)-.5))*.16*k;float a=max(fill+wave,max(edge*(.72+.28*k),side));gl_FragColor=vec4(mix(c,d,max(edge,side)),a*al);\n#include <colorspace_fragment>\n}` })); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m); return { m, U: m.material.uniforms, al: 0, L: 0 }; });
    this.p = new Float64Array(KEYS.length); this.k = pts();
  }
  // r=これから起きる一合 i=仕掛けた側 W=その武器 q=手の性質 pow=見え方の濃さ
  path(r, i, W, q, pow = 1) {
    const m = r.m[i], P = this.g.attributes.position.array, t1 = m.hit + (q.stab ? .01 : m.wide ? .09 : .05), t0 = m.kind === 'push' ? Math.max(.02, m.hit - .26) : (m.tw ?? m.hit - .16) + (q.stab ? .02 : -.01), at = (t, s) => { kin(pose(r, i, t, this.p), this.k); return [0, 1, 2].map(j => this.k.b[j] + this.k.d[j] * s); }, L = W.len, s0 = m.legs || W.pole ? L * .62 : L * .46, h0 = q.stab && at(t0, W.pole ? L * .30 : .02), h1 = q.stab && at(m.hit, L + .04); // 突きは、手元から当たる先までの一直線
    for (let n = 0; n <= SEG; n++) { const u = n / SEG, t = t0 + (t1 - t0) * (q.stab || m.kind === 'push' ? Math.min(1, u * 1.18) : u); let a, b;
      if (m.kind === 'push') { kin(pose(r, i, t, this.p), this.k); const c = Math.cos(this.p[K.ry] * Math.PI / 180), s = Math.sin(this.p[K.ry] * Math.PI / 180), f = .26 + u * .30; a = [this.k.ch[0] + c * f, 1.36, this.k.ch[2] + s * f]; b = [a[0], .90, a[2]]; }
      else if (q.stab) { a = [0, 1, 2].map(j => h0[j] + (h1[j] - h0[j]) * u); b = a.slice(); a[1] += .060; b[1] -= .060; }
      else { a = at(t, L * 1.04); b = at(t, s0); if (m.wide || m.flat) { a[1] += .035; b[1] -= .075; } }
      P.set(b, n * 6); P.set(a, n * 6 + 3); }
    this.g.attributes.position.needsUpdate = true; const U = this.m.material.uniforms; U.c.value.copy(q.parry ? INK : q.dodge ? RED : GOLD); U.wide.value = q.dodge ? 0 : 1; U.sd.value = Math.random() * 30; this.go = 0; this.on = 1; this.pow = pow; this.m.visible = pow > 0;
  }
  off() { this.on = 0; }
  // st=いまの体勢 reach=[左,右]の届く長さ feet=[腰の位置] show=見せるか
  update(rdt, o) {
    if (this.m.visible) { this.go = Math.min(1.12, this.go + rdt / .20); this.al += ((this.on ? this.pow : 0) - this.al) * (1 - 2 ** (-rdt / (this.on ? .03 : .07))); const U = this.m.material.uniforms; U.go.value = this.go; U.al.value = this.al; if (!this.on && this.al < .02) this.m.visible = false; }
    this.time = (this.time || 0) + rdt; for (const i of [0, 1]) { const q = this.fans[i], U = q.U; q.al += ((o ? o.at[i].dim : 0) - q.al) * (1 - 2 ** (-rdt / .10)); q.m.visible = q.al > .02; U.al.value = q.al; U.t.value = this.time; if (!q.m.visible || !o) continue; const { x, z, dx, dz, L } = o.at[i]; q.L += (L - q.L) * (q.L ? 1 - 2 ** (-rdt / .06) : 1); U.at.value.set(x, .022 + i * .006, z); U.dir.value.set(dx, dz); U.L.value = q.L; U.k.value += ((o.in[i] ? 1 : 0) - U.k.value) * (1 - 2 ** (-rdt / .08)); }
  }
  clear() { this.on = 0; this.al = 0; this.m.visible = false; for (const q of this.fans) { q.al = 0; q.m.visible = false; } }
}
