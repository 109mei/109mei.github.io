// 進行・カメラ・画面。決まりと動きは fight.js、相手の考えは ai.js
import { lanes, laneAt } from './lanes.js?v=12250238';
import * as THREE from 'three';
import { animate, stagger } from 'animejs';
import { helpHTML } from './help.js?v=12250238';
import { infoHTML, ownHTML } from './info.js?v=12250238';
import { Hand, Words, Gauge, loadIcons, write, logo, wipe, setCalm, setCrest } from './ui.js?v=12250238';
import { dep, gpu } from './shared.js?v=12250238';
import { Fighter, meet, loadBody, loadLook, shared, KEYS, K, BLADE } from './fighter.js?v=12250238';
import { start, bout, after, resume, settled, menu, options, pose, room as spare, ready, intro, SLOT, RULE, MOVES, OWN, eff, typeOf, cost, move, reaches, flies, lifeOf, BUILD, sz, LIFE, isTech, EDGE } from './fight.js?v=12250238';
import { wrap, kin, pts, bladeAxes } from './duel.js?v=12250238';
import { finale } from './scene.js?v=12250238';
import { ARMS as WPN } from './arms.js?v=12250238';
import { fitTo } from './size.js?v=12250238';
import { makeStage } from './stage.js?v=12250238';
import { FX } from './fx.js?v=12250238';
import { Sound } from './audio.js?v=12250238';
import { Foe, LEVELS, loadMind } from './ai.js?v=12250238';
import { CAST, IDS, HUE, looks, crestOf } from './cast.js?v=12250238';
import { Knives } from './knife.js?v=12250238';
import { ACTS } from './acts.js?v=12250238';
import { Preview } from './preview.js?v=12250238';
import { Cutin } from './cutin.js?v=12250238';
import { makeFire } from './fire.js?v=12250238';
import { course, dummy } from './keiko.js?v=12250238';
import { Online } from './online.js?v=12250238';
import { Select } from './select.js?v=12250238';
import { canNet, newRoom, tidy } from './net.js?v=12250238';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), Q = new URLSearchParams(location.search);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('hanaregiwa.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hanaregiwa.' + k, JSON.stringify(v)); } catch { } } };
let calm = store.get('calm', matchMedia('(prefers-reduced-motion:reduce)').matches); setCalm(calm);
setCrest(w => HUE[IDS.find(k => CAST[k].arm === w)]?.motif ?? 0); const arms = () => S.who.map(w => CAST[w].arm), skin = i => looks(S.who)[i], crest = i => crestOf(S.who, i);
/* ---------- 準備 ---------- */
const low = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
const no3D = () => { $('#loading').textContent = 'このブラウザでは3Dを表示できません。別のブラウザで開くと、遊べることがあります。'; $('#start span').textContent = '遊べません'; $('#friend').hidden = true; }, make3D = o => { try { return new THREE.WebGPURenderer(o); } catch (e) { no3D(); throw e; } };
const R = make3D({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance', forceWebGL: Q.has('gl') }); try { await R.init(); } catch (e) { no3D(); throw e; } gpu.on = !!R.backend.isWebGPUBackend; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.NoToneMapping; // WebGPU で描く。使えない端末では、同じ塗りが自動で WebGL 2 になる（?gl を付けると、わざとそちらで動く）
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 120), snd = new Sound();
let W = 1, H = 1, ui = 0, F, world, fx, knives, cut, prev, ratio = Math.min(devicePixelRatio || 1, low ? 1.6 : 2);
const back = new THREE.Scene(); // 二人の奥行きだけを先に描く場面（shared.js の dep へ）
import { post } from './post.js?v=12250238'; // 描く順番と仕上げ（にじみ・奥のぼけ・映り込み・色）。画質の段階は gfx.js
function size() { W = innerWidth; H = innerHeight; R.setPixelRatio(post.ratio(ratio)); R.setSize(W, H, false); const w = R.domElement.width, h = R.domElement.height; dep.setSize(w, h); shared.uScr.value.set(1 / w, 1 / h, 1, 1); }
function draw(to = null) { shared.uScr.value.z = cam.projectionMatrix.elements[5] * R.domElement.height / 2; shared.uCam.value.set(cam.near, cam.far); if (F) for (const f of F) f.flush(R); R.setRenderTarget(dep); R.render(back, cam); return post.draw(R, { scene, back, cam, world, fx, F, cut, to }); } // to=描く先（ふだんは画面。確かめる道具だけが、別の絵へ描く）。返り値 'srgb'＝画面の色に直したあとの値
addEventListener('resize', () => { size(); if (F && S.phase === 'title') { if (sel.open) framing(); else { half = .2; shot(shots.title()); } } else if (F && playing()) measure(); });
/* ---------- 状態 ---------- */
const S = { phase: 'load', who: (w => Array.isArray(w) && w.length === 2 && w.every(x => CAST[x]) ? w : ['kuro', 'shiro'])(store.get('who', null)), st: null, pick: [null, null], buf: [null, null], won: [0, 0], pace: 1, think: 0, first: null, mode: 'solo', level: store.get('level', 0), clip: null, t: 0, press: [0, 0], pp: [0, 0], pv: [0, 0], str: 0, c: 0, foe: null, blood: store.get('blood', true), buzz: store.get('buzz', true), n: 0, turns: 0, bl: 1, blT: .2, from: null, next: null, tail: null, show: null, tech: [0, 0], alt: 1 };
const buzz = p => { if (S.clip?.again || !S.buzz) return; try { navigator.vibrate?.(p); } catch { } };
snd.setVol(store.get('sv', store.get('sound', true) ? 8 : 0)); snd.setMusic(store.get('mv', store.get('music', true) ? 7 : 0));
const poseA = [new Float64Array(KEYS.length), new Float64Array(KEYS.length)], tmp = new Float64Array(KEYS.length);
/* ---------- カメラ ---------- 見せたい幅と高さから距離を決める */
const C = { tx: 0, ty: 1.15, tz: 0, w: 1.7, h: 1.6, az: 0, el: 3, roll: 0 }, G = { ...C }, shake = { a: 0, x: 0, y: 0 }, kk = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; let half = .22, uiC = 0, uiT = 0, uiS = 0, top = 0, side_ = 0, narrow = 0, uiN = 0; // ui=下 top=上 の、札や目盛りが占める高さ。横に持ったスマホでは札を左右の端に縦に並べる：narrow=左右から同じだけ狭める幅 side_=右だけ余分に占める幅
const kick = (x, y, z = 0) => { if (calm || S.clip?.again) return; kk.vx += x; kk.vy += y; kk.vz += z * .45; };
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
  const a = poseA[0][K.rx], b = poseA[1][K.rx], p = portrait(), c = S.clip, d = Math.abs(b - a);
  G.w = Math.max(p ? 2.86 : 4.5, d + (p ? 1.16 : 2.5) + long() * .3) ; { const k = F.some(f => f.fr.b.size > 1.05) ? 1.11 : 1; G.h = (p ? 2.12 : 2.2) * k; G.ty = (p ? .98 : 1.02) * k; } /* 大柄な人がいるときは、頭が切れないように少し広く */ /* 技やとどめでも、寄ったり引いたりしない */ G.tz = 0; G.az = 0; G.el = 3.4; G.roll = 0; half = c?.win >= 0 || S.phase === 'end' ? .3 : .13;
  const free = Math.max(120, H - ui - top), vis = Math.max(G.w, G.h * (W - side_ - narrow) / free), lim = Math.max(0, EDGE + .42 - vis / 2); G.tx = clamp((a + b) / 2, -lim, lim); if (snap) Object.assign(C, G);
}
/* ---------- 姿勢 ---------- */
const nz = (t, s) => Math.sin(t * 7.3 + s) * .5 + Math.sin(t * 12.7 + s * 2.3) * .3 + Math.sin(t * 23.1 + s * 4.1) * .2; let clock = 0;
function idle() { // 向き合っているあいだ。止まって見える体にも、息と重心がある。体力が減ると、息が荒くなる。息の速さと揺れ方は人ごとに違う（acts_*.js の idle）
  const st = S.st;
  for (const i of [0, 1]) {
    const v = poseA[i], I = { rate: 2.1, bob: 1, sway: 1, lean: 0, blade: 1, tic: 0, ...ACTS[st.w[i]]?.idle }, down = st.fall?.[i], weak = down ? .8 : clamp((3.6 - st.life[i]) / 4, 0, .6), br = Math.sin(clock * (I.rate + weak * 2.2) + i * 1.9), bob = down ? 0 : Math.sin(clock * I.rate * 2 + i * 2.3) * I.bob, sd = side(i); if (S.tail) pose(S.tail.c, i, S.tail.t, v); else v.set(st.p[i]);
    F[i].breath = br * (.75 + .5 * weak); v[K.kp] += nz(clock * (.8 + weak * .9), i * 5) * (1.1 * I.blade + weak * 4.2) + br * .5; v[K.kw] += nz(clock * 1.1, 31 + i) * weak * 3; if (!down) { v[K.hy] -= .030 * weak; v[K.sp] += 5 * weak; v[K.np] += 3 * weak; }
    // 体の揺れ：腰の前後・左右・沈み、背中の傾き。手と武器は、体につながっているので、少し遅れて同じだけ動く（手だけが宙に止まって見えないように）
    const q = calm ? .4 : 1, B = t => { const b = Math.sin(t * (I.rate + weak * 2.2) + i * 1.9), o = down ? 0 : Math.sin(t * I.rate * 2 + i * 2.3) * I.bob * q, l = down || calm ? 0 : Math.sin(t * I.rate * .5 + i) * I.lean; return [.014 * o * I.sway, b * .004 - .009 * Math.abs(o), .022 * l, b * (.9 + weak * 1.8), 2.4 * l, -1.7 * l]; }, [bx, by, bz, bp, r0, r1] = B(clock); v[K.hx] += bx; v[K.hy] += by; v[K.hz] += bz; v[K.sp] += bp; v[K.np] -= br * .5; v[K.hr] += r0 + nz(clock * .6, 9 + i) * weak * 1.2; v[K.sr] += r1 + nz(clock * .8, 4 + i) * (.5 + weak);
    const arm = (lag, amp, x, y, z) => { const [hx, hy, hz, sp, hr, sr] = B(clock - lag), w = clock * I.rate - lag * 3 + i * 1.3, g = down ? 0 : amp * Math.min(1.3, .45 + .5 * I.blade) * q; v[x] += hx + .44 * Math.sin((sp + weak * 3) * .01745) + .007 * g * Math.sin(w * .83); v[y] += hy + br * (.008 + .008 * weak) + .008 * g * Math.sin(w * 1.31 + 1.1); v[z] += hz + .44 * Math.sin((hr + sr) * .01745) + .006 * g * Math.sin(w * .62 + 2); };
    arm(.09, 1, K.kx, K.ky, K.kz); arm(.13, 1.2, K.lx, K.ly, K.lz); arm(.13, 1.2, K.qx, K.qy, K.qz); if (!down) { const g = Math.min(1.4, .35 + .6 * I.blade) * q, w = (clock - .17) * I.rate + i * 1.3; v[K.kp] += 2.0 * g * Math.sin(w * 2 + 2.3 * i) * Math.min(1, I.bob + .25); v[K.kr] += 1.8 * g * Math.sin(w * .83); if (v[K.gl] < .5) v[K.lp] += v[K.lp] ? 2.2 * g * Math.sin(w * 2 - .6) : 0; } // 刃先は、手よりさらに遅れて揺れる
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
// 起きたことを、絵・音・振動・止め・カメラにする（中身は fire.js）。warp=止めのあと、当てた側だけ遅らせる時間
const aura = [0, 0], { FIRE, warp, skillCut, nameCut, call, again, tempo } = makeFire({ $, S, snd, side, pan, buzz, kick, hold, ramp, shock, lines, glint: i => glint(i), wait, until, gusts, arms, skin, crest, swing, breathT, portrait, long, pose, shot, G, cam, tally: (...a) => tally(...a), get words() { return words; }, get gauges() { return gauges; }, get F() { return F; }, get fx() { return fx; }, get knives() { return knives; }, get cut() { return cut; }, get calm() { return calm; }, get W() { return W; }, get H() { return H; }, get top() { return top; }, get ui() { return ui; }, set ui(v) { ui = v; }, set half(v) { half = v; }, set gust(v) { gust = v; }, set seq(v) { seq = v; }, set flow(v) { flow = v; }, set stop(v) { stop = v; }, set dusk(v) { dusk = v; } }); let dusk = 0; // dusk=まわりを沈めておく、残りの秒数（返しが決まったとき）
// 言葉：who=した人（2は両方） at=言葉を出す所 n=奪った命
function talk(r) {
  const L = [], put = (t, who, text, at = who, n = 0, sub = '') => L.push({ t, type: 'word', who, text, at, n, sub }), I = r.ids;
  for (const e of r.ev) { const i = e.who, j = 1 - i;
    if (e.type === 'parry') { if (I[i] === 'h') put(e.t, i, '弾いた'); }
    else if (e.type === 'broke') put(e.t + .04, j, '崩れた！', i);
    else if (e.type === 'clash') put(e.t, 2, 'ぶつかり合い');
    else if (e.type === 'evade') put(e.t, i, 'かわした');
    else if (e.type === 'miss') put(e.t, i, '空振り');
    else if (e.type === 'graze' || e.type === 'cut') put(e.t + .02, i, '−' + (e.n ?? r.dmg[j]), j, 1, r.how[i] === 'counter' ? 'カウンター' : e.wall ? '壁' : ''); }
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
// どちらに立っても、胸と顔が画面のこちらを向くように、一人ずつ左右を返して描く（fighter.js の turn）。左に立つ人は自分の右側が、右に立つ人は自分の左側がこちらに見えるので、構えで胸が開いている側と合わない人だけを返す。立つ所が入れ替わったら、すれちがう間に切りかえる
const OPEN = {}, openOf = a => OPEN[a] ??= (q => q[K.hw] + q[K.sw])(start([a, a]).p[0]); let leftOne = 0;
const facing = () => { const a = poseA[0], b = poseA[1], dx = b[K.rx] - a[K.rx], c = S.clip; if (Math.abs(dx) > .12) leftOne = dx > 0 ? 0 : 1; const w = [0, 1].map(i => (leftOne === i) === (openOf(F[i].W.id) < 0));
  if (a[K.rz] * b[K.rz] < -.02 && Math.abs(dx) < .95) { const k = Math.max(0, [0, 1].findIndex(i => c?.ids && move(F[i].W.id, c.ids[i])?.k === 'grab')); w[1 - k] = w[k]; } // つかんで回る間は、二人の奥行きがずれないよう、同じ向きにそろえる
  for (const i of [0, 1]) F[i].turn(w[i]); };
// 奥行きのずれ（lanes.js）：体・腕・武器が突き抜けないように、二人が画面の手前と奥へ半分ずつずれる。一合ごとに先に道すじを求めて、時刻に合わせて足す
const lane = { r: null, S: null, L: 0 }, posed = [new Float64Array(KEYS.length), new Float64Array(KEYS.length)];
function laneStep(dt) {
  const c = S.clip; if (F[0].first && F[1].first) { lane.L = 0; lane.r = null; } if (c && c !== lane.r) { lane.r = c; try { lane.S = lanes(c, [0, 1].map(i => F[i].W.id), [0, 1].map(i => openOf(F[i].W.id)), lane.L); } catch (e) { console.error(e); lane.S = null; } }
  const to = c ? (lane.S ? laneAt(lane.S, S.t) : 0) : S.tail && lane.S && S.tail.c === lane.r ? laneAt(lane.S, S.tail.t) : lane.L; lane.L += clamp(to - lane.L, -dt * 6, dt * 6);
  for (const i of [0, 1]) { const v = posed[i], z = lane.L / 2 * (i ? -1 : 1) * (F[i].flip ? -1 : 1); v.set(poseA[i]); v[K.rz] += z; v[K.fLz] += z; v[K.fRz] += z; }
}
// 速い振りでは、1コマのあいだの刃の通り道も、動きの記録から足す（弧が角ばらず、なめらかな三日月になる）
const subP = new Float64Array(KEYS.length), subK = pts(), trace = [0, 1].map(() => ({ c: null, n: 0, was: [V(), V()], now: [V(), V()], b: V(), e: V(), d: V() }));
function bladeAt(i, t, b, e) { const f = F[i], W = f.W, p = subP; pose(S.clip, i, t + warp(i), p); kin(p, subK); const x = bladeAxes(p)[0], y0 = W.pole ? W.len - W.blade * 1.05 : .10, L = W.len + p[K.ex], tx = W.tipx || 0; for (const [o, y, q] of [[b, y0, 0], [e, L, tx]]) { const v = fitTo(W.id, p, [0, 1, 2].map(j => subK.b[j] + subK.d[j] * y + x[j] * q), K); o.set(v[0], v[1], f.flip ? -v[2] : v[2]); } }
function sweepTrail(i, on, t0, t1, g) {
  const f = F[i], q = trace[i]; if (!S.clip) { q.c = null; fx.trail(i, on, f.base, f.tip); return; } bladeAt(i, t1, q.b, q.e); q.now[0].subVectors(f.base, q.b); q.now[1].subVectors(f.tip, q.e);
  if (on > 0 && q.c === S.clip && t1 > t0) { q.d.subVectors(f.tip, f.base).normalize(); const a = q.d.angleTo(q.last), n = Math.min(6, Math.ceil(a / .17)); fx.dtg = g / n; for (let k = 1; k < n; k++) { const u = k / n; bladeAt(i, t0 + (t1 - t0) * u, q.b, q.e); q.b.add(q.was[0].clone().lerp(q.now[0], u)); q.e.add(q.was[1].clone().lerp(q.now[1], u)); fx.trail(i, on, q.b, q.e, (1 - u) * g); } fx.trail(i, on, f.base, f.tip); fx.dtg = g; } else fx.trail(i, on, f.base, f.tip);
  q.c = S.clip; q.was[0].copy(q.now[0]); q.was[1].copy(q.now[1]); (q.last ||= V()).subVectors(f.tip, f.base).normalize();
}
let clipT = 0;
function frame(dt) {
  const rdt = dt; if (stop > 0) { stop -= dt; dt = 0; } let g = dt; lines.draw(rdt); cut?.update(rdt); if (flow.length) { g *= flow[0][1]; if ((flow[0][0] -= dt) <= 0) flow.shift(); } else if (slowT > 0) { slowT -= dt; g *= slow; } // flow=[長さ, 速さ] を順に
  clock += g; shared.uTime.value += dt * .9 + g * .1; shared.uBoil.value = Math.floor(clock * 12); gust *= 2 ** (-g / .38); { const w = calm ? 0 : gust * .16; shared.uWind.value.set(w, 0, .05); }
  clipT = S.t; if (S.clip) {
    const p0 = S.t, c = S.clip; S.t += g * (c.again ? tempo(S.t - c.hit) : c.speed ?? 1); if (S.phase === 'end' && c.loop >= 0 && !calm && S.t >= (c.loop ? c.hit + 2.2 : c.end - .1)) { again(c); return; } if (c.job && c.job.step(S.t > c.job.need - .15 ? 1e9 : 28)) c.job = null; // 倒れる体の計算は、斬るまでの間に少しずつ進めておく
    if (c.win >= 0 && !c.again && !c.pre && S.t >= c.hit - .36) { c.pre = true; if (c.win < 2) glint(c.win); snd.hush(); if (c.win < 2 && !calm) ramp([[.10, .22], [.42, .5]]); else hold(.05, .5, .11); } // とどめの前：二人が見えるまま、振り出しをゆっくり見せる
    for (const e of c.ev) if (e.t > p0 && e.t <= S.t) fire(e);
    for (const i of [0, 1]) pose(c, i, S.t + warp(i), poseA[i]);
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
  facing(); laneStep(rdt); for (const i of [0, 1]) { const f = F[i]; f.pose(posed[i], g > 0 ? g : 0, rdt); f.ghost.update(S.phase === 'pick' ? Math.max(g, rdt * .8) : g); if (swing[i] > 0) swing[i] -= g; if (g > 0) { const on = swing[i] > 0 ? Math.min(1, swing[i] / .06) : 0; sweepTrail(i, on, clipT, S.t, g); if (f.off) fx.trail(i + 2, on, f.base2, f.tip2, tech[i]); } if (f.hit) { const u = f.u.uBlood; u.value = Math.min(S.blood ? 1 : 0, u.value + g * 1.6); }
    breathT[i] -= g; if (breathT[i] < 0 && !f.hit) { breathT[i] = S.phase === 'title' ? 3 : 1.7 + Math.random() * 1.1; const d = lagV.set(1, 0, 0).transformDirection(f.B.head); fx.breath(f.headPos, d); } }
  { const c = S.clip, on = c?.win >= 0 && S.t > c.hit - .30 && S.t < c.hit + .16 ? (calm ? .4 : 1) : dusk > 0 ? (calm ? .3 : .82) : 0, d = shared.uDim; dusk = Math.max(0, dusk - rdt); d.value += (on - d.value) * (1 - 2 ** (-rdt / (on ? .035 : .16))); if (d.value < .004) d.value = 0; for (const t of shared.trees) t.material.color.setScalar(1 - .78 * d.value); for (const t of world.mist) t.material.opacity = .26 * (1 - d.value) * t.userData.k; }
  if (S.phase !== 'title' && G.auto) follow(); camera(dt, rdt); fx.update(g, cam); knives.update(g, cam); prev?.update(rdt); prev?.traps(S.phase === 'title' ? null : S.st, S.clip || S.tail?.c, S.clip ? S.t : S.tail?.t ?? 0, rdt); cut?.place(cam); { const a = F[0].chestPos, b = F[1].chestPos; world.update(dt, cam, (a.x + b.x) / 2); cornered(); } for (const i of [0, 1]) { const q = F[i].sword.userData.glint; if (q.value >= 0) { q.value += dt * 2.6; if (q.value > 1.15) q.value = -1; } }
  { if (seq.length && (seq[0][0] -= rdt) <= 0) seq.shift(); const q = seq[0], on = q ? 1 : 0; if (q) { shared.uInk.value.setRGB(...q[1]); shared.uBg.value.setRGB(...q[2]); } shared.uImp.value = on; for (const t of shared.trees) t.visible = !on; for (const t of world.mist) t.visible = !on && t.userData.k > .01; }
  beat(dt);
}
function beat(dt) { for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt || .008) <= 0) { const r = timers.splice(i, 1)[0].r; r(); } }
/* ---------- 画面 ---------- */
const deck = new Hand($('#hand')), gauges = [new Gauge($('#g0')), new Gauge($('#g1'))], words = new Words($('#tags'));
// 札の左上に出す、決まると起きること。[種類, 数]：life=減らす体力 fall=相手が崩れる ga=必殺ゲージがたまる
const EFF = { h: ['', 0], x: ['', 0], b: ['', 0], _: ['', 0] }; // 守る札には出さない（くわしい効果は、長押しで出る）
const crashes = (st, i, q) => { const f = st.w[1 - i], p = q.p > 0 && q.p < 9 ? Math.max(0, q.p + BUILD.push[sz(f)]) : q.p || 0, n = spare(st, 1 - i); return p >= 0 && (n <= 0 || n < p); }; // 崩すと、壁に叩きつけるか（判定は rules.js の strike と同じ）
const effect = (m, i) => { if (EFF[m]) return EFF[m]; const st = S.st, q = eff(st, i, m), wall = spare(st, 1 - i) <= 0, N = q.ty === 'N'; if (/[UW]/.test(q.ty)) return ['', 0]; if (st.fall?.[1 - i] && q.ty !== 'C') return ['life', Math.min(RULE.downMax, N ? Math.max(1, q.d) : q.d + 1)]; return !q.d ? N && !q.swap && crashes(st, i, q) ? ['life', RULE.crash] : ['', 0] : ['life', q.d + (q.ty !== 'C' && !N && wall ? RULE.wall : 0)]; };
const NAME = { h: '弾く', x: 'かわす', b: '下がる', _: 'こらえる' };
const named = (m, i) => NAME[m] ?? move(arms()[i], m)?.n ?? ''; // 技の名前は、人ごとに違う（moves.js）
const hand = i => menu(S.st, i).map(o => ({ ...o, ic: o.m, ty: typeOf(arms()[i], o.m), c: move(arms()[i], o.m)?.c || 0, lf: move(arms()[i], o.m)?.lf || 0, up: !!eff(S.st, i, o.m) && eff(S.st, i, o.m) !== move(arms()[i], o.m), name: named(o.m, i), ef: effect(o.m, i), far: !reaches(S.st, i, o.m), fly: flies(S.st, i, o.m) })), // far=いまの間合いでは当たらない fly=小柄な相手の頭の上を通りすぎる
  slotOf = (st, i, s) => menu(st, i).find(o => o.s === s && o.ok)?.m;
const say = t => { $('#say').textContent = t; }; // 読み上げ用。画面には出さない
const show = (id, on = true) => { const e = $(id); e.hidden = !on; }, playing = () => S.phase === 'pick' || S.phase === 'exec', measure = () => { const h = $('#hand'), on = playing(), wide = H <= 520 && !portrait(), v = document.documentElement.style, g = on ? Math.round($('#g0').getBoundingClientRect().bottom) : 0; v.setProperty('--ht', g + 'px'); v.setProperty('--hh', (wide ? 0 : h.offsetHeight) + 'px'); top = on ? g - (portrait() ? 4 : 12) : 0; if (S.ke) { const e = $('#ke'); if (portrait() || H > 520) top = e.offsetTop + e.offsetHeight * (portrait() ? .72 : 1); } ui = on && !wide ? h.offsetHeight - 12 : 0; { const l = on && wide ? h.querySelector('.def')?.getBoundingClientRect().right + 8 : 0, q = on && wide ? W - h.querySelector('.tec')?.getBoundingClientRect().left + 8 : 0; narrow = Math.round(2 * l) || 0; side_ = Math.round(q - l) || 0; } }; // 上=ゲージ 下=手札 横に持ったスマホでは、左右の札のあいだへ寄せる
// 場面：open=相手が崩れた down=自分が崩れた
const scene_ = i => S.st.fall?.[i] ? ready(S.st, i) ? '' : 'down' : S.st.fall?.[1 - i] ? 'open' : '';
// 追い込まれて、超必殺を出せるか。傷が見えてから灯り、出した瞬間に消える
const brink = i => { const c = S.clip; if (S.phase === 'title' || !S.st || c?.win >= 0) return false; const used = S.st.og?.[i] || S.phase !== 'pick' && c?.ids?.[i] === 'z'; return !used && gauges[i].n <= RULE.last && gauges[i].n > 0; };
const sync = () => { deck.sync(hand(0), S.st.sp?.[0] || 0, scene_(0)); for (const i of [0, 1]) { gauges[i].stock(arms()[i] === 'whip' ? +!!S.st.q?.[i] : S.st.q?.[i]); } };
// 壁ぎわ：背中が壁につく人がいる側の、床と壁を赤く光らせ、足もとに札を出す
const egs = [0, 1].map(i => $('#eg' + i)); function cornered() {
  const live = playing() && S.st && !(S.clip?.win >= 0) && S.phase !== 'end', E = [0, 0]; for (const i of [0, 1]) { const x = F[i].chestPos.x, on = live && EDGE - Math.abs(x) < .56 + .34 && side(i) === (x > 0 ? -1 : 1), e = egs[i]; if (on) E[x > 0 ? 1 : 0] = 1; if (e.hidden === on) { e.hidden = !on; if (on && !calm) animate(e.firstElementChild, { scale: [1.7, 1], opacity: [0, 1], duration: 260, ease: 'outBack(1.8)' }); }
    if (on) { const r = x > 0; e.className = 'edge ' + (r ? 'r' : 'l'); a0.set(x + (r ? .30 : -.30), .02, .72).project(cam); const w = e.firstElementChild.offsetWidth / 2 + 16; e.style.transform = `translate(${clamp((a0.x * .5 + .5) * W, w, W - w).toFixed(1)}px,${((.5 - a0.y * .5) * H).toFixed(1)}px)`; } } world.end = E;
}
const sideName = i => i ? S.mode === 'net' ? '友達' : CAST[S.who[1]].name : 'あなた';
function hud(first) { for (const i of [0, 1]) if (first) { gauges[i].begin(sideName(i), crest(i), lifeOf(arms()[i]), S.won[i]); gauges[i].own(OWN[arms()[i]], arms()[i] === 'whip' ? 0 : S.st?.q?.[i] ?? 0, arms()[i]); } else gauges[i].won(S.won[i]); }
/* ---------- 戦いの流れ ---------- 二人が同時に一手ずつ出す。決まると、続きの動きを見ながら次の手を選べる。動いている途中に押した手は、ためておいて続けて出る。選ぶ時間に限りはない */
// いまの一合が決まった：次の手を選べる
function open() {
  const r = S.clip; S.last = r; S.tail = r && S.t < r.end - .02 ? { c: r, t: S.t } : null; S.clip = null; S.st = r ? S.tail || r.intro ? r.next : { ...r.next, p: settled(r).p } : S.st; S.phase = 'pick'; /* 技の名を見せるために「次を選べる時刻」が後ろへずれ、動きのほうが先に終わっていることがある。そのときは、終わりの姿を使う（途中の姿で固まらないように） */ S.show = null; S.pick = [null, null]; S.settled = !S.tail; sync(); deck.mark(null);
  say(S.st.fall[0] ? 'あなたは崩れた。' : S.st.fall[1] ? '相手が崩れた。' : '');
  if (S.mode === 'net') { gauges[1].ket(false); net.turn(); } else plan(); if (S.ke) { ke.after(r); return; }
  if (S.st.fall[0]) { S.buf = [null, null]; opening(); return; }
  const [a] = S.buf; S.buf = [null, null]; if (a !== null) press(0, a);
}
// 自分が崩れた：何もできない。相手の一太刀を待つ（追い込まれていれば、超必殺だけは出せる）
function opening() {
  const id = S.n; if (ready(S.st, 0)) return; if (S.mode === 'net') { wait(260).then(() => { if (S.n === id && S.phase === 'pick' && !S.pick[0]) { S.pick[0] = '_'; net.pick('_', S.tail ? (S.tail.t - (S.last.to0 ?? S.last.to)) * 1000 : 99999); } }); return; }
  wait(460).then(() => { if (S.n !== id || S.phase !== 'pick' || S.pick[0]) return; S.pick = ['_', S.plan]; run(now(), S.pick); });
}
// 相手が次の手を決める（こちらが選ぶ前に、もう決まっている）
const plan = () => { if (S.foe) S.plan = S.foe.pick(S.st); };
// i=0 自分（左） 1=相手 s=札の番号
function press(i, s) {
  if (i || S.skip || S.ke?.busy) return; if (S.phase === 'exec' && S.ke) return; if (S.phase === 'exec' && S.mode === 'net' && performance.now() - lockT < 450) { late(s); return; } /* 選びなおすつもりで押した手を、次の手として出さない */ if (S.phase === 'exec') { S.buf[i] = s; deck.mark(s, 'next'); buzz(8); snd.tick(.62); return; }
  const was = S.pick[i]; if (S.phase === 'pick' && was && was !== '_' && S.mode === 'net' && net.play && !net.free) { late(s); return; } if (S.phase !== 'pick' || was && !(S.mode === 'net' && net.free)) return; /* 友達との対戦では、相手が選び終わるまで、何度でも選びなおせる */ const st = now(); if (st.fall?.[i] && !ready(st, i)) return; const m = slotOf(st, i, s); if (!m) { deny(st, i, s); return; } if (m === was) return; snd.start(); buzz(14); S.pick[i] = m; deck.mark(s, 'sel'); if (S.mode === 'net') { gauges[1].muse(true); net.pick(m, S.tail ? (S.tail.t - (S.last.to0 ?? S.last.to)) * 1000 : 99999); if (!was) again_(); return; }
  S.pick[1] = S.plan; run(st, S.pick);
}
// 友達との対戦で、二人とも決まったあとに押した：間に合わなかったことを知らせる
let lockT = -1e9; const late = s => { if (SLOT[S.pick[0]] === s) return; deck.no(s); snd.tick(.62); const e = $('#hint'), n = S.n; e.textContent = '二人とも決まったので、もう選びなおせない。'; e.hidden = false; wait(1500).then(() => { if (S.n === n) e.hidden = true; }); };
// 出せない手を押した：わけを、その札の上にひとこと
const WHY = { none: '必殺ゲージが足りない。', calm: `必殺ゲージが${RULE.zcost}つたまるか、体力が${RULE.last}以下になると出せる。`, used: '超必殺は、勝負を通して1回だけ。もう使った。', wall: '壁を背にしていて、下がれない。', empty: 'クナイを使いきった。かわすが決まると、1本拾う。', out: '投げた輪が、まだ戻っていない。', set: '罠は、もう置いてある。', full: '力は、もういっぱい。', blood: '体力が足りない。', back: '背中を取られているので、出せない。', down: '崩れて、動けない。' };
function deny(st, i, s) { if (!S.pick[i]) deck.mark(null); deck.no(s); snd.tick(.62); peek(s); const n = ++denyN; wait(2.4e3).then(() => { if (n === denyN && !held?.open) peek(null); }); } let denyN = 0;
/* ---- 札の詳しい説明 ---- 長押し（マウスは、かざすだけ）で出る。出せない札は、押すとわけも出る */
const info = $('#info'); let held = null, hov = 0, hovS = null;
function peek(s) { const o = s === null || !playing() || !S.st ? null : hand(0)[s]; info.hidden = !o; deck.touch(o ? s : null, 'peek'); if (!o) { prev?.hide(); return; } const st = S.st, w = menu(st, 0)[s]; info.innerHTML = infoHTML(st, 0, o, w.ok ? '' : WHY[w.why] || ''); if (S.phase === 'pick' && !st.fall?.[0]) prev?.show(now(), 0, o.m, F[0], F[1], looks(S.who)[0]); else prev?.hide(); }
// その人だけの力の説明：体力の下の名前に触れると出る（マウスは、重ねているあいだ）
let abT = 0; function ability(i, on = true) { ++abT; if (!on) { info.hidden = true; return; } info.innerHTML = ownHTML(arms()[i], CAST[S.who[i]].name); info.hidden = false; prev?.hide(); }
for (const i of [0, 1]) { const b = gauges[i].ab; b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && ability(i)); b.addEventListener('pointerleave', e => e.pointerType === 'mouse' && ability(i, false)); b.addEventListener('click', e => { e.stopPropagation(); ability(i); const n = abT; wait(3600).then(() => { if (n === abT) info.hidden = true; }); }); }
// 選んだあと、相手を待っているあいだ：はじめの数回だけ、選びなおせることを知らせる
function again_() { const k = store.get('again', 0); if (k > 2) return; store.set('again', k + 1); const e = $('#hint'), n = S.n; e.textContent = '相手が選び終わるまで、選びなおせる。'; e.hidden = false; wait(2600).then(() => { if (S.n === n) e.hidden = true; }); }
const now = () => S.tail && !S.tail.c.intro ? { ...S.st, p: resume(S.tail.c, S.tail.t).p } : S.st;
// 一合を計算し、続きの体勢を用意する
function begin(st, ids, made) { // made=もう計算の済んだ一合（オンライン）
  const r = made || bout(st, ids), sp = [0, 1].filter(i => isTech(ids[i])); talk(r); if (!made) r.next = r.win < 0 ? after(r) : null; if (r.win >= 0) finale(r, true); r.speed = 1; keep(S.tail ? .07 : .10); S.t = 0; S.tail = null; if (sp.length) skillCut(sp, r); return r;
}
function run(st, ids, made) {
  const id = ++S.n, r = begin(st, ids, made); S.turns++; $('#hint').hidden = true; peek(null); S.phase = 'exec'; S.clip = r; S.buf = [null, null]; S.foe?.watch(st, ids[0]); S.show = { fall: st.fall.slice(), sp: [0, 1].map(i => Math.max(0, st.sp[i] - (cost(st, i, ids[i]) || 0))) }; say(`${named(ids[0], 0)}と${named(ids[1], 1)}`);
  kick(0, -.08, .30); for (const i of [0, 1]) { const f = F[i], h = f.u.uFwd.value; f.lagV.x -= h.x * 1.2; f.lagV.z -= h.z * 1.2; f.lagV.y += .4; breathT[i] = Math.min(breathT[i], .12); }
  if (r.win >= 0) finish(id, r, st).catch(e => { console.error(e); onward(id, r); });
}
// 決着のあとが、何かの失敗で進まないとき：見せ場をとばして、次のラウンドか結果へ
function onward(id, r) { if (S.n !== id || S.phase !== 'exec' || r.pushed) return; r.pushed = true; S.canSkip = S.skip = false; if (!r.told2 && r.win < 2) { S.won[r.win]++; r.told2 = true; } S.tech = r.sp.map(n => Math.max(n, RULE.sp0)); S.used = r.og.slice(); if (Math.max(...S.won) < need2) { bout_(id); return; } ++S.n; S.phase = 'end'; if (S.mode === 'net') net.done(); hud(); ending(); words.clear(); show('#call', false); G.auto = false; show('#end'); $('#kekka').textContent = r.win ? 'LOSE' : 'WIN'; }
const keep = T => { S.from = [poseA[0].slice(), poseA[1].slice()]; S.bl = 0; S.blT = T; };
// 毎コマ：次の手を選べるようにする
function flowStep(g, rdt) {
  if (S.phase === 'exec' && S.clip?.win < 0 && S.t >= S.clip.to) { open(); return; }
  if (S.phase === 'pick' && !S.tail && !S.settled) { S.settled = true; if (S.last && !S.last.intro) S.st = { ...S.st, p: settled(S.last).p }; }
}
const need2 = 2; // 2本先取
async function finish(id, c, st) { // 命が尽きた
  const dbl = c.win === 2, w = dbl ? 0 : c.win, gone = () => S.n !== id, at = t => until(() => S.t >= t || gone() || S.skip); S.skip = false; $('#hint').hidden = true; S.tech = c.sp.map(n => Math.max(n, RULE.sp0)); S.used = c.og.slice(); deck.close();
  await at(c.hit - .30); if (gone()) return; snd.song(''); await until(() => S.t >= c.hit + .02 || gone()); if (gone()) return; snd.sting('kime', .95); snd.voices('cheer', .85, .30); call('K.O.', 1.5, 'ko'); for (const i of [0, 1]) gauges[i].life(Math.max(0, c.life[i])); S.show = { fall: [0, 0], sp: c.sp.slice() }; c.told = true;
  G.auto = true; S.skip = false; S.canSkip = true; await at(c.hit + .62); if (gone()) return; snd.chime(S.won[0] + S.won[1]); if (!dbl) S.won[w]++; c.told2 = true; hud(); const over = S.won[w] >= need2;
  if (!over) { await at(c.hit + 2.3); S.canSkip = false; if (gone()) return; bout_(id); return; }
  await at(c.hit + 1.9); S.canSkip = false; if (gone()) return;
  S.phase = 'end'; if (S.mode === 'net') net.done(); ending(); words.clear(); show('#call', false); G.auto = false; const p = F[w].chestPos; half = .9; shot({ tx: clamp(p.x + (w ? -.25 : .25), -EDGE + 1, EDGE - 1), tz: p.z, ty: .56, w: portrait() ? 2.7 : 3.6, h: portrait() ? 2.9 : 2.75, az: w ? 7 : -7, el: 0 });
  $('#kekka').classList.toggle('lost', w === 1); show('#end'); ui = $('#end .box').offsetHeight * .92; top = side_ = narrow = 0; write($('#kekka'), dbl ? 'DRAW' : w ? 'LOSE' : 'WIN', { gap: 70, dur: 200 }); snd.swish(1); snd.sting(w ? 'lose' : 'win', w ? .85 : .8); if (!w) snd.voices('cheer', .5, .15); { const id2 = S.n; wait(w ? 6200 : 5600).then(() => { if (S.n === id2 && S.phase === 'end') snd.song('title'); }); }
  if (!calm) animate('#end .box > *', { opacity: [0, 1], translateY: [18, 0], delay: stagger(60, { start: 160 }), duration: 320, ease: 'outCubic' }); $('#again').focus({ preventScroll: true }); c.loop = 0;
}
const sweep = (mid, dir) => window.HOLD ? (mid(), Promise.resolve()) : (snd.swish(1.2), wipe($('#wipe'), mid, dir)); let busy = false;
const fresh = () => { snd.soft(1); S.bl = 1; S.tail = null; for (const q of jolt) q.a = q.w = 0; for (const f of F) { f.hit = 0; f.u.uBlood.value = 0; f.ghost.off(); } fx.clear(), knives.clear(); words.clear(); cut?.clear(); flow = []; for (const k of [0, 1]) show('#cn' + k, false); show('#call', false); };
async function duel(quick) { // 新しい勝負（2本先取）
  if (busy) return; busy = true; snd.start(); snd.snap(1); ++S.n; const from = !!S.ke; if (from) ke.leave(); if (!await seat().catch(() => false)) { busy = false; return false; } if (S.mode === 'net' && !net.play) { busy = false; return true; } S.won = [0, 0]; S.tech = [RULE.sp0, RULE.sp0]; S.used = [0, 0]; S.foe = S.mode === 'solo' ? new Foe(S.level) : null; bout_(S.n, quick === true ? 1 : 0, true); return true;
}
// ラウンドの始まり。二人が前へ出て、合図で始まる
function bout_(id, quick = 1, fromMenu) {
  sweep(() => { busy = false; if (S.mode === 'net' && !net.play && !net.hold) { title(); return; } /* 幕の最中に、友達がやめた */ id = ++S.n; for (const q of ['#title', '#end']) show(q, false); show('#hud'); show('#hand'); fresh(); $('#hint').hidden = true; S.st = S.mode === 'net' ? net.round() : start(arms(), S.tech, undefined, S.used); /* 必殺ゲージと、超必殺を使ったかどうかは、次のラウンドへ持ち越す */ S.show = null; S.turns = 0; S.foe?.new(); gauges[1].ket(false); Object.assign(S, { buf: [null, null], pick: [null, null], tail: null, skip: false, canSkip: false, phase: 'exec' }); hud(true); if (fromMenu) deck.build(arms()[0]); sync(); deck.enter(); measure();
    const n = S.won[0] + S.won[1] + 1; S.t = 0; const st0 = S.st; S.clip = { ...S.intro, speed: 1, next: st0, to: calm ? 1.2 : 1.75, end: 1.75, intro: true }; for (const i of [0, 1]) { pose(S.clip, i, 0, poseA[i]); F[i].first = true; F[i].pose(poseA[i], 0); } G.auto = true; bearing(); follow(true); snd.song(''); snd.sting('open', .9); wait(120).then(() => { if (S.n === id) call(S.won[0] && S.won[1] ? 'FINAL ROUND' : 'ROUND ' + n, .82); }); wait(1180).then(() => { if (S.n !== id) return; call('FIGHT!', .62, 'go'); snd.drop(1, 1); snd.voices('cheer', .34, .05); shake.a = .5; }); wait(1500).then(() => { if (S.n === id) snd.song('fight', true); }); });
}
/* ---------- 稽古 ---------- 一つできたら、次の決まりへ */
const ke = {
  async begin() { if (busy) return; busy = true; snd.start(); snd.snap(1); ++S.n; const me = S.who[0]; S.keep = S.who.slice(); S.who = [me, me === 'kuro' ? 'sui' : 'kuro']; $('#start span').textContent = '読み込み中'; const ok = await seat().catch(() => false); $('#start span').textContent = '戦う'; if (!ok) { S.who = S.keep; busy = false; return; } loadIcons([arms()[0]]).catch(() => { }); S.mode = 'solo'; S.won = [0, 0];
    sweep(() => { busy = false; ++S.n; for (const q of ['#title', '#end']) show(q, false); for (const q of ['#hud', '#hand', '#ke']) show(q); fresh(); document.body.classList.add('ke'); S.ke = { i: 0, L: course(arms()), busy: true }; S.foe = dummy(); S.st = start(arms()); hud(true); deck.build(arms()[0]); G.auto = true; this.set(0, true); deck.enter(); measure(); }); },
  // k番目を始める
  set(k, snap) {
    const q = S.ke, o = q.L[k]; ++S.n; q.i = k; q.busy = false; S.foe.move = o.it; if (!o.go) { if (!snap) keep(.34); S.clip = S.tail = null; S.st = { ...start(arms(), [o.sp || 0, 0], o.at), life: arms().map(lifeOf) }; } else { S.st.life = arms().map(lifeOf); S.st.sp = [0, 0]; }
    gauges[0].begin('あなた', 0, lifeOf(arms()[0]), 0); gauges[1].begin('練習相手', 1, lifeOf(arms()[1]), 0); gauges[0].life(S.st.life[0], true); Object.assign(S, { phase: 'pick', show: null, settled: o.go ? !S.tail : true, pick: [null, null], buf: [null, null] }); sync(); deck.mark(null); if (snap) { for (const i of [0, 1]) poseA[i].set(S.st.p[i]); bearing(); follow(true); } plan();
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
// 二人の造形を読みこんでから、go を始める。読みこみに失敗したら、やり直す。だめなら二人ともロビーへ
async function gather(who, go) { document.body.classList.remove('kime'); const id = net.id, n = net.n, live = () => net.play && net.id === id && net.n === n && S.who === who; shut(); awake(); snd.wake(); document.body.classList.remove('away', 'faint'); await until(() => !busy); if (!net.play || net.id !== id || net.n !== n) return; S.who = who; loadIcons([arms()[0]]).catch(() => { }); for (let k = 0; k < 4; k++) { if (!live() || await go()) return; await wait(700 * (k + 1)); } if (live()) { net.stop(); net.on.back('通信が悪く、キャラを読み込めませんでした。'); } }
const net = new Online({
  lobby: () => { if (S.phase === 'title') room(); else if (S.phase === 'end') ending(); },
  back: async why => { document.body.classList.remove('away'); await until(() => !busy); if (net.play || S.mode !== 'net') return; if (S.phase !== 'title') { title(); const e = $('#hint'); wait(900).then(() => { e.textContent = why || '友達が、ロビーに戻りました。'; e.hidden = false; wait(2600).then(() => { e.hidden = true; }); }); } },
  start: who => gather(who, () => duel()),
  away: () => { document.body.classList.add('away'); if (S.phase === 'title') room(); },
  // 試合の途中から：同じ幕を引いて、渡された様子から始める。ラウンドの切れ目なら、次のラウンドから
  resume: ({ who, won, rest }) => gather(who, async () => {
    if (busy) return false; busy = true; ++S.n; if (S.ke) ke.leave(); if (!await seat().catch(() => false)) { busy = false; return false; } if (!net.play) { busy = false; return true; } S.won = won.slice(); S.foe = null; if (rest) { bout_(S.n, 0, true); return true; }
    sweep(() => { busy = false; if (!net.play) { title(); return; } ++S.n; for (const q of ['#title', '#end']) show(q, false); show('#hud'); show('#hand'); fresh(); $('#hint').hidden = true; gauges[1].ket(false); gauges[1].muse(false); Object.assign(S, { st: net.back(), clip: null, last: null, tail: null, show: null, settled: true, turns: 1, phase: 'pick', pick: [null, null], buf: [null, null], skip: false, canSkip: false });
      hud(true); for (const i of [0, 1]) { gauges[i].life(S.st.life[i], true); poseA[i].set(S.st.p[i]); F[i].first = true; F[i].pose(poseA[i], 0); } deck.build(arms()[0]); deck.mark(null); sync(); deck.enter(); measure(); G.auto = true; bearing(); follow(true); call('つづき', .9); snd.song('fight', true); net.turn(); if (S.st.fall[0]) opening(); }); return true;
  }),
  chosen: () => { if (S.phase === 'pick') gauges[1].ket(true); },
  shut: () => { document.body.classList.add('kime'); },
  go: (r, st, ids) => { lockT = performance.now(); document.body.classList.remove('kime'); gauges[1].ket(false); gauges[1].muse(false); if (S.pick[0] !== ids[0]) deck.mark(SLOT[ids[0]] ?? null, 'sel'); /* 選びなおしが、相手の決めたあとに届いた */ run(st, ids, r); },
  fix: st => { S.tail = null; S.st = st; keep(.12); sync(); },
  gone: async was => { document.body.classList.remove('away'); await until(() => !busy); if (net.play || S.mode !== 'net') return; if (S.phase === 'title') room(); else if (S.phase === 'end') ending(); else if (S.mode === 'net') title(); },
  quiet: b => { document.body.classList.toggle('faint', b); if (S.phase === 'title') room(); },
}), away = () => { net.leave(); S.mode = 'solo'; awake(); F[1]?.put(true, 1); document.body.classList.remove('lob', 'faint', 'away'); S.who = store.get('who', S.who); history.replaceState(null, '', location.pathname + location.search); seat().catch(() => false); };
function lobby(no) { if (busy || S.phase !== 'title') return; snd.start(); S.mode = 'net'; net.enter(no, S.who[0]); history.replaceState(null, '', '#' + no); $('#room').value = no; document.body.classList.add('lob'); pickers(); room(); awake(); }
let here = null; async function room() { // 部屋の様子を画面へ：待っているあいだは招待、友達が来たら「準備OK」
  if (S.mode !== 'net') return; chips(); const f = net.foe, me = net.me; show('#lobw', !f); show('#start', !!f); $('#start span').textContent = me.ready ? '相手を待っています' : '準備OK'; $('#start').classList.toggle('wait', me.ready); for (const [i, r] of [[0, me.ready], [1, f?.ready]]) $('#w' + i).classList.toggle('rdy', !!r);
  const came = f && here !== f.w, who = [me.w, f ? f.w : net.next(me.w)]; if (!f && here) F[1].put(false); S.who = who; loadIcons([arms()[0]]).catch(() => { }); plates(); half = .3; if (!sel.open) shot(shots.title()); if (!await seat().catch(() => false) || S.mode !== 'net' || S.phase !== 'title') return; F[1].put(!!net.foe, 1); plates(); if (sel.open) framing(); else shot(shots.title()); if (came && net.foe) { here = f.w; fx.petals(1, F[1].chestPos, 22, 1); glint(1); snd.swish(.8); snd.tick(); } if (!net.foe) here = null;
}
async function invite() { const url = location.origin + location.pathname + '?openExternalBrowser=1#' + net.room /* LINE の中の画面ではなく、いつものブラウザで開いてもらう */, b = $('#invite span'); snd.start(); try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ title: 'ヨミキリ', text: '対戦のお誘いが届きました。', url }); return; } await navigator.clipboard.writeText(url); b.textContent = 'リンクをコピーしました'; } catch (e) { if (e?.name === 'AbortError') return; b.textContent = '番号を伝えてください'; } setTimeout(() => { b.textContent = '招待を送る'; }, 1800); }
$('#room').addEventListener('input', e => { const v = tidy(e.target.value); if (v !== e.target.value) e.target.value = v; if (v.length === 6 && v !== net.room) { net.enter(v, net.me.w); history.replaceState(null, '', '#' + v); e.target.blur(); room(); snd.tick(); } });
/* ---------- 剣士を選ぶ ---------- 足もとの名札で替える。一度呼んだ剣士は取っておく */
const pool = {}, actor = (id, i) => { const f = pool[id] ||= new Fighter(scene, id, back, CAST[id.replace('2', '')].arm); f.put(true, i); return f; }; 
// 名札どおりの二人を立たせる。造形の読み込みがまだなら、終わるのを待つ
async function seat() {
  const who = S.who.slice(); loadIcons([arms()[0]]).catch(() => { }); await Promise.all(who.map(loadLook)); if (who.some((w, j) => w !== S.who[j])) return false; const L = looks(who); if (L.every((w, j) => F[j] === pool[w])) return true;
  for (const f of F) f.put(false); F = L.map(actor); meet(F[0], F[1]); S.intro = intro(arms()); fx.dress(L); S.st = start(arms()); S.tail = null; for (const j of [0, 1]) poseA[j].set(S.st.p[j]); facing(); for (const j of [0, 1]) { F[j].first = true; F[j].pose(poseA[j], 0); } return true;
}
// キャラを選ぶ画面を開く。i=だれを選ぶか（友達との対戦では、自分だけ）
const sel = new Select({ tick: () => snd.tick(.6), pick: id => pick(id), done: () => shut() });
function framing() { const r = $('#sel').getBoundingClientRect(), wide = r.left > 10; ui = wide ? 0 : H - r.top; side_ = wide ? W - r.left : 0; top = 0; narrow = 0; const i = sel.i, x = poseA[i][K.rx], s = side(i); shot({ tx: x + s * .10, ty: 1.0, tz: 0, w: 1.7, h: 2.16, az: s * 24, el: 2.4, roll: 0 }); half = .22; }
function choosing(i) { if (S.phase !== 'title' || busy || sel.open || S.mode === 'net' && (i || net.me.ready)) return; snd.start(); snd.swish(.8); document.body.classList.add('sel'); sel.show(i, S.who[i], i ? '相手を選ぶ' : 'キャラを選ぶ'); framing(); glint(i); }
async function pick(id) { const i = sel.i; if (id === S.who[i]) { glint(i); snd.tick(); return; } snd.start(); snd.swish(.7); sel.set(id, true); if (S.mode === 'net') { if (net.me.ready) return; net.who(id); store.set('who', [id, net.next(id)]); await room(); } else { S.who[i] = id; store.set('who', S.who); loadIcons([arms()[0]]).catch(() => { }); if (!await seat().catch(() => false)) return; plates(); } if (sel.open && sel.id === id) { sel.set(id); framing(); fx.petals(i, F[i].chestPos, 18, .9); glint(i); snd.tick(); } }
function shut() { if (!sel.open) return; sel.hide(); document.body.classList.remove('sel'); ui = top = side_ = narrow = 0; snd.tick(); plates(); half = .3; shot(shots.title()); }
// 名札：名と武器。押すと、キャラを選ぶ画面が開く
function plates() { for (const i of [0, 1]) { const c = CAST[S.who[i]], e = $('#w' + i); e.dataset.c = crest(i); e.querySelector(':scope > small').textContent = ['あなた', S.mode === 'net' ? '友達' : '相手'][i]; const none = i && S.mode === 'net' && !net.foe; e.classList.toggle('none', none); e.querySelector('strong').textContent = none ? '…' : c.name; e.querySelector('p').innerHTML = none ? net.old ? '友達の画面が古い版です。友達に、ページを開き直してもらってください' : '待っています' : c.armName; } }
function placePlates() { // 名札は、それぞれの足もとに。せまい画面では、重ならないように左右へ開く
  const L = stacked() ? W : Math.min(W, $('.menu').getBoundingClientRect().left), E = [0, 1].map(i => $('#w' + i)), h = E.map(e => e.offsetWidth / 2), at = [0, 1].map(i => a0.set(F[i].chestPos.x, 0, F[i].chestPos.z).project(cam).clone()), x = at.map((q, i) => clamp((q.x * .5 + .5) * W, h[i] + 6, L - h[i] - 6)), gap = h[0] + h[1] - (x[1] - x[0]);
  if (gap > 0) { x[0] = Math.max(h[0] - 4, x[0] - gap / 2); x[1] = Math.min(L - h[1] + 4, Math.max(x[1], x[0] + h[0] + h[1])); x[0] = Math.max(h[0] - 4, Math.min(x[0], x[1] - h[0] - h[1])); }
  E.forEach((e, i) => { e.style.transform = `translate(${Math.round(x[i] - h[i])}px,${Math.round((-at[i].y * .5 + .5) * H + (stacked() ? 14 : 4))}px)`; });
}
function chips() { const e = $('#chara'); e.hidden = S.mode !== 'net'; e.disabled = !!net.me?.ready; } // 部屋では、品書きの中からも替えられる
function pickers() { document.body.classList.toggle('lob', S.mode === 'net'); show('#start'); show('#lobw', false); if (S.mode !== 'net') { $('#start span').textContent = '戦う'; $('#start').classList.remove('wait'); for (const i of [0, 1]) $('#w' + i).classList.remove('rdy'); } $('#levels').innerHTML = LEVELS.map((l, i) => `<button data-l="${i}" class="${S.mode === 'solo' && S.level === i ? 'on' : ''}" aria-pressed="${S.mode === 'solo' && S.level === i}">${l.name}</button>`).join(''); plates(); chips(); }
function help() { $('#dlg .hp').innerHTML = helpHTML(); $('#dlg').showModal(); $('#dlg').scrollTop = 0; $('#close').focus({ preventScroll: true }); }
/* ---------- 入力 ---------- 札は、触れて離すと出る。触れたままなら詳しい説明が出て、離しても手は出ない */
for (const k of ['pointerup', 'touchend', 'keydown']) addEventListener(k, () => snd.start(), { passive: true }); // 音は、はじめに触れたときに起こす（題名の曲も、そこから鳴る）
let downT = -1e9; document.addEventListener('pointerdown', e => { if (S.canSkip) { S.skip = true; return; } if (!playing() || !e.target.closest?.('#hand')) return; e.preventDefault(); if (held || e.timeStamp - downT < 160) return; /* 指が二本ふれても、一手だけ */ const s = deck.near(e.clientX, e.clientY); if (s === null) return; downT = e.timeStamp; clearTimeout(hov); ++denyN; peek(null); const q = held = { id: e.pointerId, s, open: false }; deck.touch(s); snd.tick(.5); q.T = setTimeout(() => { if (held !== q || q.s === null) return; q.open = true; buzz(10); peek(q.s); }, 330); });
document.addEventListener('pointermove', e => { if (held) { if (e.pointerId !== held.id) return; const s = deck.near(e.clientX, e.clientY); if (s === held.s) return; held.s = s; deck.touch(s); if (held.open) peek(s); return; }
  if (e.pointerType !== 'mouse') return; const s = playing() && e.target.closest?.('#hand') ? deck.near(e.clientX, e.clientY) : null; if (s === hovS) return; hovS = s; clearTimeout(hov); ++denyN; peek(null); if (s !== null) hov = setTimeout(() => { if (hovS === s && !held) peek(s); }, 420); });
const lift = (e, off) => { if (!held || e.pointerId !== held.id) return; const q = held; held = null; clearTimeout(q.T); deck.touch(null); if (q.open) { peek(null); return; } if (!off && q.s !== null) press(0, q.s); }; document.addEventListener('pointerup', e => lift(e)); document.addEventListener('pointercancel', e => lift(e, true));
// 長押しのメニュー・二本指や二度押しの拡大・文字の選択は、遊んでいる間に出ないようにする（番号を打つ所だけは、貼り付けのために残す）
const typing = e => e.target.closest?.('#room'); for (const k of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart']) document.addEventListener(k, e => { if (!typing(e)) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && !e.target.closest?.('dialog')) e.preventDefault(); }, { passive: false }); let tapT = 0; document.addEventListener('touchend', e => { const t = e.timeStamp; if (t - tapT < 320 && !e.target.closest?.('button,a,input,dialog,#hand')) e.preventDefault(); tapT = t; }, { passive: false });
addEventListener('beforeunload', e => { if (S.mode === 'net' && playing() && !fell) e.preventDefault(); }); // 対戦の途中で、うっかり閉じない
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
let last = 0, acc = [], drawn = 0; const step = dt => { try { frame(dt); } catch (e) { beat(dt); if (!loop.told) { loop.told = true; console.error(e); } } };
// 見張り：友達との対戦で、同じ一合が15秒たっても終わらなければ、先へ進める（相手を待たせない）
let watch = null, watchT = 0; setInterval(() => { const t = performance.now(), c = S.phase === 'exec' ? S.clip : null; if (c !== watch) { watch = c; watchT = t; return; } if (!c || S.mode !== 'net' || busy || t - watchT < 15000) return; watchT = t; console.warn('進まないので、先へ進めます'); if (c.win >= 0) onward(S.n, c); else { S.t = Math.max(S.t, c.to); open(); } }, 500);
// 絵を描く装置が落ちた（スマホの記憶が足りないときなど）：対戦中なら、ページを開き直して続きから。くり返さないよう、1分に1回まで
let fell = false; { const was = R.onDeviceLost; R.onDeviceLost = i => { was?.call(R, i); if (i?.reason === 'destroyed' || S.mode !== 'net' || !net.play) return; try { const k = +sessionStorage.getItem('hng-fell') || 0; if (Date.now() - k < 6e4) return; sessionStorage.setItem('hng-fell', Date.now()); } catch { return; } fell = true; location.reload(); }; }
setInterval(() => { const t = performance.now(), gap = t - drawn; if (window.HOLD || !drawn || S.mode !== 'net' || !(playing() || busy) || gap < 700) return; drawn = t; for (let k = Math.min(40, Math.round(gap / 50)); k > 0; k--) step(.05); }, 500);
function loop(now) { if (window.HOLD) return; requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; drawn = performance.now(); const dt = clamp(raw, 0, .05); if (S.mode === 'net' && playing()) for (let k = Math.min(2, Math.ceil(raw / .05) - 1); k > 0; k--) step(.05); /* 遅い端末でも、友達の画面から遅れていかないように、足りない分を進める */ step(dt); draw();
  acc.push(raw); if (acc.length > 90) { const m = acc.slice().sort((a, b) => a - b)[45]; acc = []; if (m > .024 && ratio > .9) { ratio = Math.max(.9, ratio * .84); size(); } } } // 重いときは解像度を下げる
(async () => { try { size(); loadIcons([arms()[0]]); await loadBody(p => { $('#prog').style.transform = `scaleX(${p})`; }); await Promise.all([...S.who.map(loadLook), loadMind()]); world = makeStage(R, scene, low, EDGE); fx = new FX(scene, R); knives = new Knives(scene); prev = new Preview(scene, id => new Fighter(scene, id, null, CAST[id.replace('2', '')].arm)); fx.bloodOn = S.blood; fx.dress(looks(S.who)); F = looks(S.who).map(actor); meet(F[0], F[1]); S.intro = intro(arms()); toggles(); S.st = start(arms()); cut = new Cutin(R, shared, scene, back, F, () => looks(S.who)); title(true); frame(.016); for (const b of fx.booms) b.m.visible = true; fx.moon.visible = true; for (const f of F) f.ghost.show(true); for (const s of fx.spins) s.m.visible = true; await post.warm(R, { scene, back, cam, world, fx, F, cut }); for (const p of ['kf', 'gk']) { const q = start(arms(), [3, 3]); q.life = [1, 1]; const r = bout(q, [...p]); if (r.win >= 0) finale(r); } // 計算の通り道を温めておく（はじめの決着で引っかからないように）
 fresh(); draw(); $('#loading').remove(); $('#start').disabled = false; $('#start span').textContent = '戦う'; if (!canNet()) { const e = $('#friend'); e.outerHTML = '<a id="friend" class="start sub" href="https://109mei.github.io/hanaregiwa/" target="_blank" rel="noopener"><span>友達と対戦</span></a>'; } document.body.classList.add('ready'); shot(shots.title(), true); document.fonts?.ready.then(() => { if (S.phase === 'title') { half = .3; shot(shots.title()); } }); requestAnimationFrame(t => { last = t; loop(t); }); { const no = tidy(location.hash); if (canNet() && no.length === 6) lobby(no); } }
  catch (e) { console.error(e); $('#loading').textContent = '3Dの表示を始められませんでした。別のブラウザで開くと動くことがあります。'; } })();
window.GAME = { peek, seat, MOVES, THREE, sel, choosing, pick, shut, draw, back, S, CAST, net, room, lobby, ke, press, open, run, bout, start, words, now, finish, nameCut, cut: () => cut, skillCut, ramp, F: () => F, C, G, cam, call, scene, R, frame, plan, duel, world: () => world, title, fx: () => fx, snd, shot, shots, deck, gauges, measure, sync, follow, help, setUi: v => { ui = v; if (!v) top = side_ = narrow = 0; }, render: draw };
