// 体から先に設計した動き（tracks.js）を、一合の中で使う部品。画面のことは知らない（使うのは、表と足し算・掛け算だけ）
import { KEYS, K } from './keys.js?v=12250133';
import { TRACKS, HZ } from './tracks.js?v=12250133';
const N = KEYS.length, { min, max, abs, floor } = Math, clamp = (x, a, b) => min(b, max(a, x)), ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u), wrap = a => ((a % 360) + 540) % 360 - 180;
const TURN = ['kp', 'kw', 'kt', 'kr', 'nw', 'hw'].map(k => K[k]), FW = ['fLw', 'fRw'].map(k => K[k]), FX = ['rx', 'fLx', 'fRx'].map(k => K[k]), FZ = ['rz', 'fLz', 'fRz'].map(k => K[k]), HARD = ['fk', 'gr', 'lo'].map(k => K[k]), open = {};
const HL = ['lx', 'ly', 'lz', 'lp', 'lw', 'lt', 'lr', 'lo'].map(k => K[k]).filter(j => j !== undefined), HR = ['qx', 'qy', 'qz', 'qo'].map(k => K[k]).filter(j => j !== undefined), RIG = KEYS.map((k, j) => /^(b[LR][xyz]|h[LR][pg]|wL.)$/.test(k) ? j : -1).filter(j => j >= 0); // RIG=ひじや手首の向き。いつもの姿勢には入っていないので、差を引きずらない
// 差分で書いた数の列を、コマごとの姿勢にもどす
const read = (q, s) => { const L = []; for (const m of s.match(/z\d+|-?\d+/g)) if (m[0] === 'z') for (let i = +m.slice(1); i > 0; i--) L.push(0); else L.push(+m); const C = q.keys.split(' ').map(k => [K[k.replace('*', '')], k.endsWith('*') ? .05 : .00025]), n = C.length, v = C.map(() => 0), F = []; for (let i = 0; i < q.n; i++) { const p = new Float64Array(N); for (let j = 0; j < n; j++) p[C[j][0]] = (v[j] += L[i * n + j]) * C[j][1]; F.push(p); } return F; };
export const track = (w, id) => { const q = TRACKS[w]?.[id]; return q ? open[w + id] ||= { ...q, F: q.a.map(s => read(q, s)), end: (q.n - 1) / HZ } : null; };
// 動き tk の、u 秒の姿勢。X=体の進む長さ（m）。2つの動きを、X に合わせて混ぜる。足りない分は、足りないまま返す（呼ぶ側が、走り込みで足す）
export const LEN = (tk, X) => { const [a, b] = tk.X; return clamp((X - a) / (b - a), -.12, 1.25); };
const at = (tk, u, w, out) => { const x = clamp(u * HZ, 0, tk.n - 1), i = min(tk.n - 2, floor(x)), f = x - i, [A, B] = tk.F, a0 = A[i], a1 = A[i + 1], b0 = B[i], b1 = B[i + 1]; for (let j = 0; j < N; j++) { const a = a0[j] + (a1[j] - a0[j]) * f, b = b0[j] + (b1[j] - b0[j]) * f; out[j] = a + (b - a) * w; } for (const k of ['fLy', 'fRy']) out[K[k]] = max(0, out[K[k]]); return out; };
// 時刻 t（始まりからの秒）→ 設計した動きの中の時刻。当たる時刻 th に合わせて、ためまでを縮め、斬る一瞬は、設計した速さのまま使う
export const clock = (tk, th) => { const h = tk.hit; if (!h) return t => t; const S = min(.135, th * .36), u0 = h - S, A = th - S, hold = .42, a = A * .73; return t => t >= A ? h + (t - th) : t <= a ? hold * (t / a) * (1.5 - .5 * (t / a) * (t / a)) : (q => hold + (u0 - hold) * q * q)((t - a) / (A - a)); };
// 始まり：p=いまの姿勢（世界） o=[x,z] 体の芯 s=向き（1 右 -1 左） yaw=体の向き
export function start(tk, p, x, yaw, w, th) { const q = { tk, w, x, z: p[K.rz], yaw, s: yaw ? -1 : 1, T: clock(tk, th), d: null }, a = form(q, 0, new Float64Array(N)), d = new Float64Array(N); for (let j = 0; j < N; j++) d[j] = p[j] - a[j]; for (const j of [...TURN, ...FW, K.ry]) d[j] = wrap(d[j]); for (const j of [...HARD, ...RIG, ...(p[K.gl] > .5 ? HL : []), ...(p[K.gr] > .5 ? HR : [])]) d[j] = 0; q.d = d; return q; }
export function form(q, t, out) {
  at(q.tk, q.T(t), q.w, out); const s = q.s; if (s < 0) { for (const j of FX) out[j] = -out[j]; for (const j of FZ) out[j] = -out[j]; for (const j of FW) out[j] += q.yaw; } for (const j of FX) out[j] += q.x; for (const j of FZ) out[j] += q.z; out[K.ry] = q.yaw;
  if (q.d) { const k = 1 - ease(t / .13); if (k > 0) for (let j = 0; j < N; j++) out[j] += q.d[j] * k; } return out;
}
// この姿勢から始めてよいか：構えに近い時だけ（大きく離れた姿勢からは、いつものつなぎ方にまかせる）
export function ready(tk, p, yaw) { const a = tk.F[0][0]; return abs(wrap(p[K.ry] - yaw)) < 20 && abs(p[K.hy] - a[K.hy]) < .09 && abs(p[K.kx] - a[K.kx]) < .16 && abs(p[K.ky] - a[K.ky]) < .16 && abs(p[K.kz] - a[K.kz]) < .16 && abs(wrap(p[K.kp] - a[K.kp])) < 35 && abs(wrap(p[K.hw] - a[K.hw])) < 30 && !(abs(p[K.wx]) + abs(p[K.wy]) + abs(p[K.wz]) > .15); }
