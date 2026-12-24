// 武器：どれも刃物。剣・大剣・長剣・双刃剣・忍者刀。原点＝鍔のまん中、+Y＝切先、+X＝刃の向き、−X＝背
import * as THREE from 'three';
import { Fn, If, abs, attribute, cameraPosition, cameraViewMatrix, clamp, distance, dot, float, floor, mix, normalize, reflect, select, smoothstep, step, varyingProperty, vec3, vec4 } from 'three/tsl';
import { shared } from './shared.js?v=1224110249';
import { mat, col, num, AA, air, clip, world, worldN } from './tsl.js?v=1224110249';
export const BLADE = .715, INK = '#0d0a1a';
const { sin, cos, sqrt, min, max, PI, hypot } = Math, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/* ---- 固い物のアニメ塗り ---- 左からは桃、右からは水色の看板の明かりが当たる */
const bN = varyingProperty('vec3', 'bN'), bW = varyingProperty('vec3', 'bW'), bK = varyingProperty('vec3', 'bK'), bU = varyingProperty('vec2', 'bU');
const place = (w, full) => Fn(() => { const q = world().toVar(), n = worldN().toVar(); if (full) { bU.assign(attribute('uv', 'vec2')); bK.assign(attribute('kd', 'vec3')); } if (w) q.addAssign(n.mul(clamp(distance(cameraPosition, q), 1.4, 14)).mul(w)); bN.assign(n); bW.assign(q); return clip(q); })();
const neon = (c, N, V) => { const f = float(1).sub(abs(dot(N, V))), sd = cameraViewMatrix.mul(vec4(N, 0)).x; return mix(c, mix(shared.uHaze, shared.uHaze2, step(0, sd)), smoothstep(.62, .68, f).mul(smoothstep(.10, .30, abs(sd))).mul(.75)); };
export const solid = (c1, c2, o = {}) => { const a = col(c1), b = col(c2), u = { a, b, uW: num(o.w ?? .00105) }; return mat({ u, side: o.line ? THREE.BackSide : THREE.FrontSide, vert: place(o.line && u.uW), frag: Fn(() => { const N = normalize(bN).toVar(), V = normalize(cameraPosition.sub(bW)).toVar(); if (o.line || o.glow) return vec4(air(a, bW), 1);
  let c = mix(b, a, smoothstep(-.02, .02, dot(N, shared.uKey).sub(.04))); if (o.metal) { const y = reflect(V.negate(), N).y; c = mix(c, b.mul(.55), float(1).sub(smoothstep(-.18, -.12, y)).mul(.8)); c = mix(c, mix(a, vec3(1), .55), smoothstep(.52, .56, y)); } return vec4(air(neon(c, N, V), bW), 1); })() }); };
export const kd0 = g => { if (!g.attributes.kd) g.setAttribute('kd', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); return g; };
/* ---- 刃 ---- S(t)＝{y, a:刃先の x, b:背の x, h:厚みの半分}。A・B＝刃先側と背側の、斜めに落ちる幅 */
function blade(S, n, A, B) {
  const P = [], K = [], U = [], I = [], H = [], J = [], T = []; for (let i = 0; i <= n; i++) { const t = i / n, q = S(t), w = max(1e-4, q.a - q.b), ka = min(A, w * .5), kb = min(B, w * .5); T.push([t, q.y, [q.a, q.a - ka, q.b + kb, q.b], q.h * min(1, w / (A + B) * 1.2), (q.a + q.b) / 2]); }
  const D = []; T.forEach(([t, y, X], i) => { const p = T[max(0, i - 1)], q = T[min(n, i + 1)], dx = (q[4] - p[4]), dy = (q[1] - p[1]) || 1; D.push(dx / dy); }); // 反りに合わせて、断面を傾ける
  const at = (i, j) => { const [, y, X, , c] = T[i]; return [X[j], y - (X[j] - c) * D[i] * .9]; };
  for (const s of [1, -1]) for (let j = 0; j < 3; j++) { let pr = -1; for (let i = 0; i <= n; i++) { const [t, , X, h, c] = T[i], b0 = P.length / 3; for (const k of [j, j + 1]) { const [x, y] = at(i, k); P.push(x, y, (k === 1 || k === 2 ? h : 0) * s); K.push(j === 1 ? 1 : j ? 2 : 0, x - c, min(X[0] - X[k], X[k] - X[3])); U.push((X[0] - X[k]) / max(1e-4, X[0] - X[3]), t); } if (pr >= 0) s > 0 ? I.push(pr, b0, pr + 1, pr + 1, b0, b0 + 1) : I.push(pr, pr + 1, b0, pr + 1, b0 + 1, b0); pr = b0; } }
  for (let i = 0; i <= n; i++) { const h = T[i][3]; for (const [k, z] of [[0, 0], [1, h], [2, h], [3, 0], [2, -h], [1, -h]]) { const [x, y] = at(i, k); H.push(x, y, z); } if (i) for (let k = 0; k < 6; k++) { const a = (i - 1) * 6 + k, b = (i - 1) * 6 + (k + 1) % 6; J.push(a, a + 6, b, b, a + 6, b + 6); } }
  const g = (p, i, u, k) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (u) q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (k) q.setAttribute('kd', new THREE.Float32BufferAttribute(k, 3)); q.setIndex(i); q.computeVertexNormals(); return kd0(q); }; return [g(P, I, U, K), g(H, J)];
}
// 刀身の塗り：まん中は暗い鋼、斜めに落ちた刃は白く光り、中央を人ごとの色の筋が走る
const steel = (o, gl) => { const a = col(o.flat[0]), b = col(o.flat[1]), e = col(o.edge), g = col(o.glow), [Lx, Ly, Lz, Lw] = o.line; return mat({ side: THREE.DoubleSide, u: { a, b, e, g, uGl: gl }, vert: place(null, true), frag: Fn(() => {
  const V = normalize(cameraPosition.sub(bW)).toVar(), N0 = normalize(bN), N = N0.mul(select(dot(N0, V).lessThan(0), -1, 1)).toVar(), y = reflect(V.negate(), N).y, k = floor(bK.x.add(.5)).toVar(), s = smoothstep(-.03, .03, dot(N, shared.uKey).sub(.02)), c = vec3(0).toVar();
  If(k.equal(1), () => { const d = abs(bK.y.sub(Lx)), on = AA(bU.y.sub(Lz)).mul(AA(float(Lw).sub(bU.y))); let q = mix(b, a, s); q = mix(q, mix(a, vec3(1), .35), smoothstep(.40, .46, y).mul(.55)); q = mix(q, b.mul(.45), AA(float(Ly * 2.1).sub(d)).mul(on)); c.assign(mix(q, mix(g, vec3(1), AA(float(Ly * .38).sub(d)).mul(.75)), AA(float(Ly).sub(d)).mul(on))); })
    .Else(() => { const q = mix(mix(e.mul(vec3(.56, .56, .74)), e, s), vec3(1), smoothstep(.30, .36, y).mul(.8)); c.assign(q.mul(select(k.greaterThan(1.5), .86, 1))); });
  c.assign(mix(c, vec3(1), AA(float(.0014).sub(bK.z)).mul(.9))); c.assign(mix(c, vec3(1), float(1).sub(smoothstep(0, .080, abs(bU.y.sub(gl).add(bK.y.mul(.6))))))); return vec4(air(c, bW), 1); })() }); };
/* ---- 回した形・平たい板 ---- */
function lathe(L, seg = 14, kz = .76) { const P = [], I = [], U = []; L.forEach(([y, r, k = kz], i) => { for (let j = 0; j <= seg; j++) { const a = j / seg * 2 * PI; P.push(cos(a) * r, y, sin(a) * r * k); U.push(j / seg, y); } if (i) for (let j = 0; j < seg; j++) { const a = (i - 1) * (seg + 1) + j, b = a + seg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < L.length; i++) { const a = i * (seg + 1), b = a + seg; for (const k of [0, 1, 2]) { const v = (n.array[a * 3 + k] + n.array[b * 3 + k]) / 2; n.array[a * 3 + k] = n.array[b * 3 + k] = v; } } return kd0(g); }
const plate = (pts, d, bev = .0022) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -d / 2 + bev); return kd0(g); }, mirror = p => [...p, ...p.slice().reverse().map(([x, y]) => [-x, y])];
const wrapG = (y0, y1, r, n) => { const L = [], p = (y1 - y0) / n; for (let i = 0; i < n; i++) L.push([y0 + p * (i + .05), r * .90], [y0 + p * (i + .25), r * 1.02], [y0 + p * (i + .75), r * 1.02], [y0 + p * (i + .95), r * .90]); return L; }; // 巻いた革の段々
// flat=刀身のまん中（明・暗） edge=刃 glow=光る筋 line=[筋の x, 太さ, 始まり, 終わり] metal=金具 grip=握り trim=差し色
export const STEEL = {
  kuro: { flat: ['#4a4f68', '#23253a'], edge: '#e9eefb', glow: '#ff3a4e', line: [0, .0026, .05, .70], metal: ['#c9cfe2', '#555b7a'], grip: ['#26222f', '#100d18'], trim: ['#ff3a4e', '#94122c'] },
  shiro: { flat: ['#f1f5ff', '#9fb0dc'], edge: '#ffffff', glow: '#39b4ff', line: [-.030, .0036, .07, .74], metal: ['#dfe6f7', '#6c7bab'], grip: ['#2c3a66', '#141c3a'], trim: ['#39b4ff', '#1b5aa8'] },
  sui: { flat: ['#355a55', '#182f33'], edge: '#e6fbf2', glow: '#3dffae', line: [0, .0021, .02, .60], metal: ['#e8c45c', '#8d6420'], grip: ['#1c2c2c', '#0a1416'], trim: ['#3dffae', '#128a5c'] },
  fuji: { flat: ['#6a58a8', '#352a66'], edge: '#f6efff', glow: '#d77bff', line: [.002, .0028, .04, .78], metal: ['#e9e2fb', '#7c6cb0'], grip: ['#2a2146', '#130e26'], trim: ['#d77bff', '#7a35b4'] },
  rosa: { flat: ['#fbe6ee', '#d391ae'], edge: '#ffffff', glow: '#ff4f96', line: [-.004, .0024, .04, .66], metal: ['#ffdf9c', '#b27a2c'], grip: ['#3a2434', '#180d16'], trim: ['#ff4f96', '#a01c50'] },
  rin: { flat: ['#474c5a', '#1f222d'], edge: '#eef2f6', glow: '#ffa62e', line: [-.004, .0020, .05, .60], metal: ['#8d93a6', '#3b4054'], grip: ['#e8842a', '#96481a'], trim: ['#ffa62e', '#a85c12'] },
};
const G = {}; // 形は一度だけ作って使い回す
export function makeSword(look = 'kuro', W) {
  const o = STEEL[look] || STEEL.kuro, g = new THREE.Group(), gl = num(-1), LN = solid(INK, INK, { line: true }), M = { metal: solid(...o.metal, { metal: true }), grip: solid(...o.grip), trim: solid(...o.trim), glow: solid(o.glow, o.glow, { glow: true }) };
  const parts = (G[look] ||= (FORM[look] || FORM.kuro)(W)); for (const [q, m, line] of parts) { if (Array.isArray(q)) { const b = new THREE.Mesh(q[0], steel({ ...o, line: m?.line || o.line }, m?.dull ? num(-1) : gl)); b.castShadow = true; g.add(b, new THREE.Mesh(q[1], LN)); g.userData.blade ||= b; } else { const b = new THREE.Mesh(q, M[m]); b.castShadow = true; g.add(b); if (line !== false) g.add(new THREE.Mesh(q, LN)); } }
  g.userData.glint = gl; return g;
}
const FORM = {
  kuro(W) { // 剣：両刃。根元を少し絞り、先へ向けて鋭く。鍔は上へ開く V の形
    const L = W.len, y0 = .016, w = t => lerp(.0215, .0290, ss(.03, .16, t)) * (1 - .10 * t) * (t < .80 ? 1 : max(0, 1 - ((t - .80) / .20) ** 1.7));
    return [[blade(t => ({ y: y0 + (L - y0) * t, a: w(t), b: -w(t), h: lerp(.0052, .0036, t) }), 40, .0115, .0115)],
      [plate(mirror([[.010, -.012], [.034, -.008], [.074, .036], [.066, .041], [.030, .017], [.012, .022]]), .020), 'metal'], [plate(mirror([[.004, -.004], [.012, .006], [.004, .016]]), .026), 'glow', false],
      [lathe([[-.014, .0190], [-.022, .0184], [-.026, .0170]]), 'metal'], [lathe(wrapG(W.butt + .034, -.026, .0168, 12)), 'grip'], [lathe([[W.butt + .036, .0172], [W.butt + .030, .0215], [W.butt + .012, .0215], [W.butt - .004, .0110], [W.butt - .005, .0005]], 8), 'metal'], [lathe([[W.butt + .026, .0224], [W.butt + .017, .0224]], 8), 'trim', false]];
  },
  shiro(W) { // 大剣：幅の広い片刃。先は斜めに切り落とし、背に切れ込みが入る
    const L = W.len, y0 = .040, a = t => lerp(.046, .066, ss(0, .10, t)) * (1 + .05 * sin(PI * t)), sl = t => t < .80 ? 1 : 1 - ((t - .80) / .20) ** 1.25;
    return [[blade(t => ({ y: y0 + (L - y0) * t, a: lerp(-.036, a(t), sl(t)), b: -(.046 + .006 * ss(.12, .16, t) - .010 * ss(.30, .33, t) + .010 * ss(.40, .43, t)) * (t < .96 ? 1 : lerp(1, .80, (t - .96) / .04)), h: lerp(.0090, .0060, t) }), 60, .030, .0070)],
      [plate([[.050, -.014], [.074, .004], [.080, .040], [.056, .046], [.044, .034], [-.044, .034], [-.052, .050], [-.070, .044], [-.066, .004], [-.044, -.014]], .034), 'metal'], [plate(mirror([[.012, -.002], [.026, .010], [.012, .022]]), .040), 'glow', false],
      [lathe([[-.014, .0205], [-.026, .0195], [-.032, .0178]]), 'metal'], [lathe(wrapG(W.butt + .040, -.032, .0176, 16)), 'grip'], [plate(mirror([[.007, W.butt + .042], [.024, W.butt + .030], [.030, W.butt + .008], [.017, W.butt - .012]]), .026), 'metal'], [plate(mirror([[.004, W.butt + .024], [.012, W.butt + .014], [.004, W.butt + .004]]), .031), 'trim', false]];
  },
  sui(W) { // 長剣：細く長い両刃。両手を離して持てる、長い握り
    const L = W.len, y0 = .078, w = t => .0235 * (1 - .28 * t) * (t < .86 ? 1 : max(0, 1 - ((t - .86) / .14) ** 1.6)) * (1 + .20 * Math.exp(-(((t - .045) / .035) ** 2)));
    return [[blade(t => ({ y: y0 + (L - y0) * t, a: w(t), b: -w(t), h: lerp(.0062, .0034, t) }), 48, .0105, .0105)],
      [plate(mirror([[.010, .026], [.030, .036], [.052, .092], [.045, .098], [.024, .064], [.012, .080]]), .024), 'metal'], [plate(mirror([[.004, .036], [.013, .050], [.004, .064]]), .030), 'glow', false],
      [lathe([[.034, .0200], [.018, .0196], [.010, .0176]]), 'metal'], [lathe(wrapG(-.300, .010, .0164, 14)), 'grip'], [lathe([[-.296, .0172], [-.302, .0186], [-.318, .0186], [-.324, .0172]]), 'metal'], [lathe(wrapG(-.690, -.322, .0164, 17)), 'grip'], [lathe([[-.686, .0172], [-.694, .0200], [-.712, .0200], [-.734, .0130], [-.752, .0004]], 8), 'metal'], [lathe([[-.697, .0210], [-.707, .0210]], 8), 'trim', false]];
  },
  fuji(W) { // 双刃剣：握りの上と下に、逆向きに反った刃
    const L = W.len, y0 = .072, C = t => .034 * t - .113 * t * t, w = t => .0275 * (1 + .20 * ss(.45, .84, t)), tip = t => t < .82 ? 1 : max(0, 1 - ((t - .82) / .18) ** 1.9), C2 = t => -(.030 * t - .090 * t * t), l = -.655, m = -.955, w2 = t => .0255 * (1 + .10 * ss(.3, .7, t));
    return [[blade(t => ({ y: y0 + (L - y0) * t, a: C(t) + w(t) * lerp(-.9, 1, tip(t)), b: C(t) - w(t) * .92, h: lerp(.0066, .0038, t) }), 52, .0160, .0045)],
      [blade(t => ({ y: l + (m - l) * (1 - t), a: C2(1 - t) + w2(1 - t) * .92, b: C2(1 - t) - w2(1 - t) * lerp(-.9, 1, tip(1 - t)), h: lerp(.0062, .0038, 1 - t) }), 30, .0045, .0150), { line: [0, .0024, .28, .92], dull: true }],
      [plate([[.012, .030], [.040, .036], [.052, .066], [.040, .080], [-.026, .080], [-.044, .060], [-.030, .036], [-.012, .030]], .026), 'metal'], [plate([[-.012, -.622], [-.036, -.628], [-.046, -.652], [-.034, -.664], [.024, -.664], [.040, -.648], [.028, -.628], [.012, -.622]], .024), 'metal'], [plate(mirror([[.004, .044], [.013, .055], [.004, .066]]), .032), 'glow', false], [plate(mirror([[.004, -.632], [.011, -.642], [.004, -.652]]), .029), 'glow', false],
      [lathe(wrapG(-.250, .026, .0162, 13)), 'grip'], [lathe([[-.246, .0168], [-.254, .0190], [-.362, .0190], [-.370, .0168]]), 'metal'], [lathe([[-.290, .0196], [-.326, .0196]]), 'trim', false], [lathe(wrapG(-.618, -.366, .0162, 12)), 'grip']];
  },
  rosa(W) { // 双剣：反りのある片刃。先へ向けて少し幅が増し、手を守る弓形の金具がつく
    const L = W.len, y0 = .014, C = t => .046 * t * t - .008 * t, w = t => lerp(.0165, .0225, ss(.18, .72, t)), sl = t => t < .74 ? 1 : max(0, 1 - ((t - .74) / .26) ** 1.7);
    return [[blade(t => ({ y: y0 + (L - y0) * t, a: C(t) + lerp(-w(t) * .55, w(t), sl(t)), b: C(t) - w(t) * .82, h: lerp(.0052, .0034, t) }), 40, .0135, .0035)],
      [plate([[.012, -.010], [.040, -.012], [.056, .002], [.048, .014], [.026, .008], [.010, .020], [-.012, .018], [-.030, .026], [-.036, .016], [-.020, -.004], [-.010, -.010]], .024), 'metal'], [plate(mirror([[.004, -.004], [.011, .004], [.004, .013]]), .030), 'glow', false],
      [plate([[.040, -.010], [.054, -.006], [.063, -.040], [.060, -.082], [.040, W.butt + .006], [.012, W.butt - .004], [.012, W.butt + .010], [.034, W.butt + .020], [.049, -.080], [.051, -.042]], .010), 'metal'], [lathe(wrapG(W.butt + .016, -.010, .0158, 9)), 'grip'], [lathe([[W.butt + .018, .0166], [W.butt + .010, .0190], [W.butt - .004, .0176], [W.butt - .012, .0080], [W.butt - .013, .0005]], 8), 'metal'], [lathe([[W.butt + .008, .0198], [W.butt, .0198]], 8), 'trim', false]];
  },
  rin(W) { // 忍者刀：まっすぐな片刃。小さな四角い鍔
    const L = W.len, y0 = .012, w = .0195, sl = t => t < .86 ? 1 : 1 - ((t - .86) / .14) ** 1.15;
    return [[blade(t => ({ y: y0 + (L - y0) * t, a: lerp(-w * .8, w, sl(t)), b: -w * .86, h: lerp(.0050, .0038, t) }), 34, .0125, .0035)],
      [plate(mirror([[.026, -.006], [.030, 0], [.026, .006]]), .046), 'metal'], [lathe([[.007, .0215], [.012, .0205]], 8), 'trim', false], [lathe(wrapG(W.butt + .014, -.008, .0162, 11)), 'grip'], [lathe([[W.butt + .016, .0168], [W.butt + .010, .0186], [W.butt - .002, .0178], [W.butt - .006, .0005]], 8), 'metal']];
  },
};
