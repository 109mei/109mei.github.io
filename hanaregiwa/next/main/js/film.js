// 超必殺の映像：①顔の寄り → ②技の動き → ③当たり → ④決め姿勢。合わせて3秒ほど。画面を押せば飛ばせる
// 作り：別の絵を描き足すのでなく、いつものカメラを、この間だけ動かす。だから、体も軌跡もかけらも、いま動いている本物がそのまま写る
// ・①②は、技を出した人だけを写す（カメラの層。fighter.js の put で、左右の人が層1・2に分けてある）。うしろには、その人の色の幕を立てる
// ・③④は、いつもの舞台を、低い所から写す
// ・戦いの計算と時刻には触れない。進みは「いまの時刻（now）が、当たる時刻に近づいたか」で切り替える。友達との対戦で片方だけ飛ばしても、結果は変わらない
import * as THREE from 'three';
import { HUE } from './cast.js?v=1224113545';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, { min, max, sin, cos, tan, atan } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => 1 - (1 - clamp(t)) ** 3;
// カメラの置き方。az=向き（度。0＝舞台の正面、90＝その人の顔の正面、負＝背中の側）el=高さ（負＝見上げる）w・h=写す幅と高さ(m) f=画角 r=傾き（度） x=顔や体を置く横の場所（−1左〜1右。横長の画面だけ） y=見る高さのずらし。[始まり, 終わり]
const SHOTS = [
  [ // その一：低い所から、相手の目線で迎え撃つ
    { at: 'eye', az: [60, 50], el: [-5, -2], w: [.40, .35], h: [.30, .26], f: 20, r: [-7, -3], x: .34 },
    { at: 'body', az: [50, 28], el: [-13, -6], w: [2.0, 1.9], h: [1.62, 1.90], f: 52, r: [9, -3], x: .16 },
    { at: 'hit', az: [-32, -24], el: [3, 5], w: [2.5, 2.8], h: [2.0, 2.2], f: 40, r: [-4, 0], x: 0 },
    { at: 'pose', az: [44, 30], el: [-4, 0], w: [1.6, 1.4], h: [1.75, 1.5], f: 32, r: [5, 0], x: .26 },
  ],
  [ // その二：真横の目もとから、背中ごしに踏みこむ
    { at: 'eye', az: [12, 22], el: [3, 1], w: [.46, .38], h: [.34, .28], f: 20, r: [6, 2], x: -.30 },
    { at: 'body', az: [-46, -20], el: [10, -4], w: [2.1, 1.9], h: [1.70, 1.95], f: 50, r: [-10, 4], x: -.12 },
    { at: 'hit', az: [40, 32], el: [0, 3], w: [2.4, 2.7], h: [1.9, 2.1], f: 42, r: [5, 0], x: 0 },
    { at: 'pose', az: [-12, 4], el: [14, 7], w: [1.9, 1.6], h: [1.85, 1.6], f: 34, r: [-5, 0], x: -.24 },
  ],
];
export const LEAD = .12; const HOLD = .62, POSE = 1.02, CSS = '.film #hand,.film #hud,.film #tags{opacity:0!important;transition:opacity .10s}.film #call.ko{top:auto;bottom:9%;font-size:clamp(44px,13vmin,120px)}#fskip{position:fixed;z-index:5;right:max(14px,env(safe-area-inset-right,0px));bottom:calc(14px + env(safe-area-inset-bottom,0px));font:900 15px/1 MP,sans-serif;letter-spacing:.08em;color:#fff;opacity:.72;text-shadow:0 1px 4px #000;pointer-events:none}#fskip[hidden]{display:none}'; // LEAD=払いが画面を覆うまで HOLD=③の長さ POSE=④の長さ（秒）
export class Film {
  // drape=うしろの幕 sweep=筆の払い（どちらも cutin.js が渡す） F=二人（入れ替わるので、毎回読む）
  constructor(F, who, drape, sweep) {
    Object.assign(this, { F, who, o: null, k: -1, eye: false, dt: 0 }); const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); const e = this.tip = document.createElement('div'); e.id = 'fskip'; e.hidden = true; e.textContent = 'SKIP ▶▶'; e.setAttribute('aria-hidden', 'true'); document.body.append(e);
    this.drape = drape; this.sweep = sweep; drape.layers.enable(1); drape.layers.enable(2);
    this.a = V(); this.b = V(); this.c = V(); this.p = V(); this.q = V(); this.col = new THREE.Color();
    const skip = ev => { if (!this.o || ev.target?.closest?.('dialog')) return; ev.preventDefault(); ev.stopImmediatePropagation(); this.end(true); }; addEventListener('pointerdown', skip, { capture: true }); addEventListener('keydown', ev => { if (!ev.repeat && !/^(Tab|Shift|Control|Alt|Meta)/.test(ev.key)) skip(ev); }, { capture: true });
  }
  // o={ len:[①,②], hit 当たる時刻, lands 当たるか, alt 角度の番号, now() いまの時刻, dir() 向き, fx, cue(カットの番号) 音や紋を出すきっかけ, end(飛ばしたか) }
  // はじめは、いつもの画面のまま筆の払いが覆い（LEAD）、覆い切ったところで①へ替わる
  go(i, o) { this.end(true); this.o = o; this.i = i; this.t = 0; this.all = 0; this.k = -1; this.next = 0; this.S = SHOTS[o.alt % SHOTS.length]; this.eye = true; this.hit = 0; this.sweep(i, LEAD * 2, o.dir()); o.fx.share(); document.body.classList.add('film'); this.tip.hidden = false; }
  cut(k) { const o = this.o; if (this.k < 0) o.fx.lens = c => this.shoot(c); this.k = k; this.t = 0; this.next = k + 1; o.cue?.(k); }
  // k 番目のカットまで、あと LEAD 秒。先に払いを走らせておく
  pre(k, back = 1) { if (this.next === k) { this.next = k + .5; this.sweep(this.i, LEAD * 2, this.o.dir() * back, -.18); } }
  // 当たった。③へ切り替え、当たった所を写す。払いははさまない（当たる瞬間は、隠さない）
  strike(p) { if (!this.o || !this.o.lands) return false; this.p.copy(p); this.hit = 1e-6; if (this.k < 2) this.cut(2); return true; }
  end(skipped) { const o = this.o; if (!o) return; this.o = null; this.eye = false; this.k = -1; o.fx.lens = null; this.drape.visible = false; document.body.classList.remove('film'); this.tip.hidden = true; if (this.cam) this.cam.layers.set(0); o.end?.(skipped); }
  update(dt) { // dt=本当の時間（止めの間も進む）
    const o = this.o; if (!o) return; this.dt = dt; this.t += dt; this.all += dt; if (this.hit) this.hit += dt; const n = o.now(), L = o.len; if (n > 90 || this.all > 7) { this.end(n > 90); return; } this.drape.userData.v.x += dt;
    if (this.k < 0) { if (this.t >= LEAD) this.cut(0); } else if (this.k === 0) { if (this.t >= L[0] - LEAD) this.pre(1); if (this.t >= L[0]) this.cut(1); }
    else if (this.k === 1 && n >= o.hit - .05) { if (o.lands) { const f = this.F[1 - this.i]; this.p.copy(f.chestPos); this.cut(2); } else this.end(false); } else if (this.k === 2 && this.hit > HOLD) this.cut(3); else if (this.k === 3) { if (this.t >= POSE - LEAD) this.pre(4, -1); if (this.t >= POSE) this.end(false); }
  }
  // いつものカメラを置き直す。人が動いたあと、効果の板を向ける前に呼ばれる（fx.update の頭）
  shoot(cam) {
    const o = this.o; if (!o || this.k < 0) return; this.cam = cam; const s = this.S[this.k], f = this.F[this.i], d = o.dir(), T = [o.len[0], o.len[1], HOLD, POSE][this.k], u = this.k === 2 ? ease(this.hit / HOLD) : ease(this.t / T), wide = cam.aspect > .85, th0 = tan((cam.aspect < .85 ? 37 : 28) * D / 2), free = clamp(th0 / tan(cam.fov * D / 2), .3, 1) /* 札や目盛りを除いた高さの割合。映像のあいだは札を隠すので、少し広く使う */, fr = mix(free, 1, .45), th = tan(s.f * D / 2), asp = cam.aspect / fr;
    let top = 0, low = 0; if (s.at === 'pose') { top = max(f.headPos.y + .20, min(f.tip.y + .10, f.headPos.y + .62)); low = max(-.02, f.chestPos.y - (wide ? .80 : 1.1)); } // 決め姿勢は、頭と、かかげた刃先が切れないように
    const w = mix(...s.w, u), h = max(mix(...s.h, u) + (s.at === 'body' ? .18 * max(0, f.W.len - .7) : 0), top - low), dist = max(w / (2 * th * asp), h / (2 * th)), az = mix(...s.az, u) * d * D, el = mix(...s.el, u) * D, A = this.a;
    if (s.at === 'eye') A.set(.055, .046, 0).applyMatrix4(f.B.head); else if (s.at === 'hit') A.copy(this.p).setY(max(1.0, this.p.y - .05)); else if (s.at === 'pose') A.copy(f.chestPos).setY((top + low) / 2); else A.copy(f.chestPos).setY(mix(f.chestPos.y, 1.0, .25)); // 見る所
    if (this.k === this.pk && this.k !== 2) A.lerp(this.b, Math.exp(-this.dt * 26)); this.pk = this.k; this.b.copy(A); // 体の細かい揺れは、少し遅れて追う
    const vh = 2 * th * dist, vw = vh * asp, e = this.c.set(sin(az) * cos(el), sin(el), cos(az) * cos(el)); this.q.set(cos(az), 0, -sin(az)); if (wide) A.addScaledVector(this.q, -s.x * .5 * vw); // 横長の画面では、顔や体を真ん中から少し外して、流れる線を見せる
    cam.position.copy(A).addScaledVector(e, dist); if (this.k > 1) cam.position.y = max(.16, cam.position.y); cam.up.set(0, 1, 0); cam.lookAt(A); let roll = mix(...s.r, u) * d; const jolt = this.k === 2 && this.hit ? Math.exp(-this.hit * 13) : 0; if (jolt) { cam.position.addScaledVector(e, -dist * .20 * jolt); roll += 2.5 * jolt * d; } cam.rotateZ(roll * D); // 当たった瞬間だけ、ぐっと寄る（一度だけ）
    cam.fov = 2 * atan(th / fr) / D; { const v = cam.view; if (v) v.offsetY *= .55; } cam.near = this.k ? .1 : .05; cam.layers.set(this.k < 2 ? 1 + this.i : 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // 幕：カメラの正面の奥に立てて、画面ぜんぶを覆う
    const V2 = this.drape, on = this.k < 2; V2.visible = on; if (on) { const c = this.b, w = V2.userData; this.q.set(c.x, c.y, c.z).project(cam); w.x.set(this.q.x * cam.aspect, this.q.y, d, 1); const z = dist + 3.2, H = 2 * tan(cam.fov * D / 2) * z * .5; V2.position.copy(cam.position).addScaledVector(e, -z); V2.quaternion.copy(cam.quaternion); V2.scale.set(H * cam.aspect * 1.25, H * 1.35, 1); }
  }
}
