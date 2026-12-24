// ぬれた路面の波紋：浅い水の波の式を、256×120 の升目で毎コマ解く（計算シェーダー。WebGPU の側だけ）。足を踏む・着地する・斬りつけるたびに波が広がり、壁ではね返り、重なりあう
// 二枚の絵を入れかえながら進める。R=いまの高さ G=一つ前の高さ BA=傾き（映り込みをゆがませる量）。考え方は Matthias Müller「Real-Time Water」(GDC 2008) の高さの升目
import * as THREE from 'three';
import { Fn, clamp, exp, float, instanceIndex, int, ivec2, max, min, texture, textureLoad, textureStore, uniform, uniformArray, uvec2, vec2, vec4 } from 'three/tsl';
export class Wave {
  constructor() {
    const W = 256, H = 120, N = 8; this.q = []; this.src = Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, 1)); this.uS = uniformArray(this.src, 'vec4'); this.t = 0; this.i = 0;
    this.tx = [0, 1].map(() => { const t = new THREE.StorageTexture(W, H); t.type = THREE.HalfFloatType; t.generateMipmaps = false; return t; }); this.map = texture(this.tx[0]);
    const mk = (a, b) => Fn(() => {
      const x = int(instanceIndex.mod(W)).toVar(), y = int(instanceIndex.div(W)).toVar(), A = (i, j) => textureLoad(a, ivec2(clamp(x.add(i), 0, W - 1), clamp(y.add(j), 0, H - 1))), c = A(0, 0).toVar(), l = A(-1, 0).x.toVar(), r = A(1, 0).x.toVar(), u = A(0, -1).x.toVar(), d = A(0, 1).x.toVar(); // 端では自分の値を使う＝壁ではね返る
      const h = c.x.mul(2).sub(c.y).add(l.add(r).add(u).add(d).sub(c.x.mul(4)).mul(.17)).mul(.984).toVar(), p = vec2(float(x), float(y)).add(.5).mul(.04).toVar(); for (let i = 0; i < N; i++) { const s = this.uS.element(int(i)), o = p.sub(s.xy); h.addAssign(s.z.mul(exp(o.dot(o).mul(s.w).negate()))); }
      textureStore(b, uvec2(instanceIndex.mod(W), instanceIndex.div(W)), vec4(clamp(h, -2, 2), c.x, l.sub(r), u.sub(d))).toWriteOnly();
    })().compute(W * H); this.k = [mk(this.tx[0], this.tx[1]), mk(this.tx[1], this.tx[0])];
  }
  // 波を起こす。x,z=場所 k=強さ r=大きさ(m)
  add(x, z, k, r = .06) { if (this.q.length < 24) this.q.push([x + 5.12, z + 2.08, k, 1 / (r * r)]); }
  step(R, dt) {
    this.t = Math.min(this.t + dt, 3 / 60); while (this.t >= 1 / 60) { this.t -= 1 / 60; for (const s of this.src) { const q = this.q.shift(); if (q) s.set(...q); else s.z = 0; } R.compute(this.k[this.i]); this.i ^= 1; } this.map.value = this.tx[this.i];
  }
}
