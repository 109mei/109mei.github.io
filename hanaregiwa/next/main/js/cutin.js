// 割り込みの絵：顔の帯（剛撃は太い筆の帯、カウンターは細く開く目の帯）、決着で画面が斬れる絵、必殺の映像（film.js）の幕と筆の払い
// 作り：main の描画のあとに、もう一枚の場面（this.sc）を画面へ重ねる。顔は、いま動いている本物の体を、別のカメラで別の絵に写したもの。塗りは gl/cuts.js（TSL）
import * as THREE from 'three';
import { HUE } from './cast.js?v=1224174809';
import { tex, DRAPE } from './motif.js?v=1224174809';
import { near } from './shared.js?v=1224174809';
import { bandMat, drapeMat, wipeMat, gashMat } from './gl/cuts.js?v=1224174809';
import { beat } from './fx.js?v=1224174809';
import { Film } from './film.js?v=1224174809';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w), D = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), out = x => 1 - (1 - clamp(x)) ** 4;
export class Cutin {
  constructor(R, shared, scene, back, F, who) {
    Object.assign(this, { R, shared, scene, back, F, who }); this.cam = new THREE.PerspectiveCamera(20, 2.6, .05, 40); this.list = []; this.sc = new THREE.Scene(); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.clr = new THREE.Color(); this.warm = false;
    const T = tex(), g = new THREE.PlaneGeometry(2, 2), col = () => ({ a: new THREE.Color(), b: new THREE.Color(), ink: new THREE.Color() }), add = (mt, o, z) => { const m = new THREE.Mesh(g, mt), u = m.userData = { v: V4(), ...o, ...col() }; m.frustumCulled = false; m.renderOrder = z; m.visible = false; this.sc.add(m); return { m, u }; };
    this.slots = [0, 1].map(i => { const rt = new THREE.RenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType }); return { rt, dep: near(), ...add(bandMat(T, rt.texture), { k: V4(), m: V4(), e: V4() }, 2 + i) }; });
    this.gashes = add(gashMat(), { w: V4(1, 0, 1, 0) }, 1); this.gashes.t = 9; this.wipe = add(wipeMat(), {}, 5); this.wipe.t = 9; this.slots.push(this.gashes, this.wipe); // 起動時に、塗りをまとめて用意してもらう（main.js）
    const dm = new THREE.Mesh(g, drapeMat(T)); dm.userData = { v: V4(), w: V4(), x: V4(0, 0, 1, 1), ...col() }; dm.frustumCulled = false; dm.renderOrder = -5; scene.add(dm); this.mov = new Film(F, who, dm, (...q) => this.sweep(...q));
  }
  /* ---- 超必殺の映像（film.js） ---- */
  film(i, o) { const h = HUE[this.who()[i]], u = this.mov.drape.userData, [fl, ty, sz, rt, sp] = DRAPE[h.motif]; u.a.set(h.band[0]); u.b.set(h.band[1]); u.ink.set(h.band[2]); u.v.set(0, Math.random() * 30, ty, fl * D); u.w.set(h.motif, sz, rt * D, sp * 6); this.mov.F = this.F; this.mov.go(i, o); }
  strike(p) { return this.mov.strike(p); }
  get eye() { return this.mov.eye; }
  // 筆の払いで、場面を替える。T=長さ。半分の所で、画面を覆い切る
  sweep(i, T = .26, dir = 1, tilt = .22) { const h = HUE[this.who()[i]], q = this.wipe; q.t = 0; q.T = T; q.u.a.set(h.band[0]); q.u.b.set(h.band[1]); q.u.ink.set(h.band[2]); q.u.v.set(0, Math.random() * 40, dir, tilt); }
  /* ---- 決着：画面が斬れる ---- i=斬った人 an=刃の走った向き（画面の上。rad） p=斬れた所。k=ずれの大きさ */
  gash(i, an, p, k = 1) { const h = HUE[this.who()[i]], q = this.gashes; q.t = 0; q.p = V().copy(p); q.an = an; q.u.a.set(h.band[1]); q.u.b.set(h.tone[1]); q.u.ink.set(h.band[2]); q.k = k; }
  get on() { return this.list.length > 0; }
  get live() { return this.list.length > 0 || this.gashes.m.visible || this.wipe.m.visible; } // 仕上げのあとに重ねる絵が、いまあるか（顔の帯・画面が斬れる・筆の払い）
  get solo() { const m = this.mov; return m.o && m.k >= 0 && m.k < 2 ? m.i : -1; } // 映像の①②の間は、その人だけを写す（0か1。−1＝ふだんどおり）。post.js の層の選び方が見る
  /* ---- 顔の帯 ---- T=割れるまでの時間 y=高さ(-1〜1) half=太さ style=形（g 筆の帯・s 細く開く目の帯） */
  go(i, { T = .56, y = .12, half = .40, tilt = .10, zoom = 1, x = -.30, slot = 0, style = 'g' } = {}) { this.list = this.list.filter(q => q.slot !== slot); this.list.push({ i, T, y, half, tilt: style === 's' ? -.05 : tilt, zoom, x, slot, slit: style === 's' ? 1 : 0, t: 0, seed: Math.random() * 40 }); }
  skip() { for (const q of this.list) q.t = Math.max(q.t, q.T); }
  clear() { this.mov.end(true); this.mov.drape.visible = false; /* はじめは、塗りを用意するために見えている */ this.list.length = 0; this.gashes.t = this.wipe.t = 9; for (const s of this.slots) s.m.visible = false; }
  // 顔の前に置くカメラ。頭の骨について動く
  aim(i, push) { const H = this.F[i].B.head, f = V(1, 0, 0).transformDirection(H), r = V(0, 0, 1).transformDirection(H), u = V(0, 1, 0).transformDirection(H), e = V(.075, .046, 0).applyMatrix4(H), sg = i ? -1 : 1, c = this.cam; u.lerp(V(0, 1, 0), .55).normalize(); c.position.copy(e).addScaledVector(f, .92 - push * .10).addScaledVector(r, sg * .52).addScaledVector(u, .015); c.up.copy(u); c.lookAt(e.x - f.x * .035, e.y + .004, e.z - f.z * .035); c.fov = 15.5; c.near = .3; c.far = 6; c.updateProjectionMatrix(); c.updateMatrixWorld(); return e; }
  update(dt) {
    beat.r = dt; /* 本当の時間を、効果（fx.js）へ渡す。止めの間も、光と火花だけは動かすため */ this.mov.update(dt); for (const q of this.list) q.t += dt; this.list = this.list.filter(q => q.t < q.T + .30);
    const g = this.gashes, w = this.wipe; if (g.t < 1) { g.t += dt; g.m.visible = g.t < .47; g.u.v.set(g.t, .060 * g.k, .034 * g.k, .22); } if (w.t < 1) { w.t += dt / w.T; w.m.visible = w.t < 1; w.u.v.x = Math.min(1, w.t); }
  }
  // 顔を、帯の絵に写す
  shootFace(s, i, t, w, h) { const { R, shared, scene, back } = this; if (s.w !== w || s.h !== h) { s.w = w; s.h = h; s.rt.setSize(w, h); s.dep.setSize(w, h); } const e = this.aim(i, t), c = this.cam; c.layers.set(1 + i); shared.uScr.value.set(1 / w, 1 / h, c.projectionMatrix.elements[5] * h / 2, 1); shared.uCam.value.set(c.near, c.far); shared.uDep.value = s.dep.depthTexture; R.setClearColor(0, 0); R.setRenderTarget(s.dep); R.clear(); R.render(back, c); R.setRenderTarget(s.rt); R.clear(); R.render(scene, c); return e; }
  // main の描画のあとに呼ぶ。to=描く先（ふだんは画面＝null）
  draw(cam, to = null) {
    const { R, shared, scene } = this; for (const s of this.slots.slice(0, 2)) s.m.visible = false;
    if (this.list.length || !this.warm) {
      const W = R.domElement.width, H = R.domElement.height, bg = scene.background, sh = R.shadowMap.autoUpdate, scr = shared.uScr.value.clone(), cm = shared.uCam.value.clone(), dp = shared.uDep.value, imp = shared.uImp.value, fg = shared.uFog.value.w, ca = R.getClearAlpha(); R.getClearColor(this.clr); R.shadowMap.autoUpdate = false; shared.uImp.value = 0; shared.uFog.value.w = 0; scene.background = null;
      if (!this.warm) { this.warm = true; for (const i of [0, 1]) this.shootFace(this.slots[i], i, 0, 52, 20); } // はじめに一度だけ小さく写して、用意をすませておく（最初の割り込みで引っかからないように）
      for (const q of this.list) {
        const s = this.slots[q.slot], u = s.u, h = Math.min(720, Math.round(H * q.half * .92 * Math.max(1, q.zoom))), e = this.shootFace(s, q.i, q.t, Math.round(h * 2.6), h), T = HUE[this.who()[q.i]], sd = q.i ? -1 : 1, asp = W / H, g = clamp((q.t - .17) / .07) * (1 - clamp((q.t - .27) / .22)); e.project(this.cam);
        u.a.set(T.band[0]); u.b.set(T.band[1]); u.ink.set(T.band[2]); u.v.set(q.y, q.half, q.tilt * sd, q.x * asp); u.k.set(q.slit ? clamp((q.t - .05) / .13) ** .5 : out(q.t / .16), clamp((q.t - q.T) / .28), sd, q.t * 3); u.m.set(q.seed, g, sd * (q.i ? -1 : 1), q.zoom * (1 + .07 * q.t / q.T)); u.e.set(e.x * .5 + .5, e.y * .5 + .5, q.slit, T.motif); s.m.visible = true;
      }
      scene.background = bg; shared.uScr.value.copy(scr); shared.uCam.value.copy(cm); shared.uDep.value = dp; shared.uImp.value = imp; shared.uFog.value.w = fg; R.shadowMap.autoUpdate = sh; R.setClearColor(this.clr, ca); R.setRenderTarget(to);
    }
    if (this.gashes.m.visible) { const q = this.gashes, e = q.p.clone().project(cam); q.u.w.set(e.x * cam.aspect, e.y, Math.cos(q.an), Math.sin(q.an)); } // 斬れ目は、斬れた所を通る（カメラが動いても、ずれない）
    if (!this.slots.some(s => s.m.visible)) return; const ac = R.autoClear; R.setRenderTarget(to); R.autoClear = false; R.render(this.sc, this.oc); R.autoClear = ac;
  }
}
