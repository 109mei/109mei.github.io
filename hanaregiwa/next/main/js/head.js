// 顔と髪：形の読み込み、揺れる髪、表情、専用の塗り。体（toon.js・fighter.js）とは別の網・別の骨組みで動かす
// 形は build/style.py が書き出す（髪の房と、顔の右半分の格子）。塗りの式は gl/face.js・gl/hair.js、人ごとの違いは looks_face.js、調べたことは docs/face.md
import * as THREE from 'three';
import { Fn, If, abs, attribute, buffer, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, cross, distance, dot, exp, float, fwidth, instanceIndex, int, length, max, min, mix, modelWorldMatrix, normalize, screenUV, select, sin, smoothstep, step, storage, uintBitsToFloat, uniformArray, unpack4xU8, unpackSnorm4x8, unpackUnorm4x8, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import { shared, gpu } from './shared.js?v=1224224332';
import { mat, num, v2, v3, v4 } from './tsl.js?v=1224224332';
import paint from './gl/toon.js?v=1224224332';
import { aa, eyes, faceLit, mouth, toHead } from './gl/face.js?v=1224224332';
import { strands } from './gl/hair.js?v=1224224332';
import { faceOf } from './looks_face.js?v=1224224332';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), F = x => float(x), ss = (a, b, x) => a < b ? smoothstep(a, b, x) : F(1).sub(smoothstep(b, a, x)), sst = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, clp = (x, a, b) => Math.min(b, Math.max(a, x));
const HEAD = V(-.004, 1.53, 0), NECK = V(-.012, 1.44, 0); // 作ったときの体の、頭と首の骨の場所
/* ---------- 形 ---------- a(名)=書き出した配列。j.head=[段,列]：顔の右半分の格子から、左半分・三角形・面の向き・骨の重みを作って、髪の網の後ろにつなぐ
   aX=(素材, すみの暗さ, 揺れ, 顔の面なら1・あごの下なら0) aH=(房の幅の中の位置, 根もと→毛先, 乱数, 揺れの組) aG=(毛の流れる向き, つやの出し方) */
export function headGeo(a, j) {
  const [R, C] = j.head, hp = a('hp'), ha = a('ha'), p = a('p'), n0 = p.length / 3, W = C * 2 - 1, nh = R * W, n = n0 + nh, P = new Float32Array(n * 3), N = new Float32Array(n * 3), X = new Uint8Array(n * 4), H = new Uint8Array(n * 4), G = new Int8Array(n * 4), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4);
  for (let i = 0; i < p.length; i++) { P[i] = p[i] / 16000; N[i] = a.n[i] / 127; } const m = a('m'), ao = a('a'), f = a('f'); H.set(a('h')); G.set(a('g')); SI.set(a('si')); SW.set(a('sw')); for (let i = 0; i < n0; i++) { X[i * 4] = m[i]; X[i * 4 + 1] = ao[i]; X[i * 4 + 2] = f[i]; }
  const at = (r, c) => { const k = Math.abs(c - C + 1), o = (r * C + k) * 3; return [hp[o] / 16000, hp[o + 1] / 16000, hp[o + 2] / 16000 * (c < C - 1 ? -1 : 1)]; }, Q = []; for (let r = 0; r < R; r++) for (let c = 0; c < W; c++) Q.push(at(r, c));
  let low = 0; { let y = 9; for (let r = 0; r < R; r++) { const q = Q[r * W + C - 1]; if (q[0] > .055 && q[1] < y) { y = q[1]; low = r; } } low -= 3; } // あごの先の、いちばん低い段の少し手前。そこから下は「あごの下」（いつも影）
  for (let r = 0; r < R; r++) for (let c = 0; c < W; c++) { const i = r * W + c, o = n0 + i, q = Q[i], l = Q[r * W + (c ? c - 1 : W - 2)], rr = Q[r * W + (c < W - 1 ? c + 1 : 1)], u = Q[Math.max(0, r - 1) * W + c], d = Q[Math.min(R - 1, r + 1) * W + c], A = [rr[0] - l[0], rr[1] - l[1], rr[2] - l[2]], B = [d[0] - u[0], d[1] - u[1], d[2] - u[2]]; let x = A[1] * B[2] - A[2] * B[1], y = A[2] * B[0] - A[0] * B[2], z = A[0] * B[1] - A[1] * B[0]; const k = Math.hypot(x, y, z) || 1; if (r === 0) { x = 0; y = k; z = 0; } P.set(q, o * 3); N.set([x / k, y / k, z / k], o * 3); const w = Math.round(sst(q[1], 1.452, 1.505) * 255); SI.set([0, 1, 0, 0], o * 4); SW.set([w, 255 - w, 0, 0], o * 4); X.set([0, ha[r * C + Math.abs(c - C + 1)], 0, r <= low ? 255 : 0], o * 4); }
  { const o = (n0 + (R >> 1) * W + C - 1) * 3; if (N[o] < 0) for (let i = n0 * 3; i < N.length; i++) N[i] = -N[i]; for (let c = 0; c < W; c++) N.set([0, 1, 0], (n0 + c) * 3); }
  const I = [...a('i')], tri = (x, y, z) => { const u = V(P[y * 3] - P[x * 3], P[y * 3 + 1] - P[x * 3 + 1], P[y * 3 + 2] - P[x * 3 + 2]), v = V(P[z * 3] - P[x * 3], P[z * 3 + 1] - P[x * 3 + 1], P[z * 3 + 2] - P[x * 3 + 2]), k = u.cross(v); if (k.lengthSq() < 1e-16) return; if (k.x * (N[x * 3] + N[y * 3]) + k.y * (N[x * 3 + 1] + N[y * 3 + 1]) + k.z * (N[x * 3 + 2] + N[y * 3 + 2]) > 0) I.push(x, y, z); else I.push(x, z, y); };
  for (let r = 0; r < R - 1; r++) for (let c = 0; c < W - 1; c++) { const o = n0 + r * W + c; if (c < C - 1) { tri(o, o + 1, o + W); tri(o + 1, o + W + 1, o + W); } else { tri(o, o + 1, o + W + 1); tri(o, o + W + 1, o + W); } }
  const g = new THREE.BufferGeometry(), put = (k, A, s, nz) => g.setAttribute(k, new THREE.BufferAttribute(A, s, nz)); put('position', P, 3); put('normal', N, 3); put('aX', X, 4, true); put('aH', H, 4, true); put('aG', G, 4, true); put('skinIndex', SI, 4); put('skinWeight', SW, 4, true); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); g.userData = { chains: j.chains || [], fx: j.fx, mk: j.mk }; return g;
}
// 体の網から、前の頭と首の上を抜く（頭と首は、人ごとの物をここで持つ）
const cut = new WeakMap(); export const bare = g => { if (cut.has(g)) return cut.get(g); const P = g.attributes.position.array, B = g.attributes.skinIndex.array, S = g.attributes.skinWeight.array, I = g.index.array, O = [], up = v => { if (P[v * 3 + 1] < 1.446 || Math.abs(P[v * 3 + 2]) > .14) return false; let w = 0; for (let k = 0; k < 4; k++) if (B[v * 4 + k] === 3 || B[v * 4 + k] === 4) w += S[v * 4 + k]; return w > 60; }; for (let i = 0; i < I.length; i += 3) if (!(up(I[i]) || up(I[i + 1]) || up(I[i + 2]))) O.push(I[i], I[i + 1], I[i + 2]); const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(new THREE.BufferAttribute(new I.constructor(O), 1)); cut.set(g, o); return o; };
/* ---------- いまの形 ---------- WebGPU では計算シェーダーで一コマに一度だけ解き（bake）、塗り・線・奥行き・影・割り込みの絵で使い回す。WebGL 2 では、描くたびに頂点で解く */
const fromVertex = () => ({ p0: attribute('position', 'vec3').toVar(), n0: attribute('normal', 'vec3').toVar(), X: attribute('aX', 'vec4'), H: attribute('aH', 'vec4'), G: attribute('aG', 'vec4'), I: vec4(attribute('skinIndex', 'uvec4')).toVar(), S: attribute('skinWeight', 'vec4').toVar() });
const shape = (u, B, q = fromVertex()) => { // 世界の中の場所 w・向き n・毛の流れ t
  const { p0, n0, X, H, G, I, S } = q, M = int(X.x.mul(255).add(.5)).toVar();
  If(M.equal(0).and(p0.x.greaterThan(-.01)), () => { const k = ss(1.5258, 1.5040, p0.y).mul(ss(.0, .055, p0.x)).toVar(); p0.y.subAssign(u.uMouth.x.mul(.0115).mul(k)); p0.x.subAssign(u.uMouth.x.mul(.0032).mul(k)); }); // 口を開けると、あごが下がる
  const p = vec3(0).toVar(), n = vec3(0).toVar(), t = vec3(0).toVar(); for (const k of ['x', 'y', 'z', 'w']) If(S[k].greaterThan(0), () => { const Q = B.element(int(I[k])).toVar(); p.addAssign(Q.mul(vec4(p0, 1)).xyz.mul(S[k])); n.addAssign(Q.mul(vec4(n0, 0)).xyz.mul(S[k])); t.addAssign(Q.mul(vec4(G.xyz, 0)).xyz.mul(S[k])); });
  If(X.z.greaterThan(.004), () => { // 前髪・横の髪：組ごとのばねで、遅れてついてくる。頭の中へは入らない
    const f = X.z.mul(X.z).toVar(), T = shared.uTime, wv = vec3(sin(T.mul(2.1).add(p.x.mul(7)).add(H.z.mul(9))), sin(T.mul(1.7).add(p.z.mul(6))).mul(.3), cos(T.mul(1.9).add(p.y.mul(4)).add(H.z.mul(7)))), d = u.uSway.element(int(H.w.mul(255).add(.5))).mul(H.z.mul(.5).add(.75)).add(shared.uWind.mul(wv.mul(.5).add(.6)).mul(.22)).add(wv.mul(.0030)).mul(f).toVar(), out = p.sub(u.uHO).toVar(); out.assign(normalize(out.sub(u.uUp.mul(dot(out, u.uUp))))); d.subAssign(out.mul(min(dot(d, out).add(.0015), 0))); p.addAssign(d); p.addAssign(u.uUp.mul(dot(d, d).mul(-3))); });
  return { w: p, n: normalize(n).toVar(), t, M, X, H, gw: G.w };
};
const baked = () => { const X = attribute('aX', 'vec4'), T = attribute('cT', 'vec4'); return { w: attribute('cP', 'vec4').xyz.toVar(), n: attribute('cN', 'vec4').xyz.toVar(), t: T.xyz, M: int(X.x.mul(255).add(.5)).toVar(), X, H: attribute('aH', 'vec4'), gw: T.w }; };
const srcs = new WeakMap(), packed = g => { if (!srcs.has(g)) { const A = g.attributes, n = A.position.count, U = new Uint32Array(n * 12), Fl = new Float32Array(U.buffer), Z = new Int8Array(U.buffer), C = new Uint8Array(U.buffer); for (let v = 0; v < n; v++) { for (let k = 0; k < 3; k++) { Fl[v * 12 + k] = A.position.array[v * 3 + k]; Z[v * 48 + 16 + k] = Math.round(A.normal.array[v * 3 + k] * 127); } for (let k = 0; k < 4; k++) { C[v * 48 + 12 + k] = A.aX.array[v * 4 + k]; Z[v * 48 + 20 + k] = A.aG.array[v * 4 + k]; C[v * 48 + 24 + k] = A.skinIndex.array[v * 4 + k]; C[v * 48 + 28 + k] = A.skinWeight.array[v * 4 + k]; C[v * 48 + 32 + k] = A.aH.array[v * 4 + k]; } } srcs.set(g, new THREE.StorageBufferAttribute(U, 4)); } return srcs.get(g); };
function bake(g, u, B) { // もとの形 → その人専用の形と、計算シェーダー。元の値は (場所, aX) (向き, 流れ, 骨の番号, 骨の重み) (aH, 空き…) の三つ組
  const n = g.attributes.position.count, q = new THREE.BufferGeometry(), src = storage(packed(g), 'uvec4', n * 3).toReadOnly(), at = k => { const a = new THREE.StorageBufferAttribute(n, 4); q.setAttribute(k, a); return storage(a, 'vec4', n); }; q.setIndex(g.index); for (const k of ['position', 'aX', 'aH']) q.setAttribute(k, g.attributes[k]); const oP = at('cP'), oN = at('cN'), oT = at('cT');
  return { geo: q, run: Fn(() => { const i = instanceIndex.mul(3), a = src.element(i).toVar(), b = src.element(i.add(1)).toVar(), c = src.element(i.add(2)).toVar(), o = shape(u, B, { p0: uintBitsToFloat(a.xyz).toVar(), X: unpackUnorm4x8(a.w).toVar(), n0: unpackSnorm4x8(b.x).xyz.toVar(), G: unpackSnorm4x8(b.y).toVar(), I: vec4(unpack4xU8(b.z)).toVar(), S: unpackUnorm4x8(b.w).toVar(), H: unpackUnorm4x8(c.x).toVar() }); oP.element(instanceIndex).assign(vec4(o.w, 0)); oN.element(instanceIndex).assign(vec4(o.n, 0)); oT.element(instanceIndex).assign(vec4(o.t, o.gw)); })().compute(n) };
}
/* ---------- 塗り ---------- */
const tN = varyingProperty('vec3', 'hN'), tW = varyingProperty('vec3', 'hW'), tB = varyingProperty('vec3', 'hB'), tT = varyingProperty('vec3', 'hT'), tH = varyingProperty('vec4', 'hH'), tX = varyingProperty('vec4', 'hX'), tG = varyingProperty('float', 'hG'); // tX=(素材, すみの暗さ, 目からの奥行き, 顔の面) tG=つやの出し方（1=頭の丸みの輪 0=なし −1=長く垂れた房の、根もと近くの輪）
const place = (make, u, line) => Fn(() => {
  const { w, n, t, M, X, H, gw } = make(), q = attribute('position', 'vec3'), eye = cameraPosition; tB.assign(q); tN.assign(n); tT.assign(t); tW.assign(w); tH.assign(vec4(H.x.sub(.5).mul(2.5), H.y, H.z, H.w)); tG.assign(gw);
  // 線：筆で引いたように、毛先へ細くする
  if (line) { const e = normalize(eye.sub(w)), hair = M.equal(4), th = select(M.equal(0), .52, select(hair, F(.98).sub(H.y.mul(H.y).mul(H.y).mul(.62)), .62)), br = sin(q.x.mul(29).add(sin(q.y.mul(19)).mul(2.2)).add(q.z.mul(23))).mul(.16).add(1); w.addAssign(n.mul(u.uW.mul(clamp(distance(eye, w), 1.6, 14)).mul(th).mul(br))); w.subAssign(e.mul(.0008)); }
  If(w.y.lessThan(.014), () => { w.y.assign(exp(w.y.sub(.014).div(.014)).mul(.014)); });
  const v = cameraViewMatrix.mul(vec4(w, 1)).toVar(); tX.assign(vec4(X.x.mul(255), X.y, v.z.negate(), X.w)); return cameraProjectionMatrix.mul(v);
})();
const kit = u => paint({ ...shared, ...u }, { vN: tN, vW: tW, vBind: tB, vBN: tN, vAO: tX.y, vMat: int(tX.x.add(.5)).toVar(), vZ: tX.z, AT: screenUV, EYE: cameraPosition, VIEW: cameraViewMatrix });
// 線：髪は、すぐ後ろの面まで 5mm より近い所（となりの房と重なる所）では引かない。重なりの境に点々が出ないように、後ろとの差で、線をすっと終わらせる
const lineF = (u, C) => Fn(() => { const K = kit(u), M = int(tX.x.add(.5)).toVar(), sh = u.uShd.element(M); M.equal(4).and(shared.uScr.w.greaterThan(.5)).and(K.zAt(screenUV).sub(tX.z).lessThan(.005)).discard(); return vec4(K.air(select(M.equal(0), mix(u.uLine, sh.mul(vec3(.50, .34, .36)), .62), select(M.equal(4), mix(u.uLine, sh.mul(C.hair.dark ? 1.15 : .42), C.hair.dark ? .45 : .62), mix(u.uLine, sh.mul(.40), .5)))), 1); })();
const colour = (u, C) => Fn(() => {
  const K = kit(u), M = int(tX.x.add(.5)).toVar(), E = cameraPosition, VV = normalize(E.sub(tW)).toVar(), N0 = normalize(tN), N = N0.mul(select(dot(N0, VV).lessThan(-.05), -1, 1)).toVar(), lit = u.uPal.element(M).toVar(), shd = (C.shd ? select(M.equal(4), vec3(...C.shd), u.uShd.element(M)) : u.uShd.element(M)).toVar(), ao = tX.y, skin = M.equal(0), hair = M.equal(4), key = shared.uKey, sc = shared.uScr;
  const loc = d => vec3(dot(d, u.uFwd), dot(d, u.uUp), dot(d, u.uRgt)), kf = normalize(vec3(key.x, 0, key.z).add(u.uFwd.mul(.66))), Lh = vec3(dot(kf, u.uFwd), dot(key, u.uUp), dot(kf, u.uRgt)).toVar(), Vh = loc(VV).toVar(), p = toHead(tB).toVar(), face = tX.w.toVar(), px = sc.z.div(max(tX.z, .05)).toVar(); // px=1m が何画素か
  // 光の当たる所：髪は面の向きと丸みから、顔は決めた形（faceLit）から、首はまわりの丸みから
  const kh = normalize(key.mul(vec3(1, .72, 1)).add(u.uFwd.mul(.42))), t = dot(N, kh).mul(.5).add(.5).add(ao.sub(1).mul(.30)).toVar(), s = smoothstep(-.012, .012, t.sub(C.hair.cut ?? .50)).toVar();
  If(skin, () => {
    const w = max(fwidth(p.z).mul(14), .012), f = smoothstep(w.negate(), w, faceLit(C)(p, Lh)), body = smoothstep(-.012, .012, dot(N, kh).mul(.5).add(.5).add(ao.sub(1).mul(.22)).sub(.47)), ear = aa(F(.0705).sub(abs(p.z))).mul(step(p.x, .012)).mul(step(face, .02)), side = clamp(dot(normalize(vec2(p.x.add(.014), p.z.mul(1.05))), normalize(Lh.xz)), -1, 1);
    const under = aa(p.y.sub(F(1.4785).sub(side.mul(.0060)).sub(p.x.mul(.16)))), neck = min(under, smoothstep(-.02, .02, side.add(.28))); s.assign(mix(neck, f, smoothstep(.45, .55, face))); s.assign(mix(s, body, ear)); // 首：あごの影が、丸みに沿ってまるく落ちる
  });
  // 前髪・横の髪・えりの落ち影：画面の上で、光のほうへずらした所の奥行きを、面の傾きから見こまれる奥行きと比べる。影をのばす長さを3段、それぞれまわりの4点でならして、ふちのギザギザをなくす
  If(sc.w.greaterThan(.5), () => {
    const l0 = normalize(K.scr(key.add(u.uUp.mul(.35)))), ln = select(skin, .0125, .0105), l = l0.mul(sc.xy).mul(px).mul(ln).toVar(), a = select(skin, .0085, .0125), b = select(skin, .15, .10), g = clamp(dot(K.scr(N), l0).mul(ln).div(max(dot(N, VV), .22)), -.045, .045).toVar(), rr = sc.xy.mul(clamp(px.mul(.0009), .8, 3)), at = (k, D) => D.map(([x, y]) => K.over(screenUV.add(l.mul(k)).add(vec2(x, y).mul(rr)), tX.z.add(g.mul(k)), a, b)).reduce((p, q) => p.add(q));
    const o = at(1, [[1, 0], [0, 1], [-1, 0], [0, -1]]), o2 = at(.70, [[.7, .7], [-.7, .7], [-.7, -.7], [.7, -.7]]), o3 = at(.42, [[1, 0], [0, 1], [-1, 0], [0, -1]]); s.mulAssign(F(1).sub(smoothstep(.8, 3.2, max(max(o, o2), o3))));
  });
  const c = mix(shd, lit, s).toVar(), ey = F(0).toVar();
  If(skin, () => { // 肌：日なたと影のさかいに、血の色の細い帯
    c.assign(mix(c, mix(lit, vec3(1, .30, .22), .30), s.mul(F(1).sub(s)).mul(4).mul(.55)));
    If(p.x.greaterThan(.018).and(face.greaterThan(.5)), () => { c.assign(mouth(C, u, u)(c, p, Vh, shd)); const e = eyes(C, u, u)(p, Vh, Lh, vec2(1, 1)).toVar(); c.assign(mix(c, e.xyz.mul(mix(vec3(.86, .82, .94), vec3(1), s)), e.w)); ey.assign(e.w); });
  }).ElseIf(hair, () => {
    c.assign(strands(C.hair, u)(N, normalize(tT), VV, kh, vec4(tH.xyz, tG), s, ao, lit, shd));
    // 前髪の向こうの目とまゆ：髪の上の点から、目線をのばして顔の面に当て、そこの目をうすく重ねる
    If(p.x.greaterThan(.040).and(p.y.greaterThan(1.545)).and(p.y.lessThan(1.625)), () => {
      const [a0, a1, a2, a3] = C.fx, tt = F(0).toVar(); for (let i = 0; i < 4; i++) { const h = p.sub(Vh.mul(tt)).toVar(), z2 = h.z.mul(h.z).toVar(), f = h.x.sub(F(a0).add(z2.mul(a1)).add(z2.mul(z2).mul(a2)).add(h.y.sub(1.575).mul(a3))), df = Vh.x.negate().add(Vh.y.mul(a3)).add(Vh.z.mul(h.z).mul(z2.mul(4 * a2).add(2 * a1))); tt.assign(clamp(tt.sub(f.div(min(df, -.12))), -.03, .16)); }
      const h = p.sub(Vh.mul(tt)).toVar(), ok = step(0, tt).mul(ss(.060, .035, tt)).mul(step(abs(h.z), .066)).mul(ss(.05, .25, Vh.x)); const e = eyes(C, u, u)(h, Vh, Lh, vec2(C.hair.see ?? .5, C.hair.seeB ?? .92)).toVar(); c.assign(mix(c, e.xyz, e.w.mul(ok)));
    });
  }).Else(() => { c.assign(mix(c, shd.mul(.70), ss(.34, .26, ao).mul(.8))); });
  // 街の明かりの縁：顔の正面では細く弱く、髪では太く
  const n2 = K.scr(N).toVar(), side = smoothstep(.16, .42, abs(n2.x)), rim = F(0).toVar(), neon = mix(shared.uHaze, shared.uHaze2, step(0, n2.x));
  If(sc.w.greaterThan(.5), () => { const o = n2.div(max(length(n2), 1e-3)).mul(sc.xy).mul(max(px.mul(select(hair, .0056, .0028)), 1.1)); for (const k of [.7, 1, 1.3]) rim.addAssign(step(.10, K.zAt(screenUV.add(o.mul(k))).sub(tX.z))); rim.divAssign(3); }).Else(() => { rim.assign(smoothstep(.62, .65, F(1).sub(max(dot(N, VV), 0)))); });
  c.assign(mix(c, mix(lit, neon, .78).add(.05), rim.mul(side).mul(select(skin, .32, .74)).mul(F(1).sub(ey)))); return vec4(K.air(c), 1);
})();
/* ---------- 表情 ---------- open 目の開き wink カメラの側の目だけつぶる smile 笑う目 by まゆの上下 ba 怒り（内がわを下げる） bs 困り（内がわを上げる） mo 口の開き mw 口の幅 mc 口のはし（＋上） cl 歯の食いしばり ir 瞳の大きさ */
export const FACES = {
  calm: { open: 1, wink: 0, smile: 0, by: 0, ba: 0, bs: 0, mo: 0, mw: 1, mc: 0, cl: 0, ir: 1 },
  focus: { open: .88, wink: 0, smile: 0, by: -.0014, ba: .0036, bs: 0, mo: 0, mw: .92, mc: -.0008, cl: 0, ir: 1 }, // 構え：きりっと
  shout: { open: 1.06, wink: 0, smile: 0, by: .0004, ba: .0058, bs: 0, mo: 1.18, mw: 1.30, mc: .0004, cl: 0, ir: .93 }, // 攻める：口を開けて叫ぶ
  hurt: { open: .62, wink: 1, smile: 0, by: -.0010, ba: .0030, bs: .0012, mo: .92, mw: 1.24, mc: -.0010, cl: 1, ir: .96 }, // 受けた：片目をつぶって、歯を食いしばる
  tired: { open: .72, wink: 0, smile: 0, by: -.0006, ba: 0, bs: .0030, mo: .34, mw: .72, mc: -.0004, cl: 0, ir: 1 },
  smirk: { open: .90, wink: 0, smile: .30, by: .0004, ba: .0022, bs: 0, mo: 0, mw: 1.14, mc: .0026, cl: 0, ir: 1 },
  shock: { open: 1.16, wink: 0, smile: 0, by: .0044, bs: .0016, ba: 0, mo: .46, mw: .60, mc: 0, cl: 0, ir: .80 },
  joy: { open: 0, wink: 0, smile: 1, by: .0030, ba: 0, bs: 0, mo: .66, mw: 1.10, mc: .0030, cl: 0, ir: 1 },
};
/* ---------- 一人ぶんの顔と髪 ---------- */
export class Head {
  // id=人の名 look=見た目 geo=髪と顔の網 u=体の塗りの値（色・線・光は、体と同じ箱を使う） b=体格（build.js）
  constructor(id, look, geo, u, b) {
    this.look = look; this.geo = geo; this.b = b; const C = this.C = { ...faceOf(id, look, geo.userData.mk), fx: geo.userData.fx };
    this.u = { ...u, uEye: v4(1, 1, 0, 1), uLook: v2(), uBr: v3(), uMouth: v4(0, 1, 0, 0), uUp: v3(0, 1, 0), uHO: v3(), uSway: uniformArray([V(), V(), V(), V()], 'vec3') };
    const ch = this.chains = geo.userData.chains.map(c => ({ ...c, q: c.p.map(a => V(...a).sub(HEAD)) })); let nb = 2; for (const c of ch) nb = Math.max(nb, c.b + c.p.length - 1);
    this.bones = Array.from({ length: nb }, () => { const o = new THREE.Bone(); o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; return o; }); this.inv = this.bones.map(() => new THREE.Matrix4()); this.inv[0].makeTranslation(-HEAD.x, -HEAD.y, -HEAD.z); this.inv[1].makeTranslation(-NECK.x, -NECK.y, -NECK.z); for (const c of ch) c.p.slice(0, -1).forEach((a, i) => this.inv[c.b + i].makeTranslation(-a[0], -a[1], -a[2]));
    this.skel = new THREE.Skeleton(this.bones, this.inv); const B = buffer(this.skel.boneMatrices, 'mat4', nb), w = this.u, q = gpu.on ? bake(geo, w, B) : { geo, run: null }, make = gpu.on ? baked : () => shape(w, B), side = THREE.DoubleSide; this.now = q.geo; this.run = q.run;
    this.body = mat({ side, vert: place(make, w, false), frag: colour(w, C), castShadowPositionNode: gpu.on ? attribute('cP', 'vec4').xyz : Fn(() => shape(w, B).w)() }); this.line = mat({ side: THREE.BackSide, vert: place(make, w, true), frag: lineF(w, C) }); this.depth = mat({ side, vert: place(make, w, false), frag: vec4(1), colorWrite: false });
    for (const c of ch) { c.x = c.q.map(o => o.clone()); c.v = c.q.map(() => V()); c.d = c.q.slice(1).map((o, i) => o.clone().sub(c.q[i])); c.l = c.d.map(d => d.length()); c.d.forEach(d => d.normalize()); }
    this.sw = [V(-.10, .06, 0), V(.10, .09, 0), V(.03, .04, .10), V(.03, .04, -.10)].map(at => ({ at, x: V(), v: V(), p: V(), o: V() })); // 揺れの組：0 うしろ 1 前髪 2 右の横髪 3 左の横髪（at=頭から見た付け根）
    this.want = { ...FACES.calm }; this.cur = { ...FACES.calm }; this.base = 'calm'; this.mood = null; this.moodT = 0; this.blinkT = 1 + Math.random() * 3; this.look2 = [0, 0]; this.t = Math.random() * 9;
  }
  // 剣士 f に取り付ける：塗り・線・奥行きの網、残像
  join(f, scene, back, ghostMaterial) {
    const add = (g, m, to, L) => { const o = new THREE.Mesh(g, m); o.frustumCulled = o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; to.add(o); L.push(o); return o; }; add(this.now, this.body, scene, f.meshes).castShadow = true; add(this.now, this.line, scene, f.meshes); if (back) add(this.now, this.depth, back, f.depths ||= []);
    this.f = f; this.haunt(f.ghost, scene, ghostMaterial);
  }
  // 残像 g に、頭と髪も写るようにする
  haunt(g, scene, ghostMaterial) {
    const add = (g, m, to, L) => { const o = new THREE.Mesh(g, m); o.frustumCulled = o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; to.add(o); L.push(o); return o; }, A = this.geo.attributes, q = new THREE.BufferGeometry(), bones = this.bones.map(() => { const o = new THREE.Bone(); o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; return o; }), skel = new THREE.Skeleton(bones, this.inv), m = ghostMaterial(this.look, skel), go = g.go.bind(g), up = g.update.bind(g), a = m.uniforms, b = g.m.uniforms; for (const k of ['position', 'normal', 'aX', 'skinIndex', 'skinWeight']) q.setAttribute(k, A[k]); q.setAttribute('aP', A.position); q.setAttribute('aN', A.normal); q.setIndex(this.geo.index); const o = add(q, m, scene, g.ms); o.renderOrder = 4; o.visible = false;
    g.go = w => { go(w); bones.forEach((x, i) => x.matrixWorld.copy(this.bones[i].matrixWorld)); skel.update(); a.s.value = b.s.value; a.uDrift.value.copy(b.uDrift.value); a.t.value = 0; }; g.update = dt => { up(dt); a.t.value = b.t.value; };
  }
  /* ---- 表情 ---- name=FACES の名 sec=続く秒数（すぎると、ふだんの顔へ戻る） */
  face(name, sec = .6) { if (!FACES[name]) return; this.mood = name; this.moodT = sec; }
  feel(dt, foe) {
    this.t += dt; if (this.mood && (this.moodT -= dt) <= 0) this.mood = null; const to = FACES[this.mood || this.base], c = this.cur, k = 1 - Math.exp(-dt * (this.mood ? 26 : 11)), u = this.u; for (const i in to) c[i] += (to[i] - c[i]) * k;
    // まばたき：2〜5秒に一度。ときどき、続けて二度
    this.blinkT -= dt; let bl = 1; if (this.blinkT < .15) { const x = this.blinkT / .15; bl = x > .62 ? (x - .62) / .38 : x > .38 ? 0 : 1 - Math.max(0, x) / .38; bl = clp(bl, 0, 1); if (this.blinkT <= 0) this.blinkT = Math.random() < .18 ? .24 : 2.0 + Math.random() * 3.2; } if (to.open < .3) bl = 1;
    // 目は、相手の顔を見る。ときどき、わずかに動く
    const H = this.bones[0].matrixWorld, L = this.look2, sx = Math.sin(this.t * .9) + Math.sin(this.t * 2.3 + 1), jx = (sx > 1.55 ? .16 : 0); let lx = 0, ly = 0; if (foe && foe.y > -5) { const d = this._d ||= V(); d.copy(foe).sub(u.uHO.value).normalize(); const f = d.dot(u.uFwd.value); if (f > .1) { lx = clp(d.dot(u.uRgt.value) / f * 1.6, -1, 1); ly = clp(d.dot(u.uUp.value) / f * 1.6, -.8, .8); } } const q = 1 - Math.exp(-dt * 16); L[0] += (lx + jx - L[0]) * q; L[1] += (ly - L[1]) * q;
    const breath = this.base === 'tired' && !this.mood ? .5 + .5 * Math.sin(this.t * 5.2) : 0; u.uEye.value.set(c.open * bl * (1 - c.wink), c.open * bl, c.smile, c.ir); /* x=カメラの側の目 */ u.uLook.value.set(L[0], L[1]); u.uBr.value.set(c.by, c.ba + (this.C.brow.ba ?? .0010), c.bs); u.uMouth.value.set(c.mo * (1 - .35 * breath), c.mw, c.mc, c.cl);
  }
  // 体の骨のあとに、毎コマ呼ぶ。B=体の骨の行列 dt=秒 fresh=姿勢が飛んだ（揺れを止めて置き直す）
  // sg=-1 なら、左右を返して描く（fighter.js の turn）。計算は元の向きで行い、最後に奥行きの向きだけを逆にする
  update(B, dt, fresh, sg = 1) {
    const H = B.head, M = this.bones, u = this.u, b = this.b; M[0].matrixWorld.copy(H); M[1].matrixWorld.copy(B.neck).scale((this._k ||= V()).set(b.nk, b.neck, b.nk)); u.uFwd.value.set(1, 0, 0).transformDirection(H); u.uUp.value.set(0, 1, 0).transformDirection(H); u.uRgt.value.set(0, 0, 1).transformDirection(H); u.uHO.value.set(0, .08, 0).applyMatrix4(H);
    const still = fresh || !(dt > 0); this.locks(H, still ? 0 : dt, fresh); for (const c of this.chains) this.hang(c, B, still ? 0 : dt, fresh); if (dt > 0) this.feel(dt, this.f?.u.uFoe.value[2]);
    this.sw.forEach((s, i) => { const S = u.uSway.array[i].copy(s.o); S.z *= sg; }); if (sg < 0) { const Z = (this._z ||= new THREE.Matrix4()).makeScale(1, 1, -1); for (const m of M) m.matrixWorld.premultiply(Z); for (const k of ['uFwd', 'uUp', 'uRgt', 'uHO']) u[k].value.z *= -1; }
  }
  // 短い髪：組ごとに一つの重り。付け根の動きに遅れてつき、2〜3回ゆれて収まる（固有の揺れ 2.6 回/秒・減り .30）
  locks(H, dt, fresh) {
    const a = this._a ||= V(), g = this._g ||= V(), down = this._dn ||= V(); down.set(0, -1, 0).sub(g.set(0, -1, 0).transformDirection(H)).multiplyScalar(.055); const fw = (this._fw ||= V()).set(1, 0, 0).transformDirection(H), front = (o, i) => { const k = o.dot(fw), m = [.012, .010, .003, .003][i]; if (k > m) o.addScaledVector(fw, m - k); }; // 頭が傾くと、重さで下へ寄る。ただし、顔の前へは出さない（横髪が、くちばしのように見えないように）
    this.sw.forEach((s, i) => { a.copy(s.at).applyMatrix4(H).add(down); if (fresh || dt <= 0 && !s.on) { s.on = true; s.p.copy(a); s.x.copy(a); s.v.set(0, 0, 0); s.o.copy(down).multiplyScalar(i ? .5 : .9); front(s.o, i); return; } if (dt <= 0) return; const w = i === 1 ? 17.5 : 14, z = .30, n = Math.max(1, Math.ceil(dt / .007)), h = dt / n; for (let k = 1; k <= n; k++) { g.lerpVectors(s.p, a, k / n).sub(s.x).multiplyScalar(w * w).addScaledVector(s.v, -2 * z * w); s.v.addScaledVector(g, h); s.x.addScaledVector(s.v, h); } s.p.copy(a); s.o.copy(s.x).sub(a).multiplyScalar(.55).addScaledVector(down, i ? .5 : .9); front(s.o, i); s.o.clampLength(0, [.050, .024, .028, .028][i]); });
  }
  // 長い髪：節をつないだ鎖。頭の動きの7割には、いっしょについて動き、残りの3割だけ遅れてなびく（全部を受けると、踏みこむたびに棒のように真横へ伸び、止まると顔へかぶさる）。
  // 節ごとに、元の垂れ方からの曲がりに限りがあり、顔の前へは出ない。頭・首・肩・背中・地面の外で止まる
  hang(c, B, dt, fresh) {
    const H = B.head, S = this._s ||= Array.from({ length: 12 }, () => V()), [d, e, g, hc, nk, ch, hp, h, sc, sr, sl, r0] = S, R = this._r ||= new THREE.Quaternion(), Y = this._y ||= new THREE.Quaternion(), qa = this._q ||= new THREE.Quaternion(), Hi = this._hi ||= new THREE.Matrix4(), M = this._m ||= new THREE.Matrix4(), X = c.x, W = c.v, n = X.length - 1; H.decompose(d, R, sc); const k = sc.x; e.set(1, 0, 0).applyQuaternion(R); Y.setFromAxisAngle(d.set(0, 1, 0), Math.atan2(-e.z, e.x)); // Y=頭の向き（左右だけ）
    h.copy(c.q[0]).applyMatrix4(H); const rest = (i, o) => { const f = [.62, .36, .22, .15, .12, .1][i]; return o.copy(c.d[i]).applyQuaternion(Y).multiplyScalar(1 - f).addScaledVector(g.copy(c.d[i]).applyQuaternion(R), f).normalize(); };
    if (fresh || !c.on) { c.on = true; X[0].copy(h); for (let i = 1; i <= n; i++) { X[i].copy(X[i - 1]).addScaledVector(rest(i - 1, d), c.l[i - 1] * k); W[i].set(0, 0, 0); } (c.H0 ||= new THREE.Matrix4()).copy(H); c.D ||= X.map(() => V()); } hc.set(0, .075, 0).applyMatrix4(H); nk.setFromMatrixPosition(B.neck); ch.setFromMatrixPosition(B.chest); hp.setFromMatrixPosition(B.hips); sr.setFromMatrixPosition(B.uaR); sl.setFromMatrixPosition(B.uaL);
    const steps = fresh ? 30 : dt > 0 ? Math.max(1, Math.ceil(dt / .007)) : 0, dq = fresh ? .02 : dt / Math.max(1, steps), p0 = this._p ||= V(); p0.copy(X[0]); const hr = (c.r ?? .012) * k, b = this.b;
    if (steps && !fresh) { M.copy(c.H0).invert().premultiply(H); for (let i = 1; i <= n; i++) { const f = 1 - [.22, .28, .33, .38, .42, .45][i - 1]; c.D[i].copy(X[i]).applyMatrix4(M).sub(X[i]).multiplyScalar(f / steps); } } else for (const q of c.D) q.set(0, 0, 0); if (steps) c.H0.copy(H); Hi.copy(H).invert();
    for (let s = 1; s <= steps; s++) {
      X[0].lerpVectors(p0, h, s / steps); for (let i = 1; i <= n; i++) {
        X[i].add(c.D[i]); const w = (c.k ?? 11) * [1.15, .90, .74, .64, .58, .54][i - 1], z = fresh ? 1.2 : Math.max(.42, c.z ?? .42), L = c.l[i - 1] * k; rest(i - 1, d); r0.copy(d); d.multiplyScalar(L).add(X[i - 1]); e.copy(d).sub(X[i]).multiplyScalar(w * w).addScaledVector(W[i], -2 * z * w); { const up = X[i].y - d.y; if (up > 0) e.y -= up * w * w * 1.2; } // 持ち上がった髪は、重さで早めに落ちる
        W[i].addScaledVector(e, dq); if (W[i].lengthSq() > 9) W[i].setLength(3); e.copy(X[i]); X[i].addScaledVector(W[i], dq);
        const ball = (o, r) => { d.subVectors(X[i], o); const l = d.length(); if (l < r) X[i].addScaledVector(d, r / (l || 1) - 1); }, rod = (a, o, r0, r1) => { g.subVectors(o, a); const t = clp(d.subVectors(X[i], a).dot(g) / g.lengthSq(), 0, 1); g.multiplyScalar(t).add(a); ball(g, r0 + (r1 - r0) * t); };
        ball(hc, .116 * k + hr); rod(nk, ch, .066 * b.nk + hr, .128 * b.chest + hr); rod(ch, hp, .128 * b.chest + hr, .136 * b.hip + hr); rod(sr, sl, .060 * b.arm + hr, .060 * b.arm + hr); // 頭・首〜胸・胸〜腰・肩
        { const q = d.copy(X[i]).applyMatrix4(Hi), lim = c.q[i].x + .028 + Math.max(0, -.08 - q.y) * .30; if (q.x > lim) { q.x = lim + .15 * Math.tanh((q.x - lim) / .15) * .12; X[i].copy(q.applyMatrix4(H)); } } // 顔の前へ、かぶさらない
        if (X[i].y < .03) X[i].y = .03;
        d.subVectors(X[i], X[i - 1]).normalize(); { const A = [.70, 1.0, 1.25, 1.45, 1.6, 1.7][i - 1], cs = clp(d.dot(r0), -1, 1), a = Math.acos(cs); if (a > A) { const t = (A + .10 * Math.tanh((a - A) / .10 * .5)) / a, sn = Math.sin(a) || 1e-6; d.multiplyScalar(Math.sin(t * a) / sn).addScaledVector(r0, Math.sin((1 - t) * a) / sn).normalize(); } } // 元の垂れ方から、曲がりすぎない
        X[i].copy(X[i - 1]).addScaledVector(d, c.l[i - 1] * k); W[i].subVectors(X[i], e).multiplyScalar(1 / dq); if (W[i].lengthSq() > 16) W[i].setLength(4);
      } }
    for (let i = 0; i < n; i++) { d.copy(c.d[i]).applyQuaternion(R); e.subVectors(X[i + 1], X[i]).normalize(); qa.setFromUnitVectors(d, e).multiply(R); this.bones[c.b + i].matrixWorld.compose(X[i], qa, sc); }
  }
  flush(R) { this.skel.update(); if (this.run && this.f?.meshes[0].visible) R.compute(this.run); }
}
