// 石畳が割れる：重い一撃の下で、石の板が砕けて、まん中がへこみ、ふちが持ち上がる。しばらく残って、沈んで消える
// ・板は厚みのある立体で、光の当たる面・影の面・割れ口が塗り分かれ、技の光（shared.lamps）も受ける。輪郭は、裏返した少し大きい同じ形
// ・1か所を1回の描画で出す。34枚の場所・傾き・動きは、番号と経った時間だけから、頂点の側で計算する
import * as THREE from 'three';
import { Fn, abs, attribute, clamp, cos, cross, dot, exp, float, hash, instanceIndex, max, min, mix, normalize, positionGeometry, normalGeometry, select, sin, smoothstep, sqrt, step, userData, varyingProperty, vec3, vec4 } from 'three/tsl';
import { mat, clip, air, AA, n21 } from './tsl.js?v=1224224332';
import { shared } from './shared.js?v=1224224332';
import { lampLight } from './light.js?v=1224224332';
const N = 34, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function slab() { // 角の欠けた、不ぞろいな多角形の板。上の面は少し小さい
  const P = [], A = [0, 58, 121, 176, 243, 301].map(d => d * Math.PI / 180), R = [1, .86, 1.04, .90, 1.08, .84], top = A.map((a, i) => V(Math.cos(a) * R[i] * .92, 1, Math.sin(a) * R[i] * .92)), bot = A.map((a, i) => V(Math.cos(a) * R[i], -1, Math.sin(a) * R[i])), tri = (a, b, c) => P.push(...a.toArray(), ...b.toArray(), ...c.toArray()), n = A.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(V(0, 1.05, 0), top[j], top[i]); tri(top[i], top[j], bot[i]); tri(bot[i], top[j], bot[j]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
export class Rock {
  constructor(scene) {
    const g0 = slab(), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', g0.attributes.position); g.setAttribute('normal', g0.attributes.normal); g.instanceCount = N;
    // p=[経った秒, 種, 大きさ, 消えるまでの秒] c=[まん中の場所, 色の光の強さ] a=技の色
    const p = userData('p', 'vec4'), c = userData('c', 'vec4'), a = userData('a', 'color'), vN = varyingProperty('vec3', 'rN'), vW = varyingProperty('vec3', 'rW'), vK = varyingProperty('vec3', 'rK');
    const place = big => Fn(() => {
      const i = float(instanceIndex), h = k => hash(i.add(p.y.mul(97)).add(k * 61).toUint()), K = p.z, t = p.x, an = i.mul(2.399963).add(h(1).mul(.9)).toVar(), rr = sqrt(i.add(.7).div(N)).toVar(), r = mix(.20, 1.16, rr).mul(K).toVar(), rad = vec3(cos(an), 0, sin(an)).toVar(), s = mix(.085, .205, h(2)).mul(float(1.15).sub(rr.mul(.45))).mul(K).toVar(), dm = vec3(s, s.mul(mix(.34, .60, h(3))), s.mul(mix(.70, 1.10, h(4)))).toVar();
      const q = clamp(t.sub(rr.mul(.045)).div(.12), 0, 1).sub(1).toVar(), e = q.mul(q).mul(q.mul(2.7).add(1.7)).add(1).toVar(), sink = smoothstep(p.w.sub(.6), p.w, t.add(h(5).mul(.3)).sub(.1)), front = select(rad.z.greaterThan(.1), .55, 1), lift = mix(.015, .17, h(6)).mul(float(1).sub(rr.mul(.55))).mul(K).mul(front).toVar(); // e=飛び出して、少し行き過ぎて戻る front=手前の板は低く（足もとを隠さない）
      const yaw = h(7).mul(6.2832), ax = vec3(rad.z.negate(), 0, rad.x).toVar(), ti = mix(.22, 1.05, h(8)).mul(float(1).sub(rr.mul(.35))).mul(e).negate().toVar(), cy = cos(yaw), sy = sin(yaw), ct = cos(ti).toVar(), st = sin(ti).toVar(), rot = v => { const u = vec3(v.x.mul(cy).add(v.z.mul(sy)), v.y, v.z.mul(cy).sub(v.x.mul(sy))).toVar(); return u.mul(ct).add(cross(ax, u).mul(st)).add(ax.mul(dot(ax, u)).mul(ct.oneMinus())); }; // まん中へ向いて傾く＝へこんだ穴のふち
      const wp = c.xyz.add(vec3(rad.x.mul(r), mix(dm.y.mul(-1.15), lift, e).sub(sink.mul(dm.y.mul(2.3).add(lift))), rad.z.mul(r).mul(.86))).add(rot(positionGeometry.mul(dm).mul(big))).toVar(); vN.assign(rot(normalGeometry)); vW.assign(wp); vK.assign(vec3(step(.75, normalGeometry.y), h(9), rr)); return clip(wp);
    })();
    const body = mat({ side: THREE.DoubleSide, vert: place(1), frag: Fn(() => {
      const nn = normalize(vN).toVar(), top = vK.x, tone = mix(vec3(.40, .35, .30), vec3(.54, .48, .41), vK.y), line = AA(float(.045).sub(abs(n21(vW.xz.mul(13)).sub(.5)))).mul(top), base = mix(tone.mul(1.22).add(vec3(.05, .03, .0)), tone.mul(.72), top).mul(line.mul(-.35).add(1)).toVar(), key = smoothstep(-.02, .02, dot(nn, shared.uKey).sub(.06)); // 上の面は踏まれて暗く、割れ口は明るい
      const col = base.mul(mix(vec3(.24, .20, .34), vec3(.92, .84, .76), key)).add(base.mul(mix(shared.uHaze, shared.uHaze2, step(0, nn.x))).mul(smoothstep(.35, .75, abs(nn.x))).mul(.40)).add(base.mul(lampLight(vW, nn, { cel: 1 }))).add(a.mul(c.w).mul(exp(p.x.mul(-4.5))).mul(max(dot(nn, normalize(c.xyz.sub(vW).add(vec3(0, .25, 0)))), 0)).mul(1.6)); return vec4(air(col, vW), 1);
    })() }), line = mat({ side: THREE.BackSide, vert: place(1.10), frag: vec4(mix(vec3(.035, .022, .040), shared.uInk, shared.uImp), 1) });
    this.L = Array.from({ length: 3 }, () => { const u = { p: new THREE.Vector4(9, 0, 1, 2.6), c: new THREE.Vector4(), a: new THREE.Color() }, m = [body, line].map(mt => { const o = new THREE.Mesh(g, mt); o.userData = u; o.frustumCulled = false; o.visible = false; o.renderOrder = 1; scene.add(o); return o; }); return { u, m, on: false }; }); this.i = 0;
  }
  // x,z=打たれた所 k=大きさ col=技の色 glow=はじめの照り返し life=残る秒
  put(x, z, k = 1, col, glow = 1, life = 2.7) { const q = this.L[this.i = (this.i + 1) % this.L.length]; q.u.p.set(0, Math.random() * 40, k, life); q.u.c.set(x, 0, z, glow); if (col) q.u.a.copy(col); q.on = true; for (const m of q.m) m.visible = true; }
  update(dt) { for (const q of this.L) if (q.on && (q.u.p.x += dt) > q.u.p.w) { q.on = false; for (const m of q.m) m.visible = false; } }
  clear() { for (const q of this.L) { q.on = false; for (const m of q.m) m.visible = false; } }
}
