// 舞台：高架下の夜の通り。横断歩道の上で戦う。縞の一本ぶんが、ちょうど一歩。左右の端は壁で、それより下がれない
// 看板・窓・自販機の灯りは、平らな塗りに描いた絵と、にじむ光の板で作る。ぬれた路面には、街の灯りと二人が映る
import * as THREE from 'three';
import { shared } from './shared.js?v=12240904';
const rng = (s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(77031);
export const NEON = { pink: '#ff2f7d', cyan: '#19e3ff', amber: '#ffb01f', lime: '#b8ff3a', violet: '#8a5bff' };
const PX = 136, FONT = '900 ', FAM = '"M PLUS 1p","Noto Sans CJK JP","Hiragino Sans","Arial Black",sans-serif';
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }, tex = (c, o = {}) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; Object.assign(t, o); return t; };
const rr = (x, a, b, w, h, r = 0) => { x.beginPath(); r ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); };
// 店の並び（幅16m・高さ5m）。a=絵 g=光っている所だけ
function front(x, W, H, glow) {
  const m = PX, X = v => (v + 8) * m, Y = v => H - v * m, box = (a, b, w, h, c, r = 0) => { x.fillStyle = c; rr(x, X(a), Y(b + h), w * m, h * m, r); x.fill(); }, ln = (a, b, c, d, col, w) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(X(a), Y(b)); x.lineTo(X(c), Y(d)); x.stroke(); }, txt = (s, a, b, px, col, sk = 0, al = 'left') => { x.save(); x.translate(X(a), Y(b)); if (sk) x.transform(1, 0, sk, 1, 0, 0); x.font = FONT + px + 'px ' + FAM; x.textAlign = al; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(s, 0, 0); x.restore(); };
  const lit = (a, b, w, h, c, r) => box(a, b, w, h, c, r); if (glow) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); } else { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#171230'); g.addColorStop(.6, '#241a44'); g.addColorStop(1, '#2c1f4e'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) { const a = -8 + i * 1.78; box(a, 2.62, 1.74, 2.4, i % 2 ? '#1d163a' : '#221a43'); } for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${rng() > .5 ? '10,6,26' : '80,60,130'},${.05 + rng() * .08})`; x.fillRect(rng() * W, rng() * H, 30 + rng() * 160, 3 + rng() * 26); } }
  // 二階の窓
  for (const [a, w, c, on] of [[-7.4, 1.0, '#ffcf73', 1], [-5.9, .9, '#2b2350', 0], [-4.5, 1.5, '#ff6fa8', 1], [-2.3, .8, '#2b2350', 0], [-1.1, 1.2, '#7fe9ff', 1], [.9, .9, '#2b2350', 0], [2.2, 1.6, '#ffcf73', 1], [4.6, 1.0, '#2b2350', 0], [6.1, 1.3, '#a88bff', 1]]) { if (!glow) { box(a - .06, 3.18, w + .12, 1.14, '#0f0b22'); box(a, 3.24, w, 1.02, on ? c : '#2b2350'); if (on) { box(a, 3.24, w, .30, '#00000030'); } ln(a + w / 2, 3.24, a + w / 2, 4.26, '#0f0b22', 7); ln(a, 3.76, a + w, 3.76, '#0f0b22', 5); box(a - .1, 3.10, w + .2, .08, '#372a60'); } else if (on) { x.globalAlpha = .55; box(a, 3.24, w, 1.02, c); x.globalAlpha = 1; } }
  // 1) 閉まった店（左端）
  if (!glow) { box(-8, 0, 2.2, 2.6, '#31265a'); for (let i = 0; i < 17; i++) ln(-7.8, .1 + i * .135, -6.0, .1 + i * .135, i % 2 ? '#4a3b7c' : '#231a48', 6); box(-7.9, 2.35, 2.05, .32, '#4b2f73'); x.save(); x.translate(X(-6.9), Y(1.15)); x.rotate(-.10); x.lineJoin = 'round'; x.font = FONT + '118px ' + FAM; x.textAlign = 'center'; x.lineWidth = 24; x.strokeStyle = '#120a26'; x.strokeText('ZAP', 0, 30); x.fillStyle = '#ff4f94'; x.fillText('ZAP', 0, 30); x.fillStyle = '#ffd23a'; x.fillRect(-100, 62, 190, 13); x.restore(); }
  // 2) ゲームセンター
  if (!glow) { box(-5.75, 0, 3.0, 2.7, '#1a1236'); const g = x.createLinearGradient(0, Y(2.2), 0, Y(0)); g.addColorStop(0, '#ff5fb0'); g.addColorStop(.6, '#a22bd0'); g.addColorStop(1, '#3a1680'); x.fillStyle = g; x.fillRect(X(-5.5), Y(2.12), 2.5 * m, 2.12 * m); for (let i = 0; i < 5; i++) { const a = -5.42 + i * .5; box(a, 0, .36, 1.45, '#1c0f3c'); box(a + .04, .86, .28, .34, ['#7ff6ff', '#ffe36b', '#ff9ad0', '#8dffb0', '#7ff6ff'][i]); box(a + .02, .62, .32, .10, '#48307e'); } box(-5.75, 0, .26, 2.7, '#2a1d55'); box(-3.02, 0, .27, 2.7, '#2a1d55'); }
  box(-5.7, 2.18, 2.9, .52, glow ? '#30001a' : '#25103a', 8); x.save(); x.shadowColor = NEON.pink; x.shadowBlur = glow ? 34 : 14; txt('ARCADE', -4.25, 2.43, 62, glow ? NEON.pink : '#ffd3e6', -.12, 'center'); x.restore(); if (glow) { x.globalAlpha = .5; box(-5.5, 0, 2.5, 2.12, '#b52fc0'); x.globalAlpha = 1; }
  // 3) 自動販売機
  for (const [a, c, d] of [[-2.55, '#e9f6ff', '#1d7fc4'], [-1.72, '#fff1f4', '#d42a4d']]) { if (!glow) { box(a, 0, .76, 1.86, d, 6); box(a + .06, .74, .64, 1.02, c); for (let r = 0; r < 3; r++) for (let q = 0; q < 6; q++) box(a + .09 + q * .1, .84 + r * .32, .07, .19, ['#ff5a5a', '#ffc13a', '#35c98b', '#3f8cff', '#b46bff', '#ff8a3a'][(q + r * 2) % 6], 4); box(a + .1, .16, .56, .22, '#12182e', 4); box(a + .54, .46, .12, .18, '#0e1326'); } else box(a + .06, .74, .64, 1.02, c); }
  // 4) 地下への階段と、貼り紙
  if (!glow) { box(-.78, 0, 1.9, 2.7, '#2b2050'); box(-.55, 0, 1.45, 2.05, '#0a0718'); for (let i = 0; i < 5; i++) box(-.55 + i * .07, .0, 1.45 - i * .14, .10 + i * .11, ['#3a2c68', '#322559', '#2a1f4b', '#22193e', '#1b1432'][i]); for (const [a, b, c, r] of [[-.98, .7, '#ffb01f', -.05], [1.0, .9, '#19e3ff', .04], [1.02, .35, '#ff4f94', -.03], [-.96, 1.35, '#efe6ff', .03]]) { x.save(); x.translate(X(a), Y(b)); x.rotate(r); x.fillStyle = c; x.fillRect(-16, -46, 44, 62); x.fillStyle = '#1a1030'; x.fillRect(-10, -38, 32, 18); x.fillRect(-10, -14, 24, 4); x.fillRect(-10, -5, 30, 4); x.restore(); } }
  x.save(); x.shadowColor = NEON.amber; x.shadowBlur = glow ? 30 : 10; txt('B1  LIVE', .17, 2.30, 50, glow ? NEON.amber : '#fff0c8', -.1, 'center'); x.restore();
  // 5) 夜どおしの店
  if (!glow) { box(1.35, 0, 3.3, 2.7, '#33265e'); box(1.5, 0, 3.0, 2.1, '#fdf3d6'); for (let i = 0; i < 4; i++) { box(1.58 + i * .74, .15, .62, 1.0, '#e8c68c'); for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) box(1.61 + i * .74 + q * .097, .19 + r * .25, .075, .17, ['#e25353', '#3f8f6a', '#e0a02c', '#4b6fd0', '#d46fa8'][(q * 3 + r + i) % 5]); } for (let i = 0; i < 5; i++) box(1.46 + i * .75, 0, .07, 2.1, '#241a48'); box(1.4, 2.06, 3.2, .60, '#0f3d5c'); box(1.4, 2.06, 3.2, .11, '#ff8a1f'); box(1.4, 2.17, 3.2, .07, '#fff6dd'); } else { x.globalAlpha = .85; box(1.5, 0, 3.0, 2.06, '#ffe2a6'); x.globalAlpha = 1; box(1.4, 2.06, 3.2, .60, '#0a5a80'); box(1.4, 2.06, 3.2, .11, '#ff8a1f'); }
  txt('NIGHT MART', 3.0, 2.43, 46, '#ffffff', -.08, 'center');
  // 6) 駐車場の入口
  if (!glow) { box(4.9, 0, 3.1, 2.7, '#221843'); box(5.1, 0, 2.7, 2.2, '#0d0920'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#ffcf2e' : '#15102a'; x.beginPath(); x.moveTo(X(5.1 + i * .34), Y(2.2)); x.lineTo(X(5.1 + i * .34 + .34), Y(2.2)); x.lineTo(X(5.1 + i * .34 + .2), Y(2.45)); x.lineTo(X(5.1 + i * .34 - .14), Y(2.45)); x.fill(); } box(5.7, .2, 1.5, .62, '#2f2458', 12); box(5.95, .78, 1.0, .36, '#241b46', 14); box(5.76, .42, .22, .12, '#ffd97a'); box(6.93, .42, .22, .12, '#ffd97a'); } else { box(5.76, .42, .22, .12, '#ffd97a'); box(6.93, .42, .22, .12, '#ffd97a'); }
  if (!glow) for (const [a, b] of [[-5.9, 2.8], [1.25, 2.75], [4.75, 2.85]]) { ln(a, 0, a, 5, '#140e2a', 13); ln(a + .02, 0, a + .02, 5, '#4a3a7a', 3); } // 樋
}
// 壁の落書きと、縁の警告の縞。side=0 左（コンクリートの柱） 1=右（貨物の箱）
function wallTex(x, W, H, side) {
  if (!side) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#4d4277'); g.addColorStop(1, '#6b5b95'); x.fillStyle = g; x.fillRect(0, 0, W, H); for (let i = 1; i < 4; i++) { x.fillStyle = '#3b315f'; x.fillRect(0, H * i / 4, W, 5); } for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(20,12,44,${.05 + rng() * .1})`; x.fillRect(rng() * W, rng() * H, 4 + rng() * 40, 20 + rng() * 120); } }
  else { x.fillStyle = '#b0402f'; x.fillRect(0, 0, W, H); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#8a2c2a' : '#c9543a'; x.fillRect(i * W / 16, 0, W / 16, H); } x.fillStyle = '#5a1a26'; x.fillRect(0, 0, W, 16); x.fillRect(0, H - 22, W, 22); }
  x.save(); x.translate(W * .5, H * .50); x.rotate(side ? .06 : -.08); x.font = FONT + Math.round(W * .36) + 'px ' + FAM; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; for (const [w, c] of [[46, '#150c2c'], [22, side ? '#19e3ff' : '#ffd23a'], [0, side ? '#fff6e0' : '#ff3d86']]) { if (w) { x.lineWidth = w; x.strokeStyle = c; x.strokeText(side ? 'GO!' : 'KO', 0, 0); } else { x.fillStyle = c; x.fillText(side ? 'GO!' : 'KO', 0, 0); } } x.restore();
  for (let i = 0; i < 9; i++) { x.fillStyle = ['#ff3d86', '#19e3ff', '#ffd23a'][i % 3]; x.beginPath(); x.arc(W * (.12 + rng() * .76), H * (.26 + rng() * .5), 5 + rng() * 15, 0, 7); x.fill(); }
  const n = 9, h = H * .115; x.save(); x.beginPath(); x.rect(0, H - h - (side ? 22 : 0), W, h); x.clip(); x.fillStyle = '#17102e'; x.fillRect(0, 0, W, H); x.fillStyle = '#ffcf2e'; for (let i = -2; i < n + 2; i++) { const a = i * W / n * 1.6; x.beginPath(); x.moveTo(a, H); x.lineTo(a + W / n * .8, H); x.lineTo(a + W / n * .8 + h * 1.4, H - h * 1.6); x.lineTo(a + h * 1.4, H - h * 1.6); x.fill(); } x.restore();
}
const COMMON = 'uniform float uImp,uDim;uniform vec3 uBg;uniform vec4 uFog;', END = `c=mix(c,c*vec3(.16,.13,.26),uDim);c=mix(c,uBg,uImp);`, U = o => ({ uImp: shared.uImp, uDim: shared.uDim, uBg: shared.uBg, uFog: shared.uFog, uTime: shared.uTime, ...o });
const VS = 'varying vec2 u;varying vec3 w;varying vec3 nn;void main(){u=uv;nn=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}';
// 絵を貼った板。g=光っている所（街の灯りはちらつく）
const flat = (map, glow, o = {}) => new THREE.ShaderMaterial({ toneMapped: false, transparent: !!o.clear, side: o.two ? THREE.DoubleSide : THREE.FrontSide, uniforms: U({ m: { value: map }, g: { value: glow || null }, uT: { value: new THREE.Color(o.tint || '#ffffff') } }), defines: { ...(glow ? { GLOW: 1 } : {}), ...(o.clear ? { CLEAR: 1 } : {}), ...(o.shade ? { SHADE: 1 } : {}) }, vertexShader: VS,
  fragmentShader: `varying vec2 u;varying vec3 w,nn;uniform sampler2D m,g;uniform vec3 uT;uniform float uTime;${COMMON}void main(){vec4 t=texture2D(m,u);vec3 c=t.rgb*uT;
#ifdef SHADE
c*=.62+.38*smoothstep(-.2,.6,nn.z+nn.y*.6);c+=vec3(.30,.05,.16)*smoothstep(1.6,.0,w.y)*.35;
#endif
#ifdef GLOW
vec3 e=texture2D(g,u).rgb;c+=e*e*.55;
#endif
float d=distance(cameraPosition,w)*uFog.w;c=mix(uFog.rgb,c,exp(-d*d));${END}gl_FragColor=vec4(c,
#ifdef CLEAR
t.a
#else
1.
#endif
);
#include <colorspace_fragment>
}` });
export function makeStage(R, scene, low, EDGE) {
  shared.uFog.value.set(.075, .040, .150, .016); shared.uHaze.value.set('#ff5fa0'); shared.uHaze2.value.set('#38e0ff'); shared.uBg.value.set(1, .97, .92); shared.uSun.value.set(.55, .45, -.75).normalize(); shared.uKey.value.set(-.30, .80, .56).normalize(); shared.uNight.value.set(.80, .80, 1.04);
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; }, P = (w, h) => new THREE.PlaneGeometry(w, h);
  /* 空と、遠くのビル */
  const sky = add(P(120, 60), new THREE.ShaderMaterial({ depthWrite: false, toneMapped: false, uniforms: U({}), vertexShader: VS, fragmentShader: `varying vec2 u;varying vec3 w,nn;${COMMON}void main(){float y=w.y/22.;vec3 c=mix(vec3(.30,.05,.24),vec3(.085,.035,.20),smoothstep(.0,.32,y));c=mix(c,vec3(.018,.014,.075),smoothstep(.25,1.,y));${END}gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }), 0, 20, -46); sky.renderOrder = -10;
  const city = (n, W, H, col, wins, z, y, w) => { const c = cv(W, H, x => { let a = -20; while (a < W) { const bw = 46 + rng() * 120, bh = H * (.32 + rng() * .62); x.fillStyle = col; x.fillRect(a, H - bh, bw, bh); if (rng() > .6) x.fillRect(a + bw * .4, H - bh - 26, 5, 30); for (let q = 0; q < bh / 17; q++) for (let p = 0; p < bw / 12 - 1; p++) if (rng() > .62) { x.fillStyle = wins[rng() * wins.length | 0]; x.globalAlpha = .35 + rng() * .65; x.fillRect(a + 6 + p * 12, H - bh + 9 + q * 17, 6, 8); x.globalAlpha = 1; } a += bw + rng() * 16 - 6; } }); const m = add(P(w, w * H / W), flat(tex(c), null, { clear: true }), 0, y, z); m.renderOrder = -8; return m; };
  city(0, 2048, 420, '#2a1a4e', ['#ff9ad0', '#ffd98a', '#8fe8ff'], -34, 7.4, 74); city(1, 2048, 420, '#1a1238', ['#ffcf73', '#ff6fa8', '#7fe9ff', '#ffe9b8'], -19, 4.4, 44);
  /* 高架と電車 */
  const beam = add(new THREE.BoxGeometry(60, .95, 3.4), new THREE.ShaderMaterial({ toneMapped: false, uniforms: U({}), vertexShader: VS, fragmentShader: `varying vec2 u;varying vec3 w,nn;${COMMON}void main(){vec3 c=nn.y<-.5?vec3(.030,.018,.075):vec3(.060,.036,.130);if(nn.z>.5){c*=1.-.35*step(.86,fract(w.x*.5));c=mix(c,vec3(.20,.10,.34),smoothstep(.02,.0,abs(w.y-6.62)-.02));}${END}gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }), 0, 6.35, -8.6); beam.frustumCulled = false; for (const x of [-9.5, -3.2, 3.9, 10.2]) add(new THREE.BoxGeometry(.72, 6.1, 1.2), beam.material, x, 3.0, -8.6);
  const trainT = tex(cv(1024, 64, (x, W, H) => { x.fillStyle = '#1b1440'; x.fillRect(0, 0, W, H); for (let i = 0; i < 24; i++) { x.fillStyle = i % 8 === 7 ? '#2a1f58' : '#ffe7b0'; x.fillRect(i * 42.6 + 5, 14, 31, 24); } x.fillStyle = '#ff5a2e'; x.fillRect(0, 48, W, 6); })), train = add(P(26, 1.25), flat(trainT, null), 60, 7.45, -8.2);
  /* 店の並び・歩道 */
  const W = 16 * PX, H = 5 * PX, day = tex(cv(W, H, (x, w, h) => front(x, w, h, false))), night = tex(cv(W >> 1, H >> 1, (x, w, h) => { x.scale(.5, .5); front(x, W, H, true); }));
  const shop = add(P(16, 5), flat(day, night), 0, 2.62, -4.3); for (const s of [-1, 1]) { const m = add(P(16, 5), flat(day, night, { tint: '#9a92c4' }), s * 16, 2.62, -4.3); m.scale.x = -1; m.material.side = THREE.DoubleSide; }
  add(new THREE.BoxGeometry(60, .14, 2.3), new THREE.ShaderMaterial({ toneMapped: false, uniforms: U({}), vertexShader: VS, fragmentShader: `varying vec2 u;varying vec3 w,nn;${COMMON}void main(){vec3 c;if(nn.y>.5){vec2 q=abs(fract(w.xz*vec2(1.6,1.6))-.5);c=mix(vec3(.115,.070,.205),vec3(.060,.036,.130),step(.476,max(q.x,q.y)));c+=vec3(.42,.06,.26)*exp(-pow((w.x+4.2)*.6,2.))*exp(-(w.z+4.3)*(.9))*.9+vec3(.40,.27,.12)*exp(-pow((w.x-3.)*.52,2.))*exp(-(w.z+4.3)*.75)*.95+vec3(.10,.26,.34)*exp(-pow((w.x+1.8)*1.1,2.))*exp(-(w.z+4.3)*1.1);}else c=mix(vec3(.21,.13,.34),vec3(.12,.07,.22),step(.5,fract(w.x*.9)));${END}gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }), 0, .07, -3.15);
  /* 張り出した看板 */
  const sign = (s, col, x, y, z, w, h, px) => { const T = v => tex(cv(Math.round(w * 220), Math.round(h * 220), (c, W, H) => { c.fillStyle = v ? '#000' : '#160f30'; c.fillRect(0, 0, W, H); if (!v) { c.strokeStyle = col; c.lineWidth = 9; rr(c, 10, 10, W - 20, H - 20, 12); c.stroke(); } c.font = FONT + px + 'px ' + FAM; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = col; c.shadowBlur = v ? 26 : 12; const L = [...s]; L.forEach((k, i) => { c.fillStyle = v ? col : '#fff7ee'; c.fillText(k, W / 2, H * (i + .5) / L.length + (i - (L.length - 1) / 2) * -10); }); })); const m = add(new THREE.BoxGeometry(w, h, .16), flat(T(0), T(1)), x, y, z); return m; };
  const signs = [sign('BAR', NEON.cyan, -6.15, 3.7, -3.7, .62, 1.7, 96), sign('24H', NEON.amber, 1.0, 3.75, -3.65, .66, 1.75, 98), sign('P', NEON.lime, 4.95, 3.5, -3.6, .74, .74, 130), sign('ゲーム', NEON.pink, -2.75, 3.85, -3.6, .60, 1.9, 92)];
  /* にじむ光 */
  const puffT = tex(cv(128, 128, x => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 22 * Math.sqrt(i / 26), g = x.createRadialGradient(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 0, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 34); g.addColorStop(0, 'rgba(255,255,255,.085)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } }), { colorSpace: THREE.NoColorSpace });
  const haloM = col => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: U({ k: { value: new THREE.Color(col) }, v: { value: 1 } }), vertexShader: VS, fragmentShader: `varying vec2 u;varying vec3 w,nn;uniform vec3 k;uniform float v;${COMMON}void main(){float r=length(u-.5)*2.;float a=pow(max(0.,1.-r),2.4)*v;gl_FragColor=vec4(k*a*(1.-uDim*.8)*(1.-uImp),1.);}` }), halos = [];
  for (const [c, x, y, z, s, v] of [[NEON.pink, -4.25, 2.4, -4.1, 5.2, .50], [NEON.cyan, -6.15, 3.7, -3.55, 2.8, .42], [NEON.amber, 1.0, 3.75, -3.5, 2.9, .38], ['#ffcf8a', 3.0, 1.3, -4.1, 5.4, .34], [NEON.lime, 4.95, 3.5, -3.45, 1.8, .34], [NEON.pink, -2.75, 3.85, -3.45, 2.7, .40], ['#bfeaff', -1.8, 1.2, -4.0, 2.6, .30]]) { const m = add(P(s, s), haloM(c), x, y, z); m.material.uniforms.v.value = v; m.userData = { v, f: rng() * 9 }; m.renderOrder = 1; halos.push(m); }
  /* 見物人：歩道に並ぶ影。縁だけが街の灯りで光る */
  const crowdT = tex(cv(2048, 440, (x, W, H) => { x.lineCap = x.lineJoin = 'round';
    const man = (cx, s, up, dark, rim, dx) => { const kind = rng(), pose = rng(), hair = rng(), f = rng() > .5 ? 1 : -1, w = .92 + rng() * .18, y = H - up, Y = v => y - v * s, X_ = v => cx + v * s * w, line = (P, l) => { x.lineWidth = l * s; x.beginPath(); P.forEach(([a, b], n) => x[n ? 'lineTo' : 'moveTo'](X_(a), Y(b))); x.stroke(); };
      const draw = c => { x.fillStyle = x.strokeStyle = c; line([[-15, 196], [-19, 100], [-20, 8]], 31); line([[15, 196], [18, 104], [22, 8]], 31); // 脚
        x.beginPath(); x.moveTo(X_(-11), Y(334)); x.quadraticCurveTo(X_(-14), Y(312), X_(-34), Y(306)); x.quadraticCurveTo(X_(-50), Y(302), X_(-49), Y(282)); x.lineTo(X_(-35), Y(236)); x.lineTo(X_(kind > .6 ? -42 : -34), Y(176)); x.lineTo(X_(kind > .6 ? 42 : 34), Y(176)); x.lineTo(X_(35), Y(236)); x.lineTo(X_(49), Y(282)); x.quadraticCurveTo(X_(50), Y(302), X_(34), Y(306)); x.quadraticCurveTo(X_(14), Y(312), X_(11), Y(334)); x.fill(); // 胴
        x.beginPath(); x.ellipse(X_(0), Y(356), 23 * s, 29 * s, 0, 0, 7); x.fill();
        if (hair < .22) { x.beginPath(); x.ellipse(X_(0), Y(364), 28 * s, 27 * s, 0, Math.PI, 7); x.lineTo(X_(27), Y(318)); x.lineTo(X_(16), Y(316)); x.lineTo(X_(-16), Y(316)); x.lineTo(X_(-27), Y(318)); x.fill(); } else if (hair < .42) { x.beginPath(); x.ellipse(X_(0), Y(366), 25 * s, 22 * s, 0, Math.PI, 7); x.fill(); x.fillRect(X_(f > 0 ? 0 : -42), Y(371), 42 * s * w, 8 * s); } else if (hair < .60) { x.beginPath(); x.ellipse(X_(0), Y(362), 27 * s, 29 * s, 0, 0, 7); x.fill(); x.beginPath(); x.arc(X_(-f * 10), Y(398), 12 * s, 0, 7); x.fill(); } else if (hair < .76) { x.beginPath(); x.moveTo(X_(-34), Y(306)); x.quadraticCurveTo(X_(-37), Y(394), X_(0), Y(392)); x.quadraticCurveTo(X_(37), Y(394), X_(34), Y(306)); x.fill(); } else { for (let n = -2; n < 3; n++) { x.beginPath(); x.moveTo(X_(n * 10 - 9), Y(372)); x.lineTo(X_(n * 12 + f * 4), Y(397 - Math.abs(n) * 5)); x.lineTo(X_(n * 10 + 9), Y(372)); x.fill(); } } // 髪・帽子・フード
        if (pose < .30) { line([[f * 40, 290], [f * 62, 330], [f * 56, 392]], 17); line([[-f * 42, 290], [-f * 54, 236], [-f * 46, 190]], 17); } else if (pose < .46) { line([[-40, 290], [-60, 332], [-46, 396]], 17); line([[40, 290], [60, 332], [46, 396]], 17); } else if (pose < .68) { line([[-42, 290], [-52, 246], [f * 6, 252]], 18); line([[42, 290], [52, 250], [-f * 8, 262]], 18); } else { line([[-42, 290], [-55, 240], [-44, 186]], 17); line([[42, 290], [55, 240], [44, 186]], 17); } }; // 腕
      x.save(); x.translate(dx, -2.5); draw(rim); x.restore(); draw(dark); if (pose < .15) { x.fillStyle = '#dff6ff'; x.fillRect(X_(f * 56) - 8 * s, Y(420), 16 * s, 25 * s); } }; // 手に持った画面の光
    for (let i = 0; i < 15; i++) man(50 + i * 139 + (rng() - .5) * 50, .86 + rng() * .08, 34, '#1b1338', '#4a3a86', 4); for (let i = 0; i < 13; i++) { const cx = 96 + i * 156 + (rng() - .5) * 60; man(cx, .95 + rng() * .11, 0, '#0e0820', cx < W * .45 ? '#ff4f94' : cx < W * .55 ? '#b9c8ff' : '#ffb75a', cx < W * .5 ? -5 : 5); } }));
  const crowd = [-1, 1].map(s => { const m = add(P(8.2, 1.76), flat(crowdT, null, { clear: true, tint: '#c8bfe8' }), s * 4.2, 1.02, -2.62 + s * .12); if (s > 0) m.scale.x = -1, m.material.side = THREE.DoubleSide; m.renderOrder = 1; return m; });
  /* 左右の壁 */
  const WH = 3.3, WD = 2.7, face = s => tex(cv(420, 512, (x, w, h) => wallTex(x, w, h, s))), wm = [0, 1].map(s => flat(face(s), null, { shade: 1 })), side = [0, 1].map(s => new THREE.ShaderMaterial({ toneMapped: false, uniforms: U({ k: { value: new THREE.Color(s ? '#6e2430' : '#41366a') } }), vertexShader: VS, fragmentShader: `varying vec2 u;varying vec3 w,nn;uniform vec3 k;${COMMON}void main(){vec3 c=k*(nn.y>.5?1.35:.72);c+=vec3(.20,.03,.12)*smoothstep(1.4,0.,w.y)*.4;${END}gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }));
  for (const s of [0, 1]) { const x = s ? EDGE : -EDGE, m = new THREE.Mesh(new THREE.BoxGeometry(2.2, WH, WD), s ? [side[1], wm[1], side[1], side[1], wm[1], side[1]] : [wm[0], side[0], side[0], side[0], wm[0], side[0]]); m.position.set(x + (s ? 1.1 : -1.1), WH / 2, -WD / 2 + .46); scene.add(m); }
  /* ぬれた路面 */
  const refl = low ? null : new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType }), uR = { value: refl?.texture || null }, uM = { value: new THREE.Matrix4() };
  const ground = new THREE.Mesh(P(60, 34), new THREE.ShaderMaterial({ toneMapped: false, uniforms: U({ r: uR, uM, E: { value: EDGE } }), defines: refl ? { REFL: 1 } : {}, vertexShader: 'varying vec3 w;varying vec4 q;uniform mat4 uM;void main(){w=(modelMatrix*vec4(position,1.)).xyz;q=uM*vec4(w,1.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `varying vec3 w;varying vec4 q;uniform sampler2D r;uniform float uTime,E;${COMMON}float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return n(p)*.52+n(p*2.03+3.1)*.27+n(p*4.1+7.7)*.14+n(p*8.3+1.3)*.07;}
float bl(float x,float c,float s){float d=(x-c)*s;return exp(-d*d);}
void main(){vec2 p=w.xz;float a=fb(p*1.3),g=n(p*46.)*.5+n(p*90.)*.5,wet=smoothstep(.40,.60,fb(p*.55+9.));vec3 c=mix(vec3(.052,.034,.105),vec3(.082,.054,.150),a);c*=.80+.40*g;
float z=step(-1.52,p.y)*step(p.y,1.9),st=step(.5,fract(p.x/1.02+.25))*z*step(abs(p.x),E-.10);st*=smoothstep(.30,.42,fb(p*5.+2.)+.16);c=mix(c,vec3(.60,.56,.70)*(.70+.30*a),st*.86); // 横断歩道。一本ぶんが一歩
c=mix(c,vec3(.72,.44,.06),step(abs(p.y+1.86),.055)*smoothstep(.34,.44,fb(p*6.)+.10));
float k=.35+.65*wet,s=p.x+(fb(p*vec2(7.,2.)+uTime*.05)-.5)*.30,f=exp((p.y+2.)*-.30);vec3 l=vec3(1.,.10,.42)*bl(s,-4.25,.95)*1.0+vec3(.06,.80,1.)*bl(s,-6.1,1.7)*.8+vec3(.50,.85,1.)*bl(s,-1.75,1.5)*.55+vec3(1.,.60,.12)*bl(s,1.0,2.2)*.7+vec3(1.,.74,.36)*bl(s,3.,.75)*.85+vec3(.55,1.,.2)*bl(s,4.95,2.4)*.4+vec3(1.,.12,.45)*bl(s,-2.75,2.6)*.55;c+=l*k*f*.30*(.6+.4*g);
#ifdef REFL
vec2 t=q.xy/q.w+(vec2(fb(p*vec2(9.,3.)),fb(p*vec2(9.,3.)+7.))-.5)*vec2(.020,.050)*(1.6-wet);vec4 m=texture2D(r,t);c=mix(c,m.rgb*vec3(.72,.70,.92)+c*.35,m.a*(.20+.44*wet));
#endif
c*=.72+.28*smoothstep(3.2,.4,abs(p.y));float d=distance(cameraPosition,w)*uFog.w;c=mix(uFog.rgb,c,exp(-d*d));${END}gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` })); ground.rotation.x = -Math.PI / 2; ground.position.z = 13.0; scene.add(ground);
  const sun = new THREE.DirectionalLight('#ffffff', 1); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3, bottom: -2.4, near: 1, far: 18 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .02; scene.add(sun, sun.target);
  const shadow = new THREE.Mesh(P(9, 7), new THREE.ShadowMaterial({ color: '#05020f', opacity: .62, toneMapped: false, fog: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, .004, .4); shadow.receiveShadow = true; scene.add(shadow);
  /* 湯気 */
  const mist = []; for (let i = 0; i < (low ? 3 : 6); i++) { const m = add(P(3.6, 2.4), new THREE.MeshBasicMaterial({ map: puffT, transparent: true, opacity: .22, depthWrite: false, color: i % 2 ? '#ff8fc0' : '#8fc8ff', fog: false, toneMapped: false }), -7 + i * 2.6, .8, -2.2 - rng() * 1.2); m.userData = { v: .08 + rng() * .1, k: 1 }; m.renderOrder = 2; mist.push(m); }
  shared.trees = []; let tt = 6, cl = 0; const mc = new THREE.PerspectiveCamera(), flip = new THREE.Matrix4().makeScale(1, -1, 1), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  return { sun, puffT, sky, mist, refl, update(dt, cam, x = 0) {
      cl += dt; sun.position.set(x - 2.2, 6.4, 3.4); sun.target.position.set(x, 0, 0); shadow.position.x = x; tt -= dt; if (tt < 0) { train.position.x -= dt * 19; if (train.position.x < -60) { train.position.x = 60; tt = 9 + rng() * 9; } } train.visible = tt < 0 && !shared.uImp.value;
      for (const [i, m] of crowd.entries()) m.position.y = 1.0 + Math.abs(Math.sin(cl * (3.1 + i * .22) + i)) * .024; for (const m of halos) { const q = m.userData, s = Math.sin(cl * 1.9 + q.f); m.material.uniforms.v.value = q.v * (.90 + .08 * s + (Math.sin(cl * 23 + q.f * 7) > .985 ? -.35 : 0)); }
      for (const m of mist) { m.position.x += m.userData.v * dt; if (m.position.x > 8) m.position.x = -8; m.visible = !shared.uImp.value; } },
    // 路面に映る二人：上下をひっくり返したカメラで、二人だけを描く
    mirror(R, only, cam) { if (!refl) return; mc.projectionMatrix.copy(cam.projectionMatrix); mc.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mc.matrixAutoUpdate = false; mc.matrixWorld.copy(flip).multiply(cam.matrixWorld); mc.matrixWorldInverse.copy(mc.matrixWorld).invert(); uM.value.copy(bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse); only(mc, refl); } };
}
