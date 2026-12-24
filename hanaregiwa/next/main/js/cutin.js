// 超必殺の始まりの絵（film.js）に使う、うしろの幕と、場面を替える旗の払い
// 作り：main の描画のあとに、もう一枚の場面（this.sc）を画面へ重ねる。塗りは gl/cuts.js（TSL）。戦いの最中は、二人が見える所に何も重ねない
import * as THREE from 'three';
import { HUE } from './cast.js?v=1224183457';
import { tex, DRAPE } from './motif.js?v=1224183457';
import { drapeMat, wipeMat } from './gl/cuts.js?v=1224183457';
import { beat } from './fx.js?v=1224183457';
import { Film } from './film.js?v=1224183457';
const V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w), D = Math.PI / 180;
export class Cutin {
  constructor(R, shared, scene, back, F, who) {
    Object.assign(this, { R, F, who }); this.sc = new THREE.Scene(); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const T = tex(), g = new THREE.PlaneGeometry(2, 2), col = () => ({ a: new THREE.Color(), b: new THREE.Color(), ink: new THREE.Color() }), m = new THREE.Mesh(g, wipeMat()), u = m.userData = { v: V4(), ...col() }; m.frustumCulled = false; m.visible = false; this.sc.add(m); this.wipe = { m, u, t: 9 };
    const dm = new THREE.Mesh(g, drapeMat(T)); dm.userData = { v: V4(), w: V4(), x: V4(0, 0, 1, 1), ...col() }; dm.frustumCulled = false; dm.renderOrder = -5; scene.add(dm); this.mov = new Film(F, who, dm, (...q) => this.sweep(...q));
  }
  film(i, o) { const h = HUE[this.who()[i]], u = this.mov.drape.userData, [fl, ty, sz, rt, sp] = DRAPE[h.motif]; u.a.set(h.band[0]); u.b.set(h.band[1]); u.ink.set(h.band[2]); u.v.set(0, Math.random() * 30, ty, fl * D); u.w.set(h.motif, sz, rt * D, sp * 6); this.mov.F = this.F; this.mov.go(i, o); }
  // 旗の払いで、場面を替える。T=長さ。半分の所で、画面を覆い切る
  sweep(i, T = .26, dir = 1, tilt = .22) { const h = HUE[this.who()[i]], q = this.wipe; q.t = 0; q.T = T; q.u.a.set(h.band[0]); q.u.b.set(h.band[1]); q.u.ink.set(h.band[2]); q.u.v.set(0, Math.random() * 40, dir, tilt); }
  get eye() { return this.mov.eye; }
  get live() { return this.wipe.m.visible; } // 仕上げのあとに重ねる絵が、いまあるか
  get solo() { const m = this.mov; return m.o && m.k >= 0 ? m.i : -1; } // 顔の寄りの間は、その人だけを写す（0か1。−1＝ふだんどおり）。post.js の層の選び方が見る
  clear() { this.mov.end(true); this.mov.drape.visible = false; /* はじめは、塗りを用意するために見えている */ this.wipe.t = 9; this.wipe.m.visible = false; }
  update(dt) { beat.r = dt; /* 本当の時間を、効果（fx.js）へ渡す。止めの間も、光と火花だけは動かすため */ this.mov.update(dt); const w = this.wipe; if (w.t < 1) { w.t += dt / w.T; w.m.visible = w.t < 1; w.u.v.x = Math.min(1, w.t); } }
  // main の描画のあとに呼ぶ。to=描く先（ふだんは画面＝null）
  draw(cam, to = null) { if (!this.wipe.m.visible) return; const { R } = this, ac = R.autoClear; R.setRenderTarget(to); R.autoClear = false; R.render(this.sc, this.oc); R.autoClear = ac; }
}
