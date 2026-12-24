// 超必殺の幕：技を出す人の色と紋の大きな旗が、二人の後ろに広がる。カメラは動かさない。二人が見える所には、何も重ねない
// 作り：いつもの場面の中で、二人のすぐ後ろに一枚の板を立てる。塗りは gl/cuts.js（TSL）。戦いの計算と時刻には触れない
import * as THREE from 'three';
import { HUE } from './cast.js?v=1224220010';
import { tex, DRAPE } from './motif.js?v=1224220010';
import { drapeMat } from './gl/cuts.js?v=1224220010';
import { beat } from './fx.js?v=1224220010';
const V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w), D = Math.PI / 180, BACK = 1.75; // BACK=二人の線から、幕までの奥行き(m)
export class Cutin {
  constructor(R, shared, scene, back, F, who) {
    Object.assign(this, { R, F, who, t: 9, i: 0, shut: 9 }); const m = this.m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), drapeMat(tex())); m.userData = { v: V4(), w: V4(), x: V4(0, 0, 1, 1), o: V4(0, 0, 1, 0), a: new THREE.Color(), b: new THREE.Color(), ink: new THREE.Color() }; m.frustumCulled = false; m.renderOrder = -5; scene.add(m); /* はじめは、塗りを用意するために見えている */ this.p = new THREE.Vector3(); this.f = new THREE.Vector3();
  }
  // i=技を出す人 dir=その人の向き end()=閉じはじめる時かどうか
  open(i, dir, end) { const h = HUE[this.who()[i]], u = this.m.userData, [fl, ty, sz, rt, sp] = DRAPE[h.motif]; u.a.set(h.band[0]); u.b.set(h.band[1]); u.ink.set(h.band[2]); u.v.set(0, Math.random() * 30, ty, fl * D); u.w.set(h.motif, sz, rt * D, sp * 6); u.o.set(0, 0, dir, 0); Object.assign(this, { i, dir, end, t: 0, shut: -1 }); this.m.visible = true; }
  clear() { this.t = 9; this.m.visible = false; }
  update(dt) { beat.r = dt; /* 本当の時間を、効果（fx.js）へ渡す。止めの間も、光と火花だけは動かすため */ if (this.t >= 9) return; this.t += dt; const u = this.m.userData, e = x => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3; u.v.x += dt; u.o.x = e(this.t / .30); if (this.shut < 0 && (this.t > .5 && this.end() || this.t > 6)) this.shut = 0; if (this.shut >= 0) { this.shut += dt; u.o.y = Math.min(1, this.shut / .34) ** 2; if (this.shut > .36) this.clear(); } }
  place(cam) { // カメラの正面の、二人の後ろ
    if (!this.m.visible) return; const m = this.m, f = cam.getWorldDirection(this.f), z = (cam.position.z + BACK) / Math.max(.2, -f.z), H = 2 * Math.tan(cam.fov * D / 2) * z * .5; m.position.copy(cam.position).addScaledVector(f, z); m.quaternion.copy(cam.quaternion); m.scale.set(H * cam.aspect * 1.35, H * 1.35, 1);
    const p = this.p.copy(this.F[this.i].chestPos).project(cam); m.userData.x.set(p.x * cam.aspect, p.y, this.dir || 1, 1);
  }
}
