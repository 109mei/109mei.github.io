// 日本刀：鎬造りの刀身（棟・鎬・平地・横手・切先）、刃文と帽子、鎺・切羽・透かし鐔・縁頭・鮫皮に諸捻りの柄巻き・目貫
// 座標：原点＝鐔、+Y＝切先、+X＝刃、−X＝棟
import * as THREE from 'three';
import { shared } from './shared.js?v=12240253';
import { makePole } from './polearm.js?v=12240253';
export const BLADE = .715;
// 反り：柄の線から見て、元は少し前へ、先は棟の側へ。弦からの深さは約2.2cm
export const sori = t => .040 * t - .088 * t * t;
const slope = t => (.040 - .176 * t) / BLADE;
const KIS = .046, YO = 1 - KIS / BLADE; // 切先の長さと、横手筋の位置
const haba = t => .0360 - .0105 * t + .0012 * Math.max(0, 1 - t * 9), kasane = t => .0078 - .0024 * t; // 身幅と重ね。元幅が広く、先へ細る
const SHI = .66; // 刃から鎬筋までの割合
export const INK = '#14111d';
/* ---- 固い物のアニメ塗り ---- */
const VS = `varying vec3 n,w;varying vec2 u;varying float ly;attribute vec3 kd;varying vec3 vk;uniform float uW;void main(){u=uv;ly=position.y;vk=kd;vec4 q=modelMatrix*vec4(position,1.);n=normalize(mat3(modelMatrix)*normal);
#ifdef LINE
q.xyz+=n*uW*clamp(distance(cameraPosition,q.xyz),1.4,14.)*(.72+.28*sin(position.y*61.));
#endif
w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`;
const FOG = `float dd=distance(cameraPosition,w)*uFog.w;c=mix(uFog.rgb,c,exp(-dd*dd));c=mix(c,uInk,uImp);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>`;
const NOISE = `float h1(float x){return fract(sin(x*127.1)*43758.5453);}float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}`;
export const solid = (c1, c2, o = {}) => new THREE.ShaderMaterial({ toneMapped: false, side: o.line ? THREE.BackSide : o.two ? THREE.DoubleSide : THREE.FrontSide, defines: { ...(o.line ? { LINE: 1 } : {}), ...(o.map ? { MAP: 1 } : {}), ...(o.metal ? { METAL: 1 } : {}), ...(o.iron ? { IRON: 1 } : {}) }, uniforms: { ...shared, a: { value: new THREE.Color(c1) }, b: { value: new THREE.Color(c2) }, m: { value: o.map || null }, uW: { value: o.w ?? .00092 } }, vertexShader: VS,
  fragmentShader: `varying vec3 n,w;varying vec2 u;varying float ly;varying vec3 vk;uniform vec3 a,b,uKey,uSun,uInk;uniform vec4 uFog;uniform float uImp;uniform sampler2D m;void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w);
#ifdef LINE
vec3 c=a;
#else
float t=dot(N,uKey),s=smoothstep(-.02,.02,t-.02);vec3 c=mix(b,a,s);
#ifdef MAP
vec3 tx=texture2D(m,u).rgb;c=mix(tx*vec3(.60,.55,.72),tx,s);
#endif
#ifdef METAL
vec3 R=reflect(-V,N);float g=R.y*.6+dot(R,normalize(vec3(uSun.x,.2,uSun.z)))*.55;c=mix(c,b*.55,smoothstep(-.10,-.16,g)*.8);c=mix(c,mix(a,vec3(1.),.62),smoothstep(.60,.64,g));c=mix(c,vec3(1.,.99,.94),smoothstep(.86,.89,g));
#endif
#ifdef IRON
vec3 R=reflect(-V,N);float g=dot(R,normalize(vec3(uSun.x,.55,uSun.z)));c=mix(c,a*1.35+.05,smoothstep(.62,.66,g)*.75);
#endif
float rim=smoothstep(.70,.74,1.-abs(dot(N,V)))*step(.1,dot(N,normalize(vec3(uSun.x,.4,uSun.z))));c=mix(c,vec3(1.,.95,.86),rim*.55);
#endif
${FOG}}` });
/* ---- 刀身 ---- 面ごとに頂点を分け、鎬筋と横手筋を鋭く残す。kd=(面の種類, 刃からの割合, 刃先までの長さm) */
const TIPX = -haba(1) * .5 + .0012, edgeAt = s => haba(YO) * .5 + (TIPX - haba(YO) * .5) * (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, s) ** 2.05))) ** .92; // ふくら（刃先の丸み）
function bladeGeometry() {
  const P = [], K = [], U = [], I = [], N = 46, M = 12; // 元から横手まで N 段、横手から先へ M 段
  const edge = t => haba(t) * .5, mune = t => -haba(t) * .5; // 刃先・棟の位置（反りを除く）
  const tipX = TIPX, fukura = edgeAt; // 切先の頂点は棟の近く
  const point = (t, k) => { // t=長さの割合。返り値 [刃先, 肉, 鎬, 棟角, 棟] の [x,z]
    const th = kasane(t) * .5; if (t <= YO + 1e-6) { const e = edge(t), m = mune(t), w = e - m; return [[e, 0], [e - w * .30, th * .60], [e - w * SHI, th], [m + .0022, th * .86], [m, 0]]; }
    const s = (t - YO) / (1 - YO), e = fukura(s), m = mune(t), w0 = haba(YO), sh0 = edge(YO) - w0 * SHI, sh = sh0 + (tipX - sh0) * s ** 1.15, q = 1 - s; const th2 = kasane(YO) * .5 * q ** .75; return [[e, 0], [e + (sh - e) * .46, th2 * .62], [sh, th2], [Math.min(sh, m + .0022 * q), th2 * .86], [Math.min(m, sh), 0]];
  };
  const ring = []; for (let i = 0; i <= N; i++) ring.push([YO * i / N, 0]); for (let i = 0; i <= M; i++) ring.push([YO + (1 - YO) * (1 - (1 - i / M) ** 1.5), 1]);
  const strip = (j0, j1, side, kind) => { let prev = -1; ring.forEach(([t, k], i) => { const q = point(t, k), a = q[j0], b = q[j1], y = .004 + t * BLADE, cx = sori(t), w = Math.max(1e-4, q[0][0] - q[4][0]), base = P.length / 3; for (const [x, z] of [a, b]) { P.push(cx + x, y - x * slope(t) * .9, z * side); const f = (q[0][0] - x) / w; K.push(k ? kind + 4 : kind, f, q[0][0] - x); U.push(f, t); } if (prev >= 0 && !(i === N + 1)) { const c = prev, d = prev + 1; side > 0 ? I.push(c, base, d, d, base, base + 1) : I.push(c, d, base, d, base + 1, base); } prev = base; }); };
  for (const s of [1, -1]) { strip(0, 1, s, 0); strip(1, 2, s, 0); strip(2, 3, s, 1); strip(3, 4, s, 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('kd', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function hullGeometry() { // 輪郭線用のなめらかな殻
  const P = [], I = [], R = 8, ts = []; for (let i = 0; i <= 28; i++) ts.push(YO * i / 28); for (let i = 1; i <= 14; i++) ts.push(YO + (1 - YO) * (1 - (1 - i / 14) ** 1.6)); const N = ts.length - 1;
  for (const t of ts) { const s = Math.max(0, (t - YO) / (1 - YO)), w = haba(t), th = kasane(t) * (1 - s) ** .75 + .0002, m = -w * .5, e = s > 0 ? edgeAt(s) : w * .5; for (let j = 0; j < R; j++) { const a = j / R * 6.2832, x = (e + m) / 2 + Math.cos(a) * Math.max(.0002, e - m) / 2, z = Math.sin(a) * th * .5; P.push(sori(t) + x, .004 + t * BLADE - x * slope(t) * .9, z); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R; I.push(a, a + R, b, b, a + R, b + R); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// 刀身の塗り：平地は青み、焼刃は白く、境目に明るい匂口。鎬地は磨いた暗い鏡。映り込みは段で切る
export const bladeMat = (o, gl) => new THREE.ShaderMaterial({ toneMapped: false, side: THREE.DoubleSide, uniforms: { ...shared, uGl: gl, uHam: { value: new THREE.Vector4(...o.hamon) }, uHi: { value: o.hi ? 1 : 0 }, uLn: { value: o.len || BLADE }, uYo: { value: o.yo ?? YO }, uJi: { value: new THREE.Color(o.ji) }, uTint: { value: new THREE.Color(o.tint) } }, vertexShader: VS.replace('uniform float uW;', ''),
  fragmentShader: `varying vec3 n,w;varying vec2 u;varying float ly;varying vec3 vk;uniform vec3 uKey,uSun,uInk,uJi,uTint;uniform vec4 uFog,uHam;uniform float uImp,uGl,uHi,uLn,uYo;${NOISE}
float A(float x){return clamp(x/max(fwidth(x),1e-5)+.5,0.,1.);}
void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w);if(dot(N,V)<0.)N=-N;float kd=floor(vk.x+.01),kis=step(3.5,kd),pn=kd-kis*4.;float y=u.y*uLn,d=vk.z*1000.; // d=刃先からの距離(mm)
vec3 R=reflect(-V,N);float sun=dot(R,normalize(uSun+vec3(0.,.25,0.))),up=R.y;
// 映り込み：地平の暗がり → 朝焼け → 空
vec3 env=mix(vec3(.13,.14,.25),vec3(.80,.76,.78),smoothstep(-.18,-.13,up));env=mix(env,vec3(.55,.66,.86),smoothstep(.16,.22,up));env=mix(env,vec3(.27,.36,.60),smoothstep(.56,.62,up));
vec3 c;
if(pn<.5){ // 平地と焼刃
 float x=y*1000.;float hm=uHam.x+uHam.y*(sin(x*uHam.z+2.3*n1(x*.021)*uHam.w)*.62+(n1(x*uHam.z*.62+7.)-.5)*1.25*uHam.w+sin(x*uHam.z*2.7+1.)*.20*uHam.w); // 刃文の高さ(mm)
 if(kis>.5){float s=(u.y-${YO.toFixed(4)})/${(1 - YO).toFixed(4)};hm=mix(uHam.x*1.05,uHam.x*1.35,s)+.4*sin(s*9.);} // 帽子
 float yaki=A(hm-d),nioi=A(.95-abs(hm-d));vec3 ji=mix(uJi,env,.30);ji*=.94+.06*n1(x*.35+d*.8)+.05*sin(d*1.7+n1(x*.05)*6.)*.5;vec3 ha=mix(vec3(.90,.94,.98),env,.14);c=mix(ji,ha,yaki);c=mix(c,vec3(1.),nioi*.92);c=mix(c,vec3(1.,1.,.99),A(.55-d)*.9);
}else if(pn<1.5){ // 鎬地：黒く磨いた鏡
 c=mix(vec3(.20,.23,.34),env,.42);if(uHi>.5){float f=(vk.y-${SHI.toFixed(2)})/${(1 - SHI).toFixed(2)};float g=A(.24-abs(f-.46))*step(kis,.5)*step(.028,y);c=mix(c,uTint,g);c=mix(c,vec3(.95,.97,1.),A(.05-abs(f-.72))*g);}
}else c=mix(vec3(.72,.78,.88),env,.35);
float lt=smoothstep(-.10,-.04,dot(N,uKey));c=mix(c*vec3(.70,.70,.86),c,lt);
float rd=fwidth(vk.y)*1.15;c=mix(c,vec3(1.),A(rd-abs(vk.y-${SHI.toFixed(2)}))*.88*step(pn,1.5)); // 鎬筋の光
c=mix(c,vec3(1.),A(.0011-abs(y-uYo*uLn))*.85*step(pn,1.5)); // 横手筋
c=mix(c,vec3(1.,.99,.95),A(sun-.90)*.95);c=mix(c,vec3(1.),A(sun-.80)*.42*step(pn,1.5));
c=mix(c,vec3(1.),smoothstep(.075,.0,abs(u.y-uGl+vk.y*.05)));
${FOG}}` });
/* ---- 鐔の透かし ---- 椿＝五弁、鶴＝両の翼 */
function tsubaShape(kind) {
  const s = new THREE.Shape(), N = 96; for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, r = kind === 'crane' ? .0420 : .0408 + .0030 * Math.abs(Math.cos(a * 2)) ** .6 - .0012; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r * .97) : s.moveTo(r, 0); }
  const hole = pts => { const h = new THREE.Path(); pts.forEach(([x, y], i) => i ? h.lineTo(x, y) : h.moveTo(x, y)); h.closePath(); s.holes.push(h); };
  if (kind === 'crane') for (const m of [1, -1]) for (const [a0, a1, r0, r1] of [[.42, .86, .0215, .0352], [1.00, 1.42, .0205, .0352], [1.56, 1.98, .0205, .0352], [2.12, 2.56, .0215, .0352]]) { const p = []; for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; p.push([Math.cos(a) * r1, Math.sin(a) * r1 * m]); } for (let i = 8; i >= 0; i--) { const a = a0 + (a1 - a0) * (.25 + .5 * i / 8); p.push([Math.cos(a) * r0, Math.sin(a) * r0 * m]); } hole(p); }
  else for (let k = 0; k < 5; k++) { const c = k * 1.2566 + .6283, p = []; for (let i = 0; i <= 16; i++) { const q = i / 16 * 6.2832, x = .0288 + Math.cos(q) * .0062 + (Math.abs(q - 3.1416) < .5 ? .0012 : 0), y = Math.sin(q) * .0082; p.push([Math.cos(c) * x - Math.sin(c) * y, Math.sin(c) * x + Math.cos(c) * y]); } hole(p); }
  return s;
}
/* ---- 柄 ---- 鮫皮の粒と、諸捻り巻き。菱の窓から鮫皮がのぞく */
const wraps = new Map(); function wrapTexture(ito, dark) {
  const key = ito + dark; if (wraps.has(key)) return wraps.get(key); const W = 256, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#efe6d2'; x.fillRect(0, 0, W, H); for (let j = 0; j < H / 9; j++) for (let i = 0; i < W / 9 + 1; i++) { const px = i * 9 + (j % 2) * 4.5 + r() * 1.5, py = j * 9 + r() * 1.5, q = 3 + r() * 1.5; x.fillStyle = '#b9a98c'; x.beginPath(); x.arc(px + .8, py + 1, q, 0, 7); x.fill(); x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(px, py, q, 0, 7); x.fill(); }
  const n = 12, ph = H / n, band = ph * .46, side = W / 2; // 表と裏で2面。帯は斜めに交差する
  const strap = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, h = band / 2, quad = (a, b, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(x0 + nx * a, y0 + ny * a); x.lineTo(x1 + nx * a, y1 + ny * a); x.lineTo(x1 + nx * b, y1 + ny * b); x.lineTo(x0 + nx * b, y0 + ny * b); x.fill(); }; quad(-h - 3.5, h + 3.5, '#120e18'); quad(-h, h, ito); quad(-h, -h * .45, dark); quad(h * .35, h * .62, dark); x.strokeStyle = dark; x.lineWidth = 1.2; for (let k = 1; k < 14; k++) { const u = k / 14, a = x0 + dx * u, b = y0 + dy * u; x.beginPath(); x.moveTo(a + nx * h, b + ny * h); x.lineTo(a - nx * h - dx / L * 6, b - ny * h - dy / L * 6); x.stroke(); } };
  for (const s of [0, 1]) for (let k = -1; k <= n; k++) { const y0 = (k + s * .5) * ph, L = s * side, C = L + side / 2, Rr = L + side, odd = (k + s) & 1; const A = () => strap(L - 4, y0, Rr + 4, y0 + ph), B = () => strap(L - 4, y0 + ph, Rr + 4, y0); odd ? (A(), B()) : (B(), A()); x.fillStyle = '#120e18'; x.beginPath(); x.ellipse(C, y0 + ph / 2, 13, 9, 0, 0, 7); x.fill(); x.fillStyle = ito; x.beginPath(); x.ellipse(C, y0 + ph / 2, 10.5, 6.5, 0, 0, 7); x.fill(); x.fillStyle = dark; x.beginPath(); x.ellipse(C + 2, y0 + ph / 2 + 2, 6, 3, 0, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; wraps.set(key, t); return t;
}
const hs = y => -.10 * (y / .3) ** 2 * .10; // 柄にもわずかな反り
function hiltGeometry(HILT, W0 = 1) { // だ円の断面。立鼓（中ほどが細い）と、巻きの起伏
  const P = [], U = [], I = [], N = 72, R = 28; for (let i = 0; i <= N; i++) { const t = i / N, y = -.014 - t * (HILT - .022), w = 1 - .10 * Math.sin(Math.PI * t) + .03 * t; for (let j = 0; j <= R; j++) { const a = j / R * 6.2832, side = Math.abs(Math.cos(a)), bump = .0011 * (.5 + .5 * Math.cos(t * Math.round(HILT / .0218) * 6.2832 + (Math.cos(a) > 0 ? 0 : 3.1416))) * side ** 3; P.push((Math.cos(a) * (.0186 * w * W0 + bump)) + hs(y), y, Math.sin(a) * (.0134 * w * W0 + bump * .5)); U.push(j / R + .25, 1 - t * Math.round(HILT / .0218) / 12); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + 1, c = a + R + 1, d = c + 1; I.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export const kd0 = g => { if (!g.attributes.kd) g.setAttribute('kd', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); return g; };
export const STEEL = {
  kuro: { saya: ['#1c1a26', '#0d0b18'], tsuba: 'camellia', iron: ['#4d4658', '#1f1b2c'], ito: '#a3242e', ito2: '#5f0f1c', gold: ['#f4c95c', '#9a5f24'], hamon: [8.2, 3.4, .30, 1.0], hi: false, ji: '#6f7fa0', tint: '#1c1626' }, // 互の目乱れ
  shiro: { saya: ['#8b2030', '#4a0f22'], tsuba: 'crane', iron: ['#7a8097', '#343a56'], ito: '#3d63b8', ito2: '#1f3673', gold: ['#ead9a4', '#8f7440'], hamon: [7.4, 1.1, .085, .7], hi: true, ji: '#8293b6', tint: '#2a3352' }, // 直刃に近いのたれ、棒樋
  sui: { iron: ['#3f5650', '#182a28'], ito: '#d9a43c', ito2: '#8c5f1e', gold: ['#f1d483', '#8f6a2a'], shaft: ['#1f4a42', '#0d2523'], hamon: [4.6, .7, .11, .6], hi: false, ji: '#7f95a4', tint: '#20343a' }, // 十文字槍：千手院ふうの直刃
  fuji: { iron: ['#5b4b74', '#2a2140'], ito: '#e9e2f4', ito2: '#a898cc', gold: ['#f3d9a0', '#9a7440'], shaft: ['#5a2f66', '#2b1538'], hamon: [7.0, 2.6, .20, .9], hi: true, ji: '#8a94b8', tint: '#35294f' }, // 薙刀：小のたれに薙刀樋
};
let BG, HG, TG = {}; const WG = {};
export function makeSword(look = 'kuro', arm = { len: BLADE, butt: -.262 }) {
  if (arm.pole) return makePole(STEEL[look], arm);
  const o = { ...(typeof look === 'string' ? STEEL[look] : look), len: arm.len }, HILT = -arm.butt, big = arm.len > .8 ? 1.12 : 1, g = new THREE.Group(), gl = { value: -1 }, LN = solid(INK, INK, { line: true }); BG ||= bladeGeometry(); HG ||= kd0(hullGeometry());
  const blade = new THREE.Mesh(BG, bladeMat(o, gl)); blade.castShadow = true; const hull = new THREE.Mesh(HG, LN); for (const q of [blade, hull]) q.scale.set(big, arm.len / BLADE, big); g.add(blade, hull); g.userData.blade = blade;
  const add = (geom, mat, y = 0, sx = 1, sy = 1, sz = 1, line = true) => { kd0(geom); const m = new THREE.Mesh(geom, mat), all = line ? [m, new THREE.Mesh(geom, LN)] : [m]; for (const q of all) { q.position.y = y; q.scale.set(sx, sy, sz); g.add(q); } m.castShadow = true; return m; };
  const gold = solid(o.gold[0], o.gold[1], { metal: true }), iron = solid(o.iron[0], o.iron[1], { iron: true });
  // 鎺：二重。上の縁は刃の側が高い
  for (const [h, w, z, y] of [[.030, 1.13, 1.75, .015], [.017, 1.20, 2.05, .0085]]) { const b = new THREE.BoxGeometry(haba(0) * w, h, kasane(0) * z, 1, 1, 1), p = b.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * .965); p.setZ(i, p.getZ(i) * .86); if (p.getX(i) > 0) p.setY(i, p.getY(i) + .0022); } b.computeVertexNormals(); add(b, gold, y, big, 1, big); }
  // 切羽・鐔（耳を少し厚く）
  for (const y of [.0042, -.0042]) add(new THREE.CylinderGeometry(.0205, .0205, .0016, 28), gold, y, 1, 1, .72, false);
  if (!TG[o.tsuba]) { const e = new THREE.ExtrudeGeometry(tsubaShape(o.tsuba), { depth: .0042, bevelEnabled: true, bevelThickness: .0010, bevelSize: .0009, bevelSegments: 1, curveSegments: 10 }); e.rotateX(Math.PI / 2); e.translate(0, .0021, 0); TG[o.tsuba] = e; } add(TG[o.tsuba], iron, 0, big * big, 1.1, big * big);
  const mimi = new THREE.TorusGeometry(.0408, .0026, 6, 56); mimi.rotateX(Math.PI / 2); add(mimi, o.tsuba === 'crane' ? gold : iron, 0, big * big, 1.05, .97 * big * big);
  // 柄・縁・頭・目貫
  const wg = WG[HILT] ||= kd0(hiltGeometry(HILT, big > 1 ? 1.06 : 1)); add(wg, solid('#ffffff', '#ffffff', { map: wrapTexture(o.ito, o.ito2) }));
  add(new THREE.CylinderGeometry(.0192, .0196, .0125, 28), gold, -.0112, 1, 1, .74); const ka = new THREE.SphereGeometry(.0194, 22, 12, 0, 6.2832, Math.PI / 2, Math.PI / 2), hx = hs(-HILT); ka.translate(hx, 0, 0); add(ka, gold, -HILT + .010, 1, .80, .75); const kr = new THREE.CylinderGeometry(.0194, .0190, .008, 28); kr.translate(hx, 0, 0); add(kr, gold, -HILT + .0135, 1, 1, .75);
  for (const [y, z] of [[-.092 * HILT / .262, 1], [-.172 * HILT / .262, -1]]) { const mk = new THREE.CapsuleGeometry(.0030, .021, 3, 8); mk.translate(hs(y), 0, .0128 * z); add(mk, gold, y, 1, 1, 1, false); }
  g.userData.glint = gl; return g;
}
/* ---- 背負いの鞘 ---- 大太刀は腰に差せないので、背に負う。胸の骨に付ける */
export function makeSaya(o, len) {
  const g = new THREE.Group(), L = len + .045, N = 26, R = 14, P = [], I = [], LN = solid(INK, INK, { line: true, w: .0014 }), at = t => sori(t) * 1.12 * (len / BLADE) * .8;
  for (let i = 0; i <= N; i++) { const t = i / N, w = i === N ? .55 : 1 - .16 * t; for (let j = 0; j < R; j++) { const a = j / R * 6.2832; P.push(at(t) + Math.cos(a) * .0235 * w, t * L, Math.sin(a) * .0150 * w); } } for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R; I.push(a, a + R, b, b, a + R, b + R); } const c = P.length / 3; P.push(at(1), L + .006, 0); for (let j = 0; j < R; j++) I.push(N * R + j, c, N * R + (j + 1) % R);
  const geom = new THREE.BufferGeometry(); geom.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geom.setIndex(I); geom.computeVertexNormals(); kd0(geom); const add = (q, mat, line = true) => { kd0(q); const m = new THREE.Mesh(q, mat); m.castShadow = true; g.add(m); if (line) g.add(new THREE.Mesh(q, LN)); };
  add(geom, solid(o.saya[0], o.saya[1], { iron: true })); const gold = solid(o.gold[0], o.gold[1], { metal: true }), cord = solid(o.ito, o.ito2), ring = (t, h, k, mat) => { const q = new THREE.CylinderGeometry(.0235 * k, .0235 * k, h, 18); q.scale(1, 1, .64); q.translate(at(t), t * L, 0); add(q, mat); };
  ring(.006, .016, 1.10, gold); ring(.985, .03, .92, gold); for (let i = 0; i < 7; i++) ring(.205 + i * .0125, .0095, 1.12, cord); for (let i = 0; i < 5; i++) ring(.52 + i * .0125, .0095, 1.08, cord);
  return g;
}
