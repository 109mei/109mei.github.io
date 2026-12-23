// 進行・カメラ・画面。斬り合いの中身は duel.js、相手の考えは ai.js
import * as THREE from 'three';
import { animate, stagger } from 'animejs';
import { helpHTML } from './help.js';
import { Hand, Words, Gauge, ink, loadIcons, write, waza, wipe, setCalm } from './ui.js';
import { Fighter, meet, loadBody, loadLook, shared, KEYS, K, BLADE } from './fighter.js';
import { start, stand, bout, after, resume, settled, menu, pose, onset, axis, moveTo, wrap, contact, view, kin, pts, costOf, nature, lateOf, reach1, reachT, behind, verbOf, hold as grip, FEEL, FARD, LIFE, SLOT, RULE, ATTACK, TECHS, isTech, ready } from './duel.js';
import { LOCKP } from './pole.js';
import { FAR0, intro, finale } from './scene.js';
import { ARMS as WPN } from './arms.js';
import { makeWorld } from './world.js';
import { FX } from './fx.js';
import { Sound } from './audio.js';
import { Foe, LEVELS } from './ai.js';
import { CAST, IDS, HUE, looks, crestOf } from './cast.js';
import { Cutin } from './cutin.js';
import { Guide } from './guide.js';
import { lessons, dummy } from './keiko.js';
import { Online } from './online.js';
import { canNet, newRoom, tidy } from './net.js';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), Q = new URLSearchParams(location.search);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('hanaregiwa.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hanaregiwa.' + k, JSON.stringify(v)); } catch { } } };
let calm = store.get('calm', matchMedia('(prefers-reduced-motion:reduce)').matches); setCalm(calm);
const arms = () => S.who.map(w => CAST[w].arm), skin = i => looks(S.who)[i], crest = i => crestOf(S.who, i);
/* ---------- 準備 ---------- */
const low = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
const no3D = () => { $('#loading').textContent = 'このブラウザでは3Dを表示できません。別のブラウザで開くと、遊べることがあります。'; $('#start span').textContent = '遊べません'; $('#friend').hidden = true; }, make3D = o => { try { return new THREE.WebGLRenderer(o); } catch (e) { no3D(); throw e; } };
const R = make3D({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 120), snd = new Sound(), pair = { x: 0, z: 0, yaw: 0, d: 1 };
let W = 1, H = 1, ui = 0, F, world, fx, cut, guide, ratio = Math.min(devicePixelRatio || 1, low ? 1.6 : 2);
// 二人の奥行きだけを先に描いておく。縁の光と落ち影を、画面の上で同じ幅にするため（HoYoverse などのアニメ調の描き方）
const back = new THREE.Scene(), dep = new THREE.WebGLRenderTarget(4, 4, { depthTexture: new THREE.DepthTexture(4, 4), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); shared.uDep.value = dep.depthTexture;
function size() { W = innerWidth; H = innerHeight; R.setPixelRatio(ratio); R.setSize(W, H, false); const w = R.domElement.width, h = R.domElement.height; dep.setSize(w, h); shared.uScr.value.set(1 / w, 1 / h, 1, 1); }
function draw() { shared.uScr.value.z = cam.projectionMatrix.elements[5] * R.domElement.height / 2; shared.uCam.value.set(cam.near, cam.far); R.setRenderTarget(dep); R.render(back, cam); R.setRenderTarget(null); R.render(scene, cam); cut?.draw(cam); }
addEventListener('resize', () => { size(); if (F && S.phase === 'title') { half = .2; shot(shots.title()); } else if (F && playing()) measure(); });
/* ---------- 状態 ---------- */
const S = { phase: 'load', who: (w => Array.isArray(w) && w.length === 2 && w.every(x => CAST[x]) ? w : ['kuro', 'shiro'])(store.get('who', null)), st: null, pick: [null, null], buf: [null, null], won: [0, 0], pace: 1, think: 0, first: null, mode: 'solo', level: store.get('level', 0), clip: null, t: 0, press: [0, 0], pp: [0, 0], pv: [0, 0], str: 0, c: 0, foe: null, blood: store.get('blood', true), n: 0, turns: 0, lead1: false, bl: 1, blT: .2, from: null, tell: null, tw: 0, next: null, tail: null, show: null, tech: [0, 0], alt: 1 };
const buzz = p => { if (S.clip?.again) return; try { navigator.vibrate?.(p); } catch { } };
snd.on = store.get('sound', true); snd.music = store.get('music', true);
const poseA = [new Float64Array(KEYS.length), new Float64Array(KEYS.length)], tmp = new Float64Array(KEYS.length);
/* ---------- カメラ ---------- 見せたい幅と高さから距離を決める */
const C = { tx: 0, ty: 1.15, tz: 0, w: 1.7, h: 1.6, az: 0, el: 3, roll: 0 }, G = { ...C }, shake = { a: 0, x: 0, y: 0 }, kk = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; let half = .22, uiC = 0, uiT = 0, uiS = 0, top = 0, side_ = 0; // ui=下 top=上 side_=右（低い横長の画面で、輪を右に置くとき）の、札が占める幅
const kick = (x, y, z = 0) => { if (calm || S.clip?.again) return; kk.vx += x; kk.vy += y; kk.vz += z; };
const shot = (o, snap) => { Object.assign(G, o); if (snap) { Object.assign(C, G); uiC = ui; uiT = top; uiS = side_; } };
function camera(dt, rdt) {
  for (let q = Math.min(rdt, .05); q > 0; q -= .008) { const h = Math.min(q, .008); for (const [p, v] of [['x', 'vx'], ['y', 'vy'], ['z', 'vz']]) { kk[v] += (-430 * kk[p] - 25 * kk[v]) * h; kk[p] += kk[v] * h; } } uiC += (ui - uiC) * (1 - 2 ** (-dt / .09)); uiT += (top - uiT) * (1 - 2 ** (-dt / .09)); uiS += (side_ - uiS) * (1 - 2 ** (-dt / .09));
  const k = 1 - 2 ** (-dt / half); for (const q in C) C[q] += (G[q] - C[q]) * k; const free = Math.max(120, H - uiC - uiT), f = (W < H * .85 ? 37 : 28) * D, asp = (W - uiS) / free, th = Math.tan(f / 2), d = Math.max(C.w / (2 * th * asp), C.h / (2 * th)) * (1 - kk.z), a = C.az * D, e = C.el * D;
  shake.a *= Math.exp(-dt * 7); const s = calm ? 0 : shake.a, n = performance.now() / 1000; cam.position.set(C.tx + Math.sin(a) * d * Math.cos(e), Math.max(.18, C.ty + Math.sin(e) * d), C.tz + Math.cos(a) * d * Math.cos(e)); cam.lookAt(C.tx, C.ty, C.tz); cam.position.x += Math.cos(a) * kk.x; cam.position.z -= Math.sin(a) * kk.x; cam.position.y += kk.y; cam.rotateZ((kk.x * -9) * D); cam.rotateZ((C.roll + s * Math.sin(n * 61) * .5) * D); cam.rotateX(s * Math.sin(n * 73 + 1) * .006); cam.rotateY(s * Math.sin(n * 57 + 2) * .006);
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
    const X = S.who.map(w => FAR0[WPN[CAST[w].arm].pole ? 1 : 0]), dx = X[0] + X[1], m = (X[1] - X[0]) / 2, box = $('.menu').getBoundingClientRect(), pl = $('#w0').offsetHeight || 84;
    if (stacked()) { const az = -13, foot = (box.top || H * .74) - pl - 34, lg = $('#title h1'), cs = getComputedStyle(lg), head = cs.writingMode === 'vertical-rl' ? H * .29 : lg.getBoundingClientRect().top + parseFloat(cs.fontSize) * 1.04 + 4, w = Math.max(dx * Math.cos(az * D) + 1.26, W * 1.84 / Math.max(84, foot - head)); /* 題字より下に、頭が来るように */ return { tx: m, ty: aimFoot(w, foot, 2), tz: 0, w, h: .5, az, el: 2, roll: 0 }; }
    const L = Math.max(W * .5, (box.left || W * .68) - 14), w = Math.max((dx + 1.5) * W / L, 2.62 * W / H), v = w * H / W, foot = H - Math.max(18, H * .035) - pl - 6; return { tx: m + (W - L) / 2 / W * w, ty: (foot / H - .5) * v, tz: 0, w, h: .5, az: 6, el: 0, roll: 0 };
  },
  lock: () => { const p = portrait(), f = !S.st.bound, d = pair.d + long() * .5, z = -pair.yaw; return { tx: pair.x + S.c * .5, tz: pair.z, ty: f ? 1.10 : p ? 1.20 : 1.24, w: f ? d + (p ? 1.02 : 1.55) : p ? 1.62 : 2.1, h: f ? (p ? 1.62 : 1.56) + Math.max(0, d - 1.2) * .34 : p ? 1.5 : 1.32, az: z + (f ? -5 : -8), el: f ? 1.2 : 2, roll: 0 }; },
};
function follow(snap, dt = 0) { // 二人が収まるように寄り引きし、並びが傾けば、回り込んで真横から見る。いつも、自分が左・相手が右（札の向きと画面の向きがそろう）
  const a = F[0].chestPos, b = F[1].chestPos, c = S.clip, ca = Math.cos(C.az * D), sa = Math.sin(C.az * D), dx = Math.abs((a.x - b.x) * ca - (a.z - b.z) * sa), p = portrait(), near = c?.win >= 0 && S.t > c.hit - .55 && S.t < c.hit + .5, lock = S.st?.bound && S.phase === 'pick', dg = c?.ids && !calm ? c.ids.findIndex((m, i) => m === 'x' && S.t < (c.m[i].wait || 0) + .62) : -1;
  G.tx = (a.x + b.x) / 2; G.tz = (a.z + b.z) / 2; G.ty = clamp((a.y + b.y) / 2 - .14, .62, 1.14); G.w = Math.max(lock ? (p ? 1.70 : 2.3) : p ? 1.95 : 2.8, dx + (p ? 1.10 : 1.9) + long() * .4); G.h = p ? 2.05 : lock ? 1.95 : 2.05; G.roll = 0; G.el = dg >= 0 ? 13 : S.phase === 'react' && S.wide ? 9 : 2.6; half = dg >= 0 ? .11 : S.phase === 'end' || c?.win >= 0 ? half : .22; // 横へかわすときは、少し上から回り込んで見せる
  if (near) { G.ty += .13; G.h = 2.62; if (p) G.w *= 1.06; } // 技は上まで見せる
  { const y = Math.atan2(b.z - a.z, b.x - a.x) / D, d0 = wrap(-y - 5 - G.az), fin = c?.win >= 0 && S.t > c.hit - .12, d = d0, e = dg >= 0 ? c.m[dg].s * 24 : 0, v = Math.max(fin ? 75 : dg >= 0 ? 170 : calm ? 80 : 160, (Math.abs(d0) - 40) * 9) * dt; /* いつも自分が左。並びが大きく回ったら、急いで回り込む */ G.az += snap ? d0 : clamp((d + e) * (1 - 2 ** (-dt / .10)), -v, v); } if (snap) { Object.assign(C, G); }
}
/* ---------- 姿勢 ---------- */
const nz = (t, s) => Math.sin(t * 7.3 + s) * .5 + Math.sin(t * 12.7 + s * 2.3) * .3 + Math.sin(t * 23.1 + s * 4.1) * .2; let clock = 0;
const BODY = ['hx', 'hy', 'hp', 'hr', 'hw', 'sp', 'sr', 'sw', 'np', 'nw'].map(k => K[k]), ARMS = ['hz', 'kx', 'ky', 'kz', 'kp', 'kw', 'kt', 'kr'].map(k => K[k]);
function idle(dt) { // 向き合っているあいだ。止まって見える体にも、息と重心がある。相手の次の動きは「起こり」として、わずかに体へ滲む
  const n = Math.max(1, Math.ceil(dt / .01)); for (const i of [0, 1]) for (let k = 0; k < n && dt > 0; k++) { const h = dt / n; S.pv[i] += ((S.press[i] - S.pp[i]) * 150 - S.pv[i] * 15) * h; S.pp[i] += S.pv[i] * h; }
  const P = S.pp, st = S.st, far = !st.bound || !!S.tail, str = clamp(Math.max(0, P[0]) * .55 + Math.max(0, P[1]) * .75, 0, 1.2), tm = calm ? .3 : 1; S.tw += (1 - S.tw) * (1 - 2 ** (-dt / .16));
  S.c += ((P[0] - P[1]) * .052 + nz(clock * .22, 2) * .010 - S.c) * (1 - 2 ** (-dt / .07)); const shiver = (Math.sin(clock * 113) * .6 + Math.sin(clock * 171 + 1) * .4) * .0032 * str * tm, h = 1.375 + nz(clock * .3, 5) * .006 + shiver * .8 - .012 * str, c0 = S.c + shiver;
  for (const i of [0, 1]) {
    const v = poseA[i], s = i ? -1 : 1, p = P[i], q = P[1 - i], weak = clamp((.62 - st.k[i]) / .5, 0, 1), br = Math.sin(clock * (1.5 + weak * 1.9) + i * 1.9), Hv = Math.max(0, p), O = Math.max(0, -p); if (S.tail) pose(S.tail.c, i, S.tail.t, v); else v.set(st.p[i]);
    if (i && S.tell) { const a = (far ? .26 : .20) * (S.mode === 'solo' && S.foe ? [1.75, 1.25, .85][S.level] : 1) * S.tw * (1 + .14 * Math.sin(clock * 2.3)); for (const j of BODY) v[j] += (S.tell[j] - v[j]) * a; if (far) { for (const j of ARMS) v[j] += (S.tell[j] - v[j]) * a * .8; const dx = S.tell[K.rx] - v[K.rx], dz = S.tell[K.rz] - v[K.rz], l = Math.hypot(dx, dz) || 1, w = Math.min(.05, l) * a / l * 3; v[K.rx] += dx * w; v[K.rz] += dz * w; } }
    if (!far) { const c = c0 * s, W_ = F[i].W, k = W_.pole ? grip(W_, contact(c, h, { kp: 84 - p * 3 + (q - p) * 2, kt: 38 + nz(clock * .9, i * 7), s: -.22 })) : contact(c, h, { kp: 69 - p * 5 + (q - p) * 3.2, kt: 13 + nz(clock * .9, i * 7) * (p < 0 ? 2.4 : .5), s: .115 + O * .018 }); for (const j of ['kx', 'ky', 'kz', 'kp', 'kt']) v[K[j]] = k[j]; v[K.hx] += Hv * .060 - O * .055; v[K.hy] -= Hv * .030 + O * .022; v[K.hp] += Hv * 8 - O * 7; v[K.sp] += Hv * 9 - O * 8; v[K.np] += -Hv * 13 + O * 9; v[W_.mir ? K.fRp : K.fLp] += Hv * 16; }
    else { v[K.ky] += br * (.006 + .008 * weak); v[K.kp] += nz(clock * (.8 + weak * .9), i * 5) * (1.1 + weak * 4.2) + br * .5; v[K.kw] += nz(clock * 1.1, 31 + i) * weak * 3.4; v[K.hy] -= .034 * weak; v[K.sp] += 5 * weak; v[K.np] += 3 * weak; v[K.hr] += Math.sin(clock * 1.3 + i) * weak * 1.6; v[K.kx] += .004 * Math.sin(clock * .9 + i * 2.2); v[K.hx] += .008 * Math.sin(clock * .9 + i * 2.2); const off = view(st, i).turn; if (Math.abs(off) > 25) v[K.nw] += clamp(off, -62, 62) * .8 - v[K.nw] * .5; }
    v[K.hy] += br * .003; v[K.sp] += br * (.8 + weak * 1.6); v[K.np] -= br * .5; v[K.sr] += nz(clock * .8, 4 + i) * (.5 + O + weak) + shiver * 160 * Hv; v[K.hr] += nz(clock * .6, 9 + i) * (O + weak) * 1.2;
  }
  S.str = str;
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
const ground = p => a1.set(p.x, .012, p.z).clone(), side = i => (i ? -1 : 1); // side=その剣士が前へ出る向き
// 二人の並びの向き（世界の中で、どちらを向いて立っているか）。人にあたる光・火花や筋の流れ・風は、いつも二人から見た向きでそろえる
const turn = { y: 0, c: 1, s: 0 }, loc = (x, y = 0, z = 0) => V(x * turn.c - z * turn.s, y, x * turn.s + z * turn.c), SUN = V(-.075, .205, -1).normalize(), KEY = shared.uKey.value.clone();
function bearing(rdt, snap) { const c = S.clip, a = F[0].chestPos, b = F[1].chestPos; if (S.phase === 'title') turn.y = 0; else if (!(c?.win >= 0 && S.t > c.hit - .12) && S.phase !== 'end') { const d = wrap(Math.atan2(b.z - a.z, b.x - a.x) / D - turn.y); turn.y += snap ? d : d * (1 - 2 ** (-rdt / .12)); } turn.c = Math.cos(turn.y * D); turn.s = Math.sin(turn.y * D); shared.uSun.value.copy(loc(SUN.x, SUN.y, SUN.z)); shared.uKey.value.copy(loc(KEY.x, KEY.y, KEY.z)); }
// 起きたことを、絵・音・振動にする。e={t,type,who,v,pos,x}
const pan = p => (a1.copy(p).project(cam), clamp(a1.x * .55, -.6, .6)), tq = new Float64Array(KEYS.length), tk = pts();
function gusts(c, i, t0) { // その一振りの、切先の速さの移り変わり
  const U = []; let q = null; for (let n = 0; n < 21; n++) { kin(pose(c, i, t0 - .04 + n / 60, tq), tk); const p = [0, 1, 2].map(j => tk.b[j] + tk.d[j] * F[i].W.len); if (q) U.push(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 60 / (c.speed || 1)); q = p; } return U; }
const at = e => e.pos ? a0.fromArray(e.pos).clone() : crossing().clone(), mid = () => crossing().clone();
// 技の大きさ。並の太刀より大きく描き、武器ごとの形を足す
const grand = (c, w, z) => (({ s: 1.15, y: 1.35, z: 1.7 })[c?.ids?.[w]] * z || z) * (calm ? .72 : 1);
const burst = (c, w, p, dir) => { const id = c?.ids?.[w]; if (calm || !/^[syz]$/.test(id || '')) return; const A = WPN[arms()[w]], o = F[w].chestPos.clone(), g = ground(p); if (id === 'z') { fx.boom(1, p, 2.1, w, .60); fx.boom(4, o, 1.9, w, .60); fx.boom(3, g, 2.2, 3, .95, true); fx.boom(2, p, 2.6, w, .60); fx.boom(5, p, 3.4, w, .34, false, side(w) * -.85); fx.petals(w, p, 40, 2.1, dir); shake.a = Math.max(shake.a, 1.4); }
  else if (id === 'y') { if (A.id === 'odachi') { fx.boom(1, ground(o), 2.7, w, .62, true); fx.boom(4, o, 1.5, w, .5); } else if (A.id === 'nagi') { fx.boom(4, o, 2.0, w, .62); fx.boom(1, ground(o), 2.2, w, .6, true); } else { fx.boom(3, g, 1.9, 3, .85, true); fx.boom(1, p, 1.4, w, .5); } fx.dust(g, dir, 5, 1.4); fx.petals(w, p, 22, 1.6, dir); shake.a = Math.max(shake.a, 1.1); }
  else if (A.id === 'kata') fx.boom(4, p, 1.2, w, .44); else if (A.id === 'odachi') { fx.boom(3, g, 1.2, 3, .6, true); fx.dust(g, dir, 3, 1.1); } else if (A.id === 'yari') { fx.boom(5, p, 2.4, w, .34, false, .10 * side(w)); fx.boom(1, p, .9, w, .4); } else { fx.boom(1, g, 1.7, w, .5, true); fx.dust(g, dir, 4, 1.2); } };
const FIRE = {
  swing(e, c) { const i = e.who, big = c.win === i && S.t > c.hit - .45 && S.t < c.hit; if (e.x === 't') { wait(90).then(() => fx.spin(i, F[i].sword)); swing[i] = 0; } else { swing[i] = big ? .34 : .26; tech[i] = big ? 1 : e.v * .45; } snd.whoosh(gusts(c, i, e.t), 1 / 60, { groove: /shiro|fuji/.test(S.who[i]), pan: pan(F[i].tip), g: big ? 1.25 : .9 }); if (big) { fx.petals(i, F[i].tip, 10, .7); gust = side(i) * .5; } },
  step(e) { const f = F[e.who], p = f.ankle.R.y < f.ankle.L.y ? f.ankle.R : f.ankle.L; snd.step(e.v, pan(p)); fx.dust(p, 0, e.v > .75 ? 2 : 1, .8 * e.v); },
  push(e, c) { snd.cloth(1.3); snd.press(); kick(side(e.who) * .3, -.12, .25); if (c?.m?.[e.who]?.smash) { const i = e.who, p = F[i].chestPos.clone(); fx.boom(4, p, 1.35, i, .46); fx.boom(1, ground(p), 1.3, 4, .5, true); fx.dust(ground(p), loc(-side(i) * .6), 5, 1.2); fx.streaks(p, 16, loc(side(i), .05, .1), { v: 3.4, sp: .3, life: .34, w: .010, len: 2.4, j: .35, c: HUE[skin(i)].glow }); } }, cloth() { snd.cloth(1); }, rub(e) { snd.grind(e.v); S.grind = e.v; },
  grind(e) { const p = at(e); snd.grind(1, pan(p)); snd.shove(.35, pan(p)); S.grind = .6; buzz([40, 20, 60]); fx.sparks(p, 22, .8); fx.boom(1, p, .7, 3, .36); shake.a = .8; shock(0, .006, 2.2); shock(1, .006, 2.2); hold(.05); },
  fade(e) { const i = e.who; F[i].ghost.go(F[i]); snd.dodge(pan(F[i].chestPos)); fx.petals(i, F[i].chestPos, 7, .5); gust = side(i) * .7; },
  slide(e) { const p = at(e), i = e.who; snd.slide(pan(p)); buzz([12, 18, 16]); fx.sparks(p, 30, .9, loc(side(i) * .5, 0, .1)); fx.streaks(p, 14, loc(-side(i), -.15, .2), { v: 3.6, sp: .22, life: .26, w: .008, len: 1.8, c: [1, .93, .80] }); fx.petals(i, p, 9, .7); shock(1 - i, .004, 1.8); shock(i, 0, 1.2); hold(.05, .45, .16); kick(-side(i) * .5, 0, .3); },
  shove(e) { const i = e.who, p = F[1 - i].chestPos.clone(), k = e.v; snd.shove(k, pan(p)); buzz(Math.round(30 + 40 * k)); fx.boom(1, p, .65 + .5 * k, i, .46); fx.boom(2, p, .8 + .5 * k, 3, .40); fx.boom(1, ground(p), 1.0, 4, .5, true); fx.dust(ground(p), loc(side(i) * .5), 4, 1.1); fx.petals(i, p, 10, .9); shake.a = .5 + .6 * k; kick(side(i) * (1 + k), .25, .5); shock(1 - i, .013 * k, 2); hold(.06 + .05 * k, .45, .16); lines.go(p, .2, .6 + .4 * k); },
  clash(e, c) { const p = at(e); if (c.intro) snd.song(S.ke ? 'fight' : 'fight', true); /* 刃が合ったところが、曲の一拍目 */ if (c.glare && !calm) { const Y = portrait() ? [.56, .12] : [.50, -.02], h = portrait() ? .20 : .235; for (const i of [0, 1]) { const w = CAST[S.who[i]]; cut.go(i, { T: .74, half: h, y: Y[i], zoom: portrait() ? 1.5 : 1.55, x: -.30, slot: i, tilt: .08 }); nameCut(i, i, w.name, Y[i], .74, w.armName); } ramp([[.80, .02], [.2, .4]]); } snd.clash(e.v, pan(p), e.wd); buzz(24); fx.sparks(p, 46, 1); fx.boom(0, p, .56, 2, .28); fx.boom(1, p, .75, 3, .38); fx.boom(2, p, .8, 2, .36); fx.boom(1, ground(p), .8, 4, .42, true); shake.a = .9; kick(0, -.35, .7); shock(0, .007, 3.4); shock(1, .007, 3.4); hold(.085, .5, .10); lines.go(p, .15, .7); },
  bind() { const p = mid(); snd.bind(pan(p)); fx.sparks(p, 14, .5); buzz(16); shake.a = Math.max(shake.a, .35); },
  parry(e) { const p = at(e), w = e.who === 2 ? 0 : e.who, k = e.v; snd.parry(k, pan(p), e.wd); buzz(k > .6 ? [12, 22, 26, 30, 14] : [14, 20, 10]); fx.sparks(p, Math.round(80 * k), .6 + .75 * k, loc(w ? .3 : -.3, 0, .25)); fx.boom(0, p, .70 * k, 2, .30); fx.boom(1, p, 1.25 * k, e.who === 2 ? 3 : w, .50); if (k > .6) { fx.boom(2, p, 1.6, e.who === 2 ? 3 : w, .46); if (e.who < 2) fx.petals(w, p, 16, 1.1); impact('parry', w); lines.go(p, .24, 1); } fx.streaks(p, 16, loc(side(w) * .7, 1, .1), { v: 4.4 * k, sp: .35, life: .3, w: .010, len: 1.6, c: [1, .95, .84] }); shake.a = 1.2 * k; kick(side(w) * .5, 1.5 * k, .9 * k); if (e.who === 2) { shock(0, .009, 4); shock(1, .009, 4); } else { shock(1 - w, .012 * k, 5 * k); shock(w, .003, 2.6 * k); } hold(.13 * k, .30, .26 * k); },
  miss(e) { const i = e.who; snd.cloth(1.5); gust = side(i) * 1.1; fx.streaks(F[i].chestPos, 10, loc(side(i), 0, .1), { v: 2.4, sp: .25, life: .34, w: .006, len: 2.6, j: .3, c: [1, .97, .92, .7] }); },
  near(e) { const p = at(e), j = 1 - e.who; snd.near(pan(p)); buzz(18); hold(0, .28, .15); shake.a = Math.max(shake.a, .3); fx.streaks(p, 9, loc(side(e.who) * .6, -.4, .2), { v: 1.6, sp: .5, life: .4, w: .005, len: 2, j: .06, c: j ? [.78, .84, .95] : [.10, .10, .18] }); }, // 紙一重
  cut(e, c) {
    const w = e.who, l = 1 - w, vf = F[l], wf = F[w], m = c.m[w], stab = m.kind === 'thrust', heavy = m.heavy, dir = V().subVectors(vf.chestPos, wf.chestPos).setY(0).normalize(), p = vf.chestPos.clone().addScaledVector(dir, -.12), flat = !!m.flat, way = stab ? 't' : flat ? 'f' : m.rise ? 'r' : 'd'; p.y = clamp(e.pos[1] - (flat ? .02 : 0), .85, 1.45);
    fx.cut(p, loc(0, 0, .35).add(V(dir.x * .55, .45, dir.z * .55)), cam, way, w, grand(c, w, 1.12)); burst(c, w, p, dir); fx.petals(w, p, 44, 1.5, dir); fx.boom(1, ground(p), 1.7, 4, .6, true); snd.cut(stab, pan(p)); buzz([30, 30, 70, 20, 24]); shake.a = .9; kick(side(w) * (flat ? 2.6 : 1.7), flat ? 0 : -1.5, 1.3); gust = side(w) * 2.2; hold(.17, .22, .34); impact('cut', w); lines.go(p, .30, 1.1); glint(w); vf.hit = 1; if (!calm) ramp([[heavy ? .30 : .22, .10], [.30, .24], [.25, .55]]); if (heavy) { fx.boom(2, ground(p), 2.0, 4, .5, true); fx.dust(ground(p), dir.clone().multiplyScalar(.5), 5, 1.4); kick(0, -2.2, .6); snd.taiko(1, .62); } swing[w] = .2; shock(l, .015, 3); shock(w, .002, 1);
    if (S.blood) { const q = V().fromArray(e.pos).applyMatrix4(new THREE.Matrix4().copy(vf.B.chest).invert()), an = stab ? null : flat ? 0 : (m.rise ? -1 : 1) * 57 * D * (m.s || 1); vf.u.uCut.value.set(stab ? 0 : Math.sin(an) * .55, clamp(q.y + 1.2, 1.02, 1.36), clamp(q.z, -.08, .08), stab ? 0 : Math.cos(an)); }
  },
  graze(e, c) { // 浅手：花びらが散り、布が裂ける。決着ほど止めず、次へつなぐ
    const w = e.who, l = 1 - w, n = e.n, vf = F[l], wf = F[w], dir = V().subVectors(vf.chestPos, wf.chestPos).setY(0).normalize(), p = V().fromArray(e.pos), k = .55 + .15 * n; fx.cut(p, loc(0, 0, .35).add(V(dir.x * .55, .45, dir.z * .55)), cam, e.stab ? 't' : e.flat ? 'f' : e.rise ? 'r' : 'd', w, grand(c, w, .60 + .12 * n)); burst(c, w, p, dir); fx.petals(l, p, 12 + 7 * n, 1.1, dir); fx.boom(1, ground(p), .8 + .2 * n, 4, .4, true); snd.graze(k, e.stab, pan(p)); buzz([24, 20, 20 + 16 * n]); shake.a = .45 + .2 * n; kick(side(w) * (.7 + .4 * n), e.flat ? 0 : -.5 * n, .6); gust = side(w) * 1.2; hold(.075 + .03 * n, .30, .20 + .05 * n); lines.go(p, .16, .4 + .2 * n); shock(l, .012, 3); vf.hit = 0; gauges[l].life(e.left); if (n > 2) impact('cut', w);
    if (S.blood) { const q = V().fromArray(e.pos).applyMatrix4(new THREE.Matrix4().copy(vf.B.chest).invert()), an = e.stab ? null : e.flat ? 0 : (e.rise ? -1 : 1) * 57 * D * e.s; vf.u.uCut.value.set(e.stab ? 0 : Math.sin(an) * .55, clamp(q.y + 1.2, 1.02, 1.36), clamp(q.z, -.08, .08), e.stab ? 0 : Math.cos(an)); vf.u.uBlood.value = Math.min(.45, vf.u.uBlood.value + .11 * n); }
  },
  bump(e) { const p = at(e), i = e.who; snd.knock(e.v, pan(p)); fx.dust(ground(p), loc(side(i) * .3), 2, .8); shock(1 - i, .01, 2); hold(.05); buzz(24); }, // 柄が当たった
  counter(e) { const i = e.who, f = F[i]; snd.hush(); snd.whoosh([4, 14, 26, 34, 30, 18, 6], 1 / 60, { pan: pan(f.tip), g: .7 }); glint(i); fx.streaks(f.tip, 12, loc(side(i), .1, .1), { v: 2.6, sp: .4, life: .34, w: .007, len: 2.2, c: [1, .97, .90] }); fx.petals(i, f.tip, 12, .9); if (!calm) ramp([[.07, .55], [.30, .16], [.16, .5]]); kick(side(i) * .3, .1, 1.1); buzz([10, 30, 20]); }, // 返す刀：一瞬、時が延びる
  evade(e) { const i = e.who; F[i].ghost.go(F[i]); snd.near(pan(F[i].chestPos)); fx.petals(i, F[i].chestPos, 14, .8); if (!calm) ramp([[.26, .15], [.18, .45]]); kick(-side(i) * .5, 0, .6); buzz(14); },
  clank(e) { const p = F[e.who].tip; snd.clank(e.v, pan(p)); if (e.v > .3) { fx.dust(ground(p), 0, 1, .5); fx.sparks(ground(p), 5, .25); } }, // 手を離れた刀が、地面で跳ねる
  kneel(e) { const v = F[e.who].chestPos; snd.kneel(pan(v)); fx.dust(ground(v), 0, 3, 1); kick(0, -.2); },
  fall(e) { const v = F[e.who].chestPos; snd.fall(pan(v)); fx.dust(ground(v), 0, 7, 1.5); fx.boom(1, ground(v), 1.35, 4, .7, true); shake.a = .4; kick(0, -.8); },
};
// 起きたことの短い言葉。どの決まりが効いたのかを、その場で見せる
// 顔・刀・当たった所を隠さないよう、その人の腰から下に出す（目が札と体を行き来するあいだにある）
FIRE.word = e => { if (S.clip?.again) return; const p = e.at === 2 ? a0.addVectors(F[0].chestPos, F[1].chestPos).multiplyScalar(.5) : a0.copy(F[e.at].chestPos); p.y = e.at === 2 ? .52 : .66; p.project(cam); words.pop((p.x * .5 + .5) * W, clamp((-p.y * .5 + .5) * H, (top || 60) + 34, H - (ui || 90) - 30), e.text, e.bad ? 1 : 0, e.n, e.n ? crest(e.at) : ''); };
// 引っ掛けた：十文字の枝が刀を絡め取って、手元へ引く
FIRE.hook = e => { const p = at(e), i = e.who; snd.slide(pan(p)); snd.clash(.55, pan(p), 1); buzz([20, 16, 30]); fx.sparks(p, 40, .9, loc(-side(i) * .7, -.2, .1)); fx.streaks(p, 18, loc(-side(i), -.35, .1), { v: 4.2, sp: .2, life: .28, w: .010, len: 2, c: [1, .95, .84] }); fx.boom(0, p, .5, i, .28); shake.a = .7; shock(1 - i, .010, 4); hold(.07, .4, .18); kick(-side(i) * .8, -.3, .5); };
// 剛撃：体ごと打ち砕く
FIRE.smash = e => { const i = e.who, p = F[1 - i].chestPos.clone(); snd.smash(pan(p)); buzz([50, 20, 90]); fx.boom(0, p, 1.15, i, .34); fx.boom(1, p, 1.7, 3, .56); fx.boom(1, p, 1.1, i, .44); fx.boom(2, p, 2.2, i, .52); fx.boom(3, ground(p), 1.9, 3, .95, true); fx.boom(1, ground(p), 2.1, 4, .6, true); fx.dust(ground(p), loc(side(i) * .7), 7, 1.6); fx.petals(i, p, 26, 1.4); fx.streaks(p, 22, loc(side(i), .15, .1), { v: 5, sp: .4, life: .32, w: .012, len: 2.2, c: [1, .9, .7] }); shake.a = 1.5; kick(side(i) * 2.4, .4, 1.2); shock(1 - i, .02, 5); hold(.16, .28, .34); lines.go(p, .3, 1.2); impact('parry', i); };
// 崩れた：時が延び、次の一太刀を待つ
FIRE.broke = e => { const i = e.who, p = F[i].chestPos.clone(); snd.hush(); snd.taiko(.9, .52); buzz([16, 40, 60]); fx.boom(2, p, 1.1, 3, .5); fx.boom(1, ground(p), 1.2, 4, .5, true); fx.dust(ground(p), 0, 4, 1.1); if (!calm) ramp([[.10, .10], [.22, .30]]); lines.go(p, .26, .8); breathT[i] = .02; };
// 追い込まれた：体から気が立ちのぼり、奥義の札が灯る
const aura = [0, 0]; FIRE.brink = e => { const i = e.who, p = F[i].chestPos.clone(); snd.sting('brink', .95); buzz([20, 60, 20, 60, 30, 50, 90]); fx.boom(4, p, 1.8, i, .8); fx.boom(1, ground(p), 1.8, i, .8, true); fx.boom(2, p, 1.6, i, .6); fx.petals(i, p, 30, 1.2); fx.streaks(p, 26, loc(0, 1, 0), { v: 3.4, sp: .5, life: .6, w: .012, len: 2.6, j: .3, c: HUE[skin(i)].glow }); };
FIRE.brush = e => { const p = at(e); snd.near(pan(p)); fx.sparks(p, 9, .5); shock(1 - e.who, .003, 1.4); }; // 持っているだけの刀が、払いのけられる
const PAST = { 斬る: '斬った', 払う: '払った', 薙ぐ: '薙いだ', 断つ: '断った', 突き下ろす: '突いた', 突く: '突いた', 掛ける: '掛けた', 剛撃: '剛撃' }, techName = (i, m) => m === 'z' ? '奥義' : m === 'y' ? CAST[S.who[i]].skill2 : CAST[S.who[i]].skill;
function talk(r, st) {
  // who=した人（2は両方） at=言葉を出す所 bad=自分にとって悪いこと
  const L = [], put = (t, who, a, b, at = who, n = 0) => L.push({ t, type: 'word', who, text: who !== 1 ? a : b, at, n, bad: who === 1 }), I = r.ids;
  for (const e of r.ev) { const i = e.who, j = 1 - i;
    if (e.type === 'parry') i > 1 ? put(e.t, 2, '弾き合い') : put(e.t, i, '弾いた', '弾かれた', 0);
    else if (e.type === 'guard') put(e.t, i, '受けた', '受けられた', i);
    else if (e.type === 'broke') put(e.t + .05, j, '崩した', '崩された', i);
    else if (e.type === 'clash') { const g = I.findIndex((m, k) => m === 'h' && ATTACK.test(I[1 - k])); if (g >= 0 && r.m[1 - g].kind === 'push') continue; if (!L.some(x => x.t > e.t - .3)) g >= 0 ? put(e.t, g, '受け止めた', '受けられた', 0) : put(e.t, 2, '打ち合い'); }
    else if (e.type === 'grind') put(e.t, 2, '組み合い'); else if (e.type === 'shove') { const h = I[j] === 'h'; if (!r.fall?.[j]) put(e.t, i, h ? '押しは弾けない' : '押し込んだ', h ? '押しは弾けない' : '押し込まれた', j); } else if (e.type === 'smash') continue;
    else if (e.type === 'hook') put(e.t, i, '刀を掛けた', '刀を掛けられた', j); else if (e.type === 'slide' || e.type === 'evade') put(e.t, i, 'かわした', 'かわされた', 0); else if (e.type === 'bump') put(e.t, i, '柄で打った', '柄で打たれた', j);
    else if (e.type === 'whiff' || e.type === 'miss') { if (I[j] === 'b') continue; put(e.t, i, '届かない', '相手は届かない'); L[L.length - 1].bad = !i; }
    else if (e.type === 'graze' || e.type === 'cut') { const m = r.m[i], b = I[j], q = nature(st, i, I[i]), n = e.n ?? Math.min(5, st.life[j] - Math.max(0, r.life[j])), back = r.log.includes('parry' + i), tec = isTech(I[i]), v2 = q.stab ? ['突いた', '突かれた'] : ['斬った', '斬られた'], pre = tec || q.hook ? '' : b === 'x' && !q.dodge ? '追って' : b === 'b' ? '下がる所を' : '', rule = b === 'h' && (q.stab || m.legs) ? (q.stab ? '突きは弾けない' : '足もとは弾けない') : '', did = tec ? techName(i, I[i]) : PAST[verbOf(st, i, I[i])] || '斬った', w = back ? '返した' : rule || (pre ? pre + v2[0] : did); put(e.t + .02, i, w, back ? '返された' : rule || (tec ? did : pre + v2[1]), j, n); } }
  { const w = L.filter(x => /届かない$/.test(x.text)); if (w.length > 1) { w[0].text = '互いに届かない'; w[0].at = 2; w[0].bad = false; L.splice(L.indexOf(w[1]), 1); } }
  r.ev.push(...L); r.ev.sort((a, b) => a.t - b.t); r.words = L;
}
// 受けた：刃が止まり、体ごと押し下がる
FIRE.guard = e => { const p = at(e), i = e.who; snd.guard(e.v, pan(p), e.wd); buzz([18, 14, 22]); fx.sparks(p, 26, .7, loc(side(i) * .2, .1, .1)); fx.boom(0, p, .50, i, .24); fx.boom(1, p, .85, i, .42); fx.boom(2, p, .8, i, .36); fx.dust(ground(F[i].chestPos), loc(-side(i) * .4), 2, .8); shake.a = Math.max(shake.a, .5); shock(i, .009 * e.v, 2.6); shock(1 - i, .004, 3); hold(.06, .5, .10); kick(-side(i) * .4, -.1, .4); };
const HITS = /^(parry|shove|smash|evade|slide|clash|hook|bump|graze|cut|grind|idle|miss|broke|guard)$/;
const tally = r => { const q = S.show; if (!q || r.told) return; for (const i of [0, 1]) if (r.ids[i] !== 'b' || S.t > .30 || r.dmg[i]) { q.k[i] = r.k[i]; q.fall[i] = r.fall[i]; q.sp[i] = r.sp[i]; } };
const fire = e => { FIRE[e.type]?.(e, S.clip); if (S.clip?.ids && !S.clip.again && HITS.test(e.type)) tally(S.clip); };
const lagV = V(); let gust = 0, moteT = 0, forceT = 0;
// 曲の熱さ：命が散るほど、追い込まれるほど、一本ずつ取り合うほど高まる。長く考えている間は、少し静まる
let still_ = 0; const heatUp = dt => { const b = snd.band; if (!b || !S.st) return; still_ = S.phase === 'pick' ? still_ + dt : 0; const l = S.st.life, lost = LIFE * 2 - Math.max(0, l[0]) - Math.max(0, l[1]), h = S.ke ? .16 : clamp(.30 + .045 * lost + (gauges[0].ou || gauges[1].ou ? .34 : 0) + (S.won[0] && S.won[1] ? .22 : S.won[0] || S.won[1] ? .05 : 0) - .20 * clamp((still_ - 7) / 8, 0, 1), .14, 1); b.heat += (h - b.heat) * Math.min(1, dt * (h > b.heat ? 2.4 : .8)); };
// 衝撃の一枚絵：白地に墨の影 → 墨地に技の色の影。1秒に何度も光らないよう、当たり1回につき1組だけ
const INK = [.050, .026, .062], PAPER = [1, .97, .91]; let seq = [];
const impact = (kind, w) => { if (!calm && !S.clip?.again) seq = kind === 'cut' ? [[.065, INK, PAPER], [.075, HUE[skin(w)].glow, INK]] : [[.055, INK, PAPER]]; };
const glint = i => { F[i].sword.userData.glint.value = 0; };
function frame(dt) {
  const rdt = dt; if (stop > 0) { stop -= dt; dt = 0; } let g = dt; lines.draw(rdt); cut?.update(rdt); if (flow.length) { g *= flow[0][1]; if ((flow[0][0] -= dt) <= 0) flow.shift(); } else if (slowT > 0) { slowT -= dt; g *= slow; } // flow=[長さ, 速さ] を順に
  { const to = S.phase === 'react' ? (S.t < S.see ? 1 : 0) : 1; S.pace += (to - S.pace) * (1 - 2 ** (-rdt / (to < S.pace ? .045 : S.phase === 'exec' ? .02 : .16))); if (S.phase !== 'title' && S.phase !== 'end') g *= S.pace; } // 選ぶ間は、時の流れが遅くなる
  clock += g; shared.uTime.value += dt * .9 + g * .1; shared.uBoil.value = Math.floor(clock * 12); gust *= 2 ** (-g / .38); { const w = calm ? 0 : gust * .16; shared.uWind.value.set(w * turn.c, 0, .05 + w * turn.s); }
  if (S.clip) {
    const p0 = S.t, c = S.clip; S.t += g * (c.again ? tempo(S.t - c.hit) : c.speed ?? 1); if (S.phase === 'end' && c.loop >= 0 && !calm && S.t >= (c.loop ? c.hit + 2.2 : c.end - .1)) { again(c); return; } if (c.job && c.job.step(S.t > c.job.need - .15 ? 1e9 : 28)) c.job = null; // 倒れる体の計算は、斬るまでの間に少しずつ進めておく
    if (c.win >= 0 && !c.again && !c.pre && S.t >= c.hit - .36) { c.pre = true; if (c.win < 2) glint(c.win); snd.hush(); if (c.win < 2 && !c.shown && !c.again && !calm) { cut.go(c.win, { T: .34, half: .25, y: portrait() ? .30 : .26, zoom: 1.42, tilt: .13, x: portrait() ? -.12 : -.26 }); ramp([[.36, .03], [.12, .5]]); } else hold(.05, .5, .11); }
    for (const e of c.ev) if (e.t > p0 && e.t <= S.t) fire(e);
    for (const i of [0, 1]) pose(c, i, S.t, poseA[i]);
    if (S.grind > 0) { S.grind -= g; if (Math.random() < .55) fx.sparks(crossing(), 3, .45); }
    if (S.foe) S.foe.step(2); if (playing()) flowStep(g, rdt);
  } else if (S.phase !== 'title') {
    if (S.tail) { const q = S.tail, p0 = q.t; q.t += g; for (const e of q.c.ev) if (e.t > p0 && e.t <= q.t) FIRE[e.type]?.(e, q.c); if (q.t >= q.c.end - .01) S.tail = null; }
    flowStep(g, rdt); if (S.clip) { for (const i of [0, 1]) pose(S.clip, i, S.t, poseA[i]); } else idle(g);
    if (S.phase === 'pick' && !S.clip) { if (S.st.bound && !S.tail) { force(g); if (Math.random() < S.str * .30) fx.sparks(crossing(), 2 + (Math.random() * 3 | 0), .28 + .16 * S.str); if (!calm) shake.a = Math.max(shake.a, S.pp[1] > .3 ? .16 * S.pp[1] : 0); } if (S.foe) S.foe.step(2); }
  }
  if (S.st && S.phase !== 'title') { const c = S.clip; if (c?.ids && S.phase === 'exec' && S.show && !c.again && S.t > (c.tellAt ??= Math.max(.34, .02 + Math.min(99, ...c.ev.filter(e => HITS.test(e.type)).map(e => e.t)) % 99))) tally(c); const q = S.phase === 'exec' && S.show || S.st; for (const i of [0, 1]) { const was = gauges[i].ou; gauges[i].set(q.k[i], q.fall?.[i] && !(c?.win >= 0), q.sp?.[i] ?? 0, brink(i)); if (gauges[i].ou && !was) { const id = S.n; wait(S.phase === 'exec' ? 430 : 0).then(() => { if (gauges[i].ou && S.phase !== 'title') FIRE.brink({ who: i }); }); } if (gauges[i].ou && !calm && (aura[i] -= g) < 0) { aura[i] = .05; const f = F[i], p = f.chestPos.clone(); p.x += (Math.random() - .5) * .62; p.y += -.95 + Math.random() * 1.1; p.z += (Math.random() - .5) * .5; fx.streaks(p, 1, loc(0, 1, 0), { v: 1.3, sp: .14, life: .62, w: .010, len: 2.4, j: .05, c: HUE[skin(i)].glow }); if (Math.random() < .16) fx.petals(i, p, 1, .5); } } }
  { const c = S.clip, k = c?.win >= 0 ? (S.t < c.hit ? .75 : .1) : S.phase === 'pick' ? .16 + .62 * (S.st.k[0] < .5 || S.st.k[1] < .5 || !!S.st.fall?.[0] || !!S.st.fall?.[1]) + .10 * S.str : S.phase === 'exec' ? .22 : 0; snd.tickle(rdt, gust, k, S.phase === 'pick' && S.st.bound ? .14 + .80 * clamp(S.str, 0, 1) : 0, !!flow.length && flow[0][1] < .5); heatUp(rdt); }
  if (S.phase === 'title') { if (F) placePlates(); if (!calm && (moteT -= g) < 0) { moteT = .34; const i = Math.random() < .5 ? 0 : 1; fx.petals(i, V((i ? 1.2 : -1.6) + Math.random() * 1.2, 1.9 + Math.random() * .5, Math.random() * 1.2 - .4), 1, .22, { x: .5, z: 0 }); }
    for (const i of [0, 1]) { pose(S.intro, i, 0, poseA[i]); poseA[i][K.sp] += Math.sin(clock * 1.3 + i * 2) * .9; poseA[i][K.ky] += Math.sin(clock * 1.3 + i * 2 + .6) * .004; poseA[i][K.kp] += Math.sin(clock * .9 + i) * .7; } }
  for (const i of [0, 1]) { const q = jolt[i]; if (q.a > .0005 || q.w > .05) { q.s = -q.s; const v = poseA[i]; v[K.hx] += q.s * q.a; v[K.kx] += q.s * q.a * 1.4; v[K.kp] += q.s * q.w; v[K.kt] -= q.s * q.w * .6; v[K.np] -= q.s * q.a * 160; q.a *= 2 ** (-rdt / .050); q.w *= 2 ** (-rdt / .070); } }
  if (S.bl < 1) { S.bl = Math.min(1, S.bl + g / S.blT); const k = S.bl * S.bl * (3 - 2 * S.bl); for (const i of [0, 1]) { const a = S.from[i], w = Math.round((poseA[i][K.ry] - a[K.ry]) / 360) * 360; if (w) for (const j of [K.ry, K.fLw, K.fRw]) a[j] += w; /* 近い回りでつなぐ */ } for (const i of [0, 1]) for (let j = 0; j < tmp.length; j++) poseA[i][j] = S.from[i][j] + (poseA[i][j] - S.from[i][j]) * k; } // 前の姿勢からなめらかにつなぐ
  for (const i of [0, 1]) { const f = F[i]; f.pose(poseA[i], g > 0 ? g : 0); f.ghost.update(S.phase === 'pick' ? Math.max(g, rdt * .8) : g); if (swing[i] > 0) swing[i] -= g; if (g > 0) fx.trail(i, swing[i] > 0 ? Math.min(1, swing[i] / .06) : 0, f.base, f.tip, tech[i]); if (f.hit) { const u = f.u.uBlood; u.value = Math.min(S.blood ? 1 : 0, u.value + g * 1.6); }
    breathT[i] -= g; if (breathT[i] < 0 && !f.hit) { breathT[i] = S.phase === 'title' ? 3 : 1.7 + Math.random() * 1.1; const d = lagV.set(1, 0, 0).transformDirection(f.B.head); fx.breath(f.headPos, d); } }
  { const c = S.clip, on = c?.win >= 0 && S.t > c.hit - .30 && S.t < c.hit + .16 ? (calm ? .4 : 1) : 0, d = shared.uDim; d.value += (on - d.value) * (1 - 2 ** (-rdt / (on ? .035 : .16))); if (d.value < .004) d.value = 0; for (const t of shared.trees) t.material.color.setScalar(1 - .78 * d.value); for (const t of world.mist) t.material.opacity = .26 * (1 - d.value) * t.userData.k; }
  bearing(rdt); if (S.phase !== 'title' && G.auto) follow(false, rdt); camera(dt, rdt); if (playing() && (S.nd = (S.nd || 0) + rdt) > .045) { S.nd = 0; } fx.update(g, cam); guide.update(rdt, ground2()); { const a = F[0].chestPos, b = F[1].chestPos; world.update(dt, cam, (a.x + b.x) / 2, (a.z + b.z) / 2); } for (const i of [0, 1]) { const q = F[i].sword.userData.glint; if (q.value >= 0) { q.value += dt * 2.6; if (q.value > 1.15) q.value = -1; } }
  { if (seq.length && (seq[0][0] -= rdt) <= 0) seq.shift(); const q = seq[0], on = q ? 1 : 0; if (q) { shared.uInk.value.setRGB(...q[1]); shared.uBg.value.setRGB(...q[2]); } shared.uImp.value = on; for (const t of shared.trees) t.visible = !on; for (const t of world.mist) t.visible = !on && t.userData.k > .01; }
  for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt || .008) <= 0) { const r = timers.splice(i, 1)[0].r; r(); }
}
// 足もとの間合いの扇：一歩で刃が届く広さ
const GL = { at: [{}, {}], in: [false, false] };
function ground2() {
  if (!S.st || S.phase === 'title' || S.phase === 'end' || S.phase === 'load' || S.st.bound || S.clip?.intro || S.clip?.win >= 0) return null; const a = poseA[0], b = poseA[1], dx = b[K.rx] - a[K.rx], dz = b[K.rz] - a[K.rz], d = Math.hypot(dx, dz) || 1, busy = S.phase === 'exec';
  for (const i of [0, 1]) { const p = i ? b : a, s = i ? -1 : 1, L = S.reach?.[i] ?? 2; Object.assign(GL.at[i], { x: p[K.rx], z: p[K.rz], dx: dx / d * s, dz: dz / d * s, L, dim: busy ? .35 : 1 }); GL.in[i] = d <= L; } return GL;
}
// 手応えを目で見せる：重ければ墨の筋が鍔元からこちらへ押し寄せ、軽ければ白い風がほどけて流れる
function force(g) { if ((forceT -= g) > 0) return; forceT = .07; const p = crossing(); for (const i of [0, 1]) { const v = S.pp[i], d = side(i); if (v > .45) fx.streaks(p, i ? 3 : 1, loc(d, .05, .1), { v: 2.5, sp: .34, life: .30, w: .011, len: 1.9, j: .05, c: i ? [.09, .03, .07] : [...HUE[skin(0)].st, .7] }); else if (v < -.45) fx.streaks(p, i ? 1 : 1, loc(-d * .55, .55, .1), { v: .9, sp: .4, life: .6, w: .0045, len: 3.4, j: .07, c: [1, .97, .92, .75] }); } }
/* ---------- 画面 ---------- */
const deck = new Hand($('#hand')), gauges = [new Gauge($('#g0')), new Gauge($('#g1'))], words = new Words($('#tags'));
// 札の左上に出す、決まると起きること。[種類, 数]：life=奪う命 fall=相手が崩れる ki=体勢（−は相手から削る） turn=次は自分の攻め番（相手は守るだけ） fire=技の目盛りがたまる
const effect = (m, i) => { const W = WPN[arms()[i]], q = nature(S.st, i, m), fell = S.st.fall?.[1 - i] ? 1 : 0; return m === '_' ? ['', 0] : m === 'v' ? ['fire', 1] : m === 'h' || m === 'g' ? ['fall', 1] : m === 'x' ? ['turn', 1] : m === 'b' ? ['ki', Math.round(RULE.rest * RULE.ki)] : m === 'o' ? ['ki', -W.push.ki] : ['life', (m === 's' ? RULE.skill[W.skill] : q.hit || 0) + fell]; };
// 札の下の段に出す、勝つ相手の手。攻める札は守りの名、守る札は攻めの名（v9/rules.mjs で、計算と合っているかを確かめている）
export const WINS = { k: 'かわす', u: 'かわす', m: 'かわす', t: '弾く・下がる', o: '弾く', g: 'かわす以外', h: '斬る', x: '突く・剛撃', b: '斬る・奥義', z: '下がる以外', kaeshi: '斬る・突く', otoshi: '弾く', nidan: '弾く・かわす', suso: '弾く・かわす', y: 'かわす以外', yo: '下がる以外' };
const tagOf = (m, i) => m === '_' ? '' : m === 'z' && !ready(S.st, i) ? S.st.og?.[i] ? '×もう出せない' : '×追い込まれたら' : WINS[m === 's' ? WPN[arms()[i]].skill : m === 'y' && arms()[i] === 'odachi' ? 'yo' : m] || '';
// 札の並びと名前はいつも同じ所にあり、影絵だけが「いま体が選ぶ形」を見せる
const near = i => S.st.bound || view(S.st, i).D <= 1.86 + view(S.st, i).ex * .8, pic = (m, i) => m === 's' ? 'S' : m === 'y' || m === 'z' ? (arms()[i] === 'odachi' ? 'm' : 'j') : m === 'g' ? 'G' : m === 'k' && !near(i) ? 'f' : m === 'x' ? 'd' : m === '_' ? 'w' : m, label = (m, i) => isTech(m) ? techName(i, m) : m === '_' ? 'こらえる' : verbOf(S.st, i, m), hand = i => menu(S.st, i).map(o => ({ ...o, ic: pic(o.m, i), name: label(o.m, i), nat: nature(S.st, i, o.m), ef: effect(o.m, i), tag: tagOf(o.m, i) })), slotOf = (st, i, s) => menu(st, i).find(o => o.s === s && o.ok)?.m;
const say = t => { $('#say').textContent = t; }; // 読み上げ用。画面には出さない
const show = (id, on = true) => { const e = $(id); e.hidden = !on; }, playing = () => S.phase === 'pick' || S.phase === 'react' || S.phase === 'exec', measure = () => { const h = $('#hand'), on = playing(), wide = H <= 520 && !portrait(), v = document.documentElement.style, g = on ? Math.round($('#g0').getBoundingClientRect().bottom) : 0; v.setProperty('--ht', g + 'px'); v.setProperty('--hh', (wide ? 0 : h.offsetHeight) + 'px'); top = on ? g - (portrait() ? 4 : 12) : 0; if (S.ke) { const e = $('#ke'); if (portrait() || H > 520) top = e.offsetTop + e.offsetHeight * (portrait() ? .72 : 1); } ui = on && !wide ? h.offsetHeight - 12 : 0; side_ = on && wide ? 78 : 0; }; // 上=ゲージ 下=手札 横に持ったスマホでは、左右の札のあいだへ寄せる
// 場面：late=体勢を乱されて、守るしかない open=相手が崩れた down=自分が崩れた
const scene_ = i => S.st.fall?.[i] ? ready(S.st, i) ? '' : 'down' : S.st.fall?.[1 - i] ? 'open' : behind(S.st, i) ? 'late' : behind(S.st, 1 - i) ? 'turn' : '';
// 追い込まれて、奥義を出せるか。傷が見えてから灯り、出した瞬間に消える
const brink = i => { const c = S.clip; if (S.phase === 'title' || !S.st || c?.win >= 0) return false; const used = S.st.og?.[i] || S.phase !== 'pick' && c?.ids?.[i] === 'z'; return !used && gauges[i].n <= RULE.last && gauges[i].n > 0; };
const sync = () => { deck.sync(hand(0), S.st.sp?.[0] || 0, scene_(0)); S.reach = [reachT(S.st, 0), reachT(S.st, 1)]; if (S.ke && !S.ke.busy) ke.names(); };
const sideName = i => S.mode === 'net' ? ['あなた', '友達'][i] : i ? LEVELS[S.level].name : 'あなた';
function hud(first) { for (const i of [0, 1]) if (first) gauges[i].begin(sideName(i), crest(i), LIFE, S.won[i]); else gauges[i].won(S.won[i]); }
// その人だけの技：出した瞬間に、顔の帯と技の名が割り込む。二人同時なら、上と下に分かれる
function skillCut(sp, r) {
  const big = sp.some(i => r.ids[i] === 'z'), light = sp.every(i => r.ids[i] === 'g'); r.shown = true; snd.hush(); snd.brush(1.2); if (big) snd.sting('ougi', 1); else { snd.sting('glint', .8); snd.taiko(1, .9); } buzz(big ? [30, 30, 80, 20, 40] : [20, 30, 40]); const two = sp.length > 1, T = calm ? .30 : big ? 1.02 : light ? .42 : .60; for (const [k, i] of sp.entries()) { const y = two ? (k ? -.16 : .52) : portrait() ? .34 : .10, id = r.ids[i]; cut.go(i, { T, half: two ? .26 : (portrait() ? .27 : .38) * (big ? 1.25 : light ? .72 : 1), y, zoom: two ? 1.3 : (portrait() ? 1.3 : 1.42) * (big ? 1.14 : 1), x: portrait() ? -.30 : -.42, slot: k }); nameCut(k, i, id === 'z' ? CAST[S.who[i]].waza.s : id === 'g' ? '剛撃' : techName(i, id), y, T, id === 'z' ? '奥義' : ''); if (big) fx.petals(i, F[i].chestPos, 34, 1.5); }
  ramp([[T + .05, .03], [.22, .35], [.2, .7]]); wait(T * 1000).then(() => { snd.slash?.(); kick(0, 0, .9); });
}
function nameCut(k, i, text, y, T, sub) { const e = $('#cn' + k); e.hidden = false; e.className = 'cn c' + i; e.dataset.c = crest(i); e.style.top = `${50 - y * 50}%`; e.innerHTML = [...text].map(c => `<span>${c}</span>`).join('') + (sub ? `<small>${sub}</small>` : ''); e.setAttribute('aria-label', text); if (calm) { wait(T * 1000 + 250).then(() => { e.hidden = true; }); return; } animate(e.children, { opacity: [0, 1], scale: [2.3, 1], translateX: [i ? -70 : 70, 0], delay: stagger(55, { start: 90 }), duration: 200, ease: 'outExpo' }); animate(e, { opacity: [1, 0], translateX: [0, i ? 90 : -90], delay: T * 1000, duration: 220, ease: 'inQuad' }).then(() => { e.hidden = true; e.style.opacity = 1; e.style.transform = ''; }); }
/* ---------- 斬り合いの流れ ---------- 止まらない。一つの動きが決まると時の流れが遅くなり、その間に次の手を選ぶ。動いている途中に押した手は、ためておいて続けて出る。
   迷っていれば、やがて時は元に戻り、相手のほうから仕掛けてくる。その動き出しを見てから、返すこともできる */
const EAGER = [.16, .20, .22]; // 相手のほうから先に仕掛けてくる割合（門下生・剣客・達人）
const calmRing = () => deck.el.classList.remove('now');
// いまの一合が決まった：次の手を選べる
function open() {
  const r = S.clip; S.last = r; S.tail = r && S.t < r.end - .02 ? { c: r, t: S.t } : null; S.clip = null; S.st = r ? r.next : S.st; S.phase = 'pick'; S.show = null; S.first = null; S.pick = [null, null]; S.think = Infinity; Object.assign(pair, axis(S.st.p)); if (S.st.bound) S.c = 0; S.settled = !S.tail; sync(); deck.mark(null);
  const v = view(S.st, 0); say(`${S.st.bound ? '鍔を合わせている。' : v.D > FARD ? '間合いの外。' : '斬り合いの間合い。'}${S.st.fall[0] ? 'あなたは体勢を崩された。' : S.st.fall[1] ? '相手の体勢が崩れた。必ず斬れる。' : behind(S.st, 0) ? '守るしかない。' : ''}`);
  if (S.mode === 'net') { gauges[1].ket(false); net.turn(); } if (S.mode === 'solo') lean(true); if (S.ke) { ke.after(r); return; }
  if (S.st.fall[0] || S.st.fall[1]) { S.lead1 = false; S.buf = [null, null]; opening(); return; }
  if (S.lead1 && S.mode === 'solo') { S.lead1 = false; const m = S.foe.strike(S.st, false); if (m) { S.buf = [null, null]; S.pick = [null, m]; start1(S.st, 1); return; } } /* 相手のほうから、先に仕掛けてくる */ const [a] = S.buf; S.buf = [null, null]; if (a !== null) press(0, a);
}
// 崩れた：崩れた側は、何もできない。相手の一太刀を待つ
function opening() {
  const i = S.st.fall[0] ? 0 : 1, id = S.n; if (!i && ready(S.st, 0)) return; /* 崩されていても、奥義だけは出せる。出すかどうかは自分で選ぶ */ if (S.mode === 'net') { if (!i) wait(260).then(() => { if (S.n === id && S.phase === 'pick' && !S.pick[0]) { S.pick[0] = '_'; net.pick('_', S.tail ? (S.tail.t - S.last.to) * 1000 : 99999); } }); return; }
  if (S.mode === 'solo' && !i) wait(420).then(() => { if (S.n !== id || S.phase !== 'pick' || S.pick[1]) return; const m = S.foe.pick(S.st); S.pick = ['_', m]; run(now(), S.pick, null); });
}
// 相手が次の手を決める。体の重さと、動き出しの形が、先にわずかに見える。上の相手ほど、見せかけが混じる
function lean(first) {
  const f = S.foe, st = S.st, m = S.plan = f.pick(st), t = f.show(st, m), was = S.press[1], v = FEEL[t]; S.tell = onset(st, 1, t).p; S.tw = 0; S.press[1] = clamp(v, -1, 1); if (!first && Math.abs(was - S.press[1]) < .3) return;
  if (v > .4) { snd.bear(!st.bound); if (st.bound) { shake.a = Math.max(shake.a, .5); kick(-.4, -.1, .2); buzz([40, 20, 40]); } breathT[1] = .05; } else snd.yield(!st.bound);
}
// i=0 自分/黒 1=白 s=向き
function press(i, s) {
  if (i || S.skip || S.ke?.busy) return; if (S.phase === 'exec' && S.ke) return; if (S.phase === 'exec') { S.buf[i] = s; deck.mark(s, 'next'); buzz(8); snd.press?.(); return; }
  if (S.phase !== 'pick' && S.phase !== 'react' || S.pick[i]) return; const st = S.phase === 'react' ? S.base : now(); if (st.fall?.[i] && !ready(st, i)) return; const m = slotOf(st, i, s); if (!m) { deny(st, i, s); return; } snd.start(); buzz(14); S.pick[i] = m; deck.mark(s, 'sel'); if (S.mode === 'net') { gauges[1].muse(true); net.pick(m, S.tail ? (S.tail.t - S.last.to) * 1000 : 99999); return; }
  if (S.phase === 'react') { answer(); return; } if (st.fall?.[1 - i] && !ready(st, 1 - i)) { S.pick[1 - i] = '_'; run(st, S.pick, null); return; } const o = menu(st, 1), w = o.find(x => x.m === S.plan && x.ok) || o.find(x => x.s === SLOT[S.plan] && x.ok) || o.find(x => x.ok); S.pick[1] = S.ke ? S.plan : w.m; run(st, S.pick, null);
}
// 出せない手を押した：わけを、その札の上にひとこと
const WHY = { late: '体勢を乱された。守るだけ', weak: '体勢が足りない', twice: '続けては、かわせない', none: '目盛りが足りない', calm: '命が残り二つになった、次の一手で出せる', used: 'この一本では、もう出せない', bound: '鍔ぜり合いでは、出せない' };
function deny(st, i, s) { deck.mark(null); deck.no(s); snd.press?.(); const o = menu(st, i)[s], e = deck.p[s]?.getBoundingClientRect(); if (e) words.pop(e.left + e.width / 2, Math.min(e.top - 6, H - (ui || 0) - 26), WHY[o?.why] || WHY.weak, 1); }
const now = () => S.tail ? { ...resume(S.tail.c, S.tail.t, S.st.lag), lag: S.st.lag.slice(), k: S.st.k.slice(), b: S.st.b.slice() } : S.st;
// 一人だけが先に動き出す。もう一人は、それを見てから返せる
function start1(st, i) { S.base = st; S.first = i; const r = begin(st, i ? ['_', S.pick[1]] : [S.pick[0], '_'], null); S.phase = 'react'; S.clip = r; S.late = lateOf(r.m[i].hit); S.see = Math.max(S.late - .05, S.mode === 'solo' && !S.foe.guide ? .17 : 0); /* 太刀筋を見せない相手では、体の動きをもう少し見せてから止める */ if (i && S.mode === 'solo') { snd.near(.3); glint(1); gust = -.5; } { const q = nature(st, i, S.pick[i]); S.wide = q.atk && !q.dodge; if (q.atk && !S.st.fall?.[0]) guide.path(r, i, F[i].W, q, S.foe.guide); } sync(); deck.el.classList.toggle('now', i !== 0); }
function answer() { calmRing(); guide.off(); const i = 1 - S.first, L = S.late + Math.max(0, S.t - Math.max(S.see, S.late)), d = [0, 0]; d[i] = L; if (S.t > L + .03) keep(.09); run(S.base, S.pick, d, L); }
// 一合を計算し、続きの体勢と、相手の考えを用意する
function begin(st, ids, delay, at = 0, made) { // made=もう計算の済んだ一合（オンライン）
  const r = made || bout(st, ids, { delay }), sp = [0, 1].filter(i => /[sgyz]/.test(ids[i]) && !(at > 0 && i === S.first)); near1(r); talk(r, st); if (!made) r.next = r.win < 0 ? after(r) : null; if (r.win >= 0) finale(r, true); r.speed = 1; if (r.next && S.foe) { S.foe.think(r.next); if (S.lead1 = !S.ke && !r.next.fall[0] && !r.next.fall[1] && !behind(r.next, 1) && Math.random() < EAGER[S.level]) S.foe.plot(r.next); }
  if (!at) { const a = Math.min(.03, S.tail ? 0 : .03); keep(S.tail ? .07 : .10); S.t = a; } S.tail = null; if (sp.length) skillCut(sp, r); return r;
}
function near1(r) { for (const i of [0, 1]) { const [d, t, p] = r.near[i], j = 1 - i; if (r.ids[j] !== 'x' && d > 0 && t && d < .11 && !r.log.includes('parry' + j) && !r.dmg[j] && r.win !== i && r.win !== 2) r.ev.push({ t, type: 'near', who: i, pos: p }); } } // 紙一重
function run(st, ids, delay, at = 0, made) {
  const id = ++S.n, r = begin(st, ids, delay, at, made); S.turns++; $('#hint').hidden = true; S.phase = 'exec'; S.clip = r; S.buf = [null, null]; S.tell = null; S.press = [0, 0]; if (S.foe) S.foe.watch(st, ids[0]); S.show = { k: [0, 1].map(i => Math.max(.2, st.k[i] - costOf(st, i, ids[i]))), fall: [0, 0], sp: [0, 1].map(i => Math.max(0, st.sp[i] - (TECHS[ids[i]] || 0))) }; say(`${label(ids[0], 0)}と${label(ids[1], 1)}`);
  if (!at) { kick(0, -.08, .30); for (const i of [0, 1]) { const f = F[i], h = f.u.uFwd.value; f.lagV.x -= h.x * 1.2; f.lagV.z -= h.z * 1.2; f.lagV.y += .4; breathT[i] = Math.min(breathT[i], .12); } }
  if (r.win >= 0) finish(id, r, st);
}
const keep = T => { S.from = [poseA[0].slice(), poseA[1].slice()]; S.bl = 0; S.blT = T; };
// 毎コマ：時の流れと、手を選ぶ間の進み方
function flowStep(g, rdt) {
  if (S.phase === 'exec' && S.clip?.win < 0 && S.t >= S.clip.to) { open(); return; }
  if (S.phase !== 'pick') return; S.think -= rdt; const st = S.st; for (const i of [0, 1]) { if (st.lag[i] > 0 && S.think <= 0) st.lag[i] = Math.max(0, st.lag[i] - g); /* 先手は、選ぶあいだは消えない。迷いすぎて時が動き出すと、消えていく */ }
  if (!S.tail && !S.settled) { S.settled = true; const q = S.st, L = S.last; if (L && !L.intro) S.st = { ...settled(L), k: q.k, b: q.b, lag: q.lag.slice(), fall: q.fall, sp: q.sp }; S.foe?.think(S.st); sync(); } else if ((S.sy = (S.sy || 0) + rdt) > .22) { S.sy = 0; sync(); }
}
const need2 = 2; // 2本先取
async function finish(id, c, st) { // 命が尽きた
  const dbl = c.win === 2, w = dbl ? 0 : c.win, z = $('#waza'), gone = () => S.n !== id, at = t => until(() => S.t >= t || gone() || S.skip); S.skip = false; if (S.foe) S.foe.job = null; $('#hint').hidden = true; S.tech = c.sp.slice(); deck.close();
  await at(c.hit - .36); if (gone()) return; snd.song(''); if (!dbl) waza.show(z, /[sy]/.test(c.ids[w]) ? techName(w, c.ids[w]) : CAST[S.who[w]].waza[c.ids[w] === 'z' ? 's' : c.ids[w]] || CAST[S.who[w]].waza.k, w, crest(w)); snd.taiko(.7, 1.05); await until(() => S.t >= c.hit + .02 || gone()); if (gone()) return show('#waza', false); snd.sting('kime', .9); for (const i of [0, 1]) gauges[i].life(Math.max(0, c.life[i])); S.show = { k: c.k.map((v, i) => c.life[i] > 0 ? v : 0), fall: [0, 0], sp: c.sp.slice() }; c.told = true;
  half = .5; G.auto = true; S.skip = false; S.canSkip = true; await at(c.hit + .62); if (gone()) return show('#waza', false); snd.bell(); if (!dbl) { waza.cut(z); S.won[w]++; } hud(); const over = S.won[w] >= need2;
  if (!over) { await at(c.hit + 1.05); if (gone()) return; if (!S.skip) { nameCut(0, w, dbl ? '相打ち' : '一本', portrait() ? .30 : .16, 1.05, dbl ? '取り直し' : `${S.won[0]}－${S.won[1]}`); snd.taiko(1, .9); } await at(c.hit + 2.45); S.canSkip = false; if (gone()) return; bout_(id); return; }
  await at(c.hit + 1.9); S.canSkip = false; if (gone()) return;
  S.phase = 'end'; if (S.mode === 'net') net.done(); $('#again span').textContent = S.mode === 'net' ? 'ロビーへ' : 'もう一勝負'; words.clear(); show('#waza', false); G.auto = false; const p = F[w].chestPos; half = .9; shot({ tx: p.x + (w ? -.25 : .25), tz: p.z, ty: .56, w: portrait() ? 2.7 : 3.6, h: portrait() ? 2.9 : 2.75, az: G.az + (w ? 9 : -9), el: 0 });
  $('#kekka').classList.toggle('lost', w === 1); $('#kekka').classList.toggle('lf', w === 1); /* 倒れた側の、空いた所に書く */ show('#end'); ui = $('#end .box').offsetHeight * .92; top = side_ = 0; write($('#kekka'), w ? '負け' : '勝ち', { gap: 120, dur: 340 }); snd.brush(1); snd.sting(w ? 'lose' : 'win', w ? .85 : .8); { const id2 = S.n; wait(w ? 6200 : 5600).then(() => { if (S.n === id2 && S.phase === 'end') snd.song('title'); }); }
  if (!calm) animate('#end .box > *', { opacity: [0, 1], translateY: [18, 0], delay: stagger(60, { start: 160 }), duration: 320, ease: 'outCubic' }); $('#again').focus({ preventScroll: true }); c.loop = 0;
}
// 決着の見せ直し：結果の後ろで、角度を変えながら、ゆっくりもう一度
const tempo = u => u < -.16 ? .42 : u < .10 ? .11 : u < .55 ? .30 : .85, ANG = [[34, 5, 2.5, .10], [-38, -1, 2.2, 0], [8, 2, 1.75, .18], [58, 9, 2.7, .05]];
function again(c) {
  if (++c.loop > 6) { c.loop = -1; return; } c.again = true; S.t = Math.max(.02, c.hit - .66); fx.clear(); flow = []; stop = 0; swing[0] = swing[1] = 0; for (const f of F) { f.hit = 0; f.u.uBlood.value = 0; f.first = true; f.ghost.off(); } snd.soft(c.loop > 1 ? 0 : .34);
  const p = [0, 1].map(i => pose(c, i, c.hit, new Float64Array(KEYS.length))), a = axis(p), [az, el, w, dy] = ANG[(c.loop - 1) % ANG.length], q = portrait(); half = .2; G.auto = false; ui = $('#end .box').offsetHeight * .92; shot({ tx: a.x, tz: a.z, ty: .98 + dy, w: w * (q ? .86 : 1.15) + long() * .3, h: q ? w * .94 : w * .92, az: -a.yaw + az, el, roll: 0 }, true); for (const f of F) f.first = true; animate('#veil', { opacity: [.55, 0], duration: 260, ease: 'outQuad' });
}
const sweep = (mid, dir) => window.HOLD ? (mid(), Promise.resolve()) : (snd.brush(1.2), wipe($('#wipe'), mid, dir)); let busy = false;
const fresh = () => { snd.soft(1); S.bl = 1; S.tail = null; for (const q of jolt) q.a = q.w = 0; Object.assign(pair, { x: 0, z: 0, yaw: 0 }); for (const f of F) { f.hit = 0; f.u.uBlood.value = 0; f.ghost.off(); } fx.clear(); guide.clear(); words.clear(); cut?.clear(); flow = []; for (const k of [0, 1]) show('#cn' + k, false); };
async function duel(quick) { // 新しい勝負（2本先取）
  if (busy) return; busy = true; snd.start(); snd.ki(1); ++S.n; const from = !!S.ke; if (from) ke.leave(); if ((from || S.phase === 'title') && !await seat().catch(() => false)) { busy = false; return; } S.won = [0, 0]; S.tech = [0, 0]; S.foe = S.mode === 'solo' ? new Foe(S.level) : null; bout_(S.n, quick === true ? 1 : 0, true);
}
// 一本ごとの始まり。間を詰め、切り結んで、鍔ぜり合いから始まる
function bout_(id, quick = 1, fromMenu) {
  sweep(() => { busy = false; id = ++S.n; for (const q of ['#title', '#end', '#waza']) show(q, false); show('#hud'); show('#hand'); fresh(); $('#hint').hidden = true; S.st = S.mode === 'net' ? net.round() : start(arms(), S.tech); /* 技の目盛りは、次の一本へ持ち越す */ S.show = null; S.turns = 0; S.lead1 = false; gauges[1].ket(false); Object.assign(S, { c: 0, buf: [null, null], pick: [null, null], tail: null, tell: null, pace: 1, skip: false, canSkip: false, phase: 'exec' }); hud(true); if (fromMenu) deck.build(arms()[0]); sync(); deck.enter(); measure();
    S.t = quick ? 1.42 : .9; const st0 = S.st; S.clip = { ...S.intro, speed: 1, glare: !quick, next: st0, to: 2.44, end: 2.44, k: st0.k, intro: true }; half = .22; for (const i of [0, 1]) { pose(S.clip, i, S.t, poseA[i]); F[i].first = true; F[i].pose(poseA[i], 0); } G.auto = true; G.az = C.az = 0; bearing(0, true); follow(true); if (S.foe) S.foe.think(st0); snd.song(''); if (quick) snd.taiko(1, .8); else snd.sting('open', .9); });
}
/* ---------- 稽古 ---------- 一つできたら、次の決まりへ */
const ke = {
  async begin() { if (busy) return; busy = true; snd.start(); snd.ki(1); ++S.n; const me = S.who[0]; S.keep = S.who.slice(); S.who = [me, me === 'kuro' ? 'sui' : 'kuro']; $('#start span').textContent = '呼んでいます'; const ok = await seat().catch(() => false); $('#start span').textContent = '立ち合う'; if (!ok) { S.who = S.keep; busy = false; return; } loadIcons(arms()).catch(() => { }); S.mode = 'solo'; S.won = [0, 0];
    sweep(() => { busy = false; ++S.n; for (const q of ['#title', '#end', '#waza']) show(q, false); for (const q of ['#hud', '#hand', '#ke']) show(q); fresh(); document.body.classList.add('ke'); S.ke = { i: 0, L: lessons(arms()[0]), busy: true }; S.foe = dummy(); S.st = start(arms()); hud(true); gauges[1].nm.textContent = '稽古'; deck.build(arms()[0]); G.auto = true; this.set(0, true); deck.enter(); measure(); }); },
  // k番目を始める
  set(k, snap) {
    const q = S.ke, o = q.L[k], n = ++S.n; q.i = k; q.busy = false; q.miss = 0; S.foe.move = o.it; if (!o.go) { const d = o.d ?? reach1(stand(2, o.me || 'chu', 'chu', arms()), 0) - .12, st = o.bind ? start(arms()) : stand(d, o.me || 'chu', o.foe || 'chu', arms()); st.k = (o.k || [1, 1]).slice(); st.sp = [o.lv || 0, 0]; const at = snap ? { x: 0, z: 0, yaw: 0 } : axis(poseA); if (!snap) keep(.34); S.clip = S.tail = null; S.st = moveTo(st, at); /* いま立っている場所で、間合いと構えだけを整える */ S.c = 0; Object.assign(pair, axis(S.st.p)); }
    else { S.st.life = [LIFE, LIFE]; S.st.sp = [0, 0]; } gauges[0].begin('あなた', crest(0), LIFE, 0); gauges[1].begin('稽古', crest(1), LIFE, 0); Object.assign(S, { phase: 'pick', show: null, settled: true, first: null, pick: [null, null], buf: [null, null], think: o.go ? 1e9 : 0, tell: null, press: [0, 0], pace: 1 }); if (o.go) S.settled = !S.tail; sync(); deck.mark(null); if (snap) { bearing(0, true); follow(true); } lean(true);
    this.say(o.say, o.sub + (k === 0 && matchMedia('(hover:hover) and (pointer:fine)').matches ? '<br>札の角の文字のキーでも、出せる。' : ''), false); deck.want(o.want); if (o.first) wait(snap ? 900 : 620).then(() => { if (S.n !== n || S.phase !== 'pick') return; S.pick = [null, o.it]; start1(S.st, 1); });
  },
  // 言葉の中の手の名は、いま札に出ている名と同じにする（間合いが変わると、名も変わる）
  put(a, b) { const L = hand(0), f = t => t.replace(/\{(\d)\}/g, (_, i) => L[i].name); S.ke.txt = [a, b]; S.ke.nm = L.map(o => o.name).join(); $('#ke .t').innerHTML = f(a) + (b ? `<small>${f(b)}</small>` : ''); },
  names() { const q = S.ke; if (q.txt && hand(0).map(o => o.name).join() !== q.nm) this.put(...q.txt); },
  say(a, b, ok) { const q = S.ke; $('#ke .n').innerHTML = q.L.map((_, i) => `<i class="${i < q.i + ok ? 'on' : i === q.i ? 'now' : ''}"></i>`).join(''); this.put(a, b); $('#ke').classList.toggle('ok', ok); say($('#ke .t').textContent); if (!calm) animate('#ke .t', { opacity: [0, 1], translateY: [8, 0], duration: 240, ease: 'outCubic' }); },
  after(r) { // 一合が終わった：できていれば次へ。できなければ、同じ所をもう一度
    const q = S.ke, o = q.L[q.i], n = S.n, ok = o.ok(r); q.busy = true; const go = q.L[q.i + 1]?.go && ok; S.think = go ? 1e9 : 0; deck.want(null); if (ok) { snd.tick(); this.say(o.done, '', true); } wait(ok ? 1900 : 1250).then(() => { if (S.n !== n || S.ke !== q) return; if (!ok) { this.set(o.go ? q.i - 1 : q.i); return; } if (q.i + 1 < q.L.length) this.set(q.i + 1); else this.end(); });
  },
  end() { store.set('seen', true); deck.close(); show('#kg'); if (!calm) animate('#kg', { opacity: [0, 1], translateY: [30, 0], delay: 160, duration: 320, ease: 'outBack(1.4)' }); $('#kego').focus({ preventScroll: true }); $('#ke').classList.add('done'); },
  leave() { S.ke = null; S.foe = null; document.body.classList.remove('ke'); $('#ke').classList.remove('done', 'ok'); show('#kg', false); show('#ke', false); deck.want(null); if (S.keep) { S.who = S.keep; S.keep = null; } },
};
function title(first) {
  if (busy) return; const go = async () => { if (S.ke) { ke.leave(); await seat().catch(() => false); } busy = false; ++S.n; S.phase = 'title'; S.clip = null; ui = top = 0; G.auto = false; fresh(); half = .8; for (const q of ['#hud', '#end', '#hand', '#waza', '#hint']) show(q, false); show('#title'); snd.song('title'); pickers(); if (S.mode === 'net') room(); write($('#logo'), '離れ際', { gap: 260, dur: 620, start: first === true ? 200 : 380 }); shot(shots.title(), true); /* 題字と品書きを出してから、その大きさに合わせて二人を置く */ if (!calm) { animate('.menu > *', { opacity: [0, 1], translateY: [22, 0], delay: stagger(70, { start: 520 }), duration: 460, ease: 'outCubic' }); } };
  if (first === true) go(); else { busy = true; ++S.n; sweep(go, -1); }
}
/* ---------- 友達との対戦 ---------- 部屋で会い、剣士を選んで、二人とも「立ち合う」を押すと始まる */
const net = new Online({
  lobby: () => { if (S.phase === 'title') { room(); } },
  start: who => { awake(); S.who = who; loadIcons(arms()).catch(() => { }); until(() => !busy).then(() => duel()); },
  chosen: () => { if (S.phase === 'pick') gauges[1].ket(true); },
  go: (r, st, ids) => { gauges[1].ket(false); gauges[1].muse(false); run(st, ids, null, 0, r); },
  fix: st => { S.tail = null; S.st = st; keep(.12); sync(); },
  gone: was => { if (S.phase === 'title') room(); else if (S.mode === 'net' && S.phase !== 'end') title(); },
  quiet: b => { document.body.classList.toggle('faint', b); if (S.phase === 'title') room(); },
}), away = () => { net.leave(); S.mode = 'solo'; awake(); F[1]?.put(true, 1); document.body.classList.remove('lob', 'faint'); S.who = store.get('who', S.who); history.replaceState(null, '', location.pathname + location.search); seat().catch(() => false); };
function lobby(no) { if (busy || S.phase !== 'title') return; snd.start(); S.mode = 'net'; net.enter(no, S.who[0]); history.replaceState(null, '', '#' + no); $('#room').value = no; document.body.classList.add('lob'); pickers(); room(); awake(); }
let here = null; async function room() { // 部屋の様子を画面へ：待っているあいだは招待、友達が来たら「立ち合う」
  if (S.mode !== 'net') return; chips(); const f = net.foe, me = net.me; show('#lobw', !f); show('#start', !!f); $('#start span').textContent = me.ready ? '相手を待っています' : '立ち合う'; $('#start').classList.toggle('wait', me.ready); for (const [i, r] of [[0, me.ready], [1, f?.ready]]) $('#w' + i).classList.toggle('rdy', !!r);
  const came = f && here !== f.w, who = [me.w, f ? f.w : net.next(me.w)]; if (!f && here) F[1].put(false); S.who = who; loadIcons(arms()).catch(() => { }); plates(); half = .3; shot(shots.title()); if (!await seat().catch(() => false) || S.mode !== 'net' || S.phase !== 'title') return; F[1].put(!!net.foe, 1); plates(); shot(shots.title()); if (came && net.foe) { here = f.w; fx.petals(1, F[1].chestPos, 22, 1); glint(1); snd.brush(.8); snd.tick(); } if (!net.foe) here = null;
}
async function invite() { const url = location.origin + location.pathname + '?openExternalBrowser=1#' + net.room /* LINE の中の画面ではなく、いつものブラウザで開いてもらう */, b = $('#invite span'); snd.start(); try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ title: '離れ際', text: '斬り合いの誘いが届いた。', url }); return; } await navigator.clipboard.writeText(url); b.textContent = 'リンクを写しました'; } catch (e) { if (e?.name === 'AbortError') return; b.textContent = '番号を伝えてください'; } setTimeout(() => { b.textContent = '招待を送る'; }, 1800); }
$('#room').addEventListener('input', e => { const v = tidy(e.target.value); if (v !== e.target.value) e.target.value = v; if (v.length === 6 && v !== net.room) { net.enter(v, net.me.w); history.replaceState(null, '', '#' + v); e.target.blur(); room(); snd.tick(); } });
/* ---------- 剣士を選ぶ ---------- 足もとの名札で替える。一度呼んだ剣士は取っておく */
const pool = {}, actor = (id, i) => { const f = pool[id] ||= new Fighter(scene, id, back, CAST[id.replace('2', '')].arm); f.put(true, i); return f; }; let swapN = 0;
// 名札どおりの二人を立たせる。造形の読み込みがまだなら、終わるのを待つ
async function seat() {
  const who = S.who.slice(); await Promise.all(who.map(loadLook)); if (who.some((w, j) => w !== S.who[j])) return false; const L = looks(who); if (L.every((w, j) => F[j] === pool[w])) return true;
  for (const f of F) f.put(false); F = L.map(actor); meet(F[0], F[1]); S.intro = intro(arms()); fx.dress(L); S.st = start(arms()); for (const j of [0, 1]) { pose(S.intro, j, 0, poseA[j]); F[j].first = true; F[j].pose(poseA[j], 0); } return true;
}
async function swap(i, d) {
  if (S.phase !== 'title' || busy) return; if (S.mode === 'net') { if (i || net.me.ready) return; snd.start(); snd.brush(.8); net.who(net.next(net.me.w, d)); store.set('who', [net.me.w, net.next(net.me.w)]); await room(); fx.petals(0, F[0].chestPos, 18, .9); glint(0); return; } const id = IDS[(IDS.indexOf(S.who[i]) + d + IDS.length) % IDS.length], n = ++swapN; /* 同じ剣士どうしでもよい */ S.who[i] = id; store.set('who', S.who); snd.start(); snd.brush(.8); plates(i); loadIcons(arms()).catch(() => { }); const late = setTimeout(() => { if (n === swapN) $('#w' + i).querySelector(':scope > small').textContent = '呼んでいます'; }, 160);
  const ok = await seat().catch(() => false); clearTimeout(late); if (!ok || n !== swapN || S.phase !== 'title') return; plates(); half = .34; shot(shots.title()); fx.petals(i, F[i].chestPos, 18, .9); glint(i); snd.tick();
}
// 名札：読み（役）・名・武器。替えた直後は、その人の技を一行で添える
function plates(hot = -1) { for (const i of [0, 1]) { const c = CAST[S.who[i]], e = $('#w' + i); e.dataset.c = crest(i); e.querySelector(':scope > small').textContent = ['あなた', S.mode === 'net' ? '友達' : '相手'][i]; const none = i && S.mode === 'net' && !net.foe; e.classList.toggle('none', none); e.querySelector('strong').textContent = none ? '…' : c.name; e.querySelector('p').innerHTML = none ? '待っています' : `${c.armName}<small>${c.trait}</small>`; if (i === hot && !calm) animate(e.querySelector('strong'), { scale: [1.5, 1], opacity: [0, 1], duration: 240, ease: 'outExpo' }); } if (hot >= 0) $('#lnote').textContent = `${CAST[S.who[hot]].skill}…${CAST[S.who[hot]].does}`; }
function placePlates() { const L = stacked() ? W : Math.min(W, $('.menu').getBoundingClientRect().left); for (const i of [0, 1]) { const e = $('#w' + i), w = e.offsetWidth / 2, p = F[i].chestPos; a0.set(p.x, 0, p.z).project(cam); e.style.transform = `translate(${Math.round(clamp((a0.x * .5 + .5) * W, w + 6, L - w - 6) - w)}px,${Math.round((-a0.y * .5 + .5) * H + (stacked() ? 14 : 4))}px)`; } }
// 剣士の札：押すだけで選べる（ロビー）
function chips() { const e = $('#cast'); e.hidden = S.mode !== 'net'; if (e.hidden) return; e.innerHTML = IDS.map(id => `<button data-k="${id}" data-c="${CAST[id].crest}" class="${net.me?.w === id ? 'on' : ''}" aria-pressed="${net.me?.w === id}" ${net.me?.ready ? 'disabled' : ''}><b>${CAST[id].name}</b><small>${CAST[id].armName}</small></button>`).join(''); }
async function choose(id) { if (S.phase !== 'title' || busy || S.mode !== 'net' || net.me.ready || net.me.w === id) return; snd.start(); snd.brush(.8); net.who(id); store.set('who', [id, net.next(id)]); await room(); fx.petals(0, F[0].chestPos, 18, .9); glint(0); }
function pickers() { document.body.classList.toggle('lob', S.mode === 'net'); show('#start'); show('#lobw', false); if (S.mode !== 'net') { $('#start span').textContent = '立ち合う'; $('#start').classList.remove('wait'); for (const i of [0, 1]) $('#w' + i).classList.remove('rdy'); } $('#levels').innerHTML = LEVELS.map((l, i) => `<button data-l="${i}" class="${S.mode === 'solo' && S.level === i ? 'on' : ''}" aria-pressed="${S.mode === 'solo' && S.level === i}">${l.name}</button>`).join(''); $('#lnote').textContent = LEVELS[S.level].note; plates(); chips(); }
function help() { $('#dlg .hp').innerHTML = helpHTML(arms()[0]); ink($('#dlg')); $('#dlg').showModal(); $('#dlg').scrollTop = 0; $('#close').focus({ preventScroll: true }); }
/* ---------- 入力 ---------- 触れた瞬間に出る（指を離すのを待たない） */
for (const k of ['pointerup', 'touchend', 'keydown']) addEventListener(k, () => snd.start(), { passive: true }); // 音は、はじめに触れたときに起こす（題名の曲も、そこから鳴る）
let downT = -1e9; document.addEventListener('pointerdown', e => { if (S.canSkip) { S.skip = true; return; } if (!playing() || !e.target.closest?.('#hand')) return; e.preventDefault(); if (e.timeStamp - downT < 160) return; /* 指が二本ふれても、一手だけ */ const s = deck.near(e.clientX, e.clientY); if (s !== null) { downT = e.timeStamp; press(0, s); } });
// 長押しのメニュー・二本指や二度押しの拡大・文字の選択は、遊んでいる間に出ないようにする（番号を打つ所だけは、貼り付けのために残す）
const typing = e => e.target.closest?.('#room'); for (const k of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart']) document.addEventListener(k, e => { if (!typing(e)) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && !e.target.closest?.('dialog')) e.preventDefault(); }, { passive: false }); let tapT = 0; document.addEventListener('touchend', e => { const t = e.timeStamp; if (t - tapT < 320 && !e.target.closest?.('button,a,input,dialog,#hand')) e.preventDefault(); tapT = t; }, { passive: false });
addEventListener('beforeunload', e => { if (S.mode === 'net' && playing()) e.preventDefault(); }); // 対戦の途中で、うっかり閉じない
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) { if (S.phase === 'title' && e.target.closest('#title,#view') && !e.target.closest('.menu,h1')) { const x = e.clientX / W * 2 - 1, y = 1 - e.clientY / H * 2; for (const i of [0, 1]) { a0.copy(F[i].chestPos).project(cam); b0.copy(F[i].headPos).project(cam); if (Math.abs(x - a0.x) * W < 130 && y < b0.y + .12 && y > a0.y - (b0.y - a0.y) * 3) { swap(i, 1); break; } } } return; } if (t.dataset.w !== undefined) { const [i, d] = t.dataset.w.split(',').map(Number); swap(i, d); return; } if (t.dataset.k) { choose(t.dataset.k); return; } if (t.dataset.s !== undefined) { if (e.detail === 0 && playing()) press(0, +t.dataset.s); return; } // 読み上げソフトやキーで押したとき
  if (t.dataset.l !== undefined) { S.mode = 'solo'; S.level = +t.dataset.l; store.set('level', S.level); snd.start(); snd.tick(); pickers(); return; }
  ({ start: () => S.mode === 'net' ? (snd.start(), snd.tick(), net.ready(!net.me.ready)) : store.get('seen', false) ? duel() : ke.begin(), keiko: () => ke.begin(), keiko2: () => { $('#dlg').close(); S.phase === 'end' || S.phase === 'title' ? ke.begin() : 0; }, kego: () => duel(), kesk: () => { store.set('seen', true); duel(); }, again: () => S.mode === 'net' ? title() : duel(true), quit: () => { if (S.mode === 'net') { if (playing() && !(performance.now() - quitT < 2600)) { quitT = performance.now(); const e = $('#hint'); e.textContent = 'もう一度押すと、部屋を出る。'; e.hidden = false; setTimeout(() => { if (S.mode === 'net') e.hidden = true; }, 2500); return; } quitT = -9e9; $('#hint').hidden = true; away(); } title(); }, friend: () => lobby(newRoom()), invite, out: () => { away(); pickers(); shot(shots.title()); }, how: () => help(), close: () => $('#dlg').close(), snd: () => { snd.set(!snd.on); store.set('sound', snd.on); toggles(); }, bld: () => { S.blood = !S.blood; fx.bloodOn = S.blood; store.set('blood', S.blood); toggles(); }, mus: () => { snd.setMusic(!snd.music); store.set('music', snd.music); toggles(); }, mot: () => { calm = !calm; setCalm(calm); store.set('calm', calm); toggles(); } })[t.id]?.();
});
const KEYMAP = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 4, ArrowLeft: 5, Space: 4, Digit1: 7, Digit2: 8, Digit3: 9 }; [...'JKL-ASDUIO'].forEach((k, s) => { KEYMAP['Key' + k] = s; }); // 右手=攻める・技 左手=守る
addEventListener('keydown', e => { if (e.repeat || $('#dlg').open) return; if (S.canSkip) { S.skip = true; return; } const s = KEYMAP[e.code]; if (!playing() || s === undefined || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); press(0, s); });
function toggles() { $('#snd').textContent = snd.on ? '音 あり' : '音 なし'; $('#mus').textContent = snd.music ? '曲 あり' : '曲 なし'; $('#bld').textContent = S.blood ? '血 あり' : '血 なし'; $('#mot').textContent = calm ? '動き ひかえめ' : '動き ふつう'; }
let quitT = -9e9, lamp = null; const awake = async () => { try { if (S.mode === 'net' && !document.hidden && (!lamp || lamp.released)) lamp = await navigator.wakeLock?.request('screen'); else if (S.mode !== 'net') { lamp?.release(); lamp = null; } } catch { } }; // 友達との対戦では、考えている間に画面が消えないようにする
document.addEventListener('visibilitychange', () => { if (snd.c) document.hidden ? snd.c.suspend() : snd.c.resume(); awake(); });
/* ---------- 始動 ---------- */
let last = 0, acc = [];
function loop(now) { if (window.HOLD) return; requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .05); try { frame(dt); } catch (e) { if (!loop.told) { loop.told = true; console.error(e); } } draw();
  acc.push(raw); if (acc.length > 90) { const m = acc.slice().sort((a, b) => a - b)[45]; acc = []; if (m > .024 && ratio > .9) { ratio = Math.max(.9, ratio * .84); size(); } } } // 重いときは解像度を下げる
(async () => { try { size(); loadIcons(arms()); await loadBody(p => { $('#prog').style.transform = `scaleX(${p})`; }); await Promise.all(S.who.map(loadLook)); world = makeWorld(R, scene, low); fx = new FX(scene, world.puffT); guide = new Guide(scene); fx.bloodOn = S.blood; fx.dress(looks(S.who)); F = looks(S.who).map(actor); meet(F[0], F[1]); S.intro = intro(arms()); toggles(); S.st = start(arms()); cut = new Cutin(R, shared, scene, back, F, () => looks(S.who)); title(true); frame(.016); for (const b of fx.booms) b.m.visible = true; fx.moon.visible = true; for (const f of F) f.ghost.show(true); for (const s of fx.spins) s.m.visible = true; await R.compileAsync(scene, cam); await R.compileAsync(back, cam); for (const q of cut.slots) q.m.visible = true; await R.compileAsync(cut.sc, cut.oc); cut.clear(); for (const p of ['kg', 'mg']) { const r = bout(stand(1.4, 'chu', 'jo', arms()), [...p]); if (r.win >= 0) finale(r); } // 計算の通り道を温めておく（はじめの決着で引っかからないように）
 fresh(); draw(); $('#loading').remove(); $('#start').disabled = false; $('#start span').textContent = '立ち合う'; if (!canNet()) { const e = $('#friend'); e.outerHTML = '<a id="friend" class="start sub" href="https://109mei.github.io/hanaregiwa/" target="_blank" rel="noopener"><span>友達と対戦</span></a>'; } document.body.classList.add('ready'); shot(shots.title(), true); document.fonts?.ready.then(() => { if (S.phase === 'title') { half = .3; shot(shots.title()); } }); requestAnimationFrame(t => { last = t; loop(t); }); { const no = tidy(location.hash); if (canNet() && no.length === 6) lobby(no); } }
  catch (e) { console.error(e); $('#loading').textContent = '3Dの表示を始められませんでした。別のブラウザで開くと動くことがあります。'; } })();
window.GAME = { S, net, room, lobby, ke, press, open, run, start1, guide: () => guide, words, now, finish, nameCut, cut: () => cut, skillCut, ramp, F: () => F, C, G, pair, cam, scene, R, frame, lean, duel, title, fx: () => fx, snd, shot, shots, deck, gauges, measure, sync, follow, help, setUi: v => { ui = v; if (!v) top = side_ = 0; }, render: draw };
