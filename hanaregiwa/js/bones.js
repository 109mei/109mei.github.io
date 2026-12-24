// 骨の可動域。首・背中・腰は、人の体が曲がる範囲の手前から、やわらかく止まる。腰と足の向きが離れすぎたら、つま先を軸に足が回ってついていく
// 目安（立って動くときに無理なく曲がる範囲。度）：首 ひねり62 前42 後ろ44 横32／背中 ひねり38 前68 後ろ24 横26／腰の傾き26／腰と足の向き56／足首 すねの前倒れ33（こえたら、かかとが上がる）
import { K } from './keys.js?v=12250136';
export const ROM = { nw: [-62, 62], np: [-44, 42], nr: [-32, 32], sw: [-38, 38], sp: [-24, 68], sr: [-26, 26], hr: [-26, 26] }, FOOT = 56, ANKLE = 33;
const L = Object.entries(ROM).map(([k, [a, b]]) => [K[k], a, b]), { abs, tanh } = Math, wrap = a => ((a + 180) % 360 + 360) % 360 - 180;
export const soft = (v, m, k = .30) => { const a = abs(v), s = m * (1 - k); return a <= s ? v : (v < 0 ? -1 : 1) * (s + m * k * tanh((a - s) / (m * k))); }; // m の手前からゆるやかに曲がり、m をこえない
export function bones(p) {
  if (p[K.fk] > .5) return p; // 体から先に決めた姿勢は、作るときに限りを守ってある
  if (p[K.jRx] || p[K.jRy] || p[K.jRz] || p[K.jLx]) return p; // 倒れるときは、物理のほうに関節の限りがある（fall.js）
  for (const [j, a, b] of L) p[j] = p[j] < 0 ? soft(p[j], -a) : soft(p[j], b);
  const h = p[K.ry] + p[K.hw]; for (const f of [K.fLw, K.fRw]) { const d = wrap(p[f] - h), e = soft(d, FOOT, .18); if (abs(e - d) > .01) p[f] = h + e; }
  return p;
}
