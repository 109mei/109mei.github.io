// 札に触れているあいだ、その攻めの道すじを場面の中に描く。本物の動き（fight.js）から、刃・足・手・飛び道具が通る所を取り出し、本当の速さでくり返し見せる
// 帯＝地面の、当たる所まで（1歩ごとに区切り。相手が中にいれば光る） 弧＝刃が通る面と、その先の線 矢印＝終わりの向き
import * as THREE from 'three';
import { KEYS, K } from './keys.js?v=1224195349';
import { ARMS } from './arms.js?v=1224195349';
import { bout, pose, eff, reachOf, STEP, typeOf } from './fight.js?v=1224195349';
import { kin, pts } from './duel.js?v=1224195349';
import { fitTo } from './size.js?v=1224195349';
const N = 44, { min, max, abs, hypot } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), RED = [1, .20, .26], HOT = [1, .82, .52], GREY = [.94, .34, .36];
const strip = (n, order) => { const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 8), 4).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < n - 1; i++) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; return m; };
export class Preview {
  constructor(scene) { this.fan = strip(N, 30); this.edge = strip(N + 4, 31); this.band = strip(16, 3); this.parts = [this.fan, this.edge, this.band]; for (const m of this.parts) scene.add(m); this.on = false; this.memo = {}; }
  hide() { if (!this.on) return; this.on = false; for (const m of this.parts) m.visible = false; }
  // st=いまの場面 i=だれの id=手 flip=描くときに奥行きを裏返しているか（fighter.js の turn）
  show(st, i, id, flip) {
    const e = eff(st, i, id); if (!e || /[CUW]/.test(typeOf(st.w[i], id)) || id === 'h' || id === 'x' || id === 'b' || id === '_') { this.hide(); return; }
    const key = [i, id, st.room, st.d, st.flip, st.w, st.fall, st.back, st.q].join(); let q = this.memo[key]; if (!q) { this.memo = {}; q = this.memo[key] = this.trace(st, i, id, e); } this.q = q; this.z = flip ? -1 : 1; this.t = q.t0 - .06; this.on = true; this.ground(); for (const m of this.parts) m.visible = true; this.draw();
  }
  trace(st, i, id, e) {
    const ids = i ? ['_', id] : [id, '_'], s = { ...st, sp: [3, 3], og: [0, 0], life: [99, 99], fall: st.fall.slice() }, r = bout(s, ids), m = r.m[i], W = ARMS[st.w[i]], P = new Float64Array(KEYS.length), KP = pts(), d = i ? -1 : 1, dir = (i ^ (st.flip ? 1 : 0)) ? -1 : 1, hit = m.hit, L = [], at = v => fitTo(W.id, P, v, K);
    if (m.toss) { const a = r.ev.find(q => q.type === 'toss' && q.who === i); if (a) { const t0 = a.t, t1 = Math.max(a.t1, a.t + .05), to = a.to, n = N; for (let k = 0; k < n; k++) { const u = k / (n - 1), y = a.from[1] + (to[1] - a.from[1]) * u + .10 * 4 * u * (1 - u); L.push({ t: t0 + (t1 - t0) * u, a: [a.from[0] + (to[0] - a.from[0]) * u, y - .05, a.from[2] * (1 - u)], b: [a.from[0] + (to[0] - a.from[0]) * u, y + .05, a.from[2] * (1 - u)] }); } } }
    if (!L.length) {
      const last = m.more?.length ? m.more[m.more.length - 1][0] : hit, t0 = max(0, (m.tw ?? hit - .22) - .02), t1 = min(r.end, last + (m.kind === 'thrust' || /kick|body|grab/.test(m.kind) ? .02 : .10));
      for (let k = 0; k < N; k++) { const t = t0 + (t1 - t0) * k / (N - 1); pose(r, i, t, P); let a, b;
        if (m.kind === 'kick') { const f = m.foot || (W.mir ? 'fR' : 'fL'), c = [P[K[f + 'x']] + d * .06, P[K[f + 'y']] + .08, P[K[f + 'z']]]; a = at([c[0], c[1] - .06, c[2]]); b = at([c[0], c[1] + .06, c[2]]); }
        else if (m.kind === 'grab') { const c = [P[K.rx] + P[K.lx] * dir, P[K.ly], P[K.rz] + P[K.lz] * dir]; a = at([c[0], c[1] - .05, c[2]]); b = at([c[0], c[1] + .05, c[2]]); }
        else if (m.kind === 'body') { kin(P, KP); a = at([KP.ch[0] + dir * .16, KP.ch[1] - .14, KP.ch[2]]); b = at([KP.ch[0] + dir * .16, KP.ch[1] + .10, KP.ch[2]]); }
        else { kin(P, KP); const l = W.len + P[K.ex], u = W.pole ? .62 : .34; a = at([0, 1, 2].map(j => KP.b[j] + KP.d[j] * l * u)); b = at([0, 1, 2].map(j => KP.b[j] + KP.d[j] * l)); }
        L.push({ t, a, b }); } }
    const me = st.p[i][K.rx], foe = st.p[1 - i][K.rx], gap = abs(foe - me), rr = reachOf(e, st.w[1 - i]) + e.a, far = gap + (rr - st.d) * STEP, ok = st.d <= rr || !!st.fall?.[1 - i];
    return { L, t0: L[0].t, t1: L[L.length - 1].t, hit, me, foe, dir, far, ok, base: gap - st.d * STEP };
  }
  ground() { // 帯：自分の足もとから、届く所まで。1歩ごとに、明るさを変えて区切る
    const { me, dir, far, base, ok, foe } = this.q, p = this.band.geometry.attributes.position, c = this.band.geometry.attributes.color, C = ok ? RED : GREY, X = [.42]; for (let x = base; x < far - .02; x += STEP) X.push(x); X.push(far); let k = 0; const put = (x, a) => { if (k > 15) return; const X_ = me + dir * x; p.setXYZ(k * 2, X_, .018, -.30); p.setXYZ(k * 2 + 1, X_, .018, .34); for (const q of [0, 1]) c.setXYZW(k * 2 + q, ...C, a); k++; };
    for (let j = 0; j < X.length - 1; j++) { const a = j % 2 ? .26 : .42; put(X[j] + (j ? .015 : 0), a); put(X[j + 1] - .015, a); if (j < X.length - 2) { put(X[j + 1] - .015, 0); put(X[j + 1] + .015, 0); } } while (k < 16) put(X[X.length - 1] - .015, 0); p.needsUpdate = c.needsUpdate = true; this.band.scale.z = 1;
  }
  update(dt) { if (!this.on) return; this.t += dt; if (this.t > this.q.t1 + .62) this.t = this.q.t0 - .10; this.draw(); }
  draw() {
    const { L, t0, t1, ok } = this.q, z = this.z, T = this.t, F = this.fan.geometry.attributes, E = this.edge.geometry.attributes, out = clamp((T - t1 - .34) / .26), n = L.length, C = ok ? RED : GREY, H = ok ? HOT : GREY;
    let hx = 0, hy = 0, px = 0, py = 0, hz = 0, last = 0;
    for (let k = 0; k < n; k++) { const q = L[k], on = q.t <= T, u = clamp((min(T, t1) - q.t) / .30), a = on ? (.50 - .36 * u) * (1 - out) : 0; F.position.setXYZ(k * 2, q.a[0], q.a[1], q.a[2] * z); F.position.setXYZ(k * 2 + 1, q.b[0], q.b[1], q.b[2] * z); F.color.setXYZW(k * 2, ...C, a * .12); F.color.setXYZW(k * 2 + 1, ...C, a); if (on) last = k; }
    const mid = q => [(q.a[0] * .12 + q.b[0] * .88), (q.a[1] * .12 + q.b[1] * .88), (q.a[2] * .12 + q.b[2] * .88) * z]; // 先の線：太さは画面の中で一定に近い
    for (let k = 0; k < n; k++) { const c = mid(L[k]), p = mid(L[max(0, k - 1)]), s = mid(L[min(n - 1, k + 1)]), dx = s[0] - p[0], dy = s[1] - p[1], l = hypot(dx, dy) || 1, on = L[k].t <= T, w = .013 + .022 * k / n; E.position.setXYZ(k * 2, c[0] - dy / l * w, c[1] + dx / l * w, c[2]); E.position.setXYZ(k * 2 + 1, c[0] + dy / l * w, c[1] - dx / l * w, c[2]); const a = on ? .95 * (1 - out) * (.35 + .65 * k / n) : 0; for (const q of [0, 1]) E.color.setXYZW(k * 2 + q, ...H, a); if (on) { hx = c[0]; hy = c[1]; hz = c[2]; if (l > .004) { px = dx / l; py = dy / l; } } }
    { const a = T >= t0 ? .95 * (1 - out) : 0, w = .085, o = n, set = (k, x1, y1, x2, y2, al) => { E.position.setXYZ(k * 2, x1, y1, hz); E.position.setXYZ(k * 2 + 1, x2, y2, hz); for (const q of [0, 1]) E.color.setXYZW(k * 2 + q, ...H, al); }; /* 矢じり */ const e = L[last] && mid(L[last]); set(o, e[0], e[1], e[0], e[1], 0); set(o + 1, hx - py * w * .62, hy + px * w * .62, hx + py * w * .62, hy - px * w * .62, 0); set(o + 2, hx - py * w * .62, hy + px * w * .62, hx + py * w * .62, hy - px * w * .62, a); set(o + 3, hx + px * w * 1.5, hy + py * w * 1.5, hx + px * w * 1.5, hy + py * w * 1.5, a); }
    for (const q of [F, E]) q.position.needsUpdate = q.color.needsUpdate = true;
  }
}
