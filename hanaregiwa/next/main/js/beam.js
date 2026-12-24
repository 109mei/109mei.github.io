// 光る刃（TSL）：芯・ふち・にじみ と、蛇腹剣の芯の線。武器ごとの値は mesh.userData.pal（g=色 S=[にじみの始まり, 終わり, 半径] ex={value: 伸び(m)} len=刃の長さ Q=引きのばし）。色は 1 より明るい（にじみは仕上げでかかる）
import * as THREE from 'three';
import { Fn, attribute, varying, vec2, vec3, vec4, float, abs, clamp, cross, distance, dot, floor, fract, length, max, mix, normalize, select, sin, smoothstep, uv, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, modelWorldMatrix, positionGeometry, normalGeometry } from 'three/tsl';
import { shared } from './shared.js?v=1224224332'; import { mat, AA, clip } from './tsl.js?v=1224224332'; import { own, smear } from './metal.js?v=1224224332';
const G = () => own(new THREE.Color(), p => p.g), ink = c => mix(c, shared.uInk, shared.uImp), W1 = vec3(1), eyeM = cameraViewMatrix.mul(modelWorldMatrix);
// 芯の線：いつもカメラを向く細い帯。遠くても消えないよう、画面での太さに下限をつける
export const cord = (() => { const q = eyeM.mul(vec4(positionGeometry, 1)).xyz, t = eyeM.mul(vec4(attribute('dir', 'vec3'), 0)).xyz, s = cross(t, q), sd = attribute('sd', 'float'), v = varying(sd, 'bV'); return mat({ side: THREE.DoubleSide, vert: cameraProjectionMatrix.mul(vec4(q.add(s.div(max(length(s), 1e-6)).mul(sd).mul(max(.0034, length(q).mul(.00115)))), 1)), frag: vec4(ink(mix(G().mul(1.6), W1.mul(1.6), smoothstep(.35, .55, abs(v)).oneMinus())), 1) }); })();
/* 刃の伸び：根もと（金具に接する所 y<YA）と、先のとがり（y>YB）の形は変えず、まん中だけをのばす。長いほど、少し太く */
const YA = .41, YB = .735, ex = () => own(0, p => p.ex.value), part = y => clamp(y.sub(YA).div(YB - YA), 0, 1);
const long = Fn(([p]) => { const e = ex(), w = smoothstep(0, 1.6, e).mul(.40).mul(smoothstep(YA, YA + .12, p.y)).add(1); return vec3(p.x.mul(w), p.y.add(e.mul(part(p.y))), p.z.mul(w)); });
export const beam = (() => {
  const g = G(), K = varying(attribute('kd', 'vec4').x, 'bK'), R = varying(attribute('rd', 'vec4').xy, 'bR'), u = uv(), uy = varying(u.y.add(ex().mul(part(positionGeometry.y)).div(own(1, p => p.len))), 'bY'), k = floor(K.add(.5)), d = select(k.lessThan(.5), R.x, select(k.greaterThan(1.5), R.y, 1)), f = fract(uy.mul(2.6).sub(shared.uTime.mul(2.2)).add(u.x.mul(3)));
  const c = mix(mix(mix(g, W1, .32).mul(1.25), W1.mul(1.6), AA(d.sub(.0042))), mix(g, W1, .50).mul(1.12), AA(float(.09).sub(abs(f.sub(.5)))).mul(.85)); // 芯は白、ふちへ向けて色。うすい帯が先へ流れる
  const core = mat({ side: THREE.DoubleSide, frag: vec4(ink(c), 1) }); core.positionNode = smear(long(positionGeometry), attribute('rd', 'vec4').zw);
  const w = modelWorldMatrix.mul(vec4(smear(long(positionGeometry), attribute('kd', 'vec4').zw), 1)).xyz, n = modelWorldMatrix.mul(vec4(normalGeometry, 0)).xyz;
  return { core, rim: mat({ side: THREE.BackSide, vert: clip(w.add(n.mul(distance(cameraPosition, w).mul(.00085).add(.0022)))), frag: vec4(ink(g.mul(1.6)), 1) }) };
})();
// にじむ光：刃の線からの遠さで弱まる、カメラを向いた板。明るさを足すだけ
export const halo = (() => {
  const S = own(new THREE.Vector4(), p => p.S), at = (x, y) => eyeM.mul(vec4(x, y, 0, 1)).xyz, A = at(.004, S.x), B = at(.002, S.y), t = B.sub(A), l = length(t), d = t.div(max(l, 1e-5)), m = normalize(A.add(B)), s0 = cross(d, m), sl = length(s0), s = select(sl.greaterThan(1e-3), s0.div(max(sl, 1e-3)), vec3(1, 0, 0)), e0 = normalize(cross(m, s)), e = e0.mul(select(dot(e0, d).lessThan(0), -1, 1)), L = l.mul(sl), y = uv().y.mul(L.add(S.z.mul(2))).sub(S.z), px = positionGeometry.x.mul(S.z), yc = clamp(y, 0, L);
  const p = varying(vec2(px, y), 'bP'), n = varying(L, 'bN'), g = G(), T = shared.uTime;
  return mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vert: cameraProjectionMatrix.mul(vec4(mix(A, B, clamp(y.div(max(L, 1e-4)), 0, 1)).add(s.mul(px)).add(e.mul(y.sub(yc))), 1)), frag: Fn(() => { const r = length(vec2(p.x, p.y.sub(clamp(p.y, 0, n)))).div(S.z), k = max(0, r.oneMinus()), a = k.mul(k).mul(k.mul(.42).add(.30)).mul(sin(T.mul(31)).mul(.04).add(sin(T.mul(47)).mul(.04)).add(.92)).mul(smoothstep(-.055, .075, p.y)); return vec4(g.mul(a).mul(shared.uImp.oneMinus()), 1); })() });
})();
