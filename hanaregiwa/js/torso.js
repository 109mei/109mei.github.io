// 胴の骨を細かくする。造形データの骨は 腰・腹・胸 の三つなので、そのあいだに 腰椎(lum)・肋(rib) を、両肩に 肩甲骨(clR・clL) を、胸の前に 息をする胸(bust) を足す
// 三つの骨の向き（だから、腕と武器の場所）は変えずに、皮のつき方だけを分け直す。背中は一か所で折れずに丸くしなり、腕を前へ出すと肩と胸の皮もついてくる
import * as THREE from 'three';
export const MORE = ['lum', 'rib', 'clR', 'clL', 'bust'];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, abs, round } = Math, ss = (x, a, b) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, CP = [.058, .205, .026]; // CP=鎖骨のつけ根（胸の骨から見て）
// 皮のつき方を分け直す（ふつうの体の寸法で、高さと左右の場所から決める。服と肌が同じ分け方になるので、ずれない）
export function reskin(g, B) {
  const P = g.attributes.position?.array, I = g.attributes.skinIndex?.array, W = g.attributes.skinWeight?.array; if (!I) return g; const continue_ = (o, q, t) => { const L = [...q].filter(e => e[1] > 1.2).sort((a, b) => b[1] - a[1]).slice(0, 4), m = L.reduce((a, b) => a + b[1], 0) || 1; let left = t; for (let k = 0; k < 4; k++) { const e = L[k]; if (!e) { I[o + k] = 0; W[o + k] = 0; continue; } const w = k === L.length - 1 ? left : min(left, round(e[1] / m * t)); I[o + k] = e[0]; W[o + k] = w; left -= w; } }; /* 重い順に四つまで */ const [hi, sp, ch, lu, ri, cr, cl, bu] = ['hips', 'spine', 'chest', ...MORE].map(n => B.indexOf(n)), n = I.length / 4;
  for (let v = 0; v < n; v++) { const o = v * 4, q = new Map(); let t = 0; for (let k = 0; k < 4; k++) if (W[o + k]) { q.set(I[o + k], (q.get(I[o + k]) || 0) + W[o + k]); t += W[o + k]; } const h = q.get(hi) || 0, s = q.get(sp) || 0, c = q.get(ch) || 0; if (!h && !s && !c) continue; const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], put = (b, w) => { if (w > 0) q.set(b, (q.get(b) || 0) + w); };
    q.delete(hi); q.delete(sp); q.delete(ch); const T = h + s + c; if (h && !s && !c) { put(hi, T); continue_(o, q, t); continue; } // 裾や、もものつけ根は、腰についたまま
    const u = ss(y, .965, 1.135), w = ss(y, 1.085, 1.345), low = T * (1 - w) * (1 - w), mid = T * 2 * w * (1 - w), top = T * w * w; // u=腰→腹 w=腹→胸
    put(hi, low * (1 - u) * (1 - u)); put(lu, low * 2 * u * (1 - u)); put(sp, low * u * u); put(ri, mid); const side = ss(abs(z), .040, .135) * ss(y, 1.20, 1.36) * (1 - ss(y, 1.47, 1.53)) * .85, f = top * side, r = top - f, b = r * ss(x, .015, .085) * ss(y, 1.13, 1.22) * (1 - ss(y, 1.36, 1.43)); put(z > 0 ? cr : cl, f); put(bu, b); put(ch, r - b); continue_(o, q, t); }
  g.attributes.skinIndex.needsUpdate = g.attributes.skinWeight.needsUpdate = true; return g;
}
export const pivots = (PIV, k = 1) => ({ lum: V(0, (PIV.hips.y + PIV.spine.y) / 2 + .050 * k, 0), rib: V(0, (PIV.spine.y + PIV.chest.y) / 2 + .055 * k, 0), clR: V(CP[0], PIV.chest.y + CP[1] * k, CP[2]), clL: V(CP[0], PIV.chest.y + CP[1] * k, -CP[2]), bust: V(0, PIV.chest.y + .10 * k, 0) }); // 作ったときの場所
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), sc = V(), p = V(), a = V(), b = V(), M = new THREE.Matrix4();
const half = (A, B, pa, pb, at, o) => { a.subVectors(at, pa).applyMatrix4(A); b.subVectors(at, pb).applyMatrix4(B); qa.setFromRotationMatrix(A); qb.setFromRotationMatrix(B); o.compose(p.addVectors(a, b).multiplyScalar(.5), qa.slerp(qb, .5), sc.set(1, 1, 1)); };
// 毎コマ、腕を解いたあとに呼ぶ。limb=両腕（肩甲骨の上がり lift・前への出 fore） breath=息（-1〜1）
export function bendTorso(B, PIV, at, limb, breath) {
  half(B.hips, B.spine, PIV.hips, PIV.spine, at.lum, B.lum); half(B.spine, B.chest, PIV.spine, PIV.chest, at.rib, B.rib);
  for (const s of ['R', 'L']) { const A = limb[s], m = s === 'R' ? 1 : -1, l = A.lift || 0, f = A.fore || 0, c = Math.cos(l), d = Math.sin(l), C = Math.cos(f), S = Math.sin(f), P = at['cl' + s]; M.set(C, -d * S, c * S * m, P.x - PIV.chest.x, 0, c, d * m, P.y - PIV.chest.y, -S * m, -d * C * m, c * C, P.z - PIV.chest.z, 0, 0, 0, 1); B['cl' + s].multiplyMatrices(B.chest, M); }
  const k = .5 + .5 * breath; M.makeScale(1 + .052 * k, 1 + .012 * k, 1 + .020 * k).setPosition(at.bust.x - PIV.chest.x, at.bust.y - PIV.chest.y + .004 * k, at.bust.z - PIV.chest.z); B.bust.multiplyMatrices(B.chest, M);
}
