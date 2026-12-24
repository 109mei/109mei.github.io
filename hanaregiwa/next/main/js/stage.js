// 舞台：雨上がりの夜の交差点。まん中に奥へ伸びる路地、左の角がゲームセンター（桃）、右の角が夜どおしの店（水色）、奥に高架の電車。左右の端は、工事の囲いと電飾トラック
// 街の形と光は build/street.py が Blender で作り、看板からの照り返しまで計算して絵に焼いた物（assets/street*）。ここでは、またたき・動く光・ぬれた路面・見物人を足す。塗りの式は gl/stage.js
import * as THREE from 'three';
import { texture, uniformArray, vec4 } from 'three/tsl';
import { shared, near } from './shared.js?v=1224114316';
import { mat, num, v2, v4, col } from './tsl.js?v=1224114316';
import { GFX, calm } from './gfx.js?v=1224114316';
import { L } from './post.js?v=1224114316';
import { STEP } from './fight.js?v=1224114316';
import { Wave } from './wave.js?v=1224114316';
import { crowd as crowdPaint, noise, road as roadPaint, sky as skyPaint, steam as steamPaint, street as streetPaint } from './gl/stage.js?v=1224114316';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), rng = (s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(77031), { sin, cos, max, min, abs, floor, hypot } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const NEON = { pink: '#ff2f7d', cyan: '#19e3ff', amber: '#ffb01f', lime: '#b8ff3a', violet: '#8a5bff' };
/* ---------- 読み込み ---------- 読み込みの表示のあいだに、並んで進む。間に合わなくても、塗りを先に作る所（post.warm の compileAsync）の前で待つ */
const get = u => fetch(new URL(u, import.meta.url)).then(r => { if (!r.ok) throw new Error('街の絵を読めませんでした ' + u); return r; }), pic = u => get(u).then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
const bin = u => get(u).then(r => r.arrayBuffer()).then(b => { const n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), T = { int16: Int16Array, uint16: Uint16Array, uint8: Uint8Array, int8: Int8Array }, a = {}; for (const k in h.m) { const [o, t, w, c] = h.m[k]; a[k] = { v: new T[t](b, 4 + n + o, c), w }; } return { a, h }; });
const files = Promise.all([bin('../assets/street.bin?v=1224114316'), GFX.fine ? pic('../assets/street.webp?v=1224114316') : pic('../assets/street_s.webp?v=1224114316'), pic('../assets/street_m.webp?v=1224114316'), pic('../assets/road.webp?v=1224114316'), pic('../assets/road_m.webp?v=1224114316'), bin('../assets/crowd.bin?v=1224114316')]); files.catch(() => { });
export function makeStage(R, scene, low, EDGE) {
  shared.uFog.value.set(.066, .030, .135, .016); shared.uHaze.value.set('#ff5fa0'); shared.uHaze2.value.set('#38e0ff'); shared.uBg.value.set(1, .97, .92); shared.uSun.value.set(.55, .45, -.75).normalize(); shared.uKey.value.set(-.30, .80, .56).normalize(); shared.uNight.value.set(.80, .80, 1.04);
  const wet = GFX.fine, black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true; const tx = (srgb, mip) => { const t = new THREE.Texture(); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = !!mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; if (mip) t.anisotropy = wet ? 8 : 4; return t; }, put = (t, im) => { t.image = im; t.needsUpdate = true; };
  const T = [tx(true, true), tx(false), tx(false), tx(false)], who = Array.from({ length: 72 }, () => new THREE.Vector4(0, -9, 0, 0)), feet = Array.from({ length: 8 }, () => new THREE.Vector4(0, -9, 0, .1)), sunRT = near(); sunRT.setSize(wet ? 1024 : 512, wet ? 1024 : 512);
  // 外から書きかえる値。uPow=光の組の強さ（y 桃の看板 w 水色の看板） uHit=壁の揺れ（左,右） uHitC=攻撃の光 uE=壁の位置 uFocus=ピント（距離, ぼけの強さ） uIn=映り込みを描いている最中 uMs=(一画素の幅, 映り込みが使えるか, ぼけた段の数) uSM・uSL・uSD=影を落とす光から見た並び
  const U = { lamps: wet ? 6 : 3, uIn: num(0), uPow: v4(1, 1, 0, 1), uHitC: col('#000'), uE: num(EDGE), uHit: v2(), uFocus: v4(5, .9), uBack: num(.80), uTrain: num(60), uCar: num(40), uSig: num(0), uEx: num(.3), uLook: num(0), uP: uniformArray(who, 'vec4'), uFeet: uniformArray(feet, 'vec4'), uMs: v4(1, 1), uVP: num(new THREE.Matrix4()), uPV: num(new THREE.Matrix4()), uSM: num(new THREE.Matrix4()), uSL: v4(), uSD: num(1),
    uMc: [col('#ff2060'), col('#12c8ff')], tA: texture(T[0]), tM: texture(T[1]), tR: texture(T[2]), tN: texture(T[3]), nz: texture(noise(rng)), mir: texture(black), prev: texture(black), shade: texture(sunRT.depthTexture) }; U.uMc[0].value.multiplyScalar(.5); U.uMc[1].value.multiplyScalar(.35);
  const wave = R.backend.isWebGPUBackend && wet ? new Wave() : null; U.wave = wave?.map;
  const add = (g, m, lay, o = 0) => { const q = new THREE.Mesh(g, m); g.boundingSphere ||= new THREE.Sphere(V(), 90); q.layers.set(lay); q.renderOrder = o; q.frustumCulled = false; q.matrixAutoUpdate = false; scene.add(q); return q; };
  /* 街と、両端の壁 */
  const g = new THREE.BufferGeometry(), gE = new THREE.BufferGeometry(), sm = mat(streetPaint(U, wet)), street = add(g, sm, L.street), walls = add(gE, sm, 0); street.name = '街'; walls.name = '両端の壁';
  const gC = new THREE.BufferGeometry(), crowd = add(gC, mat(crowdPaint(U)), L.street); crowd.name = '見物人'; for (const m of [street, walls, crowd]) m.visible = false;
  /* 路面：手前（二人の足もと）と、路地の奥。横断歩道の高さが 0 */
  const flat = (x0, x1, z0, z1) => { const q = new THREE.PlaneGeometry(x1 - x0, z1 - z0); q.rotateX(-Math.PI / 2); q.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); return q; }; add(flat(-16, 16, -2.05, 22), mat(roadPaint(U, { near: true, wet, STEP })), L.road, -5).name = '路面'; add(flat(-14, 14, -42, -2.05), mat(roadPaint(U, { near: false, wet, STEP })), L.lane).name = '路地';
  add(new THREE.SphereGeometry(90, 24, 12), mat({ ...skyPaint(U), side: THREE.BackSide, depthWrite: false }), L.street, -50).name = '空';
  /* 湯気：立つ場所は、マンホール・ラーメン屋の換気口・路地の奥。一つの形にまとめて、一回で描く */
  { const P = [[-1.15, 0, -3.35, .9, 1.9], [1.35, 1.1, -5.6, .9, 1.7], [-.4, 0, -7.6, 1.6, 2.6], [.7, 0, -12.5, 2.4, 3.2], [-5.9, 0, -2.5, 1.0, 1.5]].slice(0, wet ? 5 : 3), q = new THREE.BufferGeometry(), v = [], u = [], ix = []; for (const [x, y, z, w, h] of P) for (let i = 0, o = v.length / 3; i <= 6; i++) { const k = i / 6, a = w * (.32 + .68 * k) / 2; v.push(x - a, y + h * k, z, x + a, y + h * k, z); u.push(0, k, 1, k); if (i) ix.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2, o + i * 2 - 1, o + i * 2 + 1); } q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(ix); add(q, mat({ ...steamPaint(U), transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), L.street, 2).name = '湯気'; } // 透明度は「ぼけの量」に使っているので、色だけを混ぜる
  /* 影を落とす光（交差点の街灯）：二人の体（back）と武器を、光の側から奥行きだけ描く */
  const sun = new THREE.OrthographicCamera(-3, 3, 3, -3, 1, 17), beam = V(-2.2, 6.4, 3.4).normalize(), cast = new THREE.Scene(), solid = mat({ frag: vec4(1), colorWrite: false, side: THREE.DoubleSide }), arms = new WeakMap(), held = f => { for (const s of [f.sword, f.off]) if (s) { let a = arms.get(s); if (!a) { a = []; s.traverse(o => { if (o.isMesh && o.castShadow) { const m = new THREE.Mesh(o.geometry, solid); m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.matrixWorld = o.matrixWorld; a.push([m, o]); } }); arms.set(s, a); } s.updateMatrixWorld(true); for (const [m, o] of a) { let on = s.visible && o.visible; for (let p = o.parent; p && p !== s; p = p.parent) on &&= p.visible; m.visible = on; cast.add(m); } } };
  const shadow = (r, F, back) => { cast.clear(); for (const f of F) held(f); const a = F[0].chestPos, b = F[1].chestPos, x = (a.x + b.x) / 2, h = min(5.4, abs(a.x - b.x) * .42 + 1.75), n = 1, f = 17; sun.left = sun.bottom = -h; sun.right = sun.top = h; sun.near = n; sun.far = f; sun.position.copy(beam).multiplyScalar(9).add(d0.set(x, .95, -.1)); sun.lookAt(x, .95, -.1); sun.updateMatrixWorld(); sun.updateProjectionMatrix();
    r.setRenderTarget(sunRT); r.render(back, sun); if (cast.children.length) { const ac = r.autoClear; r.autoClear = false; r.render(cast, sun); r.autoClear = ac; } U.uSM.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse); const k = 1 / (f - n); U.uSL.value.set(-beam.x * k, -beam.z * k, (beam.dot(sun.position) - n) * k, 1 / (2 * h)); U.uSD.value = f - n; }, d0 = V();
  /* 効果の煙の絵（fx.js が使う） */
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }, puffT = new THREE.CanvasTexture(cv(128, 128, x => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 22 * Math.sqrt(i / 26), q = x.createRadialGradient(64 + cos(a) * r, 64 + sin(a) * r, 0, 64 + cos(a) * r, 64 + sin(a) * r, 34); q.addColorStop(0, 'rgba(255,255,255,.085)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); } })); puffT.colorSpace = THREE.NoColorSpace; shared.trees = [];
  /* 読み込みが済んだら、形と絵を入れる。頂点の値は、小さな整数のまま 0〜1（−1〜1）として渡す */
  const done = files.then(([s, a, m, r, n, cr]) => {
    const A = s.a, N = s.h.n, B = cr.a, set = (q, k, a, w) => q.setAttribute(k, new THREE.BufferAttribute(a.v, w, true)); for (const q of [g, gE]) { set(q, 'position', A.p, 4); set(q, 'auv', A.u, 2); set(q, 'g', A.g, 4); set(q, 'k', A.k, 4); q.setIndex(new THREE.BufferAttribute(A.i.v, 1)); } g.setDrawRange(0, N[0]); gE.setDrawRange(N[0], N[1] + N[2]);
    set(gC, 'position', B.p, 4); for (const k of 'ncwlm') set(gC, k, B[k], 4); gC.setIndex(new THREE.BufferAttribute(B.i.v, 1)); cr.h.who.forEach(([r1, l1, h1, liv, mo, yaw], j) => { const ph = (j * .618 + .13) % 1; who[j * 3].set(...r1, ph); who[j * 3 + 1].set(...l1, liv); who[j * 3 + 2].set(...h1, yaw); });
    [a, m, r, n].forEach((im, i) => put(T[i], im)); street.visible = walls.visible = crowd.visible = true;
  }).catch(e => console.error(e)), pre = R.compileAsync.bind(R); R.compileAsync = async (...a) => { await done; R.compileAsync = pre; return pre(...a); }; // 塗りを先に作る所（compileAsync）で、街の読み込みも待ってもらう
  /* ---------- 動き ---------- */
  let cl = 0, tt = 7, ct = 3, ex = .3, exT = 0, now = 0, drip = 0; const fl = [0, 0], hot = C('#000'), tmp = C('#000'), step = new WeakMap(), lit = new WeakSet();
  // 足が地面に着いた・すべった・体が落ちた所に、波を起こす
  const tread = (f, dt) => { const o = f.u.uOwn.value, s = step.get(f) || { y: [1, 1, 1], x: [0, 0], z: [0, 0], t: [0, 0] }; step.set(f, s); for (const k of [0, 1]) { const p = o[k ? 8 : 5], v = hypot(p.x - s.x[k], p.z - s.z[k]) / dt, on = p.y < .065; s.t[k] -= dt; if (on && s.y[k] >= .065) wave.add(p.x, p.z, clamp((s.y[k] - p.y) / dt * .16 + .16, .16, .8), .055); else if (on && v > .7 && s.t[k] < 0) { wave.add(p.x, p.z, clamp(v * .07, .05, .3), .05); s.t[k] = .035; } s.y[k] = p.y; s.x[k] = p.x; s.z[k] = p.z; } const h = o[0].y; if (h < .42 && s.y[2] >= .42) { wave.add(o[0].x, o[0].z, 1.1, .20); wave.add(o[1].x, o[1].z, .8, .16); } s.y[2] = h; };
  return {
    U, sun, sunRT, puffT, mist: [], uIn: U.uIn, mir: { map: U.mir, uMs: U.uMs }, wave, hit(side, k = 1) { fl[side] = max(fl[side], k); }, // side=0 左の壁 1 右の壁。壁にぶつかると、板が震え、灯りが強く光る
    update(dt, cam, x = 0) {
      cl += dt; now += dt; const still = calm(); U.uLook.value += (x - U.uLook.value) * (1 - 2 ** (-dt / .35)); { const h = max(hot.r, hot.g, hot.b), up = max(shared.uDim.value * 1.3, h > .5 ? .8 : 0); exT = max(exT - dt * .42, up > .4 ? min(1.6, up + .5) : 0); const to = max(.28, min(1, exT)); ex += (to - ex) * (1 - 2 ** (-dt / (to > ex ? .10 : .7))); U.uEx.value = still ? ex * .4 : ex; } // 盛り上がり：当たると跳ね上がり、ゆっくり冷める
      // 電車と車の明かり
      tt -= dt; if (tt < 0) { U.uTrain.value = 60 + tt * 19; if (U.uTrain.value < -70) { U.uTrain.value = 60; tt = 11 + rng() * 9; } } ct -= dt; if (ct < 0) { U.uCar.value = -30 - ct * 11; if (U.uCar.value > 40) { U.uCar.value = 40; ct = 2 + rng() * 6; } }
      // またたき：桃の看板は、ときどき一度だけ息をつく。水色の「BAR」は、古くて明るさが定まらない（どちらも1秒に3回まで）
      const f = still ? 1 : cl % 9.7 < .10 || cl % 9.7 > .26 && cl % 9.7 < .32 ? .35 : 1, q = still ? 1 : .72 + .28 * sin(cl * 1.7) * sin(cl * .9 + 1) - (floor(cl * 1.5) % 7 === 3 && cl * 1.5 % 1 < .2 ? .5 : 0); U.uPow.value.set(1, f * (1 + .04 * sin(cl * 2.1)), 0, max(.1, q)); U.uSig.value = cl % 26 > 13 ? 1 : 0;
      for (const i of [0, 1]) { fl[i] *= 2 ** (-dt / .16); if (fl[i] < .004) fl[i] = 0; } U.uHit.value.set(fl[0], fl[1]);
    },
    // 描く直前：カメラと二人に合わせ、影を描き、波を進める
    before(r, { cam, fx, F, back, prev }) {
      const d = d0.setFromMatrixPosition(cam.matrixWorld); U.uFocus.value.set(max(1.5, d.z), clamp(3.0 / d.z, .42, 1.5), 0, 0); U.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (prev && U.prev.value !== prev.texture) { U.prev.value = prev.texture; U.uPV.value.copy(U.uVP.value); }
      let n = 0; if (F) for (const f of F) { const o = f.u.uOwn.value; for (const i of [4, 7]) { const a = o[i], b = o[i + 1]; feet[n++].set(a.x, max(.05, a.y - .03), a.z, .085); feet[n++].set((a.x + b.x * 2) / 3, max(.035, b.y), (a.z + b.z * 2) / 3, .075); }
        const i = o[0].x > 0 ? 1 : 0, e = EDGE - .46 - abs(o[1].x), s = f._wall ||= { x: o[1].x, near: false }, v = o[1].x - s.x; s.x = o[1].x; if (e < 0 && !s.near && abs(v) > .02) this.hit(i, clamp(abs(v) * 7, .3, 1.4)); s.near = e < .05; }
      hot.setRGB(0, 0, 0); for (const b of fx?.booms || []) { const q = b.u || b.m?.material?.uniforms, a = q?.a?.value, t = clamp(q?.t?.value ?? 1); if (!b.m?.visible || !a || t >= 1) { lit.delete(b); continue; } hot.add(tmp.copy(a).multiplyScalar((1 - t) ** 2 * min(2, b.m.scale.x) * .5)); if (wave && !lit.has(b)) { lit.add(b); wave.add(b.m.position.x, clamp(b.m.position.z, -1.8, 1), min(1.2, b.m.scale.x * .7), .16); } } // 効果の形の、色と進み具合から、光の強さを出す
      const k = max(hot.r, hot.g, hot.b); if (k > 1.6) hot.multiplyScalar(1.6 / k); U.uHitC.value.copy(hot);
      if (F) shadow(r, F, back); if (wave && now > 0) { if (F) for (const f of F) tread(f, now); if ((drip -= now) < 0) { drip = .22 + rng() * .5; wave.add(rng() * 9 - 4.5, rng() * 4.4 - 1.9, .28, .045); } wave.step(r, now); } now = 0;
    },
    after() { U.uPV.value.copy(U.uVP.value); }, // 軽い段：いま描いた絵を、次のコマの映り込みに使う
    glow: cam => { const p = d0.set(0, 2.5, -26).project(cam); return { x: p.x * .5 + .5, y: .5 - p.y * .5 }; }, // 光の筋が出てくる、路地の奥の画面の場所
  };
}
