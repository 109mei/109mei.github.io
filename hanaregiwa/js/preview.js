// 札に触れているあいだ、その手を「残像」で見せる。本物の動き（fight.js）をそのまま使い、踏みこみ→振り→当たる瞬間の姿を、起こる順に半透明で残していく。刃も実物の形と長さで写る
// 床はマス（floor.js）：赤＝この手が当たるマス（はっきり＝その場から届く、うすい＝踏みこめば届く） 黄の矢印＝自分が進む道 青の矢印＝自分が下がる道 白い枠＝いま相手がいるマス
// 罠は、床の決まったマスにずっと見えている（札に触れていなくても）
import * as THREE from 'three';
import { KEYS, K } from './keys.js?v=12250238';
import { ARMS } from './arms.js?v=12250238';
import { bout, pose, eff, reachOf, STEP, RULE, typeOf, facing, netX } from './fight.js?v=12250238';
import { Tiles } from './floor.js?v=12250238';
const { min, max, abs, sin, PI } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), RED = [1, .16, .20], GREY = [.80, .78, .84], GOLD = [1, .80, .22], BLUE = [.30, .72, 1], WHITE = [1, .97, .90];
const BODIES = 4, BLADES = 7, NL = 21; // 体の残像・刃の残像の枚数
// 刃の残像：同じ形・同じ場所を、一色の半透明で。のびた蛇腹剣は、通り道の帯で
class Shade {
  constructor(scene, D) {
    this.mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(D.look.ghost[1]).lerp(new THREE.Color('#fff'), .55), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }); this.L = [];
    for (const w of [D.sword, D.off]) if (w) for (const o of w.children) if (o.isMesh && !o.userData.aura && o.material.side !== THREE.BackSide && o.geometry.attributes.position?.count > 4 && !o.geometry.attributes.sd) { const m = new THREE.Mesh(o.geometry, this.mat); m.frustumCulled = m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.renderOrder = 5; m.visible = false; m.userData.of = w; scene.add(m); this.L.push(m); }
    if (D.sword.userData.stretch) { const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NL * 6), 3)); for (let i = 0; i < NL - 1; i++) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(ix); this.whip = new THREE.Mesh(g, this.mat); this.whip.frustumCulled = false; this.whip.renderOrder = 5; this.whip.visible = false; scene.add(this.whip); }
  }
  take(D) { const on = this.whip && D.lash?.on; for (const m of this.L) { m.matrixWorld.copy(m.userData.of.matrix); m.userData.on = !on; } if (this.whip) { this.whip.userData.on = on; if (on) { const P = D.lash.P, A = this.whip.geometry.attributes.position; for (let i = 0; i < NL; i++) { const a = P[max(0, i - 1)], b = P[min(NL - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = .030 * (i === NL - 1 ? .1 : 1 + .5 * (i % 2)); A.setXYZ(i * 2, P[i][0] - dy / l * w, P[i][1] + dx / l * w, P[i][2]); A.setXYZ(i * 2 + 1, P[i][0] + dy / l * w, P[i][1] - dx / l * w, P[i][2]); } A.needsUpdate = true; } } }
  show(a) { this.mat.opacity = a; const v = a > .01; for (const m of this.L) m.visible = v && m.userData.on; if (this.whip) this.whip.visible = v && this.whip.userData.on; }
}
export class Preview {
  // make(look)=その人の体をもう一つ（見えないまま、姿勢を写し取るために使う）
  constructor(scene, make) { this.scene = scene; this.make = make; this.floor = new Tiles(scene, 2); this.net = new Tiles(scene, 2); this.on = false; this.P = new Float64Array(KEYS.length); this.clock = 0; this.cast = new Map(); }
  hide() { if (!this.on) return; this.on = false; this.floor.hide(); this.set?.G.forEach(g => g.show(false)); this.set?.B.forEach(b => b.show(0)); }
  // その人の、残像ひとそろい
  kit(look) { let k = this.cast.get(look); if (!k) { const D = this.make(look); D.put(false); const W = new THREE.Color('#fff'), glow = new THREE.Color(D.look.ghost[1]).lerp(W, .30), body = new THREE.Color(D.look.ghost[0]).lerp(glow, .45); k = { D, G: Array.from({ length: BODIES }, () => { const g = D.echo(); for (const m of g.ms) { m.material.uniforms.gA.value.copy(body); m.material.uniforms.gB.value.copy(glow); } return g; }), B: Array.from({ length: BLADES }, () => new Shade(this.scene, D)) }; this.cast.set(look, k); } return k; }
  // st=いまの場面 i=だれの id=手 f=その人の本体（左右の返しを合わせる） foe=相手の本体 look=見た目の名
  show(st, i, id, f, foe, look) {
    if (id === '_' || !st.w) { this.hide(); return; } const e = eff(st, i, id), key = [look, i, id, st.room, st.d, st.flip, st.w, st.fall, st.back, st.q, f.flip].join(); if (this.on && this.key === key) return; this.hide(); this.key = key; this.t = 0; this.on = true;
    const q = this.q = this.plan(st, i, id, e), k = this.set = this.kit(look), D = k.D; D.turn(f.flip); D.u.uFoe.value = foe.u.uOwn.value; D.u.uFat.array[1].copy(foe.u.uFat.array[0]); D.first = true; D.put(false);
    // 動きを始めから通して、決めた時刻の姿を写し取る（髪と布の遅れも、本物と同じになる）
    const h = 1 / 60, S = [...q.body.map((b, n) => ({ ...b, n, body: 1 })), ...q.blade.map((b, n) => ({ ...b, n }))].sort((a, b) => a.t - b.t); let at = 0; for (let t = 0; at < S.length && t < q.r.end + .05; t += h) { pose(q.r, i, min(t, q.r.end), this.P); D.pose(this.P, D.first ? 0 : h, h); while (at < S.length && S[at].t <= t + h / 2) { const s = S[at++]; if (s.body) { k.G[s.n].go(D); k.G[s.n].show(false); } else k.B[s.n].take(D); } }
    D.put(false); this.ground(st, i, id, e); this.update(0);
  }
  // どの時刻の姿を残すか。a=濃さ
  plan(st, i, id, e) {
    const j = 1 - i, y = typeOf(st.w[i], id), hitty = !!e && !/[CUW]/.test(y), foeMove = ['k', 't', 'g'].find(m => /[LHD]/.test(typeOf(st.w[j], m))) || 'k', guard = id === 'h' || id === 'x' || y === 'C', vs = guard ? foeMove : '_', ids = i ? [vs, id] : [id, vs];
    const near = guard && st.d > 0 && !reaches_(st, j, vs) ? { room: st.room.map((r, k) => r + (k === j ? st.d : 0)), d: 0 } : {}, s = { ...st, ...(st.q ? { q: st.q.map((v, k) => st.w[k] === 'whip' ? 0 : v) } : {}), sp: [3, 3], og: [0, 0], life: [99, 99] }; if (near.room) { const p = bout({ ...s }, ['_', '_']); void p; }
    const r = bout(s, ids), m = r.m[i], P = this.P, x = t => { pose(r, i, t, P); return P[K.rx]; }, evT = r.ev.find(q => /^(parry|evade|counter|set)$/.test(q.type) && q.who === i)?.t, hit = m.hit < 9 ? m.hit : evT ?? (id === 'b' ? .30 : y === 'W' || y === 'U' ? .40 : .45), body = [], blade = [], x0 = x(0);
    if (hitty) {
      const last = m.more?.length ? m.more[m.more.length - 1][0] : hit, tw = clamp(m.tw ?? hit - .2, .05, hit - .05), far = abs(x(hit) - x0); if (far > .55) { body.push({ t: tw * .55, a: .20 }); if (far > 1.3) body.push({ t: tw, a: .28 }); }
      if (m.toss) { body.push({ t: m.toss, a: .62 }); blade.push({ t: m.toss - .04, a: .6 }); } else { body.push({ t: hit, a: .62 }); for (let k = 0; k < BLADES; k++) { const u = k / (BLADES - 1); blade.push({ t: tw + (last - tw) * u, a: .10 + .62 * u * u }); } }
      this.fly = m.toss ? r.ev.find(q => q.type === 'toss' && q.who === i) : null;
    } else { this.fly = null; const T = id === 'b' ? min(r.end, .5) : id === 'x' ? hit + .06 : hit; if (id === 'x' || id === 'b') body.push({ t: T * .45, a: .22 }); body.push({ t: T, a: .62 }); blade.push({ t: T, a: .62 }); if (y === 'C') { const c = r.m[i].hit < 9 ? r.m[i].hit : 0; if (c > T + .05) { body.push({ t: c, a: .45 }); for (let k = 0; k < 4; k++) blade.push({ t: T + (c - T) * (k + 1) / 4, a: .15 + .13 * k }); } } }
    const me = st.p[i][K.rx], foe = st.p[j][K.rx], rr = e ? reachOf(e, st.w[j]) : 0; return { r, i, body, blade, hit, end: max(...body.map(b => b.t), ...blade.map(b => b.t)), me, foe, dir: facing(st, i), rr, ok: !hitty || st.d <= rr + (e.a || 0) || !!st.fall?.[j], base: abs(foe - me) - st.d * STEP, hitty, y };
  }
  // 床：マスと矢印
  ground(st, i, id, e) {
    const { me, dir, base, ok, rr, hitty, y } = this.q, F = this.floor.begin(), w = STEP / 2 - .025, Z0 = -.46, Z1 = .46, X = k => me + dir * (base + k * STEP), box = (x, C, a, fr) => { F.rect(x - w, x + w, Z0, Z1, C, a); F.frame(x - w, x + w, Z0, Z1, .035, C, fr); }, go = (x0, x1, C) => { const n = max(1, Math.round(abs(x1 - x0) / .30)), s = Math.sign(x1 - x0); F.rect(x0, x1, -.055, .055, C, .16, .55); for (let k = 0; k < n; k++) F.chev(x0 + (x1 - x0) * (k + .9) / n, 0, .17, s, .075, C, .55 + .4 * (k + 1) / n); };
    if (hitty) {
      const a = e.a || 0, need = clamp(st.d - rr, 0, a), most = min(rr + a, st.d + st.room[1 - i]); for (let k = 0; k <= most; k++) { const far = k > rr; box(X(k), RED, far ? .24 : .46, far ? .55 : .95); if (far) for (const z of [-.23, .23]) F.chev(X(k), z, .10, dir, .05, RED, .5); }
      if (need > 0) { go(me + dir * .20, me + dir * (need * STEP + .10), GOLD); F.arc(me + dir * need * STEP, 0, .30, 0, 2 * PI, .035, GOLD, .95, 18); } // 踏みこむ道と、着く所
      F.frame(X(st.d) - w - .03, X(st.d) + w + .03, Z0 - .03, Z1 + .03, .05, ok ? WHITE : GREY, ok ? .95 : .45, .023);
    } else if (id === 'b') { const n = min(st.w[i] === 'sabre' ? 2 : 1, st.room[i]); if (n > 0) { const x = me - dir * n * STEP; box(x, BLUE, .30, .85); go(me - dir * .16, x + dir * .06, BLUE); } }
    else if (y === 'W') { for (let k = 0; k < RULE.trap; k++) thorns(F, X(k), w, Z0, Z1, .8, 0); }
    else { F.rect(me - w, me + w, Z0, Z1, BLUE, .22); F.frame(me - w, me + w, Z0, Z1, .035, BLUE, .80); }
    F.end();
  }
  // 置いてある罠。毎コマ呼ぶ。st=いまの場面 c=流れている一合 t=その時刻
  traps(st, c, t, dt) {
    this.clock += dt; const N = this.net.begin(); if (st?.w) for (const i of [0, 1]) if (st.w[i] === 'whip') { let s = st, a = 1, up = 0; if (c?.how && c.win < 0) { const ev = k => c.ev.find(e => e.type === k && e.who === i)?.t; if (c.how[i] === 'set') { const T = ev('own') ?? .4; if (t >= T) { s = { w: c.w, q: c.q, room: c.room, flip: c.flip }; up = max(0, 1 - (t - T) / .3); a = clamp((t - T) / .10); } } else if (c.how[1 - i] === 'trap' || c.snare?.[1 - i]) { const T = ev('trap') ?? .3; if (t > T) { a = 1 - (t - T - .25) / .35; up = clamp((t - T) / .05) * clamp(1 - (t - T - .3) / .3); } } }
      const X = a > .01 && netX(s, i); if (X) for (const x of X) thorns(N, x, STEP / 2 - .025, -.46, .46, clamp(a) * (.82 + .18 * sin(this.clock * 3.2)), up); } N.end();
  }
  update(dt) {
    if (!this.on) return; const { q, set: k } = this, SLOW = .62; this.t += dt * SLOW; const loop = q.end + .95; if (this.t > loop) this.t = 0; const T = this.t, out = clamp((loop - T) / .22), ap = t => clamp((T - t + .02) / .05) * out;
    k.G.forEach((g, n) => { const b = q.body[n], a = b ? b.a * ap(b.t) : 0; g.show(a > .01); for (const m of g.ms) m.material.uniforms.al.value = a; }); k.B.forEach((g, n) => { const b = q.blade[n]; g.show(b ? b.a * ap(b.t) : 0); });
  }
}
const reaches_ = (st, i, m) => { const e = eff(st, i, m); return !!e && st.d <= reachOf(e, st.w[1 - i]) + (e.a || 0); };
// 罠のマス：とげの鎖が床に張られ、とげが立っている。a=濃さ up=跳ねあがり（0〜1：かかった瞬間・置いた瞬間）
const VENOM = [1, .22, .66], DARK = [.30, .02, .16]; function thorns(F, x, w, z0, z1, a, up) {
  F.rect(x - w, x + w, z0, z1, DARK, .55 * a); F.frame(x - w, x + w, z0, z1, .035, VENOM, a); for (const [p, q] of [[z0, z1], [z1, z0]]) F.line(x - w, p, x + w, q, .035, VENOM, a);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const X = x - w + w * (k + .5 + (r & 1 ? .25 : -.1)) / 2, Z = z0 + (z1 - z0) * (r + .5) / 3, h = (.10 + .04 * ((k * 7 + r * 3) % 3)) * (1 + 3.2 * up), l = ((k + r) & 1 ? 1 : -1) * .03; F.spike(X, Z, .030, h, l, VENOM, WHITE, a); }
}
