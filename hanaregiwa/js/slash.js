// 斬撃の見せ方：横から見る画面で、どの技も「大きな弧の斬撃」に見えるようにする。fight.js が、動きを組み立てる時に使う（画面のことは知らない。sin・cos は dm.js のものだけを使う）
//
// 1) 傾き（lean）：真横に払う振りは、横から見ると刃が点になり、突きに見える。刃の通る面を、体の前後の軸のまわりに傾けて、画面に大きな弧を出す
// 2) 時間の配り方（beat）：ためて止まる → 一瞬で振り抜く → 決めた形で止まる。アニメの斬撃と同じ、緩急の差を大きくする。重い武器ほど、振りの時間は長く、止まる時間も長い
// 3) 間合いの合わせ方（fold）：近すぎるときは、体を引かずに、ひじをたたむ・柄を短く持つ
import { K } from './keys.js?v=12250211';
import { sin, cos, asin, atan2 } from './dm.js?v=12250211';
import { bladeAxes, turnBy } from './duel.js?v=12250211';
const D = 3.141592653589793 / 180, { min, max, abs } = Math, clamp = (x, a, b) => min(b, max(a, x)), ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u), wrap = a => ((a + 180) % 360 + 360) % 360 - 180;
export const TILT = 46; // 真横の振りを、傾ける角度（度）
// その動きの傾き（ラジアン。負なら、右が上がる＝右上から左下へ斬る）
// 体ごと回る技は、輪が大きく傾きすぎないよう、半分にする
export const tiltOf = m => { if (m.tilt !== undefined) return m.tilt * D; if (m.kind !== 'cut' || !m.flat || m.legs || m.toss) return 0; let lo = 0, hi = 0; for (const k of m.keys) if (k.y !== undefined) { lo = min(lo, k.y); hi = max(hi, k.y); } return -(m.s || 1) * (m.rise ? -1 : 1) * (hi - lo > 200 ? TILT * .52 : TILT) * D; };
const HANDS = [['kx', 'ky', 'kz'], ['lx', 'ly', 'lz'], ['qx', 'qy', 'qz']].map(q => q.map(k => K[k])), CY = 1.13;
// p の武器と手を、相手へ向かう軸のまわりに a だけ傾ける。胸も、すこし一緒に傾く。y=体ごと回っている角度（度）：回っている間も、弧の傾きは同じ向きのまま
export function lean(p, a, dual, y = 0) {
  if (abs(a) < .002) return p; const cy = cos(y * D), sy = sin(y * D), ax = a * cy, az = -a * sy; for (const [X, Y, Z] of HANDS) { const v = turnBy(ax, 0, az, [p[X], p[Y] - CY, p[Z]]); p[X] = v[0]; p[Y] = max(.30, CY + v[1]); p[Z] = v[2]; }
  if (dual && p[K.gl] < .5 && (p[K.lp] || p[K.lw] || p[K.lt] || p[K.lr])) other(p, ax, az); p[K.wx] += ax; p[K.wz] += az; p[K.sr] += a / D * .16 * cy; p[K.nr] -= a / D * .10 * cy; return p;
}
// 左の刃（二つ持ち）は、角度の数そのものを書きかえる
const q0 = new Float64Array(80); function other(p, a, az) {
  q0.set(p); q0[K.kp] = p[K.lp]; q0[K.kw] = p[K.lw]; q0[K.kt] = p[K.lt]; q0[K.kr] = p[K.lr]; q0[K.wx] = q0[K.wy] = q0[K.wz] = 0; const [e, y] = bladeAxes(q0), Y = turnBy(a, 0, az, y.slice()), E = turnBy(a, 0, az, e.slice()); let kp = asin(clamp(Y[1], -1, 1)) / D, kw = atan2(Y[2], Y[0]) / D; if (abs(wrap(180 - kp - p[K.lp])) + abs(wrap(kw + 180 - p[K.lw])) < abs(wrap(kp - p[K.lp])) + abs(wrap(kw - p[K.lw]))) { kp = 180 - kp; kw += 180; }
  const A = kp * D, W = kw * D, l = -E[0] * sin(W) + E[2] * cos(W), m = E[0] * sin(A) * cos(W) - E[1] * cos(A) + E[2] * sin(A) * sin(W), near = (v, r) => r + wrap(v - r); p[K.lp] = near(kp, p[K.lp]); p[K.lw] = near(kw, p[K.lw]); p[K.lt] = 0; p[K.lr] = near(atan2(-l, m) / D, p[K.lr]);
}
// 傾きの入り方：動きはじめから、振りかぶるまでに傾け、振り抜いて止まるまで保ち、構えに戻るあいだに戻す
export const leanAt = (t, m) => { const a = m.tw ?? m.hit * .5, last = m.hit + (m.more?.length ? m.more[m.more.length - 1][0] - m.hit : 0) + .30; return t < a ? ease(t / max(.05, a * .85)) : t < last ? 1 : 1 - ease((t - last) / .34); };
/* ---- 時間の配り方 ---- m=もとの動き th=当たる時刻 hv=武器の重さの感じ 0〜1 */
export function beat(m, th, hv) {
  const K_ = m.keys, i1 = K_.findIndex(k => k.e === 'hit'), tw0 = m.tw ?? m.hit * .6, late = K_.find((k, n) => n < i1 && k.t > tw0 + 1e-3 && k.t < tw0 + .045 && k.t < m.hit - .04), tw = late ? late.t : tw0, /* 振りかぶりの形が、書いた時刻 tw より少しだけ遅い時は、その形まで進んでから、ためる。手前で止めると、振りかぶる前の形で武器が止まり、振りかぶりが一コマにつぶれる */ own = m.hit - tw, turn = (() => { let y0 = 0, y = 0, mx = 0; for (const k of K_) { if (k.y !== undefined) y = k.y; if (k.t <= tw + 1e-3) y0 = y; else if (k.t <= m.hit + 1e-3) mx = max(mx, abs(y - y0)); } return mx; })();
  const s0 = .066 + .062 * hv, arm = clamp(((K_[i1]?.t ?? m.hit) - tw) / own, .3, 1), S = clamp(s0 / arm, own * .3, own), /* 手が当たりより先に着く技（蛇腹剣）は、手が振る間だけで、この長さを取る。全体で取ると、手の振りが一コマにつぶれる */ sw = min(th * .62, max(S, turn / 1700)), A = th - sw, still = K_.some((k, n) => n < i1 && abs(k.t - tw) < .045) && turn < 40 && A > .13, a1 = still ? A * .74 : A, tail = .10 + .06 * hv;
  const T = t => t <= tw ? t * a1 / tw : t <= m.hit ? A + (t - tw) * sw / own : t <= m.hit + .12 ? th + (t - m.hit) * .72 : th + .0864 + (t - m.hit - .12) + (m.more?.length ? 0 : tail) * min(1, (t - m.hit - .12) / .10), keys = K_.map(k => ({ ...k, t: T(k.t) }));
  if (still) { const j = keys.findIndex(k => k.t > a1 + 1e-4), q = K_.filter(k => k.t <= tw + 1e-3).reduce((o, k) => ({ ...o, ...k }), {}); keys.splice(j < 0 ? keys.length : j, 0, { t: A, ...(q.hy !== undefined ? { hy: q.hy - .014 } : {}), ...(q.sw !== undefined ? { sw: q.sw * 1.06 } : {}), ...(q.x !== undefined ? { x: q.x } : {}) }); } // ためている間も、わずかに沈みつづける
  return [late ? t => t > tw0 + 1e-3 && t <= tw ? A : T(t) : T, keys]; // 音や効果は、ためではなく、振りはじめに合わせる
}
