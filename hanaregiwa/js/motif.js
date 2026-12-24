// 人ごとの柄（motif 0〜17）と、だれの物でもない共通の形（18〜23）、筆の毛の流れ。どれも計算で描いた絵で、起動時に一度だけ作って使い回す
// 1) 形の絵：影の形を「ふちまでの距離」にして1枚に並べる。かけら・紋・足もとの輪が同じ絵を使う（大きくしても、ふちがぼけない）
// 2) ふちの形：斬撃の軌跡のふちと、輪の外側の凹凸。柄ごとに1行
// 3) 筆：1本ずつ墨の量が違う毛の束。値は「どこまで消えずに残るか」。古い所・墨の少ない毛から、かすれて切れる
import * as THREE from 'three';
export const CELL = 96, COLS = 6, ROWS = 4, KINDS = 18, SPREAD = 13, UNIT = CELL * .5 * .80; // SPREAD=距離を測る幅(画素) UNIT=形の1が何画素か
const { sin, cos, PI, abs, min, max, floor, sqrt, hypot } = Math, TAU = PI * 2, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* ---------- 形 ---------- x右 y上、−1〜1。b=影の形 d=中の明るい線や面 */
const poly = (x, P, open) => { P.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); if (!open) x.closePath(); }, star = (x, n, r1, r2, a0 = PI / 2) => poly(x, Array.from({ length: n * 2 }, (_, i) => { const a = a0 + i * PI / n, r = i % 2 ? r2 : r1; return [cos(a) * r, sin(a) * r]; }));
const line = (x, w, f) => { x.lineWidth = w; x.beginPath(); f(x); x.stroke(); }, fill = (x, f, rule) => { x.beginPath(); f(x); x.fill(rule); };
export const SHAPE = [
  { // 0 羽根：片側に切れ込みの入った、反った羽根
    b: x => { fill(x, x => { x.moveTo(-.10, -.98); x.quadraticCurveTo(-.52, -.40, -.46, .12); x.lineTo(-.30, .06); x.quadraticCurveTo(-.40, .55, .14, .98); x.quadraticCurveTo(.50, .50, .40, .08); x.lineTo(.25, .06); x.quadraticCurveTo(.36, -.20, .24, -.42); x.lineTo(.12, -.36); x.quadraticCurveTo(.10, -.70, -.10, -.98); }); },
    d: x => line(x, .09, x => { x.moveTo(-.06, -.86); x.quadraticCurveTo(-.10, .10, .12, .80); }) },
  { // 1 氷：六角の柱のかけら
    b: x => fill(x, x => poly(x, [[-.05, 1], [.36, .52], [.42, -.38], [.08, -1], [-.34, -.56], [-.40, .40]])), d: x => { line(x, .08, x => { x.moveTo(-.05, .92); x.lineTo(.04, .36); x.lineTo(.10, -.40); x.lineTo(.08, -.92); x.moveTo(-.38, .38); x.lineTo(.04, .36); x.lineTo(.34, .50); }); } },
  { // 2 六角：中の抜けた六角
    b: x => { const h = (r, s = 1) => Array.from({ length: 6 }, (_, i) => [cos(i * PI / 3 * s) * r, sin(i * PI / 3 * s) * r]); fill(x, x => { poly(x, h(.94)); poly(x, h(.46, -1)); }); }, d: x => line(x, .10, x => poly(x, Array.from({ length: 6 }, (_, i) => [cos(i * PI / 3) * .74, sin(i * PI / 3) * .74]))) },
  { // 3 三日月
    b: x => fill(x, x => { x.arc(0, 0, .95, -PI * .62, PI * .62); x.quadraticCurveTo(.62, .02, cos(PI * .62) * .95, -sin(PI * .62) * .95); }), d: x => line(x, .10, x => x.arc(0, 0, .78, -PI * .30, PI * .30)) },
  { // 4 火の粉：ゆらぐ炎の舌
    b: x => fill(x, x => { x.moveTo(.10, 1); x.bezierCurveTo(.30, .42, .70, .16, .56, -.42); x.bezierCurveTo(.46, -.86, .10, -.98, -.08, -.96); x.bezierCurveTo(-.52, -.92, -.66, -.44, -.44, -.02); x.bezierCurveTo(-.34, .18, -.30, .30, -.30, .48); x.bezierCurveTo(-.10, .30, -.04, .18, .00, .04); x.bezierCurveTo(.16, .36, .14, .70, .10, 1); }), d: x => fill(x, x => { x.moveTo(.06, -.10); x.bezierCurveTo(.30, -.36, .26, -.74, .00, -.78); x.bezierCurveTo(-.28, -.74, -.26, -.40, -.08, -.30); x.closePath(); }) },
  { // 5 花びら：先の割れた一枚
    b: x => fill(x, x => { x.moveTo(0, -.98); x.bezierCurveTo(-.70, -.50, -.84, .46, -.30, .92); x.quadraticCurveTo(-.10, .90, 0, .58); x.quadraticCurveTo(.10, .90, .30, .92); x.bezierCurveTo(.84, .46, .70, -.50, 0, -.98); }), d: x => line(x, .09, x => { x.moveTo(0, -.80); x.lineTo(0, .20); x.moveTo(-.10, -.50); x.quadraticCurveTo(-.36, -.10, -.34, .38); x.moveTo(.10, -.50); x.quadraticCurveTo(.36, -.10, .34, .38); }) },
  { // 6 四つ角の星：勲章のきらめき
    b: x => fill(x, x => { x.moveTo(0, 1); x.quadraticCurveTo(.12, .12, .68, 0); x.quadraticCurveTo(.12, -.12, 0, -1); x.quadraticCurveTo(-.12, -.12, -.68, 0); x.quadraticCurveTo(-.12, .12, 0, 1); }), d: x => fill(x, x => { x.moveTo(0, .52); x.quadraticCurveTo(.06, .06, .30, 0); x.quadraticCurveTo(.06, -.06, 0, -.52); x.quadraticCurveTo(-.06, -.06, -.30, 0); x.quadraticCurveTo(-.06, .06, 0, .52); }) },
  { // 7 しぶき：尾を引く水の粒
    b: x => { fill(x, x => { x.moveTo(.02, 1); x.bezierCurveTo(.10, .34, .54, .02, .50, -.40); x.bezierCurveTo(.46, -.80, .16, -.94, -.06, -.92); x.bezierCurveTo(-.40, -.88, -.56, -.56, -.46, -.24); x.bezierCurveTo(-.36, .10, -.06, .36, .02, 1); }); fill(x, x => x.arc(.60, .42, .15, 0, TAU)); fill(x, x => x.arc(-.52, .34, .10, 0, TAU)); }, d: x => line(x, .12, x => x.arc(-.02, -.42, .30, PI * .75, PI * 1.35)) },
  { // 8 岩：割れた石
    b: x => fill(x, x => poly(x, [[-.30, .88], [.34, .80], [.86, .26], [.70, -.46], [.16, -.90], [-.58, -.74], [-.92, -.10], [-.72, .52]])), d: x => line(x, .09, x => { x.moveTo(-.30, .82); x.lineTo(-.10, .16); x.lineTo(.80, .24); x.moveTo(-.10, .16); x.lineTo(-.34, -.36); x.lineTo(-.86, -.10); x.moveTo(-.34, -.36); x.lineTo(.14, -.82); }) },
  { // 9 蝶：開いた四枚の羽
    b: x => { for (const s of [1, -1]) fill(x, x => { x.moveTo(0, .06); x.bezierCurveTo(s * .16, .60, s * .60, 1.02, s * .96, .78); x.bezierCurveTo(s * 1.04, .40, s * .72, .06, s * .30, .00); x.bezierCurveTo(s * .80, -.10, s * .74, -.62, s * .44, -.90); x.bezierCurveTo(s * .30, -.70, s * .10, -.60, 0, -.20); }); fill(x, x => x.ellipse(0, -.05, .07, .42, 0, 0, TAU)); }, d: x => { for (const s of [1, -1]) line(x, .08, x => { x.moveTo(s * .10, .10); x.quadraticCurveTo(s * .50, .34, s * .78, .66); x.moveTo(s * .10, -.10); x.quadraticCurveTo(s * .40, -.30, s * .44, -.66); }); } },
  { // 10 葉：ふちの切れた葉
    b: x => fill(x, x => { const L = [[0, 1], [.20, .62], [.16, .56], [.44, .30], [.36, .24], [.54, -.10], [.42, -.12], [.40, -.52], [.06, -.78], [.07, -1], [-.07, -1], [-.06, -.78], [-.40, -.52], [-.42, -.12], [-.54, -.10], [-.36, .24], [-.44, .30], [-.16, .56], [-.20, .62]]; poly(x, L); }), d: x => line(x, .08, x => { x.moveTo(0, -.80); x.lineTo(0, .74); for (const y of [-.42, -.04, .30]) for (const s of [1, -1]) { x.moveTo(0, y); x.lineTo(s * .28, y + .22); } }) },
  { // 11 うろこ：重なる蛇の鱗
    b: x => fill(x, x => { x.moveTo(0, 1); x.quadraticCurveTo(.44, .80, .74, .30); x.bezierCurveTo(.84, -.40, .40, -.80, 0, -.98); x.bezierCurveTo(-.40, -.80, -.84, -.40, -.74, .30); x.quadraticCurveTo(-.44, .80, 0, 1); }), d: x => line(x, .10, x => { x.moveTo(0, .72); x.quadraticCurveTo(.30, .56, .50, .18); x.bezierCurveTo(.54, -.26, .28, -.52, 0, -.68); x.bezierCurveTo(-.28, -.52, -.54, -.26, -.50, .18); }) },
  { // 12 歯車
    b: x => fill(x, x => { const n = 8, P = []; for (let i = 0; i < n; i++) for (const [k, r] of [[-.24, .70], [-.15, .96], [.15, .96], [.24, .70]]) { const a = (i + k) / n * TAU; P.push([cos(a) * r, sin(a) * r]); } poly(x, P); x.moveTo(.30, 0); x.arc(0, 0, .30, 0, TAU, true); }), d: x => line(x, .10, x => x.arc(0, 0, .50, 0, TAU)) },
  { // 13 稲妻
    b: x => fill(x, x => poly(x, [[.18, 1], [-.46, -.02], [-.08, .02], [-.34, -1], [.48, .20], [.08, .16], [.52, .86]])), d: x => line(x, .09, x => { x.moveTo(.26, .78); x.lineTo(-.14, .10); x.lineTo(.12, .10); x.lineTo(-.16, -.56); }) },
  { // 14 牙：反った太い牙
    b: x => fill(x, x => { x.moveTo(-.50, .92); x.quadraticCurveTo(.10, 1.02, .44, .78); x.bezierCurveTo(.52, .10, .34, -.52, -.24, -1); x.bezierCurveTo(-.06, -.40, -.22, .30, -.50, .92); }), d: x => line(x, .10, x => { x.moveTo(-.16, .72); x.bezierCurveTo(.12, .10, .08, -.36, -.06, -.62); }) },
  { // 15 泡：輪と、照り
    b: x => fill(x, x => { x.arc(0, 0, .92, 0, TAU); x.moveTo(.68, 0); x.arc(0, 0, .68, 0, TAU, true); }), d: x => { fill(x, x => x.ellipse(-.40, .40, .20, .12, -.8, 0, TAU)); fill(x, x => x.arc(-.12, .58, .07, 0, TAU)); } },
  { // 16 鎖：ひとつの輪
    b: x => fill(x, x => { x.roundRect(-.52, -.96, 1.04, 1.92, .50); x.moveTo(-.18, .40); x.arc(0, .42, .19, PI, 0, true); x.lineTo(.19, -.42); x.arc(0, -.42, .19, 0, PI, true); x.closePath(); }, 'evenodd'), d: x => line(x, .10, x => { x.moveTo(-.35, -.44); x.lineTo(-.35, .44); x.arc(0, .44, .35, PI, PI * .55, true); }) },
  { // 17 画素：四角のかけらと、つなぐ線
    b: x => { for (const [a, b, w] of [[-.62, .20, .62], [.06, -.40, .46], [.16, .42, .30], [-.44, -.66, .34], [.58, .16, .20]]) fill(x, x => x.rect(a, b, w, w)); }, d: x => { fill(x, x => x.rect(-.44, .38, .26, .26)); fill(x, x => x.rect(.20, -.26, .18, .18)); } },
  // --- ここから、だれの物でもない形（起きたことの色で使う） ---
  { b: x => fill(x, x => poly(x, [[-.18, 1], [.44, -.62], [-.40, -.92]])), d: x => line(x, .08, x => { x.moveTo(-.16, .78); x.lineTo(-.24, -.70); }) }, // 18 とがった破片（崩れた・かわした）
  { b: x => fill(x, x => poly(x, [[-.46, .62], [.28, .78], [.80, .18], [.52, -.56], [-.30, -.70], [-.82, -.08]])), d: x => line(x, .09, x => { x.moveTo(-.44, .52); x.lineTo(.10, .10); x.lineTo(.46, -.50); x.moveTo(.10, .10); x.lineTo(.72, .18); }) }, // 19 砂利
  { b: x => fill(x, x => poly(x, [[0, .92], [.86, -.20], [.86, -.86], [0, .14], [-.86, -.86], [-.86, -.20]])), d: x => line(x, .10, x => { x.moveTo(-.68, -.36); x.lineTo(0, .54); x.lineTo(.68, -.36); }) }, // 20 矢じり（うしろから迫る）
  { b: x => fill(x, x => x.arc(0, 0, .78, 0, TAU)), d: x => fill(x, x => x.ellipse(-.22, .26, .30, .20, -.7, 0, TAU)) }, // 21 光の粒（ゲージ）
  { b: x => fill(x, x => poly(x, [[-.86, .40], [-.10, .66], [.88, .30], [.66, -.42], [-.54, -.52]])), d: x => line(x, .09, x => { x.moveTo(-.80, .34); x.lineTo(-.08, .50); x.lineTo(.80, .22); }) }, // 22 めくれた板（壁・舗装）
  { b: x => fill(x, x => { x.moveTo(0, 1); x.quadraticCurveTo(.07, .07, 1, 0); x.quadraticCurveTo(.07, -.07, 0, -1); x.quadraticCurveTo(-.07, -.07, -1, 0); x.quadraticCurveTo(-.07, .07, 0, 1); }), d: x => fill(x, x => x.arc(0, 0, .12, 0, TAU)) }, // 23 鉄の火花（弾いた）
];
// 白黒の絵を、ふちまでの距離（画素。中が正）にする。二乗距離を縦横に一度ずつなめて求める
const INF = 1e20; function edt1(f, o, st, n, v, z, d) { v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 0; q < n; q++) d[q] = f[o + q * st]; for (let q = 1, k = 0, s = 0; q < n; q++) { do { const r = v[k]; s = (d[q] - d[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; f[o + q * st] = d[r] + (q - r) * (q - r); } }
function sdf(a, N) { const o = new Float64Array(N * N), i = new Float64Array(N * N), v = new Uint16Array(N), z = new Float64Array(N + 1), d = new Float64Array(N); for (let k = 0; k < N * N; k++) { const c = a[k * 4 + 3] / 255; o[k] = c === 1 ? 0 : c === 0 ? INF : max(0, .5 - c) ** 2; i[k] = c === 1 ? INF : c === 0 ? 0 : max(0, c - .5) ** 2; } for (const f of [o, i]) { for (let x = 0; x < N; x++) edt1(f, x, N, N, v, z, d); for (let y = 0; y < N; y++) edt1(f, y * N, 1, N, v, z, d); } const r = new Float32Array(N * N); for (let k = 0; k < N * N; k++) r[k] = sqrt(i[k]) - sqrt(o[k]); return r; }
export function shapeTexture() {
  const N = CELL, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }), W = COLS * N, H = ROWS * N, out = new Uint8Array(W * H * 2);
  SHAPE.forEach((s, k) => { [s.b, s.d].forEach((f, ch) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, N, N); x.setTransform(UNIT, 0, 0, UNIT, N / 2, N / 2); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; f(x); const D = sdf(x.getImageData(0, 0, N, N).data, N), ox = (k % COLS) * N, oy = floor(k / COLS) * N; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) out[((oy + j) * W + ox + i) * 2 + ch] = clamp(.5 + D[j * N + i] / (2 * SPREAD)) * 255; }); }); // 絵は下の行から並ぶので、y は上が正のまま読める
  const t = new THREE.DataTexture(out, W, H, THREE.RGFormat, THREE.UnsignedByteType); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
/* ---------- ふちの形 ---------- 0〜1でひと続き。返り値は外へ出る高さ */
const fr = x => x - floor(x), tent = x => 1 - abs(fr(x) * 2 - 1), saw = x => fr(x), H1 = (i, s) => fr(sin(i * 127.1 + s * 311.7) * 43758.5453), seg = (u, n, s, f) => { const i = floor(u * n), a = H1(i % n, s), b = H1((i + 1) % n, s); return f(fr(u * n), a, b, i); };
const EDGE = [
  u => saw(u * 5) ** 1.8 * (.55 + .45 * H1(floor(u * 5), 1)) + .16 * saw(u * 20),                                   // 0 羽根：細い枝が、後ろへ流れる
  u => seg(u, 9, 2, (f, a) => max(0, 1 - abs(f - (.3 + .4 * a)) * (2.6 + 2 * a)) * (.35 + .65 * a)),                    // 1 氷：高さのそろわない、とがった柱
  u => { const f = fr(u * 5); return clamp(min((f - .08) * 7, (.62 - f) * 7), 0, 1) * (floor(u * 5) % 2 ? .52 : .9); }, // 2 六角：斜めに立ち上がる台
  u => (1 - abs(sin(u * 4 * PI))) ** .9 * .95,                                                                    // 3 三日月：えぐれて、角だけが立つ
  u => { const f = fr(u * 5), h = .4 + .6 * H1(floor(u * 5), 3); return h * f ** 1.4 * (1 - ss(.80, 1, f)) * 1.35; },     // 4 炎：後ろへなびく舌
  u => { const f = fr(u * 5) * 2 - 1; return sqrt(max(0, 1 - f * f)) * .85 - .30 * max(0, 1 - abs(f) * 5); },            // 5 花びら：丸い花弁と、先の割れ
  u => { let h = .05; for (const [c, k, a] of [[.12, 26, .95], [.38, 40, .5], [.60, 30, .8], [.86, 46, .42]]) h = max(h, a / (1 + (abs(u - c) * k) ** 1.5) - .12); return h; }, // 6 星：まばらな、鋭い光
  u => { const f = fr(u * 4); return (f < .72 ? (f / .72) ** 2.4 : max(0, 1 - (f - .72) / .10)) * (.6 + .4 * H1(floor(u * 4), 5)) + .10 * max(0, sin(u * 44 * PI)) * f; }, // 7 しぶき：せり上がって、巻く波
  u => seg(u, 8, 6, (f, a, b) => (.25 + .75 * a) * (1 - ss(.86, 1, f)) + (.25 + .75 * b) * ss(.86, 1, f)),               // 8 岩：不ぞろいの塊
  u => .55 * abs(sin(u * 3 * PI)) ** .7 + .40 * abs(sin(u * 6 * PI + .6)) ** 2,                                         // 9 蝶：大小の羽のふち
  u => { const f = fr(u * 3); return (f ** .8 * (1 - ss(.78, 1, f))) * .8 + .22 * saw(u * 18) * (1 - f); },             // 10 葉：ぎざぎざの葉先
  u => { const f = fr(u * 6); return sqrt(max(0, 1 - (1 - f) ** 2)) * .75 * (1 - ss(.94, 1, f)); },                      // 11 うろこ：片側へ重なる
  u => { const f = fr(u * 7); return clamp(min(f * 16, (.52 - f) * 16), 0, 1) * .80; },                                  // 12 歯車：四角い歯
  u => seg(u, 12, 8, (f, a, b, i) => (i % 2 ? (1 - f) : f) ** 1.2 * (.35 + .65 * (i % 2 ? a : b))),                      // 13 稲妻：折れ曲がる線
  u => { const f = fr(u * 4), h = floor(u * 4) % 2 ? .55 : 1; return h * max(0, 1 - f * 1.15) ** 1.7; },                  // 14 牙：反った、大きな牙
  u => seg(u, 7, 9, (f, a) => { const r = .22 + .28 * a; return sqrt(max(0, r * r - (f - .5) ** 2)) * 1.9; }),           // 15 泡：大きさの違う丸
  u => { const f = fr(u * 6), o = floor(u * 6) % 2; return o ? .34 : sqrt(max(0, 1 - abs(f * 2 - 1) ** 5)) * .80; },     // 16 鎖：太い輪と細い輪
  u => floor((.15 + .85 * H1(floor(u * 16), 10)) * 4) / 4 * (H1(floor(u * 16), 11) > .28 ? 1 : 0),                       // 17 画素：段々に欠ける
];
export function edgeTexture() { const W = 256, out = new Uint8Array(W * KINDS); for (let k = 0; k < KINDS; k++) for (let i = 0; i < W; i++) out[k * W + i] = clamp(EDGE[k]((i + .5) / W)) * 255; const t = new THREE.DataTexture(out, W, KINDS, THREE.RedFormat, THREE.UnsignedByteType); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
/* ---------- 筆 ---------- 横＝時間（0 古い所 → 1 いま引いている先） 縦＝毛の並び。R=残りやすさ G=墨の濃淡 */
export function brushTexture() {
  const W = 256, H = 128, R = rng(4177), n1 = (len, seed) => { const g = rng(seed), P = Array.from({ length: len + 2 }, g); return u => { const x = clamp(u) * len, i = floor(x), f = x - i, k = f * f * (3 - 2 * f); return P[i] * (1 - k) + P[i + 1] * k; }; };
  const a = n1(7, 11), b = n1(23, 12), c = n1(64, 13), st = Float32Array.from({ length: H }, () => R()), D = new Uint16Array(W * H * 2), h = THREE.DataUtils.toHalfFloat, rows = Array.from({ length: H }, (_, y) => { const f = n1(9 + floor(R() * 10), 100 + y); return f; });
  for (let y = 0; y < H; y++) { const v = y / (H - 1), ink = clamp(.10 + .52 * a(v) + .34 * b(v) + .30 * (c(v) - .5) + .16 * (st[y] - .5)); for (let x = 0; x < W; x++) { const u = x / (W - 1), dry = ss(.50, .80, rows[y](u)) * (1 - u) * .55, L = u ** .72 * (.42 + .72 * ink) - dry * .5; D[(y * W + x) * 2] = h(clamp(L, 0, 1.2)); D[(y * W + x) * 2 + 1] = h(clamp(.5 * b(v) + .5 * rows[y](u))); } }
  const t = new THREE.DataTexture(D, W, H, THREE.RGFormat, THREE.HalfFloatType); t.wrapT = THREE.MirroredRepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
/* ---------- かけらの飛び方 ---------- g=落ちる強さ（負は昇る） d=空気の重さ sp=回る速さ fl=ひらひら s=大きさ[最小,幅] up=上へ飛ぶ勢い way=向き：0ばらばらに回る 1進む向き 2画面を向く k=数の割合 l=残る時間 bo=跳ねる jit=かくかく動く */
export const FLY = [
  { g: .9, d: 3.6, sp: 2.6, fl: 1.5, s: [0.077, 0.064], up: 1.1, way: 0, k: .9, l: 1.0 },            // 0 羽根：舞って、ゆっくり落ちる
  { g: 7.5, d: .9, sp: 9, fl: 0, s: [0.064, 0.083], up: 1.7, way: 0, k: 1, l: .62, bo: .34 },          // 1 氷：弾けて、跳ねる
  { g: 1.2, d: 4.2, sp: 3, fl: 0, s: [0.070, 0.058], up: .8, way: 2, k: .75, l: .72 },                // 2 六角：宙に浮いて、とまる
  { g: .3, d: 2.4, sp: 13, fl: 0, s: [0.077, 0.064], up: .5, way: 2, k: .7, l: .66 },                 // 3 三日月：回りながら、すべるように飛ぶ
  { g: -2.6, d: 2.8, sp: 3, fl: 1.1, s: [0.038, 0.054], up: 1.4, way: 1, k: 1.5, l: .78 },            // 4 火の粉：昇る
  { g: 1.3, d: 3.0, sp: 4.5, fl: 1.9, s: [0.058, 0.064], up: 1.2, way: 0, k: 1.2, l: 1.05 },          // 5 花びら：ひらひら
  { g: 0, d: 5.2, sp: 1.2, fl: 0, s: [0.064, 0.096], up: .5, way: 2, k: .8, l: .58, tw: 1 },          // 6 星：その場で、またたく
  { g: 9.5, d: .5, sp: 0, fl: 0, s: [0.046, 0.056], up: 2.5, way: 1, k: 1.4, l: .70 },                // 7 しぶき：弧を描いて落ちる
  { g: 10, d: .3, sp: 6, fl: 0, s: [0.058, 0.096], up: 2.6, way: 0, k: .9, l: .95, bo: .30 },         // 8 岩：重く落ちて、転がる
  { g: -.7, d: 3.2, sp: .8, fl: 2.2, s: [0.077, 0.064], up: .9, way: 2, k: .6, l: 1.25, flap: 1 },    // 9 蝶：羽ばたいて、去る
  { g: 1.7, d: 2.6, sp: 4, fl: 1.4, s: [0.064, 0.064], up: 1.4, way: 0, k: 1.1, l: .95 },             // 10 葉
  { g: 5.0, d: 1.4, sp: 14, fl: 0, s: [0.054, 0.051], up: 1.5, way: 0, k: 1.2, l: .66 },              // 11 うろこ：ちらちら裏返る
  { g: 8.5, d: .5, sp: 7, fl: 0, s: [0.067, 0.070], up: 2.1, way: 2, k: .7, l: .92, bo: .42 },         // 12 歯車：回って、跳ねる
  { g: 0, d: 7.0, sp: 0, fl: 0, s: [0.077, 0.102], up: .3, way: 1, k: .9, l: .34, jit: 1 },           // 13 稲妻：一瞬で走って、消える
  { g: 8.0, d: .7, sp: 5, fl: 0, s: [0.067, 0.072], up: 1.8, way: 1, k: .8, l: .70 },                 // 14 牙：突き刺さるように飛ぶ
  { g: -1.5, d: 3.6, sp: .6, fl: 1.0, s: [0.044, 0.090], up: .8, way: 2, k: 1.1, l: .92, pop: 1 },    // 15 泡：浮いて、はじける
  { g: 10, d: .4, sp: 8, fl: 0, s: [0.059, 0.044], up: 2.0, way: 0, k: .9, l: .90, bo: .24 },         // 16 鎖：重い鉄の輪
  { g: 0, d: 4.8, sp: 0, fl: 0, s: [0.059, 0.077], up: .4, way: 2, k: .9, l: .60, jit: .6 },          // 17 画素：かくかく動いて、欠ける
  { g: 6.5, d: 1.3, sp: 10, fl: 0, s: [0.059, 0.077], up: 1.8, way: 0, k: 1, l: .60, bo: .25 },       // 18 とがった破片
  { g: 10, d: .3, sp: 7, fl: 0, s: [0.051, 0.077], up: 2.6, way: 0, k: 1, l: .90, bo: .30 },          // 19 砂利
  { g: 0, d: 3.5, sp: 0, fl: 0, s: [0.115, 0.051], up: .2, way: 1, k: 1, l: .45 },                    // 20 矢じり
  { g: -1.2, d: 3.4, sp: 0, fl: .4, s: [0.038, 0.044], up: 1.0, way: 2, k: 1, l: .70 },               // 21 光の粒
  { g: 9.5, d: .4, sp: 8, fl: 0, s: [0.064, 0.090], up: 2.2, way: 0, k: 1, l: .90, bo: .28 },         // 22 めくれた板
  { g: 1, d: 5.0, sp: 3, fl: 0, s: [0.051, 0.077], up: .6, way: 2, k: 1, l: .40, tw: 1 },             // 23 鉄の火花
];
export const NEUTRAL = [23, 21, 19, 23, 18, 18, 20, 21, 22, 18]; // 意味の色（fx.js の MEAN）ごとの、かけらの形
export const CROWN = [0, 0, 3, 1, 1, 2, 0, 2, 3, 1, 1, 1, 3, 0, 0, 2, 3, 3]; // 必殺で地面から突き上がる形：0とがる 1なびく 2丸い波 3角ばった柱
/* ---------- 輪と紋 ---------- n=並べる数 r=並べる半径 s=1つの大きさ rot=向き（度。0＝外向き） w=輪の線の太さ m=ふちの凹凸 f=ふちの繰り返し v=回る速さ in=内側にもう一重 */
export const RING = [
  { n: 9, r: .70, s: .30, rot: -28, w: .020, m: .10, f: 6, v: .5 },              // 0 羽根：翼のように、斜めに並ぶ
  { n: 6, r: .56, s: .40, rot: 0, w: .014, m: .13, f: 5, v: .0, in: 1 },           // 1 氷：六方へのびる結晶
  { n: 6, r: .66, s: .22, rot: 0, w: .030, m: .06, f: 6, v: .25, in: 1 },          // 2 六角：巣のように囲む
  { n: 3, r: .52, s: .46, rot: 90, w: .012, m: .05, f: 3, v: 1.5 },                // 3 三日月：三つの月が追いかける
  { n: 14, r: .74, s: .22, rot: 8, w: .024, m: .15, f: 7, v: .6 },                 // 4 炎の輪
  { n: 5, r: .44, s: .46, rot: 0, w: .012, m: .05, f: 5, v: .3 },                  // 5 五弁の花
  { n: 4, r: .60, s: .42, rot: 0, w: .010, m: .16, f: 4, v: .0, in: 1 },           // 6 四方へのびる星
  { n: 11, r: .78, s: .20, rot: 0, w: .034, m: .15, f: 5, v: .8 },                 // 7 立ち上がる水の冠
  { n: 7, r: .66, s: .28, rot: 20, w: .012, m: .12, f: 5, v: .0 },                 // 8 岩：めくれた石
  { n: 5, r: .62, s: .34, rot: 0, w: .010, m: .06, f: 4, v: .35 },                 // 9 蝶が輪になる
  { n: 12, r: .70, s: .26, rot: -40, w: .020, m: .05, f: 6, v: .0 },               // 10 葉の冠
  { n: 16, r: .72, s: .20, rot: 180, w: .016, m: .06, f: 8, v: 1.0, in: 1 },       // 11 とぐろを巻くうろこ
  { n: 3, r: .50, s: .44, rot: 0, w: .040, m: .10, f: 4, v: 1.1 },                 // 12 かみ合う歯車
  { n: 7, r: .62, s: .38, rot: 0, w: .012, m: .18, f: 4, v: .0 },                  // 13 四方へ走る稲妻
  { n: 10, r: .72, s: .28, rot: 180, w: .022, m: .11, f: 5, v: .0 },               // 14 内へかみつく牙
  { n: 8, r: .70, s: .20, rot: 0, w: .026, m: .07, f: 6, v: .4, in: 1 },           // 15 泡の輪
  { n: 12, r: .72, s: .23, rot: 90, w: .0, m: .0, f: 1, v: .7 },                   // 16 つながった鎖
  { n: 8, r: .70, s: .24, rot: 0, w: .018, m: .12, f: 4, v: .0, in: 1 },           // 17 回路の輪
];
// 起動時に一度だけ作って、効果（fx.js）と割り込みの絵（cutin.js）で分け合う
let TX; export const tex = () => TX ||= { sh: shapeTexture(), ed: edgeTexture(), br: brushTexture() };
/* ---------- 必殺の映像の幕 ---------- 人ごとに、流れる向きと線の種類と地紋が違う。[流れの向き（度。0＝その人の前へ）, 線の種類（0まっすぐ 1一点へ集まる 2渦を巻く 3折れて走る）, 地紋の大きさ, 地紋の傾き（度）, 地紋の回る速さ] */
export const DRAPE = [
  [14, 0, 2.3, 60, 0],     // 0 羽根：前へ吹く風
  [90, 1, 1.9, 0, 0],      // 1 氷：下から伸びる柱
  [0, 1, 3.0, 0, 0],       // 2 六角：巣
  [-24, 2, 2.1, 20, .5],   // 3 三日月：回る月
  [80, 0, 2.6, 0, 0],      // 4 炎：昇る
  [-40, 2, 2.4, 30, .25],  // 5 花びら：舞い散る
  [0, 1, 2.0, 0, 0],       // 6 星：四方へのびる光
  [8, 2, 2.5, -30, 0],     // 7 しぶき：うねる波
  [-86, 1, 1.8, 14, 0],    // 8 岩：落ちてくる
  [35, 2, 2.2, 0, 0],      // 9 蝶：ひらひらと昇る
  [-18, 0, 2.6, -40, .15], // 10 葉：横なぐりの葉
  [20, 2, 3.4, 180, 0],    // 11 うろこ：とぐろ
  [0, 2, 1.7, 0, .45],     // 12 歯車：回る
  [-60, 3, 2.0, 24, 0],    // 13 稲妻：折れて走る
  [-10, 1, 2.0, 200, 0],   // 14 牙：かみつく
  [88, 2, 2.4, 0, 0],      // 15 泡：昇る
  [0, 0, 2.2, 90, 0],      // 16 鎖：横へ引く
  [0, 3, 2.4, 0, 0],       // 17 画素：回路
];
/* ---------- 刃の軌跡と斬り跡 ---------- 武器ごとに違う。w=帯の太さ（刃の長さに対する割合） T=残る長さの倍率 hair=筆の毛（小さいほど太い筆） cut=すじの数 edge=ふちの柄の細かさ over=刃先より外へ出る割合
   kind=帯の形：0筆のひと払い 1三日月（両はしが細い） 2光の残り 3針（細い線だけ） 4節（切れ切れ） 5爪あと（離れた線）  both=石突の側にも刃がある
   hit=斬り跡：brush ひと払い heavy 重い影つき thin 細い三筋 cross 交わる moon 大きな弧 point 一点の星 chop 叩き割り snake うねる claw 並ぶ三筋 ring 輪 light 焼ける線 */
export const STROKE = {
  kata: { w: .82, T: 1, hair: .80, edge: 1.4, over: .05, hit: 'brush' }, odachi: { w: 1, T: 1.2, hair: .48, edge: .9, over: .10, hit: 'heavy' }, yari: { w: .42, T: .95, hair: .95, edge: 1.6, over: .06, hit: 'thin' }, nagi: { w: .66, T: 1.1, hair: .62, edge: 1.1, over: .06, kind: 1, both: 1, hit: 'moon' }, shinobi: { w: .60, T: .8, hair: 1.1, cut: 3, edge: 2, over: .04, hit: 'thin' }, soken: { w: .60, T: .9, hair: .8, cut: 2, edge: 1.6, over: .05, kind: 1, hit: 'cross' },
  rapier: { w: .34, T: .75, hair: 1.2, cut: 3, edge: 2.2, over: .03, kind: 3, hit: 'point' }, sabre: { w: .70, T: 1.05, hair: .42, edge: 1.2, over: .06, kind: 1, hit: 'moon' }, axe: { w: .52, T: 1.15, hair: .36, edge: .8, over: .12, hit: 'chop' }, scythe: { w: .62, T: 1.35, hair: .46, edge: 1, over: .10, kind: 1, hit: 'moon' }, halberd: { w: .50, T: 1.1, hair: .52, edge: 1, over: .08, hit: 'chop' }, whip: { w: .50, T: 1.4, hair: .75, edge: 1.4, over: .06, kind: 4, hit: 'snake' },
  dagger: { w: .90, T: .8, hair: 1.2, cut: 2, edge: 2.4, over: .34, kind: 3, hit: 'point' }, claw: { w: 1, T: 1, hair: .9, cut: 3, edge: 1.8, over: .20, kind: 5, hit: 'claw' }, hatchet: { w: .60, T: .95, hair: .42, edge: 1, over: .12, hit: 'chop' }, chakram: { w: .95, T: 1.05, hair: .9, cut: 2, edge: 1.8, over: .06, kind: 5, hit: 'ring' }, cleaver: { w: .84, T: 1.1, hair: .30, edge: .7, over: .10, hit: 'chop' }, beam: { w: .95, T: 1.8, hair: .6, edge: 1, over: .04, kind: 2, hit: 'light' },
};
/* ---------- 人ごとの空気 ---------- 強い技で、体と刃からたつ煙や炎（air.js）。[色, 濃さ, 熱（正＝昇る。1をこえると炎。負＝冷えて地をはう）, 刃にも出るか] */
export const AIR = [
  [[.13, .035, .045], .95, .12, 0],  // 0 羽根：黒ずんだ赤い煙
  [[.74, .86, 1], .85, -.22, 1],     // 1 氷：地をはう冷気
  [[.30, .70, .46], .60, .05, 0],    // 2 六角：若葉色のもや
  [[.40, .26, .72], .80, .08, 1],    // 3 三日月：夜の霞
  [[.10, .06, .05], .55, 1.55, 1],   // 4 火：ほんものの炎
  [[1, .60, .74], .55, .10, 0],      // 5 花：花粉の霞
  [[.52, .66, 1], .45, .10, 0],      // 6 星：青い光の霞
  [[.80, .92, 1], .90, -.12, 1],     // 7 しぶき：水けむり
  [[.62, .44, .27], 1.7, .0, 0],     // 8 岩：土けむり
  [[.035, .035, .07], 1.3, .10, 1],  // 9 蝶：黒い霧
  [[.62, .68, .34], .60, .06, 0],    // 10 葉：草いきれ
  [[.72, .16, .50], .80, .10, 1],    // 11 うろこ：毒の霧
  [[.92, .86, .74], .95, .65, 0],    // 12 歯車：吹き出す蒸気
  [[.86, .74, .36], .35, .30, 0],    // 13 稲妻：焦げた空気
  [[.66, .24, .13], 1.0, .28, 0],    // 14 牙：赤い熱気
  [[.70, .98, .90], .50, .10, 1],    // 15 泡：湯気
  [[.30, .29, .30], 1.5, .18, 0],    // 16 鎖：すす
  [[.34, .78, .92], .45, .12, 0],    // 17 回路：青白い霞
];
