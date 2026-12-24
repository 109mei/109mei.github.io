// 人物と武器の塗りの部品：顔の影の形・金属の映り込み・毛先の細さ。画像はどれも、ここで計算して作る（素材は読み込まない）
import * as THREE from 'three';
const { abs, min, max, sin, cos, exp, PI, hypot } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const tex = (d, w, h, f, o = {}) => { const t = new THREE.DataTexture(d, w, h, f); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; Object.assign(t, o); t.needsUpdate = true; return t; };
/* ---- 顔の影の形 ---- 横＝顔を縦の筒とみた回り角（−115〜115度。右が光の来る側） 縦＝あご〜ひたい（高さ 1.485〜1.685m）
   値＝「光がこの角度まで横へ回ったら、影に入る」しきい値（0〜180度）。光の角度と比べるだけで、影の形がなめらかに切り替わる。
   ただの筒なら 90度＋回り角。そこへ、絵として見せたい形を足す：鼻の影、影の側の頬に残る三角の光、目のくぼみ、下くちびるの下 */
function faceMap() {
  const W = 160, H = 128, A = new Float32Array(W * H), tri = (x, y, P) => { let m = 1e9; for (let i = 0; i < 3; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % 3], l = hypot(bx - ax, by - ay); m = min(m, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / l); } return m; }; // 三角の内側ほど大きい（反時計回り）
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = (i / (W - 1) - .5) * 230, y = 1.485 + j / (H - 1) * .20, Y = (y - 1.485) * 1000; let t = p < 0 ? 90 + p * .86 : 90 + p; // Y=あごからの高さ(mm)
    t -= 15 * exp(-(((p + 19) / 11) ** 2) - (((Y - 92) / 12) ** 2)); // 影の側の、目頭のくぼみ
    { const m = tri(p, Y, [[-54, 82], [-34, 34], [-20, 80]]); t += 26 * ss(-3, 7, m); } // 頬の三角の光
    { const m = tri(p, Y, [[-2, 104], [-30, 48], [-2, 53]]); t = t + (30 - t) * ss(-1.5, 2.2, m); } // 鼻の影：鼻すじから、影の側の小鼻の下へ
    if (p > -3 && p < 26) t = max(t, 118 * ss(-3, 1, p)); // 鼻すじの、光の側
    t -= 13 * exp(-(((p + 12) / 22) ** 2) - (((Y - 23) / 5) ** 2)); // 下くちびるの下
    t -= 24 * ss(14, 2, Y) * ss(60, 10, abs(p)); // あごの先の下がわ
    A[j * W + i] = clamp(t, 4, 178);
  }
  const B = new Float32Array(W * H); for (let n = 0; n < 2; n++) { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, w = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const k = (2 - abs(a)) * (2 - abs(b)); s += A[clamp(j + b, 0, H - 1) * W + clamp(i + a, 0, W - 1)] * k; w += k; } B[j * W + i] = s / w; } A.set(B); }
  const D = new Uint16Array(W * H); for (let i = 0; i < A.length; i++) D[i] = THREE.DataUtils.toHalfFloat(A[i] / 180); return tex(D, W, H, THREE.RedFormat, { type: THREE.HalfFloatType });
}
/* ---- 金属の映り込み（MatCap） ---- 球に映った夜の街。上に街灯の白い帯、左に桃・右に水色の看板、下は暗い路面 */
function capMap() {
  const N = 128, D = new Uint8Array(N * N * 4), box = (x, a, b, s) => ss(a - s, a + s, x) * (1 - ss(b - s, b + s, x));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) / N * 2 - 1, y = (j + .5) / N * 2 - 1, r = hypot(x, y), z = Math.sqrt(max(0, 1 - r * r)), rx = 2 * z * x, ry = 2 * z * y, rz = 2 * z * z - 1; // 映った先の向き
    let a = .10 + .16 * ss(-.2, .9, ry), c = [a * .80, a * .74, a * 1.12]; const add = (k, R, G, B) => { c[0] += k * R; c[1] += k * G; c[2] += k * B; };
    add(box(ry, .50, .74, .03) * .95, .95, .96, 1); add(box(ry, .80, .86, .02) * .35, .9, .92, 1); // 街灯の帯
    add(box(rx, -.96, -.70, .03) * box(ry, -.12, .62, .05) * .95, 1, .22, .52); add(box(rx, .68, .96, .03) * box(ry, -.16, .66, .05) * .85, .16, .82, 1); // 看板
    add(box(rx, -.52, -.44, .02) * box(ry, .0, .40, .04) * .5, 1, .68, .34); add(box(rx, .30, .36, .02) * box(ry, .02, .34, .04) * .45, .7, .5, 1); add(exp(-(((ry + .02) / .09) ** 2)) * .22, .62, .46, .95); // 遠い灯り・地平の明るみ
    const g = ss(-.05, -.30, ry); c = c.map((v, k) => v * (1 - g * .80) + g * [.030, .020, .060][k]); add(ss(.80, 1, r) * .20, .75, .60, 1);
    for (let k = 0; k < 3; k++) D[(j * N + i) * 4 + k] = 255 * clamp(c[k]) ** (1 / 2.2); D[(j * N + i) * 4 + 3] = 255;
  }
  return tex(D, N, N, THREE.RGBAFormat, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
}
export const uFaceT = { value: faceMap() }, uCapT = { value: capMap() };
/* ---- 毛先 ---- 髪の頂点ごとに、そこの厚み（裏側の面までの近さ）を測る。輪郭線を、細い毛先へ向けて消すため。0=ふつう 1=毛先 */
export function thin(g) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, S = .012, G = new Map(), key = (x, y, z) => (x + 200) * 160000 + (y + 0) * 400 + z + 200, out = new Uint8Array(n), c = v => Math.floor(v / S);
  for (let i = 0; i < n; i++) { const k = key(c(P[i * 3]), c(P[i * 3 + 1]), c(P[i * 3 + 2])); let a = G.get(k); if (!a) G.set(k, a = []); a.push(i); }
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], d = N[i * 3 + 2], X = c(x), Y = c(y), Z = c(z); let best = .024;
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) for (const j of G.get(key(X + u, Y + v, Z + w)) || []) { if (N[j * 3] * a + N[j * 3 + 1] * b + N[j * 3 + 2] * d > -.35) continue; const e = P[j * 3] - x, f = P[j * 3 + 1] - y, h = P[j * 3 + 2] - z, l = hypot(e, f, h); if (l < best && e * a + f * b + h * d < l * -.2) best = l; }
    out[i] = 255 * (1 - ss(.0035, .0135, best));
  }
  g.setAttribute('aThin', new THREE.BufferAttribute(out, 1, true)); return g;
}
