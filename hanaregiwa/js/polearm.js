// 長柄：十文字槍と薙刀。原点＝前の手のすぐ上、+Y＝穂先、+X＝刃の向き（刀と同じ約束）
import * as THREE from 'three';
import { solid, bladeMat, kd0, INK } from './sword.js?v=12240253';
const { sin, cos, sqrt, min, max, abs, PI, hypot, atan2 } = Math, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const geom = (P, I, U, K) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (U) g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (K) g.setAttribute('kd', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); return kd0(g); };
/* ---- 刃 ---- 中心の線 C(t)＝[x,y]、幅の両端 e（刃先の側）・m（反対の側）、厚み h。
   両刃なら、まん中に鎬が通る（槍）。片刃なら、刃から 0.62 の所に鎬、その先は棟（薙刀） */
function blade(C, wid, thk, n, both, ridge = .5) {
  const P = [], I = [], U = [], K = [], H = [], J = []; let T = [];
  for (let i = 0; i <= n; i++) { const t = i / n, d = 1e-3, a = C(max(0, t - d)), b = C(min(1, t + d)), l = hypot(b[0] - a[0], b[1] - a[1]) || 1; T.push({ t, c: C(t), nx: (b[1] - a[1]) / l, ny: -(b[0] - a[0]) / l, w: wid(t), h: thk(t) }); } // nx,ny＝刃先の向き
  const at = (q, f) => { const s = q.w[0] + (q.w[1] - q.w[0]) * f; return [q.c[0] + q.nx * s, q.c[1] + q.ny * s]; }, Z = (q, f) => both ? q.h * (1 - abs(f - ridge) / (f < ridge ? ridge : 1 - ridge)) : f < ridge ? q.h * (f / ridge) ** .85 : q.h * mix(1, .72, (f - ridge) / (1 - ridge)); // f=刃先 0 → 反対の端 1
  const strip = (f0, f1, side, kind) => { let pr = -1; for (const q of T) { const base = P.length / 3; for (const f of [f0, f1]) { const [x, y] = at(q, f), W = abs(q.w[0] - q.w[1]), e = both ? min(f, 1 - f) : f; P.push(x, y, Z(q, f) * side); K.push(kind, both ? min(1, e / ridge) * .66 : f / ridge * .66, W * e); U.push(f, q.t); } if (pr >= 0) side > 0 ? I.push(pr, base, pr + 1, pr + 1, base, base + 1) : I.push(pr, pr + 1, base, pr + 1, base + 1, base); pr = base; } };
  for (const s of [1, -1]) if (both) { strip(0, ridge * .5, s, 0); strip(ridge * .5, ridge, s, 0); strip(ridge, ridge + (1 - ridge) * .5, s, 0); strip(ridge + (1 - ridge) * .5, 1, s, 0); } else { strip(0, ridge * .5, s, 0); strip(ridge * .5, ridge, s, 0); strip(ridge, .97, s, 1); } if (!both) { let pr = -1; for (const q of T) { const base = P.length / 3, [x, y] = at(q, .97), [x2, y2] = at(q, 1), z = Z(q, .97); P.push(x, y, z, x2, y2, 0, x, y, -z); K.push(2, 1, 1, 2, 1, 1, 2, 1, 1); U.push(1, q.t, 1, q.t, 1, q.t); if (pr >= 0) for (const k of [0, 1]) I.push(pr + k, base + k, pr + k + 1, pr + k + 1, base + k, base + k + 1); pr = base; } }
  const R = 8; T.forEach((q, i) => { for (let j = 0; j < R; j++) { const a = j / R * 2 * PI, f = .5 - .5 * cos(a), [x, y] = at(q, f); H.push(x, y, sin(a) * (q.h + .0002) * .92); } if (i < n) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R; J.push(a, a + R, b, b, a + R, b + R); } }); // 輪郭線のための、なめらかな殻
  const q0 = T[0].w; if (q0[0] < q0[1]) for (const L of [I, J]) for (let i = 0; i < L.length; i += 3) [L[i + 1], L[i + 2]] = [L[i + 2], L[i + 1]]; // 左の鎌は裏返しなので、面の向きをそろえる
  return [geom(P, I, U, K), geom(H, J)];
}
/* ---- 回した形 ---- 柄・石突・胴金。Y に沿った半径の並び [y, 半径, だ円のつぶれ] */
function lathe(L, seg = 16) { const P = [], I = [], U = []; L.forEach(([y, r, k = 1], i) => { for (let j = 0; j <= seg; j++) { const a = j / seg * 2 * PI; P.push(cos(a) * r, y, sin(a) * r * k); U.push(j / seg, y); } if (i) for (let j = 0; j < seg; j++) { const a = (i - 1) * (seg + 1) + j, b = a + seg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } }); const g = geom(P, I, U), n = g.attributes.normal; for (let i = 0; i < L.length; i++) { const a = i * (seg + 1), b = a + seg; for (const k of [0, 1, 2]) { const v = (n.array[a * 3 + k] + n.array[b * 3 + k]) / 2; n.array[a * 3 + k] = n.array[b * 3 + k] = v; } } return g; } // 継ぎ目の法線をそろえる
const coil = (y0, y1, r, n, k = 1) => { const L = [], p = (y1 - y0) / n; for (let i = 0; i < n; i++) L.push([y0 + p * (i + .06), r * .93, k], [y0 + p * (i + .28), r * 1.03, k], [y0 + p * (i + .72), r * 1.03, k], [y0 + p * (i + .94), r * .93, k]); return L; }; // 千段巻：糸を巻いた段々
export function makePole(o, W) {
  const g = new THREE.Group(), gl = { value: -1 }, LN = solid(INK, INK, { line: true }), y1 = W.len - W.blade, y0 = W.butt, nagi = !!W.back, add = (q, mat, line = true, lineGeo = q) => { const m = new THREE.Mesh(q, mat); m.castShadow = true; g.add(m); if (line) g.add(new THREE.Mesh(lineGeo, LN)); return m; };
  const gold = solid(o.gold[0], o.gold[1], { metal: true }), iron = solid(o.iron[0], o.iron[1], { iron: true }), wood = solid(o.shaft[0], o.shaft[1], { iron: true }), cord = solid(o.ito, o.ito2), kz = nagi ? .80 : 1; // 薙刀の柄はだ円（刃の向きが手で分かる）
  const r = y => mix(.0148, .0132, (y - y0) / (y1 - y0)); add(lathe([[y0 + .07, r(y0), kz], [y0 + .4, r(y0 + .4), kz], [-.2, r(-.2), kz], [.2, r(.2), kz], [y1 - .02, r(y1), kz]], 18), wood);
  add(lathe(coil(y1 - .30, y1 - .075, r(y1) * 1.07, 26, kz)), cord); // 太刀打ちの千段巻
  for (const [y, h, k] of [[y1 - .066, .018, 1.22], [y1 - .312, .014, 1.18], [y1 - .335, .006, 1.16], [y0 + .30, .008, 1.12], [y0 + .285, .008, 1.12]]) add(lathe([[y - h / 2, r(y) * k * .96, kz], [y - h * .3, r(y) * k, kz], [y + h * .3, r(y) * k, kz], [y + h / 2, r(y) * k * .96, kz]], 18), gold); // 胴金・逆輪
  add(lathe([[y0, .0005, kz], [y0 + .006, .0085, kz], [y0 + .022, .0150, kz], [y0 + .050, .0168, kz], [y0 + .078, .0158, kz], [y0 + .082, .0150, kz]], 18), iron); // 石突
  if (nagi) { // 薙刀：先へ幅を増し、反りの強い刃
    const L = W.blade, base = y1, C = t => [.030 * t - .105 * t * t - .004, base + t * L], wid = t => { const w = .0155 + .0052 * ss(.25, .80, t), e = t < .80 ? 1 : sqrt(max(0, 1 - ((t - .80) / .20) ** 2.2)); return [w * mix(-.55, 1, e), -w * (.92 + .08 * ss(.9, 1, t)) * mix(1, .60, ss(.86, 1, t))]; }, thk = t => mix(.0042, .0028, t) * (t < .84 ? 1 : max(.04, sqrt(max(0, 1 - ((t - .84) / .16) ** 2)))); const [b, h] = blade(C, wid, thk, 44, false, .60);
    g.userData.blade = add(b, bladeMat({ ...o, len: L, yo: 9 }, gl), true, h);
    const ts = new THREE.CylinderGeometry(.0335, .0335, .0050, 32); ts.scale(1, 1, .80); ts.translate(0, y1 - .046, 0); add(kd0(ts), iron); for (const y of [-.0405, -.0515]) { const s = new THREE.CylinderGeometry(.0195, .0195, .0022, 24); s.scale(1, 1, .8); s.translate(0, y1 + y, 0); add(kd0(s), gold, false); } add(lathe([[y1 - .040, .0170, .62], [y1 - .004, .0178, .56], [y1 + .010, .0172, .50], [y1 + .011, .010, .4]], 18), gold); // 鐔・切羽・鎺
  } else { // 十文字槍：まっすぐな穂に、上へ反る鎌が左右に付く
    const L = W.blade, base = y1, cent = blade(t => [0, base + t * L], t => { const w = .0118 * (1 - .22 * t) * (t < .72 ? 1 : max(.0, 1 - ((t - .72) / .28) ** 1.7)); return [w, -w]; }, t => .0064 * (1 - .35 * t) * (t < .80 ? 1 : max(.03, 1 - ((t - .80) / .20) ** 1.8)), 34, true); g.userData.blade = add(cent[0], bladeMat({ ...o, len: L, yo: 9 }, gl), true, cent[1]);
    for (const s of [1, -1]) { const [b, h] = blade(t => [s * (.006 + .108 * (1 - (1 - t) ** 1.25)), base + .040 + .010 * t + .060 * t ** 2.4], t => { const w = .0112 * (1 - .15 * t) * max(0, 1 - t ** 3.2); return [w * s, -w * s]; }, t => .0050 * max(.03, 1 - t ** 2.6), 22, true); add(b, bladeMat({ ...o, len: .11, yo: 9 }, { value: -1 }), true, h); }
    add(lathe([[y1 - .058, .0140], [y1 - .050, .0162], [y1 - .030, .0156], [y1 - .004, .0124], [y1 + .012, .0112], [y1 + .020, .0090]], 18), gold); const q = new THREE.SphereGeometry(.0165, 18, 12); q.scale(1.1, 1.25, .50); q.translate(0, y1 + .040, 0); add(kd0(q), iron); // けら首と、鎌の付け根
  }
  g.userData.glint = gl; return g;
}
