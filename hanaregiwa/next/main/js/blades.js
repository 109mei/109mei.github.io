// 武器：どれも刃物。人ごとに形も色も全部ちがう。形の道具と塗りは smith.js、あとから足した12種は blades2.js
import * as THREE from 'three';
import { CAST } from './cast.js?v=1224113545';
import { INK, mix, ss, pw, Forge, lathe, plate, tube, shell, gem, both, warp, at, join, mirror, arc, curve, path, xyz, cut, bow } from './smith.js?v=1224113545';
import { steel, kit, line, solid } from './metal.js?v=1224113545';
import { STEEL2, FORM2, DRESS } from './blades2.js?v=1224113545';
export { INK, solid }; export const kd0 = g => g; // solid・kd0 は、投げナイフ（knife.js）用
export const BLADE = .715;
const { sin, cos, min, max, abs, PI } = Math;
export const STEEL = {
  kuro: { wave: [.0022, .034, 0, .52], flat: ['#565c7c', '#262842'], edge: '#eef2ff', root: '#3a1530', glow: '#ff3a4e', mark: [.0034, .46, 1, 0], metal: ['#cfd5ea', '#565c80'], dark: ['#3a3f5c', '#191b2e'], grip: ['#2c2838', '#120f1c'], trim: ['#ff3a4e', '#8e1030'] },
  shiro: { wave: [.0042, .085, 0, .55], gloss: .72, flat: ['#f2f6ff', '#a9b8e2'], edge: '#ffffff', panel: ['#6680c8', '#364682'], root: '#b9c9f2', rootK: .5, glow: '#1f9dff', mark: [.0046, .62, 2, 0], metal: ['#e6ecfa', '#7484b6'], dark: ['#3c4f8e', '#1c2650'], grip: ['#33437a', '#161f45'], trim: ['#39b4ff', '#1b5aa8'], wrap: [.0150, .5] },
  sui: { wave: [.0010, .046, 0, .50], flat: ['#3f6b63', '#1b373a'], edge: '#ecfff6', root: '#0f2c2c', glow: '#3dffae', mark: [.0030, .56, 3, 0], metal: ['#f0cc5e', '#93651e'], dark: ['#2f4a48', '#132425'], grip: ['#1f3633', '#0b1818'], trim: ['#3dffae', '#128a5c'], cloth: ['#2a8d6c', '#114436'], wrap: [.0145, .6] },
  fuji: { wave: [.0026, .030, 1, .52], flat: ['#7c68c4', '#3c3074'], edge: '#f8f2ff', root: '#2a1c5c', glow: '#e08cff', mark: [.0026, .74, 4, 0], metal: ['#efe8ff', '#8272ba'], dark: ['#4b3c8a', '#231a4c'], grip: ['#342a58', '#171030'], trim: ['#d77bff', '#7a35b4'], wrap: [.0135, .7] },
  rosa: { wave: [.0026, .036, 1, .50], gloss: .72, flat: ['#fdeaf1', '#dba0ba'], edge: '#ffffff', root: '#ff9dc0', rootK: .75, glow: '#ff3f8c', mark: [.0046, .33, 5, 0], metal: ['#ffdf94', '#b8792a'], dark: ['#c98a3a', '#7a4a1c'], grip: ['#4a2c42', '#1e101b'], trim: ['#ff6aa6', '#b02a62'], wrap: [.0110, .5] },
  rin: { wave: [.0004, .080, 0, .48], flat: ['#525868', '#232733'], edge: '#f0f4f8', root: '#1a1c26', glow: '#ffa62e', mark: [.0022, .30, 6, 0], metal: ['#a3a9bc', '#42485e'], dark: ['#454b5e', '#1c202d'], grip: ['#f08a2c', '#96481a'], trim: ['#ffa62e', '#a85c12'], type: { grip: 5 }, wrap: [.0120, .5] },
};
Object.assign(STEEL, STEEL2);
const TYPE = [1, 6, 2, 0, 4, 3, 7, 0], NAMES = ['metal', 'dark', 'grip', 'trim', 'gem', 'wood', 'cloth', 'bone'];
const BY = Object.fromEntries(Object.entries(CAST).map(([k, c]) => [c.arm, k])), G = {}; // G=形は一度だけ作って使い回す
const C3 = c => new THREE.Color(c), EB = new THREE.Color(.50, .50, .72);
/* 速い振りの引きのばし：毎コマ、g.matrix を決めたあとに g.userData.smear(前のコマからの本当の秒数) を呼ぶ。0 を渡すと元の形（止まっているとき・場所を飛んだとき）
   「1/100 秒前の自分は、いまの武器から見てどこにいたか」を行列にして塗りへ渡す（右下の値は、伸ばす長さの上限）。コマ数がちがう画面でも、同じ速さなら同じ長さになる */
const trail = (g, pal, far) => { const was = new THREE.Matrix4(), I = new THREE.Matrix4(); let on = false; return dt => { const e = pal.Q.elements; if (on && dt > 0) { pal.Q.multiplyMatrices(I.copy(g.matrix).invert(), was); e[0] -= 1; e[5] -= 1; e[10] -= 1; pal.Q.multiplyScalar(.01 / dt); e[15] = far; } else e.fill(0); was.copy(g.matrix); on = true; }; };
export function makeSword(look = 'kuro', W, side = 1) { // side=-1 で左手用（厚みの向きを写す）
  const id = FORM[BY[W?.id]] ? BY[W.id] : FORM[look] ? look : 'kuro', o = STEEL[id], g = new THREE.Group(), gl = { value: -1 }, pick = i => NAMES.map(n => (n === 'gem' ? o.gem || [o.glow, o.trim[1]] : o[n] || o.metal)[i]);
  const q = G[id + side] ||= (k => { FORM[id](W, k); return { ...k.done(side, { A: pick(0), B: [...pick(1), o.flat[1]], T: TYPE.map((t, i) => o.type?.[NAMES[i]] ?? t) }), seg: k.seg, hub: k.hub, wide: k.wide }; })(new Forge());
  const w = o.wrap || [.0125, .55], pal = { gl, a: C3(o.flat[0]), b: C3(o.flat[1]), e: C3(o.edge), eb: o.edge2 ? C3(o.edge2) : C3(o.edge).multiply(EB), ro: C3(o.root || o.flat[1]), g: C3(o.glow), p0: C3((o.panel || o.flat)[0]), p1: C3((o.panel || o.flat)[1]), L: new THREE.Vector4(...(o.mark || [0, .1, 0, 0])), M: new THREE.Vector4(o.root ? o.rootK ?? .62 : 0, o.etch ? 1 : 0, o.twin ?? .88, o.gloss ?? .9), Y: new THREE.Vector4(...(o.wave || [0, .05, 0, .5])), Q: new THREE.Matrix4().multiplyScalar(0), hole: new THREE.Vector3(...(o.hole || [0, 0, 0])), wrap: new THREE.Vector4(w[0], w[1], w[2] ?? .10, 0), wire: o.wire ? new THREE.Vector4(...C3(o.wire).toArray(), 1) : new THREE.Vector4(1, 1, 1, 0) };
  const mk = (q, m, sh) => { if (!q) return null; const o = new THREE.Mesh(q, m); o.castShadow = sh; o.frustumCulled = false; o.userData.pal = pal; g.add(o); return o; }, st = mk(q.steel, steel, true), kt = mk(q.kit, kit, true), ln = mk(q.hull, line, false);
  g.userData.blade = st || kt; g.userData.glint = gl; g.userData.hub = q.hub; g.userData.smear = trail(g, pal, min(.22, W.len * .24, (q.wide || .045) * 2.6 + .03)); DRESS[id]?.(g, W, o, { st, kt, ln, pal, seg: q.seg, side }); return g;
}
const FORM = {
  // 剣：両刃。根元を少し絞り、先へ向けて鋭く。鍔は、羽が三枚ずつ重なった翼
  kuro(W, K) {
    const L = W.len, y0 = .016, b = W.butt, w = t => mix(.0215, .0292, ss(.03, .16, t)) * (1 - .12 * t) * (t < .78 ? 1 : pw(1 - ((t - .78) / .22) ** 1.6, 1)), C = t => [0, y0 + (L - y0) * t];
    K.blade({ ...bow(C, w, w), n: 40, K: [0, 1, 3, 4, 3, 1, 2], X: cut({ A: .0118, b: .0118, h: t => mix(.0056, .0036, t), f: (t, W) => { const k = 1 - ss(.55, .74, t); return [W / 2, .0046 * k, .0016 * k, .0022 * k]; } }), g: t => w(t), s: [.03, .70] });
    const wing = mirror([[0, -.013], [.016, -.014], [.032, -.010], [.047, -.001], [.063, .003], [.058, .013], [.078, .023], [.070, .031], [.089, .058], [.064, .043], [.043, .022], [.027, .012], [.013, .021], [0, .024]].slice(1, -1));
    K.add(plate(wing, (x, y) => mix(.024, .009, ss(.01, .08, abs(x))), { bev: .0024 }), 'metal');
    K.add(both(s => plate(mirror([[.009, -.009], [.022, -.005], [.040, .007], [.056, .024], [.036, .012], [.020, .005], [.009, .014]]).map(p => p), .003, { bev: .0010 }).V ? at(plate(mirror([[.009, -.009], [.022, -.005], [.040, .007], [.056, .024], [.036, .012], [.020, .005], [.009, .014]]), .003, { bev: .0009 }), { z: s * .0118 }) : null), 'dark', { line: .6 });
    K.add(both(s => gem([[0, -.007], [.0088, .004], [0, .020], [-.0088, .004]], s * .0128, .0034, .45)), 'gem', { line: .6 });
    K.add(lathe([[-.012, .0196], [-.0135, .0212, 1], [-.0200, .0212], [-.0220, .0196, 1], [-.027, .0176]]), 'metal');
    K.add(lathe([[b + .016, .0158], [b + .060, .0170], [-.09, .0172], [-.026, .0162]]), 'grip');
    K.add(lathe([[b + .021, .0166], [b + .019, .0186, 1], [b + .012, .0192], [b - .004, .0228], [b - .008, .0228, 1], [b - .021, .0130], [b - .025, .0110, 1], [b - .025, 0]], { seg: 8, a0: PI / 8 }), 'metal'); K.add(both(s => at(gem([[0, -.009], [.006, 0], [0, .009], [-.006, 0]], 0, .0024, .4), { y: b - .005, z: s * .0160 })), 'gem', { line: .6 }); // 柄頭は、左手の小指（y=-.245）より下から太くする
  },
  // 大剣：幅の広い片刃。白い刃と紺の背を、青い光の帯が分ける。背には、段になった切れ込み
  shiro(W, K) {
    const L = W.len, y0 = .038, b = W.butt, Y = t => y0 + (L - y0) * t, a = t => mix(.040, .066, ss(0, .08, t)) * (1 + .06 * sin(PI * t)), sl = t => t < .79 ? 1 : 1 - ((t - .79) / .21) ** 1.3, bk = t => (.044 + .010 * ss(.085, .105, t) - .017 * (ss(.300, .312, t) - ss(.372, .400, t)) - .009 * (ss(.440, .450, t) - ss(.486, .506, t))) * mix(1, .74, ss(.955, 1, t));
    const pw_ = W => min(.034, W * .34), X = (t, w) => { const k = min(1, w / .055), A = .029 * k, c = .006 * k, p = pw_(w), h = mix(.0098, .0062, t) * min(1, w / .03); return [[0, 0], [A, h], [w - c - p - .003 * k, h], [w - c - p, h - .0022 * k], [w - c, h - .0022 * k], [w, h * .45]]; };
    K.blade({ E: t => [mix(-.034, a(t), sl(t)), Y(t)], B: t => [-bk(t), Y(t)], X, K: [0, 1, 3, 6, 2], n: 44, ts: [.085, .105, .300, .312, .372, .400, .440, .450, .486, .506, .97, .985], g: t => { const w = mix(-.034, a(t), sl(t)) + bk(t); return w - .006 - pw_(w) - .0095; }, s: [.045, .73] });
    K.add(plate([[.046, -.016], [.062, -.012], [.078, .006], [.086, .046], [.064, .052], [.052, .036], [-.044, .036], [-.050, .056], [-.072, .050], [-.070, .004], [-.056, -.012], [-.042, -.016]], (x, y) => mix(.040, .024, ss(.035, .08, abs(x))), { bev: .0032 }), 'metal');
    K.add(both(s => at(plate([[.036, -.008], [.056, .004], [.064, .034], [.052, .026], [.030, .026], [-.030, .026], [-.046, .028], [-.056, .030], [-.056, .006], [-.036, -.008]], .004, { bev: .0012 }), { z: s * .0185 })), 'dark', { line: .6 });
    K.add(both(s => tube(xyz(arc(0, .009, .0168, 0, 345, 23), s * .0215), .0030, { seg: 5, closed: true })), 'metal', { line: .5, crease: 80 }); K.add(both(s => gem(arc(0, .009, .0125, 0, 315, 7), s * .0200, .0045, .5)), 'gem', { line: 0 });
    K.add(lathe([[-.014, .0200], [-.016, .0218, 1], [-.027, .0218], [-.029, .0200, 1], [-.034, .0186]]), 'metal'); K.add(lathe([[b + .016, .0168], [-.17, .0184], [-.033, .0174]]), 'grip'); K.add(lathe([[-.184, .0186], [-.182, .0204, 1], [-.168, .0204], [-.166, .0186, 1]]), 'metal'); K.add(lathe([[-.178, .0212], [-.172, .0212]]), 'trim', { line: 0 });
    K.add(lathe([[b + .022, .0172], [b + .020, .0194, 1], [b + .014, .0190], [b + .012, .0172, 1]]), 'metal', { line: .7 }); K.add(plate(mirror([[.011, b + .014], [.0155, b + .006], [.0200, b - .020], [.0150, b - .044], [.007, b - .054]]), .032, { bev: .0038 }), 'metal'); K.add(both(s => gem(mirror([[.0035, b - .002], [.0088, b - .020], [.0035, b - .040]]), s * .0155, .0040, .5)), 'gem', { line: .6 }); // 柄頭は、手首に当たらないよう細長く
  },
  // 長剣：身の丈より長い。前の手は、突きで緑の革の上を y=.28 まですべるので、十字の鍔はその先に置く
  sui(W, K) {
    const L = W.len, y1 = .336, Y = t => y1 + (L - y1) * t, w = t => .0275 * (1 - .32 * t) * (t < .88 ? 1 : pw(1 - ((t - .88) / .12) ** 1.5, 1)), C = t => [0, Y(t)];
    K.blade({ ...bow(C, w, w), n: 40, K: [0, 1, 3, 4, 3, 1, 2], X: cut({ A: .0104, b: .0104, h: t => mix(.0066, .0036, t), f: (t, W) => { const k = 1 - ss(.60, .78, t); return [W / 2, .0040 * k, .0018 * k, .0020 * k]; } }), g: t => w(t), s: [.035, .62] });
    const gy = .298; K.add(plate(mirror([[0, gy], [.014, gy], [.030, gy + .006], [.058, gy + .010], [.090, gy + .034], [.098, gy + .052], [.086, gy + .050], [.060, gy + .030], [.036, gy + .028], [.027, gy + .040], [.014, gy + .066], [0, gy + .074]].slice(1, -1)), (x, y) => mix(.034, .012, ss(.012, .075, abs(x))), { bev: .0028 }), 'metal');
    K.add(both(s => gem([[0, gy + .004], [.0115, gy + .012], [.0115, gy + .028], [0, gy + .037], [-.0115, gy + .028], [-.0115, gy + .012]], s * .0168, .0040, .5)), 'gem', { line: .6 }); K.add(lathe([[gy + .002, .0186], [gy, .0200, 1], [gy - .010, .0196], [gy - .012, .0176, 1]]), 'metal');
    K.add(lathe([[.012, .0164], [.15, .0172], [gy - .008, .0164]]), 'cloth'); K.add(lathe([[.018, .0170], [.016, .0192, 1], [.008, .0186], [.002, .0186], [-.006, .0192, 1], [-.008, .0170, 1]]), 'metal', { line: .8 });
    K.add(lathe([[-.300, .0170], [-.150, .0170], [-.004, .0166]]), 'grip'); K.add(lathe([[-.294, .0172], [-.297, .0194, 1], [-.303, .0194], [-.305, .0180, 1], [-.313, .0180], [-.315, .0194, 1], [-.321, .0194], [-.324, .0172, 1]]), 'metal'); K.add(lathe([[-.690, .0168], [-.500, .0172], [-.318, .0168]]), 'grip');
    K.add(lathe([[-.684, .0172], [-.688, .0204, 1], [-.700, .0214], [-.712, .0204], [-.716, .0170, 1], [-.752, .0070], [-.768, .0006]], { seg: 6, a0: 0 }), 'metal'); K.add(lathe([[-.704, .0222], [-.696, .0222]], { seg: 6 }), 'gem', { line: 0 });
  },
  // 双刃剣：握りの上と下に、逆向きに反った刃。鍔は、刃を抱く三日月。突きでは前の手が y=.22 まで握りの上をすべるので、上の鍔はその先に置く
  fuji(W, K) {
    const L = W.len, up = .214, y0 = .044 + up, l = -.672, m = -.965, C = t => [.034 * t - .113 * t * t, y0 + (L - y0) * t], w = t => .0285 * (1 + .20 * ss(.45, .84, t)), tip = t => t < .80 ? 1 : pw(1 - ((t - .80) / .20) ** 1.9, 1), C2 = t => [-(.030 * t - .090 * t * t), l + (m - l) * t], w2 = t => .0265 * (1 + .10 * ss(.3, .7, t));
    const X = cut({ A: .0170, b: .0050, h: t => mix(.0070, .0040, t), hb: .0010 }), kerf = t => .007 * (ss(.150, .156, t) - ss(.185, .215, t)) + .005 * (ss(.245, .251, t) - ss(.270, .300, t));
    const U = bow(C, t => w(t) * mix(-.88, 1, tip(t)), t => w(t) * .92 - kerf(t)); K.blade({ ...U, X, n: 46, ts: [.150, .156, .185, .215, .245, .251, .27, .30], g: t => { const f = U.E(t), g = U.B(t); return max(.004, Math.hypot(f[0] - g[0], f[1] - g[1]) - .0150); }, s: [.04, .67] });
    const V = bow(C2, t => w2(t) * mix(-.88, 1, tip(t)), t => w2(t) * .92); K.blade({ E: V.E, B: V.B, X, n: 26, dull: true, m: v => v, g: t => { const f = V.E(t), g = V.B(t); return max(.004, Math.hypot(f[0] - g[0], f[1] - g[1]) - .0150); }, s: [.06, .95] });
    const moon = [...arc(0, .078, .052, 158, 382, 16), ...arc(0, .096, .0465, 358, 182, 12)]; for (const [f, q] of [[v => [v[0], v[1] + up, v[2]], 0], [v => [v[0] * .9, -.638 - v[1] * .9, v[2]], 1]]) { const z = x => warp(x, f, !!q); K.add(z(plate(moon, (x, y) => mix(.030, .010, ss(.030, .100, y)), { bev: .0024 })), 'metal'); K.add(z(both(s => gem([[0, .030], [.0055, .0385], [.013, .044], [.0055, .0495], [0, .060], [-.0055, .0495], [-.013, .044], [-.0055, .0385]], s * .0140, .0042, .35))), 'gem', { line: .6 }); K.add(z(lathe([[.030, .0186], [.028, .0204, 1], [.016, .0204], [.014, .0184, 1], [.008, .0172]])), 'metal'); }
    K.add(lathe([[-.250, .0166], [0, .0170], [.226, .0164]]), 'grip'); K.add(lathe([[.070, .0170], [.072, .0184, 1], [.080, .0184], [.082, .0170, 1]]), 'metal'); K.add(lathe([[-.246, .0170], [-.250, .0196, 1], [-.282, .0202], [-.300, .0186, 1], [-.318, .0186], [-.336, .0202, 1], [-.368, .0196], [-.372, .0170, 1]]), 'metal'); K.add(lathe([[-.302, .0196], [-.316, .0196]]), 'gem', { line: 0 }); K.add(lathe([[-.648, .0164], [-.49, .0170], [-.366, .0166]]), 'grip');
  },
  // 双剣：前へしなる片刃。先へ向けて花びらのように幅が増す（うしろへ反るサーベルと、影の形で分かれるように）。花びらの鍔から、手を守る弓形の金具がのびる
  rosa(W, K) {
    const L = W.len, y0 = .012, b = W.butt, C = t => [.088 * t * t - .046 * t, y0 + (L - y0) * t], w = t => mix(.0160, .0290, ss(.22, .74, t)), sl = t => t < .70 ? 1 : pw(1 - ((t - .70) / .30) ** 1.45, 1), U = bow(C, t => w(t) * mix(-.80, 1, sl(t)), t => w(t) * .82);
    K.blade({ ...U, n: 36, X: cut({ A: .0130, b: .0040, h: t => mix(.0056, .0034, t), hb: .0008 }), g: t => { const f = U.E(t), g = U.B(t); return max(.003, Math.hypot(f[0] - g[0], f[1] - g[1]) - .0118); }, s: [.035, .62] });
    const petal = (x, y, r, a, k = 1.5) => { const c = cos(a * PI / 180), s = sin(a * PI / 180); return Array.from({ length: 15 }, (_, i) => { const t = i / 14, u = t * 2 - 1, q = r * (1 - u * u * .92) ** .5 * (abs(u) > .999 ? .28 : 1), d = r * k * (1 - abs(u) ** 2.2) * (1 - .14 * Math.exp(-((u / .16) ** 2))); return [x + c * d - s * u * r, y + s * d + c * u * r]; }); };
    for (const [x, y, r, a, z] of [[.012, .004, .0180, -8, .020], [-.012, .006, .0150, 172, .018], [.004, .010, .0125, 52, .023], [-.004, .010, .0110, 128, .022]]) K.add(plate(petal(x, y, r, a), z, { bev: .0022 }), 'metal', { crease: 40 });
    K.add(both(s => gem(Array.from({ length: 20 }, (_, i) => { const t = i / 20 * 2 * PI, r = .0118 * (1 + .20 * cos(5 * t)); return [sin(t) * r, .005 + cos(t) * r]; }), s * .0108, .0042, .42)), 'gem', { line: .6 });
    K.add(tube(xyz(curve([[.026, -.002], [.050, -.012], [.064, -.040], [.064, -.078], [.050, b + .024], [.026, b + .002], [.006, b - .004]], 4)), t => .0052 * (1 + .25 * sin(PI * t)), { seg: 7, kb: 1.35 }), 'metal', { crease: 80 }); K.add(tube([[.066, -.050, 0], [.0705, -.056, 0], [.066, -.064, 0]], .0040, { seg: 5 }), 'gem', { line: .5, crease: 80 });
    K.add(lathe([[b + .016, .0156], [-.075, .0166], [-.008, .0156]]), 'grip'); K.add(lathe([[-.004, .0190], [-.006, .0202, 1], [-.013, .0198], [-.015, .0172, 1]]), 'metal'); K.add(lathe([[b + .018, .0164], [b + .016, .0196, 1], [b + .002, .0204], [b - .008, .0150, 1], [b - .017, .0076], [b - .020, .0004]], { seg: 10 }), 'metal');
  },
  // 忍者刀：まっすぐな片刃。背の根元に鋸の歯。四角い鍔と、紐を通す輪
  rin(W, K) {
    const L = W.len, y0 = .012, b = W.butt, w = .0200, sl = t => t < .85 ? 1 : 1 - ((t - .85) / .15) ** 1.15, Y = t => y0 + (L - y0) * t, saw = [], n = 6, T0 = .085, dT = .034; for (let i = 0; i < n; i++) saw.push(T0 + i * dT, T0 + (i + .82) * dT); const tooth = t => { const q = (t - T0) / dT, i = Math.floor(q), f = q - i; return i < 0 || i >= n ? 0 : f < .82 ? f / .82 * .0046 : (1 - f) / .18 * .0046; };
    K.blade({ E: t => [mix(-w * .80, w, sl(t)), Y(t)], B: t => [-w * .86 + tooth(t), Y(t)], X: cut({ A: .0125, b: .0045, h: t => mix(.0054, .0040, t), hb: .0010 }), n: 26, ts: [...saw, .87, .9, .93, .96, .98], g: t => max(.003, mix(-w * .80, w, sl(t)) + w * .86 - .0115), s: [.05, .60] });
    const sq = [[.022, -.029], [.029, -.022], [.029, .022], [.022, .029], [-.022, .029], [-.029, .022], [-.029, -.022], [-.022, -.029]].map(([x, y]) => [x * 1.12, y * .92]), tri_ = s => [[s * .0205, -.012], [s * .0262, 0], [s * .0205, .012]]; K.add(at(plate(sq, .0105, { bev: .0020, holes: [tri_(1), tri_(-1)] }), { rx: 90, y: .001 }), 'metal'); K.add(lathe([[.006, .0212], [.0135, .0196]], { seg: 8, a0: PI / 8 }), 'trim', { line: .6 });
    K.add(lathe([[b + .014, .0158], [-.11, .0170], [-.006, .0162]]), 'grip'); K.add(lathe([[-.004, .0190], [-.013, .0184], [-.0145, .0166, 1]]), 'dark'); K.add(lathe([[b + .018, .0166], [b + .016, .0188, 1], [b + .002, .0184], [b - .002, .0150, 1], [b - .004, 0]], { seg: 8, a0: PI / 8 }), 'metal'); K.add(tube(xyz(arc(0, b - .012, .0098, -90, 240, 11)), .0030, { seg: 5, closed: true }), 'metal', { crease: 80 });
  },
};
Object.assign(FORM, FORM2);
