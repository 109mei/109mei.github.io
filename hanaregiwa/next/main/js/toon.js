// 人物の塗り：アニメ調の塗り・輪郭線・奥行きだけ、の3枚で1組。骨で動かす計算もここ（腕のねじれを散らす・関節の太さ・布のめり込みを防ぐ）
// 塗りは TSL（three.js の塗りの言葉）。WebGPU でも、使えない端末の WebGL 2 でも、同じ物が動く。式の中身は gl/toon.js（色）と gl/cloth.js（形）
import * as THREE from 'three';
import { Fn, If, abs, attribute, buffer, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, distance, dot, exp, float, instanceIndex, int, length, max, mix, modelWorldMatrix, normalize, screenUV, select, sin, smoothstep, step, storage, uintBitsToFloat, uniformArray, unpack4xU8, unpackSnorm4x8, unpackUnorm4x8, varyingProperty, vec3, vec4 } from 'three/tsl';
import { shared, gpu } from './shared.js?v=1224220010';
import { mat, col, num, v3, v4, n31 } from './tsl.js?v=1224220010';
import paint from './gl/toon.js?v=1224220010';
import drape from './gl/cloth.js?v=1224220010';
import { castSharp, lampLight } from './light.js?v=1224220010';
import { GFX } from './gfx.js?v=1224220010';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cols = a => uniformArray(a.map(c => new THREE.Color(c)), 'color');
/* ---- 形の渡し方 ---- aX=(素材の番号/255, すみの暗さ, 布の揺れやすさ)。素材の境をまたぐ三角は、最後の頂点の素材にそろえる（端末によって、どの頂点の値を使うかが違うため、はじめから分けておく） */
export function pack({ P, N, I, m, ao, flow, si, sw }) {
  const n = m.length, src = [], id = new Map(), J = [], M = []; for (let v = 0; v < n; v++) { src.push(v); M.push(m[v]); }
  for (let i = 0; i < I.length; i += 3) { const q = m[I[i + 2]]; for (let k = 0; k < 3; k++) { const v = I[i + k]; if (m[v] === q) { J.push(v); continue; } const key = v * 64 + q; let w = id.get(key); if (w === undefined) { w = src.length; id.set(key, w); src.push(v); M.push(q); } J.push(w); } }
  const g = new THREE.BufferGeometry(), c = src.length, take = (A, s, T) => { const o = new T(c * s); for (let v = 0; v < c; v++) for (let k = 0; k < s; k++) o[v * s + k] = A[src[v] * s + k]; return o; }, X = new Uint8Array(c * 4);
  for (let v = 0; v < c; v++) { X[v * 4] = M[v]; X[v * 4 + 1] = ao[src[v]]; X[v * 4 + 2] = flow ? flow[src[v]] : 0; }
  g.setAttribute('position', new THREE.BufferAttribute(take(P, 3, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(take(N, 3, Float32Array), 3)); g.setAttribute('aX', new THREE.BufferAttribute(X, 4, true));
  if (si) { g.setAttribute('skinIndex', new THREE.BufferAttribute(take(si, 4, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(sw, 4, Uint8Array), 4, true)); }
  g.setIndex(new THREE.BufferAttribute(c > 65535 ? new Uint32Array(J) : new Uint16Array(J), 1)); return g;
}
const tN = varyingProperty('vec3', 'tN'), tW = varyingProperty('vec3', 'tW'), tB = varyingProperty('vec3', 'tB'), tBN = varyingProperty('vec3', 'tBN'), tX = varyingProperty('vec3', 'tX'); // tX=(素材の番号, すみの暗さ, 目からの奥行き)
const is = (m, ...a) => a.map(k => m.equal(k)).reduce((p, q) => p.or(q)), pick = (m, T, d = 0) => T.reduceRight((o, [k, v]) => select(m.equal(k), v, o), float(d));
/* ---- 骨で動かす ---- B=骨の行列の並び。body=true 体（ねじれ・関節・布の計算をする） false=手 null=残像（布の計算だけしない）
   いまの形の計算は、WebGPU では計算シェーダーで一コマに一度だけ解き（bake）、塗り・輪郭・奥行き・影・映り込み・割り込みの絵で使い回す。WebGL 2 では、描くたびに頂点で解く */
const fromVertex = fit => ({ I: vec4(attribute('skinIndex', 'uvec4')).toVar(), S: attribute('skinWeight', 'vec4').toVar(), p0: attribute(fit ? 'aP' : 'position', 'vec3').toVar(), n0: attribute(fit ? 'aN' : 'normal', 'vec3').toVar(), X: attribute('aX', 'vec4') }); // fit=体格に合わせた形（build.js）。模様は、いつも元の形の場所で決める
const deform = (u, B, body, q = fromVertex(body !== null && !u.bare), root = modelWorldMatrix) => { // 世界の中の場所 w・向き n・布がつぶれた割合 fall を作る
  const D = body !== false && drape(u), { I, S, p0, n0, X } = q, M = int(X.x.mul(255).add(.5)).toVar(), flow = X.z, p = vec3(0).toVar(), n = vec3(0).toVar();
  for (const k of ['x', 'y', 'z', 'w']) If(S[k].greaterThan(0), () => { const T = B.element(int(I[k])).toVar(), a = D ? D.twist(I[k], p0, p0, 1) : p0, b = D ? D.twist(I[k], p0, n0, 0) : n0; p.addAssign(T.mul(vec4(a, 1)).xyz.mul(S[k])); n.addAssign(T.mul(vec4(b, 0)).xyz.mul(S[k])); });
  if (D) p.assign(D.joints(p, p0, I, S));
  if (body) { const f = flow.mul(flow), T = shared.uTime, wv = vec3(sin(T.mul(2.1).add(p.x.mul(5)).add(p.y.mul(3))), sin(T.mul(1.7).add(p.z.mul(6))).mul(.35), cos(T.mul(1.9).add(p.y.mul(4)).add(p.z.mul(5)))).toVar(); p.addAssign(f.mul(u.uLag.add(shared.uWind.mul(wv.mul(.5).add(.6))).add(wv.mul(length(shared.uWind)).mul(.35)))); }
  const w = (root ? root.mul(vec4(p, 1)).xyz : p).toVar(), nw = normalize(root ? root.mul(vec4(n, 0)).xyz : n).toVar(), fall = float(0).toVar(), o = { w, n: nw, fall, M, X }; if (!body) return o;
  If(is(M, 1, 2, 3, 6, 10, 11).or(M.greaterThan(13)), () => { const share = (a, b) => dot(step(vec4(a - .5), I).mul(step(I, vec4(b + .5))), S), arm = share(5, 8), leg = share(9, 14).toVar(), l1 = max(leg, 1e-3), y0 = w.y.toVar();
    w.assign(D.cloth(w, arm, leg, float(1).sub(share(9, 9).add(share(12, 12)).div(l1)), share(12, 14).div(l1), select(is(M, 11, 6), .004, .018))); // 最後の値＝布の表と裏（裏は少し内側へ）
    if (u.legs) If(flow.greaterThan(.002), () => { w.assign(D.legs(w, pick(M, [[11, .002], [14, .015], [15, .013], [10, .013]], .010).mul(smoothstep(0, .10, flow)))); });
    fall.assign(smoothstep(.004, .05, abs(w.y.sub(y0)))); }); return o;
};
// 計算シェーダーで解いた形（cP=場所と fall、cN=向き）を、頂点の値として読む
const baked = () => { const P = attribute('cP', 'vec4'), X = attribute('aX', 'vec4'); return { w: P.xyz.toVar(), n: attribute('cN', 'vec4').xyz.toVar(), fall: P.w, M: int(X.x.mul(255).add(.5)).toVar(), X }; };
// 形ごとに一つ。頂点の元の値は、4バイトずつ詰めて一本の置き場にまとめて渡す（(場所xyz, aX), (向き, 骨の番号, 骨の重み, 空き)）
const srcs = new WeakMap(), packed = g => { const key = g.attributes.aP; if (!srcs.has(key)) srcs.set(key, (() => { const n = g.attributes.position.count, U = new Uint32Array(n * 8), F = new Float32Array(U.buffer), C = new Uint8Array(U.buffer), Z = new Int8Array(U.buffer), { aP: P, aN: N, aX: X, skinIndex: I, skinWeight: W } = g.attributes; for (let v = 0; v < n; v++) { for (let k = 0; k < 3; k++) { F[v * 8 + k] = P.array[v * 3 + k]; Z[v * 32 + 16 + k] = Math.round(N.array[v * 3 + k] * 127); } for (let k = 0; k < 4; k++) { C[v * 32 + 12 + k] = X.array[v * 4 + k]; C[v * 32 + 20 + k] = I.array[v * 4 + k]; C[v * 32 + 24 + k] = W.array[v * 4 + k]; } } return new THREE.StorageBufferAttribute(U, 4); })()); return srcs.get(key); };
// g=もとの形 → その人専用の形（動かない属性は使い回し、cP・cN だけを持つ）と、計算シェーダー
function bake(g, u, B) {
  const n = g.attributes.position.count, q = new THREE.BufferGeometry(), src = storage(packed(g), 'uvec4', n * 2).toReadOnly(), cP = new THREE.StorageBufferAttribute(n, 4), cN = new THREE.StorageBufferAttribute(n, 4), oP = storage(cP, 'vec4', n), oN = storage(cN, 'vec4', n); q.setIndex(g.index); for (const k of ['position', 'normal', 'aX']) q.setAttribute(k, g.attributes[k]); q.setAttribute('cP', cP); q.setAttribute('cN', cN);
  const run = Fn(() => { const i = instanceIndex.mul(2), a = src.element(i).toVar(), b = src.element(i.add(1)).toVar(), o = deform(u, B, true, { p0: uintBitsToFloat(a.xyz).toVar(), X: unpackUnorm4x8(a.w).toVar(), n0: unpackSnorm4x8(b.x).xyz.toVar(), I: vec4(unpack4xU8(b.y)).toVar(), S: unpackUnorm4x8(b.z).toVar() }, null); oP.element(instanceIndex).assign(vec4(o.w, o.fall)); oN.element(instanceIndex).assign(vec4(o.n, 0)); })().compute(n); return { geo: q, run };
}
const place = (make, u, line) => Fn(() => {
  const o = make(), { w, M, X } = o, eye = cameraPosition, q = attribute('position', 'vec3');
  tB.assign(q); tBN.assign(attribute('normal', 'vec3')); tN.assign(o.n); tW.assign(w);
  w.addAssign(normalize(eye.sub(w)).mul(pick(M, [[14, .0060], [15, .0040], [10, .0030]]))); // 布に貼った帯と線は、わずかに手前へ（埋もれないように。見える位置は変わらない）
  if (line) { // 筆で引いたように、線の太さに強弱をつける。つぶれた布では奥へ下げる
    const br = sin(q.x.mul(29).add(sin(q.y.mul(19)).mul(2.2)).add(q.z.mul(23))).mul(.5).add(.5), b2 = br.mul(br).mul(.95).add(.50).add(float(1).sub(smoothstep(-.5, .25, dot(o.n, shared.uKey))).mul(.55));
    w.addAssign(o.n.mul(u.uW.mul(clamp(distance(eye, w), 1.6, 14)).mul(pick(M, [[14, 0], [11, 0], [0, .50], [4, .72], [15, .6], [10, .6], [6, .6]], 1)).mul(b2).mul(X.y.mul(.60).add(.55)))); w.subAssign(normalize(eye.sub(w)).mul(o.fall.mul(.020))); }
  If(w.y.lessThan(.014), () => { w.y.assign(exp(w.y.sub(.014).div(.014)).mul(.014)); }); // 地面では折れて止まる
  const v = cameraViewMatrix.mul(vec4(w, 1)).toVar(); tX.assign(vec3(X.x.mul(255), X.y, v.z.negate())); return cameraProjectionMatrix.mul(v);
})();
const colour = (u, k) => Fn(() => paint({ ...shared, ...u }, { vN: tN, vW: tW, vBind: tB, vBN: tBN, vAO: tX.y, vMat: int(tX.x.add(.5)).toVar(), vZ: tX.z, AT: screenUV, EYE: cameraPosition, VIEW: cameraViewMatrix, RICH: GFX.fine, CAST: castSharp, LAMP: lampLight })[k]())();
// 骨の行列の並び（Skeleton の boneMatrices）を、塗りから読めるようにする
export const boneNode = skel => buffer(skel.boneMatrices, 'mat4', skel.bones.length);
// skel=体の骨組み。返り値 { u, body, line, depth, hand(骨組み) → [塗り, 線, 奥行き] }。u の値は .value で書きかえる
export function toonMaterials(look, skel, fr) { // fr=その人の体格（build.js の frame）
  const own = Array.from({ length: 15 }, (_, i) => V(0, -9 - i * .1, 0)), cap = Array.from({ length: 8 }, (_, i) => V(0, -99 - i, 0)), hip = [V(), V()]; let foe = Array.from({ length: 15 }, (_, i) => V(0, -99 - i * .1, 0)); const uJ = uniformArray([...own, ...foe], 'vec3');
  const u = { uPal: cols(look.pal), uShd: cols(look.shd), uIris: cols(look.iris), uBrow: col(look.brow), uShine: col(look.shine), uLine: col(look.line), uMon: col(look.mon), uHT: v3(...look.knot), uHA: v3(...look.axis), uLag: v3(), uBlood: num(0), uCut: v4(0, 1.2, 0, 1), uW: num(.00165), uLegR: v4(...(look.legs || [0, 0, 0, 0])), uTw: v4(), uB: uniformArray(fr ? ['S', 'E', 'W', 'H', 'K'].map(k => fr.J.R[k].clone()) : [V(), V(), V(), V(), V()], 'vec3'), uFat: uniformArray([new THREE.Vector4(1, 1, 1, 1), new THREE.Vector4(1, 1, 1, 1)], 'vec4'), uFwd: v3(1, 0, 0), uRgt: v3(0, 0, 1),
    uHN: float(look.hn), uPat: float(look.pat ?? 9), uFem: float(look.fem ? 1 : 0), uStr: float(look.strand ? 1 : 0), legs: !!look.legs, // その人では変わらない値は、塗りに書きこんでしまう（使わない所が省かれて軽い）
    uJ, uCap: uniformArray(cap, 'vec3'), uHip: uniformArray(hip, 'vec3') };
  // 外から書きかえる所。uOwn=自分の関節の場所 uFoe=相手の uCap=二人の刃 uHip=もものつけ根
  const out = { ...u, uOwn: { value: own }, uFoe: { get value() { return foe; }, set value(a) { foe = a; uJ.array = [...own, ...a]; } }, uCap: { value: cap }, uHip: { value: hip } };
  const set = (B, body) => { const v = body ? u : { ...u, bare: 1 }, make = body && gpu.on ? baked : () => deform(v, B, body, undefined, body ? null : modelWorldMatrix), sh = body && gpu.on ? attribute('cP', 'vec4').xyz : Fn(() => deform(v, B, body, undefined, null).w)(), side = THREE.DoubleSide; // sh=影を落とす形
    return [mat({ vert: place(make, u, false), frag: colour(u, 'body'), side, castShadowPositionNode: sh }), mat({ vert: place(make, u, true), frag: colour(u, 'line'), side: THREE.BackSide }), mat({ vert: place(make, u, false), frag: vec4(1), colorWrite: false, side })]; };
  const B = boneNode(skel), [body, line, depth] = set(B, true); return { u: out, body, line, depth, hand: s => set(boneNode(s), false), bake: g => gpu.on ? bake(g, u, B) : { geo: g, run: null } };
}
// 残像：消えていく影
export function ghostMaterial(look, skel) {
  const t = num(), s = num(), al = num(.90), drift = v3(), tw = v4(), a = col(look.ghost[0]), b = col(look.ghost[1]), q = varyingProperty('vec3', 'gQ'), r = varyingProperty('float', 'gR'), z = uniformArray(Array.from({ length: 30 }, () => V(0, -99, 0)), 'vec3');
  const m = mat({ transparent: true, u: { t, s, al, gA: a, gB: b, uDrift: drift }, vert: Fn(() => { const o = deform({ uTw: tw, uJ: z, uCap: z, uHip: z, uLegR: tw, uB: z, uFat: z }, boneNode(skel), false, undefined, null); q.assign(attribute('position', 'vec3')); const w = o.w.add(drift.mul(t)).toVar(); r.assign(float(1).sub(abs(dot(o.n, normalize(cameraPosition.sub(w)))))); return cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(w, 1))); })(),
    frag: Fn(() => { const k = n31(q.mul(vec3(7, 26, 7)).add(s)).mul(.62).add(n31(q.mul(vec3(19, 60, 19)).sub(s)).mul(.38)), d = k.mul(.9).add(.12).sub(t.mul(1.15)).toVar(); d.lessThan(0).discard(); const c = mix(mix(b, a, smoothstep(0, .09, d)), b, smoothstep(.62, .66, r).mul(.8)); return vec4(mix(c, shared.uInk, shared.uImp), al.mul(select(al.lessThan(.85), r.mul(.45).add(.80), 1))); })() }); return m;
}
