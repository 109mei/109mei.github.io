// 格闘の決まり。勝ち負けは、二人が出した手の組だけで決まる（人や武器で、速さも強さも変わらない）。数はすべて RULE にある
// 舞台は左右に伸びる一本の線。押されるほど壁に近づき、壁を背にすると下がれない。釣り合いは v11/rule7.c で解いて決めた
import { KEYS, K } from './keys.js?v=12240904';
import { ARMS } from './arms.js?v=12240904';
import { weave, sample, stand as pair_, view, plan, kin, pts, sink, absorb, mirror, turnOver, RZ, spread, clear, pose, wrap, REACT, STANCE } from './duel.js?v=12240904';
import { REACTP, STANCEP } from './pole.js?v=12240904';
export { pose };
const N = KEYS.length, { min, max, abs } = Math, clamp = (x, a, b) => min(b, max(a, x));
// k斬る t突く f崩す（蹴り） h弾く x かわす b下がる g剛撃 sカウンター z超必殺
export const RULE = {
  life: 10, gauge: 3, span: 2, last: 3, // span=まん中から壁までの歩数 last=超必殺が使える体力
  dmg: { t: 1, k: 3, f: 2, g: 1, s: 3, z: 4 }, chase: 2, wall: 1, // chase=下がる相手を突いたとき wall=壁を背にした相手への上乗せ
  down: { t: 1, k: 3, f: 1, g: 4, z: 4 }, fly: 4, // down=崩れて動けない相手に fly=剛撃と超必殺で飛ばす歩数（端まで）
};
const FULL = RULE.span * 2;
export const LIFE = RULE.life, ORDER = 'ktfhxbgsz', SLOT = Object.fromEntries([...ORDER].map((m, s) => [m, s])), ATTACK = /^[ktfgz]$/, COST = { g: 1, s: 1 }, isTech = m => /^[gsz]$/.test(m);
const EDGED = /^[ktgz]$/; // 弾く・かわすで防げる攻め
export const ready = (st, i) => st.life[i] <= RULE.last && !st.og?.[i], room = (st, i) => i ? FULL - st.pos : st.pos; // room=背中の空き（0なら壁際）
export function why(st, i, m) { // 出せないわけ（出せるなら ''）
  if (st.fall?.[i]) return m === 'z' && ready(st, i) ? '' : 'down'; if (m === 'b') return room(st, i) > 0 ? '' : 'wall';
  if (COST[m]) return st.sp[i] >= COST[m] ? '' : 'none'; if (m === 'z') return ready(st, i) ? '' : st.og?.[i] ? 'used' : 'calm'; return '';
}
export const options = (st, i) => { const L = [...ORDER].filter(m => !why(st, i, m)); if (st.fall?.[i] || !L.length) L.push('_'); return L; };
// 札の並び。崩れていて超必殺が出せるときは、「下がる」の所が「こらえる」になる
export const menu = (st, i) => [...ORDER].map((m, s) => { if (m === 'b' && st.fall?.[i] && ready(st, i)) return { s, m: '_', ok: true, why: '' }; const w = why(st, i, m); return { s, m, ok: !w, why: w }; });
/* ---------- 判定 ---------- d=傷 dg=必殺ゲージの増減 fall=崩れ push=右へ動く歩数 how=その人から見て起きたこと leap=壁を蹴って抜けた人 fly=端まで飛んだ人 */
export function judge(st, ids) {
  const d = [0, 0], dg = [0, 0], fall = [0, 0], how = ['', '']; let push = 0, leap = -1, fly = -1;
  for (const i of [0, 1]) {
    const j = 1 - i, me = ids[i], fo = ids[j], f = i ? -1 : 1, wall = room(st, j) <= 0 ? RULE.wall : 0, edge = EDGED.test(me); if (COST[me]) dg[i] -= COST[me];
    const hit = (n, p = 1) => { d[j] += n; push += p * f; how[i] = 'hit'; };
    if (ATTACK.test(me)) {
      if (fo === '_') { hit(RULE.down[me], /[gz]/.test(me) ? RULE.fly : 1); if (/[gz]/.test(me)) fly = j; }
      else if (edge && fo === 'h') { if (me === 't') dg[j]++; else fall[i] = 1; push -= f; how[j] = 'parry'; }
      else if (edge && fo === 'x') { dg[j]++; if (room(st, j) <= 0) { push -= 2 * f; leap = j; } how[j] = 'evade'; }
      else if (fo === 's') { d[i] += RULE.dmg.s; push -= f; how[j] = 'counter'; }
      else if (me === fo) how[i] = 'clash';
      else if (me === 'k') { if (fo === 'f') hit(RULE.dmg.k + wall); else if (fo === 'b') hit(RULE.dmg.k); }
      else if (me === 't') { if (fo === 'f') hit(RULE.dmg.t + wall); else if (fo === 'k') hit(RULE.dmg.t + wall, 0); else if (fo === 'b') hit(RULE.chase); }
      else if (me === 'f') { if (fo === 'h') { fall[j] = 1; hit(0); } else if (fo === 'x') hit(RULE.dmg.f + wall); else if (fo === 'b') how[j] = 'away'; }
      else if (me === 'g') { if (/[ktfb]/.test(fo)) { fall[j] = 1; hit(RULE.dmg.g + wall, RULE.fly); fly = j; } }
      else if (me === 'z') { hit(RULE.dmg.z, RULE.fly); fly = j; }
    }
    if (me === 'b' && !EDGED.test(fo)) { dg[i]++; push -= f; }
  }
  const life = [0, 1].map(i => st.life[i] - d[i]), win = life[0] <= 0 && life[1] <= 0 ? 2 : life[0] <= 0 ? 1 : life[1] <= 0 ? 0 : -1;
  return { ids, dmg: d, life, win, how, leap, fly, pos: clamp(st.pos + push, 0, FULL), sp: [0, 1].map(i => clamp(st.sp[i] + dg[i], 0, RULE.gauge)), gain: dg.map((v, i) => v > 0 && st.sp[i] < RULE.gauge ? v : 0), fall: win < 0 ? fall : [0, 0], og: [0, 1].map(i => st.og?.[i] || ids[i] === 'z' ? 1 : 0) };
}
/* ---------- 場所 ---------- */
export const STEP = 1.02, EDGE = RULE.span * STEP + 1.46; // STEP=一歩の長さ EDGE=まん中から壁まで
const BACK = .32, gapOf = w => 1.80 + .20 * w.filter(a => ARMS[a].pole).length, center = pos => (pos - RULE.span) * STEP; // BACK=壁に背がつくとき、体の芯が壁から離れている長さ
const shift = (p, x) => { p[K.rx] += x; p[K.fLx] += x; p[K.fRx] += x; return p; }, base = {};
export function home(w, pos) { const g = base[w.join()] ||= pair_(gapOf(w), 'chu', 'chu', w).p, cx = center(pos); return g.map(p => shift(Float64Array.from(p), cx)); } // 向かい合って構えた、基準の姿勢
export const start = (w = ['kata', 'kata'], sp = [0, 0], pos = RULE.span) => ({ p: home(w, pos), w, sp: sp.slice(), life: [LIFE, LIFE], fall: [0, 0], og: [0, 0], pos, b: [1, 1], bound: false });
const rig = w => ({ p: home(w, RULE.span), w, b: [1, 1], bound: false, life: [9, 9], sp: [9, 9], og: [1, 1] });
/* ---------- 動き ---------- 当たる時刻は、手ごとに全員同じ。武器ごとの振りは、その時刻に合わせて伸び縮みさせる */
export const TH = { t: .38, k: .44, f: .50, g: .68, z: .42 };
const when = (me, fo) => me === 'z' && TH[fo] < TH.z ? TH[fo] - .02 : TH[me]; // 超必殺は、相手のどの攻めよりも先に届く
const fit = (m, th, tail = .92) => { const q = th / m.hit, T = t => t <= m.hit ? t * q : th + (t - m.hit) * tail; return { ...m, hit: th, hop: m.hop && [T(m.hop[0]), T(m.hop[1]), m.hop[2]], tw: m.tw && T(m.tw), keys: m.keys.map(k => ({ ...k, t: T(k.t) })), ev: m.ev.map(e => [T(e[0]), ...e.slice(1)]), act: [th - .05, th + .05] }; };
const line = m => ({ ...m, keys: m.keys.map(({ z, y, ...k }) => k) }); // 線の上から外れず、いつも相手を向く
const reach = (m, ext, mul = 1) => ({ ...m, keys: m.keys.map(k => k.x === undefined ? k : { ...k, x: k.x * (k.x > 0 ? mul : 1) + ext * min(1, k.t / m.hit) }) }); // ext=さらに遠くまで mul=踏み込みの割合
const side = (W, m) => W.mir ? { ...m, keys: m.keys.map(turnOver) } : m; // 左手・左足が前の武器では、左右を返す
const BIG = { g: { nagi: 's', shinobi: 'u', soken: 'm' }, z: { kata: 'u', odachi: 's', yari: 's', nagi: 'y', shinobi: 'y', soken: 'u' } };  // 剛撃と超必殺に使う振り（書いていなければ、頭上から）
// 崩す：武器を引き、前の足で踏み込んで、後ろの足で胸のあたりを蹴る
function kick(W) {
  const hold = W.pole ? STANCEP.hasso : STANCE.hasso, th = TH.f, w = W.pole ? -8 : 0;
  return side(W, { kind: 'kick', s: 1, hit: th, tw: .30, act: [th - .05, th + .05], ev: [[.05, 'cloth'], [.25, 'step', .8], [.36, 'swing', .8]], keys: [
    { t: .13, ...hold, x: .04, hy: .78, hp: 10, sp: 10, np: -14 }, { t: .27, x: .40, hy: .80, hp: 5, sp: 7, np: -8, fr: [.24, .06, 8, 0] },
    { t: .38, x: .62, hy: .86, hp: -8, sp: 4, np: 0, hw: hold.hw + 8, fl: [.26, -.05, -6, 26, .50] }, { t: th, e: 'hit', x: .80, hy: .875, hp: -24, sp: -5, np: 12, hw: hold.hw + 20 + w, fl: [.80, -.01, 0, -66, .86] },
    { t: th + .09, e: 'out', x: .84, hp: -20, fl: [.76, -.02, -2, -52, .80] }, { t: th + .24, x: .80, hy: .84, hp: 2, sp: 8, np: -8, hw: hold.hw, fl: [.20, -.07, -20, 14, .30] }, { t: th + .40, x: .74, hy: .82, hp: 6, sp: 9, fl: [-.30, -.10, W.pole ? -58 : -38, 14] }] });
}
// 突くかわりに投げる：体をひねって左手を引き、三本まとめて投げる。離れた相手にも届くので、踏み込まない
export const FLY = .12; // 手を離れてから、いつもの間合いの相手に当たるまで
function toss() { const th = TH.t, a = th - FLY; return { kind: 'thrust', toss: a, s: 1, hit: th, tw: .16, act: [th - .05, th + .05], ev: [[.05, 'cloth'], [a - .03, 'step', .6]], keys: [
  { t: .09, x: -.02, hy: .80, hp: 4, sp: 2, np: -4, hw: -16, sw: -20, nw: 26, kx: .30, ky: 1.00, kz: .20, kp: 40, kt: 26, kw: 10, kr: 0, gl: 0, lx: .02, ly: 1.44, lz: -.34 }, { t: a - .055, x: .02, hy: .79, hp: -4, sp: -6, np: 2, hw: -24, sw: -34, nw: 44, gl: 0, lx: -.16, ly: 1.60, lz: -.30 },
  { t: a, e: 'hit', x: .16, hy: .78, hp: 14, sp: 14, np: -18, hw: 14, sw: 26, nw: -26, gl: 0, lx: .60, ly: 1.40, lz: -.10, fr: [.42, .08, 4, 0], fl: [-.34, -.10, -34, 26] }, { t: a + .10, e: 'out', x: .18, hp: 18, sp: 18, np: -22, hw: 22, sw: 34, nw: -36, gl: 0, lx: .56, ly: 1.10, lz: .12 }, { t: a + .34, x: .12, hy: .80, hp: 8, sp: 9, np: -10, hw: 4, sw: 10, nw: -8, gl: .4, lx: .34, ly: 1.02, lz: .02 }] }; }
const palm = (p, yaw) => { const s = yaw ? -1 : 1; return [p[K.rx] + p[K.lx] * s, p[K.ly], p[K.rz] + p[K.lz] * s]; }; // 投げる手のある所
const memo = {}; function motion(w, i, id) { // その武器の、その手の動き（基準の場所で組み立てて、使い回す）
  const key = w.join() + i + id; if (memo[key]) return memo[key]; const c = view(rig(w), i), W = ARMS[w[i]]; let m;
  if (/[gz]/.test(id)) m = { ...fit(line(plan(c, BIG[id][W.id] || 'y', null)), TH[id]), heavy: 1, ...(W.toss && id === 'z' ? { hop: [.07, TH.z + .08, .62] } : {}) }; /* 忍者の超必殺は、跳びかかって斬り下ろす */ else if (id === 't' && W.toss) m = { ...toss(), blade: fit(line(plan(c, 't', null)), TH.t) }; else if (/[kt]/.test(id)) m = fit(line(plan(c, id, null)), TH[id]); else if (id === 'f') m = kick(W); else if (id === 'b') m = line(plan(c, 'b', null));
  else m = { kind: 'step', s: 0, hit: 9, keys: [{ t: .5 }], ev: [] }; m.W = W; return memo[key] = m;
}
// 弾く・カウンター：来る刃の道すじを見て、そこへ自分の武器を横切らせる（組ごとに一度だけ計算して、使い回す）
const memo2 = {}; function ward(w, i, foe, th) {
  const key = w.join() + i + foe + th; if (memo2[key]) return memo2[key]; const st = rig(w), j = 1 - i, F0 = EDGED.test(foe) ? motion(w, j, foe) : null, F = F0?.blade || F0, /* 投げナイフは、同じ速さの突きとみなして受ける */ c = view(st, i), f = F ? { ...fit(F, th), kind: F.kind === 'thrust' ? 'thrust' : 'cut', dt: 0, legs: 0, low: F.legs, sp: 0, m: {} } : null; if (f) f.tr = weave(st.p[j], [st.p[j][K.rx], 0, j ? 180 : 0], f.keys);
  const m = line(fit(plan(c, F?.kind === 'thrust' && c.W.skill === 'kaeshi' ? 's' : 'h', f), th)); m.kind = 'parry'; m.W = ARMS[w[i]]; return memo2[key] = m;
}
// かわす：来る形に合わせて外す。縦の刃はのけぞり、横の刃と突きはかがみ、足もとは跳び、大技は大きく跳びすさる。壁際なら、壁を蹴って前へ跳び越す
function dodge(W, F, th, wall) {
  const a = max(.05, th - .24), base = { kind: 'step', dodge: 1, s: 1, hit: 9, hop: null, fade: th - .14, ev: [[a, 'cloth'], [th + .20, 'step', .8]] };
  if (wall) return { ...base, hop: [a, th + .44, 1.12], keys: [{ t: a, x: -.08, hy: .72, hp: 12, sp: 14, np: -10 }, { t: th - .02, x: -.42, hy: .80, hp: -12, sp: 4, np: 8 }, { t: th + .10, x: -.40, hy: .70, hp: 4, sp: 16, np: -8 }, { t: th + .34, x: 1.30, hy: .84, hp: 14, sp: 14, np: -10 }, { t: th + .52, x: 1.62, hy: .70, hp: 16, sp: 16, np: -14 }], ev: [[a, 'cloth'], [th + .50, 'step', 1]], kickAt: th + .04 };
  if (F?.legs) return { ...base, hop: [a, th + .24, .70], keys: [{ t: a, x: -.05, hy: .70, hp: 14, sp: 14, np: -10 }, { t: th, x: -.16, hy: .84, hp: 4, sp: 2, np: -4 }, { t: th + .26, x: -.24, hy: .72, hp: 14, sp: 12, np: -10 }, { t: th + .50, x: -.12, hy: .84, hp: 4, sp: 7, np: -8 }] };
  if (F?.heavy) return { ...base, hop: [a + .02, th + .16, .30], keys: [{ t: a, x: -.05, hy: .72, hp: 12, sp: 13, np: -10 }, { t: th - .02, x: -.62, hy: .84, hp: -14, sp: -12, np: 12 }, { t: th + .18, x: -.74, hy: .70, hp: 10, sp: 14, np: -12 }, { t: th + .48, x: -.40, hy: .84, hp: 4, sp: 7, np: -8 }] };
  if (F?.kind === 'thrust' || F?.flat) return { ...base, keys: [{ t: a, x: -.04, hy: .80, hp: 8, sp: 10, np: -8 }, { t: th - .02, x: -.10, hy: .53, hp: 30, sp: 26, np: -34, sw: 14 }, { t: th + .20, x: -.06, hy: .57, hp: 26, sp: 22, np: -30 }, { t: th + .46, x: 0, hy: .84, hp: 4, sp: 7, np: -8 }] };
  return { ...base, keys: [{ t: a, x: -.04, hy: .82, hp: 2, sp: 4, np: -4 }, { t: th - .02, x: -.44, hy: .76, hp: -22, sp: -20, np: 18, nw: -6 }, { t: th + .18, x: -.48, hy: .77, hp: -15, sp: -11, np: 11 }, { t: th + .46, x: -.20, hy: .84, hp: 4, sp: 7, np: -8 }] };
}
const hopAt = (h, t) => { if (!h || t <= h[0] || t >= h[1]) return 0; const u = (t - h[0]) / (h[1] - h[0]); return h[2] * 4 * u * (1 - u); };
const LIFTS = ['hy', 'ky', 'ly', 'qy'].map(k => K[k]), raise = (p, h) => { if (h > 0) { for (const j of LIFTS) p[j] += h; p[K.fLy] += h + min(.20, h * .34); p[K.fRy] += h + min(.10, h * .16); p[K.fLp] += min(34, h * 60); } return p; };
// 一人ぶんの動きを、つなぎながら書いていく
class Line {
  constructor(p, x, yaw, W) { this.p = Float64Array.from(p); this.x = x; this.yaw = yaw; this.W = W; this.S = []; this.rev = []; }
  lay(t, tr, hop) { this.S = this.S.filter(s => s.t0 < t); this.S.push({ t0: t, tr, hop }); return this; }
  play(m, t = 0, x = this.x) { const p = this.at(t); return this.lay(t, weave(t ? absorb(p) : p, [x, 0, this.yaw], m.keys), m.hop); }
  at(t) { let s = null; for (const q of this.S) if (q.t0 <= t) s = q; if (!s) return Float64Array.from(this.p); const p = sample(s.tr, t - s.t0, new Float64Array(N)); return raise(p, hopAt(s.hop, t - s.t0)); }
  land(t) { const s = this.S.findLast(q => q.t0 <= t), h = s ? hopAt(s.hop, t - s.t0) : 0, p = this.at(t); if (h > 0) { for (const j of LIFTS) p[j] -= h; p[K.fLy] -= h + min(.20, h * .34); p[K.fRy] -= h + min(.10, h * .16); p[K.fLp] -= min(34, h * 60); } return [p, h]; } // 空中で打たれたら、落ちながら続きの動きへ
  react(name, t, arg, sev = 1, far = null) { const [p, h] = this.land(t), mi = this.W.mir, r = this.W.pole ? REACTP[name](mi && /^(up|aside|down|bounce|wound)$/.test(name) ? -arg : arg, 0, mi ? mirror(p) : p, sev) : REACT[name](arg, 0, p, sev); let ks = (mi ? r.keys.map(turnOver) : r.keys).map(({ z, y, ...k }) => k); if (far !== null) { const m = max(.01, ...ks.map(k => abs(k.x || 0))); ks = ks.map(k => k.x === undefined ? k : { ...k, x: k.x / m * far }); }
    this.lay(t, weave(absorb(p), [p[K.rx], 0, this.yaw], ks), h > 0 ? [-.12 - h * .2, .10 + h * .28, h * 1.05] : null); this.rev = r.ev.map(e => [e[0] + t, ...e.slice(1)]); return this; }
  // 端まで吹き飛ぶ：体が浮いて手足が遅れ、背中から壁に当たって、ずり落ちる。d=壁まで e=最後に落ち着く、壁からの離れ
  blast(t, d, e) { const [p] = this.land(t), T = clamp(.18 + d * .095, .20, .54), P = this.W.pole, arms = P ? { kx: .22, ky: 1.36, kz: .02, kp: 98, kt: 26, kw: 0, kr: 0, gs: 0, gl: 1, hw: -30, sw: 0, nw: 28 } : { kx: .22, ky: 1.44, kz: .20, kp: 114, kt: 36, kw: 0, kr: 0, gl: 1, hw: -14, sw: 12, nw: 0 };
    const m = side(this.W, { keys: [{ t: .06, e: 'out', x: -d * .14, hy: .84, hp: -24, sp: -20, np: -20, ...arms, fl: [-.02, -.14, -30, -18, .16], fr: [.36, .12, 8, -26, .24] }, { t: T * .62, x: -d * .70, hy: .78, hp: -40, sp: -14, np: -12, fl: [.44, -.13, -20, -22, .34], fr: [.58, .13, 10, -30, .42] }, { t: T, e: 'in', x: -d, hy: .80, hp: -8, sp: 0, np: 18, fl: [.28, -.15, -26, -6, .12], fr: [.36, .15, 12, -10, .16] },
      { t: T + .13, x: -d + .02, hy: .72, hp: -2, sp: 16, np: -22, fl: [.02, -.16, -34, 4, 0], fr: [.36, .15, 10, 0, 0] }, { t: T + .40, x: -d + e, hy: .67, hp: 8, sp: 18, np: -12, kx: .33, ky: 1.0, kz: P ? -.12 : .14, kp: 26, kt: P ? 10 : 26, fl: [-.32, -.13, P ? -56 : -40, 10], fr: [.26, .11, 4, 0] }] });
    this.lay(t, weave(absorb(p), [p[K.rx], 0, this.yaw], m.keys), null); this.rev = [[t + T + .12, 'step', 1]]; return T; }
  home(t, g, T = .40) { const p = this.at(t), x = g[K.rx], s = this.yaw ? -1 : 1, k = {}; for (const n of KEYS) if (!/^(r[xzy]|f[LR])/.test(n)) k[n] = g[K[n]]; const loc = f => [(g[K[f + 'x']] - x) * s, g[K[f + 'z']] * s, wrap(g[K[f + 'w']] - this.yaw), g[K[f + 'p']], 0], d = (x - p[K.rx]) * s, fl = loc('fL'), fr = loc('fR'), n = abs(d) > .42 ? max(1, Math.round(abs(d) / .92)) : 0, ks = [], ev = []; if (n > 1) T = .13 * n + .22;
    for (let q = 1; q <= n; q++) { const u = q / (n + 1), lead = (q % 2 === 1) === d > 0; ks.push({ t: T * u, x: -d * (1 - q / (n + .35)), hy: .80, hp: d > 0 ? 9 + min(9, n * 3) : -3, sp: d > 0 ? 10 : 2, np: d > 0 ? -12 : 2, ...(lead ? { fr: [fr[0] + (d > 0 ? .18 : -.06), ...fr.slice(1)] } : { fl: [fl[0] + (d > 0 ? (n > 1 ? .52 : .10) : -.16), ...fl.slice(1)] }) }); ev.push([t + T * u, 'step', .7]); }
    return this.lay(t, weave(absorb(p), [x, 0, this.yaw], [...ks, { t: T, x: 0, z: 0, y: 0, ...k, wx: 0, wy: 0, wz: 0, fl, fr }]), null).until(t + T, [...ev, [t + T * .94, 'step', n ? .6 : .35]]); }
  until(t, ev) { this.done = t; this.steps = ev; return this; }
}
const KP = pts(), tip = (p, W, q = .82) => { kin(p, KP); return [0, 1, 2].map(j => KP.b[j] + KP.d[j] * W.len * q); }, chest = p => { kin(p, KP); return KP.ch.slice(); }, sole = (p, W) => { const f = W.mir ? 'fR' : 'fL'; return [p[K[f + 'x']], p[K[f + 'y']] + .06, p[K[f + 'z']]]; };
export function bout(st, ids, o = {}) {
  const R = judge(st, ids), w = st.w, r = { ...R, w, bound: false, b: [1, 1], k: [1, 1], out: [false, false], lag: [0, 0], ev: [], log: [], near: [[9, 0, null], [9, 0, null]], hit: 0, dead: [0, 0], blow: [null, null], free: [0, 0], was: st.pos }; if (o.light) return r;
  const g0 = home(w, st.pos), g1 = home(w, R.pos), fwd = i => i ? -1 : 1, L = [0, 1].map(i => new Line(st.p[i], g0[i][K.rx], i ? 180 : 0, ARMS[w[i]])), ev = r.ev, say = (t, type, who, a = {}) => ev.push({ t: max(.004, t), type, who, v: 1, ...a });
  const done = [0, 0], runs = [0, 0], at = ids.map((id, i) => ATTACK.test(id) ? when(id, ids[1 - i]) : 0), both = at[0] && at[1], cutAt = [9, 9], sunk = [0, 0]; let end = both ? max(...at) : at[0] || at[1] || .30;
  /* 1) それぞれの手を出す。守る側は、来る手の時刻と形に合わせる */
  r.m = ids.map((id, i) => { const j = 1 - i, fo = ids[j], hot = EDGED.test(fo); if (id === '_') return { ...motion(w, i, '_') };
    if (id === 'x') return dodge(L[i].W, hot ? motion(w, j, fo) : null, hot ? at[j] : .42, R.leap === i); if (id === 'h' || id === 's') return { ...ward(w, i, hot ? fo : '', hot ? at[j] : id === 's' && at[j] || .36) };
    let m = motion(w, i, id); if (m.toss) return { ...m }; if (id === 'z' && at[i] !== TH.z) m = fit(m, at[i]); return both ? reach(m, 0, .46) : fo === 'b' && id !== 'f' ? reach(m, id === 'g' ? .62 : .48) : { ...m }; });
  for (const i of [0, 1]) if (ids[i] === '_') { if (st.fall?.[i]) L[i].lay(0, weave(st.p[i], [st.p[i][K.rx], 0, i ? 180 : 0], [{ t: .01 }])); else L[i].home(0, g0[i], .3); } else L[i].play(r.m[i]);
  for (const i of [0, 1]) if (ids[i] === 'f' && R.how[i] === 'hit') { // 蹴りは、相手の胴に足の裏が届くまで踏み込む（のけぞった相手や、下がりかけた相手にも）
    const t = at[i], s = fwd(i), o = kin(L[1 - i].at(t), KP), u = clamp((.98 - o.hip[1]) / max(.05, o.ch[1] - o.hip[1]), 0, 1), gap = (o.hip[0] + (o.ch[0] - o.hip[0]) * u - s * .12 - sole(L[i].at(t), L[i].W)[0]) * s; if (gap > .01) { r.m[i] = reach(r.m[i], gap); L[i].play(r.m[i]); } }
  /* 2) 起きたこと */
  const hurt = (i, t, n, m) => { const j = 1 - i, foot = m.kind === 'kick', p = L[i].at(t), pos = chest(p); pos[0] += fwd(i) * .12; const dead = R.win >= 0 && R.life[i] <= 0 && !r.dead[i]; r.log.push('graze' + j); say(t, dead ? 'cut' : 'graze', j, { n, pos, foot, stab: m.kind === 'thrust', flat: !!m.flat, rise: !!m.rise, s: m.s || 1, left: max(0, R.life[i]) }); if (!dead && !foot && ARMS[w[j]].dual) say(t + .078, 'again', j, { pos: [pos[0], pos[1] - .10, pos[2]], stab: m.kind === 'thrust', flat: !!m.flat, rise: !!m.rise }); /* 双剣は、左の刃がすぐあとに続く（傷は、二太刀を合わせた数） */
    if (dead) { r.dead[i] = t; const f = q => foot ? sole(L[j].at(q), L[j].W) : tip(L[j].at(q), L[j].W), a = f(t - .008), b = f(t); r.blow[i] = { pos, vel: [0, 1, 2].map(q => q === 2 ? 0 : clamp((b[q] - a[q]) / .008, -22, 22)), m: foot ? 6 : L[j].W.m }; } };
  const bump = (i, t, big) => say(t, 'wall', i, { pos: [-fwd(i) * EDGE, chest(L[i].at(t))[1], 0], big });
  const broke = (i, t) => { const wall = room(st, i) <= 0, d = wall ? .40 : clamp((L[i].at(t)[K.rx] - g1[i][K.rx]) * fwd(i), .46, 1.9); L[i].react('stagger', t, 1, 1, d); sunk[i] = t + .28; done[i] = t + .84; cutAt[i] = min(cutAt[i], t); r.log.push('broke' + i); say(t + .07, 'broke', i); if (wall) bump(i, t + .15); };
  const blast = (i, t, fall) => { const x = L[i].at(t)[K.rx], xw = -fwd(i) * (EDGE - BACK), d = max(.10, (x - xw) * fwd(i)), T = L[i].blast(t, d, abs(g1[i][K.rx] - xw)); cutAt[i] = min(cutAt[i], t); r.log.push('fly' + i); say(t + .01, 'fly', i, { T, d }); bump(i, t + T, 1); if (fall) { sunk[i] = t + T + .16; done[i] = t + T + .62; r.log.push('broke' + i); say(t + T + .10, 'broke', i); } else done[i] = t + T + .44; end = max(end, t + T + .08); };
  const wound = (i, t, s, n) => { cutAt[i] = min(cutAt[i], t); const d = (L[i].at(t)[K.rx] - g1[i][K.rx]) * fwd(i); L[i].react('wound', t, s * max(1, n), 1, clamp(d, .20, .95)); if (room(st, i) <= 0 && n > 1) bump(i, t + .15); };
  for (const i of [0, 1]) { const j = 1 - i, h = R.how[i], me = ids[i], fo = ids[j], t = at[i], c = at[j], m = r.m[i], mj = r.m[j];
    if (h === 'parry') { const b = tip(L[i].at(c), L[i].W, .5), a = mj.toss ? b : tip(L[j].at(c), L[j].W, .6), soft = fo === 't'; r.log.push('parry' + i); say(c, 'parry', i, { pos: a.map((v, n) => (v + b[n]) / 2), wd: 0, v: soft ? .72 : 1 }); if (mj.toss) { /* 投げた側は、離れた所にいるので揺れない */ } else if (soft) { cutAt[j] = min(cutAt[j], c); L[j].react('aside', c, mj.s || 1, 1, .10); } else broke(j, c); }
    else if (h === 'evade') { r.log.push('evade' + i); say(c, 'evade', i, { pos: chest(L[i].at(c)) }); if (m.kickAt) bump(i, m.kickAt); }
    else if (h === 'counter') { const c2 = c + .32, foot = fo === 'f', a = foot ? sole(L[j].at(c), L[j].W) : mj.toss ? tip(L[i].at(c), L[i].W, .5) : tip(L[j].at(c), L[j].W, .6); r.log.push('parry' + i); say(c, 'parry', i, { pos: a, wd: 0, v: .8, foot }); if (!mj.toss) { cutAt[j] = min(cutAt[j], c); L[j].react(foot ? 'aside' : 'up', c, mj.s || 1, 1, .10); } const q = reach(fit(motion(w, i, 'k'), c2 - c - .05), mj.toss ? .10 : .06, mj.toss ? 1 : .7); L[i].play(q, c + .05, L[i].at(c + .05)[K.rx]); say(c + .07, 'counter', i); say(c2 - .13, 'swing', i, { x: 'k' }); hurt(j, c2, R.dmg[j], q); if (!r.dead[j]) wound(j, c2, q.s || 1, R.dmg[j]); r.m[i] = { ...q, hit: c2, act: [c2, c2], kind: 'cut', evs: m.ev }; end = max(end, c2); }
    else if (h === 'clash' && !i) { const foot = me === 'f', T0 = r.m[0].toss, T1 = r.m[1].toss, mid = T0 && T1 ? palm(L[0].at(t), 0).map((v, q) => (v + palm(L[1].at(t), 180)[q]) / 2) : null, f = q => mid || (foot ? sole(L[q].at(t), L[q].W) : T0 || T1 ? tip(L[T0 ? 1 : 0].at(t), L[T0 ? 1 : 0].W, .5) : tip(L[q].at(t), L[q].W)), a = f(0), b = f(1); r.log.push('clash2'); say(t, 'clash', 2, { pos: a.map((v, q) => (v + b[q]) / 2), foot }); cutAt[0] = cutAt[1] = t; for (const q of [0, 1]) if (!r.m[q].toss) L[q].react('bounce', t, r.m[q].s || 1, 1, foot ? .42 : .30); }
    else if (h === 'hit') { const n = R.dmg[j]; if (me === 'g' && at[j] && at[j] < t) say(at[j], 'armor', i, { pos: ATTACK.test(fo) && fo !== 'f' && !mj.toss ? tip(L[j].at(at[j]), L[j].W, .7) : chest(L[i].at(at[j])) }); // 剛撃は、先に当たる攻めを受けても止まらない
      if (me === 'g' || me === 'z') { if (me === 'g') { r.log.push('smash' + i); say(t, 'smash', i, { pos: chest(L[j].at(t)) }); } if (n) hurt(j, t + (me === 'g' ? .012 : 0), n, m); if (!r.dead[j]) blast(j, t + .012, R.fall[j]); }
      else if (me === 'f' && R.fall[j]) { say(t, 'kick', i, { pos: sole(L[i].at(t), L[i].W) }); broke(j, t); }
      else { hurt(j, t, n, m); if (!r.dead[j]) wound(j, t, m.s || 1, n); } }
    else if (h === 'away') { r.log.push('miss' + j); say(c + .02, 'miss', j); }
    if (R.gain[i]) say(h === 'parry' || h === 'evade' ? c + .10 : max(.34, c + .06), 'gain', i);
  }
  for (const i of [0, 1]) { const m = r.m[i], j = 1 - i, t0 = m.toss; if (!t0 || cutAt[i] <= t0) continue; // 投げナイフ：手を離れた所から、当たる所まで
    const from = palm(L[i].at(t0), i ? 180 : 0), h = R.how[j], me = R.how[i], hot = h === 'parry' || h === 'counter' || me === 'clash', far = ids[j] === 'z' ? min(at[i], at[j]) : at[i], hitP = ev.find(e => e.pos && (hot ? /^(parry|clash)$/ : /^(graze|cut|armor)$/).test(e.type) && Math.abs(e.t - at[i]) < .03)?.pos, to = hitP ? hitP.slice() : [chest(L[j].at(far))[0], 1.18, 0];
    say(t0, 'toss', i, { from, to, t1: far, end: hot ? 'off' : hitP ? 'hit' : h === 'evade' ? 'past' : 'gone', wall: fwd(i) * EDGE }); }
  /* 3) 音と足の合図 */
  for (const i of [0, 1]) { const m = r.m[i]; for (const [t, type, v] of m.evs || m.ev) if (t < cutAt[i] && type !== 'push') say(t, type, i, { v: v ?? 1, x: ids[i] }); for (const [t, type, v] of L[i].rev) say(t, type, i, { v: v ?? 1 }); if (m.fade) say(m.fade, 'fade', i); if (/[gz]/.test(ids[i])) say(.05, 'charge', i, { x: ids[i] }); if (m.hop && cutAt[i] > m.hop[0]) { say(m.hop[0], 'jump', i); if (cutAt[i] > m.hop[1]) say(m.hop[1], 'land', i); } }
  if (R.win >= 0) { r.hit = max(...r.dead); r.end = r.hit + .25; }
  else { /* 4) 構えに戻る。崩れた者は、そのまま。離れたら、走って間合いへ戻る */
    const t2 = end + .30; for (const i of [0, 1]) { if (R.fall[i]) { r.free[i] = done[i]; continue; } const free = R.fly === i ? done[i] : ids[i] === 'b' && cutAt[i] > 8 ? .26 : r.m[i].kickAt ? at[1 - i] + .50 : R.fly === 1 - i ? max(at[i] + .30, end - .06) : max(t2 - (at[i] && cutAt[i] > 8 && at[i] < end ? .08 : 0), at[i] ? min(at[i], cutAt[i]) + .30 : 0, ids[1 - i] === 'b' && ids[i] !== 'b' && R.how[i] !== 'hit' ? .80 : 0); /* 下がった相手とは、いちど間が開いてから、詰めていく */ L[i].home(free, g1[i], .38); done[i] = L[i].done; if (done[i] - free > .42) runs[i] = done[i]; r.free[i] = free; for (const [t, type, v] of L[i].steps) say(t, type, i, { v }); }
    r.to = max(t2 + .12, ...runs.map(v => v - .14), R.fly >= 0 ? end + .24 : 0); r.end = max(...done, r.to + .02); }
  const n = Math.ceil(r.end * RZ) + 2; r.rec = L.map((q, i) => { const out = new Float32Array(n * N), lim = EDGE - BACK + .02; for (let f = 0; f < n; f++) { const t = f / RZ, p = q.at(R.fall[i] ? min(t, done[i]) : t); if (R.fall[i]) sink(p, clamp((t - sunk[i]) / .36, 0, 1)); p[K.rz] = 0; if (p[K.rx] * -fwd(i) > lim) { const e = p[K.rx] * -fwd(i) - lim; for (const k of ['rx', 'fLx', 'fRx']) p[K[k]] += fwd(i) * e; } out.set(p, f * N); } return out; });
  ev.sort((a, b) => a.t - b.t); if (R.win < 0) spread(r); clear(r, r.end); if (R.win >= 0) return r;
  const P = t => [0, 1].map(i => absorb(pose(r, i, t, new Float64Array(N)))); r.p = P(r.to); r.last = P(r.end); return r;
}
const carry = r => ({ w: r.w, life: r.life.slice(), sp: r.sp.slice(), fall: r.fall.slice(), og: r.og.slice(), pos: r.pos, b: [1, 1], bound: false }), copy = P => P.map(p => Float64Array.from(p));
export const after = r => ({ ...carry(r), p: copy(r.p) }), settled = r => ({ ...carry(r), p: copy(r.last) }), resume = (r, t) => ({ ...carry(r), p: [0, 1].map(i => absorb(pose(r, i, min(t, r.end), new Float64Array(N)))) });
// ラウンドの始まり：少し離れた所から、構えながら前へ出る
export function intro(w) { const g = home(w, RULE.span); return { segs: g.map((h, i) => { const s = i ? -1 : 1, p = shift(Float64Array.from(h), -s * .95), q = new Line(p, h[K.rx], i ? 180 : 0, ARMS[w[i]]); q.home(.45, h, .62); return [{ t0: 0, tr: weave(p, [p[K.rx], 0, i ? 180 : 0], [{ t: .3 }]) }, ...q.S]; }), win: -1, end: 1.75, w, ids: null, dmg: [0, 0], ev: [0, 1].flatMap(i => [[.74, 'step', .7, i], [1.02, 'step', .6, i]]).map(([t, type, v, who]) => ({ t, type, v, who })) }; }
