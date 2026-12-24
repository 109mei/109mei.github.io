// 舞台の塗り（TSL）：霧と散った光・街・空・見物人・湯気・ぬれた路面。形と焼いた光は stage.js が読み込む。U=外から書きかえる値と絵（stage.js が作る）
import * as THREE from 'three';
import { Fn, If, Loop, abs, atan, attribute, cross, dFdx, dFdy, cameraPosition, cameraViewMatrix, clamp, cos, dot, exp, float, floor, fract, fwidth, int, interleavedGradientNoise, length, max, min, mix, mod, normalize, positionGeometry, pow, reflect, screenCoordinate, screenUV, select, sign, sin, smoothstep, sqrt, step, texture, textureSize, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import { shared } from '../shared.js?v=1224183858';
import { clip } from '../tsl.js?v=1224183858';
import { castHard, castSoft, lampFog, lampLight, lampShine, ringSlope } from '../light.js?v=1224183858';
const { uTime: T, uDim, uImp, uBg, uHaze, uHaze2, uDep } = shared, lin = c => { const q = new THREE.Color(c); return vec3(q.r, q.g, q.b); }, inv = (a, b, x) => float(1).sub(smoothstep(a, b, x)), var_ = varyingProperty;
/* ---------- ノイズの絵 ---------- 継ぎ目のない 256×256。毎回計算するより、ずっと軽く、遠くではひとりでにならされて、ちらつかない。R=雲のむら（はじめの粒が一辺8つ） G=細かい砂 B=なめらかな波（16） A=別のむら（6） */
export const noise = rnd => {
  const N = 256, D = new Uint8Array(N * N * 4), grid = n => ({ n, v: Float32Array.from({ length: n * n }, rnd) }), at = (g, x, y) => { x *= g.n; y *= g.n; const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (u, v) => g.v[(v % g.n) * g.n + u % g.n]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  const A = [8, 16, 32, 64].map(grid), B = [6, 12, 24, 48].map(grid), C = [16, 32].map(grid), G = grid(128), H = grid(256), K = [.52, .27, .14, .07], sum = (L, x, y) => L.reduce((s, g, i) => s + at(g, x, y) * K[i], 0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N, o = (j * N + i) * 4; D[o] = 255 * sum(A, x, y); D[o + 1] = 255 * (at(G, x, y) * .5 + at(H, x, y) * .5); D[o + 2] = 255 * (at(C[0], x, y) * .65 + at(C[1], x, y) * .35); D[o + 3] = 255 * sum(B, x, y); }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
};
/* ---------- 霧と、散った光 ---------- 遠いほど、地面に近いほど濃い。灯りのまわりは、視線の上に散った光を式で足し合わせて、ふくらませる（一様な霧の中の点光源。Sun ほか SIGGRAPH 2005 の考え方の簡単な形） */
const LAMP = [[-4.4, 3.45, -3.2, .30, '#ff2f86', 1], [4.7, 2.9, -3.0, .34, '#58d8ff'], [0, 3.2, -15, .55, '#a06cff'], [-1.5, 4.6, -4.0, .13, '#ff4fa0', 1], [1.6, 4.4, -4.0, .10, '#ffb050'], [0, 2.4, -30, .9, '#ff8ac0']];
const MISTY = [lin(new THREE.Color(.066, .030, .135)), lin(new THREE.Color(.030, .022, .095))];
export const air = (U, c, w) => {
  const o = c.toVar(); If(U.uThick.lessThan(.5), () => {
    const d = w.sub(cameraPosition), l = length(d).toVar(), e = d.div(l).toVar(), y = clamp(w.y.mul(.11), 0, 1).toVar(); o.assign(mix(c, mix(MISTY[0], MISTY[1], y), float(1).sub(exp(max(l.sub(5), 0).mul(-.034).mul(mix(1, .5, y))))));
    for (const [a, b, z, k, col, pink] of LAMP.slice(0, U.lamps)) { const q = cameraPosition.sub(vec3(a, b, z)).toVar(), s = dot(e, q).toVar(), h = sqrt(max(dot(q, q).sub(s.mul(s)), .03)).toVar(), v = atan(l.add(s).div(h)).sub(atan(s.div(h))).div(h).mul(k * .055); o.addAssign(lin(col).mul(pink ? v.mul(U.uPow.y) : v)); }
  }); return o;
};
/* ---------- 光線を進める霧 ---------- 街の絵（奥行きは「ぼけの量」から逆算）の上を、カメラから奥へ少しずつ進み、その場の霧の濃さ・灯り・影を足していく。1/4 の大きさで計算し、ばらつきをならして重ねる
   街灯の光の中では、二人の影が霧に筋を作る。看板・技の光は、まわりの霧をその色に染める。返り値＝(足す光, うしろの見える割合) */
export const fog = (U, bg, n = 22) => Fn(() => {
  const uv = screenUV, C = U.uRay, a = texture(bg).sample(uv).level(0).a, f = U.uFocus.x, far = float(1).sub(a.div(U.uFocus.y)).toVar(), end = min(select(far.lessThan(.03), float(40), f.div(max(far, .03))), 40).toVar(), D = C[0].xyz.add(C[1].xyz.mul(uv.x.mul(2).sub(1))).add(C[2].xyz.mul(float(1).sub(uv.y.mul(2)))).toVar(), s0 = max(f.sub(1.3), .3).toVar(), span = max(end.sub(s0), 0).toVar(), j = interleavedGradientNoise(screenCoordinate.xy).toVar(), sum = vec3(0).toVar(), T_ = float(1).toVar(), last = s0.toVar();
  Loop({ start: int(0), end: int(n), type: 'int', condition: '<' }, ({ i }) => {
    const s = s0.add(span.mul(pow(float(i).add(j).div(n), 1.5))).toVar(), ds = s.sub(last).toVar(), p = C[3].xyz.add(D.mul(s)).toVar(); last.assign(s);
    const h = exp(max(p.y, 0).mul(-.62)), n1 = U.nz.sample(vec2(p.x.mul(.050).add(T.mul(.0042)), p.z.mul(.060).sub(T.mul(.0020)))).level(0).r, n2 = U.nz.sample(vec2(p.x.mul(.085).sub(T.mul(.0030)), p.y.mul(.16).sub(T.mul(.0050)).add(p.z.mul(.041)))).level(0).a, den = h.mul(.80).add(.20).mul(smoothstep(.30, .74, n1.mul(.56).add(n2.mul(.50))).mul(1.25).add(.22)).mul(.060).toVar();
    const L = mix(MISTY[0].mul(1.6), MISTY[1].mul(1.6), clamp(p.y.mul(.11), 0, 1)).toVar(); for (const [x, y, z, k, col, pink] of LAMP) { const d = p.sub(vec3(x, y, z)), v = float(k * 2.6).div(dot(d, d).add(.9)); L.addAssign(lin(col).mul(pink ? v.mul(U.uPow.y) : v)); }
    const o = p.xz.mul(vec2(.24, .36)); L.addAssign(vec3(.62, .66, .86).mul(exp(dot(o, o).negate())).mul(.62).mul(float(1).sub(castHard(p).mul(.92)))); L.addAssign(lampFog(p).mul(.85)); // 街灯（二人の影で途切れる）と、技の光
    const q = exp(den.mul(ds).negate()).toVar(); sum.addAssign(L.mul(T_).mul(float(1).sub(q))); T_.mulAssign(q);
  }); return vec4(sum, T_);
})();
export const soften = src => Fn(() => { const t = texture(src), px = vec2(1).div(vec2(textureSize(t, int(0)))), g = (x, y) => t.sample(screenUV.add(px.mul(vec2(x, y)))).level(0); return g(-1.4, -.6).add(g(.6, -1.4)).add(g(1.4, .6)).add(g(-.6, 1.4)).mul(.19).add(g(0, 0).mul(.24)); })();
// 仕上げの値：色と、奥のぼけの量（透明度に入れて、post.js が読む）
const fin = (U, c, w, k = 1) => { const o = air(U, c, w).toVar(); o.assign(mix(o, o.mul(vec3(.16, .13, .26)), uDim)); const z = cameraViewMatrix.mul(vec4(w, 1)).z.negate(); return vec4(mix(o, uBg, uImp), clamp(abs(float(1).div(U.uFocus.x).sub(float(1).div(max(z, .1)))).mul(U.uFocus.x).mul(U.uFocus.y).mul(k), 0, 1).mul(float(1).sub(uImp))); };
/* ---------- 街 ---------- 頂点：g=ネオンの色と倍率 k=(種類, 光の組, 部品, 横の位置)。種類と部品の番号は build/street.py */
export const street = (U, { wet, rich }) => {
  const u = var_('vec2', 'gU'), w = var_('vec3', 'gW'), g = var_('vec4', 'gG'), k = var_('vec4', 'gK');
  const vert = Fn(() => {
    const K = attribute('k', 'vec4').mul(255).toVar(), G = attribute('g', 'vec4'), p = attribute('position', 'vec4').xyz.mul(vec3(40.95875, 40.95875, 81.9175)).toVar(), x = p.x.toVar(), z = p.z.toVar();
    If(K.z.greaterThan(.5).and(K.z.lessThan(2.5)), () => { const L = K.z.lessThan(1.5), h = select(L, U.uHit.x, U.uHit.y).toVar(), s = select(L, float(-1), float(1)).toVar(); x.addAssign(s.mul(U.uE.add(h.mul(.05).mul(sin(T.mul(71).add(p.y.mul(5)).add(p.z.mul(9)))).mul(smoothstep(0, 1.6, p.y))))); z.addAssign(h.mul(.014).mul(sin(T.mul(83).add(p.y.mul(7))))); }) // 両端の壁。ぶつかると震える
      .ElseIf(K.z.greaterThan(3.5), () => { x.addAssign(U.uCar); }).ElseIf(K.z.greaterThan(2.5), () => { x.addAssign(U.uTrain); });
    const q = vec3(x, p.y, z).toVar(); u.assign(attribute('auv', 'vec2')); w.assign(q); g.assign(vec4(G.rgb.mul(G.rgb), G.a.mul(6.375))); k.assign(K); return clip(q);
  })();
  const frag = Fn(() => {
    const dN0 = dFdx(w).toVar(), dN1 = dFdy(w).toVar(), kd = k.x, art = U.tA.sample(u).rgb.toVar(), m0 = U.tM.sample(u).rgb, m = m0.mul(m0).toVar(), c = vec3(0).toVar(), L = g.a.mul(select(k.y.lessThan(.5), float(1), select(k.y.lessThan(1.5), U.uPow.y, select(k.y.lessThan(2.5), float(1), U.uPow.w)))).mul(select(k.z.greaterThan(.5).and(k.z.lessThan(2.5)), select(k.z.lessThan(1.5), U.uHit.x, U.uHit.y).add(1), float(1))).toVar(); // L=その灯りの、いまの強さ
    If(kd.lessThan(.5).or(kd.greaterThan(2.5).and(kd.lessThan(3.5))), () => { // 焼いた面：いつもの光＋またたく看板の光＋攻撃の光
      c.assign(art.mul(U.uBack).add(U.uMc[0].mul(m.r).mul(U.uPow.y)).add(U.uMc[1].mul(m.b).mul(U.uPow.w)).add(U.uHitC.mul(m.g).mul(inv(4, 16, w.z.negate()))));
      if (wet) If(kd.greaterThan(2.5).and(U.uMs.z.greaterThan(.5)).and(U.uIn.lessThan(.5)), () => { // ぬれた歩道
        const V = normalize(cameraPosition.sub(w)), N = U.nz.sample(w.xz.mul(.81)).level(0), wt = smoothstep(.42, .62, U.nz.sample(w.xz.mul(vec2(.1125, .2)).add(.375)).level(0).r), n = vec2(N.b, N.r).sub(.5).mul(vec2(.012, .030)).toVar(), s = vec2(float(1).sub(screenUV.x), screenUV.y).toVar(), M = v => U.mir.sample(v).level(1).rgb, r = M(s.add(n)).add(M(s.add(n.mul(2)).add(vec2(0, .018)))).add(M(s.sub(n).sub(vec2(0, .022)))).div(3);
        c.assign(mix(c, r, wt.mul(.42).add(.10).mul(pow(max(float(1).sub(V.y), 0), 1.8)).mul(step(.13, w.y)))); });
    }).ElseIf(kd.lessThan(1.5), () => { c.assign(art.mul(L).mul(mix(.46, 1, smoothstep(2.3, 3.0, w.y)))); }) // 光る看板・窓。二人の頭より下にある店の中は、一段沈める（白い服や髪が、店の明かりに溶けないように）
      .ElseIf(kd.lessThan(2.5), () => { c.assign(g.rgb.mul(L)); }) // ネオン管・電球
      .ElseIf(kd.lessThan(4.5), () => { c.assign(art.mul(L).mul(sin(w.y.mul(26).sub(T.mul(2))).mul(.12).add(.82)).mul(inv(0, .06, abs(fract(w.x.mul(.05).sub(w.y.mul(.03)).add(T.mul(.11))).sub(.5))).mul(1.2).add(1))); }) // 奥の大きな画面
      .ElseIf(kd.lessThan(6.5), () => { c.assign(art.mul(L).mul(mix(.04, 1, select(kd.lessThan(5.5), float(1).sub(U.uSig), U.uSig)))); }) // 信号
      .ElseIf(kd.lessThan(7.5), () => { c.assign(art.mul(L).mul(step(.5, fract(k.w.div(255).mul(2.4).sub(T.mul(.9)))).mul(1.1).add(.35))); }) // 矢印の電光板（1秒に1回より遅く流れる）
      .Else(() => { c.assign(g.rgb.mul(L).mul(smoothstep(.35, .5, abs(fract(w.x.mul(.83).sub(T.mul(.45))).sub(.5)).add(.12)).mul(.9).add(.28))); }); // 門の電球：ゆっくり順に光る
    if (rich) If(kd.lessThan(.5).or(kd.greaterThan(2.5).and(kd.lessThan(3.5))), () => { const n0 = normalize(cross(dN0, dN1)), n = n0.mul(sign(dot(n0, cameraPosition.sub(w)))).toVar(); If(w.z.greaterThan(-3.8), () => { c.mulAssign(float(1).sub(castSoft(w, { nb: 4, nt: 8, lift: .03 }).mul(smoothstep(0, .25, dot(n, shared.uKey))).mul(.55))); }); c.addAssign(U.tC.sample(u).level(0).rgb.mul(lampLight(w, n))); }); // 二人の影が、壁や歩道にも落ちる。技の光が、壁や店先を照らす
    return fin(U, c, w);
  })();
  return { vert, frag };
};
/* ---------- 空 ---------- 街の明かりを受けた、低い雲 */
export const sky = U => {
  const w = var_('vec3', 'gS'); return { vert: Fn(() => { w.assign(positionGeometry); return clip(positionGeometry); })(), frag: Fn(() => { const d = normalize(w.sub(cameraPosition)), y = max(d.y, 0).toVar(), q = d.xz.div(max(d.y.add(.10), .05)), c = mix(mix(vec3(.150, .045, .180), vec3(.042, .026, .115), smoothstep(.02, .34, y)), vec3(.010, .010, .045), smoothstep(.25, .85, y)), k = smoothstep(.46, .74, U.nz.sample(q.mul(.069).add(vec2(T.mul(.0005), 0))).level(0).r); const o = mix(c, mix(vec3(.23, .085, .24), vec3(.055, .040, .130), smoothstep(.05, .55, y)), k.mul(.75)).toVar(); return vec4(mix(mix(o, o.mul(vec3(.16, .13, .26)), uDim), uBg, uImp), float(1).sub(uImp).mul(.9)); })() };
};
/* ---------- 見物人 ---------- 一人ずつ違う服・髪・姿勢（build/crowd.py）。街の光を受け、はずみ、腕を振り、二人のほうを向く。uEx=盛り上がり（当たるほど、はしゃぐ） */
export const crowd = (U, { rich }) => {
  const vN = var_('vec3', 'cN'), vw = var_('vec3', 'cW'), vC = var_('vec3', 'cC'), vL = var_('vec3', 'cL'), vM = var_('vec3', 'cM'), vH = var_('vec4', 'cH'), rot = (p, c, a) => { const x = p.x.sub(c.x), y = p.y.sub(c.y), s = sin(a), o = cos(a); return vec2(c.x.add(x.mul(o)).sub(y.mul(s)), c.y.add(x.mul(s)).add(y.mul(o))); };
  const vert = Fn(() => {
    const P = attribute('position', 'vec4').xyz.mul(16.3835), n = attribute('n', 'vec4'), col = attribute('c', 'vec4'), w = attribute('w', 'vec4').toVar(), l = attribute('l', 'vec4'), m = attribute('m', 'vec4').rgb, i = int(l.w.mul(255).add(.5)).mul(3).toVar(), A = U.uP.element(i).toVar(), B = U.uP.element(i.add(1)).toVar(), H = U.uP.element(i.add(2)).toVar(), ph = A.w, ex = U.uEx, e = B.w.mul(ex.mul(.70).add(.30)).toVar(), t = T.mul(fract(ph.mul(7.3)).mul(1.3).add(2.3)).mul(ex.mul(.25).add(1)).add(ph.mul(6.28)).toVar(), h = clamp(P.y.div(1.7), 0, 1.2).toVar(), p = P.toVar(), N = n.xyz.toVar();
    p.assign(vec3(mix(p.xy, rot(p.xy, A.xy, w.x.mul(sin(t)).mul(.24).mul(e)), step(.004, w.x)), p.z)); p.assign(vec3(mix(p.xy, rot(p.xy, B.xy, w.y.mul(sin(t.add(.8).add(ph.mul(2)))).mul(.24).mul(e)), step(.004, w.y)), p.z)); // 腕を振る
    const g = w.z.mul(clamp(atan(H.z.negate(), U.uLook.sub(H.x)).sub(H.w), -.75, .75)).toVar(), xz = rot(p.xz, H.xz, g).toVar(), nz = rot(N.xz, vec2(0), g).toVar(); p.assign(vec3(mix(p.x, xz.x, step(.004, w.z)), p.y, mix(p.z, xz.y, step(.004, w.z)))); N.assign(vec3(nz.x, N.y, nz.y)); // 頭は二人を追う
    p.y.addAssign(w.z.mul(sin(t.mul(2))).mul(.006).mul(e).add(abs(sin(t.mul(.5))).mul(.055).mul(e).mul(smoothstep(.35, 1, ex.mul(B.w)))).sub(sin(t).mul(.5).add(.5).mul(.022).mul(e.add(.25)).mul(min(h, 1)))); p.x.addAssign(sin(t.mul(.5).add(ph)).mul(.030).mul(e.add(.3)).add(sin(T.mul(.7).add(ph.mul(9))).mul(.010)).mul(h).mul(h)); p.z.addAssign(sin(T.mul(.9).add(ph.mul(5))).mul(.010).mul(h).mul(h)); // はずむ・揺れる
    vN.assign(N); vw.assign(p); vC.assign(col.rgb.mul(col.rgb)); vL.assign(l.rgb.mul(l.rgb).mul(4)); vM.assign(m.mul(m)); vH.assign(vec4(n.w, w.w.mul(2).sub(1), col.w.mul(255), fract(ph.mul(3.7)).add(step(.5, fract(ph.mul(13.1)))))); return clip(p);
  })();
  const el = (p, r) => { const d = length(p.div(r)); return float(1).sub(clamp(d.sub(1).div(max(fwidth(d).mul(1.3), 1e-4)).add(.5), 0, 1)); };
  const frag = Fn(() => {
    const V = normalize(cameraPosition.sub(vw)), N0 = normalize(vN), N = N0.mul(select(dot(N0, V).lessThan(0), float(-1), float(1))).toVar(), ir = vL.add(U.uMc[0].mul(vM.x).mul(U.uPow.y)).add(U.uMc[1].mul(vM.z).mul(U.uPow.w)).toVar(), lum = dot(ir, vec3(.3, .5, .2)), k = smoothstep(.02, .10, dot(N, vec3(-.30, .74, .60)).sub(.12)), kind = vH.z, x = cameraViewMatrix.mul(vec4(N, 0)).x.toVar();
    // うしろの店の灯りが強いので、手前の面は沈め、店の側から回りこむ光で輪郭を出す（明るい背景の前の人は、影絵に近く見える）
    const f = float(1).sub(max(dot(N, V), 0)).toVar(), shop = mix(mix(lin('#ff7ab8'), lin('#a878ff'), smoothstep(-2.7, -1.3, vw.x)), lin('#8ae8ff'), smoothstep(1.1, 2.4, vw.x)), c = vC.mul(ir.mul(.40).mul(mix(.72, 1.25, smoothstep(.10, .16, lum))).add(vec3(.092, .084, .150).mul(mix(.42, 1.15, k))).add(U.uHitC.mul(vM.y).mul(1.6))).toVar();
    if (rich) c.addAssign(vC.mul(lampLight(vw, N)).mul(1.1));
    c.addAssign(shop.mul(smoothstep(.50, .74, f)).mul(smoothstep(-.5, .35, N.y).mul(.7).add(.3)).mul(smoothstep(.2, 1.3, vw.y).mul(.7).add(.3)).mul(.42)); c.addAssign(mix(uHaze, uHaze2, step(0, x)).mul(smoothstep(.60, .74, f)).mul(smoothstep(.10, .34, abs(x))).mul(.13));
    const bl = step(fract(T.mul(.23).add(vH.w.mul(.61))), .965), q = vec2(abs(vH.x), vH.y), ink = vec3(.030, .016, .045), e1 = el(q.sub(vec2(.285, -.215)), vec2(.070, mix(.018, .092, bl))), e2 = el(q.sub(vec2(.300, -.120)), vec2(.105, .016)).mul(.8), e3 = el(vec2(vH.x.sub(.02), vH.y).sub(vec2(sign(vH.x).mul(.285), -.180)), vec2(.022, .026)).mul(bl), o = step(1, vH.w).mul(smoothstep(.2, .7, U.uEx.add(sin(T.mul(3).add(vH.w.mul(40))).mul(.25)))).toVar(), e4 = el(vec2(vH.x, vH.y.add(.585)), vec2(o.mul(.03).add(.090), o.mul(.060).add(.012)));
    If(kind.greaterThan(.5).and(kind.lessThan(1.5)).and(vH.y.greaterThan(-.95)), () => { c.assign(mix(c, ink, max(e1, e2))); c.assign(mix(c, vec3(.40, .44, .52), e3)); c.assign(mix(c, mix(ink, vec3(.20, .03, .05), o), e4)); }); // 顔
    If(kind.greaterThan(2.5).and(kind.lessThan(3.5)), () => { c.assign(vC.mul(1.5).add(.2)); }); // 手に持った画面
    return fin(U, c.mul(U.uBack), vw, .8);
  })();
  return { vert, frag };
};
/* ---------- 湯気 ---------- マンホールと店の換気口から立つ。縦に伸びる板に、流れるむらを描く */
export const steam = U => {
  const w = var_('vec3', 'mW'), u = var_('vec2', 'mU'); return { vert: Fn(() => { const p = positionGeometry, q = vec3(p.x.add(sin(T.mul(.5).add(p.y.mul(1.3)).add(p.z)).mul(.10).mul(p.y)), p.y, p.z).toVar(); w.assign(q); u.assign(attribute('uv', 'vec2')); return clip(q); })(),
    frag: Fn(() => { const s = U.nz.sample(vec2(w.x.mul(.13), w.y.mul(.10).sub(T.mul(.040))).add(w.z)).r, t = U.nz.sample(vec2(w.x.mul(.31).add(T.mul(.01)), w.y.mul(.22).sub(T.mul(.075)))).a, x = abs(u.x.sub(.5)).mul(2), a = smoothstep(.40, .74, s.mul(.62).add(t.mul(.48))).mul(inv(.25, 1, x)).mul(smoothstep(0, .10, u.y)).mul(inv(.35, 1, u.y)).mul(float(1).sub(uImp)).mul(mix(1, .3, uDim)); const c = mix(mix(lin('#e86aa8'), lin('#8a72d8'), smoothstep(-3, -1, w.x)), lin('#7ac8e8'), smoothstep(1, 3, w.x)).mul(.36); return vec4(c, a.mul(.46)); })() };
};
/* ---------- ぬれた路面 ---------- 乾いた所は暗く沈み、低い所に水がたまって鏡になる。映り込みは、触れている所から離れるほど、縦に長くぼける
   near=二人の足もと（影・横断歩道・波紋あり） でなければ路地の奥。wet=きれいな段（細かい映り込み） STEP=一歩の幅（横断歩道の縞の一組が、ちょうど一歩） */
export const road = (U, { near, wet, rich, STEP }) => {
  const w = var_('vec3', 'rW'), nz = U.nz, sp = v => nz.sample(v); const vert = Fn(() => { w.assign(positionGeometry); return clip(positionGeometry); })();
  // 軽い段の、二人の映り込み：二人は真横から見た一枚の板のように並んでいるので、見返した先（z=0 の板）の画面の場所を求め、奥行きの絵で人かどうかを見て、一つ前のコマの絵から色を取る
  const card = (G, R, n) => Fn(() => { const t = G.z.div(max(R.z.negate(), .02)), H = G.add(R.mul(t)).toVar(), to = M => { const q = M.mul(vec4(H, 1)); return vec2(q.x.div(q.w).mul(.5).add(.5), q.y.div(q.w).mul(-.5).add(.5)); }, s = to(U.uVP).toVar(), pv = to(U.uPV).sub(s).toVar(), a = vec4(0).toVar(); for (let i = 0; i < 4; i++) { const v = s.add(n.mul(H.y.add(.5))).add(vec2(0, H.y.mul((i - 1.5) * .012))).toVar(), o = step(uDep.sample(v).level(0).r, .99999).mul(step(abs(v.y.sub(.5)), .5)).mul(step(abs(v.x.sub(.5)), .5)); a.addAssign(vec4(U.prev.sample(v.add(pv)).level(0).rgb.mul(o), o)); } return vec4(a.rgb.div(max(a.a, 1e-3)), a.a.mul(.25).mul(inv(.3, 2.3, H.y)).mul(step(.01, G.z)).mul(step(.02, R.z.negate()))); })();
  // 雨の名残り：ときどき落ちるしずくの波紋（波紋の計算をしない側だけ）
  const ring = p => { const g = floor(p), f = fract(p).sub(.5), h = v => fract(sin(dot(v, vec2(127.1, 311.7))).mul(43758.5453)), r = h(g), t = T.mul(.42).add(r.mul(9)), i = floor(t), q = fract(t).toVar(), o = f.sub(vec2(h(g.add(i)), h(g.sub(i))).sub(.5).mul(.55)).toVar(), d = length(o).toVar(), a = d.sub(q.mul(.44)).mul(34); return o.div(max(d, .02)).mul(sin(clamp(a, -6.28, 6.28))).mul(smoothstep(0, .08, q)).mul(float(1).sub(q).pow(2)).mul(step(.62, h(g.add(i.mul(1.7))))).mul(step(d, .5)); };
  const frag = Fn(() => {
    const p = w.xz.toVar(), V = normalize(cameraPosition.sub(w)).toVar(), N1 = sp(p.mul(.16875)).toVar(), a = N1.r, g = sp(p.mul(.453)).g.toVar(), big = sp(p.mul(vec2(.0525, .075)).add(vec2(.5375, .2125))).r, dn = sp(p.mul(.11).add(.31)).a.toVar(), dry = near ? 1 : .60, pud = smoothstep(.545, .640, big.add(a.mul(.07))).mul(dry).toVar(), damp = smoothstep(.30, .60, dn).mul(.55).add(.45), fade = near ? inv(2.4, 7.5, p.y).mul(.55).add(.45) : float(1);
    const alb = mix(vec3(.040, .035, .054), vec3(.082, .075, .104), a).mul(g.mul(.76).add(.62)).mul(mix(1, .55, pud)).toVar(), st = float(0).toVar();
    if (near) {
      const cr = float(1).sub(clamp(abs(sp(p.mul(.052).add(.17)).b.sub(.5)).div(max(fwidth(p.x), .004)).mul(.42), 0, 1)).mul(smoothstep(.50, .58, dn)); alb.mulAssign(float(1).sub(cr.mul(.62))); // 細いひび
      const e = abs(fract(p.x.div(STEP).add(.5)).sub(.5)).mul(STEP), aa = max(fwidth(p.x), 1e-4), wear = sp(p.mul(.6625).add(.25)).r.toVar(), zone = clamp(p.y.add(1.52).div(aa).add(.5), 0, 1).mul(clamp(float(1.9).sub(p.y).div(aa).add(.5), 0, 1)).mul(step(abs(p.x), U.uE.sub(.36)));
      st.assign(clamp(float(.225).sub(e).add(wear.sub(.5).mul(.012)).div(aa).add(.5), 0, 1).mul(zone).mul(smoothstep(.18, .38, wear.mul(.70).add(N1.b.mul(.30)).add(dn.sub(.5).mul(.36)).add(g.sub(.5).mul(.34))).mul(.86).add(.14))); alb.assign(mix(alb, vec3(.225, .218, .268).mul(a.mul(.45).add(.66)).mul(g.mul(.30).add(.80)), st.mul(float(1).sub(pud.mul(.35))))); // 横断歩道。すり減って、下の路面が見える
      const b = abs(p.x).sub(U.uE.sub(.30)), on = step(0, b).mul(step(b, .24)).mul(step(-2.0, p.y)).mul(step(p.y, 2.6)), s = step(.5, fract(p.y.add(abs(p.x)).mul(2.2))); alb.assign(mix(alb, mix(vec3(.026, .018, .045), vec3(.62, .36, .04), s).mul(smoothstep(.34, .5, wear.add(.16)).mul(.45).add(.55)), on.mul(.95))); // 舞台の端の縞
      alb.assign(mix(alb, vec3(.50, .30, .05), step(abs(p.y.add(1.80)), .05).mul(smoothstep(.34, .46, wear.add(.08))).mul(.8)));
    } else { const q0 = p.mul(vec2(1.7, 1.1)), q = vec2(q0.x.add(step(1, mod(floor(q0.y), 2)).mul(.5)), q0.y).toVar(), f = abs(fract(q).sub(.5)); alb.mulAssign(fract(sin(dot(floor(q), vec2(127.1, 311.7))).mul(43758.5453)).mul(.5).add(.8).mul(mix(1, .45, smoothstep(.455, .485, max(f.x, f.y))))); } // 路地の敷石
    const q = vec2(p.x.add(9).div(18), float(1).sub(p.y.add(27.5).div(34))), i0 = U.tR.sample(q).level(0).rgb, m0 = U.tN.sample(q).level(0).rgb, m = m0.mul(m0), ir = i0.mul(i0).mul(4).add(U.uMc[0].mul(m.r).mul(U.uPow.y)).add(U.uMc[1].mul(m.b).mul(U.uPow.w)).add(U.uHitC.mul(m.g)).toVar(), sh = float(0).toVar(), ao = float(1).toVar();
    if (near) {
      ir.addAssign(vec3(1, .10, .32).mul(U.uHit.x.add(.55)).mul(exp(max(p.x.add(U.uE), 0).mul(-1.5))).mul(exp(abs(p.y.add(.9)).mul(-.8))).mul(.5).add(vec3(.06, .62, 1).mul(U.uHit.y.add(.55)).mul(exp(max(U.uE.sub(p.x), 0).mul(-1.5))).mul(exp(abs(p.y.add(.9)).mul(-.8))).mul(.42))); { const o = p.mul(vec2(.26, .42)); ir.addAssign(vec3(.62, .66, .86).mul(exp(dot(o, o).negate())).mul(.55)); } // 両端の壁の灯りと、交差点の街灯
      sh.assign(castSoft(vec3(p.x, 0, p.y), wet ? {} : { nb: 4, nt: 6 })); Loop({ start: int(0), end: int(8), type: 'int', condition: '<' }, ({ i }) => { const F = U.uFeet.element(i), d = F.xyz.sub(w).toVar(), l = max(dot(d, d), 1e-4).toVar(); ao.mulAssign(float(1).sub(clamp(F.w.mul(F.w).div(l).mul(1.5).mul(max(d.y.div(sqrt(l)).mul(.75).add(.25), 0)), 0, .90))); }); // 足もとの接地の影（球がふさぐ空の割合）
    }
    const c = alb.mul(ir).mul(mix(float(1), vec3(.26, .24, .34), sh)).mul(ao).mul(1.5).mul(fade).toVar();
    if (rich) { const up = vec3(0, 1, 0); c.addAssign(alb.mul(lampLight(w, up)).mul(ao).mul(2.2)); c.addAssign(lampShine(w, up, V, 26).mul(mix(.05, .26, pud)).mul(mix(.4, 1, ao))); } // 技の光：路面を照らし、ぬれた所では照り返す
    If(U.uIn.lessThan(.5), () => {
      const D = near ? select(p.y.greaterThan(0), p.y, p.y.add(2.06)) : float(0), fr = pow(max(float(1).sub(V.y), 0), 2.6), F = mix(damp.mul(.30).add(.22), .92, pud).mul(mix(.24, 1, fr)).mul(mix(1, .70, st)).toVar(), B1 = sp(p.mul(vec2(.4375, .225)).add(vec2(T.mul(.0018), 0))), B2 = sp(p.mul(1.94).add(.4)), n = vec2(B1.b, B1.r).sub(.5).mul(mix(.9, .10, pud)).add(vec2(B2.b, B2.r).sub(.5).mul(mix(.8, .02, pud))).toVar(), hot = float(0).toVar();
      if (near && U.wave) { const v = U.wave.sample(vec2(p.x.add(5.12).div(10.24), p.y.add(2.08).div(4.80))).level(0), k = step(abs(p.x), 5.1).mul(step(p.y, 2.70)); n.addAssign(v.zw.mul(k).mul(mix(.55, 1, pud))); hot.assign(clamp(length(v.zw).mul(k), 0, 1)); } else if (near) { const v = ringSlope(p).mul(mix(.55, 1, pud)).toVar(); n.addAssign(v.mul(.8)); hot.assign(clamp(length(v).mul(.6), 0, 1)); if (wet) n.addAssign(ring(p.mul(1.6)).mul(pud).mul(.55)); }
      const r = vec3(0).toVar(); if (wet) {
        const s = vec2(float(1).sub(screenUV.x), screenUV.y).add(n.mul(vec2(.012, .034))).toVar(), l = mix(.040, .011, pud).mul(D.mul(.55).add(.35)).toVar(), lod = U.uMs.w.mul(mix(.90, .38, pud)).mul(clamp(D.mul(.5).add(.30), 0, 1)).toVar(), j = interleavedGradientNoise(screenCoordinate.xy), W = float(0).toVar(), tn = near ? 7 : 4;
        Loop({ start: int(0), end: int(tn), type: 'int', condition: '<' }, ({ i }) => { const k = float(i).add(j).div(tn).mul(2).sub(1).toVar(), b = float(1).sub(k.mul(k).mul(.7)).toVar(); r.addAssign(U.mir.sample(s.add(vec2(k.mul(l).mul(.18), k.mul(l)))).level(lod).rgb.mul(b)); W.addAssign(b); }); r.divAssign(W); r.mulAssign(U.uMs.z);
      } else { const s = vec2(float(1).sub(screenUV.x), screenUV.y).add(n.mul(vec2(.012, .034))), M = v => U.mir.sample(v).level(0).rgb, l = mix(.030, .008, pud).mul(D.mul(.55).add(.35)); r.assign(M(s.add(vec2(0, l))).add(M(s.sub(vec2(0, l)))).mul(.5).mul(U.uMs.z)); if (near) { const K = card(w, reflect(V.negate(), vec3(0, 1, 0)), n.mul(vec2(.010, .022))).toVar(); r.assign(mix(r, K.rgb, K.a.mul(.92))); } }
      r.assign(min(r, vec3(5))); c.assign(c.mul(float(1).sub(F.mul(.55))).add(r.mul(F).mul(mix(.55, 1, ao)).mul(hot.mul(.9).add(1)))); if (near) c.addAssign(ir.mul(hot).mul(.10).mul(ao)); // 波の山は、まわりの光を拾って光る
    });
    return fin(U, c, w, near ? 0 : 1);
  })();
  return { vert, frag };
};
