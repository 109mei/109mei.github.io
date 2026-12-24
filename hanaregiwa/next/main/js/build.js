// 体格：ふつうの体で作った造形（体・服・髪）と骨を、その人の体に合わせて伸び縮みさせる。造形も技の動きも、元は1つの体で作ってよい
// 骨の座標で伸ばすので、服も体と一緒に変わる。長さ：leg=もも・すね torso=胴 neck=首 ／ 太さ：thigh・calf・arm・fore=手足 waist・chest・hip=胴の幅と厚み nk=首
// shoulder=肩幅 head=頭 foot=足 size=体全体（これだけは、姿勢を決めたあとで全部にかける）
import * as THREE from 'three';
const one = { leg: 1, shin: 1, torso: 1, neck: 1, nk: 1, thigh: 1, calf: 1, arm: 1, fore: 1, waist: 1, wd: 1, chest: 1, cd: 1, hip: 1, hd: 1, shoulder: 1, head: 1, foot: 1, size: 1 };
export const BUILDS = {
  plain: one, // 作ったときのまま
  lean: { ...one, leg: 1.13, shin: 1.16, torso: 1.0, neck: 1.10, nk: .92, thigh: .92, calf: .90, arm: .94, fore: .92, waist: .88, wd: .90, chest: .98, cd: .94, hip: .92, hd: .92, shoulder: 1.02, head: .89, foot: .94 }, // 引きしまった体
  slim: { ...one, leg: 1.14, shin: 1.18, torso: .98, neck: 1.14, nk: .80, thigh: .93, calf: .84, arm: .82, fore: .82, waist: .78, wd: .82, chest: .90, cd: .92, hip: .97, hd: .95, shoulder: .92, head: .89, foot: .86 }, // しなやかな体
  big: { ...one, leg: 1.06, shin: 1.08, torso: 1.04, neck: 1.0, nk: 1.42, thigh: 1.16, calf: 1.18, arm: 1.42, fore: 1.34, waist: 1.02, wd: 1.05, chest: 1.20, cd: 1.20, hip: 1.0, hd: 1.04, shoulder: 1.24, head: .86, foot: 1.10, size: 1.12 }, // 筋肉
  small: { ...one, leg: 1.04, shin: 1.06, torso: .92, neck: .96, nk: .82, thigh: .94, calf: .92, arm: .86, fore: .90, waist: .86, wd: .90, chest: .90, cd: .92, hip: .94, hd: .94, shoulder: .90, head: 1.0, foot: 1.0, size: .87 }, // 小柄
};
export const BUILD_OF = { kuro: 'lean', shiro: 'lean', sui: 'lean', fuji: 'slim', rin: 'small', rosa: 'slim', azul: 'lean', cora: 'slim', terra: 'big', noir: 'slim', olive: 'slim', mage: 'slim', sepia: 'lean', amber: 'slim', russet: 'lean', mint: 'slim', gris: 'big', cyan: 'slim' }; // だれが、どの体格か
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// 骨の並び（関節・胴の節）を、その体格の長さで並べ直す
export function frame(std, id = 'plain') {
  const b = BUILDS[id] || one, P = std.PIV, q = {}, side = (s, g) => { const j = std.J[s], hx = P.hips; q.y0 ??= j.A.y * b.foot + (j.K.y - j.A.y) * b.shin + (j.H.y - j.K.y) * b.leg; // もものつけ根の高さ
    const H = V(j.H.x, q.y0, j.H.z * b.hip), K = V(j.K.x - j.H.x, j.K.y - j.H.y, (j.K.z - j.H.z) * .9).multiplyScalar(b.leg).add(H); K.y = H.y + (j.K.y - j.H.y) * b.leg; const A = V(j.A.x - j.K.x, 0, (j.A.z - j.K.z) * .9).multiplyScalar(b.shin).add(K); A.y = j.A.y * b.foot; q.hy ??= H.y + (hx.y - j.H.y); return { H, K, A }; };
  const R = side('R'), L = side('L'), hips = V(0, q.hy, 0), spine = V(0, q.hy + (P.spine.y - P.hips.y) * b.torso, 0), chest = V(0, spine.y + (P.chest.y - P.spine.y) * b.torso, 0), neck = V(P.neck.x, chest.y + (P.neck.y - P.chest.y) * b.torso, 0), head = V(P.head.x, neck.y + (P.head.y - P.neck.y) * b.neck, 0);
  for (const [s, o] of [['R', R], ['L', L]]) { const j = std.J[s], S = V(j.S.x, chest.y + (j.S.y - P.chest.y) * b.torso, j.S.z * b.shoulder), d = S.clone().sub(j.S); o.S = S; o.E = j.E.clone().add(d); o.W = j.W.clone().add(d); }
  const PIV = { hips, spine, chest, neck, head, saya: P.saya.clone().add(V(0, hips.y - P.hips.y, 0)) }, J = { R, L };
  return { id, b, J, PIV, LA: R.S.distanceTo(R.E), LB: R.E.distanceTo(R.W), LT: R.H.distanceTo(R.K), LS: R.K.distanceTo(R.A), k: PIV.hips.y / P.hips.y };
}
// 骨ごとの、伸び縮みの割合（骨の座標。手足の骨は x=長さの向き y=前 z=横、胴の骨は x=前後 y=上 z=横）
const scales = b => { const o = { hips: [b.hd, 1, b.hip], spine: [b.wd, b.torso, b.waist], chest: [b.cd, b.torso, b.chest], lum: [(b.hd + b.wd) / 2, b.torso, (b.hip + b.waist) / 2], rib: [(b.cd + b.wd) / 2, b.torso, (b.chest + b.waist) / 2], clR: [b.cd, b.torso, b.chest], clL: [b.cd, b.torso, b.chest], bust: [b.cd, b.torso, b.chest], neck: [b.nk, b.neck, b.nk], head: [1, 1, 1] }; for (const s of 'RL') { o['ua' + s] = [1, b.arm, b.arm]; o['fa' + s] = [1, b.fore, b.fore]; o['th' + s] = [b.leg, b.thigh, b.thigh]; o['sh' + s] = [b.shin, b.calf, b.calf]; o['ft' + s] = [b.foot, b.foot, b.foot]; o['to' + s] = [b.foot, b.foot, b.foot]; } return o; };
// 造形の点と向きを、体格に合わせて動かした形を作る。B0・B1＝ふつうの体・その人の体の、作ったときの姿勢の骨
export function warp(g, bones, B0, B1, b) {
  const S = scales(b), n = bones.length, M = [], N = []; for (let i = 0; i < n; i++) { const s = S[bones[i]] || [1, 1, 1], i0 = B0[bones[i]].clone().invert(); M.push(B1[bones[i]].clone().scale(V(...s)).multiply(i0).elements); N.push(B1[bones[i]].clone().scale(V(1 / s[0], 1 / s[1], 1 / s[2])).multiply(i0).elements); }
  const P = g.attributes.position.array, Q = g.attributes.normal.array, I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array, c = P.length / 3, p = new Float32Array(c * 3), q = new Float32Array(c * 3);
  for (let v = 0; v < c; v++) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], a = Q[v * 3], d = Q[v * 3 + 1], e = Q[v * 3 + 2]; let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0, t = 0;
    for (let k = 0; k < 4; k++) { const w = W[v * 4 + k]; if (!w) continue; const m = M[I[v * 4 + k]], r = N[I[v * 4 + k]]; t += w; px += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); py += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); pz += w * (m[2] * x + m[6] * y + m[10] * z + m[14]); nx += w * (r[0] * a + r[4] * d + r[8] * e); ny += w * (r[1] * a + r[5] * d + r[9] * e); nz += w * (r[2] * a + r[6] * d + r[10] * e); }
    t = t || 1; const l = Math.hypot(nx, ny, nz) || 1; p[v * 3] = px / t; p[v * 3 + 1] = py / t; p[v * 3 + 2] = pz / t; q[v * 3] = nx / l; q[v * 3 + 1] = ny / l; q[v * 3 + 2] = nz / l; }
  const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setAttribute('aP', new THREE.BufferAttribute(p, 3)); o.setAttribute('aN', new THREE.BufferAttribute(q, 3)); o.setIndex(g.index); return o;
}
