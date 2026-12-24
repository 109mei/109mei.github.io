// 仕上げ：明るさに上限のない絵（HDR）で場面を描き、奥のぼけ・光のにじみ・光の筋・色の調整・周辺の落ち・ざらつきを足して画面へ出す
// 順番：①路面に映る絵 ②二人の落とす影 ③街（きれい：別に描いて奥をぼかす） ④二人と手前 ⑤強い一撃のぶれ ⑥にじみと光の筋 ⑦色の仕上げ。出典と、入れなかった物の理由は docs/gfx.md
// 塗りは TSL。WebGPU でも、代わりの WebGL 2 でも同じ物が動く。波紋の計算（wave.js）だけは、計算シェーダーのある WebGPU の側だけ
import * as THREE from 'three';
import { Fn, Loop, clamp, cos, dot, float, floor, fract, int, interleavedGradientNoise, length, max, min, mix, mod, positionGeometry, pow, screenCoordinate, screenUV, sin, smoothstep, sqrt, step, texture, textureSize, vec2, vec3, vec4 } from 'three/tsl';
import { shared } from './shared.js?v=1224174809';
import { mat, num, v4 } from './tsl.js?v=1224174809';
import { GFX } from './gfx.js?v=1224174809';
import { fog, soften } from './gl/stage.js?v=1224174809';
// 層：0 二人・効果・両端の壁 3 街と見物人 4 手前の路面 5 ぼかした街の一枚絵 6 路地の路面（1・2 は割り込みの絵が使う）
export const L = { street: 3, road: 4, back: 5, lane: 6 };
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9);
const eye1 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), full = o => { const m = new THREE.Mesh(tri, mat({ vert: vec4(positionGeometry.xy, 0, 1), depthTest: false, depthWrite: false, ...o })); m.frustumCulled = false; return m; }, quad = (name, frag) => { const m = full({ frag }); m.name = m.material.name = name; m.isQuadMesh = true; return m; }; // isQuadMesh=画面全体を塗る一枚だと three に知らせる
const RT = (o = {}) => new THREE.RenderTarget(4, 4, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }), at = (t, uv) => t.sample(uv).level(0), one = t => vec2(1).div(vec2(textureSize(t, int(0)))), top = c => max(c.r, max(c.g, c.b)); // one=一画素の幅
/* ---------- 塗り ---------- */
// にじみ：縮めては広げる、軽いぼかし（Dual filter, ARM SIGGRAPH 2015）。はじめの一段で、1 より明るい所＝光る物だけを取り出す
const down = (src, cut, sp = 1) => Fn(() => { const t = texture(src), px = one(t).mul(sp), g = (x, y) => { const c = min(at(t, screenUV.add(px.mul(vec2(x, y)))).rgb, vec3(24)).toVar(); if (!cut) return c; const m = top(c).toVar(); return c.mul(smoothstep(.95, 2.3, m).add(.012)).div(m.mul(.18).add(1)); }; return vec4(g(0, 0).mul(4).add(g(-1, -1)).add(g(1, -1)).add(g(-1, 1)).add(g(1, 1)).mul(.125), 1); })();
const up = (src, base, k) => Fn(() => { const t = texture(src), b = texture(base), px = one(t).mul(.5), g = (x, y) => at(t, screenUV.add(px.mul(vec2(x, y)))).rgb; return vec4(at(b, screenUV).rgb.add(g(-2, 0).add(g(2, 0)).add(g(0, -2)).add(g(0, 2)).add(g(-1, 1).add(g(1, 1)).add(g(1, -1)).add(g(-1, -1)).mul(2)).mul(k / 12)), 1); })();
// 光の筋：明るい所を、路地の奥の一点から外へ引きのばす（GPU Gems 3 の13章の考え方）。二人や見物人が前に立つと、そこで光が途切れる。二回に分けて、少ない回数でなめらかに
const rays = (src, sun, n, a) => Fn(() => { const t = texture(src), d = sun.xy.sub(screenUV).mul(a / n), j = interleavedGradientNoise(screenCoordinate.xy), s = vec3(0).toVar(); for (let i = 0; i < n; i++) s.addAssign(at(t, screenUV.add(d.mul(j.add(i)))).rgb.mul(1 - i / n * .7)); return vec4(s.div(n * .65), 1); })();
// 奥のぼけ：街の絵の透明度に入れた「ぼけの量」だけ、まわりを集める。ぼけの小さい（手前の）物は、外へにじませない
const shrink = src => Fn(() => { const t = texture(src), px = one(t).mul(.5), g = (x, y) => at(t, screenUV.add(px.mul(vec2(x, y)))); return g(-1, -1).add(g(1, -1)).add(g(-1, 1)).add(g(1, 1)).mul(.25); })();
const lens = (src, R) => Fn(() => {
  const t = texture(src), px = one(t), c = at(t, screenUV).toVar(), s = c.rgb.toVar(), w = float(1).toVar(), a = c.a.toVar();
  Loop({ start: int(1), end: int(24), type: 'int', condition: '<' }, ({ i }) => { const f = float(i), r = sqrt(f.div(24)).mul(R).toVar(), q = f.mul(2.399963), k = at(t, screenUV.add(vec2(cos(q), sin(q)).mul(r).mul(px))).toVar(), m = smoothstep(r.sub(1), r.add(1), k.a.mul(R)).mul(min(top(k), 3).mul(.35).add(1)).toVar(); s.addAssign(min(k.rgb, vec3(6)).mul(m)); w.addAssign(m); a.assign(max(a, k.a.mul(step(r, k.a.mul(R))).mul(.85))); });
  return vec4(s.div(w), a);
})();
const behind = (src, blur, on, mist) => Fn(() => { const t = texture(src), b = texture(blur), px = one(b), a = at(t, screenUV).toVar(), g = (x, y) => at(b, screenUV.add(px.mul(vec2(x, y)))), q = g(-1, -.35).add(g(.35, -1)).add(g(1, .35)).add(g(-.35, 1)).mul(.25).toVar(), m = at(texture(mist), screenUV).toVar(), c = mix(a.rgb, q.rgb, smoothstep(.03, .16, max(a.a, q.a)).mul(on)); return vec4(mix(c, c.mul(m.a).add(m.rgb.mul(mix(1, .28, shared.uDim))), on), 1); })();
// 強い一撃：打点から外へ引きのばし、色を少しずらす（shared.uBlast）。白は白のまま＝三色の重みの合計をそろえる
const blast = src => Fn(() => {
  const t = texture(src), B = shared.uBlast, o = screenUV.sub(B.xy).toVar(), as = shared.uScr.y.div(shared.uScr.x), r = length(vec2(o.x.mul(as), o.y)), n = 9, j = interleavedGradientNoise(screenCoordinate.xy), k = B.z.mul(smoothstep(.04, .55, r)).mul(.17).toVar(), w = clamp(B.w, 0, 1), s = vec3(0).toVar(), W = [0, 0, 0];
  for (let i = 0; i < n; i++) { const u = i / (n - 1), q = [Math.max(0, 1 - u * 1.6), 1 - Math.abs(u - .5) * 1.4, Math.max(0, 1 - (1 - u) * 1.6)]; q.forEach((v, c) => { W[c] += v; }); s.addAssign(at(t, screenUV.sub(o.mul(k.mul(j.add(i).div(n))))).rgb.mul(mix(vec3(1), vec3(...q), w))); }
  return vec4(s.div(mix(vec3(n), vec3(...W), w)), 1);
})();
// 色の仕上げ。明るすぎる所だけを、色を保ったまま丸める（Khronos PBR Neutral の考え方。0.8 までは元の色のまま）
const srgb = c => mix(c.mul(12.92), pow(max(c, vec3(1e-5)), vec3(1 / 2.4)).mul(1.055).sub(.055), step(vec3(.0031308), c)), h21 = p => { const q = fract(vec3(p.x, p.y, p.x).mul(.1031)), r = q.add(dot(q, q.yzx.add(33.33))).toVar(); return fract(r.x.add(r.y).mul(r.z)); };
const grade = (T, B, S, u) => { // T=場面 B=にじみ S=光の筋（なければ null）
  const c0 = max(at(T, screenUV).rgb, vec3(0)).toVar(), c = c0.add(at(B, screenUV).rgb.mul(u.bloom)).toVar(); if (S) c.addAssign(at(S, screenUV).rgb.mul(u.ray)); const lum = dot(c, vec3(.2126, .7152, .0722)).toVar();
  c.addAssign(vec3(.0045, .0020, .0120).mul(float(1).sub(smoothstep(0, .25, lum)))); c.assign(max(vec3(0), mix(vec3(lum), c, 1.07))); // 暗い所は、黒でなく藍へ
  const p = top(c).toVar(), on = step(.8, p), n = float(1).sub(float(.04).div(max(p.sub(.6), .2))).toVar(); c.assign(mix(c.mul(mix(float(1), n.div(max(p, 1e-4)), on)), vec3(n), float(1).sub(float(1).div(p.sub(n).mul(.15).add(1))).mul(on)));
  const as = shared.uScr.y.div(shared.uScr.x), q = screenUV.sub(.5).mul(vec2(min(as, 1.25), min(float(1).div(as), 1.25))); c.mulAssign(float(1).sub(smoothstep(.36, .92, length(q)).mul(.34))); // 周辺の落ち
  const s = sqrt(min(c, vec3(1))).toVar(), t = mix(s, s.mul(s).mul(vec3(3).sub(s.mul(2))), .16).toVar(); return mix(t.mul(t), c0, shared.uImp); // 二色の一枚絵は、手を加えずそのまま出す
};
// 画面の色へ直し、8ビットの段差を消すざらつき（三角分布）を足す。暗い所ほど強く
const encode = c => { const s = srgb(c).toVar(), k = screenCoordinate.xy.add(floor(mod(shared.uTime, 64).mul(24)).mul(vec2(17, 59))), n = h21(k).add(h21(k.add(91.7))).sub(1); return vec4(s.add(n.div(255).mul(mix(1, 2.6, float(1).sub(smoothstep(0, .5, s.g)).mul(float(1).sub(shared.uImp))))), 1); };
/* ---------- 流れ ---------- */
export const post = new class {
  ratio(want) { return GFX.ratio(want, innerWidth, innerHeight); } // main.js の size() から
  // 描く先と塗りを、一度だけ作る。形式は途中で変えない（変えると、戦いの途中で塗りの作り直しが起きて止まる）
  make(R, world) {
    const fine = GFX.fine, hdr = { type: THREE.HalfFloatType }, small = !R.backend.isWebGPUBackend || R.hasFeature('rg11b10ufloat-renderable') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : hdr, U = this.u = { bloom: num(.30), ray: num(.55), sun: v4(.5, .4, 0, 0), on: num(1), lens: num(6) };
    // see=透けた物も描く先の形式。透明度の入れ物が要る（WebGPU では決まり。WebGL 2 でも、無い形式だと塗りの透明度が捨てられて、効果や残像が消える）
    const see = hdr; this.main = RT({ ...see, depthBuffer: true, samples: 4 }); const sizes = this.sizes = [[this.main, 1]], add = (o, k) => { const r = RT(o); sizes.push([r, k]); return r; };
    this.mir = RT(fine ? { ...hdr, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter } : { ...see, depthBuffer: true }); this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true; this.mc = new THREE.PerspectiveCamera(); this.mc.matrixAutoUpdate = this.mc.matrixWorldAutoUpdate = false;
    if (fine) { this.bg = add({ ...hdr, depthBuffer: true, samples: 4 }, 1); this.half = add(hdr, .5); this.dof = add(hdr, .5); this.qHalf = quad('縮める', shrink(this.bg.texture)); this.qDof = quad('奥のぼけ', lens(this.half.texture, U.lens)); this.f0 = add(hdr, .25); this.f1 = add(hdr, .25); this.qF0 = quad('霧', fog(world.U, this.bg.texture)); this.qF1 = quad('霧をならす', soften(this.f0.texture)); this.back = full({ frag: behind(this.bg.texture, this.dof.texture, U.on, this.f1.texture) }); this.back.renderOrder = -100; this.back.layers.set(L.back); }
    else { this.prev = add(small, .25); this.qPrev = quad('前の一枚', down(this.main.texture, false, 1.5)); } // 軽い段では、一つ前のコマの絵を小さく取っておき、二人の映り込みに使う
    const n = fine ? 6 : 4, s = fine ? 2 : 4; this.dn = []; this.up = []; for (let i = 0; i < n; i++) { this.dn.push(add(small, 1 / (s * 2 ** i))); if (i < n - 1) this.up.push(add(small, 1 / (s * 2 ** i))); }
    this.qDn = this.dn.map((_, i) => quad('にじみ 縮' + i, down(i ? this.dn[i - 1].texture : this.main.texture, !i, i || fine ? 1 : 1.5))); this.qUp = this.up.map((_, i) => quad('にじみ 広' + i, up(i === n - 2 ? this.dn[n - 1].texture : this.up[i + 1].texture, this.dn[i].texture, .92)));
    if (fine) { this.r0 = add(small, .25); this.r1 = add(small, .25); this.qR0 = quad('光の筋 1', rays(this.dn[1].texture, U.sun, 8, .62)); this.qR1 = quad('光の筋 2', rays(this.r0.texture, U.sun, 8, .62 / 8)); }
    this.hit = add(see, 1); this.comp = add(hdr, 1); this.qHit = quad('強い一撃', blast(this.main.texture)); const T = this.T = [0, 1].map(() => texture(this.main.texture)), g = t => grade(t, texture(this.up[0].texture), fine ? texture(this.r1.texture) : null, U);
    this.qFin = quad('仕上げ', Fn(() => encode(g(T[0])))()); this.qMid = quad('仕上げ（割り込みの絵の前）', Fn(() => vec4(g(T[1]), 1))()); this.qOut = quad('画面へ', Fn(() => encode(at(texture(this.comp.texture), screenUV).rgb))());
  }
  size(w, h) { if (this.w === w && this.h === h && this.q === GFX.q) return; this.w = w; this.h = h; this.q = GFX.q; const S = (r, k) => r.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))); for (const [r, k] of this.sizes) S(r, k); S(this.mir, [.05, .25, .4, .5][this.q]); }
  run(R, m, to) { R.setRenderTarget(to); R.render(m, eye1); }
  // 路面に映る絵：上下をひっくり返した場所のカメラで描く。三角形の裏表が逆にならないよう、左右も返しておき、使う側で戻す
  mirror(R, scene, cam, world) {
    const u = world.mir; if (!this.q) { u.map.value = this.black; u.uMs.value.set(1, 1, 0, 0); return; }
    const m = this.mc, e = cam.matrixWorld.elements, f = m.matrixWorld.elements; for (const [c, s] of [[0, -1], [4, 1], [8, 1], [12, 1]]) { f[c] = e[c] * s; f[c + 1] = -e[c + 1] * s; f[c + 2] = e[c + 2] * s; } f[3] = f[7] = f[11] = 0; f[15] = 1; m.matrixWorldInverse.copy(m.matrixWorld).invert(); m.coordinateSystem = cam.coordinateSystem; m.projectionMatrix.copy(cam.projectionMatrix); m.projectionMatrix.elements[8] *= -1; m.projectionMatrixInverse.copy(m.projectionMatrix).invert(); m.near = cam.near; m.far = cam.far;
    const sw = shared.uScr.value.w; m.layers.set(L.street); if (this.q >= 2) m.layers.enable(0); u.map.value = this.black; u.uMs.value.set(1 / this.w, 1 / this.h, 0, 0); world.uIn.value = 1; shared.uScr.value.w = 0; R.setRenderTarget(this.mir); R.render(scene, m); shared.uScr.value.w = sw; world.uIn.value = 0; u.map.value = this.mir.texture; u.uMs.value.z = 1; u.uMs.value.w = GFX.fine ? Math.log2(Math.max(1, this.mir.width / 160)) : 0;
  }
  // 層の選び方。bg=街だけ front=ぼかした街の一枚絵と、二人・手前 all=全部いっしょに
  view(cam, k) { if (this.solo >= 0) { cam.layers.set(1 + this.solo); return; } /* 超必殺の映像：その人と、うしろの幕だけ（層1・2。cutin.js の solo） */ cam.layers.set(k === 'bg' ? L.street : 0); if (k === 'bg') cam.layers.enable(L.lane); else { cam.layers.enable(L.road); if (k === 'front') cam.layers.enable(L.back); else { cam.layers.enable(L.street); cam.layers.enable(L.lane); } } }
  // to=描く先（null＝画面）。返り値 'srgb'＝画面の色に直したあとの値で書いた、という印（確かめる道具が見る）
  draw(R, { scene, back, cam, world, fx, F, cut, to = null }) {
    if (!this.main) this.make(R, world); const w = R.domElement.width, h = R.domElement.height, cs = R.outputColorSpace, U = this.u, fine = GFX.fine, imp = shared.uImp.value > .5; this.size(w, h); if (this.back && this.back.parent !== scene) scene.add(this.back); R.outputColorSpace = THREE.ColorManagement.workingColorSpace; // 画面の色への直しは、最後の一枚の中で自分でする
    world.before(R, { cam, fx, F, back, prev: this.prev }); this.mirror(R, scene, cam, world); this.solo = cut?.solo ?? -1; const deep = this.q >= 3 && this.solo < 0; world.U.uThick.value = deep ? 1 : 0;
    if (deep) { this.view(cam, 'bg'); R.setRenderTarget(this.bg); R.render(scene, cam); U.on.value = imp ? 0 : 1; U.lens.value = 6.5 * h / 1080; if (!imp) { this.run(R, this.qHalf, this.half); this.run(R, this.qDof, this.dof); this.run(R, this.qF0, this.f0); this.run(R, this.qF1, this.f1); } }
    this.view(cam, deep ? 'front' : 'all'); R.setRenderTarget(this.main); R.render(scene, cam); cam.layers.set(0); if (this.prev) { this.run(R, this.qPrev, this.prev); world.after(cam); }
    let src = this.main; if (shared.uBlast.value.z > .001 && !imp) { this.run(R, this.qHit, this.hit); src = this.hit; } this.T[0].value = this.T[1].value = src.texture;
    if (!imp) { for (let i = 0; i < this.dn.length; i++) this.run(R, this.qDn[i], this.dn[i]); for (let i = this.up.length - 1; i >= 0; i--) this.run(R, this.qUp[i], this.up[i]); if (fine) { const p = world.glow(cam); U.sun.value.set(p.x, p.y, 0, 0); this.run(R, this.qR0, this.r0); this.run(R, this.qR1, this.r1); } }
    if (cut?.live) { this.run(R, this.qMid, this.comp); cut.draw(cam, this.comp); this.run(R, this.qOut, to); } else this.run(R, this.qFin, to); // 割り込みの絵は、仕上げのあとの絵に重ねる
    R.setRenderTarget(null); R.outputColorSpace = cs; return 'srgb';
  }
  // 先に塗りを作っておく（読み込みの表示の中で）。どの描く先・どの画質の段・一撃のぶれ・割り込みの絵でも、戦いの途中で初めて作る物がないようにする
  async warm(R, o) {
    const { scene, back, cam, cut, world } = o; if (!this.main) this.make(R, world); this.size(R.domElement.width, R.domElement.height); if (this.back && this.back.parent !== scene) scene.add(this.back); const go = async (rt, s, c) => { R.setRenderTarget(rt); await R.compileAsync(s, c); R.setRenderTarget(null); }, lay = cam.layers.mask;
    await go(world.sunRT, back, world.sun); this.mc.layers.set(L.street); if (GFX.fine) this.mc.layers.enable(0); await go(this.mir, scene, this.mc); for (let q = GFX.q; q >= GFX.floor; q--) { if (q >= 3) { this.view(cam, 'bg'); await go(this.bg, scene, cam); this.view(cam, 'front'); } else this.view(cam, 'all'); await go(this.main, scene, cam); if (q < 3) break; }
    cam.layers.mask = lay; if (cut) { for (const s of cut.slots) s.m.visible = true; await go(this.comp, cut.sc, cut.oc); cut.clear(); cut.draw(cam, this.comp); /* 顔の帯の写し方も、ここで一度やっておく */ } for (const [m, to] of [[this.qHit, this.hit], [this.qMid, this.comp]]) this.run(R, m, to); R.setRenderTarget(null);
  }
}();
