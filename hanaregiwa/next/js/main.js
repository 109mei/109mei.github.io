// 進行・カメラ・画面。決まりと動きは fight.js、相手の考えは ai.js
import * as THREE from 'three';
import { animate, stagger } from 'animejs';
import { helpHTML } from './help.js?v=1224110249';
import { infoHTML } from './info.js?v=1224110249';
import { Hand, Words, Gauge, ink, loadIcons, write, logo, wipe, setCalm } from './ui.js?v=1224110249';
import { dep, gpu } from './shared.js?v=1224110249';
import { Fighter, meet, loadBody, loadLook, shared, KEYS, K, BLADE } from './fighter.js?v=1224110249';
import { start, bout, after, resume, settled, menu, options, pose, room as spare, ready, intro, LIFE, SLOT, RULE, ATTACK, MOVES, cost, move, reaches, isTech, EDGE } from './fight.js?v=1224110249';
import { wrap, kin, pts } from './duel.js?v=1224110249';
import { finale } from './scene.js?v=1224110249';
import { ARMS as WPN } from './arms.js?v=1224110249';
import { makeStage } from './stage.js?v=1224110249';
import { FX } from './fx.js?v=1224110249';
import { Sound } from './audio.js?v=1224110249';
import { Foe, LEVELS, loadMind } from './ai.js?v=1224110249';
import { CAST, IDS, HUE, looks, crestOf } from './cast.js?v=1224110249';
import { Knives } from './knife.js?v=1224110249';
import { ACTS } from './acts.js?v=1224110249';
import { Cutin } from './cutin.js?v=1224110249';
import { lessons, dummy } from './keiko.js?v=1224110249';
import { Online } from './online.js?v=1224110249';
import { Select } from './select.js?v=1224110249';
import { canNet, newRoom, tidy } from './net.js?v=1224110249';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), Q = new URLSearchParams(location.search);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('hanaregiwa.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hanaregiwa.' + k, JSON.stringify(v)); } catch { } } };
let calm = store.get('calm', matchMedia('(prefers-reduced-motion:reduce)').matches); setCalm(calm);
const arms = () => S.who.map(w => CAST[w].arm), skin = i => looks(S.who)[i], crest = i => crestOf(S.who, i);
/* ---------- 準備 ---------- */
const low = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
const no3D = () => { $('#loading').textContent = 'このブラウザでは3Dを表示できません。別のブラウザで開くと、遊べることがあります。'; $('#start span').textContent = '遊べません'; $('#friend').hidden = true; }, make3D = o => { try { return new THREE.WebGPURenderer(o); } catch (e) { no3D(); throw e; } };
const R = make3D({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance', forceWebGL: Q.has('gl') }); try { await R.init(); } catch (e) { no3D(); throw e; } gpu.on = !!R.backend.isWebGPUBackend; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.NoToneMapping; // WebGPU で描く。使えない端末では、同じ塗りが自動で WebGL 2 になる（?gl を付けると、わざとそちらで動く）
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 120), snd = new Sound();
let W = 1, H = 1, ui = 0, F, world, fx, knives, cut, ratio = Math.min(devicePixelRatio || 1, low ? 1.6 : 2);
const back = new THREE.Scene(); // 二人の奥行きだけを先に描く場面（shared.js の dep へ）
function size() { W = innerWidth; H = innerHeight; R.setPixelRatio(ratio); R.setSize(W, H, false); const w = R.domElement.width, h = R.domElement.height; dep.setSize(w, h); shared.uScr.value.set(1 / w, 1 / h, 1, 1); }
function draw(to = null) { shared.uScr.value.z = cam.projectionMatrix.elements[5] * R.domElement.height / 2; shared.uCam.value.set(cam.near, cam.far); if (F) for (const f of F) f.flush(R); R.setRenderTarget(dep); R.render(back, cam); R.setRenderTarget(to); R.render(scene, cam); cut?.draw(cam, to); R.setRenderTarget(null); } // to=描く先（ふだんは画面。確かめる道具だけが、別の絵へ描く）
addEventListener('resize', () => { size(); if (F && S.phase === 'title') { if (sel.open) framing(); else { half = .2; shot(shots.title()); } } else if (F && playing()) measure(); });
/* ---------- 状態 ---------- */
const S = { phase: 'load', who: (w => Array.isArray(w) && w.length === 2 && w.every(x => CAST[x]) ? w : ['kuro', 'shiro'])(store.get('who', null)), st: null, pick: [null, null], buf: [null, null], won: [0, 0], pace: 1, think: 0, first: null, mode: 'solo', level: store.get('level', 0), clip: null, t: 0, press: [0, 0], pp: [0, 0], pv: [0, 0], str: 0, c: 0, foe: null, blood: store.get('blood', true), buzz: store.get('buzz', true), n: 0, turns: 0, bl: 1, blT: .2, from: null, next: null, tail: null, show: null, tech: [0, 0], alt: 1 };
const buzz = p => { if (S.clip?.again || !S.buzz) return; try { navigator.vibrate?.(p); } catch { } };
snd.setVol(store.get('sv', store.get('sound', true) ? 8 : 0)); snd.setMusic(store.get('mv', store.get('music', true) ? 7 : 0));
const poseA = [new Float64Array(KEYS.length), new Float64Array(KEYS.length)], tmp = new Float64Array(KEYS.length);
/* ---------- カメラ ---------- 見せたい幅と高さから距離を決める */
const C = { tx: 0, ty: 1.15, tz: 0, w: 1.7, h: 1.6, az: 0, el: 3, roll: 0 }, G = { ...C }, shake = { a: 0, x: 0, y: 0 }, kk = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; let half = .22, uiC = 0, uiT = 0, uiS = 0, top = 0, side_ = 0, narrow = 0, uiN = 0; // ui=下 top=上 の、札や目盛りが占める高さ。横に持ったスマホでは札を左右の端に縦に並べる：narrow=左右から同じだけ狭める幅 side_=右だけ余分に占める幅
const kick = (x, y, z = 0) => { if (calm || S.clip?.again) return; kk.vx += x; kk.vy += y; kk.vz += z; };
const shot = (o, snap) => { Object.assign(G, o); if (snap) { Object.assign(C, G); uiC = ui; uiT = top; uiS = side_; uiN = narrow; } };
function camera(dt, rdt) {
  for (let q = Math.min(rdt, .05); q > 0; q -= .008) { const h = Math.min(q, .008); for (const [p, v] of [['x', 'vx'], ['y', 'vy'], ['z', 'vz']]) { kk[v] += (-430 * kk[p] - 25 * kk[v]) * h; kk[p] += kk[v] * h; } } uiC += (ui - uiC) * (1 - 2 ** (-dt / .09)); uiT += (top - uiT) * (1 - 2 ** (-dt / .09)); uiS += (side_ - uiS) * (1 - 2 ** (-dt / .09)); uiN += (narrow - uiN) * (1 - 2 ** (-dt / .09));
  const k = 1 - 2 ** (-dt / half); for (const q in C) C[q] += (G[q] - C[q]) * k; const free = Math.max(120, H - uiC - uiT), f = (W < H * .85 ? 37 : 28) * D, asp = (W - uiS - uiN) / free, th = Math.tan(f / 2), d = Math.max(C.w / (2 * th * asp), C.h / (2 * th)) * (1 - kk.z), a = C.az * D, e = C.el * D;
  shake.a *= Math.exp(-dt * 7); const s = calm ? 0 : shake.a, n = performance.now() / 1000; cam.position.set(C.tx + Math.sin(a) * d * Math.cos(e), Math.max(.18, C.ty + Math.sin(e) * d), C.tz + Math.cos(a) * d * Math.cos(e)); cam.lookAt(C.tx, C.ty, C.tz); cam.position.x += Math.cos(a) * kk.x; cam.position.z -= Math.sin(a) * kk.x; cam.position.y += kk.y; cam.rotateZ((kk.x * -9) * D); cam.rotateZ((C.roll + s * Math.sin(n * 61) * .35) * D); cam.rotateX(s * Math.sin(n * 73 + 1) * .006); cam.rotateY(s * Math.sin(n * 57 + 2) * .006);
  if (!calm) { cam.rotateX(Math.sin(n * .7) * .0011 + Math.sin(n * 1.9) * .0004); cam.rotateY(Math.sin(n * .53 + 1) * .0013); }
  shared.uFog.value.w = clamp(.17 / d, .010, .036); cam.fov = 2 * Math.atan(th * H / free) / D; cam.aspect = W / H; cam.setViewOffset(W, H, uiS / 2, (uiC - uiT) / 2, W, H); cam.updateProjectionMatrix();
}
const a0 = V(), a1 = V(), b0 = V(), b1 = V(), portrait = () => W < H * .85, long = () => F ? Math.max(0, F[0].W.len + F[1].W.len - 1.43) : 0;
// 題名の画面で、品書きを下に重ねる並び（縦長と、幅の狭い画面）。そうでなければ、品書きは右
const stacked = () => W < H * 1.15 && H > 520;
// 組んでいれば寄り、離れていれば引く。二人の並びが傾いても、いつも真横から見る
// 足もとが画面の foot の高さに来る、見つめる先の高さ。カメラは地面より下へ行けないので、その分を足して合わせる
const aimFoot = (w, foot, el) => { const f = (W < H * .85 ? 37 : 28) * D, th = Math.tan(f / 2), d = w / (2 * th * W / H); let a = -d, b = d; for (let i = 0; i < 26; i++) { const y = (a + b) / 2, yc = Math.max(.18, y + Math.sin(el * D) * d), dh = Math.cos(el * D) * d, q = Math.atan2(yc, dh) - Math.atan2(yc - y, dh), s = H / 2 + Math.tan(q) / th * H / 2; if (s > foot) b = y; else a = y; } return (a + b) / 2; };
const shots = {
  title: () => { // 題字・品書き・名札にかぶらない所へ、二人の体がちょうど収まるように
    const dx = Math.abs(S.st.p[1][K.rx] - S.st.p[0][K.rx]) + .1, box = $('.menu').getBoundingClientRect(), pl = $('#w0').offsetHeight || 84;
    if (stacked()) { const foot = (box.top || H * .74) - pl - 20, head = $('#title h1').getBoundingClientRect().bottom + 6, w = Math.max(dx + 1.3, W * 1.84 / Math.max(84, foot - head)); return { tx: 0, ty: aimFoot(w, foot, 2), tz: 0, w, h: .5, az: 0, el: 2, roll: 0 }; }
    const L = Math.max(W * .5, (box.left || W * .68) - 14), w = Math.max((dx + 1.7) * W / L, 2.62 * W / H), v = w * H / W, foot = H - Math.max(18, H * .035) - pl - 6; return { tx: (W - L) / 2 / W * w, ty: (foot / H - .5) * v, tz: 0, w, h: .5, az: 0, el: 0, roll: 0 };
  },
};
// 格闘ゲームの画面：真横から、二人の真ん中を追う。壁より外へは寄らない
function follow(snap) {
  const a = poseA[0][K.rx], b = poseA[1][K.rx], p = portrait(), c = S.clip, d = Math.abs(b - a), big = c?.fly >= 0 && S.phase === 'exec', near = c?.win >= 0 && S.t > c.hit - .30 && S.t < c.hit + .7;
  G.w = Math.max(p ? 2.86 : 4.5, d + (p ? 1.16 : 2.5) + long() * .3) * (near && !calm ? .86 : 1); G.h = (p ? 2.12 : 2.2) + (big ? .34 : 0); G.ty = (p ? .98 : 1.02) + (big ? .14 : 0); G.tz = 0; G.az = 0; G.el = 3.4; G.roll = 0; half = near ? .10 : c?.win >= 0 || S.phase === 'end' ? .3 : .13;
  const free = Math.max(120, H - ui - top), vis = Math.max(G.w, G.h * (W - side_ - narrow) / free), lim = Math.max(0, EDGE + .42 - vis / 2); G.tx = clamp((a + b) / 2, -lim, lim); if (snap) Object.assign(C, G);
}
/* ---------- 姿勢 ---------- */
const nz = (t, s) => Math.sin(t * 7.3 + s) * .5 + Math.sin(t * 12.7 + s * 2.3) * .3 + Math.sin(t * 23.1 + s * 4.1) * .2; let clock = 0;
function idle() { // 向き合っているあいだ。止まって見える体にも、息と重心がある。体力が減ると、息が荒くなる。息の速さと揺れ方は人ごとに違う（acts_*.js の idle）
  const st = S.st;
  for (const i of [0, 1]) {
    const v = poseA[i], I = { rate: 2.1, bob: 1, sway: 1, lean: 0, blade: 1, tic: 0, ...ACTS[st.w[i]]?.idle }, down = st.fall?.[i], weak = down ? .8 : clamp((3.6 - st.life[i]) / 4, 0, .6), br = Math.sin(clock * (I.rate + weak * 2.2) + i * 1.9), bob = down ? 0 : Math.sin(clock * I.rate * 2 + i * 2.3) * I.bob, sd = side(i); if (S.tail) pose(S.tail.c, i, S.tail.t, v); else v.set(st.p[i]);
    v[K.ky] += br * (.006 + .008 * weak); v[K.kp] += nz(clock * (.8 + weak * .9), i * 5) * (1.1 * I.blade + weak * 4.2) + br * .5; v[K.kw] += nz(clock * 1.1, 31 + i) * weak * 3; if (!down) { v[K.hy] -= .030 * weak; v[K.sp] += 5 * weak; v[K.np] += 3 * weak; } v[K.kx] += .004 * Math.sin(clock * .9 + i * 2.2); v[K.hx] += .012 * bob * (calm ? .4 : 1) * I.sway;
    v[K.hy] += br * .003 - .007 * Math.abs(bob); v[K.sp] += br * (.8 + weak * 1.8); v[K.np] -= br * .5; v[K.sr] += nz(clock * .8, 4 + i) * (.5 + weak); v[K.hr] += nz(clock * .6, 9 + i) * weak * 1.2;
    if (I.lean && !down && !calm) { const l = Math.sin(clock * I.rate * .5 + i); v[K.hz] += .020 * I.lean * l; v[K.hr] += 2.2 * I.lean * l; v[K.sr] -= 1.6 * I.lean * l; } // 左右への体の振り
    if (I.tic && !down && !S.tail) { const u = (clock + i * 2.7) % I.tic / .7; if (u < 1) { const q = Math.sin(u * Math.PI); v[K.kr] += 16 * q * sd; v[K.kp] += 5 * q; v[K.nw] += 6 * q; } } // ときどき、手首を返す
  }
}
/* ---------- 集中線 ---------- */
const lines = (() => { const c = $('#lines'), x = c.getContext('2d'); let t = 0, T = 1, k = 1, px = .5, py = .5, sd = 1, live = false; return { go(p, dur = .16, pow = 1) { if (calm) return; a0.copy(p).project(cam); px = a0.x * .5 + .5; py = -a0.y * .5 + .5; t = T = dur; k = pow; }, draw(dt) { if (t <= 0) { if (live) { x.clearRect(0, 0, c.width, c.height); live = false; } return; } t -= dt; live = true; const w = c.width = Math.round(W * .6), h = c.height = Math.round(H * .6), L = Math.hypot(w, h), u = t / T; sd = Math.floor(t * 24); x.fillStyle = `rgba(255,255,255,${.55 + .35 * u})`; const n = Math.round(46 * k); for (let i = 0; i < n; i++) { const r = Math.abs(Math.sin(i * 91.7 + sd * 13.1)), a = (i + r * .8) / n * 6.283, q = L * (.30 + .24 * Math.abs(Math.sin(i * 37.3 + sd * 5.7)) + (1 - k) * .1), wd = (.004 + .013 * r) * k; x.beginPath(); x.moveTo(px * w + Math.cos(a) * q, py * h + Math.sin(a) * q); x.lineTo(px * w + Math.cos(a - wd) * L * 1.3, py * h + Math.sin(a - wd) * L * 1.3); x.lineTo(px * w + Math.cos(a + wd) * L * 1.3, py * h + Math.sin(a + wd) * L * 1.3); x.fill(); } } }; })();
/* ---------- 刀の当たった点 ---------- */
const pt = V(); function crossing() { const e = f => [V(0, .02, 0).applyMatrix4(f.sword.matrix), f.tip.clone()], [p, q] = e(F[0]), [r, s] = e(F[1]); let m = 9; for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) { a0.lerpVectors(p, q, i / 40); b0.lerpVectors(r, s, j / 40); const d = a0.distanceTo(b0); if (d < m) { m = d; pt.copy(a0).add(b0).multiplyScalar(.5); } } return pt; }
/* ---------- 時間の流れ ---------- 止め・スロー */
let stop = 0, slow = 1, slowT = 0, flow = []; const ramp = a => { if (!S.clip?.again) flow = a.map(x => x.slice()); }, timers = [], wait = ms => new Promise(r => timers.push({ t: ms / 1000, r })), until = f => new Promise(r => { const q = () => f() ? r() : wait(16).then(q); q(); });
const hold = (s, sl = 1, st = 0) => { if (S.clip?.again) return; stop = Math.max(stop, calm ? s * .5 : s); if (st) { slow = sl; slowT = st; } };
const jolt = [{ a: 0, w: 0, s: 1 }, { a: 0, w: 0, s: 1 }], shock = (i, a, w) => { const q = jolt[i], k = calm ? .3 : 1; q.a = Math.max(q.a, a * k); q.w = Math.max(q.w, w * k); }; // a=体(m) w=刀(度)
const swing = [0, 0], tech = [0, 0], breathT = [1, 2.2];
const ground = p => a1.set(p.x, .012, p.z).clone(), side = i => poseA[1 - i][K.rx] >= poseA[i][K.rx] ? 1 : -1; // side=その人が前へ出る向き（入れ替わると、逆になる）
// 二人の並びの向き（世界の中で、どちらを向いて立っているか）。人にあたる光・火花や筋の流れ・風は、いつも二人から見た向きでそろえる
const turn = { y: 0, c: 1, s: 0 }, loc = (x, y = 0, z = 0) => V(x * turn.c - z * turn.s, y, x * turn.s + z * turn.c), SUN = V(-.075, .205, -1).normalize(), KEY = shared.uKey.value.clone();
function bearing() { shared.uSun.value.copy(SUN); shared.uKey.value.copy(KEY); }
// 起きたことを、絵・音・振動にする。e={t,type,who,v,pos,x}
const pan = p => (a1.copy(p).project(cam), clamp(a1.x * .55, -.6, .6)), tq = new Float64Array(KEYS.length), tk = pts();
function gusts(c, i, t0) { // その一振りの、切先の速さの移り変わり
  const U = []; let q = null; for (let n = 0; n < 21; n++) { kin(pose(c, i, t0 - .04 + n / 60, tq), tk); const p = [0, 1, 2].map(j => tk.b[j] + tk.d[j] * (F[i].W.len + tq[K.ex])); if (q) U.push(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 60 / (c.speed || 1)); q = p; } return U; }
const at = e => e.pos ? a0.fromArray(e.pos).clone() : crossing().clone(), mid = () => crossing().clone();
// 技の大きさ。並の太刀より大きく描き、武器ごとの形を足す
const grand = (c, w, z) => (({ g: 1.3, s: 1.15, z: 1.75 })[c?.ids?.[w]] * z || z) * (calm ? .72 : 1);
const burst = (c, w, p, dir) => { const id = c?.ids?.[w]; if (calm || !isTech(id || '')) return; const o = F[w].chestPos.clone(), g = ground(p); if (id === 'z') { fx.boom(1, p, 2.1, w, .60); fx.boom(4, o, 1.9, w, .60); fx.boom(3, g, 2.2, 3, .95, true); fx.boom(2, p, 2.6, w, .60); fx.boom(5, p, 3.4, w, .34, false, side(w) * -.85); fx.petals(w, p, 40, 2.1, dir); shake.a = Math.max(shake.a, 1.4); }
  else if (id === 'g') { fx.boom(3, g, 1.7, 3, .8, true); fx.boom(1, g, 2.0, w, .55, true); fx.boom(1, p, 1.4, w, .5); fx.dust(g, dir, 5, 1.4); fx.petals(w, p, 22, 1.6, dir); shake.a = Math.max(shake.a, 1.1); }
  else { fx.boom(1, p, 1.5, w, .5); fx.boom(4, p, 1.3, w, .44); fx.boom(5, p, 2.4, w, .32, false, .1 * side(w)); shake.a = Math.max(shake.a, .9); } };
const thump = (p, w, k) => { snd.kick(k, pan(p)); fx.boom(0, p, .62 * k, 2, .22); fx.boom(1, p, 1.0 * k, w > 1 ? 3 : w, .34); fx.dust(p, 0, 3, .7); fx.streaks(p, 14, loc(w > 1 ? 0 : side(w), .25, .1), { v: 3.4 * k, sp: .6, life: .24, w: .011, len: 1.5, c: [1, .95, .8] }); shake.a = Math.max(shake.a, .7 * k); buzz([18, 14, 30]); }; // 素手や足の当たり
const FIRE = {
  swing(e, c) { const i = e.who, big = c.win === i && S.t > c.hit - .45 && S.t < c.hit; if (e.x === 't') { wait(90).then(() => fx.spin(i, F[i].sword)); swing[i] = 0; } else { swing[i] = big || e.x === 'g' ? .34 : .26; tech[i] = big ? 1 : e.v * .45; } snd.whoosh(gusts(c, i, e.t), 1 / 60, { groove: i === 1, pan: pan(F[i].tip), g: big || e.x === 'g' ? 1.25 : .9 }); if (big) { fx.petals(i, F[i].tip, 10, .7); gust = side(i) * .5; } },
  step(e) { const f = F[e.who], p = f.ankle.R.y < f.ankle.L.y ? f.ankle.R : f.ankle.L; snd.step(e.v, pan(p)); if (p.y < .3) fx.dust(p, 0, e.v > .75 ? 2 : 1, .8 * e.v); },
  cloth() { snd.cloth(1); },
  charge(e) { const i = e.who, p = F[i].chestPos.clone(); snd.sting('glint', .5); fx.boom(4, p, 1.3, i, .55); fx.boom(1, ground(p), 1.3, i, .5, true); fx.streaks(ground(p), 12, loc(0, 1, 0), { v: 2.8, sp: .4, life: .4, w: .010, len: 2.2, j: .3, c: HUE[skin(i)].glow }); glint(i); }, // 剛撃・超必殺の振りかぶり：武器と足もとが光る
  jump(e) { const i = e.who, p = F[i].chestPos.clone(); snd.dodge(pan(p)); snd.step(1, pan(p)); fx.dust(ground(p), loc(-side(i) * .5), 4, 1.1); fx.boom(1, ground(p), .9, 4, .4, true); fx.streaks(ground(p), 9, loc(0, 1, 0), { v: 2.6, sp: .3, life: .3, w: .008, len: 2, j: .25, c: HUE[skin(i)].glow }); },
  land(e) { const i = e.who, p = F[i].chestPos.clone(); snd.step(1.2, pan(p)); fx.dust(ground(p), 0, 4, 1); kick(0, -.5, .2); shake.a = Math.max(shake.a, .35); },
  wall(e) { const i = e.who, p = V().fromArray(e.pos), b = e.big ? 1 : 0; snd.bang(b ? 1 : .5, pan(p), p.x > 0); fx.boom(1, p, .9 + b * 1.1, 3, .36 + b * .2); fx.dust(p, loc(side(i) * .6), 5 + b * 5, 1 + b * .6); fx.sparks(p, 12 + b * 26, .5 + b * .5, loc(side(i) * .5, .2, 0)); shake.a = Math.max(shake.a, .7 + b * .8); kick(-side(i) * (.6 + b * 1.6), 0, .4 + b * .6); buzz(b ? [60, 20, 40] : 26); if (b) { snd.smash(pan(p)); fx.boom(0, p, .9, 2, .24); fx.boom(2, p, 1.8, i ? 0 : 1, .5); fx.boom(3, ground(p), 1.3, 3, .8, true); hold(.09, .4, .16); lines.go(p, .2, .9); } }, // 壁に当たる。big=端まで飛ばされて、叩きつけられた
  fly(e) { const i = e.who, p = F[i].chestPos.clone(); snd.whoosh([10, 26, 34, 30, 22, 14, 8], 1 / 60, { pan: pan(p), g: 1.2 }); fx.streaks(p, 18, loc(-side(i), .05, 0), { v: 5.5, sp: .25, life: .4, w: .012, len: 3, j: .4, c: [1, .97, .92] }); fx.dust(ground(p), loc(-side(i) * .8), 6, 1.3); gust = -side(i) * 2; }, // 端まで飛ばされる
  armor(e) { const i = e.who, p = at(e); snd.clash(.6, pan(p)); fx.sparks(p, 26, .8, loc(-side(i) * .5, .3, 0)); fx.boom(4, F[i].chestPos.clone(), 1.3, i, .3); fx.boom(1, p, .7, i, .26); shake.a = Math.max(shake.a, .4); buzz(16); shock(i, .004, 1.6); }, // 剛撃は、打たれても止まらない
  kick(e) { const i = e.who, p = V().fromArray(e.pos); thump(p, i, 1.1); fx.boom(2, p, 1.3, i, .42); hold(.12, .32, .20); lines.go(p, .2, .9); }, // 蹴りが、構えを崩した
  gain(e) { const i = e.who, p = F[i].chestPos.clone(); snd.gauge(S.clip?.sp?.[i] || 1); fx.boom(4, p, 1.0, i, .4); fx.streaks(ground(p), 8, loc(0, 1, 0), { v: 2.2, sp: .3, life: .45, w: .008, len: 2, j: .28, c: [1, .45, .85] }); tally(S.clip, 1); }, // 必殺ゲージがたまった
  fade(e) { const i = e.who; F[i].ghost.go(F[i]); snd.dodge(pan(F[i].chestPos)); gust = side(i) * .7; },
  clash(e, c) { const p = at(e); if (e.foot) { thump(p, 2, .9); shock(0, .009, 2); shock(1, .009, 2); return; } snd.clash(e.v, pan(p)); snd.parry(.6, pan(p)); buzz(24); fx.sparks(p, 60, 1.1); fx.boom(0, p, .66, 2, .28); fx.boom(1, p, .95, 3, .38); fx.boom(2, p, .9, 2, .36); fx.boom(1, ground(p), .8, 4, .42, true); shake.a = 1; kick(0, -.3, .8); shock(0, .009, 3.8); shock(1, .009, 3.8); hold(.12, .45, .12); lines.go(p, .18, .8); },
  parry(e) { const p = at(e), w = e.who, k = e.v; if (e.foot) { thump(p, w, .8); hold(.10, .3, .2); return; } snd.parry(k, pan(p)); buzz([12, 22, 26, 30, 14]); fx.sparks(p, Math.round(80 * k), .6 + .75 * k, loc(w ? .3 : -.3, 0, .25)); fx.boom(0, p, .70 * k, 2, .30); fx.boom(1, p, 1.25 * k, w, .50); fx.boom(2, p, 1.6 * k, w, .46); fx.petals(w, p, 16, 1.1); impact('parry', w); lines.go(p, .24, 1); fx.streaks(p, 16, loc(side(w) * .7, 1, .1), { v: 4.4 * k, sp: .35, life: .3, w: .010, len: 1.6, c: [1, .95, .84] }); shake.a = 1.2 * k; kick(side(w) * .5, 1.1 * k, .9 * k); shock(1 - w, .012 * k, 5 * k); shock(w, .003, 2.6 * k); hold(.13 * k, .30, .26 * k); },
  miss(e) { const i = e.who; snd.cloth(1.5); gust = side(i) * 1.1; fx.streaks(F[i].chestPos, 10, loc(side(i), 0, .1), { v: 2.4, sp: .25, life: .34, w: .006, len: 2.6, j: .3, c: [1, .97, .92, .7] }); },
  cut(e, c) {
    const w = e.who, l = 1 - w, vf = F[l], m = c.m[w]; if (e.foot) thump(V().fromArray(e.pos), w, 1.4); const stab = m.kind === 'thrust', heavy = m.heavy, dir = loc(side(w)), p = vf.chestPos.clone().addScaledVector(dir, -.12), flat = !!m.flat, way = stab ? 't' : flat ? 'f' : m.rise ? 'r' : 'd'; p.y = clamp(e.pos[1] - (flat ? .02 : 0), .85, 1.45);
    if (!e.foot) fx.cut(p, V(dir.x * .55, .45, .35), cam, way, w, grand(c, w, 1.12)); burst(c, w, p, dir); fx.petals(w, p, 44, 1.5, dir); fx.boom(1, ground(p), 1.7, 4, .6, true); if (!e.foot) snd.cut(stab, pan(p)); buzz([30, 30, 70, 20, 24]); shake.a = .9; kick(side(w) * (flat ? 2.2 : 1.5), flat ? 0 : -1.2, 1.3); gust = side(w) * 2.2; hold(.17, .22, .34); impact('cut', w); lines.go(p, .30, 1.1); glint(w); vf.hit = 1; if (!calm) ramp([[heavy ? .30 : .22, .10], [.30, .24], [.25, .55]]); if (heavy) { fx.boom(2, ground(p), 2.0, 4, .5, true); fx.dust(ground(p), dir.clone().multiplyScalar(.5), 5, 1.4); kick(0, -2.2, .6); snd.drop(1, .86); } swing[w] = .2; shock(l, .015, 3); shock(w, .002, 1);
    if (S.blood && !e.foot) { const q = V().fromArray(e.pos).applyMatrix4(new THREE.Matrix4().copy(vf.B.chest).invert()), an = stab ? null : flat ? 0 : (m.rise ? -1 : 1) * 57 * D * (m.s || 1); vf.u.uCut.value.set(stab ? 0 : Math.sin(an) * .55, clamp(q.y + 1.2, 1.02, 1.36), clamp(q.z, -.08, .08), stab ? 0 : Math.cos(an)); }
  },
  graze(e, c) { // 当たった：止めは短く、次へつなぐ。大きな傷ほど、大きく揺れる
    const w = e.who, l = 1 - w, n = e.n, vf = F[l], dir = loc(side(w)), p = V().fromArray(e.pos), k = .55 + .13 * n; if (e.foot) { thump(p, w, 1); vf.hit = 0; gauges[l].life(e.left); shock(l, .012, 3); hold(.08, .35, .16); kick(side(w) * 1.1, 0, .6); gust = side(w); return; } fx.cut(p, V(dir.x * .55, .45, .35), cam, e.stab ? 't' : e.flat ? 'f' : e.rise ? 'r' : 'd', w, grand(c, w, .58 + .11 * n)); burst(c, w, p, dir); fx.boom(0, p, .34 + .10 * n, w, .22); fx.petals(l, p, 10 + 6 * n, 1.1, dir); fx.boom(1, ground(p), .8 + .2 * n, 4, .4, true); snd.graze(k, e.stab, pan(p)); buzz([24, 20, 20 + 16 * n]); shake.a = .4 + .2 * n; kick(side(w) * (.6 + .35 * n), e.flat ? 0 : -.4 * n, .5 + .1 * n); gust = side(w) * 1.2; hold(.06 + .025 * n, .32, .14 + .04 * n); lines.go(p, .16, .35 + .2 * n); shock(l, .012, 3); vf.hit = 0; gauges[l].life(e.left); if (n > 2) impact('cut', w);
    if (S.blood) vf.u.uBlood.value = Math.min(.30, vf.u.uBlood.value + .05 * n);
  },
  counter(e) { const i = e.who, f = F[i]; snd.hush(); snd.whoosh([4, 14, 26, 34, 30, 18, 6], 1 / 60, { pan: pan(f.tip), g: .7 }); glint(i); fx.boom(4, f.chestPos.clone(), 1.5, i, .4); fx.streaks(f.tip, 12, loc(side(i), .1, .1), { v: 2.6, sp: .4, life: .34, w: .007, len: 2.2, c: HUE[skin(i)].glow }); if (!calm) ramp([[.05, .5], [.14, .16], [.12, .6]]); kick(side(i) * .3, .1, .9); buzz([10, 30, 20]); }, // 返す刃：一瞬、時が延びる
  evade(e) { const i = e.who; F[i].ghost.go(F[i]); snd.near(pan(F[i].chestPos)); if (!calm) ramp([[.12, .18], [.14, .5]]); kick(-side(i) * .4, 0, .5); buzz(14); },
  clank(e) { const p = F[e.who].tip; snd.clank(e.v, pan(p)); if (e.v > .3) { fx.dust(ground(p), 0, 1, .5); fx.sparks(ground(p), 5, .25); } }, // 手を離れた武器が、地面で跳ねる
  kneel(e) { const v = F[e.who].chestPos; snd.kneel(pan(v)); fx.dust(ground(v), 0, 3, 1); kick(0, -.2); },
  fall(e) { const v = F[e.who].chestPos; snd.fall(pan(v)); fx.dust(ground(v), 0, 7, 1.5); fx.boom(1, ground(v), 1.35, 4, .7, true); shake.a = .4; kick(0, -.8); },
};
// 起きたことの短い言葉。顔・武器・当たった所を隠さないよう、その人の頭の上に出す
FIRE.word = e => { if (S.clip?.again) return; const p = e.at === 2 ? a0.addVectors(F[0].headPos, F[1].headPos).multiplyScalar(.5) : a0.copy(F[e.at].headPos); p.y += .30; p.project(cam); words.pop((p.x * .5 + .5) * W, clamp((-p.y * .5 + .5) * H, (top || 60) + 30, H - (ui || 90) - 30), e.text, e.who < 2 ? e.who : 2, e.n, e.sub); };
// 剛撃：体ごと打ち砕く
FIRE.again = (e, c) => { const w = e.who, p = V().fromArray(e.pos), dir = loc(side(w)); fx.cut(p, V(dir.x * .55, .45, .35), cam, e.stab ? 't' : e.flat || e.rise ? 'd' : 'r', w, grand(c, w, .62)); fx.boom(0, p, .42, w, .22); fx.petals(w, p, 10, 1, dir); snd.graze(.55, e.stab, pan(p)); buzz(20); shake.a = Math.max(shake.a, .4); kick(side(w) * .5, .5, .4); shock(1 - w, .008, 3); hold(.05, .36, .10); }; // 双剣の二太刀目：一太刀目と、ばつ印に重なる
FIRE.smash = e => { const i = e.who, p = F[1 - i].chestPos.clone(); snd.smash(pan(p)); buzz([50, 20, 90]); fx.cut(p, V(side(i) * .55, .45, .35), cam, S.clip?.m?.[i]?.flat ? 'f' : 'd', i, grand(S.clip, i, .95)); fx.boom(0, p, 1.15, i, .34); fx.boom(1, p, 1.7, 3, .56); fx.boom(1, p, 1.1, i, .44); fx.boom(2, p, 2.2, i, .52); fx.boom(3, ground(p), 1.9, 3, .95, true); fx.boom(1, ground(p), 2.1, 4, .6, true); fx.dust(ground(p), loc(side(i) * .7), 7, 1.6); fx.petals(i, p, 26, 1.4); fx.streaks(p, 22, loc(side(i), .15, .1), { v: 5, sp: .4, life: .32, w: .012, len: 2.2, c: [1, .9, .7] }); shake.a = 1.5; kick(side(i) * 2.0, .3, 1.2); shock(1 - i, .02, 5); hold(.16, .30, .24); lines.go(p, .3, 1.2); impact('parry', i); };
// 投げナイフ：手を離れて、相手へ飛ぶ
FIRE.toss = (e, c) => { const i = e.who, p = V().fromArray(e.from); snd.whoosh([8, 24, 34, 26, 10], 1 / 60, { pan: pan(p), g: .8 }); fx.streaks(p, 8, loc(side(i), .02, 0), { v: 4.2, sp: .16, life: .2, w: .008, len: 2.4, c: HUE[skin(i)].glow });
  if (e.x) { swing[i] = e.t2 - e.t + .04; tech[i] = .5; knives.send(F[i], e, (k, q) => { if (k === 'back') snd.whoosh([10, 20, 26, 22, 14, 8], 1 / 60, { pan: pan(q), g: .6 }); else { snd.clank(.5, pan(q)); fx.streaks(q, 6, loc(-side(i), .1, 0), { v: 1.8, sp: .5, life: .2, w: .008, len: 1.6, c: HUE[skin(i)].glow }); } }); return; } // 斧と輪：飛んで、手もとへ戻る
  knives.go(e, HUE[skin(i)], (k, q) => { snd.clank(.8, pan(q)); fx.sparks(q, 8, .4, loc(-side(i) * .6, .2, 0)); }); };
// 地面に叩きつけられた
FIRE.slam = e => { const i = e.who, p = F[i].chestPos.clone(), g = ground(p); snd.smash(pan(p)); snd.fall(pan(p)); buzz([50, 20, 80]); fx.boom(0, g, .9, 2, .24); fx.boom(3, g, 1.8, 3, .9, true); fx.boom(1, g, 2.0, 4, .55, true); fx.dust(g, 0, 9, 1.7); fx.sparks(g, 18, .7, loc(0, .6, 0)); shake.a = Math.max(shake.a, 1.3); kick(0, -2.0, .7); hold(.11, .32, .18); lines.go(p, .24, 1); };
// 崩れた：次の一太刀を待つ
FIRE.broke = e => { const i = e.who, p = F[i].chestPos.clone(); snd.drop(.9, .80); buzz([16, 40, 60]); fx.boom(2, p, 1.1, 3, .5); fx.boom(1, ground(p), 1.2, 4, .5, true); fx.dust(ground(p), 0, 4, 1.1); breathT[i] = .02; };
// 追い込まれた：体から気が立ちのぼり、超必殺の札が灯る
const aura = [0, 0]; FIRE.brink = e => { const i = e.who, p = F[i].chestPos.clone(); snd.sting('brink', .95); buzz([20, 60, 20, 60, 30, 50, 90]); fx.boom(4, p, 1.8, i, .8); fx.boom(1, ground(p), 1.8, i, .8, true); fx.boom(2, p, 1.6, i, .6); fx.petals(i, p, 30, 1.2); fx.streaks(p, 26, loc(0, 1, 0), { v: 3.4, sp: .5, life: .6, w: .012, len: 2.6, j: .3, c: HUE[skin(i)].glow }); };
const techName = (i, m) => CAST[S.who[i]].tech[m];
// 言葉：who=した人（2は両方） at=言葉を出す所 n=奪った命
function talk(r) {
  const L = [], put = (t, who, text, at = who, n = 0, sub = '') => L.push({ t, type: 'word', who, text, at, n, sub }), I = r.ids;
  for (const e of r.ev) { const i = e.who, j = 1 - i;
    if (e.type === 'parry') { if (I[i] !== 's') put(e.t, i, '弾いた'); }
    else if (e.type === 'broke') put(e.t + .04, j, '崩れた！', i);
    else if (e.type === 'clash') put(e.t, 2, 'ぶつかり合い');
    else if (e.type === 'evade') put(e.t, i, 'かわした');
    else if (e.type === 'miss') put(e.t, i, '空振り');
    else if (e.type === 'graze' || e.type === 'cut') put(e.t + .02, i, '−' + (e.n ?? r.dmg[j]), j, 1, I[i] === 's' ? 'カウンター' : ''); }
  r.ev.push(...L); r.ev.sort((a, b) => a.t - b.t);
}
const tally = (r, gauge) => { const q = S.show; if (!q || !r || r.told) return; for (const i of [0, 1]) { q.fall[i] = r.fall[i]; if (gauge) q.sp[i] = r.sp[i]; } }; // 画面の上の表示を、起きた時に合わせて変える
const fire = e => { FIRE[e.type]?.(e, S.clip); if (S.clip?.ids && !S.clip.again && e.type === 'broke') tally(S.clip); };
const lagV = V(); let gust = 0, moteT = 0, forceT = 0;
// 曲の熱さ：命が散るほど、追い込まれるほど、一本ずつ取り合うほど高まる。長く考えている間は、少し静まる
let still_ = 0; const heatUp = dt => { const b = snd.band; if (!b || !S.st) return; still_ = S.phase === 'pick' ? still_ + dt : 0; const l = S.st.life, lost = LIFE * 2 - Math.max(0, l[0]) - Math.max(0, l[1]), h = S.ke ? .16 : clamp(.30 + .045 * lost + (gauges[0].ou || gauges[1].ou ? .34 : 0) + (S.won[0] && S.won[1] ? .22 : S.won[0] || S.won[1] ? .05 : 0) - .20 * clamp((still_ - 7) / 8, 0, 1), .14, 1); b.heat += (h - b.heat) * Math.min(1, dt * (h > b.heat ? 2.4 : .8)); };
// 衝撃の一枚絵：白地に墨の影 → 墨地に技の色の影。1秒に何度も光らないよう、当たり1回につき1組だけ
const INK = [.050, .026, .062], PAPER = [1, .97, .91]; let seq = [];
const impact = (kind, w) => { if (!calm && !S.clip?.again) seq = kind === 'cut' ? [[.065, INK, PAPER], [.075, HUE[skin(w)].glow, INK]] : [[.055, INK, PAPER]]; };
const glint = i => { for (const b of [F[i].sword, F[i].off]) if (b) b.userData.glint.value = 0; };
function frame(dt) {
  const rdt = dt; if (stop > 0) { stop -= dt; dt = 0; } let g = dt; lines.draw(rdt); cut?.update(rdt); if (flow.length) { g *= flow[0][1]; if ((flow[0][0] -= dt) <= 0) flow.shift(); } else if (slowT > 0) { slowT -= dt; g *= slow; } // flow=[長さ, 速さ] を順に
  clock += g; shared.uTime.value += dt * .9 + g * .1; shared.uBoil.value = Math.floor(clock * 12); gust *= 2 ** (-g / .38); { const w = calm ? 0 : gust * .16; shared.uWind.value.set(w, 0, .05); }
  if (S.clip) {
    const p0 = S.t, c = S.clip; S.t += g * (c.again ? tempo(S.t - c.hit) : c.speed ?? 1); if (S.phase === 'end' && c.loop >= 0 && !calm && S.t >= (c.loop ? c.hit + 2.2 : c.end - .1)) { again(c); return; } if (c.job && c.job.step(S.t > c.job.need - .15 ? 1e9 : 28)) c.job = null; // 倒れる体の計算は、斬るまでの間に少しずつ進めておく
    if (c.win >= 0 && !c.again && !c.pre && S.t >= c.hit - .36) { c.pre = true; if (c.win < 2) glint(c.win); snd.hush(); if (c.win < 2 && !c.shown && !c.again && !calm) { cut.go(c.win, { T: .34, half: .25, y: portrait() ? .30 : .26, zoom: 1.42, tilt: .13, x: portrait() ? -.12 : -.26 }); ramp([[.36, .03], [.12, .5]]); } else hold(.05, .5, .11); }
    for (const e of c.ev) if (e.t > p0 && e.t <= S.t) fire(e);
    for (const i of [0, 1]) pose(c, i, S.t, poseA[i]);
    if (playing()) flowStep(g, rdt);
  } else if (S.phase !== 'title') {
    if (S.tail) { const q = S.tail, p0 = q.t; q.t += g; for (const e of q.c.ev) if (e.t > p0 && e.t <= q.t) FIRE[e.type]?.(e, q.c); if (q.t >= q.c.end - .01) S.tail = null; }
    flowStep(g, rdt); if (S.clip) { for (const i of [0, 1]) pose(S.clip, i, S.t, poseA[i]); } else idle(g);
  }
  if (S.st && S.phase !== 'title') { const c = S.clip, q = S.phase === 'exec' && S.show || S.st; for (const i of [0, 1]) { const was = gauges[i].ou; gauges[i].set(q.fall?.[i] && !(c?.win >= 0), q.sp?.[i] ?? 0, brink(i)); if (gauges[i].ou && !was) { const id = S.n; wait(S.phase === 'exec' ? 430 : 0).then(() => { if (gauges[i].ou && S.phase !== 'title') FIRE.brink({ who: i }); }); } if (gauges[i].ou && !calm && (aura[i] -= g) < 0) { aura[i] = .05; const f = F[i], p = f.chestPos.clone(); p.x += (Math.random() - .5) * .62; p.y += -.95 + Math.random() * 1.1; p.z += (Math.random() - .5) * .5; fx.streaks(p, 1, loc(0, 1, 0), { v: 1.3, sp: .14, life: .62, w: .010, len: 2.4, j: .05, c: HUE[skin(i)].glow }); if (Math.random() < .16) fx.petals(i, p, 1, .5); } } }
  { const c = S.clip, k = c?.win >= 0 ? (S.t < c.hit ? .75 : .1) : S.phase === 'pick' ? .16 + .5 * (!!S.st.fall?.[0] || !!S.st.fall?.[1]) : S.phase === 'exec' ? .22 : 0; snd.tickle(rdt, gust, k, !!flow.length && flow[0][1] < .5); heatUp(rdt); }
  if (S.phase === 'title') { if (F) placePlates(); idle(g); }
  for (const i of [0, 1]) { const q = jolt[i]; if (q.a > .0005 || q.w > .05) { q.s = -q.s; const v = poseA[i]; v[K.hx] += q.s * q.a; v[K.kx] += q.s * q.a * 1.4; v[K.kp] += q.s * q.w; v[K.kt] -= q.s * q.w * .6; v[K.np] -= q.s * q.a * 160; q.a *= 2 ** (-rdt / .050); q.w *= 2 ** (-rdt / .070); } }
  if (S.bl < 1) { S.bl = Math.min(1, S.bl + g / S.blT); const k = S.bl * S.bl * (3 - 2 * S.bl); for (const i of [0, 1]) { const a = S.from[i], w = Math.round((poseA[i][K.ry] - a[K.ry]) / 360) * 360; if (w) for (const j of [K.ry, K.fLw, K.fRw]) a[j] += w; /* 近い回りでつなぐ */ } for (const i of [0, 1]) for (let j = 0; j < tmp.length; j++) poseA[i][j] = S.from[i][j] + (poseA[i][j] - S.from[i][j]) * k; } // 前の姿勢からなめらかにつなぐ
  for (const i of [0, 1]) { const f = F[i]; f.pose(poseA[i], g > 0 ? g : 0); f.ghost.update(S.phase === 'pick' ? Math.max(g, rdt * .8) : g); if (swing[i] > 0) swing[i] -= g; if (g > 0) { const on = swing[i] > 0 ? Math.min(1, swing[i] / .06) : 0; fx.trail(i, on, f.base, f.tip, tech[i]); if (f.off) fx.trail(i + 2, on, f.base2, f.tip2, tech[i]); } if (f.hit) { const u = f.u.uBlood; u.value = Math.min(S.blood ? 1 : 0, u.value + g * 1.6); }
    breathT[i] -= g; if (breathT[i] < 0 && !f.hit) { breathT[i] = S.phase === 'title' ? 3 : 1.7 + Math.random() * 1.1; const d = lagV.set(1, 0, 0).transformDirection(f.B.head); fx.breath(f.headPos, d); } }
  { const c = S.clip, on = c?.win >= 0 && S.t > c.hit - .30 && S.t < c.hit + .16 ? (calm ? .4 : 1) : 0, d = shared.uDim; d.value += (on - d.value) * (1 - 2 ** (-rdt / (on ? .035 : .16))); if (d.value < .004) d.value = 0; for (const t of shared.trees) t.material.color.setScalar(1 - .78 * d.value); for (const t of world.mist) t.material.opacity = .26 * (1 - d.value) * t.userData.k; }
  if (S.phase !== 'title' && G.auto) follow(); camera(dt, rdt); fx.update(g, cam); knives.update(g, cam); { const a = F[0].chestPos, b = F[1].chestPos; world.update(dt, cam, (a.x + b.x) / 2); } for (const i of [0, 1]) { const q = F[i].sword.userData.glint; if (q.value >= 0) { q.value += dt * 2.6; if (q.value > 1.15) q.value = -1; } }
  { if (seq.length && (seq[0][0] -= rdt) <= 0) seq.shift(); const q = seq[0], on = q ? 1 : 0; if (q) { shared.uInk.value.setRGB(...q[1]); shared.uBg.value.setRGB(...q[2]); } shared.uImp.value = on; for (const t of shared.trees) t.visible = !on; for (const t of world.mist) t.visible = !on && t.userData.k > .01; }
  for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt || .008) <= 0) { const r = timers.splice(i, 1)[0].r; r(); }
}
/* ---------- 画面 ---------- */
const deck = new Hand($('#hand')), gauges = [new Gauge($('#g0')), new Gauge($('#g1'))], words = new Words($('#tags'));
// 札の左上に出す、決まると起きること。[種類, 数]：life=減らす体力 fall=相手が崩れる ga=必殺ゲージがたまる
const EFF = { h: ['fall', 1], x: ['ga', 1], b: ['ga', 1], _: ['', 0] };
const effect = (m, i) => { if (EFF[m]) return EFF[m]; const st = S.st, q = move(st.w[i], m); if (st.fall?.[1 - i] && m !== 's') return ['life', Math.min(RULE.downMax, Math.max(1, q.d) + (q.k === 'body' || q.k === 'grab' ? 0 : 1))]; return q.fall && q.d < 2 ? ['fall', 1] : ['life', q.d + (q.d && m !== 's' && spare(st, 1 - i) <= 0 ? RULE.wall : 0)]; };
const NAME = { k: '斬る', t: '突く', f: '崩す', h: '弾く', x: 'かわす', b: '下がる', g: '剛撃', s: 'カウンター', z: '超必殺', _: 'こらえる' };
const named = (m, i) => { const k = move(arms()[i], m)?.k; return m === 't' && k === 'shot' ? '投げる' : m === 'f' && k === 'grab' ? 'つかむ' : NAME[m]; };
const hand = i => menu(S.st, i).map(o => ({ ...o, ic: o.m, name: named(o.m, i), ef: effect(o.m, i) })), slotOf = (st, i, s) => menu(st, i).find(o => o.s === s && o.ok)?.m;
const say = t => { $('#say').textContent = t; }; // 読み上げ用。画面には出さない
const show = (id, on = true) => { const e = $(id); e.hidden = !on; }, playing = () => S.phase === 'pick' || S.phase === 'exec', measure = () => { const h = $('#hand'), on = playing(), wide = H <= 520 && !portrait(), v = document.documentElement.style, g = on ? Math.round($('#g0').getBoundingClientRect().bottom) : 0; v.setProperty('--ht', g + 'px'); v.setProperty('--hh', (wide ? 0 : h.offsetHeight) + 'px'); top = on ? g - (portrait() ? 4 : 12) : 0; if (S.ke) { const e = $('#ke'); if (portrait() || H > 520) top = e.offsetTop + e.offsetHeight * (portrait() ? .72 : 1); } ui = on && !wide ? h.offsetHeight - 12 : 0; { const l = on && wide ? h.querySelector('.def')?.getBoundingClientRect().right + 8 : 0, q = on && wide ? W - h.querySelector('.tec')?.getBoundingClientRect().left + 8 : 0; narrow = Math.round(2 * l) || 0; side_ = Math.round(q - l) || 0; } }; // 上=ゲージ 下=手札 横に持ったスマホでは、左右の札のあいだへ寄せる
// 場面：open=相手が崩れた down=自分が崩れた
const scene_ = i => S.st.fall?.[i] ? ready(S.st, i) ? '' : 'down' : S.st.fall?.[1 - i] ? 'open' : '';
// 追い込まれて、超必殺を出せるか。傷が見えてから灯り、出した瞬間に消える
const brink = i => { const c = S.clip; if (S.phase === 'title' || !S.st || c?.win >= 0) return false; const used = S.st.og?.[i] || S.phase !== 'pick' && c?.ids?.[i] === 'z'; return !used && gauges[i].n <= RULE.last && gauges[i].n > 0; };
const sync = () => { deck.sync(hand(0), S.st.sp?.[0] || 0, scene_(0)); for (const i of [0, 1]) gauges[i].wall(S.phase !== 'title' && spare(S.st, i) <= 0); };
const sideName = i => i ? S.mode === 'net' ? '友達' : CAST[S.who[1]].name : 'あなた';
function hud(first) { for (const i of [0, 1]) if (first) gauges[i].begin(sideName(i), crest(i), LIFE, S.won[i]); else gauges[i].won(S.won[i]); }
// その人だけの技：出した瞬間に、顔の帯と技の名が割り込む。二人同時なら、上と下に分かれる
function skillCut(sp, r) {
  const big = sp.some(i => r.ids[i] === 'z'); r.shown = true; snd.hush(); snd.swish(1.2); if (big) { snd.sting('ougi', 1); snd.voices('ooh', .5, .1); } else { snd.sting('glint', .8); snd.drop(1, 1.1); } buzz(big ? [30, 30, 80, 20, 40] : [20, 30, 40]); const two = sp.length > 1, T = calm ? .30 : big ? 1.02 : .50; for (const [k, i] of sp.entries()) { const y = two ? (k ? -.16 : .52) : portrait() ? .34 : .10, id = r.ids[i]; cut.go(i, { T, half: two ? .26 : (portrait() ? .27 : .38) * (big ? 1.25 : 1), y, zoom: two ? 1.3 : (portrait() ? 1.3 : 1.42) * (big ? 1.14 : 1), x: portrait() ? -.30 : -.42, slot: k }); nameCut(k, i, techName(i, id), y, T, NAME[id]); if (big) fx.petals(i, F[i].chestPos, 34, 1.5); }
  ramp([[T + .05, .03], [.22, .35], [.2, .7]]); wait(T * 1000).then(() => { snd.slash(); kick(0, 0, .9); });
}
function nameCut(k, i, text, y, T, sub) { const e = $('#cn' + k); e.hidden = false; e.className = 'cn c' + i; e.dataset.c = crest(i); e.style.top = `${50 - y * 50}%`; e.innerHTML = [...text].map(c => `<span>${c}</span>`).join('') + (sub ? `<small>${sub}</small>` : ''); e.setAttribute('aria-label', text); if (calm) { wait(T * 1000 + 250).then(() => { e.hidden = true; }); return; } animate(e.children, { opacity: [0, 1], scale: [2.3, 1], translateX: [i ? -70 : 70, 0], delay: stagger(55, { start: 90 }), duration: 200, ease: 'outExpo' }); animate(e, { opacity: [1, 0], translateX: [0, i ? 90 : -90], delay: T * 1000, duration: 220, ease: 'inQuad' }).then(() => { e.hidden = true; e.style.opacity = 1; e.style.transform = ''; }); }
/* ---------- 戦いの流れ ---------- 二人が同時に一手ずつ出す。決まると、続きの動きを見ながら次の手を選べる。動いている途中に押した手は、ためておいて続けて出る。選ぶ時間に限りはない */
// いまの一合が決まった：次の手を選べる
function open() {
  const r = S.clip; S.last = r; S.tail = r && S.t < r.end - .02 ? { c: r, t: S.t } : null; S.clip = null; S.st = r ? r.next : S.st; S.phase = 'pick'; S.show = null; S.pick = [null, null]; S.settled = !S.tail; sync(); deck.mark(null);
  say(S.st.fall[0] ? 'あなたは崩れた。' : S.st.fall[1] ? '相手が崩れた。' : '');
  if (S.mode === 'net') { gauges[1].ket(false); net.turn(); } else plan(); if (S.ke) { ke.after(r); return; }
  if (S.st.fall[0]) { S.buf = [null, null]; opening(); return; }
  const [a] = S.buf; S.buf = [null, null]; if (a !== null) press(0, a);
}
// 自分が崩れた：何もできない。相手の一太刀を待つ（追い込まれていれば、超必殺だけは出せる）
function opening() {
  const id = S.n; if (ready(S.st, 0)) return; if (S.mode === 'net') { wait(260).then(() => { if (S.n === id && S.phase === 'pick' && !S.pick[0]) { S.pick[0] = '_'; net.pick('_', S.tail ? (S.tail.t - S.last.to) * 1000 : 99999); } }); return; }
  wait(460).then(() => { if (S.n !== id || S.phase !== 'pick' || S.pick[0]) return; S.pick = ['_', S.plan]; run(now(), S.pick); });
}
// 相手が次の手を決める（こちらが選ぶ前に、もう決まっている）
const plan = () => { if (S.foe) S.plan = S.foe.pick(S.st); };
// i=0 自分（左） 1=相手 s=札の番号
function press(i, s) {
  if (i || S.skip || S.ke?.busy) return; if (S.phase === 'exec' && S.ke) return; if (S.phase === 'exec') { S.buf[i] = s; deck.mark(s, 'next'); buzz(8); snd.tick(.62); return; }
  const was = S.pick[i]; if (S.phase !== 'pick' || was && !(S.mode === 'net' && net.free)) return; /* 友達との対戦では、相手が選び終わるまで、何度でも選びなおせる */ const st = now(); if (st.fall?.[i] && !ready(st, i)) return; const m = slotOf(st, i, s); if (!m) { deny(st, i, s); return; } if (m === was) return; snd.start(); buzz(14); S.pick[i] = m; deck.mark(s, 'sel'); if (S.mode === 'net') { gauges[1].muse(true); net.pick(m, S.tail ? (S.tail.t - S.last.to) * 1000 : 99999); if (!was) again_(); return; }
  S.pick[1] = S.plan; run(st, S.pick);
}
// 出せない手を押した：わけを、その札の上にひとこと
const WHY = { none: '必殺ゲージが足りない。', calm: `必殺ゲージが${RULE.zcost}つたまるか、体力が${RULE.last}以下になると出せる。`, wall: '壁を背にしていて、下がれない。', far: '離れすぎて、もう下がれない。', back: '背中を取られているので、出せない。', down: '崩れて、動けない。' };
function deny(st, i, s) { if (!S.pick[i]) deck.mark(null); deck.no(s); snd.tick(.62); peek(s); const n = ++denyN; wait(2.4e3).then(() => { if (n === denyN && !held?.open) peek(null); }); } let denyN = 0;
/* ---- 札の詳しい説明 ---- 長押し（マウスは、かざすだけ）で出る。出せない札は、押すとわけも出る */
const info = $('#info'); let held = null, hov = 0, hovS = null;
function peek(s) { const o = s === null || !playing() || !S.st ? null : hand(0)[s]; info.hidden = !o; deck.touch(o ? s : null, 'peek'); if (!o) return; const st = S.st, w = menu(st, 0)[s]; info.innerHTML = infoHTML(st, 0, o, named, w.ok ? '' : WHY[w.why] || ''); }
// 選んだあと、相手を待っているあいだ：はじめの数回だけ、選びなおせることを知らせる
function again_() { const k = store.get('again', 0); if (k > 2) return; store.set('again', k + 1); const e = $('#hint'), n = S.n; e.textContent = '相手が選び終わるまで、選びなおせる。'; e.hidden = false; wait(2600).then(() => { if (S.n === n) e.hidden = true; }); }
const now = () => S.tail ? { ...S.st, p: resume(S.tail.c, S.tail.t).p } : S.st;
// 一合を計算し、続きの体勢を用意する
function begin(st, ids, made) { // made=もう計算の済んだ一合（オンライン）
  const r = made || bout(st, ids), sp = [0, 1].filter(i => isTech(ids[i])); talk(r); if (!made) r.next = r.win < 0 ? after(r) : null; if (r.win >= 0) finale(r, true); r.speed = 1; keep(S.tail ? .07 : .10); S.t = 0; S.tail = null; if (sp.length) skillCut(sp, r); return r;
}
function run(st, ids, made) {
  const id = ++S.n, r = begin(st, ids, made); S.turns++; $('#hint').hidden = true; peek(null); S.phase = 'exec'; S.clip = r; S.buf = [null, null]; S.foe?.watch(st, ids[0]); S.show = { fall: st.fall.slice(), sp: [0, 1].map(i => Math.max(0, st.sp[i] - (cost(st, i, ids[i]) || 0))) }; say(`${NAME[ids[0]]}と${NAME[ids[1]]}`);
  kick(0, -.08, .30); for (const i of [0, 1]) { const f = F[i], h = f.u.uFwd.value; f.lagV.x -= h.x * 1.2; f.lagV.z -= h.z * 1.2; f.lagV.y += .4; breathT[i] = Math.min(breathT[i], .12); }
  if (r.win >= 0) finish(id, r, st);
}
const keep = T => { S.from = [poseA[0].slice(), poseA[1].slice()]; S.bl = 0; S.blT = T; };
// 毎コマ：次の手を選べるようにする
function flowStep(g, rdt) {
  if (S.phase === 'exec' && S.clip?.win < 0 && S.t >= S.clip.to) { open(); return; }
  if (S.phase === 'pick' && !S.tail && !S.settled) { S.settled = true; if (S.last && !S.last.intro) S.st = { ...S.st, p: settled(S.last).p }; }
}
const need2 = 2; // 2本先取
// 画面の真ん中に出す、大きな合図（ROUND・FIGHT・K.O.）
const call = (text, T = .9, cls = '') => { const e = $('#call'); e.className = cls; e.innerHTML = [...text].map(c => c === ' ' ? '<i></i>' : `<b>${c}</b>`).join(''); e.setAttribute('aria-label', text); e.hidden = false; e.run?.cancel?.(); e.style.opacity = 1; const n = e.n = (e.n || 0) + 1; if (!calm) { animate(e.children, { scale: [2.6, 1], opacity: [0, 1], delay: stagger(28), duration: 190, ease: 'outExpo' }); } wait(T * 1000).then(() => { if (e.n !== n) return; if (calm) { e.hidden = true; return; } animate(e, { opacity: 0, scaleX: [1, 1.5], scaleY: [1, .2], duration: 170, ease: 'inQuad' }).then(() => { if (e.n === n) { e.hidden = true; e.style.transform = ''; } }); }); };
async function finish(id, c, st) { // 命が尽きた
  const dbl = c.win === 2, w = dbl ? 0 : c.win, gone = () => S.n !== id, at = t => until(() => S.t >= t || gone() || S.skip); S.skip = false; $('#hint').hidden = true; S.tech = c.sp.slice(); deck.close();
  await at(c.hit - .30); if (gone()) return; snd.song(''); await until(() => S.t >= c.hit + .02 || gone()); if (gone()) return; snd.sting('kime', .95); snd.voices('cheer', .85, .30); call('K.O.', 1.5, 'ko'); for (const i of [0, 1]) gauges[i].life(Math.max(0, c.life[i])); S.show = { fall: [0, 0], sp: c.sp.slice() }; c.told = true;
  G.auto = true; S.skip = false; S.canSkip = true; await at(c.hit + .62); if (gone()) return; snd.chime(S.won[0] + S.won[1]); if (!dbl) S.won[w]++; hud(); const over = S.won[w] >= need2;
  if (!over) { await at(c.hit + 2.3); S.canSkip = false; if (gone()) return; bout_(id); return; }
  await at(c.hit + 1.9); S.canSkip = false; if (gone()) return;
  S.phase = 'end'; if (S.mode === 'net') net.done(); ending(); words.clear(); show('#call', false); G.auto = false; const p = F[w].chestPos; half = .9; shot({ tx: clamp(p.x + (w ? -.25 : .25), -EDGE + 1, EDGE - 1), tz: p.z, ty: .56, w: portrait() ? 2.7 : 3.6, h: portrait() ? 2.9 : 2.75, az: w ? 7 : -7, el: 0 });
  $('#kekka').classList.toggle('lost', w === 1); show('#end'); ui = $('#end .box').offsetHeight * .92; top = side_ = narrow = 0; write($('#kekka'), dbl ? 'DRAW' : w ? 'LOSE' : 'WIN', { gap: 70, dur: 200 }); snd.swish(1); snd.sting(w ? 'lose' : 'win', w ? .85 : .8); if (!w) snd.voices('cheer', .5, .15); { const id2 = S.n; wait(w ? 6200 : 5600).then(() => { if (S.n === id2 && S.phase === 'end') snd.song('title'); }); }
  if (!calm) animate('#end .box > *', { opacity: [0, 1], translateY: [18, 0], delay: stagger(60, { start: 160 }), duration: 320, ease: 'outCubic' }); $('#again').focus({ preventScroll: true }); c.loop = 0;
}
// 決着の見せ直し：結果の後ろで、角度を変えながら、ゆっくりもう一度
const tempo = u => u < -.16 ? .42 : u < .10 ? .11 : u < .55 ? .30 : .85, ANG = [[18, 4, 2.5, .10], [-20, 1, 2.2, 0], [4, 2, 1.75, .18], [26, 7, 2.7, .05]];
function again(c) {
  if (++c.loop > 6) { c.loop = -1; return; } c.again = true; S.t = Math.max(.02, c.hit - .66); fx.clear(), knives.clear(); flow = []; stop = 0; swing[0] = swing[1] = 0; for (const f of F) { f.hit = 0; f.u.uBlood.value = 0; f.first = true; f.ghost.off(); } snd.soft(c.loop > 1 ? 0 : .34);
  const x = [0, 1].map(i => pose(c, i, c.hit, new Float64Array(KEYS.length))[K.rx]), a = { x: (x[0] + x[1]) / 2, z: 0 }, [az, el, w, dy] = ANG[(c.loop - 1) % ANG.length], q = portrait(); half = .2; G.auto = false; ui = $('#end .box').offsetHeight * .92; shot({ tx: a.x, tz: a.z, ty: .98 + dy, w: w * (q ? .86 : 1.15) + long() * .3, h: q ? w * .94 : w * .92, az, el, roll: 0 }, true); for (const f of F) f.first = true; animate('#veil', { opacity: [.55, 0], duration: 260, ease: 'outQuad' });
}
const sweep = (mid, dir) => window.HOLD ? (mid(), Promise.resolve()) : (snd.swish(1.2), wipe($('#wipe'), mid, dir)); let busy = false;
const fresh = () => { snd.soft(1); S.bl = 1; S.tail = null; for (const q of jolt) q.a = q.w = 0; for (const f of F) { f.hit = 0; f.u.uBlood.value = 0; f.ghost.off(); } fx.clear(), knives.clear(); words.clear(); cut?.clear(); flow = []; for (const k of [0, 1]) show('#cn' + k, false); show('#call', false); };
async function duel(quick) { // 新しい勝負（2本先取）
  if (busy) return; busy = true; snd.start(); snd.snap(1); ++S.n; const from = !!S.ke; if (from) ke.leave(); if (!await seat().catch(() => false)) { busy = false; return; } S.won = [0, 0]; S.tech = [0, 0]; S.foe = S.mode === 'solo' ? new Foe(S.level) : null; bout_(S.n, quick === true ? 1 : 0, true);
}
// ラウンドの始まり。二人が前へ出て、合図で始まる
function bout_(id, quick = 1, fromMenu) {
  sweep(() => { busy = false; id = ++S.n; for (const q of ['#title', '#end']) show(q, false); show('#hud'); show('#hand'); fresh(); $('#hint').hidden = true; S.st = S.mode === 'net' ? net.round() : start(arms(), S.tech); /* 必殺ゲージは、次のラウンドへ持ち越す */ S.show = null; S.turns = 0; S.foe?.new(); gauges[1].ket(false); Object.assign(S, { buf: [null, null], pick: [null, null], tail: null, skip: false, canSkip: false, phase: 'exec' }); hud(true); if (fromMenu) deck.build(arms()[0]); sync(); deck.enter(); measure();
    const n = S.won[0] + S.won[1] + 1; S.t = 0; const st0 = S.st; S.clip = { ...S.intro, speed: 1, next: st0, to: calm ? 1.2 : 1.75, end: 1.75, intro: true }; for (const i of [0, 1]) { pose(S.clip, i, 0, poseA[i]); F[i].first = true; F[i].pose(poseA[i], 0); } G.auto = true; bearing(); follow(true); snd.song(''); snd.sting('open', .9); wait(120).then(() => { if (S.n === id) call(S.won[0] && S.won[1] ? 'FINAL ROUND' : 'ROUND ' + n, .82); }); wait(1180).then(() => { if (S.n !== id) return; call('FIGHT!', .62, 'go'); snd.drop(1, 1); snd.voices('cheer', .34, .05); shake.a = .5; }); wait(1500).then(() => { if (S.n === id) snd.song('fight', true); }); });
}
/* ---------- 稽古 ---------- 一つできたら、次の決まりへ */
const ke = {
  async begin() { if (busy) return; busy = true; snd.start(); snd.snap(1); ++S.n; const me = S.who[0]; S.keep = S.who.slice(); S.who = [me, me === 'kuro' ? 'sui' : 'kuro']; $('#start span').textContent = '読み込み中'; const ok = await seat().catch(() => false); $('#start span').textContent = '戦う'; if (!ok) { S.who = S.keep; busy = false; return; } loadIcons(arms()).catch(() => { }); S.mode = 'solo'; S.won = [0, 0];
    sweep(() => { busy = false; ++S.n; for (const q of ['#title', '#end']) show(q, false); for (const q of ['#hud', '#hand', '#ke']) show(q); fresh(); document.body.classList.add('ke'); S.ke = { i: 0, L: lessons, busy: true }; S.foe = dummy(); S.st = start(arms()); hud(true); deck.build(arms()[0]); G.auto = true; this.set(0, true); deck.enter(); measure(); }); },
  // k番目を始める
  set(k, snap) {
    const q = S.ke, o = q.L[k]; ++S.n; q.i = k; q.busy = false; S.foe.move = o.it; if (!o.go) { if (!snap) keep(.34); S.clip = S.tail = null; S.st = { ...start(arms(), [o.sp || 0, 0], o.at), life: (o.life || [LIFE, LIFE]).slice() }; } else { S.st.life = [LIFE, LIFE]; S.st.sp = [0, 0]; }
    gauges[0].begin('あなた', 0, LIFE, 0); gauges[1].begin('練習相手', 1, LIFE, 0); gauges[0].life(S.st.life[0], true); Object.assign(S, { phase: 'pick', show: null, settled: o.go ? !S.tail : true, pick: [null, null], buf: [null, null] }); sync(); deck.mark(null); if (snap) { for (const i of [0, 1]) poseA[i].set(S.st.p[i]); bearing(); follow(true); } plan();
    this.say(o.say, o.sub + (k === 0 && matchMedia('(hover:hover) and (pointer:fine)').matches ? '<br>札の角の文字のキーでも、出せる。' : ''), false); deck.want(o.want);
  },
  say(a, b, ok) { const q = S.ke; $('#ke .n').innerHTML = q.L.map((_, i) => `<i class="${i < q.i + ok ? 'on' : i === q.i ? 'now' : ''}"></i>`).join(''); $('#ke .t').innerHTML = a + (b ? `<small>${b}</small>` : ''); $('#ke').classList.toggle('ok', ok); say($('#ke .t').textContent); if (!calm) animate('#ke .t', { opacity: [0, 1], translateY: [8, 0], duration: 240, ease: 'outCubic' }); },
  after(r) { // 一合が終わった：できていれば次へ。できなければ、同じ所をもう一度
    const q = S.ke, o = q.L[q.i], n = S.n, ok = o.ok(r); q.busy = true; deck.want(null); if (ok) { snd.tick(); this.say(o.done, '', true); } wait(ok ? 1900 : 1250).then(() => { if (S.n !== n || S.ke !== q) return; if (!ok) { this.set(o.go ? q.i - 1 : q.i); return; } if (q.i + 1 < q.L.length) this.set(q.i + 1); else this.end(); });
  },
  end() { store.set('seen', true); deck.close(); show('#kg'); if (!calm) animate('#kg', { opacity: [0, 1], translateY: [30, 0], delay: 160, duration: 320, ease: 'outBack(1.4)' }); $('#kego').focus({ preventScroll: true }); $('#ke').classList.add('done'); },
  leave() { S.ke = null; S.foe = null; document.body.classList.remove('ke'); $('#ke').classList.remove('done', 'ok'); show('#kg', false); show('#ke', false); deck.want(null); if (S.keep) { S.who = S.keep; S.keep = null; } },
};
function title(first) {
  if (busy) return; const go = async () => { if (S.ke) { ke.leave(); await seat().catch(() => false); } S.st = start(arms()); S.tail = null; busy = false; ++S.n; S.phase = 'title'; S.clip = null; ui = top = 0; G.auto = false; fresh(); half = .8; for (const q of ['#hud', '#end', '#hand', '#hint']) show(q, false); show('#title'); snd.song('title'); pickers(); if (S.mode === 'net') room(); logo($('#logo'), first === true); shot(shots.title(), true); /* 題字と品書きを出してから、その大きさに合わせて二人を置く */ if (!calm) { animate('.menu > *', { opacity: [0, 1], translateY: [22, 0], delay: stagger(70, { start: 520 }), duration: 460, ease: 'outCubic' }); } };
  if (first === true) go(); else { busy = true; ++S.n; sweep(go, -1); }
}
// 結果の画面：もう一度か、ロビーに戻るか。友達との対戦では、二人とも「もう一度」を押すと、同じキャラですぐに始まる
function ending() { const n = S.mode === 'net', me = n && net.me?.ready, fo = n && net.foe?.ready, e = $('#endn'); $('#again').hidden = n && !net.foe; $('#again span').textContent = me ? '相手を待っています' : 'もう一度'; $('#again').classList.toggle('wait', !!me); e.hidden = !(fo && !me); e.textContent = '友達は「もう一度」を選びました'; }
/* ---------- 友達との対戦 ---------- 部屋で会い、キャラを選んで、二人とも「準備OK」を押すと始まる */
const net = new Online({
  lobby: () => { if (S.phase === 'title') room(); else if (S.phase === 'end') ending(); },
  back: () => { if (S.phase !== 'title') { title(); const e = $('#hint'); wait(900).then(() => { e.textContent = '友達が、ロビーに戻りました。'; e.hidden = false; wait(2600).then(() => { e.hidden = true; }); }); } },
  start: who => { shut(); awake(); snd.wake(); S.who = who; loadIcons(arms()).catch(() => { }); until(() => !busy).then(() => duel()); },
  chosen: () => { if (S.phase === 'pick') gauges[1].ket(true); },
  go: (r, st, ids) => { gauges[1].ket(false); gauges[1].muse(false); if (S.pick[0] !== ids[0]) deck.mark(SLOT[ids[0]] ?? null, 'sel'); /* 選びなおしが、相手の決めたあとに届いた */ run(st, ids, r); },
  fix: st => { S.tail = null; S.st = st; keep(.12); sync(); },
  gone: was => { if (S.phase === 'title') room(); else if (S.phase === 'end') ending(); else if (S.mode === 'net') title(); },
  quiet: b => { document.body.classList.toggle('faint', b); if (S.phase === 'title') room(); },
}), away = () => { net.leave(); S.mode = 'solo'; awake(); F[1]?.put(true, 1); document.body.classList.remove('lob', 'faint'); S.who = store.get('who', S.who); history.replaceState(null, '', location.pathname + location.search); seat().catch(() => false); };
function lobby(no) { if (busy || S.phase !== 'title') return; snd.start(); S.mode = 'net'; net.enter(no, S.who[0]); history.replaceState(null, '', '#' + no); $('#room').value = no; document.body.classList.add('lob'); pickers(); room(); awake(); }
let here = null; async function room() { // 部屋の様子を画面へ：待っているあいだは招待、友達が来たら「準備OK」
  if (S.mode !== 'net') return; chips(); const f = net.foe, me = net.me; show('#lobw', !f); show('#start', !!f); $('#start span').textContent = me.ready ? '相手を待っています' : '準備OK'; $('#start').classList.toggle('wait', me.ready); for (const [i, r] of [[0, me.ready], [1, f?.ready]]) $('#w' + i).classList.toggle('rdy', !!r);
  const came = f && here !== f.w, who = [me.w, f ? f.w : net.next(me.w)]; if (!f && here) F[1].put(false); S.who = who; loadIcons(arms()).catch(() => { }); plates(); half = .3; if (!sel.open) shot(shots.title()); if (!await seat().catch(() => false) || S.mode !== 'net' || S.phase !== 'title') return; F[1].put(!!net.foe, 1); plates(); if (sel.open) framing(); else shot(shots.title()); if (came && net.foe) { here = f.w; fx.petals(1, F[1].chestPos, 22, 1); glint(1); snd.swish(.8); snd.tick(); } if (!net.foe) here = null;
}
async function invite() { const url = location.origin + location.pathname + '?openExternalBrowser=1#' + net.room /* LINE の中の画面ではなく、いつものブラウザで開いてもらう */, b = $('#invite span'); snd.start(); try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ title: 'ヨミキリ', text: '対戦のお誘いが届きました。', url }); return; } await navigator.clipboard.writeText(url); b.textContent = 'リンクをコピーしました'; } catch (e) { if (e?.name === 'AbortError') return; b.textContent = '番号を伝えてください'; } setTimeout(() => { b.textContent = '招待を送る'; }, 1800); }
$('#room').addEventListener('input', e => { const v = tidy(e.target.value); if (v !== e.target.value) e.target.value = v; if (v.length === 6 && v !== net.room) { net.enter(v, net.me.w); history.replaceState(null, '', '#' + v); e.target.blur(); room(); snd.tick(); } });
/* ---------- 剣士を選ぶ ---------- 足もとの名札で替える。一度呼んだ剣士は取っておく */
const pool = {}, actor = (id, i) => { const f = pool[id] ||= new Fighter(scene, id, back, CAST[id.replace('2', '')].arm); f.put(true, i); return f; }; 
// 名札どおりの二人を立たせる。造形の読み込みがまだなら、終わるのを待つ
async function seat() {
  const who = S.who.slice(); await Promise.all(who.map(loadLook)); if (who.some((w, j) => w !== S.who[j])) return false; const L = looks(who); if (L.every((w, j) => F[j] === pool[w])) return true;
  for (const f of F) f.put(false); F = L.map(actor); meet(F[0], F[1]); S.intro = intro(arms()); fx.dress(L); S.st = start(arms()); S.tail = null; for (const j of [0, 1]) { poseA[j].set(S.st.p[j]); F[j].first = true; F[j].pose(poseA[j], 0); } return true;
}
// キャラを選ぶ画面を開く。i=だれを選ぶか（友達との対戦では、自分だけ）
const sel = new Select({ tick: () => snd.tick(.6), pick: id => pick(id), done: () => shut() });
function framing() { const r = $('#sel').getBoundingClientRect(), wide = r.left > 10; ui = wide ? 0 : H - r.top; side_ = wide ? W - r.left : 0; top = 0; narrow = 0; const i = sel.i, x = poseA[i][K.rx], s = side(i); shot({ tx: x + s * .10, ty: 1.0, tz: 0, w: 1.7, h: 2.16, az: s * 24, el: 2.4, roll: 0 }); half = .22; }
function choosing(i) { if (S.phase !== 'title' || busy || sel.open || S.mode === 'net' && (i || net.me.ready)) return; snd.start(); snd.swish(.8); document.body.classList.add('sel'); sel.show(i, S.who[i], i ? '相手を選ぶ' : 'キャラを選ぶ'); framing(); glint(i); }
async function pick(id) { const i = sel.i; if (id === S.who[i]) { glint(i); snd.tick(); return; } snd.start(); snd.swish(.7); sel.set(id, true); if (S.mode === 'net') { if (net.me.ready) return; net.who(id); store.set('who', [id, net.next(id)]); await room(); } else { S.who[i] = id; store.set('who', S.who); loadIcons(arms()).catch(() => { }); if (!await seat().catch(() => false)) return; plates(); } if (sel.open && sel.id === id) { sel.set(id); framing(); fx.petals(i, F[i].chestPos, 18, .9); glint(i); snd.tick(); } }
function shut() { if (!sel.open) return; sel.hide(); document.body.classList.remove('sel'); ui = top = side_ = narrow = 0; snd.tick(); plates(); half = .3; shot(shots.title()); }
// 名札：名と武器。押すと、キャラを選ぶ画面が開く
function plates() { for (const i of [0, 1]) { const c = CAST[S.who[i]], e = $('#w' + i); e.dataset.c = crest(i); e.querySelector(':scope > small').textContent = ['あなた', S.mode === 'net' ? '友達' : '相手'][i]; const none = i && S.mode === 'net' && !net.foe; e.classList.toggle('none', none); e.querySelector('strong').textContent = none ? '…' : c.name; e.querySelector('p').innerHTML = none ? '待っています' : c.armName; } }
function placePlates() { // 名札は、それぞれの足もとに。せまい画面では、重ならないように左右へ開く
  const L = stacked() ? W : Math.min(W, $('.menu').getBoundingClientRect().left), E = [0, 1].map(i => $('#w' + i)), h = E.map(e => e.offsetWidth / 2), at = [0, 1].map(i => a0.set(F[i].chestPos.x, 0, F[i].chestPos.z).project(cam).clone()), x = at.map((q, i) => clamp((q.x * .5 + .5) * W, h[i] + 6, L - h[i] - 6)), gap = h[0] + h[1] - (x[1] - x[0]);
  if (gap > 0) { x[0] = Math.max(h[0] - 4, x[0] - gap / 2); x[1] = Math.min(L - h[1] + 4, Math.max(x[1], x[0] + h[0] + h[1])); x[0] = Math.max(h[0] - 4, Math.min(x[0], x[1] - h[0] - h[1])); }
  E.forEach((e, i) => { e.style.transform = `translate(${Math.round(x[i] - h[i])}px,${Math.round((-at[i].y * .5 + .5) * H + (stacked() ? 14 : 4))}px)`; });
}
function chips() { const e = $('#chara'); e.hidden = S.mode !== 'net'; e.disabled = !!net.me?.ready; } // 部屋では、品書きの中からも替えられる
function pickers() { document.body.classList.toggle('lob', S.mode === 'net'); show('#start'); show('#lobw', false); if (S.mode !== 'net') { $('#start span').textContent = '戦う'; $('#start').classList.remove('wait'); for (const i of [0, 1]) $('#w' + i).classList.remove('rdy'); } $('#levels').innerHTML = LEVELS.map((l, i) => `<button data-l="${i}" class="${S.mode === 'solo' && S.level === i ? 'on' : ''}" aria-pressed="${S.mode === 'solo' && S.level === i}">${l.name}</button>`).join(''); plates(); chips(); }
function help() { $('#dlg .hp').innerHTML = helpHTML(arms()[0]); ink($('#dlg')); $('#dlg').showModal(); $('#dlg').scrollTop = 0; $('#close').focus({ preventScroll: true }); }
/* ---------- 入力 ---------- 札は、触れて離すと出る。触れたままなら詳しい説明が出て、離しても手は出ない */
for (const k of ['pointerup', 'touchend', 'keydown']) addEventListener(k, () => snd.start(), { passive: true }); // 音は、はじめに触れたときに起こす（題名の曲も、そこから鳴る）
let downT = -1e9; document.addEventListener('pointerdown', e => { if (S.canSkip) { S.skip = true; return; } if (!playing() || !e.target.closest?.('#hand')) return; e.preventDefault(); if (held || e.timeStamp - downT < 160) return; /* 指が二本ふれても、一手だけ */ const s = deck.near(e.clientX, e.clientY); if (s === null) return; downT = e.timeStamp; clearTimeout(hov); ++denyN; peek(null); const q = held = { id: e.pointerId, s, open: false }; deck.touch(s); snd.tick(.5); q.T = setTimeout(() => { if (held !== q || q.s === null) return; q.open = true; buzz(10); peek(q.s); }, 330); });
document.addEventListener('pointermove', e => { if (held) { if (e.pointerId !== held.id) return; const s = deck.near(e.clientX, e.clientY); if (s === held.s) return; held.s = s; deck.touch(s); if (held.open) peek(s); return; }
  if (e.pointerType !== 'mouse') return; const s = playing() && e.target.closest?.('#hand') ? deck.near(e.clientX, e.clientY) : null; if (s === hovS) return; hovS = s; clearTimeout(hov); ++denyN; peek(null); if (s !== null) hov = setTimeout(() => { if (hovS === s && !held) peek(s); }, 420); });
const lift = (e, off) => { if (!held || e.pointerId !== held.id) return; const q = held; held = null; clearTimeout(q.T); deck.touch(null); if (q.open) { peek(null); return; } if (!off && q.s !== null) press(0, q.s); }; document.addEventListener('pointerup', e => lift(e)); document.addEventListener('pointercancel', e => lift(e, true));
// 長押しのメニュー・二本指や二度押しの拡大・文字の選択は、遊んでいる間に出ないようにする（番号を打つ所だけは、貼り付けのために残す）
const typing = e => e.target.closest?.('#room'); for (const k of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart']) document.addEventListener(k, e => { if (!typing(e)) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && !e.target.closest?.('dialog')) e.preventDefault(); }, { passive: false }); let tapT = 0; document.addEventListener('touchend', e => { const t = e.timeStamp; if (t - tapT < 320 && !e.target.closest?.('button,a,input,dialog,#hand')) e.preventDefault(); tapT = t; }, { passive: false });
addEventListener('beforeunload', e => { if (S.mode === 'net' && playing()) e.preventDefault(); }); // 対戦の途中で、うっかり閉じない
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) { if (S.phase === 'title' && !sel.open && e.target.closest('#title,#view') && !e.target.closest('.menu,h1')) { const x = e.clientX / W * 2 - 1, y = 1 - e.clientY / H * 2; for (const i of [0, 1]) { a0.copy(F[i].chestPos).project(cam); b0.copy(F[i].headPos).project(cam); if (Math.abs(x - a0.x) * W < 130 && y < b0.y + .12 && y > a0.y - (b0.y - a0.y) * 3) { choosing(i); break; } } } return; } if (t.closest('#sel')) return; if (t.dataset.pick !== undefined) { choosing(+t.dataset.pick); return; } if (t.dataset.s !== undefined) { if (e.detail === 0 && playing()) press(0, +t.dataset.s); return; } // 読み上げソフトやキーで押したとき
  if (t.dataset.l !== undefined) { S.mode = 'solo'; S.level = +t.dataset.l; store.set('level', S.level); snd.start(); snd.tick(); pickers(); return; }
  ({ chara: () => choosing(0), start: () => S.mode === 'net' ? (snd.start(), snd.tick(), net.ready(!net.me.ready)) : store.get('seen', false) ? duel() : ke.begin(), keiko: () => ke.begin(), keiko2: () => { $('#dlg').close(); S.phase === 'end' || S.phase === 'title' ? ke.begin() : 0; }, kego: () => duel(), kesk: () => { store.set('seen', true); duel(); }, again: () => S.mode === 'net' ? (snd.tick(), net.ready(!net.me.ready)) : duel(true), friend: () => lobby(newRoom()), invite, out: () => { away(); pickers(); shot(shots.title()); }, how: () => help(), close: () => $('#dlg').close(), gear0: () => options_(), gear1: () => options_(), oclose: () => $('#opt').close(), ohow: () => { $('#opt').close(); help(); }, oback: () => { $('#opt').close(); toLobby(); }, lobby2: () => { if (S.mode === 'net') net.ready(false); title(); } })[t.id]?.();
});
const KEYMAP = { ArrowRight: 0, Space: 2, ArrowDown: 3, ArrowUp: 4, ArrowLeft: 5 }; [...'JKLASDUIO'].forEach((k, s) => { KEYMAP['Key' + k] = s; KEYMAP['Digit' + (s + 1)] = s; }); // 右手=攻める 左手=守る 上=必殺
addEventListener('keydown', e => { if (e.repeat || $('#dlg').open || $('#opt').open) return; if (sel.open) { if (e.code === 'Escape' || e.code === 'Enter' && !e.target.closest?.('button')) { e.preventDefault(); shut(); } return; } if (e.code === 'Escape' && playing()) { e.preventDefault(); options_(); return; } if (S.canSkip) { S.skip = true; return; } const s = KEYMAP[e.code]; if (!playing() || s === undefined || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); press(0, s); });
/* ---- 設定 ---- 歯車を押すと、一覧で変えられる。戦っているあいだは、ここからロビーへ戻れる */
const SET = { calm: v => { calm = !!v; setCalm(calm); store.set('calm', calm); }, blood: v => { S.blood = !!v; fx.bloodOn = S.blood; store.set('blood', S.blood); }, buzz: v => { S.buzz = !!v; store.set('buzz', S.buzz); if (v) buzz(30); } };
function toggles() { const on = { calm: +calm, blood: +S.blood, buzz: +S.buzz }; for (const b of $$('#opt [data-o]')) { const [k, v] = b.dataset.o.split(','), y = on[k] === +v; b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); } $('#osfx').value = snd.sv; $('#omus').value = snd.mv; }
function options_() { snd.start(); snd.tick(); toggles(); const f = playing() || S.phase === 'end'; $('#oback').hidden = !f; $('#opt').showModal(); $('#oclose').focus({ preventScroll: true }); }
for (const [q, f, k] of [['#osfx', v => snd.setVol(v), 'sv'], ['#omus', v => snd.setMusic(v), 'mv']]) $(q).addEventListener('input', e => { snd.start(); f(+e.target.value); store.set(k, +e.target.value); if (k === 'sv') snd.tick(); });
document.addEventListener('click', e => { const b = e.target.closest?.('#opt [data-o]'); if (!b) return; const [k, v] = b.dataset.o.split(','); SET[k](+v); snd.tick(); toggles(); }); for (const d of $$('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); }); // まわりを押しても閉じる
// 戦いをやめて、ロビー（キャラを選ぶ画面）へ。友達との対戦では、二人とも同じ部屋のロビーへ戻る
function toLobby() { if (S.mode === 'net' && playing()) net.stop(); title(); }
let lamp = null; const awake = async () => { try { if (S.mode === 'net' && !document.hidden && (!lamp || lamp.released)) lamp = await navigator.wakeLock?.request('screen'); else if (S.mode !== 'net') { lamp?.release(); lamp = null; } } catch { } }; // 友達との対戦では、考えている間に画面が消えないようにする
document.addEventListener('visibilitychange', () => { if (snd.c) document.hidden ? snd.c.suspend().catch(() => { }) : snd.wake(); awake(); });
for (const k of ['online', 'pageshow', 'focus']) addEventListener(k, () => { if (!document.hidden) snd.wake(); }); { let t = 0; navigator.mediaDevices?.addEventListener?.('devicechange', () => { clearTimeout(t); t = setTimeout(() => { if (!document.hidden) snd.wake(true); }, 500); }); } // 電波が戻った・別のアプリから戻った・イヤホンをつなぎ替えた：音を起こし直す
/* ---------- 始動 ---------- */
let last = 0, acc = [];
function loop(now) { if (window.HOLD) return; requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .05); try { frame(dt); } catch (e) { if (!loop.told) { loop.told = true; console.error(e); } } draw();
  acc.push(raw); if (acc.length > 90) { const m = acc.slice().sort((a, b) => a - b)[45]; acc = []; if (m > .024 && ratio > .9) { ratio = Math.max(.9, ratio * .84); size(); } } } // 重いときは解像度を下げる
(async () => { try { size(); loadIcons(arms()); await loadBody(p => { $('#prog').style.transform = `scaleX(${p})`; }); await Promise.all([...S.who.map(loadLook), loadMind()]); world = makeStage(R, scene, low, EDGE); fx = new FX(scene, world.puffT); knives = new Knives(scene); fx.bloodOn = S.blood; fx.dress(looks(S.who)); F = looks(S.who).map(actor); meet(F[0], F[1]); S.intro = intro(arms()); toggles(); S.st = start(arms()); cut = new Cutin(R, shared, scene, back, F, () => looks(S.who)); title(true); frame(.016); for (const b of fx.booms) b.m.visible = true; fx.moon.visible = true; for (const f of F) f.ghost.show(true); for (const s of fx.spins) s.m.visible = true; await R.compileAsync(scene, cam); await R.compileAsync(back, cam); for (const q of cut.slots) q.m.visible = true; await R.compileAsync(cut.sc, cut.oc); cut.clear(); for (const p of ['kf', 'gk']) { const q = start(arms(), [3, 3]); q.life = [1, 1]; const r = bout(q, [...p]); if (r.win >= 0) finale(r); } // 計算の通り道を温めておく（はじめの決着で引っかからないように）
 fresh(); draw(); $('#loading').remove(); $('#start').disabled = false; $('#start span').textContent = '戦う'; if (!canNet()) { const e = $('#friend'); e.outerHTML = '<a id="friend" class="start sub" href="https://109mei.github.io/hanaregiwa/" target="_blank" rel="noopener"><span>友達と対戦</span></a>'; } document.body.classList.add('ready'); shot(shots.title(), true); document.fonts?.ready.then(() => { if (S.phase === 'title') { half = .3; shot(shots.title()); } }); requestAnimationFrame(t => { last = t; loop(t); }); { const no = tidy(location.hash); if (canNet() && no.length === 6) lobby(no); } }
  catch (e) { console.error(e); $('#loading').textContent = '3Dの表示を始められませんでした。別のブラウザで開くと動くことがあります。'; } })();
window.GAME = { THREE, draw, back, S, CAST, net, room, lobby, ke, press, open, run, bout, start, words, now, finish, nameCut, cut: () => cut, skillCut, ramp, F: () => F, C, G, cam, call, scene, R, frame, plan, duel, world: () => world, title, fx: () => fx, snd, shot, shots, deck, gauges, measure, sync, follow, help, setUi: v => { ui = v; if (!v) top = side_ = narrow = 0; }, render: draw };
