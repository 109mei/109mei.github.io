// どの端末・どのブラウザでも、同じ数になる計算。sin や atan2 はブラウザごとに最後の桁が違うので、足し算・掛け算・平方根だけで組む
// （オンラインでは二人の端末が同じ一合をそれぞれ計算する。1桁でも違うと、当たりの結果が分かれてしまう）。式は fdlibm と同じ
const { sqrt, abs, floor } = Math, PI = 3.141592653589793, P2 = 1.5707963267948966;
const P2a = 1.57079632673412561417e+00, P2b = 6.07710050630396597660e-11, P2c = 2.02226624879595063154e-21; // π/2 を三つに分けたもの
const ks = x => { const z = x * x; return x + z * x * (-1.66666666666666324348e-01 + z * (8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06 + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10))))); };
const kc = x => { const z = x * x, h = .5 * z, w = 1 - h; return w + ((1 - w - h) + z * z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05 + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11)))))); };
export const sin = x => { if (x > -.7853 && x < .7853) return ks(x); const n = floor(x / P2 + .5), r = x - n * P2a - n * P2b - n * P2c, q = n - 4 * floor(n / 4); return q === 0 ? ks(r) : q === 1 ? kc(r) : q === 2 ? -ks(r) : -kc(r); };
export const cos = x => { if (x > -.7853 && x < .7853) return kc(x); const n = floor(x / P2 + .5), r = x - n * P2a - n * P2b - n * P2c, q = n - 4 * floor(n / 4); return q === 0 ? kc(r) : q === 1 ? -ks(r) : q === 2 ? -kc(r) : ks(r); };
const AH = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00], AL = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
export const atan = v => {
  const neg = v < 0; let x = neg ? -v : v, id = -1; if (x > 1e17) return neg ? -P2 : P2;
  if (x >= .4375) { if (x < 1.1875) { if (x < .6875) { id = 0; x = (2 * x - 1) / (2 + x); } else { id = 1; x = (x - 1) / (x + 1); } } else if (x < 2.4375) { id = 2; x = (x - 1.5) / (1 + 1.5 * x); } else { id = 3; x = -1 / x; } }
  const z = x * x, w = z * z, s1 = z * (3.33333333333329318027e-01 + w * (1.42857142725034663711e-01 + w * (9.09088713343650656196e-02 + w * (6.66107313738753120669e-02 + w * (4.97687799461593236017e-02 + w * 1.62858201153657823623e-02))))), s2 = w * (-1.99999999998764832476e-01 + w * (-1.11111104054623557880e-01 + w * (-7.69187620504482999495e-02 + w * (-5.83357013379057348645e-02 + w * -3.65315727442169155270e-02))));
  const r = id < 0 ? x - x * (s1 + s2) : AH[id] - ((x * (s1 + s2) - AL[id]) - x); return neg ? -r : r;
};
export const atan2 = (y, x) => { if (x === 0) return y > 0 ? P2 : y < 0 ? -P2 : 0; if (y === 0) return x > 0 ? 0 : PI; const z = atan(abs(y / x)), r = x > 0 ? z : PI - z; return y < 0 ? -r : r; };
export const asin = x => x >= 1 ? P2 : x <= -1 ? -P2 : atan(x / sqrt((1 - x) * (1 + x)));
export const acos = x => x >= 1 ? 0 : x <= -1 ? PI : P2 - asin(x);
export const hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c);
// 累乗。二乗・三乗は掛け算、それ以外は log と exp から
export const p2_ = x => x * x, p3_ = x => x * x * x;
const L2 = .6931471805599453, SQ2 = 1.4142135623730951, F = new Float64Array(1), U = new Uint32Array(F.buffer); // 上の32ビットは U[1]（いまの端末は、すべてリトルエンディアン）
const log = x => { F[0] = x; let e = (U[1] >>> 20) - 1023; U[1] = U[1] & 0xfffff | 1023 << 20; let m = F[0]; if (m > SQ2) { m *= .5; e++; } const s = (m - 1) / (m + 1), z = s * s; let t = 0; for (let k = 21; k > 0; k -= 2) t = t * z + 1 / k; return e * L2 + 2 * s * t; };
const exp = x => { const n = floor(x / L2 + .5), r = x - n * L2; let t = 1; for (let k = 14; k > 0; k--) t = 1 + t * r / k; if (n < -1000) return 0; F[0] = t; U[1] += n << 20; return F[0]; };
export const pow_ = (x, y) => x > 0 ? exp(y * log(x)) : x === 0 ? (y === 0 ? 1 : 0) : NaN;
