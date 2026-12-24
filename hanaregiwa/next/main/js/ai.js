// 相手の考え方。決まりを終わりまで解いた「勝ちやすさの表」（v11/rule7.c が書き出した assets/value.bin）で一手先の結果を見比べ、読み合いを解いて手を選ぶ
import { judge, options, ORDER, LIFE, RULE, OWN, typeOf, netAt } from './fight.js?v=1224230624';
export const LEVELS = [{ id: 'easy', name: 'やさしい', note: '同じ手をくり返しやすい', style: .9, heat: .9, slip: .22, row: .12 }, { id: 'normal', name: 'ふつう', note: 'まんべんなく出してくる', style: .55, heat: .22, slip: .10, row: .4 }, { id: 'hard', name: 'つよい', note: 'こちらの癖を読んでくる', style: 0, heat: .03, slip: 0, row: .6, read: .35 }]; // style=好みの手にかたよる割合 heat=迷いの大きさ slip=でたらめに出してしまう割合 row=同じ手が三度続いたときに読む強さ read=癖を読む強さ。釣り合いは v11/foe.mjs で、遊び方の違う三人に戦わせて測った
let T = null; export const loadMind = async () => { try { const b = new Uint8Array(await (await fetch(new URL('../assets/value.bin?v=1224230624', import.meta.url))).arrayBuffer()); if (b.length === 96000) T = b; } catch (e) { console.warn('相手の表を読めないので、簡単な考え方にします', e); } };
// 左の人の勝ちやすさ 0〜1
export function worth(s) {
  if (s.win === 2) return .5; if (s.win >= 0) return s.win ? 0 : 1; const f = s.fall[0] ? 1 : s.fall[1] ? 2 : 0;
  return 1 / (1 + Math.exp(-(.40 * (s.life[0] - s.life[1]) + .26 * (s.sp[0] - s.sp[1]) + .07 * (s.room[0] - s.room[1]) + (f === 2 ? 1.1 : f ? -1.1 : 0) + .45 * (s.back[1] - s.back[0]) + .45 * (full(s, 0) - full(s, 1)))));
}
const full = (s, i) => { if (!s.q || !s.w) return 0; if (s.w[i] !== 'whip') return (s.q[i] || 0) / (OWN[s.w[i]]?.max || 1); const k = netAt(s, i); return k === null ? 0 : s.d >= k && s.d <= k + 1 ? 1.3 : k + 1 >= 0 && s.d > k ? .8 : .1; }; // その人だけの力が、どれだけたまっているか（0〜1）
const table = st => { const A = options(st, 0), B = options(st, 1); return { A, B, M: A.map(a => B.map(b => worth(judge(st, [a, b])))) }; };
// 読み合いを解く：互いに、相手に読まれても損をしない混ぜ方へ近づけていく
export function solve(M, it = 700) {
  const n = M.length, m = M[0].length, ra = new Float64Array(n), rb = new Float64Array(m), sa = new Float64Array(n), sb = new Float64Array(m), mix = r => { let s = 0; for (const v of r) s += v; return s > 1e-9 ? Array.from(r, v => v / s) : Array(r.length).fill(1 / r.length); };
  for (let k = 0; k < it; k++) { const x = mix(ra), y = mix(rb), ea = M.map(r => r.reduce((s, v, j) => s + v * y[j], 0)), v = ea.reduce((s, e, i) => s + e * x[i], 0); for (let i = 0; i < n; i++) { ra[i] = Math.max(0, ra[i] + ea[i] - v); sa[i] += x[i] * k; } for (let j = 0; j < m; j++) { let e = 0; for (let i = 0; i < n; i++) e += M[i][j] * x[i]; rb[j] = Math.max(0, rb[j] + v - e); sb[j] += y[j] * k; } } return [mix(sa), mix(sb)];
}
const norm = w => { const s = w.reduce((a, b) => a + b, 0) || 1; return w.map(v => v / s); }, soft = (u, t) => { const m = Math.max(...u); return norm(u.map(v => Math.exp((v - m) / t))); }, draw = (L, w) => { let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) if ((r -= w[i]) <= 0) return L[i]; return L[L.length - 1]; };
// 好み：一本ごとに、どれかひとつの型になる。何度か見れば、読めるように
const STYLE = [{ L: 1.4, H: 2.4, D: 1.8, J: 2, S: 1.2, N: .8, C: .5, U: .5, W: .5, h: .5, x: .5, b: .4 }, { L: .7, H: .7, D: .6, J: .6, S: .8, N: .9, C: 1.8, U: 1.4, W: 1.2, h: 2.6, x: 1.3, b: .8 }, { L: 1, H: .7, D: .8, J: 1, S: .7, N: 2.8, C: .5, U: .6, W: .7, h: .5, x: .7, b: .5 }, { L: .9, H: .7, D: .9, J: .8, S: 2, N: .8, C: .9, U: 1.2, W: 1.8, h: .7, x: 1.8, b: 2.2 }]; // 攻める型・守る型・崩す型・離れる型（技の種類の印ごと）
export class Foe {
  constructor(level, o = LEVELS[level]) { Object.assign(this, o); this.row_ = o.row; this.level = level; this.seen = {}; this.row = 0; this.lastM = ''; this.new(); }
  new() { this.taste = STYLE[Math.random() * STYLE.length | 0]; } // ラウンドごとに型を変える
  kind(st) { return st.fall[1] ? 'down' : st.room[0] === 0 ? 'wall' : st.room[1] === 0 ? 'push' : 'd' + st.d; }
  watch(st, m) { if (m === '_') return; this.row = m === this.lastM ? this.row + 1 : 1; this.lastM = m; const h = this.seen[this.kind(st)] ||= {}; for (const k in h) h[k] *= .86; h[m] = (h[m] || 0) + 1; } // 古い癖は、だんだん忘れる
  pick(st) {
    const { A, B, M } = table(st); if (B.length < 2) return B[0]; const [, eq] = solve(M), vs = p => B.map((_, b) => -A.reduce((s, _, a) => s + M[a][b] * p[a], 0)); let w = eq.slice();
    if (this.style) { const t = soft(vs(A.map(() => 1 / A.length)), this.heat).map((v, i) => v * (this.taste[/[hxb]/.test(B[i]) ? B[i] : typeOf(st.w[1], B[i])] ?? .6)); const n = norm(t); w = w.map((v, i) => v * (1 - this.style) + n[i] * this.style); }
    const h = this.seen[this.kind(st)], n = h ? Object.values(h).reduce((a, b) => a + b, 0) : 0; if (this.read && n > 1.8) { const u = soft(vs(norm(A.map(a => (h[a] || 0) + .22))), .05), k = this.read * Math.min(1, n / 4); w = w.map((v, i) => v * (1 - k) + u[i] * k); }
    if (this.row > 2) { const a = A.indexOf(this.lastM), k = this.row_; if (a >= 0) { const u = soft(B.map((_, b) => -M[a][b]), .05); w = w.map((v, i) => v * (1 - k) + u[i] * k); } } // 同じ手が三度続いたら、だれでも読む
    if (this.slip) w = w.map((v, i) => v * (1 - this.slip) + this.slip * (B[i] === 'z' ? 2 : 1) / (B.length + (B.includes('z') ? 1 : 0)));
    return draw(B, w);
  }
}
