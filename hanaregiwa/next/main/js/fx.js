// 効果の部品：斬撃の軌跡・当たりの形・人ごとのかけらと紋・火花・砂ぼこり・ひび・血
// 決まり：①大きな形は二人の体の「うしろ」、細い線だけを手前に描く（だれが・どこに当てたかが、光に隠れないように）②塗りは 白→明るい色→本体の色→墨 の平たい四段 ③止めの間も、光と火花だけは動かす
// 色の決まり：人の色（HUE）を使うのは、武器の軌跡・斬り跡・必殺だけ。起きたことは、だれがしても同じ色と同じ形にする（MEAN）
// 強さの決まり：ふだんの攻めは、線と火花だけで見分けやすく。紋・にじむ光・地割れ・筆の輪は、剛撃・カウンター・超必殺・決着に集める
// 部品はすべて起動時に作り、使い回す（毎コマ、新しい物を作らない）。低い段（スマホ）では、粒の数を減らす
// 塗りは gl/marks.js（TSL）、GPU で動く細かい粒は grit.js、形の絵と飛び方は motif.js
import * as THREE from 'three';
import { HUE, CAST } from './cast.js?v=1224204744';
import { ARMS } from './arms.js?v=1224204744';
import { shared, gpu } from './shared.js?v=1224204744';
import { GFX } from './gfx.js?v=1224204744';
import { feed } from './body.js?v=1224204744';
import { Grit } from './grit.js?v=1224204744';
import { Flock } from './flock.js?v=1224204744';
import { Air } from './air.js?v=1224204744';
import { Rock } from './rock.js?v=1224204744';
import { MARKS, plane, trailMat, dragMat, lanceMat, puffMat, bloodMat, stainMat, tones } from './gl/marks.js?v=1224204744';
import { tex, FLY, RING, CROWN, NEUTRAL, STROKE, AIR } from './motif.js?v=1224204744';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a = 1, b = 0) => b + Math.random() * a, { min, max, abs, sin, cos, exp, sqrt, floor, round, sign, PI } = Math, TAU = PI * 2, clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const T_ = { hot: 2, pink: 3, road: 4, guard: 5, dodge: 6, broke: 7, back: 8, gauge: 9, wall: 10, body: 11 }; // 色の番号（0・1は二人の色）
export const MEAN = [ // [本体, 明るい所, 墨, にじむ光]  札や目盛りの色（index.html）とそろえる
  ['#ffb52e', '#fff0a0', '#3a1430', [1, .72, .30]],  // 2 火花（鉄と鉄）
  ['#ff3a7a', '#ffd3e6', '#1a0a2c', [1, .36, .62]],  // 3 桃
  ['#b08a58', '#f2dcb0', '#4a3420', [.82, .62, .38]], // 4 砂・石・風
  ['#2f9dff', '#dff2ff', '#0a1c44', [.42, .74, 1]],  // 5 弾いた：守りの青
  ['#7ddb2c', '#efffce', '#12280a', [.62, 1, .36]],  // 6 かわした：若緑
  ['#ffc21a', '#fff5b8', '#3a2404', [1, .84, .30]],  // 7 崩れた：黄
  ['#9a4dff', '#ecdcff', '#1c0a3c', [.66, .42, 1]],  // 8 背中を取った：紫
  ['#ff45c0', '#ffd8f3', '#3a0630', [1, .36, .80]],  // 9 ゲージ：桃（目盛りと同じ）
  ['#ff7a1a', '#ffe2b4', '#361404', [1, .54, .20]],  // 10 壁：橙
  ['#efe6da', '#ffffff', '#2a2036', [1, .94, .84]],  // 11 体の当たり（蹴り・体当たり・投げ）：白
];
export const beat = { r: 1 / 60 }; // いま進んだ、本当の時間。割り込みの絵（cutin.js）が毎コマ書く。止めの間は、ゲームの時間が 0 になるため
export const LOW = min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
const rank = () => shared.tier?.value ?? shared.tier ?? (gpu.on ? (GFX.q >= 2 ? 3 : 2) : 1); // 質の段：3=パソコン 2=スマホの WebGPU 1=WebGL 2・遅い端末（画質の段 gfx.js に合わせて、途中でも上げ下げする）
const lampC = new THREE.Color(), NOQ = new THREE.Quaternion(), UPW = V(0, 1, 0), DIRT = [.44, .35, .25], SAND = [.80, .64, .43], NIL = V(), e4_ = V(), e1 = V(), e2 = V(), e3 = V(), e4 = V(), qa = new THREE.Quaternion(), mt = new THREE.Matrix4(), Z = V(0, 0, 1), FLAT = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -PI / 2), ob = new THREE.Object3D(), WIND = [1, .97, .92, .85];
const tint3 = () => ({ a: new THREE.Color(), b: new THREE.Color(), ink: new THREE.Color() }), V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
/* ---------- 本体 ---------- */
export class FX {
  constructor(scene, R) { // R=描く人（粒の計算を頼む相手）
    this.scene = scene; this.R = R; this.lv = rank(); this.low = this.lv < 2; this.q = this.low ? .5 : 1; this.bloodOn = true; this.slow = null; this.lens = null; /* 必殺の映像（film.js）が、カメラを置き直すところ */ this.vd = V(0, 0, -1); /* カメラの奥の向き（水平） */ this.dtg = 1 / 60; this.mot = [0, 1, ...NEUTRAL]; this.st = []; this.stk = [STROKE.kata, STROKE.odachi]; this.arm = ['kata', 'odachi'];
    this.tex = tex(); this.blow = V4(.5, .5, 0, 0); /* 画面のぶれ（blast） */
    this.TONE = [HUE.kuro.tone, HUE.shiro.tone, ...MEAN]; this.glows = [HUE.kuro.glow, HUE.shiro.glow, ...MEAN.map(m => m[3])];
    this.makeMarks(); this.makeTrails(); this.makeLances(); this.makeShards(); this.makePuffs(); this.makeBlood();
    this.rock = new Rock(scene); // 割れて持ち上がる石畳
    this.haze = [shared.uHaze.value.clone(), shared.uHaze2.value.clone()]; this.tintC = new THREE.Color(); this.tintK = 0; this.tintT = .2; this.echoes = new WeakMap(); this.live = []; this.grit = new Grit(scene, R, this.lv); { const q = new URLSearchParams(location.search).get('air'); this.air = gpu.on && (this.lv > 2 || q) ? new Air(scene, R, q === '2') : null; } // 流れる煙（パソコンの段だけ。?air=2 は、確かめる道具用の粗い格子）
    this.booms = [...Object.values(this.marks).flatMap(p => p.L), ...[this.grit, this.flock, this.air].filter(Boolean), { m: this.pm }, { m: this.bm }, ...this.rock.L.flatMap(q => q.m.map(m => ({ m }))), ...this.trails.flatMap(t => [{ m: t.m }, ...(t.w ? [{ m: t.w }] : [])])]; this.moon = this.marks.slash.L[0].m; // 起動時に、塗りをまとめて用意してもらうための名札（main.js）
  }
  get calm() { return document.body.classList.contains('calm'); }
  tier(n) { n = n === true ? max(2, rank()) : n || 1; this.lv = n; this.low = n < 2; this.q = n > 1 ? 1 : .5; this.grit.size(n); this.flock.size(n); } // 粒の数の段
  /* ---- 当たりの形 ---- */
  makeMarks() {
    this.marks = {}; const g = new THREE.PlaneGeometry(2, 2); for (const [k, d] of Object.entries(MARKS(this.tex))) { const mt = plane(d.frag, d.m), L = Array.from({ length: d.n }, () => { const m = new THREE.Mesh(g, mt), u = m.userData = { p: V4(0, 0, 1, 1), o: V4(), o2: V4(), o3: V4(), fr: 0, ...tint3() }; m.visible = false; m.frustumCulled = false; this.scene.add(m); return { m, u, l: 9, d: 1, wait: 0, flat: false, rot: 0, koma: 0, sd: 0, on: false, back: false, base: V() }; }); this.marks[k] = { L, i: 0 }; }
  }
  // 形をひとつ出す。size=大きさ(m。数か[横,縦]) o={ tone 色, dur 長さ, wait 遅らせる, rot 傾き, at うしろ(back)・手前(front)・地面(flat)・奥行きどおり(in), v 形の数, seed }
  put(kind, p, size, o = {}) {
    const P = this.marks[kind], q = P.L[P.i = (P.i + 1) % P.L.length], u = q.u, T = this.TONE[o.tone ?? 2] || this.TONE[2], W = size.length ? size[0] : size, H = size.length ? size[1] : size, at = o.at || 'front', m = q.m;
    u.a.set(T[0]); u.b.set(T[1]); u.ink.set(T[2]); if (kind === 'glow') { const g = this.glows[o.tone ?? 2] || this.glows[2]; u.a.setRGB(g[0], g[1], g[2]); u.b.setRGB(1, .96, .9); } if (o.v) u.o.set(o.v[0] || 0, o.v[1] || 0, o.v[2] || 0, o.v[3] || 0); if (o.v2) u.o2.set(...o.v2); if (o.v3) u.o3.set(...o.v3);
    q.sd = o.seed ?? R(40); u.p.set(0, q.sd, (o.al ?? 1) * (this.calm ? .8 : 1), H / W); u.fr = at === 'front' ? 1 : 0; q.l = 0; q.d = max(.02, o.dur ?? .3); q.wait = o.wait || 0; q.flat = at === 'flat'; q.rot = o.rot || 0; q.koma = o.koma || 0; q.on = true;
    m.renderOrder = o.order ?? (at === 'flat' ? 2 : at === 'back' ? 5 : at === 'in' ? 16 : 27); m.position.copy(p); q.back = at === 'back'; q.base.copy(p); if (q.back) m.position.addScaledVector(this.vd, .42); if (at === 'flat') m.position.y = .012 + .002 * (P.i % 5); m.scale.set(W / 2, H / 2, 1); if (q.flat) m.quaternion.copy(FLAT).multiply(qa.setFromAxisAngle(Z, q.rot)); m.visible = q.wait <= 0; return q;
  }
  // その人の紋（motif）。at='flat' なら足もとの輪
  crest(i, p, size, o = {}) { const k = o.motif ?? this.mot[i], r = RING[k] || RING[0]; return this.put('crest', p, size, { tone: i, dur: .6, ...o, seed: o.seed ?? R(1), v: [r.n, r.r, r.s * (o.big || 1), r.rot * PI / 180], v2: [r.w, r.m, r.f, k], v3: [r.v * (o.spin || 1), r.in || 0, o.hold ?? .5, 0] }); }
  // 昔の呼び方（0閃光 1輪 2破片 3地割れ 4ためる 5筋）。ほかの場所から呼ばれても動くように残す
  boom(kind, p, size, tone = 2, dur = .34, flat = false, rot = 0) { const at = flat ? 'flat' : 'back', s = size * 2; if (kind === 0) this.put('burst', p, s, { tone, dur, rot: rot || R(TAU), at, koma: 18, v: [.1, 9, 1.6, .9] }); else if (kind === 1) this.put('ring', p, s, { tone, dur, at, v: [.10, .55, R(), 1.0] }); else if (kind === 2) this.petals(tone, p, round(8 * size), size); else if (kind === 3) this.put('crack', p, s, { tone, dur: dur * 2, at, v: [0, 9, .5] }); else if (kind === 4) this.put('gather', p, s, { tone, dur, at, v: [.2, 22] }); else this.put('line', p, [s, s * .3], { tone, dur, at: flat ? 'flat' : 'front', rot, v: [.05, 0, 5] }); }
  // 画面のぶれ：当たった所から外へ、一度だけ引きのばして、すぐ戻す。受けるのは舞台の仕上げ（post.js の shared.uBlast。xy=画面の場所（上が0） z=強さ w=色のずれ）
  blast(p, cam, k = 1, ca = .5) { if (this.calm || !shared.uBlast || !cam) return; e1.copy(p).project(cam); this.blow.set(clamp(e1.x * .5 + .5), clamp(.5 - e1.y * .5), k, ca); }
  // 技の光（light.js の shared.lamps）：人物・地面・壁・煙が、いっしょに照らされる。k=強さ（1火花 2強い当たり 4超必殺）
  shine(i, p, k = 1, r = 2.6, life = .30) { if (this.calm) k *= .5; const g = this.glows[i] || this.glows[2]; lampC.setRGB(g[0], g[1], g[2]); shared.lamps?.flash(p, lampC, k, r, life); }
  /* ---- 重さの段 ---- 武器の重さ(kg)と傷の大きさから、軽い0・ふつう1・重い2 と、0〜1のなめらかな値を出す */
  heft(m = 1.15, n = 1, id = '') { const w = clamp((m - .4) / 2), d = clamp((n - 1) / 3), k = .62 * w + .55 * d + (id === 'z' ? .40 : id === 'g' ? .30 : id === 's' ? .12 : 0); return { k: min(1.3, k), t: k < .45 ? 0 : k < .80 ? 1 : 2, w }; }
  // 画面の中で、刃がいま走っている向き。読めないときは、手の形から決める。d=振り下ろし r=斬り上げ f=横 t=突き
  heading(i, cam) { const t = this.trails[i], h = t?.h; if (!t || t.n < 2) return null; let k = 1; while (k < t.n - 1 && h[k].a < .05) k++; e1.subVectors(h[0].t, h[k].t).applyQuaternion(qa.copy(cam.quaternion).invert()); return Math.hypot(e1.x, e1.y) > .10 ? Math.atan2(e1.y, e1.x) : null; }
  angle(i, way, dir, cam) { const g = (way === 'd' ? -52 : way === 'r' ? 50 : way === 'f' ? 7 : 0) * PI / 180, base = dir > 0 ? g : PI - g; if (way === 't') return base; const hd = cam ? this.heading(i, cam) : null; if (hd === null) return base; const x = cos(hd) * dir; return x > -.2 ? Math.atan2(sin(hd) * .6 + sin(base) * .4, cos(hd) * .6 + cos(base) * .4) : base; }
  /* ---- 刃の当たり ---- i=当てた人 p=当たった所 o={ way, t 段, dir 相手の側(±1), cam, id 必殺の種類（g s z、決着は K。ふだんは空）, z 大きさ, dry 血を出さない } */
  hit(i, p, o) {
    const { way = 'd', t = 1, dir = 1, id = '' } = o, cam = o.cam, z = o.z ?? 1, c = this.calm, big = id && !c ? 1 : 0, an = this.angle(i, way, dir, cam), flip = cos(an) < 0 ? -1 : 1, q = e4.copy(p), foot = V(p.x + dir * .06, 0, p.z), W = this.glows[i];
    this.put('glow', p, (1.1 + .5 * t + .9 * big) * z, { tone: i, dur: .18 + .06 * t + .08 * big, at: 'back', al: (.14 + .05 * t + .30 * big) * (c ? .5 : 1) }); if (big) this.put('glow', foot, [3 + t, 2.2 + t], { tone: i, dur: .34 + .08 * t, at: 'flat', al: .42 });
    if (way === 't') { // 突き：一本の光が体を抜け、背中の側で弾ける。輪は進む向きに寝かせて、奥行きを出す
      const a = dir > 0 ? 0 : PI; q.x += dir * .20; this.put('line', q, [(1.5 + .45 * t + .8 * big) * z, .5], { tone: i, dur: .18 + .05 * t, rot: a, v: [.030 + .014 * t, .35, 7] }); q.copy(p); q.x += dir * (.66 + .16 * t) * z; this.put('fan', q, (1.25 + .32 * t + .5 * big) * z, { tone: i, dur: .26 + .06 * t, rot: a, at: 'back', wait: .015, v: [.34 + .06 * t, 7 + 2 * t] });
      if (!c) for (let k = 0; k < 1 + t * big + big; k++) { q.copy(p); q.x += dir * (.16 + .30 * k); const s = (.70 + .30 * k + .16 * t) * z; this.put('ring', q, [s * .42, s], { tone: i, dur: .22 + .06 * t, rot: dir * -.10, at: k ? 'back' : 'in', wait: .02 + .03 * k, v: [.24, .5, .1, .7] }); }
      this.put('burst', p, (.50 + .14 * t + .2 * big) * z, { tone: i, dur: .14 + .03 * t, rot: a, koma: 20, v: [.95, 7, 2.4, .9] });
    } else {
      this.stroke(i, p, { way, t, dir, an, flip, big, z });
      if (t && !c) { if (way === 'd') { q.set(p.x + dir * (.20 + .12 * t), 0, p.z); this.dust(q, dir * .7, t + big, .7 + .25 * t); } else if (way === 'f') { if (big || t > 1) this.put('ring', foot, 2.0 + .5 * t, { tone: T_.road, dur: .38 + .08 * t, at: 'flat', v: [.12, .6, R(), 1] }); this.dust(foot, dir * 1.1, 1 + t, .7 + .2 * t); } else this.streaks(foot, 5 + 4 * t, V(dir * .25, 1, 0), { v: 3.4, sp: .22, life: .30, w: .010, len: 2.4, j: .22, c: W, g: 4 }); }
    }
    if (t > 1) this.quake(p, i, big ? z : way === 'd' ? .62 : .48, dir, big);
    if (big) { // 必殺だけ：紋・空気の輪・地面に焼きつく傷・渦に乗って残る光
      const K = id === 'z' || id === 'K'; this.crest(i, p, K ? 3.1 : id === 'g' ? 2.5 : 1.9, { at: 'back', dur: K ? .90 : .62, spin: 1.6 }); this.tint(i, .22 + .08 * t); if (!this.low) this.put('warp', p, (K ? 4.6 : id === 'g' ? 3.6 : 2.6) * z, { tone: i, dur: K ? .46 : .34, order: 13, v: [.24, K ? .050 : .036, 2.6, .30] });
      if (id !== 's' && way !== 't') for (let k = 0; k < (K ? 3 : 1); k++) this.put('scar', e3.set(p.x + dir * (.35 + .16 * k), 0, p.z + [.10, -.34, .52][k]), [2.9 - .5 * k, .95], { tone: i, dur: 2.7 + .3 * k, wait: .03 * k, rot: (dir > 0 ? 0 : PI) + [.05, .26, -.24][k] * dir, at: 'flat', v: [.085 - .016 * k, .9, 1.7, [.05, -.07, .10][k]] });
      this.smoke(i, p, { r: (K ? .30 : .20) * (o.gas ? .6 : 1), v: [dir * (K ? 4.2 : 3), way === 'r' ? 2.4 : .9, 0], push: K ? 2.6 : 1.4, d: (K ? 1.3 : .9) * (o.gas || 1), T: K ? .10 : .05 }); e3.set(dir * .9, .7, 0); this.motes(p, K ? 190 : 80, e3, { c: W, v: 2.2, life: K ? 1.7 : 1.1, w: .010 }); this.streaks(p, K ? 70 : 34, e3, { v: 8.5, sp: .55, life: .34, w: .009, len: 2.0, g: 5, sw: 1.5, c: W });
    } else if (t > 1 && !c) this.motes(p, 26, e3.set(dir * .8, .5, 0), { c: W, life: .9 });
    this.shine(i, p, [.8, 1.2, 1.9][t] + big * (id === 'z' || id === 'K' ? 2.1 : 1.1), 2.2 + .5 * t + 1.6 * big, .20 + .06 * t + .26 * big); this.blast(p, cam, [.10, .22, .42][t] + big * (id === 'z' || id === 'K' ? .75 : id === 'g' ? .50 : .20), big ? .85 : .30);
    // 飛び散る：軽いほど細かく速く、重いほど大きく遅い
    e3.set(dir * (way === 't' ? 1.5 : .8), way === 'r' ? 1.1 : way === 'd' ? -.15 : .3, .15); this.petals(i, p, [5, 7, 11][t] + big * 16, [1.25, 1.35, 1.55][t] * (1 + .2 * big) * z, e3, { big: [.8, 1, 1.3][t] + .25 * big }); this.sparks(p, [12, 18, 26][t] + big * 16, [.7, .85, 1.05][t], e3); this.streaks(p, [7, 11, 16][t] + big * 10, V(dir * .9, way === 'r' ? .9 : .25, .1), { v: [5.6, 5.2, 4.6][t], sp: way === 't' ? .30 : .75, life: [.20, .28, .38][t], w: [.007, .011, .016][t], len: 1.6, g: 3, c: this.st[i] || W });
    if (this.bloodOn && !o.dry) this.spill(p, dir, way, t);
  }
  // 武器ごとの斬り跡（STROKE の hit）。太い形は体のうしろ、手前には、斬れた所を示す細い線だけ
  stroke(i, p, { way, t, dir, an, flip, big, z }) {
    const S = this.stk[i], H = this.calm && S.hit !== 'point' ? 'brush' : S.hit, bow = way === 'f' ? .15 : .26, thin = way === 'f' ? .62 : 1, L = (1.50 + .50 * t + .55 * big) * z, T = [.22, .30, .42][t] + .06 * big, th = [.075, .110, .185][t] * thin, q = e4.copy(p), nx = -sin(an), ny = cos(an), cs = cos(an), sn = sin(an); q.x -= dir * .08; if (way === 'r') q.y += .10 * t;
    const cut = (x, y, l, o) => this.put('slash', e3.set(q.x + x, q.y + y, q.z), [L * l, L * l * (o.h ?? .62)], { tone: i, dur: T * (o.T ?? 1), wait: o.wait || 0, rot: an + (o.r || 0), at: o.at || 'back', al: o.al, v: [(o.b ?? bow) * flip, th * (o.th ?? 1), o.hair ?? S.hair * .7, o.ink || 0] }), edge = (l = .80, r = 0, w = 1, wait = .012) => this.put('line', p, [L * l, L * .22], { tone: i, dur: T * .62, wait, rot: an + r, v: [(.016 + .010 * t) * w, .12, 8] }), pop = (s, v, k = 18) => this.put('burst', p, s * z, { tone: i, dur: .15 + .05 * t, rot: an, koma: k, at: 'back', v });
    if (H === 'claw') { for (const k of [-1, 0, 1]) cut(nx * .17 * k, ny * .17 * k, .92 - .12 * abs(k), { th: .55, b: bow * .8, wait: .012 * (k + 1), at: k ? 'back' : 'front', T: 1.05 }); pop(.5 + .1 * t, [.9, 7, 2.2, .7]); }
    else if (H === 'cross') { cut(0, 0, 1, { r: .46 * flip, th: .8 }); cut(0, 0, 1, { r: -.46 * flip, th: .8, wait: .045 }); edge(.7, .46 * flip, .8); edge(.7, -.46 * flip, .8, .055); pop(.55 + .14 * t, [.3, 8, 2, .8]); }
    else if (H === 'moon') { cut(nx * -.10 * flip, ny * -.10 * flip, 1.18, { b: .46, th: 1.25, h: .86, T: 1.15 }); if (t) cut(nx * .16 * flip, ny * .16 * flip, .86, { b: .42, th: .35, h: .86, wait: .03, at: 'front' }); edge(.72); pop(.5 + .12 * t, [.8, 8, 2, .8]); }
    else if (H === 'point') { this.put('burst', p, (.95 + .25 * t + .4 * big) * z, { tone: i, dur: .20 + .04 * t, rot: PI / 4, koma: 16, at: 'back', v: [.05, 4, 1.5, .95] }); edge(1.1, 0, 1.2); edge(.55, PI / 2, .7); cut(0, 0, .7, { th: .45, hair: 1.1 }); }
    else if (H === 'chop') { cut(-.05 * dir, -.07, 1.02, { ink: 1, th: 1.5, wait: .02, T: 1.1, al: .85 }); cut(0, 0, .92, { th: 1.45, b: bow * .55, hair: .30 }); for (const r of [.62, -.5, 1.1]) edge(.42, r * flip, .8, .02); pop(.80 + .22 * t + .3 * big, [.6, 7, 1.7, .7], 14); }
    else if (H === 'snake') { for (let k = 0; k < 3; k++) { const x = (k - 1) * L * .30; cut(cs * x, sn * x, .52, { b: (k % 2 ? -1 : 1) * .30, th: .75, wait: .035 * k, h: .8 }); } edge(.9, 0, .7); pop(.5 + .1 * t, [.7, 7, 2.2, .7]); }
    else if (H === 'ring') { this.put('swirl', p, (1.15 + .28 * t + .3 * big) * z, { tone: i, dur: .30 + .05 * t, at: 'back', v: [.17, .85, 2] }); cut(0, 0, .74, { th: .6 }); edge(.62); pop(.45 + .1 * t, [.3, 8, 2.2, .7]); }
    else if (H === 'light') { this.put('line', p, [L * 1.15, L * .42], { tone: i, dur: T * 1.25, rot: an, at: 'back', v: [.075 + .03 * t, .05, 9] }); edge(.95, 0, 1.5); this.put('glow', p, (1.3 + .3 * t) * z, { tone: i, dur: .30, at: 'back', al: .5 }); this.put('scar', p, [L * .62, L * .20], { tone: i, dur: .9, rot: an, at: 'in', order: 17, v: [.10, .5, 1.3, 0] }); pop(.5 + .1 * t, [.4, 6, 2.2, .95]); }
    else if (H === 'thin' || t === 0) { for (let k = 0; k < (this.calm ? 1 : 3); k++) cut([0, .06, -.05][k] * dir, [0, .10, -.09][k], [1, .82, .70][k], { r: [0, .46, -.34][k] * flip, th: .62, b: bow * .8, h: .5, wait: k * .042, at: k ? 'back' : 'front' }); pop(.46 + .1 * t, [.9, 7, 2.2, .7], 22); }
    else { if (t > 1 || H === 'heavy') cut(-.05 * dir, -.07, 1.10, { ink: 1, th: 1.12, wait: .02, T: 1.12, al: .82, h: .60 }); cut(0, 0, 1, {}); edge(); pop(.58 + .16 * t + .3 * big, [.85, 8 + t, 1.9, .8]); }
    if (big) this.put('ring', p, (1.7 + .35 * t) * z, { tone: i, dur: .40, wait: .03, at: 'back', v: [.13, .5, R(), 1.0] });
  }
  // 重い一撃が、地面まで響く：ひび・石・砂ぼこり。必殺では、柱も突き上がる
  quake(p, i, k = 1, dir = 0, big = 0) { const g = V(p.x + dir * .10, 0, p.z + .06), c = this.calm, own = i < 2; this.put('crack', g, 2.7 * k, { tone: i, dur: big ? 1.9 : 1.3, at: 'flat', v: [0, 11, big ? .22 : .10] }); if (c) return; if (big) { g.z = -.26; g.y = .40 * k; this.put('crown', g, [2.3 * k, .80 * k], { tone: own ? i : T_.road, dur: .44, at: 'in', order: 4, v: [own && CROWN[this.mot[i]] === 3 ? 7 : 9, .55, 0, own ? CROWN[this.mot[i]] : 0] }); } { const G = this.glows[i] || this.glows[4]; this.rock.put(p.x + dir * .08, p.z + .02, (big ? .98 : .62) * k, lampC.setRGB(G[0], G[1], G[2]), big ? 1 : .35, big ? 3.0 : 2.3); } g.set(p.x, 0, p.z + .08); this.petals(T_.road, g, round(6 * k + 5 * big), 1.0 + .3 * k, null, { big: 1.1 + .2 * big, up: 1.35 }); this.streaks(g, round(26 * k + 30 * big), UPW, { v: 5.2 * k + big, sp: .62, j: .25, life: .62, w: .013, len: .7, g: 13, c: DIRT }); if (this.air) { this.air.put(e1.set(p.x, .06, p.z), { ring: .26 * k, r: .17 * k, push: 3.6 * k, d: .85 * k, c: SAND, flat: 1.5, v: [0, .7 * k, 0], T: .06 }); this.air.put(e1.set(p.x, .10, p.z), { r: .20 * k, v: [dir * 1.0, 2.4 * k, 0], d: .55 * k, c: SAND, T: .04 }); } else for (const s of [-1, 1]) this.dust(e1.set(p.x + s * .32 * k, 0, p.z), s * 1.5 * k, 2 + big, .85 + .4 * k); }
  // 人にあたる街の明かりを、当てた人の色に染める（顔と体のふちが、その色に光る）
  tint(i, T = .24) { if (this.calm || shared.lamps) return; /* 光の共有があるときは、そちらで照らす */ const g = this.glows[i] || this.glows[2]; this.tintC.setRGB(g[0], g[1], g[2]); this.tintK = 1; this.tintT = T; }
  /* ---- 斬撃の軌跡 ---- 帯の外のふちが刃先。古いほど細く、かすれて、人ごとの柄がふちに立つ */
  makeTrails() {
    const H = 26, SUB = 5, n = (H - 1) * SUB + 1, MT = trailMat(this.tex), MW = dragMat(); this.trails = [0, 1, 0, 1].map((side, k) => { const p = new Float32Array(n * 6), q = new Float32Array(n * 8), r = new Float32Array(n * 4), ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('q', new THREE.BufferAttribute(q, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('r', new THREE.BufferAttribute(r, 2).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
      const u = { p: V4(.2, side, 1, 1), o: V4(.8, .8, 0, 1), o2: V4(), o3: V4(), sweep: new THREE.Vector2(), ...tint3() }, mesh = (mt, z) => { const m = new THREE.Mesh(g, mt); m.userData = u; m.frustumCulled = false; m.renderOrder = z; m.visible = false; this.scene.add(m); return m; }, m = mesh(MT, 15), w = k < 2 ? mesh(MW, 14) : null; // w=うしろの絵をゆがませる帯
      return { m, w, u, H, SUB, N: n, n: 0, drag: 0, shed: 0, h: Array.from({ length: H }, () => ({ b: V(), d: V(), t: V(), L: 1, a: 9, k: 0, u: 0, s: 0 })), T: .2, ext: .06, W: .8, over: .05, side }; });
  }
  // これから振る一振りの、軌跡の作り。重い武器は太く長く残り、軽い武器は細い筋が何本も、すぐ消える。T=振り始めから当たって抜けるまでの秒（帯の長さを、当たる時間に合わせる）
  swing(i, o = {}) { const { t = 1, id = '', T = .2 } = o, S = this.stk[i]; for (const j of [i, i + 2]) { const q = this.trails[j]; q.T = clamp(T * [.80, .95, 1.10][t], .11, .36) * (id ? 1.12 : 1) * S.T * (j > 1 && !S.both ? .85 : 1); q.W = S.w * [.86, 1, 1.12][t]; q.ext = [.05, .09, .14][t] + (id ? .07 : 0); q.u.o.set(q.W, S.hair * [1.12, 1, .82][t], S.cut || 0, S.edge * [1.2, 1, .85][t]); q.u.o3.x = S.kind || 0; q.over = S.over * [.7, 1, 1.35][t] + (id ? .06 : 0); q.drag = this.calm || this.low ? 0 : id === 'z' ? .060 : id === 'g' ? .046 : t > 1 ? .026 : 0; q.u.o2.x = q.drag; q.shed = this.calm || this.low ? 0 : id ? 5 : S.kind === 2 ? 3 : t > 1 ? 2 : 0; } } // drag=うしろの絵を引きずる量（強い技と重い武器だけ） shed=刃からこぼれる粒の数
  // 刃の通ったあとを1コマぶん足す。on=濃さ
  trail(i, on, base, tip) {
    const t = this.trails[i], h = t.h, l = t.n ? h[0] : null; if (l && l.t.distanceToSquared(tip) < 1e-7) return; const q = h[t.H - 1]; for (let k = t.H - 1; k > 0; k--) h[k] = h[k - 1]; h[0] = q; const s = l ? l.t.distanceTo(tip) : 0; q.b.copy(base); q.d.subVectors(tip, base); q.L = q.d.length() || 1; q.d.divideScalar(q.L); q.t.copy(tip); q.a = 0; q.k = on; q.u = (l ? l.u : 0) + s; const v = clamp(s / max(.004, this.dtg) / 17); q.s = l ? l.s + (v - l.s) * .6 : v; if (q.u > 400) for (const z of h) z.u -= 380; t.n = min(t.H, t.n + 1); if (i < 2) { const z = max(.004, this.dtg); if (l && on > .4 && s > .02) e1.subVectors(tip, l.t).divideScalar(z).clampLength(0, 14); else e1.set(0, 0, 0); this.grit.blade(i, base, tip, e1, 1); if (l && on > .5 && t.shed && s > .06) this.grit.put(e2.lerpVectors(base, tip, .82), round(t.shed * (.6 + s * 5)), e1.multiplyScalar(.05), { v: 1.6, sp: .8, j: .16, life: .42, w: .0065, g: 1.2, len: 1.5, sw: 3, c: this.glows[i], kind: 0 }); } // 漂う粒は、振られた刃にさらわれる。強い技では、刃からも粒がこぼれる
    if (this.air && i < 2 && l && on > .5 && t.shed > 2 && (AIR[this.mot[i]]?.[3] || t.shed > 4) && s > .03) this.smoke(i, e3.lerpVectors(base, tip, .30), { to: e2.copy(tip), r: .085, v: [e1.x * 1.2, e1.y * 1.2, e1.z * 1.2], d: .34, hot: .62 }); // 強い技では、刃の通った所に、その人の煙や炎が残る
    if (i < 2 && this.stk[i].both) { const f = this.F_?.[i], W = f?.W, m = f?.sword?.matrix; if (W && m) this.trail(i + 2, on, e3.set(0, W.butt + W.blade, 0).applyMatrix4(m), e4_.set(0, W.butt, 0).applyMatrix4(m)); } // 両はしに刃のある武器は、軌跡も二本
  }
  updTrails(dt, cam) {
    for (const t of this.trails) {
      let live = false; for (let k = 0; k < t.n; k++) { const h = t.h[k]; h.a += dt; if (h.k > 0 && h.a < t.T) live = true; } live &&= t.n > 2; t.m.visible = live; if (t.w) t.w.visible = live && t.drag > 0 && !this.low; if (!live) continue; t.u.p.x = t.T; if (t.w?.visible && t.n > 1) { e1.copy(t.h[0].t).project(cam); e2.copy(t.h[1].t).project(cam); const x = e1.x - e2.x, y = e2.y - e1.y, n = Math.hypot(x, y); if (n > .004) t.u.sweep.set(x / n, y / n); } const at = t.m.geometry.attributes, P = at.position.array, Q = at.q.array, E = at.r.array, L = t.n - 1, ov = t.over, ext = t.ext;
      for (let i = 0; i < t.N; i++) {
        const g = min(L - .001, i / t.SUB), j = floor(g), f = g - j, A = t.h[max(0, j - 1)], B = t.h[j], C = t.h[min(L, j + 1)], D = t.h[min(L, j + 2)], f2 = f * f, f3 = f2 * f, wa = .5 * (-f + 2 * f2 - f3), wb = .5 * (2 - 5 * f2 + 3 * f3), wc = .5 * (f + 4 * f2 - 3 * f3), wd = .5 * (-f2 + f3); // 刃の根元と向きを別々になめらかにつなぐ（先だけをつなぐと、速い振りで弧がつぶれる）
        const bx = A.b.x * wa + B.b.x * wb + C.b.x * wc + D.b.x * wd, by = A.b.y * wa + B.b.y * wb + C.b.y * wc + D.b.y * wd, bz = A.b.z * wa + B.b.z * wb + C.b.z * wc + D.b.z * wd; let dx = A.d.x * wa + B.d.x * wb + C.d.x * wc + D.d.x * wd, dy = A.d.y * wa + B.d.y * wb + C.d.y * wc + D.d.y * wd, dz = A.d.z * wa + B.d.z * wb + C.d.z * wc + D.d.z * wd; const n = sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= n; dy /= n; dz /= n;
        const Ln = B.L + (C.L - B.L) * f, r0 = Ln * .10, r1 = Ln * (1 + ov) + ext, v = i * 6; P[v] = bx + dx * r0; P[v + 1] = by + dy * r0; P[v + 2] = bz + dz * r0; P[v + 3] = bx + dx * r1; P[v + 4] = by + dy * r1; P[v + 5] = bz + dz * r1; const u = B.u + (C.u - B.u) * f, a = B.a + (C.a - B.a) * f, k = i / t.SUB > L ? 0 : B.k + (C.k - B.k) * f, s = B.s + (C.s - B.s) * f, ye = (Ln * (1 + ov) - r0) / (r1 - r0), w = i * 8; Q[w] = u; Q[w + 1] = 0; Q[w + 2] = a; Q[w + 3] = k; Q[w + 4] = u; Q[w + 5] = 1; Q[w + 6] = a; Q[w + 7] = k; E[i * 4] = E[i * 4 + 2] = s; E[i * 4 + 1] = E[i * 4 + 3] = ye;
      }
      at.position.needsUpdate = at.q.needsUpdate = at.r.needsUpdate = true;
    }
  }
  /* ---- 突きの光 ---- 刃を芯にした、細長い円すい。筋がねじれながら先へ流れる */
  makeLances() {
    const P = [], U = [], I = [], A = 18, B = 10; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const s = j / B, a = i / A * TAU, r = .012 + .165 * s ** .85; P.push(cos(a) * r, -s, sin(a) * r); U.push(i / A, s); if (j && i) { const c = j * (A + 1) + i; I.push(c, c - 1, c - A - 1, c - 1, c - A - 2, c - A - 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const mt = lanceMat(this.tex); this.spins = [0, 1].map(() => { const m = new THREE.Mesh(g, mt), u = m.userData = { p: V4(0, 0, 1, 1), o: V4(0, 5, 0, 0), ...tint3() }; m.matrixAutoUpdate = false; m.visible = false; m.frustumCulled = false; m.renderOrder = 16; this.scene.add(m); return { m, u, on: null, t: 0, D: .3, L: 1, R: 1, y: 1 }; });
  }
  spin(i, sword, o = {}) { const s = this.spins[i], { t = 1, len = .8 } = o; s.on = sword; s.t = 0; s.D = [.18, .25, .33][t]; s.y = len + .16 + .07 * t; s.L = min(1.25, len * .85) + .25 + .12 * t; s.R = [.62, .95, 1.35][t]; s.u.o.y = [7, 5, 4][t]; s.m.visible = true; }
  /* ---- かけら ---- 人ごとに、形も飛び方も違う。GPU で動く（flock.js）。質の段が上がると、大きいのは少しのまま、細かいのが増える */
  makeShards() { this.pal = [0, 1, 2].map(i => this.TONE.map(t => new THREE.Color(t[i]))); this.flock = new Flock(this.scene, this.R, this.lv, this.tex, this.pal.map(tones)); }
  // 色の番号 i のかけらを散らす。dir=流れる向き o={ big 大きさ, up 上への勢い, motif }
  petals(i, p, n = 16, pow = 1, dir = null, o = {}) { const k = o.motif ?? this.mot[i] ?? 18; this.flock.put(p, max(1, n * FLY[k].k * [0, .5, 2, 3.6][this.lv] * (this.calm ? .5 : 1)), dir, k, i, { pow, up: o.up, big: (o.big ?? 1) * (this.lv > 1 ? 1.12 : 1) }); }
  // 一方から他方へ、吸い込まれるように流れる（引き寄せる・ゲージを奪う・たまる）。flat=まっすぐ寄って、そこで止まる
  flow(i, from, to, n = 10, T = .5, o = {}) { this.flock.put(from, max(3, n * this.q), null, o.motif ?? this.mot[i], i, { pow: .5, up: .8, big: o.big ?? 1, j: .28 * (o.wide ?? 1), mode: o.flat ? 3 : 1, at: this.flock.anchor(to), T }); }
  // 陣：何百枚ものかけらが、その人だけの大きな形を組み、hold 秒たつと弾ける（必殺だけ）。follow=動く体について行く
  form(i, p, o = {}) { if (this.calm) return; const k = this.mot[i], n = [0, 90, 520, 1500][this.lv] * (o.n ?? 1); e1.set(o.dir || 1, 0, 0).applyQuaternion(o.cam ? o.cam.quaternion : NOQ); /* 陣は、いまのカメラへ正面を向ける。dir=その人の前（画面の右か左） */ this.flock.put(p, n, null, k, i, { pow: .4, big: (o.big ?? 1) * (this.lv > 2 ? 1.25 : 1.7), j: .35, mode: 2, at: this.flock.anchor(p, o.scale ?? 1, e1, o.follow), T: o.hold ?? .9 }); }
  /* ---- 細かい粒 ---- 火花・力の筋・漂う光のくず。GPU で動く（grit.js）ので、大きな技では何百も出せる。k=ふだんの数に対する倍率（きれいな段だけ） */
  grain(n) { return max(3, round(n * [0, .8, 2.6, 7][this.lv])); }
  sparks(p, n, pow = 1, dir = null) { e4_.set((dir?.x || 0) * 1.2, (dir?.y || 0) * .6, dir?.z || 0); this.grit.put(p, this.grain(n), e4_, { v: 4.6 * pow, sp: 1, j: .02, life: .27 * (.7 + .4 * pow) * 1.3, w: .0046, g: 7.5, len: 1, sw: .6, kind: 1 }); }
  // 向きのある筋：力の流れ・風
  streaks(p, n, d, o = {}) { this.grit.put(p, n > 1 ? this.grain(n) : n, d, { v: o.v ?? 2, sp: o.sp ?? .5, j: o.j ?? .06, life: o.life ?? .3, w: o.w ?? .006, g: o.g ?? 0, len: o.len ?? 1.6, sw: o.sw ?? 0, c: o.c, kind: o.c ? 0 : 1 }); }
  // 漂う光のくず：力が抜けたあとも、渦に乗って残る。振られた刃にさらわれる
  motes(p, n, d, o = {}) { if (this.calm) n *= .4; this.grit.put(p, this.grain(n), d, { v: o.v ?? 1.4, sp: o.sp ?? .8, j: o.j ?? .2, life: o.life ?? 1.2, w: o.w ?? .0085, g: o.g ?? -.35, len: 1, sw: o.sw ?? 5, c: o.c, kind: 2 }); }
  // 一点へ吸いこまれる粒
  draw(p, to, n, o = {}) { this.grit.put(p, this.grain(n), o.d || NIL, { v: o.v ?? 1.6, sp: 1, j: o.j ?? .5, life: o.life ?? .7, w: o.w ?? .008, len: o.len ?? 2.4, sw: 1, c: o.c, kind: this.grit.into(to, o.k ?? 5) }); }
  /* ---- 砂ぼこり ---- 二色に塗り分けた、もくもくした煙。薄くなるのでなく、欠けて消える */
  makePuffs() {
    const N = this.NP = 44, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(2, 2); g.index = b.index; g.setAttribute('position', b.attributes.position); const at = (n, c) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * c), c).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.pa = at('pa', 4); this.pb = at('pb', 4); this.pc = at('pc', 4); g.instanceCount = 0;
    this.pm = new THREE.Mesh(g, puffMat()); this.pm.frustumCulled = false; this.pm.renderOrder = 6; this.scene.add(this.pm); this.puffs = Array.from({ length: N }, () => ({ l: 0, m: 1, p: V(), v: V(), s0: 0, s1: 0, o: 1, sd: 0, r: 0, c: new THREE.Color() })); this.pi = 0;
  }
  // 流れる煙が使えるときは、板の煙のかわりに、そちらへ出す。人の煙＝その人だけの色と熱（motif.js の AIR）
  smoke(i, p, o = {}) { const a = this.air, A = AIR[this.mot[i]] || AIR[0]; if (!a || this.calm) return; a.put(p, { c: A[0], heat: A[2] * (o.hot ?? 1), ...o, d: A[1] * (o.d ?? 1) }); }
  puff(p, o = {}) { const q = this.puffs[this.pi = (this.pi + 1) % this.NP]; q.l = q.m = o.life ?? 1.1; q.p.copy(p); q.v.set(o.vx ?? 0, o.vy ?? .12, o.vz ?? 0); q.s0 = o.s ?? .25; q.s1 = o.s1 ?? .7; q.o = o.o ?? .8; q.sd = R(40); q.r = R(TAU); q.c.set(o.c ?? '#d9bd8c'); }
  dust(p, d = 0, n = 3, k = 1) { const X = d.x ?? d, Zz = d.z ?? 0; if (this.air) { this.air.put(e2.set(p.x, .07 * k, p.z), { r: .10 * k + .022 * n, v: [X * 1.5, .5 * k, Zz * 1.5], push: .5 * k, d: min(1.6, .30 * n * k), c: SAND, flat: 1.35 }); return; } n = max(1, round(n * (this.low ? .6 : 1))); for (let i = 0; i < n; i++) { e2.set(p.x + R(.24, -.12), .04 + R(.06) * k, p.z + R(.24, -.12)); this.puff(e2, { vx: X * R(.8, .3), vz: Zz * R(.8, .3), vy: R(.20, .06), s: .06 * k, s1: (.15 + R(.13)) * k, life: R(.35, .42) * (.8 + .2 * k), o: .80 }); } }
  breath(p, d) { e2.set(p.x + d.x * .06, p.y, p.z + d.z * .06); this.puff(e2, { vx: d.x * .24, vy: .05, vz: d.z * .24, s: .015, s1: .075, life: 1.0, o: .22, c: '#f4f5f4' }); }
  updPuffs(dt) { const A = this.pa.array, B = this.pb.array, C = this.pc.array; let n = 0; for (const q of this.puffs) { if (q.l <= 0) continue; q.l -= dt; if (q.l <= 0) continue; const u = 1 - q.l / q.m; q.p.addScaledVector(q.v, dt); q.v.multiplyScalar(exp(-2.4 * dt)); const i = n * 4; A[i] = q.p.x; A[i + 1] = q.p.y; A[i + 2] = q.p.z; A[i + 3] = (q.s0 + (q.s1 - q.s0) * (1 - (1 - u) ** 3)) * 1.35; B[i] = u; B[i + 1] = q.sd; B[i + 2] = q.r + u * .7; B[i + 3] = q.o; C[i] = q.c.r; C[i + 1] = q.c.g; C[i + 2] = q.c.b; n++; } this.pm.geometry.instanceCount = n; this.pm.visible = n > 0; if (n) this.pa.needsUpdate = this.pb.needsUpdate = this.pc.needsUpdate = true; }
  /* ---- 血 ---- */
  makeBlood() {
    this.blood = Array.from({ length: 90 }, () => ({ l: 0, p: V(), v: V(), r: 0 })); this.bi = 0; this.bm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), bloodMat(new THREE.Color('#a80f1e')), 90); this.bm.frustumCulled = false; this.bm.count = 0; this.scene.add(this.bm);
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; const s2 = sc.getContext('2d'); s2.fillStyle = '#8a0d1c'; for (let i = 0; i < 40; i++) { const a = R(6.28), r = R(46), q = R(9, 1) * (1 - r / 60); s2.beginPath(); s2.ellipse(64 + cos(a) * r, 64 + sin(a) * r, q * 1.2, q, a, 0, 6.28); s2.fill(); } const stT = new THREE.CanvasTexture(sc); stT.colorSpace = THREE.SRGBColorSpace;
    this.stains = Array.from({ length: 10 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), stainMat(stT, i)); m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 1; this.scene.add(m); return m; }); this.sti = 0;
  }
  spill(p, dir, way, t = 1) { const n = round([18, 34, 60][t] * (this.low ? .6 : 1)), up = way === 'r' ? 1.5 : way === 'd' ? .55 : .8; for (let i = 0; i < n; i++) { const b = this.blood[this.bi = (this.bi + 1) % 90], k = R() ** 1.6 * (2.4 + 1.1 * t) + .3, sp = R(.9, -.45); b.p.set(p.x + R(.05, -.025), p.y + R(.08, -.04), p.z + R(.05, -.025)); b.v.set(dir * cos(sp) * k * .62, k * R(.62, .10) * up + k * .2, sin(sp) * k * .62); b.r = R() ** 2 * .0085 + .0022; b.l = 1.6; } }
  updBlood(dt) { let n = 0; for (const b of this.blood) { if (b.l <= 0) continue; b.l -= dt; b.v.y -= 9.5 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < .012) { if (b.r > .0052) { const s = this.stains[this.sti++ % 10]; s.position.set(b.p.x, .004 + (this.sti % 10) * .0004, b.p.z); s.rotation.z = R(6.28); s.scale.setScalar(R(.16, .07)); s.visible = true; } b.l = 0; continue; } ob.position.copy(b.p); ob.lookAt(e1.copy(b.p).add(b.v)); ob.scale.set(b.r, b.r, b.r * (1 + b.v.length() * .55)); ob.updateMatrix(); this.bm.setMatrixAt(n++, ob.matrix); } this.bm.count = n; this.bm.visible = n > 0; if (n) this.bm.instanceMatrix.needsUpdate = true; }
  /* ---- 残像 ---- 一気に動いた跡に、体の影を残す（ふだんの1枚に、もう2枚足す） */
  // 二人が決まった時に、残像の体も用意し、一度だけ（透けきった姿で）描いておく。戦いの途中で引っかからないように
  men(F) { if (this.F_ === F) return; for (const f of this.F_ || []) for (const g of this.echoes.get(f) || []) { for (const m of g.ms) this.scene.remove(m); g.m.dispose(); } this.F_ = F; this.live.length = 0; this.warm = []; this.seen_ = 0; if (this.low) return; for (const f of F) { const G = f.ghost, L = [0, 1].map(() => new G.constructor(this.scene, G.ms.map(m => m.geometry), G.skel.boneInverses, f.look)); L.i = 0; this.echoes.set(f, L); for (const g of L) { g.m.uniforms.t.value = 1; g.show(true); this.warm.push(g); } } }
  echo(f, wait = 0) { const L = this.low || this.calm ? null : this.echoes.get(f); if (!L) return; const g = L[L.i = (L.i + 1) % 2]; g.wait_ = wait; g.f_ = f; if (!this.live.includes(g)) this.live.push(g); if (!wait) g.go(f); }
  /* ==== 起きたことごとの組み立て ==== だれがしても、同じ色・同じ形。p=場所 dir=その人が前へ出る向き(±1) */
  // 弾いた（青）：受けた所で×の光、うしろに筆の輪。鉄の火花が上へ噴く
  guard(i, p, k = 1, dir = 1) { const T = T_.guard, c = this.calm; this.put('glow', p, 1.7 * k, { tone: T, dur: .22, at: 'back', al: .40 }); this.put('burst', p, .80 * k, { tone: T, dur: .18, rot: PI / 2, koma: 20, at: 'back', v: [.5, 8, 1.9, .9] }); for (const s of [1, -1]) this.put('line', p, [(s > 0 ? 1.7 : 1.25) * k, .4], { tone: T, dur: .20, rot: dir * s * .86, wait: s > 0 ? 0 : .02, v: [.024, .1, 8] }); if (!c) this.put('ring', p, 1.75 * k, { tone: T, dur: .40, at: 'back', v: [.15, .55, dir > 0 ? .1 : .6, 1] }); this.petals(T, p, 9, 1.0, e3.set(dir * .3, .9, .1)); this.sparks(p, round(58 * k), .7 + .6 * k, e3.set(-dir * .25, .55, .2)); this.streaks(p, 12, V(dir * .6, 1, .1), { v: 4.6 * k, sp: .38, life: .30, w: .011, len: 1.7, c: [.80, .93, 1] }); this.shine(T, p, 1.5 * k, 3.0, .24); }
  // 弾いて押し返す（青）：重なった輪が、相手の方へ走る
  shove(p, dir) { for (let k = 0; k < 3; k++) this.put('ring', e4.set(p.x + dir * (.30 + .42 * k), p.y, p.z), [(.62 + .1 * k), 1.35 + .28 * k], { tone: T_.guard, dur: .30, wait: .045 * k, rot: dir * -.08, at: 'back', v: [.15, .5, .1, .9] }); this.put('fan', e4.set(p.x + dir * .75, p.y, p.z), 1.5, { tone: T_.guard, dur: .30, rot: dir > 0 ? 0 : PI, at: 'back', v: [.42, 9] }); this.dust(e2.set(p.x + dir * .4, 0, p.z), dir * 1.6, 3, 1.05); }
  // かわした（若緑）：体のよこを、風の弧がすり抜ける
  evade(i, p, dir) { const T = T_.dodge; for (let k = 0; k < 2; k++) this.put('slash', e4.set(p.x + dir * .05, p.y + (k ? -.34 : .22), p.z), [1.75 - .3 * k, 1.0], { tone: T, dur: .30, wait: .03 * k, rot: dir > 0 ? PI - .12 : .12, at: k ? 'back' : 'in', v: [(k ? -.22 : .26) * -dir, .045, .4, 0] }); this.streaks(p, 12, V(-dir, .1, .15), { v: 3.0, sp: .28, life: .32, w: .009, len: 2.6, j: .34, c: [.72, 1, .42] }); this.petals(T, p, 5, .8, e3.set(-dir * .6, .4, .1), { big: .8 }); this.dust(e2.set(p.x, 0, p.z), -dir * .8, 1, .8); }
  // 崩れた（黄）：構えが砕けて、破片が落ちる
  broke(i, p) { const T = T_.broke; this.put('burst', p, 1.7, { tone: T, dur: .28, rot: PI / 2, koma: 14, at: 'back', v: [.15, 11, 2.4, .4] }); if (!this.calm) this.put('ring', e4.set(p.x, 0, p.z), 2.1, { tone: T, dur: .44, at: 'flat', v: [.13, .55, R(), 1] }); this.petals(T, p, 16, 1.05, e3.set(0, .5, .1), { big: 1.15 }); this.dust(e2.set(p.x, 0, p.z), 0, 3, 1.05); this.tint(T, .20); }
  // 刃で崩した（黄）：当たった所に、割れる線
  snap(p, dir) { for (let k = 0; k < 3; k++) this.put('line', p, [1.3 - .2 * k, .3], { tone: T_.broke, dur: .22 + .03 * k, wait: .02 * k, rot: [.5, -1.0, 1.7][k] * dir, v: [.018, .3, 8] }); }
  // 背中を取られた（紫）：うしろから、矢じりの形が迫る
  turn(i, p, dir) { const T = T_.back; this.flow(T, e1.set(p.x - dir * 1.25, p.y + .02, p.z + .1), e2.set(p.x - dir * .16, p.y + .02, p.z), 7, .26, { big: 1.6, wide: .8, flat: 1 }); this.put('fan', e4.set(p.x - dir * .60, p.y, p.z), 1.2, { tone: T, dur: .34, rot: dir > 0 ? PI : 0, at: 'back', v: [.62, 7] }); this.put('burst', e4.set(p.x - dir * .16, p.y + .46, p.z), .62, { tone: T, dur: .28, rot: PI / 2, koma: 12, v: [.3, 5, 1.2, .6] }); this.tint(T, .22); }
  // ゲージがたまった（桃）：足もとから、光の粒が胸へ昇る
  gain(i, p) { const T = T_.gauge; this.flow(T, e1.set(p.x, .25, p.z), e2.set(p.x, p.y + .05, p.z), 7, .50, { big: 1.1, wide: 1.2 }); this.draw(e4.set(p.x, .15, p.z), e2, 22, { c: [1, .36, .78], j: .42, life: .6, v: 1.2 }); this.put('ring', p, .95, { tone: T, dur: .34, wait: .16, at: 'back', v: [.16, .5, R(), .9] }); this.streaks(e4.set(p.x, .1, p.z), 7, V(0, 1, 0), { v: 2.4, sp: .22, life: .42, w: .008, len: 2, j: .24, c: [1, .45, .85] }); }
  // ゲージを奪った（桃）：光の粒が相手から抜けて、こちらへ吸われる
  drain(i, from, to) { const T = T_.gauge; this.flow(T, from, to, 9, .62, { big: 1.2, wide: .55 }); this.draw(from, to, 60, { c: [1, .36, .78], j: .30, life: .8, v: 2.2, k: 6 }); this.put('gather', from, 1.4, { tone: T, dur: .34, at: 'back', v: [.2, 18] }); this.put('ring', to, 1.1, { tone: T, dur: .36, wait: .34, at: 'back', v: [.16, .5, R(), .9] }); }
  // 壁（橙）：ひびが壁を走り、破片が手前へ降る。out=壁から離れる向き
  splat(p, out, big = 1) { const T = T_.wall; if (this.air) this.air.put(e4.set(p.x + out * .16, p.y, p.z), { r: .28 * big, v: [out * 3.0 * big, .3, 0], push: 2.2 * big, d: 1.15 * big, c: SAND, T: .06 }); this.put('glow', p, 2.2 * big, { tone: T, dur: .28, at: 'back', al: .40 }); this.put('crack', e4.set(p.x - out * .02, p.y, p.z + .475), 2.5 * big, { tone: T, dur: 1.5, at: 'in', order: 3, v: [-out, 10, .30] }); this.put('fan', e4.set(p.x + out * .60, p.y, p.z), 1.45 * big, { tone: T, dur: .28, rot: out > 0 ? 0 : PI, at: 'back', v: [1.05, 11] }); if (!this.calm) this.put('ring', p, [.95 * big, 2.2 * big], { tone: T, dur: .38, at: 'back', v: [.15, .55, R(), 1] }); this.petals(T, p, round(9 * big), 1.4, e3.set(out * .9, .4, .3), { big: 1.15 }); this.sparks(p, 24 * big, .85, e3.set(out * .6, .3, .1)); for (let k = 0; k < 3; k++) this.puff(e2.set(p.x + out * .08, p.y + R(1.1, -.6), p.z + R(.4, -.2)), { vx: out * R(.8, .4), vy: R(.4), s: .06, s1: R(.14, .16) * big, life: R(.4, .5), o: .8 }); this.dust(e2.set(p.x, 0, p.z), out * 1.4, 3, 1.2 * big); }
  // ぶつかり合い（火花）：左右から押し合って弾ける
  meet(p, k = 1) { const c = this.calm; this.put('glow', p, 1.8 * k, { tone: 2, dur: .22, at: 'back', al: .42 }); for (const i of [0, 1]) this.put('fan', e4.copy(p).setX(p.x + (i ? .50 : -.50) * k), 1.1 * k, { tone: 2, dur: .26, rot: i ? 0 : PI, at: 'back', v: [.60, 9] }); this.put('burst', p, .86 * k, { tone: 2, dur: .18, rot: PI / 2, koma: 20, at: 'back', v: [.6, 10, 1.9, .9] }); if (!c) this.put('ring', p, [1.1 * k, 1.9 * k], { tone: 2, dur: .32, at: 'back', v: [.13, .6, R(), 1] }); this.petals(2, p, 9, 1.2, e3.set(0, .7, .1)); this.sparks(p, 60, 1.15); this.dust(e2.set(p.x, 0, p.z), .8, 2, .9); this.dust(e2.set(p.x, 0, p.z), -.8, 2, .9); }
  // 体の当たり（白）：蹴り・体当たり・頭突き
  thump(p, dir, k = 1) { const T = T_.body, r = dir > 0 ? 0 : PI; this.put('burst', p, 1.25 * k, { tone: T, dur: .18, rot: r, koma: 18, at: 'back', v: [.8, 9, 2.0, .8] }); this.put('ring', p, [.72 * k, 1.60 * k], { tone: T, dur: .30, at: 'back', rot: dir * -.1, v: [.19, .5, .1, .9] }); this.put('ring', e4.copy(p).setX(p.x + dir * .34 * k), [.50 * k, 1.15 * k], { tone: T, dur: .28, wait: .035, at: 'back', rot: dir * -.1, v: [.14, .5, .6, 1] }); this.put('fan', e4.copy(p).setX(p.x + dir * .55 * k), 1.25 * k, { tone: T, dur: .24, rot: r, at: 'back', v: [.5, 9] }); this.dust(e2.set(p.x - dir * .3, 0, p.z), dir * .5, 2, .9); this.streaks(p, 20, V(dir, .25, .1), { v: 4.6 * k, sp: .6, life: .26, w: .012, len: 1.6, c: [1, .97, .92] }); }
  // つかんだ（白）：四方から線が集まって、ぎゅっと締まる
  grab(p) { const T = T_.body; this.put('gather', p, 1.5, { tone: T, dur: .26, at: 'front', v: [.16, 16] }); this.put('ring', p, .85, { tone: T, dur: .26, at: 'back', v: [.18, .5, R(), .8] }); this.sparks(p, 8, .5); this.dust(e2.set(p.x, 0, p.z), 0, 2, .8); }
  // 投げた（白）：体を運ぶ大きな弧
  throw_(p, dir, over) { const T = T_.body; this.put('slash', e4.set(p.x + dir * (over ? -.30 : .40), p.y + .15, p.z), [2.6, 1.8], { tone: T, dur: .44, rot: over ? (dir > 0 ? PI - .30 : .30) : (dir > 0 ? .30 : PI - .30), at: 'back', v: [(over ? .48 : .30) * (over ? -dir : dir), .075, .6, 0] }); this.streaks(p, 12, V(dir * (over ? -.6 : .8), .8, 0), { v: 3.6, sp: .28, life: .32, w: .010, len: 2.6, j: .18, c: WIND }); this.dust(e2.set(p.x, 0, p.z), -dir, 2, 1); }
  // 地面に落ちた（白と路面）
  slam(p, k = 1) { const g = V(p.x, .10, p.z); this.put('burst', g, 1.25 * k, { tone: T_.body, dur: .20, rot: PI / 2, koma: 18, at: 'back', v: [.7, 10, 1.9, .7] }); this.quake(g, T_.road, .74 * k); this.put('ring', g, 2.5 * k, { tone: T_.road, dur: .42, at: 'flat', v: [.13, .6, R(), 1] }); this.sparks(g, 14, .7, e3.set(0, 1, 0)); }
  // 一気に間合いを詰める（風）：蹴り出した砂ぼこり・体を追う筋・残像
  dash(i, f, dir) { const p = f.chestPos, g = V(p.x - dir * .28, 0, p.z); if (this.air) this.air.put(e4.set(p.x - dir * .15, .08, p.z), { to: e3.set(p.x - dir * .85, .10, p.z), r: .15, v: [-dir * 2.0, .8, 0], push: 1.0, d: .95, c: SAND, flat: 1.3, T: .05 }); this.dust(g, -dir * 1.7, 4, 1.15); if (!this.calm) { for (let k = 0; k < 3; k++) this.put('line', e4.set(p.x - dir * (.55 + .2 * k), [.45, 1.05, 1.42][k], -.1), [2.1 - .3 * k, .3], { tone: T_.road, dur: .24 + .03 * k, wait: .015 * k, rot: dir > 0 ? 0 : PI, at: 'back', v: [.018, .55, 6] }); f.ghost?.go(f); this.echo(f, .055); this.echo(f, .11); } this.streaks(p, 16, V(-dir, .02, 0), { v: 4.2, sp: .10, life: .30, w: .010, len: 3.4, j: .46, c: WIND }); }
  // 届かず空振り（風）：刃の先で風だけが鳴る
  whiff(p, dir) { this.put('ring', p, [.50, 1.0], { tone: T_.road, dur: .32, at: 'back', rot: dir * -.2, v: [.11, .5, .1, 1.1], al: .75 }); this.streaks(p, 12, V(dir, -.05, .05), { v: 3.2, sp: .20, life: .36, w: .007, len: 2.8, j: .22, c: [1, .97, .92, .7] }); }
  // 左右が入れ替わった（風）：二つの巴が回り、足もとに弧が残る
  swap(p) { this.put('swirl', p, [2.4, 1.4], { tone: T_.road, dur: .48, at: 'back', v: [.15, 1.1, 2] }); this.put('swirl', e4.set(p.x, 0, p.z), 2.5, { tone: T_.road, dur: .55, at: 'flat', v: [.17, 1.1, 2] }); this.dust(e2.set(p.x - .45, 0, p.z), .9, 2, 1); this.dust(e2.set(p.x + .45, 0, p.z), -.9, 2, 1); this.streaks(p, 12, V(0, .3, 1), { v: 2.6, sp: .7, life: .32, w: .008, len: 2.6, j: .35, c: WIND }); }
  // 引き寄せた（白）：相手から自分へ、筋が流れこむ
  pull(from, to) { const d = sign(to.x - from.x) || 1; this.put('line', e4.copy(from).lerp(to, .5), [max(.8, abs(to.x - from.x) * 1.4), .4], { tone: T_.body, dur: .34, rot: d > 0 ? 0 : PI, at: 'back', v: [.030, .6, 4] }); this.put('gather', from, 1.3, { tone: T_.body, dur: .28, at: 'back', v: [.2, 14] }); this.streaks(from, 18, V(d, .05, 0), { v: 4.8, sp: .14, life: .30, w: .011, len: 3, j: .26, c: WIND }); this.dust(e2.set(from.x, 0, from.z), d * 1.2, 3, 1); }
  // 吹き飛ぶ（風）：体を追う太い筋
  fly(p, dir) { for (let k = 0; k < (this.calm ? 1 : 3); k++) this.put('line', e4.set(p.x - dir * (.2 + .25 * k), p.y + [.05, .34, -.32][k], p.z), [2.6 - .4 * k, .36], { tone: T_.body, dur: .28 + .04 * k, wait: .02 * k, rot: dir > 0 ? 0 : PI, at: 'back', v: [.026 - .005 * k, .5, 6] }); this.streaks(p, 18, V(dir, .05, 0), { v: 5.8, sp: .2, life: .4, w: .012, len: 3.2, j: .4, c: WIND }); this.dust(e2.set(p.x, 0, p.z), dir * .9, 5, 1.25); }
  /* ---- その人の色を使うもの ---- */
  // 力をためる（剛撃・超必殺）
  charge(i, f, big) { const p = f.chestPos, g = V(p.x, 0, p.z), z = big ? 1.35 : 1; this.put('gather', p, 2.7 * z, { tone: i, dur: .55, at: 'back', v: [.12, 24] }); this.crest(i, g, 2.3 * z, { at: 'flat', dur: .75, spin: 2, hold: .62 }); this.put('glow', g, [2.6 * z, 2 * z], { tone: i, dur: .6, at: 'flat', al: .55 }); this.streaks(g, 12, V(0, 1, 0), { v: 2.8, sp: .3, life: .42, w: .011, len: 2.4, j: .32, c: this.glows[i] }); this.petals(i, g, 6, .7, e3.set(0, 1.2, 0)); this.smoke(i, e4.set(p.x, .22, p.z), { ring: .62 * z, r: .15, push: -1.6, v: [0, .8, 0], d: .55, T: .22 }); this.draw(p, e4.copy(p), big ? 110 : 60, { c: this.glows[i], j: 1.15 * z, life: .62, v: .5, k: 4.2, w: .009 }); }
  jump(i, p, own) { const g = V(p.x, 0, p.z); this.dust(g, .9, 2, 1.05); this.dust(g, -.9, 2, 1.05); if (own) this.crest(i, g, 1.7, { at: 'flat', dur: .42, hold: .3 }); else this.put('ring', g, 1.6, { tone: T_.road, dur: .32, at: 'flat', v: [.13, .6, R(), 1] }); this.streaks(g, 9, V(0, 1, 0), { v: 2.8, sp: .25, life: .30, w: .009, len: 2.2, j: .25, c: own ? this.glows[i] : WIND }); }
  land(p, k = 1) { const g = V(p.x, 0, p.z); this.dust(g, 1.2 * k, 2, 1.1 * k); this.dust(g, -1.2 * k, 2, 1.1 * k); this.put('ring', g, 1.9 * k, { tone: T_.road, dur: .34, at: 'flat', v: [.13, .6, R(), 1] }); }
  // 打たれても止まらない（剛撃など）：その人の紋が、盾のように一瞬立つ
  armor(i, p, c) { this.put('burst', p, .7, { tone: 2, dur: .16, koma: 20, at: 'back', v: [.2, 8, 1.8, .8] }); this.crest(i, c, 1.8, { at: 'back', dur: .40, hold: .25 }); this.sparks(p, 24, .8); }
  // 特技が働いた：胸と足もとに、その人の紋が小さく一度だけ
  pas(i, p) { this.crest(i, p, .95, { at: 'back', dur: .40, big: 1.1, spin: 1.4, hold: .35 }); this.crest(i, e4.set(p.x, 0, p.z), 1.25, { at: 'flat', dur: .5, hold: .3 }); this.petals(i, p, 4, .6, e3.set(0, .8, 0), { big: .8 }); }
  // 追い込まれて、超必殺を出せるようになった：体から気が立ちのぼる
  brink(i, f) { const p = f.chestPos, g = V(p.x, 0, p.z); this.smoke(i, e4.set(p.x, .18, p.z), { ring: .34, r: .15, v: [0, 2.4, 0], d: .55, T: .55 }); this.crest(i, p, 3.0, { at: 'back', dur: 1.0, spin: 2, hold: .6 }); this.crest(i, g, 2.9, { at: 'flat', dur: 1.2, spin: 2, hold: .7 }); this.put('crown', e4.set(p.x, .62, p.z - .24), [1.9, 1.25], { tone: i, dur: .7, at: 'in', order: 4, v: [8, .3, 0, CROWN[this.mot[i]]] }); this.put('glow', p, 2.6, { tone: i, dur: .8, at: 'back', al: .5 }); this.petals(i, p, 24, 1.25, e3.set(0, 1, 0)); this.streaks(p, 26, V(0, 1, 0), { v: 3.4, sp: .4, life: .6, w: .012, len: 2.6, j: .32, c: this.glows[i] }); this.tint(i, .5); }
  /* ---- 毎コマ ---- dt=ゲームの時間（止めの間は0、スローでは小さい） */
  update(dt, cam) {
    if (dt > 0) this.dtg = dt; { const n = rank(); if (n !== this.rk) { this.rk = n; this.tier(n); } } feed(this.F_, dt); if (this.warm?.length && this.seen_++ > 1) { for (const g of this.warm) if (g.t > 1) g.show(false); this.warm.length = 0; } this.lens?.(cam); cam.getWorldDirection(this.vd); this.vd.y = 0; this.vd.normalize(); const q = this.slow ? this.slow() : 1, r = beat.r * q, mk = max(dt * q, r * .80), fl = max(dt * q, r * .30); // 形は止めの間も動かし切る。粒は、止めの間はゆっくり漂う（宙に浮いて見える）
    for (const k in this.marks) for (const b of this.marks[k].L) { if (!b.on) continue; if (b.wait > 0) { b.wait -= mk; if (b.wait > 0) continue; b.m.visible = true; } if (b.back && b.l === 0) b.m.position.copy(b.base).addScaledVector(this.vd, .42); b.l += mk / b.d; if (b.l >= 1) { b.on = false; b.m.visible = false; continue; } b.u.p.x = b.l; if (b.koma) b.u.p.y = b.sd + floor(b.l * b.d * b.koma); if (!b.flat) { b.m.quaternion.copy(cam.quaternion); if (b.rot) b.m.quaternion.multiply(qa.setFromAxisAngle(Z, b.rot)); } }
    if (shared.uBlast) { const B = this.blow; B.z = B.z < .02 ? 0 : B.z * exp(-r * 17); B.w *= exp(-r * 9); shared.uBlast.value.copy(B); }
    this.updTrails(max(dt * q, r * .28), cam); this.grit.update(fl); this.flock.update(fl, this.grit.U.w); this.air?.update(fl, this.grit.U.w); this.rock.update(fl); this.updPuffs(fl); this.updBlood(max(dt * q, r * .18));
    for (const s of this.spins) if (s.on) { s.t += mk / s.D; if (s.t >= 1) { s.on = null; s.m.visible = false; continue; } s.u.p.x = s.t; s.m.matrix.copy(s.on.matrix).multiply(mt.makeScale(s.R, s.L, s.R).setPosition(0, s.y, 0)); }
    if (this.tintK > 0) { this.tintK = max(0, this.tintK - r / this.tintT); const k = this.tintK ** .7; shared.uHaze.value.copy(this.haze[0]).lerp(this.tintC, k * .85); shared.uHaze2.value.copy(this.haze[1]).lerp(this.tintC, k * .85); }
    for (let i = this.live.length - 1; i >= 0; i--) { const g = this.live[i]; if (g.wait_ > 0) { g.wait_ -= fl; if (g.wait_ <= 0) g.go(g.f_); continue; } g.update(fl); if (g.t > 1) this.live.splice(i, 1); }
  }
  clear() { this.slow = null; for (const b of this.booms) { b.on = false; b.m.visible = false; } this.grit.clear(); this.flock.clear(); this.air?.clear(); this.rock.clear(); for (const b of this.blood) b.l = 0; for (const s of this.stains) s.visible = false; for (const q of this.puffs) q.l = 0; for (const t of this.trails) { t.n = 0; t.m.visible = false; if (t.w) t.w.visible = false; } for (const s of this.spins) { s.on = null; s.m.visible = false; } for (const g of this.live) g.off(); this.live.length = 0; if (this.tintK > 0) { this.tintK = 0; shared.uHaze.value.copy(this.haze[0]); shared.uHaze2.value.copy(this.haze[1]); } }
  // 人に合わせて、色と柄を替える
  dress(ids) { ids.forEach((id, i) => { const h = HUE[id], arm = CAST[id.replace('2', '')]?.arm || 'kata'; this.arm[i] = arm; this.stk[i] = STROKE[arm]; this.TONE[i] = h.tone; this.glows[i] = h.glow; this.mot[i] = h.motif; this.st[i] = h.st; for (const u of [this.trails[i].u, this.trails[i + 2].u, this.spins[i].u]) { u.a.set(h.tone[0]); u.b.set(h.tone[1]); u.ink.set(h.tone[2]); } this.trails[i].u.p.y = this.trails[i + 2].u.p.y = h.motif; this.pal.forEach((L, k) => L[i].set(h.tone[k])); this.swing(i); }); }
  // 映像の中へも、軌跡・突きの光・かけらを写す（層1・2＝左右の人だけを写す層。人物は fighter.js の put で分けてある）
  share() { this.trails.forEach((t, k) => t.m.layers.enable(1 + (k & 1))); this.spins.forEach((s, k) => s.m.layers.enable(1 + k)); for (const m of [this.flock.m, this.grit.m, ...this.booms.map(b => b.m)]) if (m !== this.pm) { m.layers.enable(1); m.layers.enable(2); } } // 板の煙だけは写さない（顔の前に浮くため）
}
