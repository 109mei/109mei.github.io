// 腕の計算：肩（鎖骨）→ひじ→前腕のねじれ→手首→握り。調べたことと出典は docs/arm.md
// どちらの腕も「右腕」として解く（左腕は、体の左右を裏返した世界で解いて、あとで戻す）。長さは m、角度はラジアン
// 座標は胸から見た向き：x=前 y=上 z=体の外側。Vector3 を使わず数だけで書くのは、1コマに 60 回ほど試すため
const { sqrt, sin, cos, atan2, asin, acos, min, max, abs, exp, PI } = Math, D = PI / 180, clamp = (x, a, b) => x < a ? a : x > b ? b : x, ss = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const sq = x => x * x, past = (x, a, b) => { if (x <= a) return 0; x = (x - a) / (b - a); x *= x; return x / (1 + x * .16); }, /* 限りで 0.86、その先はゆるやかに頭打ち */  wrap = x => x > PI ? x - 2 * PI : x < -PI ? x + 2 * PI : x;
// 手：手首から見た、柄の通る所（指先の向き・親指の向き・手のひらの向き）。TILT=ふつうに握ったときの、前腕の向きと柄のなす角（親指側へ 70 度）
export const HAND = 1.12, PALM = { x: .0815 * HAND, y: -.0041 * HAND, z: .034 * HAND, tilt: 70 * D }; // HAND=手の大きさ。頭を大きくした体に合わせて、実物の割合より少し大きくする（手が小さいと、作り物に見える）
// 人の関節の限り（ラジアン）：[楽な範囲の終わり, 限り]
// つらさの重み。大きいほど避ける。目に付く順（胴・頭へのめり込み＞腕どうし＞手首＞ひじの向き＞ねじれ）に、tools/arms.mjs の数を見ながら決めた
export const Q = {
  nat: 1.2, face: 1.8, pb: .12, pd: .66, po: .40, // 自然なひじの向き：全体の強さ／顔へ引き寄せやすい向き／うしろ・下・外へ
  gs: .72, gu: 2, eo: 19, sl: .6, // 柄の傾きを、手のひらの中で受け持つ割合とずれ／楽な手首の反り（度）／剣で、手が柄を回るのを嫌がる強さ
  tw: .20, tw2: 3.6, wr: .08, wr2: 4.8, back: 7, over: 6.7, high: 1.8, spin: 1.45, // 前腕のねじれ（いつも・限りの近く）／手首／上腕のうしろ・体の前・上がりすぎ・ひねり
  body: 1, head: 1.1, arm: 1.7, rod: 1, keep: .48, // めり込み：胴・頭・もう片方の腕・武器／前のコマの向きを保つ
};
const LIM = { pron: [52 * D, 80 * D], sup: [55 * D, 86 * D], flex: [32 * D, 66 * D], ext: [44 * D, 68 * D], rad: [12 * D, 23 * D], uln: [24 * D, 38 * D], spin: [58 * D, 90 * D] };
// 胴の太さ（だ円）。fighter.js の torso と同じ値
const TY = [.90, 1.0, 1.10, 1.22, 1.32, 1.40, 1.46], TA = [.120, .114, .114, .126, .124, .096, .060], TB = [.170, .156, .152, .174, .176, .140, .070], N_ = 64, YA = new Float64Array(N_ + 2), YB = new Float64Array(N_ + 2);
{ const L = (T, y) => { if (y <= TY[0]) return T[0]; for (let i = 1; i < 7; i++) if (y < TY[i]) return T[i - 1] + (T[i] - T[i - 1]) * (y - TY[i - 1]) / (TY[i] - TY[i - 1]); return T[6]; }; for (let i = 0; i < N_ + 2; i++) { YA[i] = L(TA, .78 + i * .72 / N_); YB[i] = L(TB, .78 + i * .72 / N_); } }
// 線分どうしの、いちばん近い距離の二乗
function seg2(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) {
  const ux = bx - ax, uy = by - ay, uz = bz - az, vx = dx - cx, vy = dy - cy, vz = dz - cz, rx = ax - cx, ry = ay - cy, rz = az - cz, a = ux * ux + uy * uy + uz * uz, e = vx * vx + vy * vy + vz * vz, f = vx * rx + vy * ry + vz * rz, c = ux * rx + uy * ry + uz * rz, b = ux * vx + uy * vy + uz * vz, dn = a * e - b * b;
  let s = dn > 1e-9 ? clamp((b * f - c * e) / dn, 0, 1) : 0, t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  return sq(rx + ux * s - vx * t) + sq(ry + uy * s - vy * t) + sq(rz + uz * s - vz * t);
}
// 関節の止まり：[曲がりにくくなり始める所, これ以上は曲がらない所]（度）。手首の限りは、健康な大人の測定（反り 55〜75・曲げ 65〜80・親指側 15〜25・小指側 30〜45）の内側に取る
const STOP = { flex: [40, 58], ext: [40, 56], rad: [13, 21], uln: [27, 38], pron: [58, 80], sup: [62, 84] }, stop = (x, k) => { const a = STOP[k][0] * D, b = STOP[k][1] * D; return x <= a ? x : a + (b - a) * Math.tanh((x - a) / (b - a)); };
export class Arm {
  constructor(g, J, W) { // g=右 1・左 -1 J=造形の関節（手前の腕の骨の長さを取る） W=武器
    this.g = g; this.fx = this.fz = 1; /* 胴の厚みと幅の割合（体格） */ const S = J.S, E = J.E, Wr = J.W; this.a0 = this.LA = S.distanceTo(E); this.b0 = this.LB = E.distanceTo(Wr); this.st = 1; this.S0 = [S.x, S.y - 1.2, S.z * g]; this.round = W.pole ? 1 : 0; this.fist = W.punch ? 1 : 0; this.rest = 0; // round=丸い柄（どこからでも握れる） fist=こぶしで握る（にぎる棒が刃と直角。武器は手に固定） rest=手が柄を握る、決まった向き
    this.S = [0, 0, 0]; this.E = [0, 0, 0]; this.W = [0, 0, 0]; this.L = [1, 0, 0]; this.R = [0, 1, 0]; this.P = [0, 0, -1]; this.n = [0, -1, 0]; this.pn = [0, 0, 0]; this.v = 0; this.phi = 0; this.gam = PALM.tilt; this.tau = 0; this.flex = 0; this.dev = 0; this.gap = 0; this.on = false; this.cost = 0; this.al = 0;
    this.c = new Float64Array(3); this.H = new Float64Array(9); this.hip = new Float64Array(12); this.hd = new Float64Array(3); this.tgt = new Float64Array(3); this.other = null; this.rod = new Float64Array(12); this.rods = 0; this.held = 1; this.wx = this.wy = this.wz = 0; this.pull = new Float64Array(3); this.pw = 0; this.fix = 0; this.fp = 0; this.fg = 0; // pull=ひじを向ける方（胸から見て） pw=その強さ 0〜1
  }
  // 胴の中へ、どれだけ入っているか（m だけ太らせて見る）
  trunk(x, y, z, m) {
    let h = y + 1.2; if (h < 1.10) { const H = this.hip, a = x - H[9], b = y - H[10], c = z - H[11]; x = H[0] * a + H[1] * b + H[2] * c; h = H[3] * a + H[4] * b + H[5] * c + .93; z = H[6] * a + H[7] * b + H[8] * c; } if (h > 1.48 || h < .80) return 0;
    const u = (h - .78) * (N_ / .72), i = u | 0, t = u - i, A = (YA[i] + (YA[i + 1] - YA[i]) * t) * this.fx + m, B = (YB[i] + (YB[i + 1] - YB[i]) * t) * this.fz + m, r = sq(x / A) + sq(z / B); return r >= 1 ? 0 : (1 - sqrt(r)) * A;
  }
  // 鎖骨：腕の上がり・前への伸び・うしろへの引きに合わせて、肩の付け根が動く（肩甲上腕リズム）。胸の骨の付け根（胸鎖関節）を中心に回す
  collar(ux, uy, uz, reach) {
    const up = ss(uy, -.45, .85), fw = max(0, ux), bk = max(0, -ux), cr = max(0, -uz), far = ss(reach, .80, 1.02), el = 25 * D * up + 5 * D * far * max(0, uy) - 3 * D * far * max(0, -uy), pr = (15 * D * fw * (1 - .35 * up) + 17 * D * cr + 13 * D * far * (fw + .6 * cr)) - 19 * D * ss(bk, .10, .95); // el=上がる pr=前へ出る（負なら、うしろへ引く）
    const S0 = this.S0, cx = .058, cy = .205, cz = .026, x = S0[0] - cx, y = S0[1] - cy, z = S0[2] - cz, a = cos(el), b = sin(el), y1 = y * a + z * b, z1 = z * a - y * b, c = cos(pr), d = sin(pr); this.S[0] = cx + x * c + z1 * d; this.S[1] = cy + y1; this.S[2] = cz + z1 * c - x * d; this.lift = el; this.fore = pr;
  }
  // 前腕の向き F から、握りの回り（phi）と、手の中での柄の傾き（gam）を決め、手の向きと手首の場所を出す
  grip(Fx, Fy, Fz) {
    const H = this.H, fx = Fx * H[0] + Fy * H[1] + Fz * H[2], fy = Fx * H[3] + Fy * H[4] + Fz * H[5], fz = Fx * H[6] + Fy * H[7] + Fz * H[8], k = sqrt(fx * fx + fz * fz), r = this.rest; let al = atan2(-fz, fx) - r; al = wrap(al); if (this.round || abs(al) > 2.4) { const q = this.al - r; if (al - q > PI) al -= 2 * PI; else if (al - q < -PI) al += 2 * PI; } // 前の向きから続くように数える
    this.a_ = al + r; const w = k * k, t0 = Q.eo * D; let ph = this.round ? al - k * t0 / (w + .10) : this.fist ? .60 * Math.tanh(k * (k * al - .10) / (.5 + w) / .60) : 1.08 * Math.tanh(k * (k * al - t0) / (Q.sl + w) / 1.08), th = k * (al - ph); // ph=手が柄を回る角 th=甲側への反り。手首は、少し甲側へ反らせて握るのが楽で、力も入る。丸い柄（長柄）は、どこからでも握れる
    const e = LIM.ext[0], f = -LIM.flex[0]; if (th > e) { const x = th - e, y = x - .42 * Math.tanh(x / .42); ph += y / max(k, .25); } else if (th < f) { const x = f - th, y = x - .42 * Math.tanh(x / .42); ph -= y / max(k, .25); } ph += r; // 手首で受けきれないぶんは、手が柄を回る
    const be = atan2(k, fy), T = PALM.tilt; let ga = this.fist ? T + (be - T) * .72 : T + (be - T + Q.gu * D) * Q.gs; ga = T + (ga > T ? 34 * D * Math.tanh((ga - T) / (34 * D)) : 38 * D * Math.tanh((ga - T) / (38 * D))); // 柄は、手のひらの中でも斜めになれる。残りを手首が受け持つ
    if (this.fix > 0) { ph += (this.fp + r - ph) * this.fix; ga += (T + this.fg - ga) * this.fix; } /* 剣が手に固定されているとき */ this.p_ = ph; this.g_ = ga; const c = cos(ph), s = sin(ph), Xx = c * H[0] - s * H[6], Xy = c * H[1] - s * H[7], Xz = c * H[2] - s * H[8], Zx = s * H[0] + c * H[6], Zy = s * H[1] + c * H[7], Zz = s * H[2] + c * H[8], a = cos(ga), b = sin(ga), L = this.L, R = this.R, P = this.P;
    L[0] = a * H[3] + b * Xx; L[1] = a * H[4] + b * Xy; L[2] = a * H[5] + b * Xz; R[0] = b * H[3] - a * Xx; R[1] = b * H[4] - a * Xy; R[2] = b * H[5] - a * Xz; P[0] = -Zx; P[1] = -Zy; P[2] = -Zz;
    const q = this.c; this.wx = q[0] - PALM.x * L[0] - PALM.y * R[0] - PALM.z * P[0]; this.wy = q[1] - PALM.x * L[1] - PALM.y * R[1] - PALM.z * P[1]; this.wz = q[2] - PALM.x * L[2] - PALM.y * R[2] - PALM.z * P[2]; const l = this.loose; if (l > 0) { const t = this.tgt; this.wx += (t[0] - this.wx) * l; this.wy += (t[1] - this.wy) * l; this.wz += (t[2] - this.wz) * l; }
  }
  // 肩→手首の軸と、ひじの回る円。W=手首の場所
  ring(wx, wy, wz) {
    const S = this.S; let tx = wx - S[0], ty = wy - S[1], tz = wz - S[2], d = sqrt(tx * tx + ty * ty + tz * tz) || 1e-6; tx /= d; ty /= d; tz /= d; const M = (this.a0 + this.b0) * .9965, k = d > M ? min(1.08, d / M) : 1, q = clamp(d, .14, M * k); this.LA = this.a0 * k; this.LB = this.b0 * k; this.st = k; this.gap = d > M * k ? d - M * k : 0; this.tx = tx; this.ty = ty; this.tz = tz; this.d = q;
    const c = (this.LA * this.LA + q * q - this.LB * this.LB) / (2 * this.LA * q), h = this.LA * sqrt(max(0, 1 - c * c)); this.cx = S[0] + tx * this.LA * c; this.cy = S[1] + ty * this.LA * c; this.cz = S[2] + tz * this.LA * c; this.h = h; this.ox = S[0] + tx * q; this.oy = S[1] + ty * q; this.oz = S[2] + tz * q;
  }
  // ひじが自然に向く方：手をいちばん楽に顔へ引き寄せられる向き（Kim・Rosen）と、重さで下がる向きを混ぜる
  natural() {
    const { tx, ty, tz } = this, fx = this.ox - .09, fy = this.oy - .30, fz = this.oz, k = Q.face / (sqrt(fx * fx + fy * fy + fz * fz) + .12), up = ss(this.oy, .10, .45), gx = fx * k - Q.pb, gy = fy * k - Q.pd * (1 - .75 * up), gz = fz * k + Q.po + .25 * up, p = gx * tx + gy * ty + gz * tz; let ux = gx - p * tx, uy = gy - p * ty, uz = gz - p * tz, l = sqrt(ux * ux + uy * uy + uz * uz) || 1e-6; this.sure = ss(l, .10, .50) * ss(this.h, .008, .070); /* 腕がほとんど伸びていれば、ひじの向きは見た目に出ない */ ux /= l; uy /= l; uz /= l;
    this.ux = ux; this.uy = uy; this.uz = uz; this.nx = ty * uz - tz * uy; this.ny = tz * ux - tx * uz; this.nz = tx * uy - ty * ux;
  }
  // ひじの回り角 f の、つらさ
  trial(f, keep) {
    const c = cos(f), s = sin(f); let ex = this.ux * c + this.nx * s, ey = this.uy * c + this.ny * s, ez = this.uz * c + this.nz * s, Ex = this.cx + ex * this.h, Ey = this.cy + ey * this.h, Ez = this.cz + ez * this.h, Ox = this.ox, Oy = this.oy, Oz = this.oz; const iB = 1 / this.LB, iA = 1 / this.LA, S = this.S; let Fx = (Ox - Ex) * iB, Fy = (Oy - Ey) * iB, Fz = (Oz - Ez) * iB, k = Q.nat * this.sure * (1 - c);
    if (this.held > .5) { // 握った手：手首の場所は、前腕の向きで変わる。もう一度解いてから、手首とねじれを見る
      this.grip(Fx, Fy, Fz); let tx = this.wx - S[0], ty = this.wy - S[1], tz = this.wz - S[2], d = sqrt(tx * tx + ty * ty + tz * tz) || 1e-6; tx /= d; ty /= d; tz /= d; d = clamp(d, .14, (this.LA + this.LB) * .9965); const a = (this.LA * this.LA + d * d - this.LB * this.LB) / (2 * this.LA * d), h = this.LA * sqrt(max(0, 1 - a * a)), p = ex * tx + ey * ty + ez * tz; ex -= p * tx; ey -= p * ty; ez -= p * tz; const l = 1 / (sqrt(ex * ex + ey * ey + ez * ez) || 1e-6); ex *= l; ey *= l; ez *= l;
      Ex = S[0] + tx * this.LA * a + ex * h; Ey = S[1] + ty * this.LA * a + ey * h; Ez = S[2] + tz * this.LA * a + ez * h; Ox = S[0] + tx * d; Oy = S[1] + ty * d; Oz = S[2] + tz * d; Fx = (Ox - Ex) * iB; Fy = (Oy - Ey) * iB; Fz = (Oz - Ez) * iB; k += this.wrist(Fx, Fy, Fz, ex, ey, ez);
    }
    const Ux = (Ex - S[0]) * iA, Uy = (Ey - S[1]) * iA, Uz = (Ez - S[2]) * iA; k += Q.back * past(-Ux, .47, .80) + Q.over * past(-Uz, .50, .82); if (Uy > -.05) k += sq(Uy + .05) * Q.high; // うしろへ行きすぎ・体の前を横切りすぎ・ひじが肩より上がる
    { // 上腕のひねり：垂らした腕を、いちばん短い回し方でその向きへ持っていったときを 0 とする
      const q = max(.04, 1 - Uy), ax = -Uy + Uz * Uz / q, ay = Ux, az = -Ux * Uz / q, p = Fx * Ux + Fy * Uy + Fz * Uz, bx = Fx - p * Ux, by = Fy - p * Uy, bz = Fz - p * Uz, l = bx * bx + by * by + bz * bz; if (l > .02) { const t = abs(atan2(ax * (by * Uz - bz * Uy) + ay * (bz * Ux - bx * Uz) + az * (bx * Uy - by * Ux), ax * bx + ay * by + az * bz)); k += min(1, l * 3) * Q.spin * past(t, LIM.spin[0], LIM.spin[1]); } }
    // めり込み：胴・頭・もう片方の腕・武器の柄
    let d = this.trunk(Ex, Ey, Ez, .050); let w = d * d * 2600 + d * 26; d = this.trunk(S[0] + (Ex - S[0]) * .72, S[1] + (Ey - S[1]) * .72, S[2] + (Ez - S[2]) * .72, .024); w += (d * d * 2600 + d * 26) * .7; for (let i = 0; i < 3; i++) { const t = i === 0 ? .30 : i === 1 ? .60 : .86; d = this.trunk(Ex + (Ox - Ex) * t, Ey + (Oy - Ey) * t, Ez + (Oz - Ez) * t, i === 0 ? .046 : i === 1 ? .042 : .034); w += d * d * 2600 + d * 26; } k += w * Q.body;
    const H = this.hd; for (let i = 0; i < 4; i++) { const t = i * .3, x = i < 3 ? Ex + (Ox - Ex) * t : S[0] + (Ex - S[0]) * .6, y = i < 3 ? Ey + (Oy - Ey) * t : S[1] + (Ey - S[1]) * .6, z = i < 3 ? Ez + (Oz - Ez) * t : S[2] + (Ez - S[2]) * .6, r = sq(x - H[0]) + sq((y - H[1]) * .88) + sq(z - H[2]); if (r < .0218) { const q = .1476 - sqrt(r); k += (q * 40 + q * q * 900) * Q.head; } } // 顔をふさがない
    const o = this.other; if (o) { const a = seg2(Ex, Ey, Ez, Ox, Oy, Oz, o[3], o[4], o[5], o[6], o[7], o[8]), b = seg2(Ex, Ey, Ez, Ox, Oy, Oz, o[0], o[1], o[2], o[3], o[4], o[5]); if (a < .0050) { const q = .0707 - sqrt(a); k += (q * 22 + q * q * 500) * Q.arm; } if (b < .0058) { const q = .0762 - sqrt(b); k += (q * 22 + q * q * 500) * Q.arm; } }
    for (let i = 0; i < this.rods; i++) { const r = this.rod, j = i * 6, a = seg2(r[j], r[j + 1], r[j + 2], r[j + 3], r[j + 4], r[j + 5], Ex, Ey, Ez, Ex + (Ox - Ex) * .8, Ey + (Oy - Ey) * .8, Ez + (Oz - Ez) * .8); if (a < .0027) { const q = .052 - sqrt(a); k += (q * 24 + q * q * 500) * Q.rod; } }
    if (keep !== null) k += Q.keep * min(1, abs(wrap(f - keep)) / 1.3); return k; // 前のコマの向きから、むやみに変えない
  }
  // 手首の曲がりと、前腕のねじれの、つらさ。e=ひじの張り出す向き
  wrist(Fx, Fy, Fz, ex, ey, ez) {
    const L = this.L, R = this.R, P = this.P, fl = asin(clamp(-(Fx * P[0] + Fy * P[1] + Fz * P[2]), -1, 1)), de = asin(clamp(-(Fx * R[0] + Fy * R[1] + Fz * R[2]), -1, 1)), t = this.twist(Fx, Fy, Fz, ex, ey, ez); this.fl_ = fl; this.de_ = de; this.t_ = t;
    return Q.wr * (sq((fl + 14 * D) / .70) + sq((de + 6 * D) / .35)) + Q.tw * min(2.6, sq(t - 4 * D)) + Q.wr2 * (past(fl, LIM.flex[0], LIM.flex[1]) + past(-fl, LIM.ext[0], LIM.ext[1]) + past(de, LIM.rad[0], LIM.rad[1]) + past(-de, LIM.uln[0], LIM.uln[1])) + Q.tw2 * (past(t, LIM.pron[0], LIM.pron[1]) + past(-t, LIM.sup[0], LIM.sup[1]));
  }
  // 前腕のねじれ：親指が、ひじの内側と同じ向きのときを 0。手のひらが下を向く（内ひねり）のが正
  twist(Fx, Fy, Fz, ex, ey, ez) {
    const R = this.R, p = ex * Fx + ey * Fy + ez * Fz, ax = p * Fx - ex, ay = p * Fy - ey, az = p * Fz - ez, q = R[0] * Fx + R[1] * Fy + R[2] * Fz, bx = R[0] - q * Fx, by = R[1] - q * Fy, bz = R[2] - q * Fz; return -atan2((ay * bz - az * by) * Fx + (az * bx - ax * bz) * Fy + (ax * by - ay * bx) * Fz, ax * bx + ay * by + az * bz);
  }
  // いまの形を確かめて、肩・ひじ・手首をそろえる。f=ひじの回り角
  place(f, n) {
    for (let i = 0; i < n; i++) { // 手の向きと手首の場所は、たがいに決め合うので、繰り返して合わせる
      const c = cos(f), s = sin(f), ex = this.ux * c + this.nx * s, ey = this.uy * c + this.ny * s, ez = this.uz * c + this.nz * s, E = this.E, W = this.W; E[0] = this.cx + ex * this.h; E[1] = this.cy + ey * this.h; E[2] = this.cz + ez * this.h; W[0] = this.ox; W[1] = this.oy; W[2] = this.oz; this.n[0] = ex; this.n[1] = ey; this.n[2] = ez;
      if (i === n - 1) break; const iB = 1 / this.LB; if (this.held) this.grip((W[0] - E[0]) * iB, (W[1] - E[1]) * iB, (W[2] - E[2]) * iB); if (i < 2) this.collar((E[0] - this.S[0]) / this.LA, (E[1] - this.S[1]) / this.LA, (E[2] - this.S[2]) / this.LA, this.far()); this.ring(this.wx, this.wy, this.wz); this.turnTo(ex, ey, ez); f = 0; }
  }
  far() { const S = this.S0; return sqrt(sq(this.wx - S[0]) + sq(this.wy - S[1]) + sq(this.wz - S[2])) / (this.a0 + this.b0); }
  turnTo(x, y, z) { const { tx, ty, tz } = this, p = x * tx + y * ty + z * tz; let ux = x - p * tx, uy = y - p * ty, uz = z - p * tz; const l = sqrt(ux * ux + uy * uy + uz * uz) || 1e-6; this.ux = ux / l; this.uy = uy / l; this.uz = uz / l; this.nx = ty * this.uz - tz * this.uy; this.ny = tz * this.ux - tx * this.uz; this.nz = tx * this.uy - ty * this.ux; } // 角 0 の向きを、この向きにする
  // 柄を離れた手の向き：前腕の先に、ex だけ甲側へ反らせて付ける。tw=前腕のねじれ（手のひらを下へ向けるのが正） k=混ぜる割合
  loosen(tw, ex, k, dv = 0) { // dv=親指の側へ傾ける（負なら小指の側）
    const E = this.E, W = this.W, n = this.n, i = 1 / this.LB, Fx = (W[0] - E[0]) * i, Fy = (W[1] - E[1]) * i, Fz = (W[2] - E[2]) * i, p = n[0] * Fx + n[1] * Fy + n[2] * Fz; let ax = p * Fx - n[0], ay = p * Fy - n[1], az = p * Fz - n[2]; const l = 1 / (sqrt(ax * ax + ay * ay + az * az) || 1e-6); ax *= l; ay *= l; az *= l; const bx = Fy * az - Fz * ay, by = Fz * ax - Fx * az, bz = Fx * ay - Fy * ax, c = cos(tw), s = -sin(tw), rx = ax * c + bx * s, ry = ay * c + by * s, rz = az * c + bz * s, qx = ry * Fz - rz * Fy, qy = rz * Fx - rx * Fz, qz = rx * Fy - ry * Fx, a = cos(ex), d = -sin(ex); // q=手のひらの向き
    const L = this.L, R = this.R, P = this.P, m = 1 - k, u = cos(dv), v = sin(dv), lx = Fx * a + qx * d, ly = Fy * a + qy * d, lz = Fz * a + qz * d; L[0] = L[0] * m + (lx * u + rx * v) * k; L[1] = L[1] * m + (ly * u + ry * v) * k; L[2] = L[2] * m + (lz * u + rz * v) * k; R[0] = R[0] * m + (rx * u - lx * v) * k; R[1] = R[1] * m + (ry * u - ly * v) * k; R[2] = R[2] * m + (rz * u - lz * v) * k; let q = 1 / (sqrt(L[0] * L[0] + L[1] * L[1] + L[2] * L[2]) || 1); L[0] *= q; L[1] *= q; L[2] *= q; q = L[0] * R[0] + L[1] * R[1] + L[2] * R[2]; R[0] -= q * L[0]; R[1] -= q * L[1]; R[2] -= q * L[2]; q = 1 / (sqrt(R[0] * R[0] + R[1] * R[1] + R[2] * R[2]) || 1); R[0] *= q; R[1] *= q; R[2] *= q; P[0] = R[1] * L[2] - R[2] * L[1]; P[1] = R[2] * L[0] - R[0] * L[2]; P[2] = R[0] * L[1] - R[1] * L[0];
  }
  // 関節の止まりで、手の向きを戻す。前腕のねじれ → 手首の曲がりの順。戻したら true（武器は、手といっしょに回す。fighter.js の reachOut）
  limit() {
    const E = this.E, W = this.W, i = 1 / this.LB, F0 = (W[0] - E[0]) * i, F1 = (W[1] - E[1]) * i, F2 = (W[2] - E[2]) * i, L = this.L, R = this.R, P = this.P, t = this.tau, t1 = t + ((t >= 0 ? stop(t, 'pron') : -stop(-t, 'sup')) - t) * (1 - ss(abs(t), 112 * D, 176 * D)); /* 裏返しの近く（±180度）では戻さない。戻すと、境目をまたいだ時に、武器が一コマで反対へ回る */ let moved = false;
    if (abs(t - t1) > 1e-4) { const c = cos(t - t1), s = sin(t - t1); for (const v of [L, R, P]) { const q = (v[0] * F0 + v[1] * F1 + v[2] * F2) * (1 - c), x = v[0] * c + (F1 * v[2] - F2 * v[1]) * s + F0 * q, y = v[1] * c + (F2 * v[0] - F0 * v[2]) * s + F1 * q, z = v[2] * c + (F0 * v[1] - F1 * v[0]) * s + F2 * q; v[0] = x; v[1] = y; v[2] = z; } this.tau = t1; moved = true; }
    const a = L[0] * F0 + L[1] * F1 + L[2] * F2, b = R[0] * F0 + R[1] * F1 + R[2] * F2, c = P[0] * F0 + P[1] * F1 + P[2] * F2, de = asin(clamp(-b, -1, 1)), fl = asin(clamp(-c, -1, 1)), d1 = de >= 0 ? stop(de, 'rad') : -stop(-de, 'uln'), f1 = fl >= 0 ? stop(fl, 'flex') : -stop(-fl, 'ext');
    if (a < .05 || abs(de - d1) + abs(fl - f1) > 1e-4) { let B = -sin(d1), C = -sin(f1), A = sqrt(max(.10, 1 - B * B - C * C)); const l = 1 / sqrt(A * A + B * B + C * C); A *= l; B *= l; C *= l; const u = B * c - C * b, v = C * a - A * c, w = A * b - B * a, k = A * a + B * b + C * c, g = 1 / max(.05, 1 + k), M = [u * u * g + k, u * v * g + w, u * w * g - v, u * v * g - w, v * v * g + k, v * w * g + u, u * w * g + v, v * w * g - u, w * w * g + k]; // 手から見た前腕の向きを、限りの内側（A,B,C）へ移す、いちばん短い回し方
      for (let j = 0; j < 3; j++) { const x = L[j], y = R[j], z = P[j]; L[j] = x * M[0] + y * M[1] + z * M[2]; R[j] = x * M[3] + y * M[4] + z * M[5]; P[j] = x * M[6] + y * M[7] + z * M[8]; } this.flex = f1; this.dev = d1; moved = true; }
    return moved;
  }
  // 解く。dt=進んだ時間 first=はじめの一コマ（前の形を引き継がない） loose=手が柄を離れた割合
  solve(dt, first, loose) {
    this.loose = loose; this.held = loose < .5 ? 1 : 0; const n = this.n, fresh = first || !this.on; this.on = true; if (fresh) { this.v = 0; this.al = this.rest; }
    // 手首のおよその場所（前のコマの手の向きで）。はじめは、肩から柄へ向かう前腕で
    { const c = this.c, S = this.S0; let x = c[0] - S[0], y = c[1] - S[1] + .12, z = c[2] - S[2] - .05; if (!fresh) { x = c[0] - this.E[0]; y = c[1] - this.E[1]; z = c[2] - this.E[2]; } const l = 1 / (sqrt(x * x + y * y + z * z) || 1); this.grip(x * l, y * l, z * l); }
    { let x = this.wx - this.S0[0], y = this.wy - this.S0[1], z = this.wz - this.S0[2]; const l = 1 / (sqrt(x * x + y * y + z * z) || 1); if (fresh) this.collar(x * l * .7, y * l * .7 - .4, z * l * .7 + .2, this.far()); else { const E = this.E, S = this.S; this.collar((E[0] - S[0]) / this.LA, (E[1] - S[1]) / this.LA, (E[2] - S[2]) / this.LA, this.far()); } }
    this.ring(this.wx, this.wy, this.wz); this.natural(); let keep = null; if (!fresh) keep = atan2(n[0] * this.nx + n[1] * this.ny + n[2] * this.nz, n[0] * this.ux + n[1] * this.uy + n[2] * this.uz);
    let b = 0, bk = 1e9; for (let i = -8; i < 8; i++) { const f = i * PI / 8, k = this.trial(f, keep); if (k < bk) { bk = k; b = f; } } if (keep !== null) { const k = this.trial(keep, keep); if (k < bk) { bk = k; b = keep; } } for (let st = .16; st > .012; st *= .5) { const k1 = this.trial(b + st, keep), k2 = this.trial(b - st, keep); if (k1 < bk) { bk = k1; b += st; } else if (k2 < bk) { bk = k2; b -= st; } } this.cost = bk; if (this.pw > 0) { const q = this.pull, p = q[0] * this.tx + q[1] * this.ty + q[2] * this.tz, x = q[0] - p * this.tx, y = q[1] - p * this.ty, z = q[2] - p * this.tz; if (x * x + y * y + z * z > 1e-4) { const f = atan2(x * this.nx + y * this.ny + z * this.nz, x * this.ux + y * this.uy + z * this.uz); b += wrap(f - b) * this.pw; if (this.pw > .5) keep = null; } } // 既製モーションの、ひじの向きに合わせる
    if (keep !== null && dt > 0) { // ひじは、ばねで追いつく（いきなり向きを変えない。動き出しと止まりが、やわらかい）
      const m = max(1, Math.ceil(dt / .009)), h = dt / m, w = 34; let x = 0, v = this.v, go = wrap(b - keep); if (abs(go) > 2 && go * v < 0 && abs(v) > 2) go += go < 0 ? 2 * PI : -2 * PI; /* ほぼ真反対へ回る時は、回り始めた向きのまま行く（毎コマ向きが入れかわると、途中で止まって抜け出せない） */ for (let i = 0; i < m; i++) { v += (w * w * (go - x) - 2 * w * v) * h; v = clamp(v, -15, 15); x += v * h; } this.v = v; b = keep + x; } else if (keep !== null) b = keep; else this.v = 0;
    this.place(b, 4); this.gapNow = this.gap; const E = this.E, W = this.W, iB = 1 / this.LB; this.phi = this.p_; this.gam = this.g_; this.al = this.a_; if (this.held) { this.wrist((W[0] - E[0]) * iB, (W[1] - E[1]) * iB, (W[2] - E[2]) * iB, n[0], n[1], n[2]); this.flex = this.fl_; this.dev = this.de_; this.tau = this.t_; }
  }
}
