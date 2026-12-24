// 武器の塗り（TSL）。どの武器も同じ塗りを使い回す（組み立ては一度だけ）：鋼（刃）・金具・輪郭。光る刃は beam.js。武器ごとの違いは、点の値（色・材質）と、その武器の印（mesh.userData.pal）で渡す
import * as THREE from 'three';
import { Fn, If, attribute, varying, vec2, vec3, vec4, float, uniform, texture, abs, clamp, cos, distance, dot, exp, dFdx, dFdy, floor, fract, fwidth, length, max, min, mix, mod, normalize, pow, reflect, select, sin, smoothstep, sqrt, int, step, uv, cameraPosition, cameraViewMatrix, modelWorldMatrix, positionGeometry, normalGeometry, Discard } from 'three/tsl';
import { shared } from './shared.js?v=1224183858'; import { mat, col, num, AA, h21, n21, n31, air, clip, world, worldN } from './tsl.js?v=1224183858'; import { seen } from './around.js?v=1224183858'; import { castSharp, lampLight, lampShine } from './light.js?v=1224183858';
export const own = (v, f) => uniform(v).onObjectUpdate(({ object }) => f(object.userData.pal)); // 武器ごとの値
/* ---- 速い振りで、刃だけを引きのばす ---- 動きと反対の側にある点だけを、来た道へずらす。遅いときは 0。Q＝「武器の座標で見て、点が少し前にいた所までの向き」を出す行列（makeSword の smear が毎コマ入れる）
   lat＝まん中の線からの横のずれ（smith.js の blade が入れる。端で±1、長さ方向に強弱つき）。影の形にも効くよう、点の位置（positionNode）の側で動かす
   手本：SMEAR（Basset ほか、SIGGRAPH 2024。速さで重みづけ・むら模様・来た側への伸ばし）、cjacobwade の Smear シェーダー（後ろ側だけを内積で選ぶ） */
export const smear = Fn(([p, lat]) => { const v = own(new THREE.Matrix4(), p => p.Q).mul(vec4(p, 1)).toVar(), l = length(v.xyz).toVar(), k = clamp(dot(vec3(lat, 0), v.xyz).div(max(l, 1e-4)), 0, 1.15); return p.add(v.xyz.mul(k).mul(smoothstep(.10, .25, l)).mul(min(1, v.w.div(max(l, 1e-4))))); }); // 1/100 秒ぶんの動き l（m）が .10＝10 m/秒から効きはじめ、.25 で全部。かわす・踏みこむ動き（15 m/秒まで）では、ほとんど出ない。v.w=伸ばす長さの上限
/* ---- 映り込み ---- 二つを重ねる
   色あい：around.js の景色（闘技場の空・かがり火・石）を、ぼかして、本当の反射の向きで読む。上を向く面は青い空、横は火の橙、下は暗い石…と、面の向きのちがいが色に出る
   照り：景色の明かりを、低い所から高い所へ一列に並べた帯の絵。刃が動くと、この上を読む場所がすべって、くっきりした細い帯が流れる。縮めた絵（ミップ）を使うので、遠くでもちらつかない
   [始まり, 終わり, 色, 濃さ, ふちのぼけ]。場所は -1（足もと）〜 1（真上） */
const strip = (bands, N = 1024) => { const d = new Uint16Array(N * 4), H = THREE.DataUtils.toHalfFloat, c = new THREE.Color(), px = new Float32Array(N * 4); for (const [a, b, h, k, soft = 0] of bands) { c.set(h); const x0 = (a + 1) / 2 * N, x1 = (b + 1) / 2 * N; for (let i = Math.max(0, Math.floor(x0)); i < Math.min(N, Math.ceil(x1)); i++) { const e = soft ? Math.min(1, Math.min(i + .5 - x0, x1 - i - .5) / (soft / 2 * N)) : 1, w = Math.max(0, Math.min(i + 1, x1) - Math.max(i, x0)) * k * Math.max(0, e * e * (3 - 2 * e)); for (const [j, v] of [[0, c.r], [1, c.g], [2, c.b], [3, 1]]) px[i * 4 + j] = px[i * 4 + j] * (1 - w) + v * w; } } for (let i = 0; i < N * 4; i++) d[i] = H(px[i]); const t = new THREE.DataTexture(d, N, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
const SKY = strip([[-1, -.55, '#1d141a', .42], [-.55, -.24, '#261a20', .56], [-.25, -.04, '#ff7d2a', .50, .09], [-.18, -.11, '#ffc070', .42, .03], [.18, .325, '#f3f7ff', .80], [.362, .386, '#ffffff', .80], [.46, .52, '#86acff', .46, .02], [.59, .66, '#ffd79a', .40, .025], [.80, 1, '#40599e', .34]]);
const GOLD = strip([[-.80, -.16, '#2c1508', .55], [-.09, .01, '#ff8f3c', .62, .04], [.10, .235, '#fff0cc', .36], [.275, .30, '#ffffff', .55], [.50, 1, '#fff2d6', .58]]);
// c=地の色 e=ぼかした景色の色（一度だけ読んで使い回す） q=帯のどこを読むか k=つや tint=染める色（金など）
const mirror = (c, S, e, q, k, tint) => { const t = texture(S, vec2(q.mul(.5).add(.5), .5)); return c.mul(mix(vec3(1), e.mul(1.55).add(.46), k.mul(.62))).add(e.mul(k).mul(.13)).mul(t.a.mul(k).oneMinus()).add(t.rgb.mul(tint).mul(k).mul(mix(.86, 1.16, clamp(e, 0, 1)))); };
// 古い金：x=光の側を向くほど大きい（-1〜1）。陰は赤みのある茶、日なたは黄、いちばん明るい所は白に近い
const gilt = (c, x) => mix(c.mul(vec3(.34, .26, .22)), mix(c, vec3(1.08, 1.0, .84), smoothstep(.42, .86, x)), smoothstep(-.22, .20, x));
// 技の光（light.js）を受けた分：面にあたる明るさと、鋭い照り
const flare = (W, N, V, a, k) => lampLight(W, N, { cel: 1 }).mul(a).mul(.55).add(lampShine(W, N, V, 16).mul(k));
// 点の置き方。chain＝節ごとの行列の並び（蛇腹剣）。ふつうの武器では null。p=武器の座標での場所 d(v)=向きを世界の向きへ
const pose = (chain, i) => { const m = chain && chain.element(int(i.add(.5))); return { p: m ? m.mul(vec4(positionGeometry, 1)).xyz : positionGeometry, d: v => modelWorldMatrix.mul(vec4(m ? m.mul(vec4(v, 0)).xyz : v, 0)).xyz }; };
const Tt = normalize(modelWorldMatrix[1].xyz), KD = varying(attribute('kd', 'vec4'), 'wK'), RD = varying(attribute('rd', 'vec4').xy, 'wR'), UV = uv(), W1 = vec3(1);
const lit = (x, e = .03) => smoothstep(-e, e, x), Rt = normalize(vec3(cameraViewMatrix[0].x, 0, cameraViewMatrix[2].x)), Kv = normalize(cameraViewMatrix.mul(vec4(shared.uKey, 0)).xy); // Rt=画面の右 Kv=画面の上での、光の来る向き
const scr = Fn(([p, d]) => { const i = floor(p), f = fract(p).sub(.5), a = h21(i), b = h21(i.add(17.3)), t = b.sub(.5).mul(1.1).add(select(a.lessThan(d.mul(.5)), .75, 2.2)), v = vec2(cos(t), sin(t)), q = f.sub(vec2(h21(i.add(3.1)), h21(i.add(9.7))).sub(.5).mul(.36)), l = abs(dot(q, v)), m = b.mul(.17).add(.16); return select(a.greaterThan(d), 1, max(abs(dot(q, vec2(v.y.negate(), v.x))).sub(l.div(m).oneMinus().mul(.016)), l.sub(m))); }, { p: 'vec2', d: 'float', return: 'float' }); // 細い傷
/* 光る筋・彫りの形。p=(筋からの横のずれ, 根元からの長さ)、返り値<0 が中。L=(太さの半分, 長さ, 型, 傷) */
const mark = Fn(([p, L]) => {
  const x = abs(p.x).toVar(), y = p.y, B = L.x, N = L.y, k = L.z, t = clamp(y.div(N), 0, 1).toVar(), end = max(y.sub(N), y.negate()), o = t.oneMinus();
  const m1 = (() => { const d = x.sub(B.mul(pow(t, 2.2).oneMinus()).mul(smoothstep(-.02, .03, t))), r = y.sub(x.mul(1.35)), q = abs(mod(r, .030).sub(.015)).sub(.0019); return max(min(d, max(max(q, x.sub(B.mul(3.4).mul(t.mul(1.2).oneMinus()))), max(r.sub(N.mul(.60)), B.mul(.5).sub(x)))), end); })(); // 1 羽
  const seg = n => { const m = N.div(n); return abs(mod(y, m).sub(m.mul(.5))).sub(m.mul(.5)); };
  const m2 = max(max(x.sub(B), seg(3).add(.011)), end), m3 = max(max(x.sub(B), seg(5).add(.006).mul(.8).add(x.mul(.9))), end), m4 = max(abs(x.sub(B.mul(2.2).mul(o))).sub(B.mul(.62).mul(t.mul(.4).oneMinus())), end); // 2 切れ目の帯 3 六角の連なり 4 先で合わさる二本
  const m5 = (() => { const m = .044, i = floor(y.div(m)), r = B.mul(2.6).mul(i.mul(m).div(N).mul(.8).oneMinus()), qx = x.div(r), qy = mod(y, m).sub(m * .45).div(r), w5 = sqrt(max(0, qy.mul(qy).oneMinus())).mul(.70).mul(qy.mul(.38).add(.62)); return max(max(min(w5.sub(qx), qy.add(smoothstep(0, .34, qx).oneMinus().mul(.46)).oneMinus().sub(.14)).negate(), qy.negate().sub(.80)).mul(r).mul(.9), end); })(); // 5 花びら
  const m6 = max(x.sub(B.mul(t.mul(.6).oneMinus())), end); // 6 まっすぐ
  const m7 = (() => { const f = t.mul(.75).oneMinus(), A = B.mul(2.1).mul(f), z = p.x.sub(A.mul(sin(y.mul(118)))), g = A.mul(118).mul(cos(y.mul(118))); return max(abs(z).div(sqrt(g.mul(g).add(1))).sub(B.mul(.62).mul(f)), end); })(); // 7 波
  const m8 = (() => { const m = .036, z = abs(mod(y, m).sub(m / 2)).mul(.62).sub(m * .155); return max(abs(p.x.sub(z)).mul(.85).sub(B.mul(t.mul(-.3).add(.80))), end); })(); // 8 山形
  const m9 = (() => { const q = mod(y, .085).div(.085), f = t.mul(.7).oneMinus(), b = B.mul(.55).mul(f); return max(max(p.x.sub(b), p.x.negate().sub(b).sub(B.mul(3.4).mul(f).mul(pow(max(0, q.sub(.45)).div(.55), 2.4)))), end); })(); // 9 とげの蔓
  const m10 = (() => { const m = .052, i = floor(y.div(m)), q = mod(y, m).sub(m / 2), f = i.mul(m).div(N).mul(.72).oneMinus(), sg = mod(i, 2).mul(2).sub(1), a = p.x.mul(sg).sub(f.mul(.0062)), b = q.add(.004), rx = a.mul(.80).add(b.mul(.60)), ry = a.mul(-.60).add(b.mul(.80)), l = length(vec2(abs(rx).add(f.mul(.0070)), ry)).sub(f.mul(.0118)); return max(min(l, x.sub(B.mul(.42).mul(f))), end); })(); // 10 葉
  const m11 = (() => { const z = y.add(p.x.mul(.45)), q = z.sub(clamp(floor(z.div(.036)), 0, 2).add(.5).mul(.036)), l = abs(p.x.add(.004)).div(.030); return max(abs(q).sub(B.mul(pow(clamp(l, 0, 1), 2).oneMinus())), l.sub(1).mul(.03)); })(); // 11 三本の刻み
  const m12 = (() => { const q = mod(y, .066); return max(max(x.sub(B.mul(step(q, .040).mul(.6).add(.7))), min(abs(q.sub(.020)).sub(.017), abs(q.sub(.052)).sub(.0042))), end); })(); // 12 線と点
  const m13 = (() => { const m = B.mul(2.7), i = floor(y.div(m)), w = y.sub(i.mul(m)), X = p.x.mul(mod(i, 2).mul(2).sub(1)); return max(min(abs(X.sub(B)), min(max(min(w, m.sub(w)), x.sub(B)), max(abs(w.sub(m.mul(.5))), max(X.negate().sub(B), X.sub(B.mul(.22)))))).sub(B.mul(.19)), end); })(); // 13 雷文（らいもん。角ばった渦）。下の small＝小さく映るときは、細かい線をやめて一本の帯に溶かす
  const m14 = (() => { const w = float(74), f = t.mul(.45).oneMinus(), A = B.mul(f), sn = sin(y.mul(w)).mul(A), sl = cos(y.mul(w)).mul(A).mul(w), n = sqrt(sl.mul(sl).add(1)), q = mod(y.mul(w), 3.14159).sub(1.5708).div(w); return max(min(min(abs(p.x.sub(sn)), abs(p.x.add(sn))).div(n).sub(B.mul(.17)), length(vec2(p.x, q)).sub(B.mul(.24).mul(f))), end); })(); // 14 組み紐と玉
  const small = smoothstep(.10, .26, fwidth(p.x).add(fwidth(p.y)).mul(.5).div(B)), band = (m, w) => mix(m, max(x.sub(B.mul(w)), end), small);
  const r = float(1).toVar(); let c = If(k.lessThan(.5), () => { }); [m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, m12, band(m13, .62), band(m14, .34)].forEach((m, i) => { c = c.ElseIf(k.lessThan(i + 1.5), () => { r.assign(m); }); }); return r;
}, { p: 'vec2', L: 'vec4', return: 'float' });
const slot = (p, h) => length(vec2(p.x.sub(h.x), p.y.sub(clamp(p.y, h.y, h.z)))).sub(h.w); // 刃にあいた穴 h=(x, 始まりの y, 終わりの y, 半径)。返り値<0 が穴の中
/* ---- 鋼 ---- 帯の種類 KD.x：0刃の斜面 1平ら 2背がわの斜面 3溝の壁 4溝の底 5背の面 6背の板 */
export const steelOf = chain => {
  const td = attribute('td', 'vec3'), F = pose(chain, td.z), W = varying(modelWorldMatrix.mul(vec4(F.p, 1)).xyz, 'wW'), Nn = varying(F.d(normalGeometry), 'wN'), Tb = varying(F.d(vec3(td.xy, 0)), 'wT'), Lb = varying(F.d(vec3(td.y.negate(), td.x, 0)), 'wB'); // Tb=刃の長い向き Lb=刃先から背への向き（左右を返した人の武器でも正しいよう、武器の座標で決めてから世界へ）
  const C = i => own(new THREE.Color(), p => p[i]), a = C('a'), b = C('b'), e = C('e'), eb = C('eb'), ro = C('ro'), g = C('g'), p0 = C('p0'), p1 = C('p1'), X4 = i => own(new THREE.Vector4(), p => p[i]), L = X4('L'), M = X4('M'), Y = X4('Y'), rim = X4('rim'), Fg = X4('F'), gl = own(-1, p => p.gl.value), hole = own(new THREE.Vector4(), p => p.hole); // M=(根元の色の濃さ, 彫りだけか, 稜での明暗の差, つやの強さ) Y=刃の境の波(高さ, 間かく, まるいか, 境の場所) rim=金の縁(色, 強さ) F=(鍛えた層の模様, 槌目, 金具の彫り)
  const vl = varying(positionGeometry.xy, 'wL'), ao = varying(attribute('ao', 'float'), 'wA'), m = mat({ side: THREE.DoubleSide, frag: Fn(() => {
    const ho = slot(vl, hole); Discard(ho.lessThan(0).and(hole.w.greaterThan(0)));
    const V = normalize(cameraPosition.sub(W)), N0 = normalize(Nn), N = select(dot(N0, V).lessThan(0), N0.negate(), N0), k = floor(KD.x.add(.5)), u = UV.x, t = UV.y, key = dot(N, shared.uKey), s = lit(key.sub(.02).sub(ao.oneMinus().mul(.8))).mul(castSharp(W, N, 4).oneMinus()); // castSharp=体や腕が、この武器に落とす影
    // 映り込み：平らな面でも、長さと幅の向きに少しだけ丸いことにして、街の明かりの帯を斜めに走らせる。刃の向きが変わると、帯が刃の上を流れる。La=刃先から背への向き
    const Tl = normalize(Tb), La = normalize(Lb), R = reflect(V.negate(), normalize(N.add(Tl.mul(clamp(t, 0, 1).sub(.45).mul(.52))).add(La.mul(KD.w.sub(.5).mul(.24))))), q = R.y.mul(.80).add(dot(R, Tl).mul(.90)).add(KD.w.mul(.28)), sky = seen(R, 3.6).rgb.toVar(), rt = M.x.mul(smoothstep(0, .42, t).oneMinus());
    // 平ら・溝
    const wall = k.greaterThan(2.5).and(k.lessThan(3.5)), floor_ = k.greaterThan(3.5), P = vec2(u, select(KD.z.greaterThan(-8), KD.z, t.mul(.7))), fu = fwidth(u).add(fwidth(P.y)), fine = smoothstep(.0007, .0020, fu).oneMinus(); // fine=寄ったときだけ見せる細かい模様（遠くでざらつかないように）
    let f = mix(mix(b, a, s), ro.mul(mix(.55, 1, s)), rt); f = select(floor_, f.mul(.80), select(wall, mix(f.mul(.55), mix(a, W1, .4), smoothstep(-.05, .05, key.sub(.45))), f)); f = mirror(f, SKY, sky, q, M.w, W1);
    f = f.mul(n21(vec2(u.mul(1500), P.y.mul(14))).sub(.5).mul(.20).mul(fine).add(1)); // 研ぎの筋：平らな面は、刃の長い向きに
    // 鍛えた鉄：折り返した層の、木目のような模様（寄ったときだけ）と、槌でたたいた跡（面ごとに、光の当たり方が変わる）
    const vis = smoothstep(.0012, .0030, fu).oneMinus(), ln = sin(P.x.mul(760).add(n21(P.mul(vec2(85, 13))).mul(1.5).add(n21(P.mul(vec2(230, 38))).mul(.45)).mul(11)).add(P.y.mul(30))); f = f.mul(ln.mul(.085).mul(Fg.x).mul(vis).add(1)); f = mix(f, mix(a, W1, .30), smoothstep(.62, .92, ln).mul(.32).mul(Fg.x).mul(vis));
    const hp = P.mul(vec2(46, 40)), hm = n21(hp), hs = n21(hp.add(vec2(.22, 0))).sub(hm).mul(dot(shared.uKey, La)).add(n21(hp.add(vec2(0, .22))).sub(hm).mul(dot(shared.uKey, Tl))); f = f.mul(clamp(hs.mul(2.2), -.17, .20).mul(Fg.y).add(1));
    const z = min(scr(P.mul(30), L.w.mul(.30)), scr(P.mul(vec2(52, 44)).add(7.3), L.w.mul(.34))), wear = step(.01, L.w);
    f = mix(f, mix(a, W1, .45), AA(z.mul(-.022)).mul(.9).mul(wear)); f = mix(f, b.mul(.72), smoothstep(.56, .62, n21(P.mul(vec2(60, 42))).mul(.55).add(n21(P.mul(vec2(150, 120))).mul(.45))).mul(L.w).mul(.15));
    f = mix(f, b.mul(.42), AA(float(.0008).sub(min(RD.x, RD.y))).mul(.55));
    // 溝の底には、光の来る側の壁の影が落ちる（刃を返すと、影も反対の壁へ移る）
    const Ld = dot(shared.uKey, La), sw = min(abs(Ld).div(max(key, .25)).mul(.0022), .0030); f = mix(f, f.mul(vec3(.42, .40, .52)), AA(sw.sub(select(Ld.greaterThan(0), RD.y, RD.x))).mul(select(k.greaterThan(3.5), 1, 0)).mul(.9));
    const d = mark(vec2(KD.y, KD.z), L).toVar(), on = step(.5, L.z), gd = vec2(dFdx(d), dFdy(d)), lip = dot(gd.div(max(length(gd), 1e-6)), Kv).negate(); /* lip=彫りのふちが、光の側を向くほど大きい */ const inlay = on.mul(M.y.oneMinus()).mul(rim.w); f = mix(f, g, exp(max(d, 0).div(-.0034)).mul(.12).mul(on).mul(M.y.oneMinus())); f = mix(f, b.mul(.30), AA(float(.0030).sub(d)).mul(inlay).mul(.75)); f = mix(f, mix(mix(b.mul(.30), mix(a, W1, mix(.10, .55, M.y)), smoothstep(.10, .35, lip)), gilt(rim.rgb, lip), inlay), AA(float(.0019).sub(d)).mul(on));
    f = mix(f, mix(mix(g.mul(1.12), mix(g, W1, .52).mul(1.22), AA(d.negate().sub(L.x.mul(.42))).mul(.72)), g.mul(mix(.45, 1, s)), M.y), AA(d.negate())); // 象嵌（ぞうがん）：彫ったみぞを金で縁どり、中に色を焼きつけた飾り。色は、ほんの少し光る
    // 刃と、背がわの斜面。刃先に近い側は白く焼けた色、境は波。寄ると、刃に直角な研ぎ筋も見える
    let h = mirror(mix(eb, e, s), SKY, sky, q, M.w.mul(.7).add(.3), W1); h = h.mul(select(k.greaterThan(1.5), mix(vec3(M.z), W1, vec3(0, .10, .35).mul(step(M.z, .87))), W1));
    const y1 = P.y.mul(6.2832).div(Y.y), wv = mix(sin(y1).mul(.62).add(sin(y1.mul(2.3).add(1.7)).mul(.38)), abs(sin(y1.mul(.5))).mul(2).sub(1), Y.z).mul(Y.x), bw = RD.x.add(RD.y), hx = RD.x.sub(bw.mul(Y.w).add(wv)), tm = step(1e-5, Y.x).mul(step(k, .5)).mul(smoothstep(.0009, .0026, fwidth(RD.x)).oneMinus());
    h = mix(h, h.mul(mix(eb, W1, .30)).mul(.86), AA(hx).mul(tm).mul(.62)); h = mix(h, W1, AA(float(.00055).sub(abs(hx))).mul(tm).mul(.75)); h = h.mul(n21(vec2(P.y.mul(1300), u.mul(50))).sub(.5).mul(.16).mul(fine).add(1));
    h = mix(h, eb.mul(.80), AA(scr(vec2(u, t.mul(.7)).mul(vec2(120, 60)), L.w.mul(.36)).mul(-.012)).mul(.8).mul(wear)); h = mix(h, W1, AA(float(.0007).sub(RD.y)).mul(.8));
    const Hh = normalize(V.add(shared.uKey)), th = dot(normalize(Tl.add(N.mul(clamp(t, 0, 1).sub(.5).mul(.42)))), Hh).div(.075), spark = exp(th.mul(th).negate()); h = mix(h, vec3(1.10).add(vec3(spark.mul(2.4))), AA(min(max(.0016, fwidth(RD.x).mul(1.15)), bw.mul(.42)).sub(RD.x)).mul(step(k, 1))); // ふちの一筋の光：遠くても一画素は残す。刃の向きと光がちょうど合う所だけ、強い光の点になって、刃先をすべる
    // 背の面・背の板
    const sd = dot(N, Rt), fr = abs(dot(N, V)).oneMinus(), ek = smoothstep(.25, .75, length(V.sub(Tt.mul(dot(V, Tt))))), neon = mix(shared.uHaze, shared.uHaze2, step(0, sd));
    const bk = mix(mix(mix(b, a, .25), mix(a, W1, .35), s), neon, smoothstep(.55, .70, fr).mul(smoothstep(.10, .30, abs(sd))).mul(.60).mul(ek)), pn = mix(mirror(mix(p1, p0, s), SKY, sky, q, M.w.mul(.70), W1), gilt(rim.rgb, key), AA(float(.0021).sub(min(RD.x, RD.y))).mul(rim.w)); // 色を塗った板は、ふちに金の線
    let c = select(k.greaterThan(5.5), pn, select(k.greaterThan(4.5), bk, select(k.lessThan(.5).or(k.greaterThan(1.5).and(k.lessThan(2.5))), h, f)));
    c = c.mul(mix(vec3(.46, .42, .60), W1, smoothstep(.735, .785, ao))).mul(mix(.62, 1, ao)); // 鍔のきわ・重なりの奥：くっきりした影と、なだらかな暗さ
    c = mix(c, b.mul(.30), AA(float(.0035).sub(ho)).mul(step(1e-4, hole.w))); c = c.add(flare(W, N, V, mix(b, a, .7), .9)); c = mix(c, vec3(1.9), smoothstep(0, .080, abs(t.sub(gl).add(u.mul(1.4)))).oneMinus()); // 決めの一瞬、きらめきが根元から先へ走る
    return vec4(air(c, W), 1);
  })() }); m.positionNode = smear(F.p, attribute('rd', 'vec4').zw); return m;
};
export const steel = steelOf(null);
/* ---- 金具・握り・飾り ---- 点の値：ca=明るい所の色 cb=影の色 KD=(材質, 面取り, すき間の暗さ, 部品の中の場所)。材質：0ぬり 1みがいた金属 2革の巻き 3木 4石 5組んだ紐 6鉄 7布の巻き */
export const kit = (() => {
  const W = varying(modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz, 'wW'), Nn = varying(modelWorldMatrix.mul(vec4(normalGeometry, 0)).xyz, 'wN');
  const wrap = own(new THREE.Vector4(), p => p.wrap), wire = own(new THREE.Vector4(), p => p.wire), rim = own(new THREE.Vector4(), p => p.rim), Fg = own(new THREE.Vector4(), p => p.F), a = varying(attribute('ca', 'vec3'), 'wCa'), b = varying(attribute('cb', 'vec3'), 'wCb'), vl = varying(positionGeometry, 'wL');
  return mat({ frag: Fn(() => {
    const ty = floor(KD.x.add(.5)), bev = KD.y, N = normalize(Nn), V = normalize(cameraPosition.sub(W)), R = reflect(V.negate(), N), key = dot(N, shared.uKey), is = n => abs(ty.sub(n)).lessThan(.5);
    const sd = dot(N, Rt), fr = abs(dot(N, V)).oneMinus(), ek = smoothstep(.25, .75, length(V.sub(Tt.mul(dot(V, Tt))))), neon = mix(shared.uHaze, shared.uHaze2, step(0, sd));
    // 巻いた革・布：斜めの帯。帯ごとに明暗の境がずれて、ふくらみに見える
    const cl = is(7), wr = is(2).or(cl), p = wrap.x.mul(select(cl, 1.9, 1)), q = UV.y.div(p).add(UV.x.mul(wrap.y).div(p)), f = fract(q), fw = max(fwidth(q), 1e-4), fa = smoothstep(.25, .75, fw).oneMinus(), ln = (x, w_) => clamp(x.div(w_).add(.5), 0, 1);
    const off2 = f.sub(.45).mul(select(cl, .33, .55)).mul(fa), gap2 = ln(wrap.z.mul(.75).sub(min(f, f.oneMinus())), fw).mul(fa), top2 = ln(wrap.z.sub(abs(f.sub(.62))), fw).mul(fa).mul(max(wire.w, smoothstep(.15, .55, key))).mul(select(cl, step(.55, h21(vec2(floor(q), 3))), 1));
    // 組んだ紐
    const p5 = wrap.x.mul(1.25), q1 = UV.x.add(UV.y).div(p5), q2 = UV.x.sub(UV.y).div(p5), g1 = abs(fract(q1).sub(.5)), g2 = abs(fract(q2).sub(.5)), f5 = max(fwidth(q1), 1e-4), a5 = smoothstep(.3, .8, f5).oneMinus(), gap5 = ln(max(g1, g2).sub(.38), f5).mul(a5), top5 = ln(float(.13).sub(max(g1, g2)), f5).mul(a5);
    // 木目
    const g3 = n21(vec2(UV.x.mul(62), UV.y.mul(4.6))).mul(5), f3 = max(fwidth(g3), 1e-4), gap3 = ln(float(.13).sub(abs(fract(g3).sub(.5))), f3).mul(smoothstep(.25, .75, f3).oneMinus()).mul(.42), off3 = n21(vec2(UV.x.mul(40), UV.y.mul(3))).sub(.5).mul(.22);
    const off = select(wr, off2, select(is(3), off3, 0)), gap = select(wr, gap2, select(is(5), gap5, select(is(3), gap3, 0))), top = select(wr, top2, select(is(5), top5, 0)), s = lit(key.sub(.04).add(off).sub(KD.z.oneMinus().mul(.6)), .02).mul(castSharp(W, N, 4).oneMinus()), base = mix(b, a, s), worn = smoothstep(.34, .56, n31(vl.mul(170)).mul(.6).add(n31(vl.mul(430)).mul(.4)));
    const edge = gilt(rim.rgb, key.add(worn.sub(.5).mul(.3))), gl = rim.w.mul(mix(.50, 1, worn)); // 金具の角に張った、古い金の縁。すれた所は、下の鉄がのぞく
    // 金属：まわりの景色を、地の色に染めて映す。平らな面には、つながった輪の彫り（組み紐の文様。四分円のタイルを、向きをばらして並べる）
    const iron = is(6), Rk = reflect(V.negate(), normalize(N.add(Tt.mul(KD.w.mul(.24))))), km = select(iron, .50, .92).mul(mix(.35, 1, KD.z)), z6 = n21(UV.mul(78)), fz = smoothstep(.005, .014, fwidth(UV.x).add(fwidth(UV.y))).oneMinus().mul(select(iron, 1, 0)), gold = mix(W1, a, .40);
    let m = mirror(base, GOLD, seen(Rk, 3.2).rgb.mul(gold).toVar(), R.y.mul(.86).add(dot(R, Rt).mul(.30)).add(KD.w.mul(.34)), km, gold); m = mix(m, b, smoothstep(.62, .66, z6).mul(.13).mul(fz)); m = mix(m, mix(a, W1, .3), smoothstep(.23, .27, z6).oneMinus().mul(.12).mul(s).mul(fz));
    const tp = UV.div(.0125), tc = floor(tp), tf0 = fract(tp).sub(.5), tf = vec2(tf0.x.mul(select(h21(tc).greaterThan(.5), 1, -1)), tf0.y), td = min(abs(length(tf.add(.5)).sub(.5)), abs(length(tf.sub(.5)).sub(.5))).sub(.085), te = vec2(dFdx(td), dFdy(td)), tl = dot(te.div(max(length(te), 1e-6)), Kv), tv = smoothstep(.0007, .0016, fwidth(UV.x).add(fwidth(UV.y))).oneMinus().mul(Fg.z).mul(bev.oneMinus()).mul(select(iron, 0, 1));
    m = mix(m, mix(b.mul(.55), mix(a, W1, .30), smoothstep(-.2, .3, tl.negate())), AA(td.negate()).mul(tv).mul(.60)); m = mix(m, mix(a, W1, .62), AA(float(.055).sub(abs(td.sub(.05)))).mul(smoothstep(.1, .5, tl)).mul(tv).mul(.55));
    m = mix(m, mix(mix(b, mix(a, W1, select(iron, .34, .70).mul(mix(.45, 1.25, worn))), smoothstep(-.30, .05, key)), edge, gl), bev.mul(mix(mix(.62, .96, worn), 1, rim.w))); // 角：使いこまれて、すれた所だけ明るい
    // 石：面ごとに明るさが変わる。芯から光る（1 より明るい）
    let j = mix(a.mul(1.12), vec3(1.35), float(.04).add(bev.mul(step(.25, key)).mul(.34)).add(step(.74, key).mul(bev.mul(.5).add(.12)))); j = mix(j, b, bev.mul(step(key, -.10)).mul(.65));
    let o = mix(base, b.mul(.42), gap); o = mix(o, mix(mix(a, W1, .22), wire.rgb.mul(mix(.45, 1, s)), wire.w), top.mul(max(wire.w.mul(.95), s.mul(.60)))); o = mix(o, mix(mix(b, mix(a, W1, mix(.18, .55, worn)), step(0, key)), edge, gl.mul(select(ty.lessThan(.5), 1, 0))), bev.mul(mix(.45, .85, worn)));
    const gem = is(4); let c = select(gem, j, select(is(1).or(iron), m, o)); c = c.mul(mix(vec3(.50, .46, .64), W1, smoothstep(.60, .66, KD.z))).mul(mix(.60, 1, KD.z)); c = mix(c, neon, smoothstep(.62, .68, fr).mul(smoothstep(.10, .30, abs(sd))).mul(.75).mul(ek).mul(select(gem, 0, 1))); c = c.add(flare(W, N, V, base, select(is(1).or(gem), .8, .12)));
    return vec4(air(c, W), 1);
  })() });
})();
/* ---- 輪郭 ---- 裏返した面を、外へ少し押し出す。影の側ほど太い。cl=線の色 kd=(材質, 太さ, 横のずれ)。引きのばしは刃と同じ */
export const lineOf = chain => {
  const k = attribute('kd', 'vec4'), F = pose(chain, max(0, k.x.sub(7))), hole = own(new THREE.Vector4(), p => p.hole), vl = varying(positionGeometry.xy, 'wQ'), sl = varying(k.x, 'wS'), N = F.d(normalGeometry), w0 = modelWorldMatrix.mul(vec4(smear(F.p, k.zw), 1)).xyz, w = w0.add(N.mul(clamp(distance(cameraPosition, w0), 1.4, 14).mul(.00105).mul(k.y).mul(smoothstep(-.55, .35, dot(normalize(N), shared.uKey)).oneMinus().mul(.42).add(.70)))), vw = varying(w, 'wO'), c = varying(attribute('cl', 'vec3'), 'wC');
  return mat({ side: THREE.BackSide, vert: clip(w), frag: Fn(() => { Discard(slot(vl, hole).lessThan(0).and(hole.w.greaterThan(0)).and(sl.greaterThan(7.5))); return vec4(air(c, vw), 1); })() });
};
export const line = lineOf(null);
/* ---- 一色の固い物 ---- 投げナイフ（knife.js）用。左右から、かがり火と空の明かりが当たる（色は shared.uHaze・uHaze2） */
const bN = varying(worldN(), 'bN'), bW = varying(world(), 'bW');
export const solid = (c1, c2, o = {}) => {
  const a = col(c1), b = col(c2), uW = num(o.w ?? .00105), q = world(), w = o.line ? q.add(worldN().mul(clamp(distance(cameraPosition, q), 1.4, 14)).mul(uW)) : q; return mat({ u: { a, b, uW }, side: o.line ? THREE.BackSide : THREE.FrontSide, vert: clip(w), frag: Fn(() => {
    if (o.line || o.glow) return vec4(air(a, bW), 1); const N = normalize(bN), V = normalize(cameraPosition.sub(bW)); let c = mix(b, a, smoothstep(-.02, .02, dot(N, shared.uKey).sub(.04))); if (o.metal) { const y = reflect(V.negate(), N).y; c = mix(c, b.mul(.55), smoothstep(-.18, -.12, y).oneMinus().mul(.8)); c = mix(c, mix(a, W1, .55), smoothstep(.52, .56, y)); }
    const sd = dot(N, Rt); return vec4(air(mix(c, mix(shared.uHaze, shared.uHaze2, step(0, sd)), smoothstep(.62, .68, abs(dot(N, V)).oneMinus()).mul(smoothstep(.10, .30, abs(sd))).mul(.75)), bW), 1); })() });
};
