// 相手の考え方。勝敗の表は持たず、遊ぶ人と同じ計算（duel.js の bout）で「この体勢でこう動いたらどうなるか」を先に確かめてから動く
import { bout, options, view, after, lateOf, FEEL, FARD, LIFE, SLOT, ATTACK, TECHS } from './duel.js';
import { MIND } from './mind.js'; // 斬り合いが続くときの見込み。数千の体勢を終わりまで解いた結果から学ばせた、小さな網
export const LEVELS = [{ id: 'monka', name: '門下生', note: '来る太刀筋が、はっきり見える', honest: .97, wise: 0, hot: 1.3, sharp: .05, know: .05, dare: .50, guide: 1 }, { id: 'kenkaku', name: '剣客', note: '太刀筋はうすく見える。ときどき、誘ってくる', honest: .80, wise: .6, hot: .11, sharp: .035, know: .55, dare: .14, guide: .62 }, { id: 'tatsujin', name: '達人', note: '太刀筋は見えない。こちらの癖を読んでくる', honest: .55, wise: .9, hot: .05, sharp: .02, know: .80, dare: .085, guide: 0 }]; // guide=来る太刀筋・間合いの線を、どれだけ見せるか honest=気配の正直さ wise=読み合いを解く割合 hot,sharp,dare=迷いの大きさ know=仕掛けがうまく返されると見込む割合
const WP = ['kata', 'odachi', 'yari', 'nagi'], cl = (x, a, b) => Math.min(b, Math.max(a, x));
// 体勢の見どころ（左の剣士19個・右の剣士19個・二人の間2個）
export const NF = 19; export function feat(st) {
  const o = new Float64Array(NF * 2 + 2); for (const i of [0, 1]) { const c = view(st, i), k = i * NF, v = st.k[i]; [st.life[i] / LIFE, st.life[i] <= 2 ? 1 : 0, v, st.fall?.[i] ? 1 : 0, (1 - v) ** 3, c.sp > 0 ? 1 : 0, st.last?.[i] === 'x' ? 1 : 0, c.zone === 'H' ? 1 : 0, c.zone === 'L' ? 1 : 0, Math.min(1, Math.abs(c.off) / 90), (st.lag?.[i] || 0) / .3, st.bound ? 0 : cl((c.D - FARD - c.ex * .8) * 2, -1.6, 1.6), c.W.pole && (st.bound || c.D < 1.3) ? 1 : 0].forEach((x, j) => o[k + j] = x); o[k + 13 + WP.indexOf(c.W.id)] = 1; o[k + 17] = c.sp > 1 ? 1 : 0; o[k + 18] = c.sp > 2 ? 1 : 0; if (!i) { o[NF * 2] = st.bound ? 1 : 0; o[NF * 2 + 1] = cl(c.D - 1.5, -1, 1.5); } } return o; }
const flip = x => { const y = new Float64Array(x); for (let i = 0; i < NF; i++) { y[i] = x[NF + i]; y[NF + i] = x[i]; } return y; }, net = x => { const { a, b, c } = MIND, n = b.length; let s = 0; for (let j = 0; j < n; j++) { let v = b[j]; for (let i = 0; i < x.length; i++) v += a[j * x.length + i] * x[i]; s += c[j] * Math.tanh(v); } return s; };
// 斬り合いが続くときの見込み（左の剣士の勝ちやすさ 0〜1）。左右を入れ替えれば、ちょうど逆になる
export function worth(st) { const x = feat(st); return 1 / (1 + Math.exp(net(flip(x)) - net(x))); }
// 読み合いを解く：相手もこちらも、得な手ほど多く出す。t は揺らぎの大きさ
export const URGE = { k: .025, u: .025, j: .025, m: .025, t: .025, s: .01, y: .01, z: .01, o: .02, g: .01, x: -.015, v: -.01 }; // どちらでも同じなら、前へ出る
export function read(M, t, it = 90, A = null, B = null) { const n = M.length, m = M[0].length, x = new Float64Array(n).fill(1 / n), y = new Float64Array(m).fill(1 / m), soft = u => { const mx = Math.max(...u), e = u.map(v => Math.exp((v - mx) / t)), z = e.reduce((a, b) => a + b, 0); return e.map(v => v / z); }; for (let k = 0; k < it; k++) { const a = k < 6 ? .5 : 1.6 / (k + 1) ** .75, X = soft(M.map((r, i) => r.reduce((s, v, j) => s + v * y[j], A ? URGE[A[i]] || 0 : 0))), Y = soft(Array.from({ length: m }, (_, j) => (B ? URGE[B[j]] || 0 : 0) - M.reduce((s, r, i) => s + r[j] * x[i], 0))); for (let i = 0; i < n; i++) x[i] += (X[i] - x[i]) * a; for (let j = 0; j < m; j++) y[j] += (Y[j] - y[j]) * a; } return [x, y]; }
export class Foe {
  constructor(level) { Object.assign(this, LEVELS[level]); this.level = level; this.seen = {}; this.job = null; this.raid = null; this.rs = -1; this.rn = 0; }
  // 次の体勢が分かったら、結果の見込みを少しずつ計算しておく（1コマに1通り）
  think(st) { const A = options(st, 0), B = options(st, 1); this.job = { st, A, B, M: A.map(() => new Float64Array(B.length).fill(.5)), n: 0 }; this.raid = null; }
  // 自分から仕掛けるとき：相手は、動き出しを見てから少し遅れて返してくる。その全部の返しも、同じ計算で確かめておく
  plot(st) { const A = [...options(st, 0), '_'], B = options(st, 1).filter(m => ATTACK.test(m)); this.raid = { st, A, B, M: A.map(() => new Float64Array(B.length).fill(.5)), n: 0, late: B.map(m => lateOf(bout(st, ['_', m], { light: 1 }).m[1].hit)) }; }
  step(k = 1) { for (const j of [this.job, this.raid]) k = this.work(j, k); }
  work(j, k) { if (!j) return k; const T = j.A.length * j.B.length; for (; k > 0 && j.n < T; k--, j.n++) { const a = j.n % j.A.length, b = (j.n / j.A.length) | 0, q = bout(j.st, [j.A[a], j.B[b]], { light: 1, delay: j.late && j.A[a] !== '_' ? [j.late[b], 0] : null }); j.M[a][b] = q.win === 0 ? 1 : q.win === 1 ? 0 : q.win === 2 ? .5 : worth(after(q)); } return k; }
  // 遊ぶ人の癖：この種の体勢で、何をよく出したか。rs,rn=続けて出している向きと、その回数
  watch(st, m) { if (m === '_') return; const z = SLOT[m]; this.rn = z === this.rs ? this.rn + 1 : 1; this.rs = z; const k = this.kind(st); (this.seen[k] ||= {})[m] = (this.seen[k][m] || 0) + 1; }
  kind(st) { const c = view(st, 0); return st.bound ? '組' : c.b < .5 ? '崩' : c.D > 1.8 + c.ex * .8 ? '遠' : c.zone; }
  pick(st) {
    if (!this.job || this.job.st !== st) this.think(st); this.step(999); const { A, B, M } = this.job, w = B.map(() => 0), add = (u, k) => { const s = u.reduce((a, b) => a + b, 0) || 1; u.forEach((x, i) => w[i] += k * x / s); };
    const plain = B.map((_, b) => Math.exp(-A.reduce((s, _, a) => s + M[a][b], 0) / A.length / this.hot)); // 相手が何を出すか分からないとして、損の少ない手
    if (this.wise) add(read(M.map(r => [...r]), this.sharp, 80, A, B)[1], this.wise); add(plain, 1 - this.wise);
    if (this.level === 2) { const h = this.seen[this.kind(st)], n = h ? Object.values(h).reduce((a, b) => a + b, 0) : 0; if (n >= 3) add(B.map((_, b) => Math.exp(-A.reduce((s, a0, a) => s + M[a][b] * ((h[a0] || 0) + .25), 0) / (n + .25 * A.length) / .07)), .45 * Math.min(1, n / 8)); } // 癖を読む
    if (this.rn > 2) { const i = A.findIndex(m => SLOT[m] === this.rs); if (i >= 0) add(B.map((_, b) => Math.exp(-M[i][b] / .06)), (this.rn > 3 ? 1.6 : .9) * (this.level ? 1.5 : 1)); } // 同じ向きが三度続いたら、誰でも読む
    if (!this.level && st.life[1] > LIFE - 2 && B.length > 1) { B.forEach((m, i) => { if (TECHS[m]) w[i] *= .25; }); } // 門下生は、斬られて慌てるまで、技をあまり出さない
    let s = w.reduce((a, b) => a + b, 0) * Math.random(); for (let i = 0; i < B.length; i++) if (w[i] && (s -= w[i]) <= 0) return B[i]; return B[w.findLastIndex(v => v > 0)];
  }
  // 仕掛ける手。返されても損の少ないものを選ぶ。どれも損なら null（まだ待つ）
  strike(st, must) { if (this.raid?.st !== st) this.plot(st); this.step(999); const { A, B, M } = this.raid; if (!B.length) return null;
    const u = B.map((m, b) => { let hi = 0, s = 0; for (const r of M) { hi = Math.max(hi, r[b]); s += r[b]; } return 1 - hi * this.know - s / A.length * (1 - this.know) + (URGE[m] || 0); }), top = Math.max(...u); if (!must && top < 1 - worth(st) - .06) return null;
    const w = u.map((v, i) => !this.level && TECHS[B[i]] && B.length > 1 && st.life[1] > LIFE - 2 ? 0 : Math.exp((v - top) / this.dare)); let s = w.reduce((a, b) => a + b, 0) * Math.random(); for (let i = 0; i < B.length; i++) if (w[i] && (s -= w[i]) <= 0) return B[i]; return B[w.findIndex(v => v > 0)] ?? B[0];
  }
  // 体に出る気配。正直なら本当の手、そうでなければ重さの違う別の手
  show(st, m) { if (Math.random() < this.honest) return m; const o = options(st, 1).filter(x => Math.abs(FEEL[x] - FEEL[m]) > .5); return o.length ? o[Math.random() * o.length | 0] : m; }
}
