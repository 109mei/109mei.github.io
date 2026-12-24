// 飛び道具。投げナイフ（Knives）と、手を離れてまた手もとへ戻ってくる斧と輪（Flight）
import * as THREE from 'three';
import { solid, kd0, INK } from './blades.js?v=12250238';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), R = (a = 1, b = 0) => b + Math.random() * a;
function shape() { // 切先は +Y。菱形の刃・細い握り・輪
  const P = [], I = [], a = [[0, .150, 0], [.0230, .040, 0], [0, .040, .0075], [-.0230, .040, 0], [0, .040, -.0075], [0, .006, 0]]; for (const [i, j, k] of [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]]) for (const q of [i, k, j]) { I.push(P.length / 3); P.push(...a[q]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const h = new THREE.CylinderGeometry(.0058, .0058, .070, 8); h.translate(0, -.026, 0); const r = new THREE.TorusGeometry(.0135, .0042, 6, 14); r.translate(0, -.074, 0); return [kd0(g), kd0(h), kd0(r)];
}
/* ---------- 大鉈の「鎖つかみ」の鎖 ----------
   左手から相手へ飛び、胴に巻きつき、張ったまま手ぐり寄せて間合いを詰める。なぜ遠くからつかめるのかを、目で分かるようにする
   輪はあらかじめ一列に並べた一つの形で、手から先までの長さのぶんだけ描く（drawRange）。だから、何個見えても描く回数は同じ */
const GAP = .114, LINKS = 60;
function linked(at) { // at(k)=k 番目の輪の [行列]。同じ形を並べて、一つにまとめる
  const P = [], N = [], I = [], o = new THREE.TorusGeometry(.047, .0165, 4, 9).toNonIndexed(), a = V(), n3 = new THREE.Matrix3(); o.scale(1, 1.5, 1); o.computeVertexNormals(); const q = o.attributes.position, nm = o.attributes.normal; let k = 0;
  for (const m of at) { n3.getNormalMatrix(m); for (let i = 0; i < q.count; i++) { a.fromBufferAttribute(q, i).applyMatrix4(m); P.push(a.x, a.y, a.z); a.fromBufferAttribute(nm, i).applyMatrix3(n3).normalize(); N.push(a.x, a.y, a.z); I.push(k++); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); g.per = q.count; return g;
}
class Chain {
  constructor(scene) {
    const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), RY = a => new THREE.Matrix4().makeRotationY(a), RX = a => new THREE.Matrix4().makeRotationX(a), M = solid('#d3dbe6', '#5d6880', { metal: true }), LN = solid(INK, INK, { line: true, w: .0024 });
    const line = linked(Array.from({ length: LINKS }, (_, k) => T(0, -.05 - GAP * k, 0).multiply(RY(k % 2 ? Math.PI / 2 : 0)))), n = 17, wrap = linked(Array.from({ length: n * 2 }, (_, k) => RX(k < n ? .16 : -.20).multiply(T(0, k < n ? .075 : -.075, 0)).multiply(RY(k / n * Math.PI * 2)).multiply(T(.235, 0, 0)).multiply(RX(Math.PI / 2)).multiply(RY(k % 2 ? Math.PI / 2 : 0))));
    [this.line, this.wrap] = [line, wrap].map(g => { const o = new THREE.Group(); for (const m of [M, LN]) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; o.add(q); } o.position.y = -60; scene.add(o); return o; }); this.g = line; this.e = null; this.idle = 0; this.a = V(); this.b = V(); this.d = V(); // はじめの1コマだけ見えない所に置いて、塗りをまとめて用意してもらう（main.js の warm）
  }
  // e={ hand:()=>手, body:()=>胴, now:()=>この一合の時刻（終われば −1）, t0 出だし, ts 投げる, ta 着く, th つかむ, hit 届くか, cut 止められる時刻, cb }
  go(e) { this.e = { ...e, st: 0 }; }
  clear() { this.e = null; if (this.idle < 2) return; /* 塗りの用意が済むまでは、消さない */ this.line.visible = this.wrap.visible = false; }
  update() {
    const e = this.e; if (!e) { if (this.idle < 2 && ++this.idle === 2) this.clear(); return; } const t = e.now(), L = this.line, W = this.wrap; if (t < 0 || t < e.t0 - .02) return this.clear(); if (t >= e.cut) { if (e.st === 1 || e.st === 2) e.cb('drop', this.b); return this.clear(); } if (t < e.ts) { L.visible = W.visible = false; return; } if (!e.st) { e.st = 1; e.cb('go', e.hand()); }
    const a = this.a.copy(e.hand()), to = this.d.copy(e.body()), s = Math.sign(to.x - a.x) || 1; to.x -= s * (e.hit ? .20 : .55); const u = (t - e.ts) / (e.ta - e.ts), back = e.hit ? 0 : sm((t - e.ta) / .24), b = this.b.lerpVectors(a, to, u < 1 ? 1 - (1 - u) ** 2 : 1 - back); if (u >= 1 && e.st === 1) { e.st = 2; e.cb(e.hit ? 'wrap' : 'miss', b); }
    const D = a.distanceTo(b), n = Math.min(LINKS, Math.floor(D / GAP)); L.visible = n > 0 && t < e.th; if (L.visible) { this.g.setDrawRange(0, n * this.g.per); L.position.copy(b); L.quaternion.setFromUnitVectors(UP, to.copy(b).sub(a).normalize()); if (u < 1) L.rotateY(u * 5); }
    W.visible = e.hit && u >= 1 && t < e.th + .14; if (W.visible) { const c = e.body(), k = 1 + .7 * (1 - sm((t - e.ta) / .07)); W.position.set(c.x, c.y - .10, c.z); W.rotation.set(0, t * 2 * s, .10 * s); W.scale.set(k, 1, k); } if (t > e.th + .16 || !e.hit && back >= 1) this.clear();
  }
}
// 投げナイフ：三本ひと組で飛び、当たる・弾かれて回る・通り過ぎて壁に刺さる
export class Knives {
  constructor(scene) {
    this.scene = scene; this.chain = new Chain(scene); const G = shape(), LN = solid(INK, INK, { line: true, w: .0016 }); this.sets = [0, 1, 2, 3].map(() => { const metal = solid('#eef3fb', '#7f8aa8', { metal: true }), trim = solid('#ff8a2a', '#a8501a'), glow = new THREE.MeshBasicMaterial({ color: '#ff9a3a', transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
      const tail = new THREE.BufferGeometry(); tail.setAttribute('position', new THREE.Float32BufferAttribute([-.013, -.03, 0, .013, -.03, 0, 0, -.62, 0], 3)); return { on: false, trim, glow, k: [0, 1, 2].map(() => { const g = new THREE.Group(); G.forEach((q, i) => { g.add(new THREE.Mesh(q, i ? trim : metal), new THREE.Mesh(q, LN)); }); const t = new THREE.Mesh(tail, glow); t.renderOrder = 16; g.add(t); g.tail = t; g.visible = false; g.scale.setScalar(1.25); scene.add(g); return { g, v: V(), ax: V(), w: 0 }; }) }; }); this.i = 0;
  }
  // e={from,to,t,t1,end,wall}
  go(e, hue, hit) { const s = this.sets[this.i = (this.i + 1) % this.sets.length]; Object.assign(s, { on: true, t: 0, T: Math.max(.04, e.t1 - e.t), a: V(...e.from), b: V(...e.to), end: e.end, wall: e.wall, hit }); s.glow.color.set(hue.tone[0]); s.trim.uniforms.a.value.set(hue.tone[0]); s.k.forEach((k, n) => { k.st = 'fly'; k.late = n * .010; k.dy = (n - 1) * .115; k.g.visible = true; k.g.tail.visible = true; k.g.scale.setScalar(1.25); }); }
  update(dt, cam) {
    this.chain.update(); if (dt <= 0) return; for (const s of this.sets) if (s.on) { s.t += dt; let live = 0; for (const k of s.k) { const g = k.g; if (k.st === 'off') continue; live++;
      if (k.st === 'fly') { const u = (s.t - k.late) / s.T, past = s.end === 'past'; if (u < 0) { g.visible = false; continue; } g.visible = true; g.position.lerpVectors(s.a, s.b, past ? u : Math.min(1, u)); g.position.y += k.dy * Math.min(1, u); const d = V().subVectors(s.b, s.a); d.y += k.dy; d.normalize(); g.quaternion.setFromUnitVectors(UP, d); g.tail.lookAt(cam.position); g.tail.quaternion.identity();
        if (past && (g.position.x - s.wall) * Math.sign(s.wall) >= -.10) { g.position.x = s.wall - Math.sign(s.wall) * .10; k.st = 'stick'; k.l = 1.3; g.tail.visible = false; s.hit?.('wall', g.position); }
        else if (!past && u >= 1) { if (s.end === 'off') { k.st = 'spin'; k.l = .75; k.v.set(-Math.sign(s.b.x - s.a.x) * R(2.0, .5), R(2.2, 1.8), R(2.6, -1.3)); k.ax.set(R(2, -1), R(2, -1), R(2, -1)).normalize(); k.w = R(16, 18); g.tail.visible = false; } else { k.st = 'off'; g.visible = false; } } }
      else if (k.st === 'spin') { k.l -= dt; k.v.y -= 9.5 * dt; g.position.addScaledVector(k.v, dt); g.rotateOnWorldAxis(k.ax, k.w * dt); if (g.position.y < .02) { g.position.y = .02; k.v.set(k.v.x * .4, Math.abs(k.v.y) * .3, k.v.z * .4); k.w *= .5; } if (k.l <= 0) { k.st = 'off'; g.visible = false; } else g.scale.setScalar(1.25 * Math.min(1, k.l * 5)); }
      else if (k.st === 'stick') { k.l -= dt; if (k.l <= 0) { k.st = 'off'; g.visible = false; } else g.scale.setScalar(1.25 * Math.min(1, k.l * 6)); } }
      if (!live) s.on = false; }
  }
  // 手に持っている武器そのものを飛ばす。f=投げた人 e=出来事（x=axe・ring・rings・wheel） cb(何が,場所)=音と光
  send(f, e, cb) { (this.men ||= new Set()).add(f); (f.fly ||= new Flight(this.scene)).go(f, e, cb); }
  // 投げたまま、相手の後ろで回っている輪を呼び戻す。相手の背中を通って、手もとへ
  home(f, e, cb) { const q = f.fly; if (q?.on && q.park) q.home(f, e, cb); }
  clear() { this.chain.clear(); for (const f of this.men || []) f.fly?.stop(); for (const s of this.sets) { s.on = false; for (const k of s.k) { k.st = 'off'; k.g.visible = false; } } }
}
/* ---------- 手もとへ戻ってくる武器 ----------
   手に持っている本物を、飛んでいる間だけ別の場所に描く（だから、手からは消える）。道すじは、離れた所 → 当たる所（t1）→ 手（t2）
   x：axe=縦に回る斧 ring=横から弧を描く輪 rings=左右の輪が相手を回りこみ、背中から当たる wheel=体のまわりを回りながら広がる輪 */
const Z = V(0, 0, 1), sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, bez = (a, b, c, d, u, o) => { const v = 1 - u, p = v * v * v, q = 3 * v * v * u, r = 3 * v * u * u, w = u * u * u; return o.set(a.x * p + b.x * q + c.x * r + d.x * w, a.y * p + b.y * q + c.y * r + d.y * w, a.z * p + b.z * q + c.z * r + d.z * w); };
const RM = new THREE.Matrix4(), turnOf = (q, m) => { RM.extractRotation(m); if (m.determinant() < 0) { const e = RM.elements; e[8] *= -1; e[9] *= -1; e[10] *= -1; } return q.setFromRotationMatrix(RM); }; // 武器の向き。左右を返した武器は、厚みの向きだけを戻す
const SPIN = { axe: { n: [0, .16, 1], out: 1.6, back: -1.4, w: .15 }, ring: { n: [0, .72, .70], out: 1.4, back: 1.2, w: .12 }, rings: { n: [.10, .62, .78], out: 2.0, back: 1.0, w: .12 }, wheel: { n: [0, .78, .62], out: 2.2, back: 1.4, w: .12 } }; // n=回る面の向き（手前へ傾けて、輪が線に見えないように） out・back=行きと帰りの回転数 w=軌跡の幅の半分
export class Flight {
  constructor(scene) { this.scene = scene; this.L = []; this.t = 0; this.on = false; this.a = V(); this.b = V(); this.p = V(); this.h = V(); this.k = V(); this.c1 = V(); this.c2 = V(); this.qh = new THREE.Quaternion(); this.qs = new THREE.Quaternion(); this.M = new THREE.Matrix4(); this.H = new THREE.Matrix4(); }
  go(f, e, cb) {
    this.stop(); const s = Math.sign(e.to[0] - e.from[0]) || 1, two = /rings|wheel/.test(e.x); Object.assign(this, { on: true, t: 0, skip: true, s, x: e.x, T1: Math.max(.05, e.t1 - e.t), T2: Math.max(.14, e.t2 - e.t), end: e.end, wall: e.wall, cb, turned: false }); this.B = V(...e.to); this.homing = false; this.park = e.t2 > 1e5 ? V(Math.max(-Math.abs(e.wall) + .3, Math.min(Math.abs(e.wall) - .3, this.B.x + s * 1.05)), 2.05, -.18) : null; if (e.end === 'gone') this.B.lerp(V(...e.from), .16);
    this.L = [f.sword, ...(two && f.off ? [f.off] : [])].map((m, i) => { const h = m.userData.hub || [0, .20, 0], hub = V(h[0], h[1], h[2]), P0 = hub.clone().applyMatrix4(m.matrix), Q0 = turnOf(new THREE.Quaternion(), m.matrix), n = V(...SPIN[e.x].n); n.z *= i ? -1 : 1; n.normalize(); const e1 = V(1, 0, 0).addScaledVector(n, -n.x).normalize(), e2 = V().crossVectors(n, e1), X = V(1, 0, 0).applyQuaternion(Q0); return { m, i, hub, P0, Q0, n, e1, e2, a0: Math.atan2(X.dot(e2), X.dot(e1)) }; });
    if (e.x === 'wheel') { // 本物の二つのほかに、風がつくる輪を六つ。形は使い回す
      this.G ||= Array.from({ length: 6 }, () => { const g = new THREE.Group(); for (const c of f.sword.children) { if (!c.isMesh || !c.geometry) continue; const q = new THREE.Mesh(c.geometry, c.material); q.renderOrder = c.renderOrder; q.userData = c.userData; q.frustumCulled = false; g.add(q); } g.matrixAutoUpdate = false; g.visible = false; this.scene.add(g); return g; }); for (const g of this.G) g.visible = true; }
  }
  // 呼び戻す：いまいる所 → 相手の背中（T1） → 手（T2）
  home(f, e, cb) { const o = this.L[0]; if (!o) return; o.P0 = this.at(o, this.t, V(), f, V()).clone(); turnOf(o.Q0, o.m.matrix); Object.assign(this, { t: 0, skip: true, park: null, homing: true, T1: Math.max(.05, e.t1 - e.t), T2: Math.max(.12, e.t2 - e.t), end: e.end, cb, turned: false, B: V(...e.to) }); this.s = Math.sign(f.chestPos.x - this.B.x) || this.s; }
  stop() { this.on = false; this.park = null; this.L = []; for (const g of this.G || []) g.visible = false; }
  // 武器 o の、時刻 t の場所。H=いまの手の中の場所（輪の中心）
  at(o, t, H, f, out) {
    const { s, B, T1, T2, x, end } = this, A = o.P0, i = o.i, c1 = this.c1, c2 = this.c2, d = Math.abs(B.x - (x === 'wheel' ? f.chestPos.x : A.x)), lim = v => { const w = Math.abs(this.wall) - .16; return Math.min(w, Math.max(-w, v)); }, u = Math.min(1, t / T1), v = Math.min(1, Math.max(0, (t - T1) / (T2 - T1)));
    if (this.homing) { if (t < T1) { c1.set(A.x + s * .1, A.y + .25, A.z - .5); c2.set(B.x - s * .8, B.y + .5, B.z - .3); return bez(A, c1, c2, B, u, out); } const k = end === 'off' ? 1.5 : .35; c1.set(B.x + s * .2, B.y + k, B.z + .3); c2.set(H.x - s * .6, H.y + k * .8, H.z + .4); return bez(B, c1, c2, H, v, out); }
    if (this.park && t >= T1) { const P = this.park, q = Math.min(1, (t - T1) / .62); c1.set(B.x + s * 1.3, B.y + .1, B.z - .5); c2.set(P.x + s * .4, P.y - .5, P.z - .3); bez(B, c1, c2, P, sm(q), out); out.y += .06 * Math.sin(t * 2.4) * q; return out; } // 相手の後ろで、回りながら待つ
    if (x === 'wheel') { const c = f.chestPos, R1 = d, th = (u - 1) * Math.PI * 2.5 * s + v * Math.PI * 1.5 * s + i * Math.PI, r = (.45 + (R1 - .45) * u * u) * (1 - .8 * sm(v)), y = c.y + (i ? -.26 : .10) * Math.sin(u * Math.PI * .5) + .05 * Math.sin(th * 2); out.set(lim(c.x + s * Math.cos(th) * r), y, c.z + Math.sin(th) * r * .8); out.lerp(A, 1 - sm(t / .07)); return out.lerp(H, sm((v - .5) / .5)); }
    if (x === 'rings') { const K = this.k.set(lim(B.x + s * .28), B.y, 0), g = i ? -1 : 1; if (t < T1) { c1.set(lim(A.x + s * d * .9), i ? -.35 : 3.1, s * g * .55); c2.set(lim(K.x + s * 1.7), i ? .15 : 2.4, s * g * .35); return bez(A, c1, c2, K, u * (.80 + .20 * u), out); }
      c1.set(K.x - s * .25, i ? .35 : 2.15, s * g * .75); c2.set(H.x + s * .55, H.y + (i ? -.5 : .75), s * g * .45); return bez(K, c1, c2, H, v * (1.3 - .3 * v), out); }
    if (t < T1) { if (x === 'axe') { out.lerpVectors(A, B, u); out.y += .42 * u * (1 - u); return out; } c1.set(A.x + s * d * .30, A.y + .10, A.z + s * .55); c2.set(B.x - s * d * .25, B.y + .10, B.z + s * .45); return bez(A, c1, c2, B, u, out); }
    // 帰り：当たれば跳ね返り、弾かれれば高く舞い、外れれば相手の向こうを回って戻る
    const g = x === 'axe' ? 1 : -1; if (end === 'past') { c1.set(lim(B.x + s * 1.9), B.y + .1, B.z - s * .5 * g); c2.set(H.x + s * 1.1, H.y + 1.35, H.z - s * .4 * g); } else if (end === 'gone') { c1.set(lim(B.x + s * .5), B.y + .3, B.z - s * .4 * g); c2.set(H.x + s * .5, H.y + .7, H.z - s * .3 * g); } else { const k = end === 'off' ? 1.45 : .85; c1.set(B.x - s * .10, B.y + k, B.z + s * .15 * g); c2.set(H.x + s * (x === 'axe' ? .30 : .65), H.y + k * .95, H.z - s * (x === 'axe' ? 0 : .55)); }
    return bez(this.B, c1, c2, H, v, out);
  }
  step(dt, f) {
    if (!this.on) return; if (this.skip) this.skip = false; else this.t += dt; const t = this.t, S = SPIN[this.x], v = Math.min(1, Math.max(0, (t - this.T1) / (this.T2 - this.T1))); if (!this.turned && t >= this.T1) { this.turned = true; this.cb?.('back', this.B); }
    for (const o of this.L) { const m = o.m, h = this.h.copy(o.hub).applyMatrix4(m.matrix); turnOf(this.qh, m.matrix); if (t >= this.T2) { this.cb?.('catch', h); continue; } const p = this.at(o, t, h, f, this.p), ph = o.a0 - this.s * Math.PI * 2 * (S.out * Math.min(1, t / this.T1) + S.back * v * (this.end === 'off' && this.x === 'axe' ? 1.8 : 1) + (this.park && t > this.T1 ? (t - this.T1) * 2.2 : 0)) * (o.i ? -1 : 1), c = Math.cos(ph), q = Math.sin(ph), a = this.a.copy(o.e1).multiplyScalar(c).addScaledVector(o.e2, q), b = this.b.copy(o.e2).multiplyScalar(c).addScaledVector(o.e1, -q);
      this.qs.setFromRotationMatrix(this.M.makeBasis(a, b, o.n)); this.qs.slerp(o.Q0, 1 - sm(t / .07)).slerp(this.qh, sm((t - this.T2 + .10) / .10)); m.matrix.makeRotationFromQuaternion(this.qs); m.matrix.multiply(this.H.makeTranslation(-o.hub.x, -o.hub.y, -o.hub.z)); const e = m.matrix.elements; e[12] += p.x; e[13] += p.y; e[14] += p.z; m.matrixWorld.copy(m.matrix); (o.i ? f.base2 : f.base).copy(p).y -= S.w; (o.i ? f.tip2 : f.tip).copy(p).y += S.w; } // 軌跡は、飛んだ道にそった帯
    if (this.x === 'wheel') for (const [i, g] of this.G.entries()) { const c = f.chestPos, u = Math.min(1, t / this.T1), k = sm((t - .02 * i) / .08) * (1 - sm((v - .2) / .4)), R1 = Math.abs(this.B.x - c.x) * (.52 + .12 * i), th = ((u - 1) * Math.PI * (2.5 + .2 * i) + i * 1.05 + v * 3) * this.s, r = .5 + (R1 - .5) * u * u + v * .5, y = .34 + .30 * [0, 4, 2, 5, 1, 3][i] * (.7 + .3 * u), q = this.qs.setFromUnitVectors(Z, this.a.set(Math.cos(th) * .35, .80, .55 + .2 * Math.sin(i)).normalize()); g.visible = k > .01; g.matrix.compose(this.p.set(c.x + Math.cos(th) * r * this.s, y, c.z + Math.sin(th) * r * .8), q, this.b.setScalar(Math.max(.01, k * 1.25))); g.matrix.multiply(this.H.makeRotationZ(-t * 30)).multiply(this.H.makeTranslation(0, -.17, 0)); g.matrixWorld.copy(g.matrix); g.matrixWorldNeedsUpdate = true; }
    if (t >= this.T2) this.stop();
  }
}
