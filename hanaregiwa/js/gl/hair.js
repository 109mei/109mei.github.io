// 髪の塗り（TSL）：二〜三段の塗り、毛の流れに沿って切れたつやの輪（二層）、毛の筋、毛先の色、房の境の線。使い方は ../head.js
// つやは、毛の流れ T と、目と光のまんなかの向き Hv が直角になる所に出る（髪の異方性の光。docs/face.md）。それを段にして、房の中の位置 u と房ごとの乱数で、縦の細い光の集まりに切る
import { Fn, abs, clamp, dot, float, floor, fract, fwidth, max, min, mix, normalize, pow, sin, smoothstep, step, vec3 } from 'three/tsl';
const F = x => float(x), ss = (a, b, x) => a < b ? smoothstep(a, b, x) : F(1).sub(smoothstep(b, a, x));
const h11 = Fn(([x]) => fract(sin(x.mul(12.9898)).mul(4375.5453)), { x: 'float', return: 'float' }); // x は整数で渡す（端数の誤差で、ざらつきになるため）
const cut = (d, w) => clamp(F(.5).add(d.div(max(w, 1e-4))), 0, 1); // d>0 で 1
/* C=人ごとの数（髪） U=色 q=(房の幅の中の位置 −1〜1（内がわは±1.25）, 根もと0→毛先1, 房ごとの乱数, つやの出し方) s=日なた1・影0 ao=すみの明るさ */
export const strands = (C, U) => Fn(([N, T, V, K, q, s, ao, lit, shd]) => {
  const u = clamp(q.x, -1, 1).toVar(), inn = smoothstep(1.02, 1.10, abs(q.x)).toVar(), v = q.y, r = floor(q.z.mul(255).add(.5)).toVar(), au = abs(u), fu = max(fwidth(q.x), 1e-4).toVar(), c = mix(shd, lit, s).toVar(), rr = h11(r.add(3)).toVar();
  if (C.tip) c.assign(mix(c, mix(vec3(...C.tip).mul(vec3(...C.tipS)), vec3(...C.tip), s), ss(C.tip0, 1.02, v.add(sin(u.mul(7).add(r)).mul(.04))).mul(C.tipA ?? 1))); // 毛先へ向かって色がかわる
  const deep = ss(.42, .30, ao.add(s.mul(.12))); c.assign(mix(c, vec3(...C.deep), deep.mul(.80))); // 奥の、もう一段深い影
  // 毛の筋：根もとから入って、途中で消える細い線。遠くでは消える
  const w = u.mul(C.fine * .5).add(rr.mul(9)).toVar(), id = floor(w).add(r.mul(7)).toVar(), h = h11(id), h2 = h11(id.add(31)).mul(.35).toVar(), k = abs(fract(w).sub(.5)), wd = F(.12).mul(ss(-.06, .10, v.sub(h2))).mul(ss(.72, .30, v.sub(h2))).mul(h.mul(.7).add(.45)).toVar(), fw = fu.mul(C.fine * .5).toVar(), ln = cut(wd.sub(k), fw).mul(step(.012, wd)).mul(step(h, .58)).mul(ss(.42, .16, fw)); c.assign(mix(c, c.mul(vec3(...C.line)), ln));
  // つやの輪：縦に細い光を並べて、上下のふちを毛の流れでぎざぎざに切る。二層目は下にずれた、細く弱い筋
  const Hv = normalize(V.add(normalize(K.add(vec3(0, .55, 0))).mul(1.15))), body = F(1).sub(pow(au, 4)).toVar(), hangs = step(q.w, -.5), x = mix(dot(normalize(T.add(N.mul(F(C.shift).add(rr.sub(.5).mul(.12))))), Hv), v.sub(C.low ?? .20).mul(1.9), hangs).toVar(), fx = max(fwidth(x), 1e-4).toVar(), on = step(.02, dot(N, V)).mul(ss(.28, .52, ao)).mul(clamp(abs(q.w), 0, 1)).toVar();
  const w1 = u.mul(C.cells).add(rr.mul(13)).toVar(), i1 = floor(w1).add(r.mul(5)).toVar(), k1 = abs(fract(w1).mul(2).sub(1)), a1 = h11(i1.add(11)), g1 = cut(max(F(C.ring * .34), F(C.ring).mul(a1.mul(1.05).add(.35)).mul(F(1).sub(pow(k1, 1.15)))).mul(body).sub(abs(x.add(h11(i1.add(71)).sub(.5).mul(C.ring * .75)))), fx).mul(on);
  const w2 = u.mul(C.cells * 1.9).add(rr.mul(29)).toVar(), i2 = floor(w2).add(r.mul(3)).toVar(), k2 = abs(fract(w2).mul(2).sub(1)), a2 = h11(i2.add(17)), g2 = cut(F(C.ring * 1.15).mul(a2.mul(1.5).add(.6)).mul(F(1).sub(pow(k2, .62))).mul(body).sub(abs(x.add(C.ring * 2.1).add(a2.sub(.5).mul(.14)))), fx).mul(step(.40, h11(i2.add(43)))).mul(ss(.5, .2, fu.mul(C.cells * 1.9))).mul(on);
  const glow = mix(F(C.dim), 1, s); c.assign(mix(c, mix(lit, U.uShine, .45), g2.mul(glow).mul(.80))); c.assign(mix(c, U.uShine, g1.mul(glow).mul(C.gloss)));
  // ふち：光が透けて明るい帯の外に、となりの房との境の線
  c.assign(mix(c, vec3(...C.thin), ss(.62, .90, au).mul(ss(.30, .70, v)).mul(s).mul(ss(.3, .55, ao)).mul(.50)));
  c.assign(mix(c, mix(vec3(...C.deep), U.uLine, .30), cut(au.sub(F(1).sub(max(F(C.edge), min(fu.mul(1.1), .13)))), fu).mul(ss(.02, .16, v)).mul(ss(.34, .20, fu)).mul(F(1).sub(inn)).mul(.80)));
  c.assign(mix(c, vec3(...C.deep), inn.mul(.75))); // 房の内がわは、いつも影
  return c;
}, { N: 'vec3', T: 'vec3', V: 'vec3', K: 'vec3', q: 'vec4', s: 'float', ao: 'float', lit: 'vec3', shd: 'vec3', return: 'vec3' });
