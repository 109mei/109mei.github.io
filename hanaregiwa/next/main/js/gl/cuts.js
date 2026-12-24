// 超必殺の幕の塗り（TSL）。画面ぜんぶより少し大きい板に描く
// 見立ては、闘技場の旗：風にはためく厚い布、金の縫い取り、裂けてほつれたふち、かがり火の火の粉
// 画面の場所は q（上が正。縦が −1〜1、横は縦横の比だけ広い）にそろえる。screenUV は上が 0
import * as THREE from 'three';
import { Discard, Fn, abs, atan, clamp, cos, dot, exp, float, floor, fract, fwidth, length, max, min, mix, normalize, positionGeometry, pow, screenSize, screenUV, select, sign, sin, smoothstep, step, texture, userData, vec2, vec3, vec4 } from 'three/tsl';
import { mat, clip, world, AA as A, h21 as h, n21 as n } from '../tsl.js?v=1224195349';
import { stamp, over, behind } from './marks.js?v=1224195349';
const V4 = k => userData(k, 'vec4'), C3 = k => userData(k, 'color'), a = C3('a'), b = C3('b'), ink = C3('ink'), TAU = 6.2831853, W = vec3(1, .97, .92), inv = x => float(1).sub(x), at01 = x => clamp(x, 0, 1), pw = (x, k) => pow(max(x, 0), k);
const asp = screenSize.x.div(screenSize.y), Q = vec2(screenUV.x.sub(.5).mul(asp), float(.5).sub(screenUV.y)).mul(2), toUV = q => vec2(q.x.div(asp), q.y.negate()).mul(.5); // toUV=画面の場所のずれを、絵の読み場所のずれへ
const full = vec4(positionGeometry.xy, 0, 1), sheet = (frag, m = {}) => mat({ frag, vert: full, transparent: true, depthTest: false, depthWrite: false, ...m }), turn = (q, g) => vec2(q.x.mul(cos(g)).add(q.y.mul(sin(g))), q.y.mul(cos(g)).sub(q.x.mul(sin(g))));
// 布のひだ：0 谷（影）〜 1 山（光）。w=ひだの細かさ T=時間
const fold = (x, y, T, w) => sin(x.mul(w).add(sin(y.mul(1.25).add(T.mul(2.2))).mul(.55)).add(T.mul(3.1))).mul(.40).add(sin(x.mul(w * 2.7).add(sin(y.mul(1.9).sub(T.mul(1.6))).mul(.45)).add(T.mul(4.7))).mul(.24)).add(.5), weave = (x, y) => n(vec2(x.mul(9), y.mul(210))).mul(.10).add(n(vec2(x.mul(230), y.mul(7))).mul(.10)).add(.90); // weave=織り目
// 金：暗い金 → 金 → 照り。k=光の当たり方（0〜1）
const gold = k => mix(mix(vec3(.30, .13, .02), vec3(1.0, .62, .17), smoothstep(.28, .40, k)), vec3(2.3, 1.75, .85), smoothstep(.74, .86, k));
// 火の粉：昇る小さな粒
const embers = (q, T, sc) => { const g = vec2(q.x.mul(sc).add(sin(q.y.mul(3).add(T)).mul(.4)), q.y.mul(sc).sub(T.mul(sc * .55))), i = floor(g), f = fract(g).sub(.5), h1 = h(i.mul(1.37).add(3.1)), h2 = h(i.add(7.3)), d = length(f.sub(vec2(h1.sub(.5), h2.sub(.5)).mul(.7)).mul(vec2(1.5, .8))); return smoothstep(.03, .13, d).oneMinus().mul(step(.86, h1)).mul(sin(T.mul(9).add(h2.mul(40))).mul(.3).add(.7)); };
/* ---------- 映像の幕 ---------- 人のうしろに立てる。v=[時間, 種, 線の種類, 流れの向き(rad)] w=[柄の番号, 地紋の大きさ, 傾き, 回る速さ] x=[線の集まる所 x, y, 左右(±1), 明るさ] */
export const drapeMat = ({ sh }) => mat({ side: THREE.DoubleSide, vert: clip(world()), frag: Fn(() => {
  const v = V4('v'), w = V4('w'), x = V4('x'), o = V4('o'), T = v.x, K = floor(T.mul(14)), q = vec2(Q.x.mul(x.z), Q.y), d = vec2(cos(v.w), sin(v.w)), al = dot(q, d), ac = dot(q, vec2(d.y.negate(), d.x)), px = max(fwidth(q.y), 1e-4);
  // 地：風をはらんだ大きな旗。ひだの山と谷で、三段に塗り分ける
  const fx1 = al.mul(.85).add(ac.mul(.35)), fo = fold(fx1.sub(T.mul(.7)), ac, T.mul(.7), 4.4).toVar(), hair = n(vec2(al.mul(.9).sub(T.mul(2.2)), ac.mul(24).add(v.y))).mul(.6).add(n(vec2(al.mul(2.3).sub(T.mul(4)), ac.mul(61))).mul(.4)).toVar(); let c = mix(mix(a, b, .34), b, A(fo.sub(.36).add(hair.sub(.5).mul(.10)))); c = mix(c, b.mul(1.22).add(.05), A(fo.sub(.80)).mul(.75)); c = mix(c, a.mul(.72), A(float(.14).sub(fo))); c = c.mul(weave(q.x, q.y));
  // 縫い取り：その人の形を、金の糸で。向きをそろえて流れる
  const gq = vec2(al.sub(T.mul(.42)), ac).mul(w.y), row = floor(gq.y), cq = vec2(gq.x.add(row.mul(.5)), gq.y), id = floor(cq), sg = w.y.mul(2.5), f = turn(fract(cq).sub(.5).mul(2.5), w.z.add(T.mul(w.w)).add(h(id).sub(.5).mul(.5))), dm = stamp(sh, f, w.x, px.mul(sg)).toVar(), on = over(dm.x, px.mul(sg)).toVar(), stitch = step(.30, fract(f.x.add(f.y).mul(9))); c = mix(c, gold(fo.mul(.78).add(.14)).mul(mix(.80, 1, stitch)), on.mul(.86)); c = mix(c, mix(a, ink, .5), over(dm.y, px.mul(sg)).mul(on).mul(.55));
  // 流れる線：人の立つ真ん中は空ける
  const straight = n(vec2(al.mul(.8).sub(T.mul(9)), floor(ac.mul(46)).add(v.y))), away = smoothstep(.30, .95, abs(ac)), l0 = A(straight.sub(.80).mul(.3)).mul(away);
  const c0 = q.sub(vec2(x.x.mul(x.z), x.y)), r = length(c0), an = atan(c0.y, c0.x).div(TAU), ray = sw => { const g = an.add(r.mul(sw)).mul(110), i = floor(g), r0 = h(vec2(i, K)).mul(.75).add(.62); return A(r.sub(r0).mul(.62).mul(h(vec2(i, K.add(3))).mul(.7).add(.3)).sub(abs(fract(g).sub(.5)))); }; // 集中線：外ほど太い穂
  const zig = abs(fract(al.mul(1.6).sub(T.mul(3))).sub(.5)), l3 = A(float(.014).sub(abs(fract(ac.mul(3.2).add(zig.mul(.55))).sub(.5).div(3.2)))).mul(step(.45, h(vec2(floor(ac.mul(3.2).add(zig.mul(.55))), K)))), ty = v.z, ln = select(ty.lessThan(.5), l0, select(ty.lessThan(1.5), ray(0), select(ty.lessThan(2.5), ray(.11), max(l3, l0.mul(.6)))));
  c = mix(c, W, ln.mul(.80));
  // 裂けたふち：ほつれた糸の向こうに、日の落ちた空と、かがり火の照り返し
  const ed = max(abs(q.x).div(asp).mul(1.02), abs(q.y).mul(.93)).toVar(), th = n(vec2(q.x.add(q.y).mul(3.1), v.y)).mul(.16).add(n(vec2(q.x.sub(q.y).mul(11), v.y.add(T.mul(1.3)))).mul(.07)).add(hair.mul(.10)).toVar(), out1 = ed.add(th).sub(1.06).toVar(), sky = mix(vec3(.030, .018, .060), vec3(.62, .20, .045), smoothstep(.2, 1.1, q.y.negate()).mul(.75)).toVar();
  c = mix(c, gold(fo.mul(.7).add(.25)), A(float(.016).sub(abs(out1.add(.085))))); c = mix(c, ink, A(out1.add(.030))); c = mix(c, sky, A(out1)); c = c.add(vec3(2.6, .95, .18).mul(embers(q, T, 6).add(embers(q.add(3.7), T.mul(1.3), 11).mul(.7))));
  // 広がる・しまう：技を出した人の後ろから、裂けたふちのまま走る。先のふちに、金の縫い目
  const xx = Q.x.mul(o.z), rag = n(vec2(v.y, q.y.mul(6))).sub(.5).mul(.55).add(n(vec2(v.y.add(4), q.y.mul(23))).sub(.5).mul(.24)), far = asp.add(.7), e1 = mix(far.negate(), far, o.x).sub(xx).add(rag).toVar(), e2 = xx.sub(mix(far.negate(), far, o.y)).add(rag.mul(1.2)).toVar(), in_ = min(e1, e2).toVar(); Discard(in_.lessThan(0)); c = mix(c, gold(fo.mul(.7).add(.25)), max(A(float(.030).sub(abs(e1.sub(.16)))), A(float(.010).sub(abs(e1.sub(.24)))))); c = mix(ink, c, A(in_.sub(.026)));
  return vec4(c.mul(x.w), 1);
})() });
