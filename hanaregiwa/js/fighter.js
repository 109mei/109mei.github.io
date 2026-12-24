// キャラ：造形データの読み込み、骨の計算（手足は目標位置から逆算）、武器
import * as THREE from 'three';
import { LOOKS } from './looks.js?v=12250218';
import './looks_a.js?v=12250218'; import './looks_b.js?v=12250218'; import './looks_c.js?v=12250218';
import { shared } from './shared.js?v=12250218';
import { toonMaterials, ghostMaterial, pack } from './toon.js?v=12250218';
import { bones, ANKLE } from './bones.js?v=12250218';
import { pistol } from './pistol.js?v=12250218';
import { MORE, reskin, pivots, bendTorso } from './torso.js?v=12250218';
import { KEYS, K } from './keys.js?v=12250218';
import { makeSword, BLADE } from './blades.js?v=12250218';
import { around } from './around.js?v=12250218';
import { ARMS } from './arms.js?v=12250218';
import { Arm, PALM, HAND } from './limb.js?v=12250218';
import { Hand, loadHand, grip } from './hand.js?v=12250218';
import { frame, warp, BUILD_OF } from './build.js?v=12250218';
import { Head, headGeo, bare } from './head.js?v=12250218'; // 顔と髪
import { lash } from './lash.js?v=12250218';
export { shared, BLADE, KEYS, K };
let BONES, JOINTS, PARTS; // assets/body.json（自作の造形データ）
export const BODY_BYTES = 538841;
export async function loadBody(progress = () => { }) {
  const hand = loadHand(), r = await fetch(new URL('../assets/body.json?v=12250218', import.meta.url)); if (!r.ok) throw new Error('造形データを読めませんでした'); let txt;
  if (r.body) { const rd = r.body.getReader(), ch = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; progress(Math.min(1, n / BODY_BYTES)); } txt = await new Blob(ch).text(); } else txt = await r.text();
  ({ BONES, JOINTS, PARTS } = JSON.parse(txt)); BONES.push(...MORE); /* 胴の骨を足す（torso.js） */ await hand; prepare();
}
// 髪の揺れ方：[元の垂れ方から曲がる大きさ, 揺れの速さ]。長くおろした髪は小さく、束ねた髪や布の尾は大きくなびく
const STRAND = { hairNo: [.52, 11], hairD: [.50, 11.5], hair_cyan: [.36, 13], hair_mint: [.70, 11], hairMage: [.86, 9.5], hairC: [.85, 11.5], hairAz: [.80, 12], hairR: [1.25, 12], hairCo: [1.2, 12], hairTe: [.9, 12], hairSepia: [.55, 13], hair_gris: [1.2, 12] };
const waits = {}, part = n => PARTS?.[n] ? null : waits[n] ||= fetch(new URL(`../assets/${n}.json?v=12250218`, import.meta.url)).then(r => { if (!r.ok) throw new Error('造形データを読めませんでした'); return r.json(); }).then(j => { PARTS[n] = j; if (j.tail) TAIL[n] = j.tail.map(a => V(a[0], a[1], a[2])); }).catch(e => { delete waits[n]; throw e; });
export { LOOKS };
export const loadLook = id => Promise.all([part(LOOKS[id].wear), part(LOOKS[id].hair)]); // 服と髪は、選ばれたときに読む
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
const TYPES = { int16: Int16Array, int8: Int8Array, uint8: Uint8Array, uint16: Uint16Array };
const cache = {};
function geo(name) {
  if (cache[name]) return cache[name];
  const { meta, b64 } = PARTS[name], bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const a = k => { const [o, t, n] = meta[k]; return new TYPES[t](u.buffer, o, n); };
  if (meta.hp) { a.n = a('n'); return cache[name] = headGeo(a, PARTS[name]); } // 顔と髪の網（新しい書き出し）
  return cache[name] = reskin(pack({ P: Float32Array.from(a('p'), v => v / 16000), N: Float32Array.from(a('n'), v => v / 127), I: a('i'), m: a('m'), ao: a('a'), flow: meta.f ? a('f') : null, si: meta.f ? a('si') : null, sw: meta.f ? a('sw') : null }), BONES);
}
// 袖の下に隠れる腕の肌は、はじめから描かない。ひじを深く曲げたとき、内側のしわから肌がのぞくのを防ぐ（描く三角も減る）。袖がどこまで覆うかは、服の点の並びから測る（口から3cmは残す）
const bared = {}; function skin(wear) {
  if (bared[wear]) return bared[wear]; const g = geo('base'), w = geo(wear), N8 = 8, BIN = .01, nb = Math.ceil((LA + LB) / BIN) + 1, p = V(), a = V(), e = V(), hold = {};
  const walk = (G, f) => { const P = G.attributes.position, S = G.attributes.skinIndex, W = G.attributes.skinWeight; for (let i = 0; i < P.count; i++) { let k = 0; for (let j = 0; j < 4; j++) { const b = S.array[i * 4 + j]; if (b >= 5 && b <= 8) k += W.array[i * 4 + j]; } if (k < 128) continue; // 腕の骨に付いた点だけ
    p.fromBufferAttribute(P, i); const s = p.z > 0 ? 'R' : 'L', { S: A, E, W: Z } = J[s], up = p.y - E.y > 0 && t1.subVectors(p, E).dot(t2.subVectors(E, A)) < 0, o = up ? A : E, q = up ? E : Z; a.subVectors(q, o).normalize(); e.subVectors(p, o); const u = e.dot(a); e.addScaledVector(a, -u); f(i, s, Math.round(((up ? 0 : LA) + u) / BIN), e.length() > .13 ? -1 : Math.floor((Math.atan2(e.y, e.x) / Math.PI + 1) * .5 * N8) % N8); } };
  for (const s of 'RL') hold[s] = Array.from({ length: nb }, () => 0); walk(w, (i, s, b, k) => { if (k >= 0 && b >= 0 && b < nb) hold[s][b] |= 1 << k; });
  const full = {}; for (const s of 'RL') full[s] = hold[s].map((_, b) => { let m = 0; for (let j = Math.max(0, b - 3); j <= Math.min(nb - 1, b + 3); j++) m |= hold[s][j]; return m === 255; }); // 前後3cmのうちに、まわり全部の点がある所＝覆われている
  const end = Math.round((LA + LB) / BIN) - 1; // 手首の先は、手の形（hand.js）が受けもつ
  const hide = new Uint8Array(g.attributes.position.count); walk(g, (i, s, b) => { let ok = g.attributes.aX.array[i * 4] === 0; for (let j = b - 6; j <= b + 6 && ok; j++) ok = j < 0 || full[s][Math.min(j, end)]; if (ok) hide[i] = 1; });
  const I = g.index.array, L = []; for (let i = 0; i < I.length; i += 3) if (!(hide[I[i]] && hide[I[i + 1]] && hide[I[i + 2]])) L.push(I[i], I[i + 1], I[i + 2]); const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(new THREE.BufferAttribute(new I.constructor(L), 1)); return bared[wear] = o;
}
/* ---------- 骨 ---------- */
let J, PIV, LA, LB, TAIL, STD; // 作ったときの体（ふつうの体）の骨。その人の骨は、人ごとの fr（build.js）
function prepare() {
  const vec = a => V(a[0], a[1], a[2]); TAIL = Object.fromEntries(Object.entries(JOINTS.T).map(([k, v]) => [k, v.map(vec)])); const side = s => Object.fromEntries(Object.entries(JOINTS[s]).map(([k, v]) => [k, vec(v)])); J = { R: side('R'), L: side('L') };
  PIV = { hips: V(0, .93, 0), spine: V(0, 1.0, 0), chest: V(0, 1.2, 0), neck: V(-.012, 1.44, 0), head: V(-.004, 1.53, 0), saya: V(.05, 1.01, -.185) };
  LA = J.R.S.distanceTo(J.R.E); LB = J.R.E.distanceTo(J.R.W); STD = { J, PIV };
}
const ax = V(), ay = V(), az = V(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler();
function limb(m, o, to, pole) { ax.subVectors(to, o).normalize(); ay.copy(pole).addScaledVector(ax, -pole.dot(ax)).normalize(); az.crossVectors(ax, ay); return m.makeBasis(ax, ay, az).setPosition(o); }
function ik(o, target, l1, l2, pole, outMid, outEnd) { // 余弦定理。届かないときは手前で止める
  t1.subVectors(target, o); let d = t1.length(); const mx = (l1 + l2) * .9985; t1.divideScalar(d || 1); d = Math.min(Math.max(d, .06), mx); outEnd.copy(o).addScaledVector(t1, d);
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), s = Math.sqrt(Math.max(0, 1 - c * c)); t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize(); outMid.copy(o).addScaledVector(t1, l1 * c).addScaledVector(t2, l1 * s); }
// 胴のだ円（前後 a・左右 b）。造形の寸法と同じ値。中に m だけ入り込んだ深さと、外へ出る向きを返す
const TY = [.90, 1.0, 1.10, 1.22, 1.32, 1.40, 1.46], TA = [.120, .114, .114, .126, .124, .096, .060], TB = [.170, .156, .152, .174, .176, .140, .070], lerpT = (T, y) => { if (y <= TY[0]) return T[0]; for (let i = 1; i < 7; i++) if (y < TY[i]) return T[i - 1] + (T[i] - T[i - 1]) * (y - TY[i - 1]) / (TY[i] - TY[i - 1]); return T[6]; };
const SHAFT = [[0, -.72, .026], [0, -.45, .026], [0, -.30, .026], [0, -.15, .026], [0, .02, .026], [0, .16, .026]]; // 長柄が胴に触れないか見る所
const lp = V(); let FX = 1, FZ = 1; /* いま解いている人の、胴の厚みと幅の割合 */ function torso(p, CI, HI, B, m, out) {
  let top = true, y; lp.copy(p).applyMatrix4(CI); y = lp.y + PIV.chest.y; if (y < 1.10) { top = false; lp.copy(p).applyMatrix4(HI); y = lp.y + PIV.hips.y; } if (y > 1.48 || y < .80) return 0;
  const a = lerpT(TA, y) * FX + m, b = lerpT(TB, y) * FZ + m, r = Math.hypot(lp.x / a, lp.z / b); if (r >= 1) return 0; if (!out) return (1 - r) * a; out.set(lp.x / (a * a) + (r < .15 ? 6 : 0), 0, lp.z / (b * b)).normalize(); const d = (1 - r) / Math.max(1e-3, Math.hypot(out.x / a, out.z / b)); out.transformDirection(top ? B.chest : B.hips); return Math.min(d, .30);
}
const BIG = 1.09, shapes = {}, LIFT = ['hy', 'ky', 'ly', 'qy'].map(k => K[k]), SPREAD = k => 1 + (k - 1) * .7; // BIG=頭の大きさ（体に対して）
const IDLE = { rapier: [.20, .02, .17], sabre: [.03, -.17, .245], dagger: [.29, -.02, .09], whip: [.10, -.11, .36] }; // 片手の武器の左手の、ふだんの場所（胸から見て 前・上・左）：胸の前にかざす・腰に当てる・前で守る・横へ開く
const poleArm = s => V(-.35, -1, .55 * s), C70 = Math.cos(70 * D), S70 = Math.sin(70 * D);
class Ghost {
  constructor(scene, geos, invs, look) {
    this.t = 9; this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.skel = new THREE.Skeleton(this.bones, invs); this.m = ghostMaterial(look, this.skel);
    this.ms = geos.map(g => { const m = new THREE.Mesh(g, this.m); m.frustumCulled = m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.renderOrder = 4; m.visible = false; scene.add(m); return m; });
  }
  show(v) { for (const m of this.ms) m.visible = v; } off() { this.t = 9; this.show(false); }
  go(f) { f.bones.forEach((b, i) => this.bones[i].matrixWorld.copy(b.matrixWorld)); for (const m of this.ms) m.matrixWorld.makeScale(1, 1, f.flip ? -1 : 1); this.skel.update(); this.t = 0; const u = this.m.uniforms, d = f.u.uFwd.value; u.s.value = Math.random() * 20; u.uDrift.value.set(-d.x * .10, .02, -d.z * .10); this.show(true); }
  update(dt) { if (this.t > 1) return; this.t += dt / .46; this.m.uniforms.t.value = Math.floor(this.t * 6 + .5) / 6; if (this.t > 1) this.off(); }
}
// 互いの脚と刀の位置を教え合う（布のめり込みを防ぐため）
export const meet = (a, b) => { for (const [f, o] of [[a, b], [b, a]]) { f.u.uFoe.value = o.u.uOwn.value; f.u.uFat.array[1].copy(o.u.uFat.array[0]); f.u.uCap.value[2] = o.u.uCap.value[0]; f.u.uCap.value[3] = o.u.uCap.value[1]; } };
// 柄を離れた手（qo・lo）：-1=腰に当てる 0=力を抜く 1=前へ差しのべる 2=かぎのように開く 3=二本の指をそろえる。それぞれ [前腕のねじれ（手のひらを下へ向けるのが正）, 甲側への反り, 親指側への傾き]（ラジアン）
// 手首は、楽に曲がる範囲（反り 35 度・傾き 15 度まで）だけを使う。直角に近い反りは、腕の先に別の手を付けたように見える
const FREE = [[1.05, -.40, .06], [.30, .16, -.05], [.16, .27, .15], [.72, .50, .06], [.30, .08, .10], [.10, .04, .02]], FINGER = ['hip', 'relax', 'reach', 'splay', 'two', 'grip']; export { FREE };
export class Fighter {
  constructor(scene, lookName, back, armName = 'kata') { // back=奥行きだけを先に描く場面 armName=持つ武器
    const W = this.W = ARMS[armName]; this.yc = { R: W.R, L: W.dual ? W.R : W.L };
    const look = this.look = LOOKS[lookName];
    this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.B = Object.fromEntries(BONES.map((n, i) => [n, this.bones[i].matrixWorld]));
    this.elbow = { R: V(), L: V() }; this.wrist = { R: V(), L: V() }; this.knee = { R: V(), L: V() }; this.ankle = { R: V(), L: V() }; this.shoulder = { R: V(), L: V() }; this.reach = { R: 0, L: 0 }; this.rev = { R: 0, L: 0 };
    this.pole = { R: V(), L: V() }; this.palm = { R: new THREE.Matrix4(), L: new THREE.Matrix4() }; this.limb = {}; this.seen = { R: new Float64Array(9), L: new Float64Array(9) }; // palm=手の向き（指先・親指側・手のひら）と手首の場所
    const fr = this.fr = frame(STD, BUILD_OF[lookName.replace('2', '')]), b = fr.b, inv = this.bones.map(() => new THREE.Matrix4()); this.skel = new THREE.Skeleton(this.bones, inv); const tm = toonMaterials(look, this.skel, fr); this.u = tm.u; this.bind(STD); const B0 = Object.fromEntries(BONES.map(n => [n, this.B[n].clone()])); this.bind(fr); this.bones.forEach((b, i) => inv[i].copy(b.matrixWorld).invert());
    for (const s of 'RL') { const j = fr.J[s], o = V(0, fr.PIV.chest.y - 1.2, 0), A = this.limb[s] = new Arm(s === 'R' ? 1 : -1, { S: j.S.clone().sub(o), E: j.E.clone().sub(o), W: j.W.clone().sub(o) }, W); A.fx = (b.cd + b.wd) / 2; A.fz = (b.chest + b.waist) / 2; } this.u.uFat.array[0].set(b.thigh, b.calf, (b.chest + b.waist) / 2, b.arm).multiplyScalar(b.size);
    const hd = geo(look.hair).userData.chains && (this.head = new Head(lookName, look, geo(look.hair), this.u, b)); // 顔と髪（head.js）は、体とは別の網・別の塗り・別の骨で動かす
    const fit = (n, wear = '') => shapes[n + wear + '|' + fr.id + !!hd] ||= warp(wear ? hd ? bare(skin(wear)) : skin(wear) : geo(n), BONES, B0, this.B, b); // その人の体に合わせた形
    const now = ['base', look.wear, ...(hd ? [] : [look.hair])].map(n => tm.bake(fit(n, n === 'base' ? look.wear : ''))); this.runs = now.map(q => q.run).filter(Boolean); // いまの形を解く計算（WebGPU のとき。toon.js）
    this.meshes = now.flatMap(q => [tm.body, tm.line].map((mt, i) => { const m = new THREE.Mesh(q.geo, mt); m.frustumCulled = m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.castShadow = !i; scene.add(m); return m; }));
    if (back) for (const q of now) { const m = new THREE.Mesh(q.geo, tm.depth); m.frustumCulled = false; back.add(m); (this.depths ||= []).push(m); }
    const haunt = () => new Ghost(scene, ['base', look.wear, ...(hd ? [] : [look.hair])].map(n => fit(n)), inv, look); this.ghost = haunt(); hd?.join(this, scene, back, ghostMaterial);
    this.echo = () => { const g = haunt(); hd?.haunt(g, scene, ghostMaterial); return g; }; // 残像を、もう一枚
    this.sword = makeSword(lookName.replace('2', ''), W); scene.add(this.sword); this.sword.matrixAutoUpdate = false; if (W.dual) { this.off = makeSword(lookName.replace('2', ''), W, -1); scene.add(this.off); this.off.matrixAutoUpdate = false; this.tip2 = V(); this.base2 = V(); this.clock = 0; this.past = []; } // off=左手の刃
    this.hands = {}; this.fingers = {}; for (const k of 'RL') { const w = k === 'L' && this.off || this.sword, h = this.fingers[k] = new Hand(k, tm.hand, grip(w, this.yc[k], W.punch), { glove: look.glove ? 7 : 0, half: look.glove === .5 }), q = this.hands[k] = h.mesh; scene.add(q); if (back) { back.add(h.back); (this.depths ||= []).push(h.back); } } // 手（hand.js）。hands=描く物 fingers=指の動き。looks の glove：1=指先まで手袋 .5=指先の出る手袋
    this.gun = this.W.id === 'rapier' ? pistol(scene) : null;
    this.parts = [...this.meshes, this.sword, ...(this.off ? [this.off] : []), this.hands.R, this.hands.L, ...(this.depths || [])]; this.lag = V(); this.lagV = V(); this.prev = V(); this.tip = V(); this.base = V(); this.headPos = V(); this.chestPos = V(); this.first = true; this.M = new THREE.Matrix4(); this.rootQ = new THREE.Quaternion();
  }
  // 左右を返す：どちらに立っても、胸と顔が画面のこちらを向くように、奥行き（z）の向きだけを逆にして描く（main.js の facing が決める）。姿勢の計算はいつも元の向きで行い、世界の場所にしたあとで返す（resize）
  // 横から見た形は変わらない。体の板は、点の場所をもう計算してあるので、行列には「裏返した」しるしだけを入れる（three.js が、これを見て面の裏表を直す）。武器と手は、行列そのものが返る
  turn(on) { on = !!on; if (this.flip === on) return; this.flip = on; this.turned = true; for (const m of this.meshes) m.matrixWorld.makeScale(1, 1, on ? -1 : 1); }
  // 剣士を入れ替えるときの出し入れ。side=左右（割り込みの絵で、どちらかだけを写すための層）
  put(on, side) { if (!on) this.ghost.off(); for (const o of this.parts) { o.visible = on; if (on) o.traverse(q => { q.layers.disable(1); q.layers.disable(2); q.layers.enable(1 + side); }); } this.first = true; this.hit = 0; this.u.uBlood.value = 0; }
  bind({ J, PIV, b }) { const B = this.B, fo = b?.foot ?? 1; for (const k in PIV) if (B[k]) B[k].makeTranslation(PIV[k].x, PIV[k].y, PIV[k].z); { const q = this.mid = pivots(PIV, b?.torso ?? 1); for (const k in q) B[k].makeTranslation(q[k].x, q[k].y, q[k].z); }
    for (const s of ['R', 'L']) { const q = J[s], g = s === 'R' ? 1 : -1; limb(B['ua' + s], q.S, q.E, poleArm(g)); limb(B['fa' + s], q.E, q.W, poleArm(g)); limb(B['th' + s], q.H, q.K, V(1, 0, .18 * g)); limb(B['sh' + s], q.K, q.A, V(1, 0, .18 * g)); (this.bind0 ||= {})[s] = { d: V().setFromMatrixColumn(B['ua' + s], 0), y: V().setFromMatrixColumn(B['ua' + s], 1) }; B['ft' + s].makeRotationY(-.16 * g).setPosition(q.A); B['to' + s].makeTranslation(q.A.x + .115 * fo, 0, q.A.z); }
    const T = this.tl = TAIL[this.look.hair].map(v => v.clone().add(PIV.head).sub(STD.PIV.head)); for (let k = 0; k < 3; k++) B['tl' + (k + 1)].makeTranslation(T[k].x, T[k].y, T[k].z); this.tx = [0, 1, 2, 3].map(k => T[k].clone()); this.tv = [0, 1, 2, 3].map(() => V()); this.td = [0, 1, 2].map(k => T[k + 1].clone().sub(T[k])); this.tL = this.td.map(d => d.length()); this.td.forEach(d => d.normalize()); }
  // 束ねた髪・長い髪・鉢巻の尾：頭といっしょに動きながら少し遅れてなびき、重さで垂れる。元の垂れ方からの曲がりには限りがあり（長い髪は小さく、束ねた髪は大きく）、顔の前へは出ない。頭・首・背中・肩・地面の外で止まる
  sway(dt, yaw) {
    const { PIV } = this.fr, B = this.B, H = B.head, X = this.tx, W = this.tv, R = this._tr ||= new THREE.Quaternion(), S = this._ts ||= Array.from({ length: 9 }, () => V()), [g, d, c, n, e, h, r0, sr, sl] = S, qa = this._tq ||= new THREE.Quaternion(), still = this.first || dt <= 0, steps = still ? (this.first ? 40 : 0) : Math.max(1, Math.ceil(dt / .008)), dq = still ? .02 : dt / steps; H.decompose(d, R, e); const Y = this._ty ||= new THREE.Quaternion(), hk = e.x; e.set(1, 0, 0).applyQuaternion(R); Y.setFromAxisAngle(d.set(0, 1, 0), Math.atan2(-e.z, e.x)); // Y=頭の向き（左右だけ）
    const [bend, w0] = STRAND[this.look.hair] || [1, 11], M = this._tm ||= new THREE.Matrix4(), Hi = this._ti ||= new THREE.Matrix4(), D3 = this._td ||= [V(), V(), V(), V()], face = this._tf ||= [0, 0, 0, 0], CAP = [.62, .98, 1.25], RIDE = [0, .80, .70, .62];
    h.copy(this.tl[0]).sub(PIV.head).applyMatrix4(H); if (this.first) { let o = h; for (let k = 0; k < 3; k++) { X[k].copy(o); W[k].set(0, 0, 0); X[k + 1].copy(this.td[k]).applyQuaternion(R).multiplyScalar(this.tL[k]).add(o); o = X[k + 1]; } W[3].set(0, 0, 0); (this._tH ||= new THREE.Matrix4()).copy(H); for (let k = 0; k < 4; k++) face[k] = this.tl[k].x - PIV.head.x; } if (!this._tH) (this._tH = new THREE.Matrix4()).copy(H);
    e.copy(X[0]); const hc = this._th ||= V(), nk = this._tn ||= V(), ch = this._tc ||= V(), p0 = this._tp ||= V(); p0.copy(e); hc.set(0, .078, 0).applyMatrix4(H); nk.setFromMatrixPosition(B.neck); ch.setFromMatrixPosition(B.chest); sr.setFromMatrixPosition(B.uaR); sl.setFromMatrixPosition(B.uaL); Hi.copy(H).invert();
    if (steps && !this.first) { M.copy(this._tH).invert().premultiply(H); for (let k = 1; k < 4; k++) D3[k].copy(X[k]).applyMatrix4(M).sub(X[k]).multiplyScalar(RIDE[k] / steps); } else for (const q of D3) q.set(0, 0, 0); if (steps) this._tH.copy(H);
    for (let s = 1; s <= steps; s++) { X[0].lerpVectors(p0, h, s / steps); for (let k = 1; k < 4; k++) { X[k].add(D3[k]); d.copy(this.td[k - 1]).applyQuaternion(R).multiplyScalar([0, .62, .40, .28][k]); g.copy(this.td[k - 1]).applyQuaternion(Y); r0.copy(d.addScaledVector(g, 1 - [0, .62, .40, .28][k]).normalize()); const w = w0 * [0, 1.1, .92, .80][k], L = this.tL[k - 1] * hk; c.copy(X[k - 1]).addScaledVector(r0, L); const up = X[k].y - c.y; c.sub(X[k]).multiplyScalar(w * w).addScaledVector(W[k], -2 * (this.first ? 1.2 : .46) * w); if (up > 0) c.y -= up * w * w; // 持ち上がった髪は、重さで早めに落ちる
      W[k].addScaledVector(c, dq); if (W[k].lengthSq() > 9) W[k].setLength(3); c.copy(X[k]); X[k].addScaledVector(W[k], dq);
      n.subVectors(X[k], hc); let l = n.length(); if (l < .142) X[k].addScaledVector(n, .142 / (l || 1) - 1); n.subVectors(ch, nk); let u = Math.max(0, Math.min(1, d.subVectors(X[k], nk).dot(n) / n.lengthSq())); n.multiplyScalar(u).add(nk); n.subVectors(X[k], n); l = n.length(); const r = .100 + .082 * u; if (l < r) X[k].addScaledVector(n, r / (l || 1) - 1); { n.subVectors(sl, sr); const u = Math.max(0, Math.min(1, d.subVectors(X[k], sr).dot(n) / n.lengthSq())); n.multiplyScalar(u).add(sr); n.subVectors(X[k], n); const l = n.length(); if (l < .088) X[k].addScaledVector(n, .088 / (l || 1) - 1); } if (X[k].y < .030) X[k].y = .030;
      { d.copy(X[k]).applyMatrix4(Hi); const lim = Math.min(.030, face[k] + .040) + Math.max(0, -.09 - d.y) * .22; if (d.x > lim) { d.x = lim; X[k].copy(d.applyMatrix4(H)); } } // 顔の前へは、かぶさらない
      n.subVectors(X[k], X[k - 1]).normalize(); { const A = CAP[k - 1] * bend, a = Math.acos(Math.max(-1, Math.min(1, n.dot(r0)))); if (a > A) { const t = (A + .08 * Math.tanh((a - A) / .16)) / a, sn = Math.sin(a) || 1e-6; n.multiplyScalar(Math.sin(t * a) / sn).addScaledVector(r0, Math.sin((1 - t) * a) / sn).normalize(); } }
      X[k].copy(X[k - 1]).addScaledVector(n, L); W[k].subVectors(X[k], c).multiplyScalar(1 / dq); if (W[k].lengthSq() > 12) W[k].setLength(3.5); } }
    if (!steps) X[0].copy(h); for (let k = 0; k < 3; k++) { d.copy(this.td[k]).applyQuaternion(R); n.subVectors(X[k + 1], X[k]).normalize(); qa.setFromUnitVectors(d, n).multiply(R); B['tl' + (k + 1)].makeRotationFromQuaternion(qa).setPosition(X[k]); } }
  // 指の形：握っているあいだは、柄の傾きに合わせて巻きつける。離した手は、ゆっくりなら力を抜き、速く動くほど開く
  shape(s, A, loose, dt, lo = 0, rv = 0) {
    const h = this.fingers[s], W = this.wrist[s], C = this.chestPos0 ||= {}, w = C[s] ||= { p: V(), v: 0, on: false }, q = t4.copy(W).applyMatrix4(this._ci); if (this.first || !w.on || !(dt > 0)) { w.p.copy(q); if (this.first) w.v = 0; w.on = true; } else { const v = q.distanceTo(w.p) / dt; w.v += (v - w.v) * (1 - Math.exp(-dt * 18)); w.p.copy(q); }
    if (loose < .35) { const k = Math.sin(Math.min(1, rv) * Math.PI) * .75; h.set(k > .02 ? { grip: 1 - k, open: k } : { grip: 1 }, A.gam, this.W.one ? 5 : 0); } else { const u = Math.min(Math.max(lo + 1, 0), 4.999), i = u | 0, t = u - i, o = THREE.MathUtils.smoothstep(w.v, 1.1, 3.4) * (i < 3 ? .7 : 0), q = { reach: o }; q[FINGER[i]] = (q[FINGER[i]] || 0) + (1 - t) * (1 - o); q[FINGER[i + 1]] = (q[FINGER[i + 1]] || 0) + t * (1 - o); h.set(q); } h.step(this.first ? 0 : dt, this.first, loose < .35 ? 2.2 : 1);
  }
  // 腕の伸び：刃が腕の先を向いているのに手が胸に近いと、ひじを深く曲げたまま手首を折ることになる。武器を刃の向きに沿って前へ送り、腕を伸ばす
  // ひじから先（前腕）は、肩→手首の線から k だけ内へ傾く。刃の傾き w がそれより小さいと、手首が小指側へ折れきるので、k≦w+8度 になる所まで送る。刃に沿って動かすので、刃と刃の交わる所は変わらない
  extend(dt, hold) {
    const e = this.sword.matrix.elements, C = this.B.chest.elements, yx = e[4], yy = e[5], yz = e[6], foe = this.u.uFoe.value, { LA, LB, J, PIV, b: { size } } = this.fr, SY = J.R.S.y - PIV.chest.y, SZ = J.R.S.z, rx = this.rx, rz = this.rz; let mx = this.W.pole ? .05 : .17, need = 0;
    for (const i of [1, 2, 11, 14]) { const q = foe[i], x = rx + (q.x - rx) / size - e[12], y = q.y / size - e[13], z = rz + (q.z - rz) / size - e[14], t = x * yx + y * yy + z * yz, r = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)); if (t > 0 && r < .26) mx = Math.min(mx, Math.max(0, t - (i < 9 ? .40 : .24))); } if (mx < .005) mx = 0; // 相手の胸・頭・両手が目の前にあるときは、そこまで
    if (mx) for (const s of hold) { const m = s === 'R' ? 1 : -1, yc = this.yc[s], sx = C[12] + C[4] * SY + C[8] * SZ * m, sy = C[13] + C[5] * SY + C[9] * SZ * m, sz = C[14] + C[6] * SY + C[10] * SZ * m; let x = e[12] + yx * yc - sx, y = e[13] + yy * yc - sy, z = e[14] + yz * yc - sz; const l = Math.sqrt(x * x + y * y + z * z) || 1, q = Math.max(.1, l - .072) / l; x *= q; y *= q; z *= q;
      const bad = u => { const a = x + yx * u, b = y + yy * u, c = z + yz * u, d = Math.min(.505, Math.sqrt(a * a + b * b + c * c)) || .1; return Math.acos(Math.max(-1, Math.min(1, (d * d + LB * LB - LA * LA) / (2 * d * LB)))) - Math.acos(Math.max(-1, Math.min(1, (a * yx + b * yy + c * yz) / d))) - 8 * D; }; if (bad(0) <= 0) continue; if (bad(mx) > 0) { need = mx; continue; } let a = 0, b = mx; for (let i = 0; i < 5; i++) { const u = (a + b) / 2; if (bad(u) > 0) a = u; else b = u; } need = Math.max(need, (a + b) / 2); }
    if (need > 0 && yy < 0) need = Math.min(need, Math.max(0, (e[13] + yy * this.W.len - .05) / -yy)); // 切先が地面に入らないように
    this.ext = this.first || !(dt > 0) ? (this.first ? need : this.ext ?? need) : (this.ext ?? 0) + (need - (this.ext ?? 0)) * (1 - Math.exp(-dt * 24)); e[12] += yx * this.ext; e[13] += yy * this.ext; e[14] += yz * this.ext;
  }
  // 手首が止まった分の回し方（元の向き q0 から、止めた後の向きへ）が、一コマで大きく変わったら、前のコマとの差を持ち越して、少しずつなくす（腕がひっくり返る境目で、武器が一瞬で反対を向かないように）
  settle(A, q0, bent, dt) {
    const m0 = this._m4 ||= new THREE.Matrix4(), m1 = this._m5 ||= new THREE.Matrix4(), q = this._qa ||= new THREE.Quaternion(), r = this._qb ||= new THREE.Quaternion(), one = this._qc ||= new THREE.Quaternion(); if (this.first) A.cq = null;
    if (bent) { ax.set(q0[0], q0[1], q0[2]); ay.set(q0[3], q0[4], q0[5]); m0.makeBasis(ax, ay, az.crossVectors(ax, ay)).transpose(); ax.fromArray(A.L); ay.fromArray(A.R); m1.makeBasis(ax, ay, az.crossVectors(ax, ay)).multiply(m0); q.setFromRotationMatrix(m1); } else q.identity();
    if (!A.cq) { A.cq = q.clone(); A.cd = new THREE.Quaternion(); return false; } if (dt > 0) A.cd.slerp(one.identity(), 1 - Math.exp(-dt * 16)); r.copy(A.cd).multiply(q); if (r.angleTo(A.cq) > 38 * D) { A.cd.copy(A.cq).multiply(r.copy(q).invert()).normalize(); if (dt > 0) A.cd.slerp(one.identity(), 1 - Math.exp(-dt * 16)); r.copy(A.cd).multiply(q); } A.cq.copy(r); if (A.cd.angleTo(one.identity()) < .004) { A.cd.identity(); return false; }
    for (const k of ['L', 'R', 'P']) ax.fromArray(A[k]).applyQuaternion(A.cd).toArray(A[k]); const i = 1 / A.LB, n = A.n; A.tau = A.twist((A.W[0] - A.E[0]) * i, (A.W[1] - A.E[1]) * i, (A.W[2] - A.E[2]) * i, n[0], n[1], n[2]); return true;
  }
  // 片腕：胸から見た座標（左腕は左右を裏返す）に直して limb.js で解き、骨・手・手首へ写す。loose=柄を離れた割合
  reachOut(s, blade, loose, root, CI, HI, g, dt, p) {
    const B = this.B, A = this.limb[s], m = A.g, C = B.chest.elements, M = blade.matrix.elements, W = this.W, yc = this.yc[s], loc = (o, i, x, y, z) => { x -= C[12]; y -= C[13]; z -= C[14]; o[i] = x * C[0] + y * C[1] + z * C[2]; o[i + 1] = x * C[4] + y * C[5] + z * C[6]; o[i + 2] = (x * C[8] + y * C[9] + z * C[10]) * m; }, dir = (o, i, e, k, f) => { const x = e[k] * f, y = e[k + 1] * f, z = e[k + 2] * f; o[i] = x * C[0] + y * C[1] + z * C[2]; o[i + 1] = x * C[4] + y * C[5] + z * C[6]; o[i + 2] = (x * C[8] + y * C[9] + z * C[10]) * m; };
    loc(A.c, 0, M[4] * yc + M[12], M[5] * yc + M[13], M[6] * yc + M[14]); if (W.punch) { dir(A.H, 0, M, 4, 1); dir(A.H, 3, M, 0, -1); } else { dir(A.H, 0, M, 0, 1); dir(A.H, 3, M, 4, 1); } dir(A.H, 6, M, 8, m); const rv = W.punch ? 0 : g(s === 'R' ? 'gv' : 'lv'); if (rv > .001) { const a = Math.cos(rv * Math.PI), b = Math.sin(rv * Math.PI), q = this._rv ||= [0, 0, 0]; for (let i = 0; i < 3; i++) q[i] = M[4 + i] * a + M[8 + i] * b; dir(A.H, 3, q, 0, 1); for (let i = 0; i < 3; i++) q[i] = M[8 + i] * a - M[4 + i] * b; dir(A.H, 6, q, 0, m); } this.rev[s] = rv; // 逆手：柄の軸を手の中で半回転させる（刃が小指の側から出る）
    // 柄の握る所と、柄の三つの軸。こぶしで握る武器（punch）は、にぎる棒が刃の向きと直角（武器の x 軸）
    const h = B.hips.elements; dir(A.hip, 0, h, 0, 1); dir(A.hip, 3, h, 4, 1); dir(A.hip, 6, h, 8, 1); loc(A.hip, 9, h[12], h[13], h[14]); const H = B.head.elements; loc(A.hd, 0, H[0] * .004 + H[4] * .070 + H[12], H[1] * .004 + H[5] * .070 + H[13], H[2] * .004 + H[6] * .070 + H[14]);
    { const o = this.limb[s === 'R' ? 'L' : 'R'], q = this.seen[s]; if (o.on && !this.first) { for (let i = 0; i < 3; i++) { const v = i === 2 ? -1 : 1; q[i] = o.S[i] * v; q[3 + i] = o.E[i] * v; q[6 + i] = o.W[i] * v; } A.other = q; } else A.other = null; } // もう片方の腕（右腕を解くときの左腕は、前のコマの形）
    let n = 0; const rod = (e, a, b) => { if (b - a < .02) return; loc(A.rod, n * 6, e[4] * a + e[12], e[5] * a + e[13], e[6] * a + e[14]); loc(A.rod, n * 6 + 3, e[4] * b + e[12], e[5] * b + e[13], e[6] * b + e[14]); n++; }, hi = W.pole ? W.len - W.blade : W.len; if (loose < .5) { rod(M, W.butt, yc - .060); rod(M, yc + .070, hi); } else rod(M, W.butt, hi); A.rods = n;
    if (loose > 0) { const q = s === 'L' ? 'l' : 'q'; if (s === 'L' && W.one) this.spare(p, this.first ? 0 : dt, root, t1); else t1.set(g(q + 'x'), g(q + 'y'), g(q + 'z')).applyMatrix4(root); const own = g('fk') > .5; const d = own ? 0 : torso(t1, CI, HI, B, .030, t2); if (d > 0) t1.addScaledVector(t2, d); loc(A.tgt, 0, t1.x, t1.y, t1.z);
      { const T = A.tgt, SY = A.S0[1], SZ = A.S0[2], x = T[0], y = T[1] - SY, z = T[2] - SZ, l = Math.sqrt(x * x + y * y + z * z) || 1, w = .24 + .15 * THREE.MathUtils.smoothstep(-y / l, .25, .85); if (l < w && !W.one && !own) { const k = w / l; T[0] = x * k; T[1] = SY + y * k; T[2] = SZ + z * k; } } } // 下ろした手が肩に近すぎると、ひじが翼のように張り出すので、腕を伸ばす所まで下げる
    { const q = 'b' + s, x = g(q + 'x'), y = g(q + 'y'), z = g(q + 'z'), l = Math.sqrt(x * x + y * y + z * z); A.pw = Math.min(1, l); A.fix = g('fk') > .5 ? 1 : 0; A.fp = g('h' + s + 'p') * D; A.fg = g('h' + s + 'g') * D; if (l > .001) { const v = this._bv ||= V(); v.set(x / l, y / l, z / l).transformDirection(root); A.pull[0] = v.x * C[0] + v.y * C[1] + v.z * C[2]; A.pull[1] = v.x * C[4] + v.y * C[5] + v.z * C[6]; A.pull[2] = (v.x * C[8] + v.y * C[9] + v.z * C[10]) * m; } }
    A.solve(this.first ? 0 : dt, this.first, loose); let bent = false; if (loose < .5 && !A.fix && (s === 'R' || W.dual || W.punch || g('gr') < .5)) { const q = this._o3 ||= [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 3; i++) { q[i] = A.L[i]; q[3 + i] = A.R[i]; } bent = A.limit(); bent = this.settle(A, q, bent, dt) || bent; } else A.cq = null; const lo = g(s === 'R' ? 'qo' : 'lo'); if (loose > .001) { const q = lo || (s === 'L' && W.id === 'sabre' ? Math.min(1, Math.abs(A.tgt[0] - .03) * 6) - 1 : 0), u = Math.min(Math.max(q + 1, 0), 4.999), i = u | 0, t = u - i, a = FREE[i], b = FREE[i + 1]; if (A.fix && s === 'L') { A.loosen(g('wLt') * D, g('wLe') * D, loose, g('wLd') * D); A.tau += (g('wLt') * D - A.tau) * loose; } else A.loosen(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, loose, a[2] + (b[2] - a[2]) * t); }
    const at = (v, o) => v.set(C[12] + o[0] * C[0] + o[1] * C[4] + o[2] * m * C[8], C[13] + o[0] * C[1] + o[1] * C[5] + o[2] * m * C[9], C[14] + o[0] * C[2] + o[1] * C[6] + o[2] * m * C[10]), to = (v, o) => v.set(o[0] * C[0] + o[1] * C[4] + o[2] * m * C[8], o[0] * C[1] + o[1] * C[5] + o[2] * m * C[9], o[0] * C[2] + o[1] * C[6] + o[2] * m * C[10]); // 胸の座標 → 世界
    const sh = at(this.shoulder[s], A.S), el = at(this.elbow[s], A.E), wr = at(this.wrist[s], A.W), pole = to(this.pole[s], A.n); this.reach[s] = A.gap; limb(B['ua' + s], sh, el, pole); limb(B['fa' + s], el, wr, pole); if (A.st > 1.0005) for (const k of ['ua', 'fa']) { const e = B[k + s].elements; e[0] *= A.st; e[1] *= A.st; e[2] *= A.st; }
    { // 上腕のねじれ：造形の向きから、いちばん短い回し方でその向きへ持っていったときとの差。前腕のねじれ：手の向きとの差
      const b = this.bind0[s], u = to(t1, [(A.E[0] - A.S[0]) / A.LA, (A.E[1] - A.S[1]) / A.LA, (A.E[2] - A.S[2]) / A.LA]), d0 = t2.copy(b.d).transformDirection(B.chest), y0 = t3.copy(b.y).transformDirection(B.chest), c = d0.dot(u), k = ax.crossVectors(d0, u), q = y0.dot(k) / Math.max(.05, 1 + c); t4.crossVectors(k, y0); y0.multiplyScalar(c).add(t4).addScaledVector(k, q); const y1 = ay.setFromMatrixColumn(B['ua' + s], 1).normalize(), w = Math.atan2(az.crossVectors(y0, y1).dot(u), y0.dot(y1)), T = this.u.uTw.value; if (m > 0) { T.x = w; T.y = -A.tau; } else { T.z = w; T.w = A.tau; } }
    const L = to(t1, A.L), R = to(t2, A.R), P = to(t3, A.P); this.palm[s].makeBasis(L, R, P).setPosition(wr); az.crossVectors(L, R); t4.subVectors(wr, el).normalize(); this.fingers[s].fore(t4.dot(L), t4.dot(R), t4.dot(az)); this.hands[s].matrix.makeBasis(L.multiplyScalar(HAND), R.multiplyScalar(HAND), az.multiplyScalar(HAND)).setPosition(wr); L.divideScalar(HAND); R.divideScalar(HAND); this.shape(s, A, loose, dt, lo, rv);
    if (bent && !W.punch) { const q = this._o3, m0 = this._m4 ||= new THREE.Matrix4(), m1 = this._m5 ||= new THREE.Matrix4(); to(ax, [q[0], q[1], q[2]]); to(ay, [q[3], q[4], q[5]]); m0.makeBasis(ax, ay, az.crossVectors(ax, ay)).transpose(); m1.makeBasis(L, R, az.crossVectors(L, R)).multiply(m0); if (W.pole) { const q = (this._qs ||= new THREE.Quaternion()).setFromRotationMatrix(m1), a = 2 * Math.acos(Math.min(1, Math.abs(q.w))), slip = (g('gl') > .5 && g('gr') > .5 ? 40 : 15) * D, k = a > 1e-4 ? Math.max(0, a - slip) / a : 0; m1.makeRotationFromQuaternion((this._qi ||= new THREE.Quaternion()).identity().slerp(q, k)); } /* 長い柄は、手の中で少し斜めに握りなおせるので、手首が止まっても、柄の向きはなるべく変えない */ const e = m1.elements; e[12] = wr.x - (e[0] * wr.x + e[4] * wr.y + e[8] * wr.z); e[13] = wr.y - (e[1] * wr.x + e[5] * wr.y + e[9] * wr.z); e[14] = wr.z - (e[2] * wr.x + e[6] * wr.y + e[10] * wr.z); blade.matrix.premultiply(m1); if (blade === this.sword) blade.matrixWorld.copy(blade.matrix); } // 関節が止まった分だけ、武器を手首のまわりに回す
    if (W.punch && loose < .5) { // こぶしで握る武器は手に固定されているので、決まった手の向きへ、武器のほうを合わせる
      const e = blade.matrix.elements, X = ax.copy(L).multiplyScalar(S70).addScaledVector(R, -C70), Y = ay.copy(L).multiplyScalar(C70).addScaledVector(R, S70), Z = az.copy(P).multiplyScalar(-m), c = t4.copy(wr).addScaledVector(L, PALM.x).addScaledVector(R, PALM.y).addScaledVector(P, PALM.z).addScaledVector(X, -yc); e[0] = -Y.x; e[1] = -Y.y; e[2] = -Y.z; e[4] = X.x; e[5] = X.y; e[6] = X.z; e[8] = Z.x; e[9] = Z.y; e[10] = Z.z; e[12] = c.x; e[13] = c.y; e[14] = c.z; if (blade === this.sword) blade.matrixWorld.copy(blade.matrix); }
    else if (blade === this.off && loose < .5) { const e = blade.matrix.elements, x = A.W[0] - A.wx, y = A.W[1] - A.wy, z = A.W[2] - A.wz; if (x * x + y * y + z * z > 1e-6) { to(t4, [x, y, z]); e[12] += t4.x; e[13] += t4.y; e[14] += t4.z; } } // 腕が届かないぶん、左の刃を手に合わせる
  }
  // 刀の行列：角度 kp(上下) kt(面の傾き) kw(左右) kr(刃の返し)
  swordMatrix(p, out, rootM, q = 'k') { const m = this._m1 ||= new THREE.Matrix4(), n = this._m2 ||= new THREE.Matrix4(); const a = p[K[q + 'p']] * D, c = Math.cos(a), s = Math.sin(a);
    m.makeBasis(ax.set(s, -c, 0), ay.set(c, s, 0), az.set(0, 0, 1)); n.makeRotationY(p[K[q + 'r']] * D); m.multiply(n); n.makeRotationX(p[K[q + 't']] * D); m.premultiply(n); n.makeRotationY(-p[K[q + 'w']] * D); m.premultiply(n); if (q === 'k') { const x = p[K.wx], y = p[K.wy], z = p[K.wz], a_ = Math.hypot(x, y, z); if (a_ > 1e-5) m.premultiply(n.makeRotationAxis(ax.set(x / a_, y / a_, z / a_), a_)); } m.setPosition(p[K[q + 'x']], p[K[q + 'y']], p[K[q + 'z']]); return out.multiplyMatrices(rootM, m); }
  // 左手の刃（双剣・双斧・クロー・チャクラム）：右の刃の動きを、胸から見て左右に裏返し、少し遅れて追いかける。胸を基準にするので、体をひねっても左腕に無理がない
  // 鏡写しに見えないように、先を下げて低く構え、右手が大きく動くほど遅れを大きくする。gl を下げると、左の刃だけを別に動かせる（lx..lz と lp..lr）
  second(p, dt, root, CI, HI) {
    const M = this.off.matrix, B = this.B, a = this._s1 ||= new THREE.Matrix4(), b = this._s2 ||= new THREE.Matrix4(), S = this._sv ||= [V(), V(), V()], o = S[0], q = this._sq ||= new THREE.Quaternion(), n = S[1], g = S[2], H = this.past, one = 1 - p[K.gl]; a.multiplyMatrices(CI, this.sword.matrix).decompose(o, q, n);
    if (this.first || dt < 0) H.length = 0; this.clock += Math.max(0, dt); const now = H.length > 9 ? H.pop() : { t: 0, o: V(), q: new THREE.Quaternion() }; if (!H.length || dt > 0) H.unshift(now); const top = H[0]; top.t = this.clock; top.o.copy(o); top.q.copy(q);
    const at = this.clock - .075; let k = H.findIndex(h => h.t <= at); if (k < 0) k = H.length - 1; const A = H[k], C = H[Math.max(0, k - 1)], u = C.t > A.t ? Math.min(1, Math.max(0, (at - A.t) / (C.t - A.t))) : 0; o.lerpVectors(A.o, C.o, u); q.slerpQuaternions(A.q, C.q, u);
    o.z = -o.z; q.set(-q.x, -q.y, q.z, q.w); b.compose(o, q, n.set(1, 1, 1)); g.set(0, this.yc.L, 0).applyMatrix4(b); // 裏返して、握る所 g のまわりで先を下げる
    { const r = this.limb.R.c, d = Math.hypot(g.x - r[0], g.y - r[1], g.z - r[2]), near = Math.max(0, .24 - d); a.makeTranslation(-g.x, -g.y, -g.z); b.premultiply(a); b.premultiply(a.makeRotationZ(-26 * D)); g.x += .02 - near * .35; g.y -= .09 + near * .55; g.z -= near * .25; b.premultiply(a.makeTranslation(g.x, g.y, g.z)); } // 両手が近づいたら、左を下・手前へ逃がして重ならないようにする
    M.multiplyMatrices(B.chest, b);
    if (one > .001) { this.swordMatrix(p, a, root, 'l'); const w = this._sw ||= new THREE.Quaternion(), f = THREE.MathUtils.smoothstep(one, 0, 1); M.decompose(o, q, n); a.decompose(g, w, n); if (!p[K.lp] && !p[K.lw] && !p[K.lt] && !p[K.lr]) w.copy(q); o.lerp(g, f); q.slerp(w, f); M.compose(o, q, n.set(1, 1, 1)); }
    for (let i = 0; i < 2; i++) { let best = 0; for (const [x, y, m] of [[-.05, this.yc.L - .018, .052], [0, this.W.butt, .030]]) { t1.set(x, y, 0).applyMatrix4(M); const d = torso(t1, CI, HI, B, m, t2); if (d > best) { best = d; t3.copy(t2); } } if (best <= 0) break; const e = M.elements; e[12] += t3.x * best; e[13] += t3.y * best; e[14] += t3.z * best; }
  }
  // 片手の武器の左手：構えでは体のそばの楽な所に置き、右手が前へ出るほど反対へ引いて釣り合いを取る。ばねで少し遅れて動く（胸から見た座標。z は左が正）
  spare(p, dt, root, out) {
    const A = this.limb, [x0, y0, z0] = IDLE[this.W.id] || [.19, -.15, .24], c = A.R.c, S = this.sp ||= { x: [0, 0, 0], v: [0, 0, 0], on: false }, dx = c[0] - .36, dy = c[1] + .12, dz = c[2] - .06, cl = (v, a, b) => Math.min(b, Math.max(a, v)); // c=右手の握る所（胸から見て。z は右が正）
    const T = [x0 - .62 * cl(dx, -.30, .32), y0 - .18 * cl(dy, -.3, .5) + .10 * cl(-dx, 0, .3), z0 + .34 * cl(dx, 0, .3) + .22 * cl(-dz, -.2, .4)]; if (this.first || !(dt > 0) && !S.on) { S.x = T.slice(); S.v = [0, 0, 0]; S.on = true; }
    const n = Math.max(1, Math.ceil(dt / .010)), h = dt / n; for (let k = 0; k < n && dt > 0; k++) for (let i = 0; i < 3; i++) { S.v[i] += (190 * (T[i] - S.x[i]) - 20 * S.v[i]) * h; S.x[i] += S.v[i] * h; }
    out.set(S.x[0], S.x[1], -S.x[2]).applyMatrix4(this.B.chest); const f = THREE.MathUtils.smoothstep(1 - p[K.gl], 0, 1); if (f > 0) out.lerp(t2.set(p[K.lx], p[K.ly], p[K.lz]).applyMatrix4(root), f); return out;
  }
  // 手を離れた左の刃：回りながら落ちて、舗装の上に寝る
  drop2(dt) {
    const d = this.fell, Q = this._dq ||= new THREE.Quaternion(), F = this._df ||= new THREE.Quaternion(), { len, butt } = this.W; if (!d) return;
    for (let h = Math.min(Math.max(dt, 0), .05); h > 1e-5; h -= .008) { const s = Math.min(h, .008); d.v.y -= 9.6 * s; d.o.addScaledVector(d.v, s); const w = d.w.length(); if (w > 1e-4) d.q.premultiply(Q.setFromAxisAngle(t1.copy(d.w).divideScalar(w), w * s)).normalize();
      const y = t1.set(0, 1, 0).applyQuaternion(d.q), lo = d.o.y + Math.min(y.y * len, y.y * butt); if (lo < .020) { d.o.y += .020 - lo; if (d.v.y < 0) d.v.y *= -.26; d.v.x *= .72; d.v.z *= .72; d.w.multiplyScalar(.70); d.q.premultiply(Q.identity().slerp(F.setFromUnitVectors(y, t2.set(y.x, 0, y.z).normalize()), Math.min(1, s * 14))).normalize(); } }
    this.off.matrix.compose(d.o, d.q, t1.set(1, 1, 1));
  }
  resize(k) { this.move((this._z ||= new THREE.Matrix4()).makeScale(k, k, k).setPosition(this.rx * (1 - k), 0, this.rz * (1 - k))); } // 足もと（rx, 0, rz）を中心に、k 倍にする
  move(Z) { // 決まった姿勢を、まるごと Z で移す（大きさ・左右の返し）
    for (const b of this.bones) b.matrixWorld.premultiply(Z); for (const m of [this.sword, this.off, this.hands.R, this.hands.L, this.gun]) if (m) { m.matrix.premultiply(Z); m.matrixWorld.copy(m.matrix); }
    for (const v of [this.tip, this.base, this.tip2, this.base2, this.headPos, this.chestPos, ...this.u.uHip.value]) v?.applyMatrix4(Z); for (const q of [this.elbow, this.wrist, this.knee, this.ankle, this.shoulder]) for (const s of 'RL') q[s].applyMatrix4(Z);
  }
  flush(R) { around(R); this.skel.update(); this.head?.flush(R); for (const k of 'RL') this.fingers[k].skel.update(); if (this.runs.length && this.meshes[0].visible) R.compute(this.runs); } // 骨の行列を、塗りへ渡す形にし、いまの形を解く。描く直前に一度だけ呼ぶ
  pose(p0, dt = 0, real = dt) { // dt=ゲームの中の秒数 real=本当に過ぎた秒数（ゆっくり見せている間は、刃の引きのばしを弱めるため）
    const born = this.first, { J, PIV, LT, LS, k: tall, b: bd } = this.fr, p = (this._p ||= new Float64Array(p0.length)); p.set(p0); bones(p); FX = (bd.cd + bd.wd) / 2; FZ = (bd.chest + bd.waist) / 2; this.rx = p[K.rx]; this.rz = p[K.rz]; if (tall !== 1) { const up = p[K.hy] * (tall - 1); for (const k of LIFT) p[k] += up; for (const s of 'RL') { p[K['f' + s + 'y']] *= tall; for (const a of 'xz') { const i = K['f' + s + a], r = p[K['r' + a]]; p[i] = r + (p[i] - r) * SPREAD(tall); } } } // 脚の長さに合わせて、腰から上と手を持ち上げ、足の幅を広げる
    const B = this.B, g = k => p[K[k]], root = this._r ||= new THREE.Matrix4(), tm = this._t ||= new THREE.Matrix4();
    root.makeRotationY(-g('ry') * D).setPosition(g('rx'), 0, g('rz'));
    // 体幹：腰→腹→胸→首→頭
    const rot = (m, w, pi, r) => m.makeRotationFromEuler(e1.set(r * D, -w * D, -pi * D, 'YZX'));
    rot(tm, g('hw'), g('hp'), g('hr')).setPosition(g('hx'), g('hy'), g('hz')); B.hips.multiplyMatrices(root, tm);
    const chain = (par, a, b, w, pi, r) => { rot(tm, w, pi, r).setPosition(t3.subVectors(PIV[b], PIV[a])); B[b].multiplyMatrices(B[par], tm); };
    chain('hips', 'hips', 'spine', g('sw') * .45, g('sp') * .5, g('sr') * .5); chain('spine', 'spine', 'chest', g('sw') * .55, g('sp') * .5, g('sr') * .5);
    { const hp = g('hp'), k = hp > 25 ? THREE.MathUtils.smoothstep(hp, 25, 80) * 62 : hp < -25 ? -THREE.MathUtils.smoothstep(-hp, 25, 75) * 40 : 0; chain('hips', 'hips', 'saya', 7 + (hp > 25 ? k * .3 : 0), -k - 2, 0); for (const [x, y, z] of [[-.53, .682, -.222], [-.26, .93, -.205], [.27, 1.08, -.14]]) { const m = B.saya, o = t3.setFromMatrixPosition(m), v = t1.set(x, y, z).sub(PIV.saya).transformDirection(m).multiplyScalar(t2.set(x, y, z).sub(PIV.saya).length()), l = v.length(); if (o.y + v.y < .035) { const e0 = Math.asin(v.y / l), e2 = Math.asin(Math.max(-1, Math.min(1, (.035 - o.y) / l))), a = t2.set(v.z, 0, -v.x).normalize(), q = tm.makeRotationAxis(a, -(e2 - e0)), ox = o.x, oy = o.y, oz = o.z; m.setPosition(0, 0, 0); m.premultiply(q); m.setPosition(ox, oy, oz); } } }
    chain('chest', 'chest', 'neck', g('nw') * .4, g('np') * .45, g('nr') * .4); chain('neck', 'neck', 'head', g('nw') * .6, g('np') * .55, g('nr') * .6); B.head.scale(t1.setScalar(BIG * bd.head));
    if (this.W.pole) { const f = this.W.mir ? 'L' : 'R', r = f === 'L' ? 'R' : 'L', u = THREE.MathUtils.smoothstep(1 - g(f === 'L' ? 'gl' : 'gr'), 0, 1); this.yc[f] = this.W[f] - g('gs') * (1 - u); this.yc[r] = this.W[r] - g('gs') * u; } // 長柄は、前の手の中を滑る。前の手を離しているときは、うしろの手の中を滑る
    // 刀と手。柄や手が胴に入りそうなら、刀ごと体の外へ逃がす
    const CI = (this._ci ||= new THREE.Matrix4()).copy(B.chest).invert(), HI = (this._hi ||= new THREE.Matrix4()).copy(B.hips).invert(), one = !!this.W.one, free = one ? 1 : 1 - g('gl'), freeR = 1 - g('gr');
    this.swordMatrix(p, this.sword.matrix, root); const dual = this.W.dual, phys = dual && g('fk') < .5 && (g('jRx') || g('jRy') || g('jRz') || g('jLx')), off = dual ? (phys ? free : 0) : free; if (dual) { const e = this.sword.matrix.elements, r = root.elements, k = .105 * (1 - freeR) * (phys ? 1 - free : 1); e[12] += r[8] * k; e[13] += r[9] * k; e[14] += r[10] * k; } /* 双剣は、右手を右へ開いて握る */ const own = g('fk') > .5; for (let n = 0; n < 2 && freeR < .5 && !own; n++) { let best = 0; for (const [x, y, m] of dual ? [[-.05, this.yc.R - .018, .052], [0, this.W.butt, .030]] : free > .5 ? [[-.05, this.yc.R - .018, .052], [0, -.14, .030]] : [[-.05, this.yc.R - .018, .052], [-.05, this.yc.L - .018, .052], [0, this.W.butt - .008, .030], ...(this.W.pole ? SHAFT : [])]) { t1.set(x, y, 0).applyMatrix4(this.sword.matrix); const d = torso(t1, CI, HI, B, m, t2); if (d > best) { best = d; t3.copy(t2); } } if (best <= 0) break; const e = this.sword.matrix.elements; e[12] += t3.x * best; e[13] += t3.y * best; e[14] += t3.z * best; }
    if (freeR < .5 && !own) this.extend(dt, [...(free < .5 && !dual ? 'RL' : 'R')].filter(s => g(s === 'R' ? 'gv' : 'lv') < .5)); this.sword.matrixWorld.copy(this.sword.matrix); if (dual) { if (this.first) this.fell = null; if (off < .5) { this.fell = null; this.second(p, dt, root, CI, HI); } else { if (!this.fell) { const H = this.past, o = V(), q = new THREE.Quaternion(); if (this.first) o.set(g('lx'), g('ly'), g('lz')).applyMatrix4(root); else (this.off0 || this.off.matrix).decompose(o, q, t1); this.fell = { o, q, v: V(0, .5, 0).addScaledVector(t2.set(root.elements[0], 0, root.elements[2]), -.35), w: V(root.elements[8], 0, root.elements[10]).multiplyScalar(-3.4) }; } this.drop2(dt); } }
    for (const s of ['R', 'L']) this.reachOut(s, dual && s === 'L' ? this.off : this.sword, THREE.MathUtils.smoothstep(s === 'L' ? off : freeR, 0, 1), root, CI, HI, g, dt, p);
    bendTorso(B, PIV, this.mid, this.limb, this.breath || 0); // 腰椎・肋・肩甲骨・息をする胸
    if (this.gun) { const on = g('lo') > 3.4 && this.sword.visible; this.gun.visible = on; if (on) { const e = this.gun.matrix.copy(this.palm.L).elements, k = 1.18; for (let i = 0; i < 3; i++) { e[12 + i] += e[i] * (PALM.x - .004) + e[4 + i] * PALM.y + e[8 + i] * PALM.z * .92; e[i] *= k; e[4 + i] *= k; e[8 + i] *= k; } } } // 短銃
    // 足：つま先を軸にかかとが上がる
    for (const s of ['R', 'L']) { const sg = s === 'R' ? 1 : -1, fw = g('f' + s + 'w'), x = g('f' + s + 'x'), z = g('f' + s + 'z'), y = g('f' + s + 'y'), F = B['ft' + s], fo = bd.foot, A = this.ankle[s]; let fp = g('f' + s + 'p') * D;
      const H = t3.copy(J[s].H).sub(PIV.hips).applyMatrix4(B.hips).clone(); this.u.uHip.value[s === 'R' ? 0 : 1].copy(H);
      for (let n = 0; n < 3; n++) { tm.makeRotationY(-fw * D); F.makeRotationY(-(fw * D) - 0).multiply((this._m3 ||= new THREE.Matrix4()).makeRotationZ(-fp)); t1.set(.115 * fo, 0, 0).applyMatrix4(tm); t4.copy(t1); t2.set(-.115 * fo, .085 * fo, 0).applyMatrix4(F); A.set(x + t1.x + t2.x, y + t1.y + t2.y, z + t1.z + t2.z);
        const pole = V(1, 0, .22 * sg).transformDirection(B.hips).multiplyScalar(.55).add(t1.set(1, 0, 0).applyMatrix4(tm).multiplyScalar(.6)); pole.y *= .3; { const u = THREE.MathUtils.smoothstep(g('hp'), 40, 76); if (u > 0) pole.lerp(t1.set(.10, -.26, sg).transformDirection(root), u); } // うつ伏せでは、ひざは地面に沿って外へ開く
        { const J = 'j' + s, x = g(J + 'x'), y = g(J + 'y'), z = g(J + 'z'); if (x || y || z) pole.set(x, y, z).transformDirection(root); } // 物理で倒れるときは、ひざの向く方が決まっている
        ik(H, A.clone(), LT, LS, pole, this.knee[s], A); const kd = (this._kd ||= V()).copy(t2); limb(B['th' + s], H, this.knee[s], kd); limb(B['sh' + s], this.knee[s], A, kd); // ひざの向く方を前として、ももとすねの回りをそろえる
        t1.set(1, 0, 0).transformDirection(F); t2.subVectors(this.knee[s], A).normalize(); const over = Math.asin(Math.max(-1, Math.min(1, t1.dot(t2)))) - ANKLE * D; if (over < .015 || n === 2 || fp > 1.25) break; fp += over; } // 足首は、すねが前へ倒れすぎると止まり、かかとが上がる
      F.setPosition(A); F.multiply(tm.makeRotationY(-.16 * sg));
      const T = B['to' + s], tp = Math.max(fp * THREE.MathUtils.smoothstep(y, 0, .045), fp - 1.05); T.makeRotationY(-fw * D).multiply(this._m3.makeRotationZ(-tp)).setPosition(x + t4.x, y, z + t4.z); } // つま先は地面に残って曲がる
    this.sway(dt, g('ry')); const fresh = this.first;
    // 布の遅れ：腰の動きをばねで追う
    t1.setFromMatrixPosition(B.chest).add(t2.setFromMatrixPosition(B.hips)).multiplyScalar(.5);
    if (this.first || dt <= 0) { this.prev.copy(t1); this.first = false; this.lag.set(0, 0, 0); this.lagV.set(0, 0, 0); }
    else { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; t2.subVectors(t1, this.prev).multiplyScalar(1 / dt); for (let i = 0; i < n; i++) { t3.copy(t2).multiplyScalar(-9).addScaledVector(this.lag, -90).addScaledVector(this.lagV, -11); this.lagV.addScaledVector(t3, h); this.lag.addScaledVector(this.lagV, h); } this.lag.clampLength(0, .16); this.prev.copy(t1); }
    this.u.uLag.value.copy(this.lag); if (this.flip) this.u.uLag.value.z *= -1;
    if (dual) { this.off.matrixWorld.copy(this.off.matrix); this.tip2.set(0, this.W.len, 0).applyMatrix4(this.off.matrix); this.base2.set(0, .10, 0).applyMatrix4(this.off.matrix); }
    this.sword.userData.extend?.(p[K.ex]); /* 刃の伸び（光剣） */ this.tip.set(this.W.tipx || 0, this.W.len + p[K.ex], 0).applyMatrix4(this.sword.matrix); this.base.set(0, this.W.pole ? this.W.len - this.W.blade * 1.05 : .10, 0).applyMatrix4(this.sword.matrix); this.headPos.set(.08, .05, 0).applyMatrix4(B.head); this.chestPos.setFromMatrixPosition(B.chest);
    if (this.off) (this.off0 ||= new THREE.Matrix4()).copy(this.off.matrix); /* 直す前の、左の刃（手を離れるときの出だし） */ if (bd.size !== 1) this.resize(bd.size); this.head?.update(this.B, dt, born, this.flip ? -1 : 1); if (this.flip) this.move((this._f ||= new THREE.Matrix4()).makeScale(1, 1, -1)); this.u.uFwd.value.set(1, 0, 0).transformDirection(B.head); this.u.uRgt.value.set(0, 0, 1).transformDirection(B.head); const jump = this.turned; this.turned = false; // jump=いま左右を返した
    for (const w of [this.sword, this.off]) w?.userData.smear?.(born || jump || !(dt > 0) ? 0 : real); /* 速い振りで刃を引きのばす */ this.sword.userData.lamp?.(this.W.len + p[K.ex]); /* 光る刃が、まわりを照らす */
    { const o = this.u.uOwn.value, c = this.u.uCap.value; o[0].setFromMatrixPosition(B.hips); o[1].copy(this.chestPos); o[2].set(0, .10, 0).applyMatrix4(B.head); [['R', 3, 9], ['L', 6, 12]].forEach(([s, i, j]) => { o[i].copy(this.knee[s]); o[i + 1].copy(this.ankle[s]); o[i + 2].set(.045, .025, 0).applyMatrix4(B['to' + s]); o[j].copy(this.shoulder[s]); o[j + 1].copy(this.elbow[s]); o[j + 2].copy(this.wrist[s]); });
      c[0].copy(this.base); if (this.W.pole) c[0].set(0, this.W.butt, 0).applyMatrix4(this.sword.matrix); c[1].copy(this.tip); } // 武器の線
    if (this.sword.userData.stretch) lash(this, p, born || jump ? -1 : dt); // 蛇腹剣：のびた刃の道すじ（lash.js）
    this.fly?.step(dt, this); // 投げた斧や輪は、飛んでいる間だけ、手とは別の場所に描く（knife.js）
  }
}
