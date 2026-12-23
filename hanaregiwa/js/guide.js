// 読みの手がかりを、野の中に描く：来る太刀筋（墨＝弾ける・朱＝弾けない・横に広い＝かわせない）と、足もとの間合いの線（斬りが一歩で届く長さ）
import * as THREE from 'three';
import { pose, kin, pts } from './duel.js';
import { K, KEYS } from './keys.js';
import { HUE } from './cast.js';
const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float A(float x){return clamp(x/max(fwidth(x),1e-4)+.5,0.,1.);}';
const brush = (fs, u, o = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, ...o, uniforms: u, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;${NOISE}${fs}` });
const INK = new THREE.Color('#1b1622'), RED = new THREE.Color('#d1281a'), SEG = 46;
export class Guide {
  constructor(scene) {
    const g = this.g = new THREE.BufferGeometry(), uv = [], ix = []; for (let i = 0; i <= SEG; i++) uv.push(i / SEG, 0, i / SEG, 1); for (let i = 0; i < SEG; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    // 筆の一筆：はじめは細くかすれ、当たる所へ向けて太く濃くなる。縁に紙の色を残して、暗い着物の上でも読める
    this.m = new THREE.Mesh(g, brush('uniform float go,al,wide,sd;uniform vec3 c;void main(){float x=u.x,y=u.y;float st=n(vec2(x*3.+sd,y*24.))*.62+n(vec2(x*9.,y*58.+sd))*.38,w=mix(.30,1.,smoothstep(0.,.55,x))*(1.-smoothstep(.94,1.,x)*.7),e=w*.5-abs(y-.5);float f=e-(st-.35)*.24*(1.-.55*smoothstep(.35,.9,x)),k=A((go-x)*.5+(st-.5)*.05);float a=A(f)*k;float r=A(f+.070)*k;if(r<.01)discard;vec3 q=mix(vec3(1.,.97,.90),c,a);gl_FragColor=vec4(q,max(a*(.62+.26*st),(r-a)*.85)*al);\n#include <colorspace_fragment>\n}', { go: { value: 0 }, al: { value: 0 }, wide: { value: 0 }, sd: { value: 0 }, c: { value: INK.clone() } }, { depthTest: false })); this.m.frustumCulled = false; this.m.renderOrder = 17; this.m.visible = false; scene.add(this.m); this.on = 0; this.go = 0; this.al = 0; this.pow = 1;
    // 間合いの線：足もとから相手へ、斬りが一歩で届く長さだけ伸びる。先の印を相手が越えていれば、もう届く
    this.lines = [0, 1].map(i => { const line = () => brush('uniform float al,k,sd;uniform vec3 c;void main(){float st=n(vec2(u.x*14.+sd,u.y*3.+sd))*.6+n(vec2(u.x*60.,u.y*6.))*.4;float e=.5-abs(u.y-.5);float f=e*2.*smoothstep(0.,.10,u.x)-(st*.75+.05)*(1.-.45*k);float a=A(f);if(a<.02)discard;gl_FragColor=vec4(c,a*al);\n#include <colorspace_fragment>\n}', { al: { value: 0 }, k: { value: 0 }, sd: { value: i * 7.3 }, c: { value: new THREE.Color() } }), b = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), line()), e = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), line()); e.material.depthTest = false; for (const m of [b, e]) { m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m); } return { b, e, al: 0, L: 0 }; });
    this.p = new Float64Array(KEYS.length); this.k = pts();
  }
  dress(who) { who.forEach((w, i) => { for (const m of [this.lines[i].b, this.lines[i].e]) m.material.uniforms.c.value.set(HUE[w].band[1]); }); }
  // r=これから起きる一合 i=仕掛けた側 W=その武器 q=手の性質 pow=見え方の濃さ
  path(r, i, W, q, pow = 1) {
    const m = r.m[i], P = this.g.attributes.position.array, t1 = m.hit + (q.stab ? .01 : m.wide ? .09 : .05), t0 = m.kind === 'push' ? Math.max(.02, m.hit - .26) : (m.tw ?? m.hit - .16) + (q.stab ? .02 : -.01), at = (t, s) => { kin(pose(r, i, t, this.p), this.k); return [0, 1, 2].map(j => this.k.b[j] + this.k.d[j] * s); }, L = W.len, s0 = m.legs || W.pole ? L * .62 : L * .46, h0 = q.stab && at(t0, W.pole ? L * .30 : .02), h1 = q.stab && at(m.hit, L + .04); // 突きは、手元から当たる先までの一直線
    for (let n = 0; n <= SEG; n++) { const u = n / SEG, t = t0 + (t1 - t0) * (q.stab || m.kind === 'push' ? Math.min(1, u * 1.18) : u); let a, b;
      if (m.kind === 'push') { kin(pose(r, i, t, this.p), this.k); const c = Math.cos(this.p[K.ry] * Math.PI / 180), s = Math.sin(this.p[K.ry] * Math.PI / 180), f = .26 + u * .30; a = [this.k.ch[0] + c * f, 1.36, this.k.ch[2] + s * f]; b = [a[0], .90, a[2]]; }
      else if (q.stab) { a = [0, 1, 2].map(j => h0[j] + (h1[j] - h0[j]) * u); b = a.slice(); a[1] += .060; b[1] -= .060; }
      else { a = at(t, L * 1.04); b = at(t, s0); if (m.wide || m.flat) { a[1] += .035; b[1] -= .075; } }
      P.set(b, n * 6); P.set(a, n * 6 + 3); }
    this.g.attributes.position.needsUpdate = true; const U = this.m.material.uniforms; U.c.value.copy(q.parry ? INK : RED); U.wide.value = q.dodge ? 0 : 1; U.sd.value = Math.random() * 30; this.go = 0; this.on = 1; this.pow = pow; this.m.visible = pow > 0;
  }
  off() { this.on = 0; }
  // st=いまの体勢 reach=[左,右]の届く長さ feet=[腰の位置] show=見せるか
  update(rdt, o) {
    if (this.m.visible) { this.go = Math.min(1.12, this.go + rdt / .20); this.al += ((this.on ? this.pow : 0) - this.al) * (1 - 2 ** (-rdt / (this.on ? .03 : .07))); const U = this.m.material.uniforms; U.go.value = this.go; U.al.value = this.al; if (!this.on && this.al < .02) this.m.visible = false; }
    for (const i of [0, 1]) { const q = this.lines[i], on = !!o; q.al += ((on ? (o.in[i] ? .95 : .55) : 0) - q.al) * (1 - 2 ** (-rdt / .09)); const vis = q.al > .02; q.b.visible = q.e.visible = vis; if (!vis || !o) { for (const m of [q.b, q.e]) m.material.uniforms.al.value = q.al; continue; }
      const { x, z, dx, dz, L } = o.at[i]; q.L += (L - q.L) * (q.L ? 1 - 2 ** (-rdt / .06) : 1); const n = i ? -.09 : .09, y = i ? .215 : .165, ry = -Math.atan2(dz, dx); q.b.position.set(x + dx * q.L / 2 + o.nx * n, y, z + dz * q.L / 2 + o.nz * n); q.b.rotation.y = ry; q.b.scale.set(q.L, .024, 1); q.e.position.set(x + dx * q.L + o.nx * n, y + (i ? .04 : -.04), z + dz * q.L + o.nz * n); q.e.rotation.set(0, ry, 0); q.e.scale.set(.034, .17, 1); for (const m of [q.b, q.e]) { m.material.uniforms.al.value = q.al; m.material.uniforms.k.value = o.in[i] ? 1 : 0; } }
  }
  clear() { this.on = 0; this.al = 0; this.m.visible = false; for (const q of this.lines) { q.al = 0; q.b.visible = q.e.visible = false; } }
}
