// 手：指の関節を持つ手（造形は build/hand.py → assets/hand.json）。体の骨（BONES）とは別の、手だけの小さな骨組みで動かす
// 握る形は、柄の太さと、手の中での柄の傾きから計算する（指を一本ずつ、柄に巻きつける）。離した手は、力を抜いた形と開いた形のあいだを、動きの速さで行き来する
// 座標は手から見た向き：原点＝手首、+x＝指先、+y＝親指の側、+z＝手の甲。右手で計算し、左手は z を裏返す。角度は度
import * as THREE from 'three';
import { PALM, HAND } from './limb.js?v=1224195349';
import { pack } from './toon.js?v=1224195349';
const { sin, cos, atan2, asin, sqrt, hypot, min, max, abs, exp, PI } = Math, D = PI / 180, clamp = (x, a, b) => min(b, max(a, x)), ss = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FIN = ['index', 'middle', 'ring', 'little']; let DATA, F, T0; const FORE = 16, GEO = {}, TYPES = { int16: Int16Array, int8: Int8Array, uint8: Uint8Array, uint16: Uint16Array };
export { SHAPE, THUMB, thumbs }; // 形を見ながら直すとき用
export async function loadHand() { if (DATA) return; const r = await fetch(new URL('../assets/hand.json?v=1224195349', import.meta.url)); if (!r.ok) throw new Error('造形データを読めませんでした'); DATA = await r.json(); F = FIN.map(k => { const p = DATA.joints[k], [ab, a, b, c] = DATA.rest[k]; return { p, r: DATA.rad[k], ab, a: [a, a + b, a + b + c], l: [0, 1, 2].map(i => hypot(...[0, 1, 2].map(j => p[i + 1][j] - p[i][j]))) }; }); T0 = DATA.joints.thumb.map(a => V(...a)); }
// glove=手袋の素材の番号。half=指先を出す
function geo(s, glove = 0, half = false) {
  const key = s + glove + half; if (GEO[key]) return GEO[key]; const { meta, b64 } = DATA, bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const a = k => { const [o, t, n] = meta[k]; return new TYPES[t](u.buffer, o, n); }, P = Float32Array.from(a('p'), v => v / 16000), N = Float32Array.from(a('n'), v => v / 127), I = a('i').slice(), si = a('si').slice(), sw = a('sw').slice(), M = Float32Array.from(a('m'), (m, i) => { if (!glove) return m; if (!half) return glove; let w = 0; for (let k = 0; k < 4; k++) { const b = si[i * 4 + k]; if (b > 12 ? b === 15 : b && (b - 1) % 3 > 0) w += sw[i * 4 + k]; } return w > 110 ? m : glove; });
  for (let i = 0; i < si.length; i += 4) if (sw[i] > 200 && si[i] === 0) { const w = Math.round(255 * ss(-P[i / 4 * 3], -.006, .024)); if (w) { sw[i] = 255 - w; si[i + 1] = FORE; sw[i + 1] = w; sw[i + 2] = sw[i + 3] = 0; } } // 手首から腕の側は、前腕について動く（手首を深く折っても、袖口から飛び出さない）
  if (s === 'L') { for (let i = 2; i < P.length; i += 3) { P[i] = -P[i]; N[i] = -N[i]; } for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } } // 左手：甲とひらを裏返す
  return GEO[key] = pack({ P, N, I, m: M, ao: a('a'), flow: null, si, sw });
}
/* ---------- 形 ---------- 指ごとに [開き, 付け根, 中の関節, 先の関節]。力を抜いた形の角度は、安静時の指の測定（docs/arm.md）から */
const SHAPE = {
  relax: [[4, 24, 30, 12], [1, 30, 33, 13], [-2, 33, 37, 13], [-6, 36, 40, 15]],
  // 前へ差しのべた手：人さし指だけが伸び、中指と薬指は寄りそって、小指ほど深く曲がる。小指は少し離れる（指をそろえて真っすぐ伸ばすと、板のように見える。出典は docs/arm.md の「離した手」）
  reach: [[8, 4, 15, 7], [1.5, 17, 24, 9], [-2, 25, 31, 11], [-13, 22, 34, 13]],
  two: [[2.5, 3, 7, 5], [-.5, 6, 7, 5], [-1, 74, 92, 52], [-4, 78, 94, 52]], // 人さし指と中指をそろえて伸ばし、残りはたたむ
  hip: [[5, 14, 20, 9], [1, 20, 24, 10], [-3, 25, 28, 11], [-9, 26, 32, 13]], // 腰に当てる
  open: [[9, -6, 8, 4], [1, -2, 7, 4], [-6, 2, 9, 5], [-15, 6, 12, 6]],
  flat: [[1.5, 6, 5, 3], [0, 6, 5, 3], [-1.5, 6, 6, 3], [-4, 7, 8, 4]],
  fist: [[1, 78, 98, 58], [0, 80, 100, 60], [-1, 82, 100, 60], [-3, 84, 98, 58]],
  pinch: [[2, 44, 42, 22], [0, 58, 62, 36], [-2, 66, 74, 42], [-5, 70, 78, 44]],
  splay: [[13, 6, 38, 24], [2, 4, 40, 26], [-9, 8, 42, 26], [-20, 14, 42, 26]], // 力んで、かぎのように開く
};
// 親指：付け根の関節・先の関節・先の場所
const THUMB = { hammer: [[.0500, .0375, -.0275], [.0715, .0370, -.0500], [.0920, .0335, -.0590]], sabre: [[.0540, .0385, -.0225], [.0800, .0470, -.0350], [.1010, .0535, -.0390]], relax: [[.0520, .0390, -.0230], [.0790, .0460, -.0340], [.0995, .0450, -.0430]], open: [[.0440, .0505, -.0170], [.0620, .0745, -.0210], [.0750, .0925, -.0230]], flat: [[.0540, .0370, -.0180], [.0830, .0430, -.0215], [.1050, .0430, -.0235]], fist: [[.0520, .0350, -.0300], [.0745, .0290, -.0490], [.0920, .0170, -.0570]], pinch: [[.0510, .0350, -.0290], [.0760, .0360, -.0460], [.0975, .0300, -.0520]], splay: [[.0430, .0480, -.0230], [.0610, .0700, -.0330], [.0790, .0820, -.0400]], reach: [[.0478, .0452, -.0205], [.0698, .0610, -.0285], [.0860, .0700, -.0345]], two: [[.0515, .0340, -.0300], [.0740, .0265, -.0490], [.0900, .0140, -.0560]], hip: [[.0470, .0465, -.0195], [.0680, .0640, -.0260], [.0835, .0745, -.0310]] };
const thumbs = {}; function thumb(k) { // 節の向きから、回りを求める（基本の形から、いちばん短い回し方で）
  if (thumbs[k]) return thumbs[k]; const P = [T0[0], ...THUMB[k].map(a => V(...a))], out = []; let q = new THREE.Quaternion(); for (let i = 0; i < 3; i++) { const d0 = T0[i + 1].clone().sub(T0[i]).normalize().applyQuaternion(q), d1 = P[i + 1].clone().sub(P[i]).normalize(); q = new THREE.Quaternion().setFromUnitVectors(d0, d1).multiply(q); out.push(q.clone()); } return thumbs[k] = out;
}
// 柄に指を巻きつける。r=柄の半径 ga=手の中での柄の傾き（ラジアン。70度＝こぶしにまっすぐ、小さいほど、柄が手のひらを斜めに通る）
function wrap(r, ga) {
  const out = [], tn = Math.tan(ga), rx = r / sin(ga); for (let i = 0; i < 4; i++) { const f = F[i], [x0, y0, z0] = f.p[0], cx = PALM.x / HAND + (y0 - PALM.y / HAND) / tn - x0, cw = PALM.z / HAND + z0; let x = 0, w = 0, a = 0; const A = [], hi = [92, 108, 72], lo = [-8, 4, 2]; // cx,cw=付け根の関節から見た、柄の中心（前・手のひらの側）
    for (let k = 0; k < 3; k++) { const dx = cx - x, dw = cw - w, d = hypot(dx, dw), th = atan2(dw, dx); let b = a + .6; for (let n = 0; n < 7; n++) { const R = hypot(rx * sin(b), r * cos(b)) + (f.r[k] + f.r[k + 1]) / 2 - .0006; b = d > R ? th - asin(R / d) : th - PI / 2; } while (b < a - .5) b += 2 * PI; const g = clamp((b - a) / D, lo[k], hi[k]); a += g * D; A.push(g); x += cos(a) * f.l[k]; w += sin(a) * f.l[k]; } out.push([[1.5, 0, -1.5, -4][i], ...A]); } return out;
}
const Q = [0, 1, 2].map(() => new THREE.Quaternion()), M3 = new THREE.Matrix4(), v1 = V(), v2 = V();
export class Hand {
  constructor(s, mats, r = .0155, o = {}) { // r=柄の半径 mats=骨組みを渡すと [塗り, 線, 奥行き] を返す関数（toon.js の hand）
    this.s = s; this.bones = [...DATA.bones, 'fore'].map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.skel = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())); mats = mats(this.skel); const g = geo(s, o.glove || 0, !!o.half), mk = m => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; return q; };
    this.mesh = mk(mats[0]); const l = mk(mats[1]); this.mesh.add(l); this.mesh.castShadow = true; this.mesh.matrixAutoUpdate = false; if (mats[2]) { this.back = mk(mats[2]); this.back.matrixAutoUpdate = false; this.back.matrix = this.mesh.matrix; }
    this.a = new Float64Array(16); this.to = new Float64Array(16); this.q = [0, 1, 2].map(() => new THREE.Quaternion()); this.tq = [0, 1, 2].map(() => new THREE.Quaternion()); this.radius(r); this.w = null; this.set({ relax: 1 }); this.step(0, true);
  }
  radius(r) { this.r = r /= HAND; this.tab = []; for (let i = 0; i < 8; i++) this.tab.push(wrap(r, (32 + i * 12) * D)); }
  // 行き先の形を決める。o={形の名: 割合}。grip は ga（柄の傾き）から
  set(o, ga = PALM.tilt, ease = 0) {
    this.to.fill(0); for (const q of this.tq) q.set(0, 0, 0, 0); for (const k in o) { const w = o[k]; if (!w) continue; let A = SHAPE[k], T; if (k === 'grip') { const u = clamp((ga / D - 32) / 12, 0, 6.999), i = u | 0, t = u - i, P = this.tab[i], N = this.tab[i + 1], m = ss(ga / D, 42, 66); for (let f = 0; f < 4; f++) for (let j = 0; j < 4; j++) this.to[f * 4 + j] += (P[f][j] + (N[f][j] - P[f][j]) * t - (j ? ease * (f === 0 ? 1.6 : f === 1 ? .9 : .4) : 0)) * w; const a = thumb('sabre'), b = thumb('hammer'); for (let j = 0; j < 3; j++) { Q[j].slerpQuaternions(a[j], b[j], m); } T = Q; } else { for (let f = 0; f < 4; f++) for (let j = 0; j < 4; j++) this.to[f * 4 + j] += A[f][j] * w; T = thumb(k); }
      for (let j = 0; j < 3; j++) { const t = this.tq[j], q = T[j], s = t.x * q.x + t.y * q.y + t.z * q.z + t.w * q.w < 0 ? -w : w; t.x += q.x * s; t.y += q.y * s; t.z += q.z * s; t.w += q.w * s; } }
    for (const t of this.tq) t.normalize();
  }
  fore(x, y, z) { const k = 1 / (1 + max(x, -.5)), h = 1 / HAND; this.bones[FORE].matrixWorld.set(x * h, -y * h, -z * h, 0, y * h, (x + z * z * k) * h, -z * y * k * h, 0, z * h, -z * y * k * h, (x + y * y * k) * h, 0, 0, 0, 0, 1); } // 前腕の向き（手から見た、ひじ→手首）
  // dt 秒進める。閉じるときは小指から、開くときは人さし指と親指から動く
  step(dt, now = false, rate = 1) {
    let mv = 0; const a = this.a, to = this.to; for (let f = 0; f < 4; f++) { const shut = to[f * 4 + 1] + to[f * 4 + 2] > a[f * 4 + 1] + a[f * 4 + 2], k = now ? 1 : 1 - exp(-dt * rate * (shut ? 20 + f * 5 : 32 - f * 5)); for (let j = 0; j < 4; j++) { const d = to[f * 4 + j] - a[f * 4 + j]; mv = max(mv, abs(d)); a[f * 4 + j] += d * k; } } const k = now ? 1 : 1 - exp(-dt * rate * 26); for (let j = 0; j < 3; j++) { const d = abs(this.q[j].dot(this.tq[j])); mv = max(mv, (1 - d) * 400); this.q[j].slerp(this.tq[j], k); } if (mv < .05 && !now && this.done) return; this.done = mv < .05; this.write();
  }
  write() {
    const L = this.s === 'L', put = (b, e) => { const m = this.bones[b].matrixWorld.fromArray(e).elements; if (L) { m[2] = -m[2]; m[6] = -m[6]; m[8] = -m[8]; m[9] = -m[9]; m[14] = -m[14]; } }, e = M3.elements, a = this.a;
    M3.identity(); put(0, e); for (let f = 0; f < 4; f++) { const q = F[f], A = a[f * 4] * D, B = q.ab * D, ca = cos(A), sa = sin(A), cb = cos(B), sb = sin(B); let g = 0, x = q.p[0][0], y = q.p[0][1], z = q.p[0][2]; for (let k = 0; k < 3; k++) { g += a[f * 4 + 1 + k]; const t = (g - q.a[k]) * D, c = cos(t), s = sin(t); // Rz(A)·Ry(t)·Rz(−B)
        const m00 = ca * c, m01 = -sa, m02 = ca * s, m10 = sa * c, m11 = ca, m12 = sa * s, m20 = -s, m22 = c; const r00 = m00 * cb - m01 * sb, r01 = m00 * sb + m01 * cb, r10 = m10 * cb - m11 * sb, r11 = m10 * sb + m11 * cb, r20 = m20 * cb, r21 = m20 * sb, p = q.p[k]; e[0] = r00; e[1] = r10; e[2] = r20; e[3] = 0; e[4] = r01; e[5] = r11; e[6] = r21; e[7] = 0; e[8] = m02; e[9] = m12; e[10] = m22; e[11] = 0; e[12] = x - (r00 * p[0] + r01 * p[1] + m02 * p[2]); e[13] = y - (r10 * p[0] + r11 * p[1] + m12 * p[2]); e[14] = z - (r20 * p[0] + r21 * p[1] + m22 * p[2]); e[15] = 1; put(1 + f * 3 + k, e);
        const h = g * D; x += cos(h) * ca * q.l[k]; y += cos(h) * sa * q.l[k]; z -= sin(h) * q.l[k]; } }
    v1.copy(T0[0]); for (let k = 0; k < 3; k++) { M3.makeRotationFromQuaternion(this.q[k]); v2.copy(T0[k]).applyMatrix4(M3); M3.setPosition(v1.x - v2.x, v1.y - v2.y, v1.z - v2.z); put(13 + k, e); v2.subVectors(T0[k + 1], T0[k]).applyQuaternion(this.q[k]); v1.add(v2); }
  }
}
// 柄の太さを、武器の形から測る：握る所 y のまわりの点の、軸からの離れ（護拳などの飛び出しを除くため、まん中の値を取る）。punch=にぎる棒が武器の x 軸
export function grip(sword, y, punch) { const L = [], p = V(); sword.updateMatrixWorld?.(true); sword.traverse(o => { const a = o.geometry?.attributes.position; if (!a) return; for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); for (let q = o; q && q !== sword; q = q.parent) p.applyMatrix4(q.matrix); const [u, r] = punch ? [p.x, hypot(p.y - y, p.z)] : [p.y - y, hypot(p.x, p.z)]; if (abs(u) < .034 && r > .004 && r < .030) L.push(r); } }); L.sort((a, b) => a - b); return L.length > 5 ? clamp(L[L.length * .6 | 0], .009, .021) : punch ? .010 : .0155; }
