// 粒：火花・力の筋・宙を漂う光のくず。場所と速さは GPU の置き場に持たせ、計算シェーダーで一度に動かす。JS が渡すのは「どこから・どちらへ・何個」だけ
// ・置き場は輪。新しい粒は、いちばん古い粒の席に生まれ変わる（数が上限を超えても、止まらない）
// ・解くこと：重力、空気の重さ、地面と両端の壁・二人の体での跳ね返り、空気の渦、振られた刃が起こす風、一点への吸いこみ。火花は、速さの向きにのび、冷めるにつれて 白→黄→橙→赤 と色が落ちる
// ・自分の番号の席にだけ書き、置き場は4本に収める。だから、WebGL 2 の端末でも同じ式が動く（three が「頂点の計算結果を書きもどす」仕組みで代わりをする。数を減らし、体との当たりは省く）
import * as THREE from 'three';
import { Fn, If, abs, cameraPosition, clamp, cos, cross, dot, exp, float, hash, instanceIndex, instancedArray, length, max, min, mix, mod, normalize, positionGeometry, select, sign, sin, smoothstep, sqrt, step, uniform, uniformArray, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import { mat, clip } from './tsl.js?v=1224204838';
import { shared, gpu } from './shared.js?v=1224204838';
import { bounce } from './body.js?v=1224204838';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = () => new THREE.Vector4(), E = 8, HOLE = 4; // E=1回の計算で受けつける、出す所の数 HOLE=吸いこむ所の数
export const COUNT = { 1: 800, 2: 12000, 3: 65536 }; // 質の段（1=WebGL 2 2=スマホの WebGPU 3=パソコン）ごとの、置き場の数
export class Grit {
  // R=描く人（計算を頼む相手） wall=まん中から壁まで（m）
  constructor(scene, R, tier, wall = 4.3) {
    const NMAX = COUNT[tier]; this.R = R; this.N = this.max = NMAX; this.i = 0; this.q = []; this.left = 0; this.seed = 1; this.hole = 0; this.off = !R?.backend; this.c = new THREE.Color();
    const P = instancedArray(NMAX, 'vec4'), Q = instancedArray(NMAX, 'vec4'), C = instancedArray(NMAX, 'vec4'), M = instancedArray(NMAX, 'vec4'); // P=場所と残り時間 Q=速さと太さ C=色と種類 M=[落ちる強さ, 渦の強さ, のび, 生まれた時の寿命]
    const box = () => Array.from({ length: E }, V4), U = this.U = { dt: uniform(0), T: uniform(0), N: uniform(this.N), seed: uniform(0, 'uint'), kill: uniform(0), wall: uniform(wall), a: box(), b: box(), c: box(), d: box(), e: box(), h: Array.from({ length: HOLE }, V4), w: Array.from({ length: 6 }, V4) };
    // 出す所 a=[場所, 始まりの席] b=[向き, 数] c=[速さ, 散り, 場所のずれ, 寿命] d=[太さ, 落ちる強さ, のび, 渦] e=[色, 種類]。種類：0筋 1焼けた火花（冷めると赤くなる） 2漂う光のくず 3〜吸いこまれる粒（−3 が吸いこむ所の番号）
    const A = uniformArray(U.a, 'vec4'), B = uniformArray(U.b, 'vec4'), CC = uniformArray(U.c, 'vec4'), DD = uniformArray(U.d, 'vec4'), EE = uniformArray(U.e, 'vec4'), HH = uniformArray(U.h, 'vec4'), BL = uniformArray(U.w, 'vec4'), rnd = k => hash(instanceIndex.add(U.seed).add(k * 7919)), rr = k => rnd(k).mul(2).sub(1);
    const abc = q => vec3(sin(q.z).add(cos(q.y)), sin(q.x).add(cos(q.z)), sin(q.y).add(cos(q.x))); // 渦：湧きも吸いこみもない流れ（ABC 流）。粒が一か所に固まらない
    this.bufs = [P, Q, C, M]; this.step = Fn(() => {
      const id = float(instanceIndex), p = P.element(instanceIndex).toVar(), v = Q.element(instanceIndex).toVar(), c = C.element(instanceIndex).toVar(), m = M.element(instanceIndex).toVar(); let s = float(-1); for (let k = 0; k < E; k++) s = select(mod(id.sub(A.element(k).w).add(U.N), U.N).lessThan(B.element(k).w), float(k), s); const S = s.toVar();
      If(S.greaterThan(-.5), () => { // 生まれる
        const k = S.toInt(), a = A.element(k), b = B.element(k), f = CC.element(k), d = DD.element(k), e = EE.element(k), an = rnd(1).mul(6.2831853), up = rnd(2).mul(1.5).sub(.35), hot = abs(e.w.sub(1)).lessThan(.5), wild = select(hot, vec3(cos(an), up, sin(an).mul(.6)), vec3(rr(3), rr(4), rr(5))), sp = f.x.mul(mix(select(hot, .22, .35), 1, rnd(6)));
        p.assign(vec4(a.xyz.add(normalize(vec3(rr(7), rr(8), rr(9)).add(.0001)).mul(sqrt(rnd(12))).mul(f.z).mul(1.3)), f.w.mul(rnd(10).mul(.7).add(.6)).mul(select(hot.and(rnd(13).greaterThan(.80)), 2.4, 1)))); v.assign(vec4(b.xyz.add(wild.mul(f.y)).mul(sp).add(vec3(0, select(hot, .5, 0), 0)), d.x.mul(rnd(11).pow(3).mul(1.15).add(.40)))); c.assign(e); m.assign(vec4(d.y, d.w, d.z, p.w));
      }).ElseIf(p.w.greaterThan(0), () => { // 動く
        const dt = U.dt, soft = c.w.greaterThan(1.5), g = v.xyz.add(vec3(0, m.x.mul(dt).negate(), 0)).toVar(); g.mulAssign(vec3(exp(dt.mul(select(soft, -3.0, -2.2))), exp(dt.mul(select(soft, -2.6, -.35))), exp(dt.mul(select(soft, -3.0, -2.2)))));
        const w = abc(p.xyz.mul(6.7).add(vec3(U.T.mul(.9), 0, U.T.mul(.6)))).add(abc(p.xyz.mul(14.9).sub(U.T.mul(1.7))).mul(.7)); // 大小二つの渦 g.addAssign(w.mul(m.y).mul(dt));
        for (const i of [0, 3]) { const b0 = BL.element(i), b1 = BL.element(i + 1), vel = BL.element(i + 2), e = b1.xyz.sub(b0.xyz), h = clamp(dot(p.xyz.sub(b0.xyz), e).div(max(dot(e, e), .001)), 0, 1), d = length(p.xyz.sub(b0.xyz).sub(e.mul(h))); g.addAssign(vel.xyz.mul(exp(d.mul(d).mul(-9))).mul(vel.w).mul(dt).mul(select(soft, 9, 2))); } // 刃の近くの粒は、刃の走る向きへさらわれる
        const hk = HH.element(clamp(c.w.sub(3), 0, HOLE - 1).toInt()), to = hk.xyz.sub(p.xyz), dl = max(length(to), .05), pull = c.w.greaterThan(2.5), life = p.w.sub(dt).toVar(); g.assign(select(pull, mix(g, to.div(dl).mul(hk.w.mul(dl.add(.35))).add(cross(to.div(dl), vec3(0, 1, 0)).mul(hk.w).mul(.55)), clamp(dt.mul(9), 0, 1)), g)); life.assign(select(pull.and(dl.lessThan(.09)), 0, life));
        const q = p.xyz.add(g.mul(dt)).toVar(), hitF = q.y.lessThan(.012), hitW = abs(q.x).greaterThan(U.wall); If(hitF, () => { const j = abs(g.y).mul(select(soft, 0, .30)); g.assign(vec3(g.x.mul(.62).add(rr(21).mul(j)), abs(g.y).mul(select(soft, 0, .36)), g.z.mul(.62).add(rr(22).mul(j)))); }); /* 地面で、散りながら跳ねる */ g.assign(select(hitW, vec3(g.x.mul(-.42), g.y, g.z), g)); q.assign(vec3(clamp(q.x, U.wall.negate(), U.wall), max(q.y, .012), q.z));
        if (gpu.on) If(m.w.sub(life).greaterThan(.10).and(life.greaterThan(0)).and(pull.not()), () => { bounce(q, g, .006, .34); }); // 生まれてすぐは、体を突き抜けさせる（斬った向きへ、しぶきが抜けるように）
        p.assign(vec4(q, life.mul(U.kill.oneMinus()))); v.assign(vec4(g, v.w));
      });
      P.element(instanceIndex).assign(p); Q.element(instanceIndex).assign(v); C.element(instanceIndex).assign(c); M.element(instanceIndex).assign(m);
    })().compute(this.N);
    // 描く形：頭のとがった、細長いひし形。走る向きにのびる。漂う光のくずは、カメラを向いた小さなひし形
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -1, 0, 1, 1, 0, 1, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = this.N; const col = varyingProperty('vec4', 'gC'), a0 = P.toAttribute(), a1 = Q.toAttribute(), a2 = C.toAttribute(), a3 = M.toAttribute();
    this.m = new THREE.Mesh(g, mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vert: Fn(() => {
      const z = positionGeometry, u = clamp(a0.w.div(max(a3.w, .001)), 0, 1).toVar(), hot = abs(a2.w.sub(1)).lessThan(.5), mote = abs(a2.w.sub(2)).lessThan(.5), sp = length(a1.xyz).toVar(), dir = a1.xyz.div(max(sp, .001)), w = a1.w.mul(sqrt(u)).toVar(), to = normalize(cameraPosition.sub(a0.xyz)), sd = normalize(cross(dir, to).add(vec3(.0001, 0, 0))), up = normalize(cross(to, sd));
      const tl = max(sp.mul(a3.z).mul(.026), w.mul(2.4)), ax = select(mote, up.mul(w.mul(-2.6)), dir.mul(tl.negate())), tw = select(mote, abs(sin(a0.w.mul(17).add(float(instanceIndex)))).mul(.7).add(.3), 1), q = a0.xyz.add(ax.mul(mix(z.y, select(mote, .5, .16), z.z))).add(sd.mul(z.x.mul(w).mul(tw)));
      col.assign(vec4(select(hot, mix(mix(vec3(.42, .035, .012), vec3(1.55, .46, .07), smoothstep(0, .42, u)), vec3(3.0, 2.25, 1.25), smoothstep(.50, 1, u)), a2.xyz), select(hot, mix(1, .7, z.y), clamp(u.mul(2.4), 0, 1)))); return select(a0.w.greaterThan(0), clip(q), vec4(2, 2, 2, 1)); // 消えた粒は、画面の外へ
    })(), frag: vec4(mix(col.rgb, shared.uInk, shared.uImp), col.a) })); this.m.frustumCulled = false; this.m.renderOrder = 20; this.m.visible = false; scene.add(this.m);
  }
  // 数の段を変える
  size(tier) { const n = Math.min(this.max, COUNT[tier]); if (n === this.N) return; this.N = n; this.i %= n; this.U.N.value = n; this.step.count = n; this.m.geometry.instanceCount = n; }
  // n 個を出す。d=向き o={ v 速さ, sp 散り, j 場所のずれ, life 寿命, w 太さ, g 落ちる強さ, len のび, sw 渦, c 色, kind }
  put(p, n, d, o) { if (this.off || n < 1) return; n = Math.min(n, this.N >> 1); const c = o.c || [1, 1, 1], life = o.life ?? .3; this.q.push([p.x, p.y, p.z, this.i, d?.x || 0, d?.y || 0, d?.z || 0, n, o.v ?? 2, o.sp ?? .5, o.j ?? .06, life, o.w ?? .006, o.g ?? 0, o.len ?? 1.6, o.sw ?? 0, c[0], c[1], c[2], o.kind ?? 0]); this.i = (this.i + n) % this.N; this.left = Math.max(this.left, life * (o.kind === 1 ? 3.2 : 1.35)); /* 火花の2割は、長く残って地面で跳ねる */ }
  // 一点へ吸いこむ。sp=吸う強さ
  into(p, sp = 4) { const k = this.hole = (this.hole + 1) % HOLE; this.U.h[k].set(p.x, p.y, p.z, sp); return 3 + k; }
  // 振られている刃の、根元・先・先の速さ（i=0か1）。k=0 で風は起きない
  blade(i, a, b, v, k) { const w = this.U.w, j = i * 3; w[j].set(a.x, a.y, a.z, 0); w[j + 1].set(b.x, b.y, b.z, 0); w[j + 2].set(v.x, v.y, v.z, k); }
  update(dt) {
    if (this.off) return; const on = this.left > 0 || this.q.length > 0; this.m.visible = on; if (!on) return; this.left -= dt; const U = this.U; U.T.value += dt; U.dt.value = dt;
    do { for (let k = 0; k < E; k++) { const q = this.q[k]; if (!q) { U.b[k].w = 0; continue; } U.a[k].set(q[0], q[1], q[2], q[3]); U.b[k].set(q[4], q[5], q[6], q[7]); U.c[k].set(q[8], q[9], q[10], q[11]); U.d[k].set(q[12], q[13], q[14], q[15]); U.e[k].set(q[16], q[17], q[18], q[19]); } this.q.splice(0, E); this.seed = (this.seed * 1103515245 + 12345) & 0x7ffffff; U.seed.value = this.seed; this.R.compute(this.step); U.dt.value = 0; } while (this.q.length); // 出す所が多いときは、何回かに分ける（時間が進むのは、はじめの1回だけ）
  }
  clear() { if (this.off) return; this.q.length = 0; if (this.left > 0) { this.U.kill.value = 1; for (const b of this.U.b) b.w = 0; this.U.dt.value = 0; this.R.compute(this.step); this.U.kill.value = 0; } this.left = 0; this.m.visible = false; }
}
