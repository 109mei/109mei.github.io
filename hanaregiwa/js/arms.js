// 武器の諸元。長さは m、重さは kg。原点は鍔（長柄は前の手のすぐ上）で、刃先の向きを正とする
// tight=ふところでの遅れ [いちばん詰まったときの秒, 遅れ始める間合い, そこから詰まりきるまで]。長い武器ほど、近いと振りにくい
// R・L=手を置く場所 m=重さ com=重心 I=重心まわりの回りにくさ grd=弾き返しやすさ（長い柄は受け止めるのは得意だが、弾き返すには取り回しが利かない）
// 重さと持ち方から、振りの速さ・当たり負けのしにくさ・立て直しの早さが決まる（数字を直に書かない）
import { p2_, pow_ } from './dm.js';
const ARM = 3.2, { abs, sqrt } = Math; // 腕二本ぶんの、手先で感じる重さ
const make = o => {
  const yh = (o.R + o.L) / 2, h = abs(o.R - o.L) / 2, M = o.m + ARM, c = (o.m * o.com + ARM * yh) / M, I = o.I + o.m * p2_(o.com - c) + ARM * (p2_(yh - c) + h * h * .6) + .02; // 腕と武器をひとつの棒とみなしたときの、重さ・重心・回りにくさ
  const tq = 22 * (o.might || 1) * pow_(h / .0735, o.pole ? .95 : .92); // 両手の間が広いほど、ひねる力は強い
  return { lo: o.pole ? Math.min(o.R, o.L) + .06 : 0, edge: o.pole ? o.len - o.blade : .24, blade: o.len, ...o, M, c, Ic: I, tq, wr: sqrt(tq * 1.25 / I), we: sqrt(900 / M) };
};
const A = { kata: make({ name: '打刀', skill: 'kaeshi', len: .715, butt: -.262, R: -.058, L: -.205, m: 1.15, com: .10, I: .060 }),
  odachi: make({ name: '大太刀', skill: 'otoshi', len: .95, butt: -.355, tight: [.10, 1.62, .40], R: -.060, L: -.290, m: 1.95, com: .17, I: .165, might: 1.58 }),
  // 長柄。左手と左足が前（mir）。刃（blade）より手前は木の柄なので斬れないが、両手の間でも刀を受けられる（lo）
  yari: make({ name: '槍', skill: 'nidan', pole: true, mir: true, len: 1.35, tight: [.16, 1.90, .50], butt: -.80, L: -.06, R: -.58, blade: .28, m: 1.75, com: .26, I: .62, might: 1.64, grd: .58 }),
  nagi: make({ name: '薙刀', skill: 'suso', pole: true, mir: true, back: true, len: 1.25, tight: [.07, 1.80, .50], butt: -.85, L: -.06, R: -.56, blade: .46, m: 1.95, com: .26, I: .72, might: 2.18, grd: .62 }) };
for (const k in A) { const a = A[k], b = A.kata; a.id = k; a.ex = a.len - b.len; a.slow = sqrt((a.Ic / a.tq) / (b.Ic / b.tq)); a.bs = sqrt(a.M / b.M); } // 振りにかかる時間（打刀を 1 とする）
export const ARMS = A;
