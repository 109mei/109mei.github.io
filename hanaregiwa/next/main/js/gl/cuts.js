// 割り込みと映像の塗り（TSL）：顔の帯・映像の幕・筆の払い・画面が斬れる絵。どれも画面ぜんぶに張った板に描く
// 画面の場所は q（上が正。縦が −1〜1、横は縦横の比だけ広い）にそろえる。screenUV は上が 0
import * as THREE from 'three';
import { Discard, Fn, abs, atan, clamp, cos, dot, exp, float, floor, fract, fwidth, length, max, min, mix, normalize, positionGeometry, pow, screenSize, screenUV, select, sign, sin, smoothstep, step, texture, userData, vec2, vec3, vec4 } from 'three/tsl';
import { mat, clip, world, AA as A, h21 as h, n21 as n } from '../tsl.js?v=1224113722';
import { stamp, over, behind } from './marks.js?v=1224113722';
const V4 = k => userData(k, 'vec4'), C3 = k => userData(k, 'color'), a = C3('a'), b = C3('b'), ink = C3('ink'), TAU = 6.2831853, W = vec3(1, .97, .92), inv = x => float(1).sub(x), at01 = x => clamp(x, 0, 1), pw = (x, k) => pow(max(x, 0), k);
const asp = screenSize.x.div(screenSize.y), Q = vec2(screenUV.x.sub(.5).mul(asp), float(.5).sub(screenUV.y)).mul(2), toUV = q => vec2(q.x.div(asp), q.y.negate()).mul(.5); // toUV=画面の場所のずれを、絵の読み場所のずれへ
const full = vec4(positionGeometry.xy, 0, 1), sheet = (frag, m = {}) => mat({ frag, vert: full, transparent: true, depthTest: false, depthWrite: false, ...m }), turn = (q, g) => vec2(q.x.mul(cos(g)).add(q.y.mul(sin(g))), q.y.mul(cos(g)).sub(q.x.mul(sin(g))));
/* ---------- 顔の帯 ---------- 筆でひと掃きした斜めの帯に、その時の顔（3D）を映す。最後は斬られて二つに割れる
   v=[真ん中の高さ, 帯の半分の太さ, 傾き, 顔の横の位置] k=[開き, 割れ, 左右(±1), 時間] m=[種, 目の光, 顔の左右, 寄り] e=[目の場所 x, y, 形(0筆の帯 1細く開く目の帯), 柄の番号] */
export const bandMat = ({ sh }, face) => sheet(Fn(() => {
  const v = V4('v'), k = V4('k'), m = V4('m'), e = V4('e'), sd = k.z, slit = e.z, nn = normalize(vec2(sd.mul(-.46), 1)), dd = vec2(nn.y, nn.x.negate()).mul(sd), c0 = vec2(0, v.x), g = k.y.mul(k.y).mul(2.6), w = nn.mul(k.y).mul(.16);
  const p1 = Q.sub(dd.mul(g)).sub(w), p2 = Q.add(dd.mul(g)).add(w), up = dot(p1.sub(c0), nn).greaterThanEqual(0), dn = dot(p2.sub(c0), nn).lessThanEqual(0), p = select(up, p1, p2).toVar(); // 割れた二つの半分。この画素がどちらの物かを先に決め、絵は一度だけ計算する
  const q = turn(p.sub(c0), v.z), H = v.y.mul(mix(1, k.x, slit)).max(.0001), y = q.y.div(H).toVar(), x = q.x.mul(sd).toVar(), yv = q.y.div(v.y), fib = n(vec2(m.x.add(3), y.mul(17))).mul(.6).add(n(vec2(m.x, y.mul(46))).mul(.4)); // fib=筆の毛のすじ
  const rough = n(vec2(x.mul(5).add(m.x), sign(y).mul(3))).mul(.035).add(n(vec2(x.mul(19), sign(y).mul(7).add(m.x))).mul(.05)).add(.02).mul(inv(slit)), edge = inv(abs(y)).sub(rough), tip = select(slit.greaterThan(.5), float(1), mix(asp.negate().sub(.7), asp.add(1.3), k.x).sub(x).sub(fib.sub(.5).mul(.62)).sub(abs(y).mul(.10))), al = A(edge).mul(A(tip)).mul(select(up.or(dn), 1, 0)).toVar();
  // 地：流れる線と、その人の柄。細い帯は、暗い地に細い線だけ
  const T = k.w, sp = x.sub(T.mul(2.6)), st = n(vec2(sp.mul(1.7), floor(y.mul(34)).add(m.x))).mul(.6).add(n(vec2(sp.mul(4.1), floor(y.mul(71)))).mul(.4)), tone = at01(y.mul(.30).add(.55).add(n(vec2(q.x.mul(1.2).add(m.x), y.mul(2))).sub(.5).mul(.7)));
  const gq = vec2(x.sub(T.mul(.55)), q.y).mul(3.1), row = floor(gq.y), cl = vec2(gq.x.add(row.mul(.5)), gq.y), id = floor(cl), f = fract(cl).sub(.5).mul(2.5), ro = h(id).mul(TAU), dm = stamp(sh, turn(f, ro.mul(.12).add(.4)), e.w, max(fwidth(gq.x), 1e-4).mul(2.5));
  let bg = mix(a, b, tone); bg = mix(bg, mix(bg, ink, .42), over(dm.x, max(fwidth(gq.x), 1e-4).mul(2.5)).mul(.75).mul(inv(slit))); bg = mix(bg, mix(b, W, .72), step(.70, st).mul(.85)); bg = mix(bg, ink, step(st, .235).mul(.8)); bg = mix(bg, mix(ink, a, step(.80, st).mul(.85).add(.10)), slit);
  // 顔と、その影
  const ax = x.sub(v.w).mul(sd), uv0 = vec2(ax.mul(m.z).div(v.y.mul(2)).div(m.w).div(2.6).add(.5), yv.mul(.5).div(m.w).add(.5)), inn = q => step(abs(q.x.sub(.5)), .5).mul(step(abs(q.y.sub(.5)), .5)), rd = q => texture(face, vec2(q.x, inv(q.y))).level(0), fc = rd(uv0).mul(inn(uv0)), us = uv0.add(vec2(sd.mul(m.z).mul(.018), .035)), s1 = rd(us).a.mul(inn(us)), fa = at01(fc.a);
  let c = mix(bg, ink, s1.mul(.78)); c = mix(c, fc.rgb.div(max(fa, .001)), fa);
  // 目の光：十字の細い光
  const ec = vec2(e.x.sub(.5).mul(5.2).mul(m.w).mul(v.y).mul(m.z).mul(sd).add(v.w), e.y.sub(.5).mul(2).mul(m.w).mul(v.y)).sub(vec2(x, q.y)).div(v.y), G = m.y, star = max(float(.014).div(abs(ec.y).add(.010)).sub(.10).sub(abs(ec.x).mul(.62).div(max(G, .05))), 0).add(max(float(.010).div(abs(ec.x).add(.008)).sub(.10).sub(abs(ec.y).mul(1.5).div(max(G, .05))), 0));
  c = mix(c, W, at01(star.mul(G).mul(1.6))); c = c.add(vec3(.9, .8, .6).mul(exp(dot(ec, ec).mul(-26))).mul(G).mul(.5));
  // ふち：内側に明るい線、外に墨。細い帯は、上下に二本ずつ
  const l1 = A(float(.012).sub(abs(abs(y).sub(.885)))).mul(step(.05, tip)), l2 = A(float(.030).sub(abs(abs(y).sub(.90)))), l3 = A(float(.012).sub(abs(abs(y).sub(.80)))); c = mix(c, W, mix(l1, l2, slit)); c = mix(c, b, l3.mul(slit)); c = mix(c, ink, A(mix(.055, .035, slit).sub(edge)));
  // 斬り口の光
  const cl2 = A(inv(k.y).mul(.02).sub(abs(dot(Q.sub(c0), nn)))).mul(step(.0001, k.y)).mul(step(k.y, .5)), alpha = max(al, cl2); Discard(alpha.lessThan(.004)); return vec4(mix(c, vec3(1), cl2), alpha);
})());
/* ---------- 映像の幕 ---------- 人のうしろに立てる。v=[時間, 種, 線の種類, 流れの向き(rad)] w=[柄の番号, 地紋の大きさ, 傾き, 回る速さ] x=[線の集まる所 x, y, 左右(±1), 明るさ] */
export const drapeMat = ({ sh }) => mat({ side: THREE.DoubleSide, depthWrite: false, vert: clip(world()), frag: Fn(() => {
  const v = V4('v'), w = V4('w'), x = V4('x'), T = v.x, K = floor(T.mul(14)), q = vec2(Q.x.mul(x.z), Q.y), d = vec2(cos(v.w), sin(v.w)), al = dot(q, d), ac = dot(q, vec2(d.y.negate(), d.x)), px = max(fwidth(q.y), 1e-4);
  // 地：二色を、毛のすじで分ける大きな筆の段
  const hair = n(vec2(al.mul(.9).sub(T.mul(2.2)), ac.mul(24).add(v.y))).mul(.6).add(n(vec2(al.mul(2.3).sub(T.mul(4)), ac.mul(61))).mul(.4)), lay = sin(ac.mul(2.4).add(al.mul(.5)).add(v.y)).mul(.55).add(hair.sub(.5).mul(.95)); let c = mix(b, mix(a, b, .45), A(lay.sub(.05))); c = mix(c, mix(a, ink, .30), A(lay.sub(.52)));
  // 地紋：その人の形が、向きをそろえて流れる
  const gq = vec2(al.sub(T.mul(.42)), ac).mul(w.y), row = floor(gq.y), cq = vec2(gq.x.add(row.mul(.5)), gq.y), id = floor(cq), sg = w.y.mul(2.5), f = turn(fract(cq).sub(.5).mul(2.5), w.z.add(T.mul(w.w)).add(h(id).sub(.5).mul(.5))), dm = stamp(sh, f, w.x, px.mul(sg)), on = over(dm.x, px.mul(sg)); c = mix(c, mix(c, ink, .34), on.mul(.85)); c = mix(c, mix(b, W, .55), over(dm.y, px.mul(sg)).mul(on).mul(.50));
  // 流れる線：人の立つ真ん中は空ける
  const straight = n(vec2(al.mul(.8).sub(T.mul(9)), floor(ac.mul(46)).add(v.y))), away = smoothstep(.30, .95, abs(ac)), l0 = A(straight.sub(.80).mul(.3)).mul(away);
  const c0 = q.sub(vec2(x.x.mul(x.z), x.y)), r = length(c0), an = atan(c0.y, c0.x).div(TAU), ray = sw => { const g = an.add(r.mul(sw)).mul(110), i = floor(g), r0 = h(vec2(i, K)).mul(.75).add(.62); return A(r.sub(r0).mul(.62).mul(h(vec2(i, K.add(3))).mul(.7).add(.3)).sub(abs(fract(g).sub(.5)))); }; // 集中線：外ほど太い穂
  const zig = abs(fract(al.mul(1.6).sub(T.mul(3))).sub(.5)), l3 = A(float(.014).sub(abs(fract(ac.mul(3.2).add(zig.mul(.55))).sub(.5).div(3.2)))).mul(step(.45, h(vec2(floor(ac.mul(3.2).add(zig.mul(.55))), K)))), ty = v.z, ln = select(ty.lessThan(.5), l0, select(ty.lessThan(1.5), ray(0), select(ty.lessThan(2.5), ray(.11), max(l3, l0.mul(.6)))));
  c = mix(c, W, ln.mul(.92)); const vg = length(q.mul(vec2(float(1).div(asp).mul(.92), .80))).add(hair.sub(.5).mul(.30)); c = mix(c, ink, A(vg.sub(1.02))); // 四隅は墨
  return vec4(c.mul(x.w), 1);
})() });
/* ---------- 筆の払い ---------- 場面の切り替え。払いが画面を覆い切ったところで、場面が替わる。v=[進み(0〜1。半分で覆い切る), 種, 左右(±1), 傾き] */
export const wipeMat = () => sheet(Fn(() => {
  const v = V4('v'), q = turn(Q, v.w), x = q.x.mul(v.z).div(asp.add(.45)), y = q.y, f1 = n(vec2(v.y, y.mul(8))).mul(.5).add(n(vec2(v.y.add(4), y.mul(29))).mul(.33)).add(n(vec2(x.mul(2.2), y.mul(63))).mul(.17)), f2 = n(vec2(v.y.add(9), y.mul(11))).mul(.55).add(n(vec2(x.mul(3), y.mul(47))).mul(.45));
  const hd = mix(-1.55, 1.75, at01(v.x.mul(2))), tl = mix(-1.75, 1.75, at01(v.x.mul(2).sub(1))), e1 = hd.sub(x).add(f1.sub(.5).mul(.85)), e2 = x.sub(tl).add(f2.sub(.5).mul(.95)), f = min(e1, e2), al = A(f); Discard(al.lessThan(.004));
  const st = n(vec2(x.mul(1.4).sub(v.x.mul(5)), y.mul(52).add(v.y))), base = mix(b, a, A(st.sub(.52))); let c = mix(base, ink, A(st.sub(.80))); c = mix(c, W, A(float(.10).sub(e1).add(f1.sub(.5).mul(.12)))); c = mix(ink, c, A(f.sub(.030))); return vec4(c, al);
})());
/* ---------- 画面が斬れる ---------- 決着の一太刀で、描き終えた画面そのものが斜めに割れてずれ、すぐ戻る。v=[経った秒, ずれの大きさ, 線の太さ, 色のずれ] w=[通る点 x, y, 向き cos, sin] */
export const gashMat = () => sheet(Fn(() => {
  const v = V4('v'), w = V4('w'), d = w.zw, nm = vec2(d.y.negate(), d.x), q = Q.sub(w.xy), s = dot(q, nm), l = dot(q, d), t = v.x, run = mix(-3.4, 3.4, smoothstep(0, .075, t)), cutd = step(l, run), off = v.y.mul(smoothstep(.055, .12, t)).mul(inv(smoothstep(.22, .46, t))), side = select(s.greaterThan(0), 1, -1);
  const mv = toUV(d.mul(side).mul(off)), ca = toUV(nm.mul(v.w).mul(off)), base = screenUV.sub(mv), pic = vec3(behind(base.add(ca)).r, behind(base).g, behind(base.sub(ca)).b);
  const jag = n(vec2(l.mul(9), 2)).sub(.5).mul(.010).add(n(vec2(l.mul(31), 5)).sub(.5).mul(.006)), wd = v.z.mul(smoothstep(.0, .05, t)).mul(inv(smoothstep(.10, .44, t))).mul(inv(abs(l).mul(.16))), g = wd.sub(abs(s.add(jag))), al = max(step(.0005, off), A(g)).mul(cutd); Discard(al.lessThan(.004));
  let c = mix(pic, ink, A(g.add(.016))); c = mix(c, a, A(g.add(.004))); c = mix(c, b, A(g.sub(wd.mul(.25)))); c = mix(c, W, A(g.sub(wd.mul(.52)))); return vec4(c, al);
})());
