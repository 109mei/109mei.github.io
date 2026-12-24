// 効果の塗り（TSL）。板の上の場所 u（−1〜1）から、計算だけで形を描く
// ・物ごとに変わる値（進み・色・形の数）は、mesh.userData の箱から読む。だから同じ形なら塗りは1枚で足り、起動も軽い
// ・色は 白 → 明るい色 b → 本体の色 a → 墨 の平たい四段。ふちは一画素だけなめらか
// ・書きかえる変数を使わず、式だけでつなぐ（TSL は、使った所で計算されるため。途中で書きかえると、思わぬ値になる）
import * as THREE from 'three';
import { Discard, Fn, abs, atan, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, cross, dot, exp, float, floor, fract, fwidth, length, log, log2, max, min, mix, mod, normalize, positionGeometry, pow, screenUV, select, sign, sin, smoothstep, sqrt, step, texture, uniformArray, userData, uv, varyingProperty, vec2, vec3, vec4, viewportTexture } from 'three/tsl';
import { mat, clip, world, worldN, AA as A, h21 as h, n21 as n } from '../tsl.js?v=1224113722';
import { shared } from '../shared.js?v=1224113722';
import { COLS, ROWS, CELL, UNIT, SPREAD, KINDS } from '../motif.js?v=1224113722';
// 描きかけの画面の写し（うしろの絵をゆがませるため）。ひとつを使い回すので、写し取るのは、1回の描画に1度だけ
const VIEW = viewportTexture(); export const behind = uv => VIEW.sample(uv).rgb;
const TAU = 6.2831853, W = vec3(1, .995, .97), V4 = k => userData(k, 'vec4'), C3 = k => userData(k, 'color');
// p=[進み t(0〜1), ばらつきの種 s, 濃さ, 板の縦横の比] o・o2・o3=形ごとの数 a・b・ink=色 fr=1なら、体より手前に描く
const p = V4('p'), t = p.x, s = p.y, al = p.z, asp = p.w, o = V4('o'), o2 = V4('o2'), o3 = V4('o3'), a = C3('a'), b = C3('b'), ink = C3('ink'), fr = userData('fr', 'float');
const u = uv().mul(2).sub(1), inv = x => float(1).sub(x), pw = (x, k) => pow(max(x, 0), k), sq = x => x.mul(x), at01 = x => clamp(x, 0, 1);
const out = (c, k) => { const q = k.mul(al).toVar(); Discard(q.lessThan(.01)); return vec4(c, q); };
const inkOff = c => mix(c, shared.uInk, shared.uImp); // 白黒の一枚絵の間は、影と同じ墨にする
// 手前に描く物は、奥行きを、いちばん手前にする（材質を分けずにすむ）
const place = Fn(() => { const q = clip(world()); return vec4(q.xy, mix(q.z, 0, fr), q.w); })();
export const plane = (frag, m = {}) => mat({ frag, vert: place, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...m });
/* ---------- 形の絵 ---------- 並んだ絵から、k 番目の形の「ふちまでの距離」を読む（形の半分の大きさを1とする）。px=画面の1画素が、形のどれだけか */
export const stamp = (sh, q, k, px) => { const c = vec2(mod(k, COLS), floor(k.div(COLS))), g = c.add(.5).add(q.mul(UNIT / CELL)).div(vec2(COLS, ROWS)), d = texture(sh, g).level(log2(max(px.mul(UNIT), 1))).rg.sub(.5).mul(2 * SPREAD / UNIT); return select(max(abs(q.x), abs(q.y)).greaterThan(1.22), vec2(-1, -1), d); };
export const over = (x, px) => clamp(x.div(px).add(.5), 0, 1);
// 穂：まわりに N 本。長さも太さも向きもそろわない
const ray = (q0, N, sd, lo) => { const q = q0.mul(N); let m = float(-1); for (const j of [-1, 0, 1]) { const c = floor(q).add(j), i = mod(c, N), l = pw(h(vec2(i, sd)), 1.6).mul(1 - lo).add(lo), w = h(vec2(i, sd.add(7))).mul(.42).add(.34), x = abs(q.sub(c).sub(.5).sub(h(vec2(i, sd.add(3))).sub(.5).mul(.7))).div(w); m = max(m, l.mul(inv(x))); } return m; };
/* ---------- 当たりの形 ---------- n=使い回す数。tex={ sh 形の絵, ed ふちの形, br 筆の毛 } */
export const MARKS = ({ sh, ed, br }) => ({
  // 閃光：長さも間もそろわない穂。向き(+x)へ長くのびる。中はすぐに抜けて、当たった所が見える。o=[前へののび, 穂の数, 中の抜ける早さ, 白の広さ]
  burst: { n: 8, frag: Fn(() => {
    const r = length(u), an = atan(u.y, u.x), q = fract(an.div(TAU).add(1)), sd = floor(s), dir = o.x.mul(cos(an).mul(.34).add(cos(an.mul(2)).mul(.42)).sub(.10)).add(1).mul(smoothstep(0, .10, t).mul(.38).add(.62)), big = ray(q, o.y, sd, .30), sm = ray(q, floor(o.y.mul(2.3)), sd.add(11), .10).mul(.62), m = max(big, sm).mul(dir).mul(inv(t.mul(.30)));
    const T = t.mul(o.z), hol = smoothstep(.10, 1, T).mul(max(big.mul(dir), 0).mul(.92).add(.16)), f = min(m.sub(r), select(T.greaterThan(.12), r.sub(hol).mul(.9), 1)), wd = o.w.mul(inv(smoothstep(0, .8, t)));
    let c = mix(a, b, A(f.sub(r.add(.4).mul(.05)))); c = mix(c, W, A(wd.mul(.40).sub(r.mul(float(1.25).sub(m.mul(.8)))))); return out(mix(ink, c, A(f.sub(.014))), A(f));
  })() },
  // 筆の輪：ひと息に回した輪。描き始めは太く、終わりはかすれて、つながらない。o=[太さ, 毛の細かさ, 回り始め, 残る割合]
  ring: { n: 7, frag: Fn(() => {
    const r = length(u), an = fract(atan(u.y, u.x).div(TAU).add(o.z)), na = inv(an), eo = inv(pw(inv(t), 3.2)), rr = mix(.20, .84, eo).mul(inv(na.mul(na).mul(.10))), wd = o.x.mul(pw(an, .55)).mul(float(1.25).sub(an.mul(.45))).mul(pw(inv(t), .75)).add(.004), e = r.sub(rr).div(wd), k = texture(br, vec2(an.mul(.94).add(.06), e.mul(.5).add(.5).mul(o.y).add(s.mul(.13)))).rg;
    const f = min(min(inv(abs(e)).mul(wd), k.r.add(e.mul(.16)).sub(.10).sub(t.mul(o.w)).mul(.18)), na.mul(r).mul(3)), w = float(.5).sub(e.mul(.5)).add(k.g.sub(.5).mul(.5));
    let c = mix(a, b, A(float(.58).sub(w))); c = mix(c, W, A(float(.26).sub(w))); return out(mix(ink, c, A(f.sub(.008))), A(f));
  })() },
  // 斬り跡：筆のひと払い。頭は丸く太く、尾は細く長い。刃が抜けると、内側からかすれて切れる。o=[反り, 太さ, 毛の細かさ, 墨の影]
  slash: { n: 10, frag: Fn(() => {
    const x = u.x, S = x.add(1).mul(.5), pr = pw(at01(S.mul(1.04)), .74).mul(pw(at01(inv(S).mul(3.4)), .60)), th = max(o.y.mul(pr).mul(smoothstep(0, .14, t).mul(.55).add(.45)).mul(inv(smoothstep(.35, 1, t).mul(.35))), .001), yc = o.x.mul(inv(x.mul(x)).sub(.62)), y = u.y.mul(asp).sub(yc).div(th), run = t.mul(1.2 / .17).sub(S).mul(1.2), age = at01(t.sub(.13).sub(S.mul(.16)).div(.80));
    const k = texture(br, vec2(mix(.14, 1, S), y.mul(.5).add(.5).mul(o.z).add(s.mul(.17)))).rg, L = k.r.mul(1.05).add(y.mul(.20)).add(.06), f = min(min(inv(abs(y)).mul(th), run), L.sub(age.mul(1.30)).mul(.16)), w = inv(y).mul(.5).add(k.g.sub(.5).mul(.34));
    let c = mix(a, b, A(float(.50).sub(w))); c = mix(c, W, A(inv(age.mul(.5)).mul(.25).sub(w))); c = mix(c, mix(a, ink, .72), A(w.sub(.88))); return out(mix(mix(ink, c, A(f.sub(.010))), ink, o.w), A(f));
  })() },
  // 光の筋：両はしの尖った、細い線。o=[太さ, 先頭の偏り, 走る早さ]
  line: { n: 8, frag: Fn(() => {
    const hd = min(1, t.mul(o.z)), x = u.x, L = mix(.25, 1, inv(pw(inv(hd), 2))), q = at01(inv(abs(x.sub(o.y.mul(inv(abs(x))))).div(L))), w = o.x.mul(pw(q, .75)).mul(pw(inv(t), 1.5)), y = abs(u.y.mul(asp)), f = min(w.sub(y), L.sub(abs(x)).mul(.3));
    let c = mix(a, b, A(w.mul(.72).sub(y))); c = mix(c, W, A(w.mul(.42).sub(y))); return out(mix(ink, c, A(f.sub(.004))), A(f));
  })() },
  // 地割れ：放射にのびる裂け目と、めくれた舗装。はじめ、裂け目の底が光る。o=[片側だけ(±1。0なら全部), 裂け目の数, 光の残り]
  crack: { n: 5, frag: Fn(() => {
    const r = length(u), an = atan(u.y, u.x).div(TAU).add(.5), g = inv(pw(inv(at01(t.div(.05))), 3)), N = o.y, q = vec2(log(r.add(.07)).mul(3.1), an.mul(N).add(n(u.mul(5).add(s)).sub(.5).mul(.55))), ip = floor(q); let F1 = float(9), F2 = float(9), id = float(0);
    for (const y of [-1, 0, 1]) for (const x of [-1, 0, 1]) { const c = ip.add(vec2(x, y)), cw = vec2(c.x, mod(c.y, N)), j = vec2(h(cw.add(s)), h(cw.add(s).add(9))), d = c.add(.5).add(j.sub(.5).mul(.78)).sub(q).mul(vec2(1, .9)), e = dot(d, d).toVar(), near = e.lessThan(F1); const G1 = min(F1, e).toVar(), G2 = select(near, F1, min(F2, e)).toVar(), I = select(near, h(cw.add(s).add(4)), id).toVar(); F1 = G1; F2 = G2; id = I; }
    const gap = sqrt(F2).sub(sqrt(F1)), R1 = h(vec2(floor(an.mul(N).mul(1.3)), s)).mul(.50).add(.50).mul(g), fall = inv(smoothstep(R1.mul(.35), max(R1, .001), r)), die = smoothstep(.72, 1, t), w = fall.mul(.17).add(.05).mul(fall).mul(inv(die)), f = w.sub(gap), slab = step(.42, id).mul(fall).mul(inv(die)).mul(step(r, R1.mul(.8)));
    const lit = A(w.mul(.55).sub(gap)).mul(inv(smoothstep(0, max(o.z, .001), t))), k = max(A(f), slab.mul(.42)).mul(step(r, 1)).mul(step(0, o.x.mul(u.x))); return out(mix(mix(b, ink, .55), mix(ink, mix(a, W, .25), lit), A(f)), k);
  })() },
  // 地面に残る傷：刃や力の通った溝。底が白く焼けて、ふちから冷えていき、最後はちぎれて消える。o=[太さ, ふちの荒さ, 冷める早さ, 反り]
  scar: { n: 5, frag: Fn(() => {
    const x = u.x, S = x.add(1).mul(.5), yc = o.w.mul(inv(x.mul(x))), g1 = n(vec2(x.mul(7).add(s), u.y.mul(3))), g2 = n(vec2(x.mul(26).sub(s), u.y.mul(11).add(s))), y = u.y.mul(asp).sub(yc).add(g1.sub(.5).mul(o.x).mul(.7)), pr = pw(at01(S.mul(1.9)), .55).mul(pw(at01(inv(S).mul(1.5)), .85)).mul(smoothstep(0, .06, t.mul(1.4).sub(S.mul(.05)))), w = max(o.x.mul(pr), .0005), d = inv(abs(y).div(w)), gr = g1.mul(.45).add(g2.mul(.55));
    const f = d.add(gr.sub(.55).mul(o.y)).sub(smoothstep(.70, 1, t).mul(gr.mul(1.5).add(.35))), hot = inv(t.mul(o.z)).add(gr.sub(.5).mul(.55)).sub(inv(d).mul(.55)); // hot=まだ焼けている度合い
    let c = mix(ink, a, A(hot.sub(.10))); c = mix(c, b, A(hot.sub(.38))); c = mix(c, W, A(hot.sub(.66))); return out(c, A(f).mul(.92));
  })() },
  // ためる：まわりから、力が一点へ集まる。o=[集まる深さ, 筋の数]
  gather: { n: 3, frag: Fn(() => {
    const r = length(u), an = atan(u.y, u.x).div(TAU).add(.5), N = o.y, q = an.mul(N), i = floor(q), h1 = h(vec2(i, s)), h2 = h(vec2(i, s.add(5))), ph = at01(t.mul(1.5).sub(h1.mul(.5))), R1 = mix(1, o.x, ph.mul(ph)), ln = sin(ph.mul(3.1416)).mul(.34).mul(h2.mul(.5).add(.5)), da = abs(fract(q).sub(.5).div(N).mul(TAU).mul(r));
    let f = min(h2.mul(.018).add(.020).mul(at01(r.sub(R1).div(max(ln, .01)))).sub(da), min(r.sub(R1), R1.add(ln).sub(r))), c = select(h2.greaterThan(.5), W, b); const li = smoothstep(0, .2, t).mul(inv(smoothstep(.7, 1, t)));
    for (const z of [0, 1]) { const rr = mix(.92, .42, inv(pw(inv(t), 2))).mul(1 - .22 * z), qq = fract(an.mul(1 + z).add(t.mul(z ? -1.1 : .8)).add(z * .3).add(s)), d = min(li.mul(qq).mul(.030 * (1 - .3 * z)).sub(abs(r.sub(rr))), float(.60).sub(qq).mul(r)), on = d.greaterThan(f); c = select(on, z ? b : a, c); f = max(f, d); }
    return out(mix(ink, c, A(f.sub(.005))), A(f));
  })() },
  // 紋：その人の柄が、輪になって開く。立てれば背の光、寝かせれば足もとの輪。o=[数,半径,大きさ,向き] o2=[線の太さ,凹凸,繰り返し,柄] o3=[回る速さ, 内の輪, 残す割合]
  crest: { n: 7, frag: Fn(() => {
    const r = length(u), px = max(fwidth(u.x), 1e-5), eo = inv(pw(inv(min(1, t.mul(2.4))), 3)), go = smoothstep(o3.z, 1, t), R1 = o.y.mul(eo.mul(.58).add(.42)).mul(go.mul(.10).add(1)), S = max(o.z.mul(smoothstep(0, .16, t)).mul(inv(go)), .001), an = atan(u.y, u.x).div(TAU), sp = o3.x.mul(t).mul(.16).add(s), i0 = floor(an.sub(sp).mul(o.x).add(.5)), cr = cos(o.w), sr = sin(o.w); let D = vec2(-1, -1);
    for (const j of [-1, 0, 1]) { const g = i0.add(j).div(o.x).add(sp).mul(TAU), e = vec2(cos(g), sin(g)), q = vec2(dot(u, vec2(e.y, e.x.negate())), dot(u, e).sub(R1)).div(S), d = stamp(sh, vec2(q.x.mul(cr).add(q.y.mul(sr)), q.y.mul(cr).sub(q.x.mul(sr))), o2.w, px.div(S)).mul(S).toVar(); D = select(d.x.greaterThan(D.x), d, D); }
    const e = texture(ed, vec2(an.sub(sp.mul(.7)).mul(o2.z), o2.w.add(.5).div(KINDS))).level(0).r, lw = o2.x.mul(inv(go)).mul(smoothstep(0, .1, t)), RL = R1.mul(select(o.y.greaterThan(.6), .82, 1.42)), l1 = select(o2.x.greaterThan(0), min(r.sub(RL).add(lw), RL.add(lw).add(o2.y.mul(e).mul(eo).mul(inv(go))).sub(r)), -1), f2 = select(o3.y.greaterThan(.5), max(l1, lw.mul(.55).sub(abs(r.sub(RL.mul(.66))))), l1), f = max(D.x, f2);
    let c = select(D.x.greaterThan(f2), mix(a, b, over(D.x.sub(S.mul(.10)), px)), mix(a, b, .35)); c = mix(c, W, over(D.y, px).mul(step(f2, D.x))); return out(mix(ink, c, over(f.sub(max(px.mul(1.2), .010)), px)), over(f, px));
  })() },
  // 抜ける：当たった向き(+x)へ、扇に飛び出す穂。o=[扇の半分の角, 穂の数]
  fan: { n: 5, frag: Fn(() => {
    const q0 = vec2(u.x.add(1).mul(.5), u.y.mul(.5)), r = length(q0), an = atan(q0.y, q0.x).div(o.x), N = o.y, q = an.mul(.5).add(.5).mul(N), i = floor(q), h1 = h(vec2(i, s)), h2 = h(vec2(i, s.add(3))), eo = inv(pw(inv(t), 2.6)), mid = inv(abs(an).mul(.55)), R2 = eo.mul(h1.mul(.58).add(.42)).mul(mid), R0 = smoothstep(.12, 1, t).mul(h1.mul(.72).add(.30)).mul(mid), x = at01(r.sub(R0).div(max(R2.sub(R0), .001))), da = abs(fract(q).sub(.5).sub(h2.sub(.5).mul(.3)).div(N).mul(o.x).mul(2).mul(r)), w = h2.mul(.045).add(.030).mul(inv(x)).mul(inv(t.mul(.5)));
    const f = min(w.sub(da), min(r.sub(R0), R2.sub(r))), c = select(h2.greaterThan(.60), W, select(h1.greaterThan(.45), b, a)); return out(mix(ink, c, A(f.sub(.006))), A(f).mul(step(abs(an), 1)));
  })() },
  // 冠：地面から突き上がる。下のふちが地面。o=[柱の数, 外への傾き, 0, 形(0とがる 1なびく 2丸い波 3角ばった柱)]
  crown: { n: 4, frag: Fn(() => {
    const up = inv(pw(inv(at01(t.div(.30))), 2.4)), y = u.y.add(1).mul(.5), x = u.x.mul(inv(o.y.mul(y).mul(.55))); let f = float(-1), c = a;
    for (const z of [0, 1]) { const N = o.x.mul(1 + .7 * z), q = x.mul(.5).add(.5).mul(N).add(z * .4), i = floor(q); for (const j of [-1, 0, 1]) {
      const k = i.add(j), h1 = h(vec2(k, s.add(z * 7))), h2 = h(vec2(k, s.add(3 + z))), c0 = k.add(.5).add(h2.sub(.5).mul(.5)).sub(z * .4).div(N).mul(2).sub(1), H = pw(h1, 1.3).mul(.66).add(.34).mul(inv(c0.mul(c0).mul(.80))).mul(1 - .42 * z).mul(up), w = h2.mul(.5).add(.62).div(N).mul(inv(smoothstep(.40, 1, t).mul(.75))), yy = at01(y.div(max(H, .001))), wavy = o.w.greaterThan(.5).and(o.w.lessThan(1.5)), cx = c0.add(select(wavy, sin(yy.mul(5).add(k.mul(2)).add(t.mul(9))).mul(.34).div(N).mul(yy), 0));
      const pf = select(o.w.lessThan(.5), inv(pw(yy, 1.35)), select(o.w.lessThan(1.5), inv(pw(yy, 1.05)), select(o.w.lessThan(2.5), sqrt(max(inv(yy.mul(yy)), 0)), .74))), d = min(min(w.mul(pf).sub(abs(x.sub(cx))), H.sub(y).mul(.7)), y.sub(smoothstep(.42, 1, t).mul(H).mul(1.05)).mul(.6)).toVar(), on = d.greaterThan(f); c = select(on, z ? W : mix(a, b, step(.5, h2)), c); f = max(f, d); } }
    return out(mix(ink, c, A(f.sub(.012))), A(f));
  })() },
  // 渦：二つの巴が、追いかけて回る（左右が入れ替わった）。o=[太さ, 回る量, 巴の数]
  swirl: { n: 2, frag: Fn(() => {
    const r = length(u), an = atan(u.y, u.x).div(TAU), eo = inv(pw(inv(t), 2.4)), q = fract(an.sub(eo.mul(o.y)).mul(o.z)), rr = float(.70).sub(q.mul(.10)), wd = o.x.mul(pw(q, .8)).mul(sqrt(at01(inv(q).mul(5)))).mul(inv(smoothstep(.55, 1, t))).add(.002), e = r.sub(rr).div(wd), k = texture(br, vec2(q, e.mul(.5).add(.5).mul(.8).add(s.mul(.1)))).level(0).rg, f = min(inv(abs(e)).mul(wd), k.r.add(.1).sub(smoothstep(.35, 1, t)).mul(.2)), w = float(.5).sub(e.mul(.5)).add(k.g.sub(.5).mul(.3));
    let c = mix(a, b, A(float(.62).sub(w))); c = mix(c, W, A(float(.30).sub(w))); return out(mix(ink, c, A(f.sub(.010))), A(f));
  })() },
  // にじむ光：体のうしろと路面に落ちる、当たりの明かり（足し算で重ねる）
  glow: { n: 6, m: { blending: THREE.AdditiveBlending }, frag: Fn(() => { const r = length(u), k = pw(inv(r), 2.3).mul(pw(inv(t), 1.6)).mul(smoothstep(0, .08, t.add(.05))); return vec4(mix(a, b, k.mul(.35)).mul(k).mul(al).mul(inv(shared.uImp)), 1); })() },
  // 空気の輪：強い力が、うしろの絵をゆがませながら広がる（描きかけの画面を写し取って、ずらして描く）。o=[輪の幅, ずらす量(画面の割合), 速さ, 色]
  warp: { n: 3, big: 1, frag: Fn(() => {
    const r = length(u), eo = inv(pw(inv(t), o.z)), rr = eo.mul(.86).add(.06), d = r.sub(rr).div(o.x), k = pw(inv(abs(d)), 1.5).mul(pw(inv(t), 1.2)), e = vec2(u.x, u.y.negate()).div(max(r, .001)), off = e.mul(k).mul(o.y).mul(select(d.greaterThan(0), 1, -.6)), c = behind(screenUV.sub(off));
    return out(mix(c, b, k.mul(k).mul(o.w)), smoothstep(0, .10, k).mul(step(r, 1)));
  })() },
});
/* ---------- 斬撃の軌跡 ---------- 帯の外のふちが刃先。古いほど細く、かすれて、人ごとの柄がふちに立つ
   頂点の値 q=[通った長さ, 0内〜1外, 経った時間, 濃さ] r=[速さ, 刃先のある所]  物ごとの値 o=[幅, 毛の細かさ, 筋の数, ふちの柄の細かさ] p=[残る長さ, 柄] */
const flatPlace = Fn(() => clip(world()))();
export const trailMat = ({ ed, br }) => mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vert: flatPlace, frag: Fn(() => {
  const v = attribute('q', 'vec4'), w = attribute('r', 'vec2'), y = v.y, g = at01(v.z.div(p.x)), ye = w.y, WD = max(o.x.mul(mix(.34, 1, w.x)).mul(pw(inv(g), .70)).mul(ye), .001), yy = y.sub(ye).add(WD).div(WD), q = texture(br, vec2(inv(g.mul(.97)), yy.mul(o.y).add(.21))).rg, q2 = texture(br, vec2(sin(v.x.mul(1.7)).mul(.4).add(.55), yy.mul(o.y).mul(1.9).add(.63))).rg;
  const up = inv(ye).mul(texture(ed, vec2(v.x.mul(o.w), p.y.add(.5).div(KINDS))).r).mul(smoothstep(.02, .24, g)).mul(inv(smoothstep(.62, 1, g))), L = q.r.add(yy.mul(.58)).sub(.27), f0 = min(min(L.sub(g.mul(1.28)).mul(.30), y.sub(ye).add(WD).mul(.9)), ye.add(up).sub(y)), f1 = select(o.z.greaterThan(.5), min(f0, float(.40).sub(g.mul(.30)).sub(abs(fract(yy.mul(o.z)).sub(.5))).mul(WD).div(max(o.z, 1))), f0);
  const hair = inv(g).mul(.013).sub(abs(y.sub(ye).add(.014))), f = min(max(f1, hair), at01(v.w).sub(.22).mul(.5)), d = inv(yy).add(q.g.sub(.5).mul(g.mul(.30).add(.30))).add(q2.r.sub(.5).mul(.16)); // hair=さいごに残る、刃先の通った細い線
  let c = mix(a, b, A(float(.44).sub(d))); c = mix(c, W, A(inv(g.mul(.5)).mul(.20).sub(d))); c = mix(c, mix(a, ink, .45), A(d.sub(.70)).mul(.75)); c = mix(c, W, A(float(.045).sub(g)).mul(.85)); c = mix(c, a, A(y.sub(ye).sub(.004))); c = mix(ink, c, A(f.sub(.016))); c = mix(c, b, A(hair.sub(.002)).mul(step(.25, g))); return out(inkOff(c), A(f).mul(at01(v.w.mul(4))));
})() });
// 刃が、うしろの絵を引きずってゆがませる帯（強い技だけ。軌跡と同じ形に重ねて、先に描く）。o2=[ずらす量]。向きは、刃の走る向き（画面の上）
export const dragMat = () => mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vert: flatPlace, frag: Fn(() => {
  const v = attribute('q', 'vec4'), g = at01(v.z.div(p.x)), y = v.y, k = pw(inv(g), 1.3).mul(smoothstep(.05, .55, y)).mul(inv(smoothstep(.90, 1, y))).mul(at01(v.w)), wob = sin(v.x.mul(9).add(y.mul(5))).mul(.35).add(1), e = userData('sweep', 'vec2'), c = behind(screenUV.sub(e.mul(k).mul(o2.x).mul(wob)));
  return out(mix(c, a, k.mul(.10)), smoothstep(0, .12, k));
})() });
/* ---------- 突きの光 ---------- 刃を芯にした、細長い円すい。筋がねじれながら先へ流れる。o=[_, 筋の数] */
export const lanceMat = ({ br }) => mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vert: flatPlace, frag: Fn(() => {
  const v = uv(), S = v.y, q = v.x.add(S.mul(.42)).sub(t.mul(.35)), k = texture(br, vec2(inv(S.mul(.9)), q.mul(2))).level(0).r, st = abs(fract(q.mul(o.y)).sub(.5)), go = smoothstep(0, .22, t), die = smoothstep(.20, 1, t);
  const f = min(min(min(k.mul(1.1).sub(.10).sub(S.mul(.32)).sub(die.mul(1.05)).mul(.30), inv(die).mul(.30).add(inv(S).mul(.10)).sub(st).mul(.4)), go.mul(1.1).sub(S).mul(.5)), S.sub(die.mul(.35)).mul(.6).add(.02));
  let c = mix(a, b, A(float(.62).sub(S).sub(die.mul(.5)))); c = mix(c, W, A(inv(S).mul(.15).sub(st.mul(.6)).add(.02))); return out(inkOff(mix(ink, c, A(f.sub(.012)))), A(f));
})() });
/* ---------- かけら ---------- 形も飛び方も違う。1枚の絵から切り出し、一度に描く。頂点の値 k=[形の番号, 色の番号]。uA・uB・uI=色の一覧 */
export const shardMat = ({ sh }, uA, uB, uI) => { const Q = varyingProperty('vec2', 'sQ'), K = varyingProperty('float', 'sK'), S = varyingProperty('float', 'sS'), cA = varyingProperty('vec3', 'sA'), cB = varyingProperty('vec3', 'sB'), cI = varyingProperty('vec3', 'sI'), L = new THREE.Vector3(-.35, .72, .60).normalize();
  return mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vert: Fn(() => { const k = attribute('k', 'vec2'), i = k.y.add(.5).toInt(); Q.assign(positionGeometry.xy); K.assign(k.x); cA.assign(uA.element(i)); cB.assign(uB.element(i)); cI.assign(uI.element(i)); S.assign(dot(worldN(), vec3(L.x, L.y, L.z)).mul(.5).add(.5)); return clip(world()); })(), frag: Fn(() => {
    const px = max(max(fwidth(Q.x), fwidth(Q.y)), 1e-4), d = stamp(sh, Q, floor(K.add(.5)), px), al1 = over(d.x, px), li = step(.60, S); Discard(al1.lessThan(.02)); let c = mix(mix(cA, cI, .12), mix(cA, cB, .60), li); c = mix(c, mix(cB, W, li), over(d.y, px).mul(.95)); c = mix(mix(cI, cA, .25), c, over(d.x.sub(max(px.mul(.75), .075)), px)); return vec4(inkOff(c), al1);
  })() }); };
export const tones = L => uniformArray(L, 'color');
/* ---------- 砂ぼこり ---------- 二色に塗り分けた、もくもくした煙。薄くなるのでなく、欠けて消える。頂点の値 pa=[場所, 大きさ] pb=[進み, 種, 向き, 濃さ] pc=色 */
export const puffMat = () => { const U = varyingProperty('vec2', 'pU'); return mat({ transparent: true, depthWrite: false, vert: Fn(() => { const pa = attribute('pa', 'vec4'), m = cameraViewMatrix.mul(vec4(pa.xyz, 1)); U.assign(positionGeometry.xy); return cameraProjectionMatrix.mul(vec4(m.xy.add(positionGeometry.xy.mul(pa.w)), m.z, 1)); })(), frag: Fn(() => {
  const k = attribute('pb', 'vec4'), cl = attribute('pc', 'vec4').rgb, T = k.x, sd = k.y, cr = cos(k.z), sr = sin(k.z), q = vec2(U.x.mul(cr).sub(U.y.mul(sr)), U.x.mul(sr).add(U.y.mul(cr))), r = length(U), lump = n(q.mul(2.6).add(sd)).mul(.46).add(n(q.mul(5.8).add(sd.mul(1.7))).mul(.34)).add(n(q.mul(11).add(sd)).mul(.12)), f = lump.mul(.46).add(.50).sub(r).sub(smoothstep(.16, 1, T).mul(n(q.mul(3.1).add(sd.mul(3.1))).mul(1.15).add(.16))), al1 = A(f); Discard(al1.lessThan(.01));
  const li = step(.40, dot(U, vec2(-.30, .86)).add(lump.sub(.42).mul(1.2)).sub(r.mul(.10))), c = mix(cl.mul(vec3(.42, .37, .62)), mix(cl.mul(vec3(.66, .62, .80)), cl, li), A(f.sub(.028))); return vec4(mix(c, shared.uInk, shared.uImp), al1.mul(k.w));
})() }); };
/* ---------- 血 ---------- */
export const bloodMat = c => mat({ frag: vec4(inkOff(vec3(c.r, c.g, c.b)), 1), vert: flatPlace });
export const stainMat = (map, i) => mat({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - i, vert: flatPlace, frag: Fn(() => { const q = texture(map, uv()); return vec4(q.rgb, q.a); })() });
