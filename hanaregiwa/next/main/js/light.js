// みんなで使う光
// ① 街灯の影：光の側から二人（体と武器）の奥行きを描いておき、地面・壁・人物のどれもが同じ絵を読む。だから、腕や武器の影が、体にも、相手にも、壁にも、同じ向きに落ちる
// ② 技の光 shared.lamps：8つまで。火花・爆発・必殺技の光をここへ書きこむと、人物・地面・街・霧が、いっしょに照らされる
// ③ 波紋 shared.ripple(x, z, 強さ, 半径)：ぬれた路面に波を起こす
import * as THREE from 'three';
import { Fn, Loop, clamp, cos, dot, float, int, interleavedGradientNoise, max, min, normalize, pow, reflect, screenCoordinate, sin, smoothstep, sqrt, step, texture, uniform, uniformArray, vec2, vec3, vec4 } from 'three/tsl';
import { shared, near } from './shared.js?v=1224183457';
import { mat, num, v4 } from './tsl.js?v=1224183457';
import { calm } from './gfx.js?v=1224183457';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { abs, min: mn, max: mx, exp, log2 } = Math;
/* ---------- ① 街灯の影 ---------- */
// uSM=世界→光の画面 uSZ=光からの奥行き（0〜1）を出す式の係数 uSR=(1m が絵の何割か, 奥行き 1 が何 m か)
export const uSM = num(new THREE.Matrix4()), uSZ = v4(), uSR = v4(.2, 16), sunRT = near(), sunMap = texture(sunRT.depthTexture), beam = V(-.30, .80, .56).normalize(); // beam=街灯の方角。人物の陰の向き（shared.uKey）と同じにする
const spot = p => { const q = uSM.mul(vec4(p, 1)); return vec2(q.x.mul(.5).add(.5), q.y.mul(-.5).add(.5)); }, depthOf = p => dot(p, uSZ.xyz).add(uSZ.w), spin = () => interleavedGradientNoise(screenCoordinate.xy).mul(6.2832), inside = s => step(max(s.x.sub(.5).abs(), s.y.sub(.5).abs()), .5);
const tap = (s, a, i, n, r) => { const t = a.add(i * 2.399963), k = Math.sqrt((i + .5) / n); return sunMap.sample(s.add(vec2(cos(t), sin(t)).mul(r.mul(k)))).level(0).r; };
// p の所の影の濃さ（0〜1）。影を作る物が遠いほど、ふちが広くぼける（光源に大きさがあるため。PCSS, Fernando 2005 の考え方）。lift=面から少し浮かせる長さ（自分の影が点々に出るのを防ぐ）
export const castSoft = (p, { nb = 6, nt = 12, lift = .02, size = .060, lo = .014, hi = .13 } = {}) => {
  const s = spot(p).toVar(), far = depthOf(p).sub(uSR.y.reciprocal().mul(lift)).toVar(), a = spin().toVar(), d = float(0).toVar(), c = float(0).toVar(), k = float(0).toVar(); for (let i = 0; i < nb; i++) { const z = tap(s, a, i, nb, uSR.x.mul(.11)).toVar(), o = step(z, far); d.addAssign(far.sub(z).mul(o)); c.addAssign(o); }
  const r = clamp(d.div(max(c, 1)).mul(uSR.y).mul(size), lo, hi).mul(uSR.x).toVar(); for (let i = 0; i < nt; i++) k.addAssign(step(tap(s, a, i, nt, r), far)); return k.div(nt).mul(inside(s));
};
// 人物の体に落ちる、くっきりした影（アニメの塗り分けに使う。0〜1）。n=面の向き
export const castSharp = (p, n, nt = 8) => { const q = p.add(n.mul(.012)).toVar(), s = spot(q).toVar(), far = depthOf(q).sub(uSR.y.reciprocal().mul(.014)).toVar(), a = spin().toVar(), k = float(0).toVar(); for (let i = 0; i < nt; i++) k.addAssign(step(tap(s, a, i, nt, uSR.x.mul(.0075)), far)); return smoothstep(.35, .65, k.div(nt)).mul(inside(s)); };
export const castHard = p => { const s = spot(p); return step(sunMap.sample(s).level(0).r, depthOf(p)).mul(inside(s)); }; // 一回だけ見る（霧の中の筋に）
export const sun = new THREE.OrthographicCamera(-3, 3, 3, -3, 1, 17);
const cast = new THREE.Scene(), solid = mat({ frag: vec4(1), colorWrite: false, side: THREE.DoubleSide }), moved = new WeakMap(), solidOf = m => { if (!m.positionNode) return solid; let q = moved.get(m); if (!q) moved.set(m, q = mat({ frag: vec4(1), colorWrite: false, side: THREE.DoubleSide, positionNode: m.positionNode })); return q; }, arms = new WeakMap(), at = V();
// 武器は人物の奥行きの場面（back）に入っていないので、同じ形を借りて影だけ描く
const held = f => { for (const s of [f.sword, f.off]) if (s) { let a = arms.get(s); if (!a) { a = []; s.traverse(o => { if (o.isMesh && o.castShadow) { const m = new THREE.Mesh(o.geometry, solidOf(o.material)); m.userData = o.userData; /* 刃の伸び・引きのばし・蛇腹剣の節も、影に出る（材質の positionNode と、武器ごとの値を借りる） */ m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.matrixWorld = o.matrixWorld; a.push([m, o]); } }); arms.set(s, a); } s.updateMatrixWorld(true); for (const [m, o] of a) { let on = s.visible && o.visible; for (let p = o.parent; p && p !== s; p = p.parent) on &&= p.visible; m.visible = on; cast.add(m); } } };
export function drawSun(R, F, back, size) {
  if (sunRT.width !== size) sunRT.setSize(size, size); cast.clear(); for (const f of F) held(f); const a = F[0].chestPos, b = F[1].chestPos, x = (a.x + b.x) / 2, h = mn(5.4, abs(a.x - b.x) * .42 + 1.75), n = 1, f = 17;
  sun.left = sun.bottom = -h; sun.right = sun.top = h; sun.near = n; sun.far = f; at.set(x, .95, -.1); sun.position.copy(beam).multiplyScalar(9).add(at); sun.lookAt(at); sun.updateMatrixWorld(); sun.updateProjectionMatrix(); R.setRenderTarget(sunRT); R.render(back, sun); if (cast.children.length) { const ac = R.autoClear; R.autoClear = false; R.render(cast, sun); R.autoClear = ac; }
  uSM.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse); const k = 1 / (f - n); uSZ.value.set(-beam.x * k, -beam.y * k, -beam.z * k, (beam.dot(sun.position) - n) * k); uSR.value.set(1 / (2 * h), f - n, 0, 0);
}
/* ---------- ② 技の光 ---------- */
const N = 8, A = Array.from({ length: N }, () => new THREE.Vector4(0, -99, 0, 1)), B = Array.from({ length: N }, () => new THREE.Vector4()), uA = uniformArray(A, 'vec4'), uB = uniformArray(B, 'vec4'), uN = uniform(0, 'int'), tint = new THREE.Color();
export const lamps = shared.lamps = {
  n: 0, list: [], past: [], uA, uB, uN,
  // ひらめき。p=場所{x,y,z} c=色 k=強さ（1=火花 2=強い当たり 4=超必殺） r=届く長さ(m) life=消えるまでの秒
  flash(p, c, k = 1, r = 2.6, life = .30) { this.put({ x: p.x, y: p.y, z: p.z, c: tint.set(c).clone(), k, r, life, t: 0 }); if (k >= 1) this.past.push(0); },
  // 灯しつづける光（刃の光・飛び道具など）。key=名前。毎コマ呼ぶあいだ灯り、呼ばなくなると .12 秒で消える
  hold(key, p, c, k = 1, r = 2) { const o = this.list.find(q => q.key === key); if (o) { o.x = p.x; o.y = p.y; o.z = p.z; o.k = k; o.r = r; o.c.set(c); o.t = 0; } else this.put({ key, x: p.x, y: p.y, z: p.z, c: tint.set(c).clone(), k, r, life: .12, t: 0 }); },
  put(o) { if (this.list.length >= N) { let j = 0; this.list.forEach((q, i) => { if (this.now(q) < this.now(this.list[j])) j = i; }); this.list.splice(j, 1); } this.list.push(o); },
  now(o) { const u = 1 - mn(1, o.t / o.life); return o.k * u * u * (o.key ? 1 : 1); },
  // 毎コマ：弱まらせて、塗りへ渡す。1秒に3回を超えて続けてひらめくときは、明滅にならないよう、消えかたをゆるめて灯りっぱなしに近づける
  step(dt) { this.past = this.past.map(t => t + dt).filter(t => t < 1); const slow = this.past.length > 3 ? .35 : 1, dim = calm() ? .4 : 1; for (const o of this.list) o.t += dt * (o.key ? 1 : slow); this.list = this.list.filter(o => o.t < o.life); this.n = this.list.length; uN.value = this.n; this.list.forEach((o, i) => { const k = this.now(o) * dim; A[i].set(o.x, o.y, o.z, 1 / o.r); B[i].set(o.c.r * k, o.c.g * k, o.c.b * k, k); }); },
};
// p の面（向き n）が、技の光から受ける明るさ。cel=1 なら、光の当たる境目をくっきりさせる（人物用）
const each = f => Fn(() => { const s = vec3(0).toVar(); Loop({ start: int(0), end: uN, type: 'int', condition: '<' }, ({ i }) => { const a = uA.element(i).toVar(), b = uB.element(i), d = a.xyz.sub(f.p).toVar(), q = dot(d, d).toVar(), x = q.mul(a.w).mul(a.w).toVar(), w = clamp(float(1).sub(x.mul(x)), 0, 1).toVar(); s.addAssign(b.xyz.mul(w).mul(f.k(d.div(sqrt(max(q, 1e-4))), w, x))); }); return s; })(); // w は、届く長さの所で、きれいに 0 になる
export const lampLight = (p, n, { cel = 0 } = {}) => each({ p, k: (l, w, x) => { const g = dot(n, l); return w.div(x.mul(5).add(1)).mul(cel ? smoothstep(-.06, .14, g).mul(.8).add(smoothstep(.55, .72, g).mul(.35)) : clamp(g.mul(.8).add(.2), 0, 1)); } });
// ぬれた面・金属に映る、技の光の照り。v=カメラの向き sharp=大きいほど小さく鋭い
export const lampShine = (p, n, v, sharp = 28) => { const r = reflect(v.negate(), n).toVar(); return each({ p, k: l => pow(max(dot(r, l), 0), sharp) }); };
// 霧の中の一点が受ける、技の光（向きなし）
export const lampFog = p => { const s = vec3(0).toVar(); Loop({ start: int(0), end: uN, type: 'int', condition: '<' }, ({ i }) => { const a = uA.element(i).toVar(), d = a.xyz.sub(p).toVar(), x = dot(d, d).mul(a.w).mul(a.w).toVar(), w = clamp(float(1).sub(x.mul(x)), 0, 1); s.addAssign(uB.element(i).xyz.mul(w.mul(w)).div(x.mul(9).add(.35))); }); return s; };
/* ---------- ③ 波紋 ---------- 波の計算（wave.js）がある端末では、そこへ渡す。ない端末では、新しい4つだけを輪として描く */
const Q = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 9, 0)), uQ = uniformArray(Q, 'vec4'); let qi = 0;
export const ripples = { wave: null, uQ, step(dt) { for (const q of Q) q.z += dt; } };
shared.ripple = (x, z, k = .4, r = .06) => { if (ripples.wave) ripples.wave.add(x, z, k, r); else if (k > .12) { Q[qi].set(x, z, 0, mn(1, k)); qi = (qi + 1) % 4; } };
// 輪の傾き（映り込みをゆがませる量）。波は秒速 1.1m で広がり、1.2秒で消える
export const ringSlope = p => { const s = vec2(0).toVar(); Loop({ start: int(0), end: int(4), type: 'int', condition: '<' }, ({ i }) => { const q = uQ.element(i).toVar(), o = p.sub(q.xy).toVar(), d = sqrt(max(dot(o, o), 1e-5)).toVar(), x = d.sub(q.z.mul(1.1)).mul(26); s.addAssign(o.div(d).mul(sin(clamp(x, -9.42, 6.28))).mul(q.w).mul(clamp(float(1).sub(q.z.div(1.2)), 0, 1).pow(2))); }); return s; };
