// 超必殺の始まり：技を出す人の顔の寄り。0.6秒ほどで、二人の全身が見えるいつもの画面に戻る（斬られる所を隠さないため、寄りは始まる前だけ）。画面を押せば飛ばせる
// 作り：別の絵を描き足すのでなく、いつものカメラを、この間だけ動かす。だから、いま動いている本物がそのまま写る。写すのは技を出した人だけ（カメラの層。fighter.js の put で、左右の人が層1・2に分けてある）。うしろには、その人の色の幕を立てる
// 戦いの計算と時刻には触れない。友達との対戦で片方だけ飛ばしても、結果は変わらない
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, { min, max, sin, cos, tan, atan } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => 1 - (1 - clamp(t)) ** 3;
// カメラの置き方。az=向き（度。0＝舞台の正面、90＝その人の顔の正面、負＝背中の側）el=高さ（負＝見上げる）w・h=写す幅と高さ(m) f=画角 r=傾き（度） x=顔や体を置く横の場所（−1左〜1右。横長の画面だけ） y=見る高さのずらし。[始まり, 終わり]
const SHOTS = [
  { az: [60, 50], el: [-5, -2], w: [.40, .35], h: [.30, .26], f: 20, r: [-7, -3], x: .34 }, // その一：低い所から、相手の目線で
  { az: [12, 22], el: [3, 1], w: [.46, .38], h: [.34, .28], f: 20, r: [6, 2], x: -.30 }, // その二：真横の目もと
];
export const LEAD = .12; const CSS = '.film #hand,.film #hud,.film #tags{opacity:0!important;transition:opacity .10s}#fskip{position:fixed;z-index:5;right:max(14px,env(safe-area-inset-right,0px));bottom:calc(14px + env(safe-area-inset-bottom,0px));font:900 15px/1 MP,sans-serif;letter-spacing:.08em;color:#fff;opacity:.72;text-shadow:0 1px 4px #000;pointer-events:none}#fskip[hidden]{display:none}'; // LEAD=払いが画面を覆うまでの秒
export class Film {
  // drape=うしろの幕 sweep=筆の払い（どちらも cutin.js が渡す） F=二人（入れ替わるので、毎回読む）
  constructor(F, who, drape, sweep) {
    Object.assign(this, { F, who, o: null, k: -1, eye: false, dt: 0, back: false, seen: null }); const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); const e = this.tip = document.createElement('div'); e.id = 'fskip'; e.hidden = true; e.textContent = 'SKIP ▶▶'; e.setAttribute('aria-hidden', 'true'); document.body.append(e);
    this.drape = drape; this.sweep = sweep; drape.layers.enable(1); drape.layers.enable(2);
    this.a = V(); this.b = V(); this.c = V(); this.q = V();
    const skip = ev => { if (!this.o || ev.target?.closest?.('dialog')) return; ev.preventDefault(); ev.stopImmediatePropagation(); this.end(true); }; addEventListener('pointerdown', skip, { capture: true }); addEventListener('keydown', ev => { if (!ev.repeat && !/^(Tab|Shift|Control|Alt|Meta)/.test(ev.key)) skip(ev); }, { capture: true });
  }
  // o={ len:[寄りの長さ], hit 当たる時刻, alt 角度の番号, now() いまの時刻, dir() 向き, fx, cue(番号) 音や紋を出すきっかけ, end(飛ばしたか) }
  // はじめは、いつもの画面のまま筆の払いが覆い（LEAD）、覆い切ったところで寄りへ替わる。終わりも、払いで戻る
  go(i, o) { this.end(true); this.o = o; this.i = i; this.t = 0; this.all = 0; this.k = -1; this.back = false; this.s = SHOTS[o.alt % SHOTS.length]; this.eye = true; this.sweep(i, LEAD * 2, o.dir()); o.fx.share(); document.body.classList.add('film'); this.tip.hidden = false; }
  end(skipped) { const o = this.o; if (!o) return; this.o = null; this.eye = false; this.k = -1; o.fx.lens = null; this.drape.visible = false; document.body.classList.remove('film'); this.tip.hidden = true; if (this.cam) this.cam.layers.set(0); o.end?.(skipped); }
  update(dt) { // dt=本当の時間（止めの間も進む）
    const o = this.o; if (!o) return; this.dt = dt; this.t += dt; this.all += dt; const n = o.now(), L = o.len[0]; if (n > 90 || this.all > 4) { this.end(n > 90); return; } this.drape.userData.v.x += dt;
    if (this.k < 0) { if (this.t >= LEAD) { o.fx.lens = c => this.shoot(c); this.k = 0; this.t = 0; o.cue?.(0); } return; } if (this.t >= L - LEAD && !this.back) { this.back = true; this.sweep(this.i, LEAD * 2, -o.dir(), -.18); } if (this.t >= L || n >= o.hit - .05) this.end(false);
  }
  // いつものカメラを置き直す。人が動いたあと、効果の板を向ける前に呼ばれる（fx.update の頭）
  shoot(cam) {
    const o = this.o; if (!o || this.k < 0) return; this.cam = cam; const s = this.s, f = this.F[this.i], d = o.dir(), u = ease(this.t / o.len[0]), wide = cam.aspect > .85, th0 = tan((cam.aspect < .85 ? 37 : 28) * D / 2), free = clamp(th0 / tan(cam.fov * D / 2), .3, 1) /* 札や目盛りを除いた高さの割合。このあいだは札を隠すので、少し広く使う */, fr = mix(free, 1, .45), th = tan(s.f * D / 2), asp = cam.aspect / fr;
    const w = mix(...s.w, u), h = mix(...s.h, u), dist = max(w / (2 * th * asp), h / (2 * th)), az = mix(...s.az, u) * d * D, el = mix(...s.el, u) * D, A = this.a.set(.055, .046, 0).applyMatrix4(f.B.head);
    if (this.seen === o) A.lerp(this.b, Math.exp(-this.dt * 26)); this.seen = o; this.b.copy(A); // 体の細かい揺れは、少し遅れて追う
    const vh = 2 * th * dist, vw = vh * asp, e = this.c.set(sin(az) * cos(el), sin(el), cos(az) * cos(el)); this.q.set(cos(az), 0, -sin(az)); if (wide) A.addScaledVector(this.q, -s.x * .5 * vw); // 横長の画面では、顔を真ん中から少し外して、流れる線を見せる
    cam.position.copy(A).addScaledVector(e, dist); cam.up.set(0, 1, 0); cam.lookAt(A); cam.rotateZ(mix(...s.r, u) * d * D); cam.fov = 2 * atan(th / fr) / D; { const v = cam.view; if (v) v.offsetY *= .55; } cam.near = .05; cam.layers.set(1 + this.i); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // 幕：カメラの正面の奥に立てて、画面ぜんぶを覆う
    const V2 = this.drape, wx = V2.userData, c = this.b; V2.visible = true; this.q.copy(c).project(cam); wx.x.set(this.q.x * cam.aspect, this.q.y, d, 1); const z = dist + 3.2, H = 2 * tan(cam.fov * D / 2) * z * .5; V2.position.copy(cam.position).addScaledVector(e, -z); V2.quaternion.copy(cam.quaternion); V2.scale.set(H * cam.aspect * 1.25, H * 1.35, 1);
  }
}
