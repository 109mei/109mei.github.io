// 舞台の塗り（TSL）：夕暮れの闘技場。霧と散った光・石の壁と客席・空・観客・火・石舞台と砂地。形と焼いた光は stage.js が読み込む。U=外から書きかえる値と絵（stage.js が作る）
import * as THREE from 'three';
import { Fn, If, Loop, abs, atan, attribute, cross, dFdx, dFdy, cameraPosition, cameraViewMatrix, clamp, cos, dot, exp, float, floor, fract, fwidth, int, interleavedGradientNoise, length, max, min, mix, mod, normalize, positionGeometry, pow, reflect, screenCoordinate, screenUV, select, sign, sin, smoothstep, sqrt, step, texture, textureSize, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import { shared } from '../shared.js?v=1224205735';
import { clip } from '../tsl.js?v=1224205735';
import { castHard, castSoft, lampFog, lampLight, lampShine } from '../light.js?v=1224205735';
const { uTime: T, uDim, uImp, uBg } = shared, lin = c => { const q = new THREE.Color(c); return vec3(q.r, q.g, q.b); }, one = x => float(1).sub(x), inv = (a, b, x) => one(smoothstep(a, b, x)), var_ = varyingProperty, TAU = 6.2831853;
const h11 = x => fract(sin(x.mul(127.1)).mul(43758.5453)), h21 = p => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453)), eyeR = () => vec3(cameraViewMatrix[0].x, cameraViewMatrix[1].x, cameraViewMatrix[2].x), eyeU = () => vec3(cameraViewMatrix[0].y, cameraViewMatrix[1].y, cameraViewMatrix[2].y); // 画面の右と上
const WALL_ = .985; // 壁ぎわの帯の幅：立つ場所（壁から .56）と、一歩の半分
const GATE = .06; // 門を、壁の位置より少し外へ置く（手前は低い壁だけなので、少しでよい）
const FIRE = lin('#ff7a26'), FIRE2 = lin('#ff9c48'); // 火の光の色（大きなかがり火・たいまつ）
/* ---------- ノイズの絵 ---------- 継ぎ目のない 256×256。毎回計算するより、ずっと軽く、遠くではひとりでにならされて、ちらつかない。R=雲のむら（はじめの粒が一辺8つ） G=細かい砂 B=なめらかな波（16） A=別のむら（6） */
export const noise = rnd => {
  const N = 256, D = new Uint8Array(N * N * 4), grid = n => ({ n, v: Float32Array.from({ length: n * n }, rnd) }), at = (g, x, y) => { x *= g.n; y *= g.n; const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (u, v) => g.v[(v % g.n) * g.n + u % g.n]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  const A = [8, 16, 32, 64].map(grid), B = [6, 12, 24, 48].map(grid), C = [16, 32].map(grid), G = grid(128), H = grid(256), K = [.52, .27, .14, .07], sum = (L, x, y) => L.reduce((s, g, i) => s + at(g, x, y) * K[i], 0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N, o = (j * N + i) * 4; D[o] = 255 * sum(A, x, y); D[o + 1] = 255 * (at(G, x, y) * .5 + at(H, x, y) * .5); D[o + 2] = 255 * (at(C[0], x, y) * .65 + at(C[1], x, y) * .35); D[o + 3] = 255 * sum(B, x, y); }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
};
/* ---------- 霧と、散った光 ---------- 砂ぼこりと煙。遠いほど、地面に近いほど濃い。火のまわりは、視線の上に散った光を式で足し合わせて、ふくらませる（一様な霧の中の点光源。Sun ほか SIGGRAPH 2005 の考え方の簡単な形） */
const LAMP = [[-4.45, 2.15, -5.9, .30, '#ff8a3c', 1], [4.45, 2.15, -5.9, .30, '#ff8a3c', 1], [0, 3.4, -12.9, .26, '#ff9a50', 2], [0, 11, -34, 1.1, '#c08ad8'], [-9, 2.0, -9.4, .22, '#ff8a3c', 2], [9, 2.0, -9.4, .22, '#ff8a3c', 2]];
const MISTY = [lin(new THREE.Color(.150, .092, .120)), lin(new THREE.Color(.150, .125, .240))], lit = (U, v, q) => q === 1 ? v.mul(U.uPow.y) : q === 2 ? v.mul(U.uPow.w) : v;
export const air = (U, c, w) => {
  const o = c.toVar(); If(U.uThick.lessThan(.5), () => {
    const d = w.sub(cameraPosition), l = length(d).toVar(), e = d.div(l).toVar(), y = clamp(w.y.mul(.10), 0, 1).toVar(); o.assign(mix(c, mix(MISTY[0], MISTY[1], y), one(exp(max(l.sub(6), 0).mul(-.021).mul(mix(1, .6, y))))));
    for (const [a, b, z, k, col, g] of LAMP.slice(0, U.lamps)) { const q = cameraPosition.sub(vec3(a, b, z)).toVar(), s = dot(e, q).toVar(), h = sqrt(max(dot(q, q).sub(s.mul(s)), .05)).toVar(), v = atan(l.add(s).div(h)).sub(atan(s.div(h))).div(h).mul(k * .055); o.addAssign(lin(col).mul(lit(U, v, g))); }
  }); return o;
};
/* ---------- 光線を進める霧 ---------- 舞台の絵（奥行きは「ぼけの量」から逆算）の上を、カメラから奥へ少しずつ進み、その場の霧の濃さ・火の光・影を足していく。1/4 の大きさで計算し、ばらつきをならして重ねる
   上から差す空の光の中では、二人の影が霧に筋を作る。火と、技の光は、まわりの霧をその色に染める。返り値＝(足す光, うしろの見える割合) */
export const fog = (U, bg, n = 22) => Fn(() => {
  const uv = screenUV, C = U.uRay, a = texture(bg).sample(uv).level(0).a, f = U.uFocus.x, far = one(a.div(U.uFocus.y)).toVar(), end = min(select(far.lessThan(.03), float(40), f.div(max(far, .03))), 40).toVar(), D = C[0].xyz.add(C[1].xyz.mul(uv.x.mul(2).sub(1))).add(C[2].xyz.mul(one(uv.y.mul(2)))).toVar(), s0 = max(f.sub(1.3), .3).toVar(), span = max(end.sub(s0), 0).toVar(), j = interleavedGradientNoise(screenCoordinate.xy).toVar(), sum = vec3(0).toVar(), T_ = float(1).toVar(), last = s0.toVar();
  Loop({ start: int(0), end: int(n), type: 'int', condition: '<' }, ({ i }) => {
    const s = s0.add(span.mul(pow(float(i).add(j).div(n), 1.5))).toVar(), ds = s.sub(last).toVar(), p = C[3].xyz.add(D.mul(s)).toVar(); last.assign(s);
    const h = exp(max(p.y, 0).mul(-.80)), n1 = U.nz.sample(vec2(p.x.mul(.050).add(T.mul(.0075)), p.z.mul(.060).sub(T.mul(.0020)))).level(0).r, n2 = U.nz.sample(vec2(p.x.mul(.085).add(T.mul(.0100)), p.y.mul(.16).sub(T.mul(.0050)).add(p.z.mul(.041)))).level(0).a, den = h.mul(.84).add(.16).mul(smoothstep(.30, .74, n1.mul(.56).add(n2.mul(.50))).mul(1.25).add(.22)).mul(.040).toVar();
    const L = mix(MISTY[0].mul(1.5), MISTY[1].mul(1.5), clamp(p.y.mul(.10), 0, 1)).toVar(); for (const [x, y, z, k, col, g] of LAMP) { const d = p.sub(vec3(x, y, z)), v = float(k * 2.6).div(dot(d, d).add(.9)); L.addAssign(lin(col).mul(lit(U, v, g))); }
    const o = p.xz.mul(vec2(.24, .36)); L.addAssign(vec3(.66, .62, .80).mul(exp(dot(o, o).negate())).mul(.62).mul(one(castHard(p).mul(.92)))); L.addAssign(lampFog(p).mul(.85)); // 空の光（二人の影で途切れる）と、技の光
    const q = exp(den.mul(ds).negate()).toVar(); sum.addAssign(L.mul(T_).mul(one(q))); T_.mulAssign(q);
  }); return vec4(sum, T_);
})();
export const soften = src => Fn(() => { const t = texture(src), px = vec2(1).div(vec2(textureSize(t, int(0)))), g = (x, y) => t.sample(screenUV.add(px.mul(vec2(x, y)))).level(0); return g(-1.4, -.6).add(g(.6, -1.4)).add(g(1.4, .6)).add(g(-.6, 1.4)).mul(.19).add(g(0, 0).mul(.24)); })();
// 仕上げの値：色と、奥のぼけの量（透明度に入れて、post.js が読む）
const blurOf = (U, w, k = 1) => { const z = cameraViewMatrix.mul(vec4(w, 1)).z.negate(); return clamp(abs(float(1).div(U.uFocus.x).sub(float(1).div(max(z, .1)))).mul(U.uFocus.x).mul(U.uFocus.y).mul(k), 0, 1); };
const fin = (U, c, w, k = 1) => { const o = air(U, c, w).toVar(); o.assign(mix(o, o.mul(vec3(.16, .13, .26)), uDim)); return vec4(mix(o, uBg, uImp), blurOf(U, w, k).mul(one(uImp))); };
/* ---------- 石の壁・客席・門・垂れ幕 ---------- 頂点：g=光る物の色と倍率 k=(種類 0 焼いた面 1 光る絵 2 光る色, 光の組, 部品 1 左の門 2 右の門, 布のゆれ)。番号は build/bakery.py */
export const arena = (U, { rich }) => {
  const u = var_('vec2', 'gU'), w = var_('vec3', 'gW'), g = var_('vec4', 'gG'), k = var_('vec4', 'gK');
  const vert = Fn(() => {
    const K = attribute('k', 'vec4').mul(255).toVar(), G = attribute('g', 'vec4'), p = attribute('position', 'vec4').xyz.mul(vec3(40.95875, 40.95875, 81.9175)).toVar(), x = p.x.toVar(), z = p.z.toVar();
    If(K.z.greaterThan(.5), () => { const L = K.z.lessThan(1.5), h = select(L, U.uHit.x, U.uHit.y).toVar(), s = select(L, float(-1), float(1)).toVar(); x.addAssign(s.mul(U.uE.add(GATE).add(h.mul(.05).mul(sin(T.mul(71).add(p.y.mul(5)).add(p.z.mul(9)))).mul(smoothstep(0, 1.6, p.y))))); z.addAssign(h.mul(.014).mul(sin(T.mul(83).add(p.y.mul(7))))); }); // 両端の門。ぶつかると震える
    const s = K.w.div(255).toVar(), t = T.mul(1.5).sub(p.x.mul(1.1)).add(p.z.mul(.7)).toVar(); z.addAssign(sin(t).mul(.09).add(sin(t.mul(2.3).add(p.y.mul(2.4))).mul(.045)).mul(s)); x.addAssign(sin(t.mul(.8).add(p.y.mul(1.9))).mul(.05).mul(s)); // 垂れ幕と旗：下ほど、先ほど、大きくなびく
    const y = p.y.add(sin(t.mul(1.9)).mul(.07).mul(s).mul(step(9.5, p.y))), q = vec3(x, y, z).toVar(); u.assign(attribute('auv', 'vec2')); w.assign(q); g.assign(vec4(G.rgb.mul(G.rgb), G.a.mul(6.375))); k.assign(K); return clip(q);
  })();
  const frag = Fn(() => {
    const dN0 = dFdx(w).toVar(), dN1 = dFdy(w).toVar(), kd = k.x, art = U.tA.sample(u).rgb.toVar(), m0 = U.tM.sample(u).rgb, m = m0.mul(m0).toVar(), c = vec3(0).toVar(), L = g.a.mul(select(k.y.lessThan(.5), float(1), select(k.y.lessThan(1.5), U.uPow.y, U.uPow.w))).toVar(); // L=その灯りの、いまの強さ
    If(kd.lessThan(.5), () => { // 焼いた面：空の光に、かがり火・たいまつ・攻撃の光を「何倍か」で足す（tM。build/arena_out.py）。高い所ほど、夕空の紫へ
      c.assign(art.mul(U.uBack).mul(mix(vec3(1.06, 1, .98), vec3(.92, .90, 1.16), smoothstep(2.5, 9, w.y)).add(U.uMc[0].mul(m.r).mul(U.uPow.y)).add(U.uMc[1].mul(m.b).mul(U.uPow.w)).add(U.uHitC.mul(m.g).mul(3.2).mul(inv(6, 18, w.z.negate())))));
    }).ElseIf(kd.lessThan(1.5), () => { c.assign(art.mul(L).mul(.85)); }).Else(() => { c.assign(g.rgb.mul(L)); });
    if (rich) If(kd.lessThan(.5), () => { const n0 = normalize(cross(dN0, dN1)), n = n0.mul(sign(dot(n0, cameraPosition.sub(w)))).toVar(); If(w.z.greaterThan(-3.8), () => { c.mulAssign(one(castSoft(w, { nb: 4, nt: 8, lift: .03 }).mul(smoothstep(0, .25, dot(n, shared.uKey))).mul(.55))); }); c.addAssign(U.tC.sample(u).level(0).rgb.mul(lampLight(w, n))); }); // 二人の影が、門にも落ちる。技の光が、壁を照らす
    { const on = select(w.x.lessThan(0), U.uEnd.x, U.uEnd.y), at = smoothstep(U.uE.sub(.35), U.uE.sub(.05), abs(w.x)).mul(exp(max(w.y, 0).mul(-.75))).mul(exp(abs(w.z.add(.1)).mul(-.55))); c.addAssign(vec3(1.35, .13, .06).mul(on).mul(at).mul(sin(T.mul(5.2)).mul(.14).add(.86)).mul(kd.lessThan(.5).select(1, 0))); } // 壁ぎわに立つと、うしろの壁が赤く照る
    return fin(U, c, w);
  })();
  return { vert, frag };
};
/* ---------- 空 ---------- 日が落ちた直後。地平は残り火の桃と橙、上へ行くほど藍。横に流れる雲の腹が、夕日の色を受ける。星は、高い所にだけ */
export const sky = U => {
  const w = var_('vec3', 'gS'); return { vert: Fn(() => { w.assign(positionGeometry); return clip(positionGeometry); })(), frag: Fn(() => {
    const d = normalize(w.sub(cameraPosition)).toVar(), y = max(d.y, 0).toVar(), west = smoothstep(-.75, .55, d.x).toVar(), low = mix(vec3(.31, .150, .29), vec3(.64, .26, .20), west), c = mix(mix(low, vec3(.200, .155, .38), smoothstep(.12, .36, y)), mix(vec3(.200, .155, .38), vec3(.040, .066, .225), smoothstep(.36, .92, y)), smoothstep(.24, .42, y)).toVar();
    const q = d.xz.div(max(d.y.add(.12), .05)).toVar(), a = U.nz.sample(q.mul(vec2(.030, .085)).add(vec2(T.mul(.0009), .13))).level(0), b = U.nz.sample(q.mul(vec2(.075, .19)).add(vec2(T.mul(.0016), .41))).level(0), v = a.r.mul(.70).add(b.a.mul(.36)).toVar(), cl = smoothstep(.47, .70, v).toVar(), belly = smoothstep(.52, .68, v);
    c.assign(mix(c, mix(mix(vec3(.86, .40, .28), vec3(.45, .25, .42), smoothstep(.16, .55, y)), vec3(.15, .125, .30), belly), cl.mul(.72).mul(smoothstep(.06, .20, y))));
    const s = d.xz.div(d.y.add(.6)).mul(46).toVar(), i = floor(s).toVar(), f = fract(s).sub(.5), r = h21(i).toVar(); c.addAssign(vec3(.75, .80, 1).mul(inv(.02, .11, length(f.sub(vec2(h21(i.add(3.1)), h21(i.add(7.7))).sub(.5).mul(.6))))).mul(step(.93, r)).mul(smoothstep(.45, .85, y)).mul(one(cl)).mul(sin(T.mul(r.mul(2).add(.6)).add(r.mul(90))).mul(.25).add(.75)).mul(.8)); // 星
    return vec4(mix(mix(c, c.mul(vec3(.16, .13, .26)), uDim), uBg, uImp), one(uImp).mul(.9));
  })() };
};
/* ---------- 観客 ---------- 14種類の人（build/crowd.py）を、客席に並べる（seat=場所と向き live=(ずれ, 種類, はしゃぎ具合, 色)）。火と空の光を受け、はずみ、腕を振り、二人のほうを向く。uEx=盛り上がり（当たるほど、はしゃぐ） */
export const crowd = (U, { rich }) => {
  const vN = var_('vec3', 'cN'), vw = var_('vec3', 'cW'), vC = var_('vec3', 'cC'), vH = var_('vec4', 'cH'), vR = var_('vec2', 'cR'), rot = (p, c, a) => { const x = p.x.sub(c.x), y = p.y.sub(c.y), s = sin(a), o = cos(a); return vec2(c.x.add(x.mul(o)).sub(y.mul(s)), c.y.add(x.mul(s)).add(y.mul(o))); };
  const vert = Fn(() => {
    const S = attribute('seat', 'vec4').toVar(), V = attribute('live', 'vec4').toVar(), P = attribute('position', 'vec4').xyz.mul(16.3835).toVar(), n = attribute('n', 'vec4'), col = attribute('c', 'vec4'), w = attribute('w', 'vec4').toVar(), i = int(V.y.add(.5)).mul(3).toVar(), A = U.uP.element(i).toVar(), B = U.uP.element(i.add(1)).toVar(), H = U.uP.element(i.add(2)).toVar(), ph = V.x, ex = U.uEx, e = V.z.mul(ex.mul(.75).add(.25)).toVar(), t = T.mul(fract(ph.mul(7.3)).mul(1.3).add(2.3)).mul(ex.mul(.25).add(1)).add(ph.mul(6.28)).toVar(), h = clamp(P.y.div(1.7), 0, 1.2).toVar(), p = P.toVar(), N = n.xyz.toVar();
    p.assign(vec3(mix(p.xy, rot(p.xy, A.xy, w.x.mul(sin(t)).mul(.30).mul(e)), step(.004, w.x)), p.z)); p.assign(vec3(mix(p.xy, rot(p.xy, B.xy, w.y.mul(sin(t.add(.8).add(ph.mul(2)))).mul(.30).mul(e)), step(.004, w.y)), p.z)); // 腕を振る
    const cy = cos(S.w).toVar(), sy = sin(S.w).toVar(), g = w.z.mul(clamp(atan(U.uLook.sub(S.x), S.z.negate()).sub(S.w), -.75, .75)).negate().toVar(), xz = rot(p.xz, H.xz, g).toVar(), nz = rot(N.xz, vec2(0), g).toVar(); p.assign(vec3(mix(p.x, xz.x, step(.004, w.z)), p.y, mix(p.z, xz.y, step(.004, w.z)))); N.assign(vec3(nz.x, N.y, nz.y)); // 頭は二人を追う
    p.y.addAssign(w.z.mul(sin(t.mul(2))).mul(.006).mul(e).add(abs(sin(t.mul(.5))).mul(.13).mul(e).mul(smoothstep(.35, 1, ex.mul(V.z)))).sub(sin(t).mul(.5).add(.5).mul(.022).mul(e.add(.25)).mul(min(h, 1)))); p.x.addAssign(sin(t.mul(.5).add(ph)).mul(.030).mul(e.add(.3)).add(sin(T.mul(.7).add(ph.mul(9))).mul(.010)).mul(h).mul(h)); // はずむ・揺れる
    const q = vec3(p.x.mul(cy).add(p.z.mul(sy)).add(S.x), p.y.add(S.y), p.z.mul(cy).sub(p.x.mul(sy)).add(S.z)).toVar(); vN.assign(vec3(N.x.mul(cy).add(N.z.mul(sy)), N.y, N.z.mul(cy).sub(N.x.mul(sy)))); vw.assign(q); vC.assign(col.rgb.mul(col.rgb)); vH.assign(vec4(n.w, w.w.mul(2).sub(1), col.w.mul(255), fract(ph.mul(3.7)).add(step(.5, fract(ph.mul(13.1)))))); vR.assign(vec2(V.w, P.y)); return clip(q);
  })();
  const el = (p, r) => { const d = length(p.div(r)); return one(clamp(d.sub(1).div(max(fwidth(d).mul(1.3), 1e-4)).add(.5), 0, 1)); };
  const frag = Fn(() => {
    const V = normalize(cameraPosition.sub(vw)), N0 = normalize(vN), N = N0.mul(select(dot(N0, V).lessThan(0), float(-1), float(1))).toVar(), kind = vH.z, cloth = step(kind, .5), base = mix(vC, mix(vC.mul(vec3(1.15, .92, .80)), vC.mul(vec3(.80, .92, 1.15)), step(.5, vR.x)).mul(mix(.72, 1.2, fract(vR.x.mul(7.7)))), cloth).toVar(), k = smoothstep(.02, .10, dot(N, vec3(-.30, .74, .60)).sub(.12)), f = one(max(dot(N, V), 0)).toVar();
    // 空の藍い光が上から、壁のたいまつの光が下から。遠い段ほど暗く沈める（二人の輪郭が、いちばん強く見えるように）
    const deep = smoothstep(1.6, 4.6, vw.y), fire = U.uPow.w.mul(mix(1, .42, deep)).mul(smoothstep(-.7, .5, N.y.negate().add(N.z.mul(.6)))).mul(mix(1.15, .55, smoothstep(.2, 1.7, vR.y))), ir = vec3(.125, .125, .235).mul(mix(.45, 1.25, k)).add(FIRE2.mul(fire).mul(.17)).toVar(), c = base.mul(ir.mul(1.25)).add(base.mul(U.uHitC).mul(.10)).toVar();
    if (rich) c.addAssign(base.mul(lampLight(vw, N)).mul(.8));
    c.addAssign(mix(vec3(.60, .42, .74), vec3(1, .55, .36), smoothstep(-6, 8, vw.x)).mul(smoothstep(.52, .78, f)).mul(smoothstep(-.1, .6, N.y).mul(.8).add(.2)).mul(.17)); // 空からの、ふちの光
    const bl = step(fract(T.mul(.23).add(vH.w.mul(.61))), .965), q = vec2(abs(vH.x), vH.y), ink = vec3(.030, .016, .045), e1 = el(q.sub(vec2(.285, -.215)), vec2(.070, mix(.018, .092, bl))), e2 = el(q.sub(vec2(.300, -.120)), vec2(.105, .016)).mul(.8), o = step(1, vH.w).mul(smoothstep(.2, .7, U.uEx.add(sin(T.mul(3).add(vH.w.mul(40))).mul(.25)))).toVar(), e4 = el(vec2(vH.x, vH.y.add(.585)), vec2(o.mul(.03).add(.090), o.mul(.060).add(.012)));
    If(kind.greaterThan(.5).and(kind.lessThan(1.5)).and(vH.y.greaterThan(-.95)), () => { c.assign(mix(c, ink.mul(.8), max(e1, e2))); c.assign(mix(c, mix(ink, vec3(.10, .02, .03), o), e4)); }); // 顔
    If(kind.greaterThan(2.5).and(kind.lessThan(3.5)), () => { c.assign(vC.mul(vec3(2.4, 1.6, 1.0)).mul(U.uPow.w)); }); // 手に持ったたいまつの火
    return fin(U, c.mul(U.uCrowd), vw, .8);
  })();
  return { vert, frag };
};
/* ---------- 火 ---------- かがり火・たいまつ。カメラのほうを向く板に、立ちのぼる炎を、三色の塗り分けで描く。position=根もと uv=板の中の場所 sz=(ずれ, 幅, 高さ, 部品 1 左の門 2 右の門) */
const gateX = (U, z) => select(z.w.lessThan(.5), float(0), select(z.w.lessThan(1.5), U.uE.add(GATE).negate(), U.uE.add(GATE)));
export const flame = U => {
  const u = var_('vec2', 'fU'), v = var_('float', 'fV'); return { vert: Fn(() => {
    const z = attribute('sz', 'vec4').toVar(), a = attribute('position', 'vec3').add(vec3(gateX(U, z), 0, 0)), q = attribute('uv', 'vec2'); u.assign(q); v.assign(z.x); return clip(a.add(eyeR().mul(q.x.sub(.5).mul(z.y))).add(vec3(0, q.y.sub(.10).mul(z.z), 0)));
  })(), frag: Fn(() => {
    const x = u.x.sub(.5).mul(2), y = u.y, t = T.mul(1.25).add(v.mul(17)), n1 = U.nz.sample(vec2(x.mul(.085).add(v), y.mul(.13).sub(t.mul(.105)))).level(0).r, n2 = U.nz.sample(vec2(x.mul(.21).add(v.mul(3)), y.mul(.27).sub(t.mul(.215)))).level(0).a, s = x.add(n1.sub(.5).mul(1.7).mul(smoothstep(.05, .9, y))).add(n2.sub(.5).mul(.8).mul(y)).toVar();
    const wd = sqrt(max(one(y), 0)).mul(smoothstep(-.06, .16, y)).mul(.62).mul(n2.mul(.7).add(.62)).toVar(), h = one(abs(s).div(max(wd, .001))).sub(y.mul(.38)).add(n2.sub(.5).mul(.45)).toVar(), aa = clamp(fwidth(h), .02, .30).toVar(), b = z => smoothstep(aa.negate(), aa, h.sub(z)); // h=炎のまん中ほど大きい
    const c = mix(mix(vec3(1.35, .20, .035), vec3(2.6, .82, .10), b(.24)), vec3(4.2, 2.5, .85), b(.50)).toVar(); return vec4(mix(c, c.mul(.45), uDim), b(.02).mul(one(uImp)));
  })() };
};
// 火のまわりの、にじんだ光
export const halo = U => { const u = var_('vec2', 'hU'), g = var_('float', 'hG'); return { vert: Fn(() => { const z = attribute('sz', 'vec4').toVar(), a = attribute('position', 'vec3').add(vec3(gateX(U, z), z.z.mul(.28), 0)), o = attribute('uv', 'vec2').sub(.5).mul(2).toVar(), R = z.z.mul(1.55); u.assign(o); g.assign(select(z.z.greaterThan(.9), U.uPow.y, U.uPow.w)); return clip(a.add(eyeR().mul(o.x.mul(R))).add(eyeU().mul(o.y.mul(R)))); })(),
  frag: Fn(() => { const d = clamp(one(length(u)), 0, 1); return vec4(FIRE2.mul(d.mul(d).mul(d).mul(.42).add(pow(d, 8).mul(.5))).mul(g).mul(one(uImp)).mul(mix(1, .4, uDim)), 1); })() }; };
/* ---------- 火の粉と、砂ぼこりの粒 ---------- 位置は時刻だけから決まる（毎コマの計算はしない）。position=出る場所 sz=(ずれ, 速さ, 大きさ, 種類 0 火の粉 1 砂) */
export const mote = U => { const u = var_('vec2', 'mU'), g = var_('vec4', 'mG'); return { vert: Fn(() => {
  const o = attribute('uv', 'vec2').sub(.5).mul(2).toVar(), z = attribute('sz', 'vec4').toVar(), l = T.mul(z.y).add(z.x).toVar(), t = fract(l).toVar(), k = floor(l).toVar(), r1 = h11(k.mul(.37).add(z.x.mul(31))).toVar(), r2 = h11(k.mul(.71).add(z.x.mul(57))).toVar(), sand = step(.5, z.w).toVar(), up = vec3(sin(t.mul(9).add(r1.mul(40))).mul(.16).add(r1.sub(.5).mul(1.1)).add(.35).mul(t), t.mul(mix(1.7, 3.2, r2)), r2.sub(.5).mul(.8).mul(t)), dr = vec3(t.mul(5).sub(2.5), sin(t.mul(5).add(r1.mul(20))).mul(.16).add(r2.mul(1.2)), r1.sub(.5).mul(3)), p = attribute('position', 'vec3').add(mix(up, dr, sand)), s = z.z.mul(mix(one(t.mul(.6)), 1, sand));
  u.assign(o); g.assign(vec4(mix(vec3(4.2, 1.5, .28).mul(U.uPow.y), vec3(.55, .36, .26), sand), smoothstep(0, .08, t).mul(inv(.55, 1, t)).mul(mix(1, .5, sand)))); return clip(p.add(eyeR().mul(o.x.mul(s))).add(eyeU().mul(o.y.mul(s))));
})(), frag: Fn(() => vec4(g.rgb.mul(mix(1, .4, uDim)), inv(.35, 1, length(u)).mul(g.a).mul(one(uImp))))() }; };
// 砂の煙：地面すれすれを、横へ流れる
export const haze = U => { const w = var_('vec3', 'zW'), u = var_('vec2', 'zU'); return { vert: Fn(() => { w.assign(positionGeometry); u.assign(attribute('uv', 'vec2')); return clip(positionGeometry); })(), frag: Fn(() => { const s = U.nz.sample(vec2(w.x.mul(.055).sub(T.mul(.012)), w.y.mul(.10).add(w.z.mul(.31)))).r, t = U.nz.sample(vec2(w.x.mul(.13).sub(T.mul(.026)), w.y.mul(.21).add(w.z.mul(.17)))).a, a = smoothstep(.42, .78, s.mul(.62).add(t.mul(.48))).mul(smoothstep(0, .22, u.y)).mul(inv(.30, 1, u.y)).mul(inv(.72, 1, abs(u.x.sub(.5)).mul(2))).mul(one(uImp)).mul(mix(1, .3, uDim)), fr = exp(abs(abs(w.x).sub(4.45)).mul(-.9)); return vec4(mix(vec3(.20, .145, .175), FIRE2.mul(.55), fr.mul(.6)), a.mul(.34)); })() }; };
/* ---------- 石舞台と砂地 ---------- 石舞台：輪に並べた敷石。まん中に、交わる剣の紋。二人の立つ帯には、一歩ごとの目盛りを青銅で埋めこむ（間合いが目で測れる）。near=二人の足もと（影あり） でなければ奥 STEP=一歩の幅 */
const sword = v => { const l = abs(v.x).sub(.40), bl = max(abs(v.y).sub(max(v.x.mul(-.035).add(.030), .010)), l), gd = max(abs(v.x.add(.20)).sub(.018), abs(v.y).sub(.085)), pm = length(v.add(vec2(.415, 0))).sub(.034); return min(min(bl, gd), pm); }, swords = p => { const q = vec2(p.x.add(p.y), p.y.sub(p.x)).mul(.70710678).toVar(); return min(sword(q), sword(vec2(q.y.negate(), q.x))); };
export const floorOf = (U, { near, sand, rich, STEP }) => {
  const w = var_('vec3', 'rW'), nz = U.nz, sp = v => nz.sample(v); const vert = Fn(() => { w.assign(positionGeometry); return clip(positionGeometry); })();
  const frag = Fn(() => {
    const p = w.xz.toVar(), V = normalize(cameraPosition.sub(w)).toVar(), px = max(fwidth(p.x), 1e-4).toVar(), N1 = sp(p.mul(.21)).toVar(), a = N1.r, g = sp(p.mul(.61)).g.toVar(), dn = sp(p.mul(.10).add(.31)).a.toVar(), alb = vec3(0).toVar(), gloss = float(0).toVar(), bump = vec2(0).toVar(), hot = vec3(0).toVar();
    if (sand) { const rip = sin(p.y.mul(9).add(a.mul(9)).add(p.x.mul(1.2))).mul(.5).add(.5); alb.assign(mix(vec3(.150, .096, .070), vec3(.255, .172, .118), a).mul(g.mul(.5).add(.72)).mul(mix(1, rip.mul(.24).add(.84), inv(0, .05, px)))); alb.mulAssign(mix(.62, 1, smoothstep(5.98, 6.5, length(p)))); /* 石舞台のかげ */ }
    else {
      const W = .98, R0 = .98, r = length(p).toVar(), i = max(floor(r.sub(R0).div(W)), 0).toVar(), cnt = i.mul(5).add(9).toVar(), uu = atan(p.y, p.x).div(TAU).add(.5).mul(cnt).add(h11(i.add(2.3)).mul(3)).toVar(), core = step(r, R0).toVar(), id = mix(vec2(i.add(3), mod(floor(uu), cnt)), vec2(41, 7), core).toVar(), hs = h21(id).toVar(), fr = fract(r.sub(R0).div(W)).toVar(), fu = fract(uu).toVar(), jr = min(fr, one(fr)).mul(W), ja = min(fu, one(fu)).mul(r.mul(TAU).div(cnt)), wob = N1.b.sub(.5).mul(.022), j = mix(min(jr, ja), float(R0).sub(r), core).add(wob).toVar(), e = px.mul(.9);
      alb.assign(mix(vec3(.146, .138, .154), vec3(.250, .236, .246), a.mul(.55).add(hs.mul(.55))).mul(g.mul(.34).add(.82))); alb.mulAssign(mix(vec3(1.06, .98, .90), vec3(.92, .97, 1.08), hs)); gloss.assign(mix(.35, 1, hs).mul(smoothstep(.25, .62, dn))); // 石ごとに、色とつやが少しずつちがう
      const cr = one(clamp(abs(sp(p.mul(.062).add(.17)).b.sub(.5)).div(max(px, .003)).mul(.50), 0, 1)).mul(smoothstep(.52, .60, dn)); alb.mulAssign(one(cr.mul(.55))); // 細いひび
      const seam = one(smoothstep(.007, e.add(.017), j)).toVar(), lip = smoothstep(.012, .024, j).mul(one(smoothstep(.030, e.add(.052), j))).toVar(); alb.assign(mix(alb, vec3(.034, .026, .036), seam.mul(.92))); alb.mulAssign(lip.mul(.30).add(1)); gloss.mulAssign(one(seam)); // 目地と、すり減った角
      // 青銅の象嵌：紋・二人の立つ帯のふち・一歩ごとの目盛り・外の輪
      const wear = smoothstep(.26, .50, sp(p.mul(.47).add(.25)).r.add(g.sub(.5).mul(.30))), L = .92, ln = d => clamp(d.negate().div(px).add(.5), 0, 1), inn = step(abs(p.x), U.uE.sub(.42)), tk = abs(fract(p.x.div(STEP).add(.5)).sub(.5)).mul(STEP), lane = ln(abs(abs(p.y).sub(L)).sub(.020)), tick = ln(max(tk.sub(.017), abs(abs(p.y).sub(L - .13)).sub(.13))), em = ln(swords(p.div(1.34)).mul(1.34)), ring = ln(abs(r.sub(.80)).sub(.026)).add(ln(abs(r.sub(.70)).sub(.010))).add(ln(abs(r.sub(5.30)).sub(.045))), br = clamp(lane.add(tick).mul(inn).mul(step(.84, r)).add(em).add(ring), 0, 1).mul(wear.mul(.62).add(.38)).toVar();
      alb.assign(mix(alb, mix(vec3(.30, .165, .060), vec3(.46, .29, .115), g), br)); gloss.assign(mix(gloss, 1.5, br)); bump.assign(vec2(N1.b, a).sub(.5).mul(.10));
      // 壁ぎわ：背中が壁につく、いちばん端の一歩。赤い石の帯に斜めの筋、境目に太い線。だれかが立っている間は、赤く光る（uEnd）
      const ed = abs(p.x).sub(U.uE.sub(WALL_)).toVar(), row = ln(r.sub(5.20)), zone = clamp(ed.div(px).add(.5), 0, 1).mul(row).toVar(), dg = abs(fract(abs(p.x).add(p.y).div(.46)).sub(.5)).mul(.46), bar = ln(dg.sub(.075)).mul(zone).toVar(), rim = ln(abs(ed).sub(.040)).mul(row).toVar(), old = wear.mul(.45).add(.55); alb.assign(mix(alb, alb.mul(vec3(1.30, .52, .44)), zone.mul(.9))); alb.assign(mix(alb, vec3(.40, .075, .045), bar.mul(old).mul(.72))); alb.assign(mix(alb, vec3(.72, .30, .12), rim.mul(old))); gloss.assign(mix(gloss, .8, zone.mul(.6)));
      const on = select(p.x.lessThan(0), U.uEnd.x, U.uEnd.y).toVar(), beat = sin(T.mul(5.2)).mul(.16).add(.84); hot.assign(vec3(1.9, .20, .08).mul(on).mul(beat).mul(bar.mul(.34).add(rim.mul(1.2)).add(zone.mul(.10))));
    }
    const q = vec2(p.x.add(12).div(24), one(p.y.add(14).div(22))), on = step(abs(q.x.sub(.5)), .5).mul(step(abs(q.y.sub(.5)), .5)), i0 = U.tR.sample(q).level(0).rgb, m0 = U.tN.sample(q).level(0).rgb, m = m0.mul(m0).mul(on).toVar(), ir = i0.mul(i0).mul(5.4).add(vec3(.10, .09, .15)).add(FIRE.mul(m.r).mul(U.uPow.y).mul(1.35)).add(FIRE2.mul(m.b).mul(U.uPow.w).mul(.75)).add(U.uHitC.mul(m.g).mul(.9)).toVar(), sh = float(0).toVar(), ao = float(1).toVar();
    if (near) {
      for (const s of [-1, 1]) ir.addAssign(FIRE.mul((s < 0 ? U.uHit.x : U.uHit.y).add(1)).mul(U.uPow.y).mul(exp(max(U.uE.sub(p.x.mul(s)), 0).mul(-1.15))).mul(exp(abs(p.y.add(.9)).mul(-.55))).mul(.55)); // 両端の門のたいまつ
      { const o = p.mul(vec2(.24, .40)); ir.addAssign(vec3(.74, .70, .86).mul(exp(dot(o, o).negate())).mul(.62)); } // 上から差す空の光。二人の足もとが、いちばん明るい
      sh.assign(castSoft(w, rich ? {} : { nb: 4, nt: 6 })); Loop({ start: int(0), end: int(8), type: 'int', condition: '<' }, ({ i }) => { const F = U.uFeet.element(i), d = F.xyz.sub(w).toVar(), l = max(dot(d, d), 1e-4).toVar(); ao.mulAssign(one(clamp(F.w.mul(F.w).div(l).mul(1.5).mul(max(d.y.div(sqrt(l)).mul(.75).add(.25), 0)), 0, .90))); }); // 足もとの接地の影（球がふさぐ空の割合）
    }
    const c = alb.mul(ir).mul(mix(vec3(1), vec3(.30, .25, .34), sh)).mul(ao).mul(1.12).toVar(), up = vec3(0, 1, 0);
    if (!sand) { // みがかれた石に、火の光が縦にのびて映る
      const R = reflect(V.negate(), normalize(vec3(bump.x, 1, bump.y))).toVar(), F = pow(one(max(V.y, 0)), 3).mul(.85).add(.10).toVar(), s = vec3(0).toVar(); for (const [x, y, z, k] of [[-4.45, 2.1, -5.9, 1], [4.45, 2.1, -5.9, 1], [-1.96, 3.2, -12.9, .5], [1.96, 3.2, -12.9, .5]]) { const l = normalize(vec3(x, y, z).sub(w)), d = R.sub(l).toVar(); s.addAssign(FIRE2.mul(exp(d.x.mul(d.x).mul(210).add(d.y.mul(d.y).mul(16)).negate())).mul(k)); }
      c.addAssign(s.mul(F).mul(gloss).mul(U.uPow.y).mul(near ? 1.05 : .9).mul(mix(.45, 1, ao)).mul(one(sh.mul(.55)))); c.addAssign(mix(vec3(.24, .16, .30), vec3(.13, .13, .28), clamp(R.y.mul(2), 0, 1)).mul(F).mul(gloss).mul(.22).mul(ao)); // 空の映り
    }
    if (rich) { c.addAssign(alb.mul(lampLight(w, up)).mul(ao).mul(2.0)); if (!sand) c.addAssign(lampShine(w, up, V, 26).mul(gloss).mul(.10).mul(mix(.4, 1, ao))); } // 技の光：床を照らし、石では照り返す
    if (!sand) c.addAssign(hot.mul(mix(.55, 1, ao))); return fin(U, c, w, near ? 0 : 1);
  })();
  return { vert, frag };
};
