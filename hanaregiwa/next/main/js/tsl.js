// 塗り（TSL）の小さな部品。TSL は three.js の塗りの言葉で、WebGPU でも WebGL 2 でも同じ物が動く
import * as THREE from 'three';
import { Fn, vec2, vec3, vec4, float, uniform, clamp, fwidth, max, mix, exp, distance, dot, fract, floor, sin, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, modelWorldMatrix, normalize, normalLocal, positionLocal, positionGeometry, varyingProperty } from 'three/tsl';
import { shared } from './shared.js?v=1224183457';
// 材質を一つ作る。frag=画素の色（vec4） vert=画面の上の位置（vec4。省くと、ふつうの置き方） ほかは three の材質の設定。色は明るさのまま（リニア）で返す。画面の色への直しは、最後に一度だけかかる
export const mat = ({ frag, vert, u, ...o }) => { const m = new THREE.NodeMaterial(); m.lights = false; m.fog = false; m.toneMapped = false; for (const k in o) m[k] = o[k]; if (vert) m.vertexNode = vert; m.fragmentNode = frag; if (u) m.uniforms = u; return m; };
export const col = c => uniform(new THREE.Color(c)), num = (v = 0) => uniform(v), v2 = (x = 0, y = 0) => uniform(new THREE.Vector2(x, y)), v3 = (x = 0, y = 0, z = 0) => uniform(new THREE.Vector3(x, y, z)), v4 = (x = 0, y = 0, z = 0, w = 0) => uniform(new THREE.Vector4(x, y, z, w));
// x>0 で 1。ふちは一画素ぶんだけなめらか
export const AA = Fn(([x]) => clamp(x.div(max(fwidth(x), 1e-5)).add(.5), 0, 1), { x: 'float', return: 'float' });
export const h21 = Fn(([p]) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453)), { p: 'vec2', return: 'float' });
export const n21 = Fn(([p]) => { const i = floor(p), g = fract(p), f = g.mul(g).mul(float(3).sub(g.mul(2))); return mix(mix(h21(i), h21(i.add(vec2(1, 0))), f.x), mix(h21(i.add(vec2(0, 1))), h21(i.add(vec2(1, 1))), f.x), f.y); }, { p: 'vec2', return: 'float' });
export const h31 = Fn(([q]) => { const p = fract(q.mul(.1031)), r = p.add(dot(p, p.zyx.add(31.32))).toVar(); return fract(r.x.add(r.y).mul(r.z)); }, { q: 'vec3', return: 'float' });
export const n31 = Fn(([p]) => { const i = floor(p), g = fract(p), f = g.mul(g).mul(float(3).sub(g.mul(2))), h = (x, y, z) => h31(i.add(vec3(x, y, z))); return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), f.x), mix(h(0, 1, 0), h(1, 1, 0), f.x), f.y), mix(mix(h(0, 0, 1), h(1, 0, 1), f.x), mix(h(0, 1, 1), h(1, 1, 1), f.x), f.y), f.z); }, { p: 'vec3', return: 'float' });
// 霧と、白黒の一枚絵
export const air = (c, w) => { const d = distance(cameraPosition, w).mul(shared.uFog.w); return mix(mix(shared.uFog.xyz, c, exp(d.mul(d).negate())), shared.uInk, shared.uImp); };
export const clip = w => cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(w, 1))); // 世界の位置 → 画面の位置
export const world = () => modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz, worldN = () => normalize(modelWorldMatrix.mul(vec4(normalLocal, 0)).xyz);
export { varyingProperty as vary };
