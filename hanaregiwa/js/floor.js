// 床のマス：間合いを、一歩ごとのマスで見せる。攻めが当たるマス（赤）・踏みこむ道（黄の矢印）・下がる道（青の矢印）・罠のマス（棘と鎖）
// 相手が立つ場所を、そのまま一つのマスにする（間が k 歩のとき、相手は k 番目のマスのまん中にいる）
import * as THREE from 'three';
const MAX = 420, { abs, min, max, sin, cos } = Math;
export class Tiles {
  constructor(scene, order = 2) {
    const g = this.g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', this.p = new THREE.BufferAttribute(new Float32Array(MAX * 12), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', this.c = new THREE.BufferAttribute(new Float32Array(MAX * 16), 4).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < MAX; i++) { const o = i * 4; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); this.m.frustumCulled = false; this.m.renderOrder = order; this.m.visible = false; scene.add(this.m); this.n = 0;
  }
  begin() { this.n = 0; return this; }
  end() { const P = this.p.array; for (let i = this.n * 12, e = (this.last || 0) * 12; i < e; i++) P[i] = 0; this.last = this.n; this.g.setDrawRange(0, this.n * 6); this.p.needsUpdate = this.c.needsUpdate = true; this.m.visible = this.n > 0; }
  hide() { this.m.visible = false; }
  // 四角：四つの角（x, z）を回りの順で
  quad(a, b, c, d, C, A, B = A, y = .016) { if (this.n >= MAX) return; const o = this.n * 12, q = this.n * 16, P = this.p.array, K = this.c.array; [a, b, c, d].forEach((v, i) => { P[o + i * 3] = v[0]; P[o + i * 3 + 1] = y; P[o + i * 3 + 2] = v[1]; K[q + i * 4] = C[0]; K[q + i * 4 + 1] = C[1]; K[q + i * 4 + 2] = C[2]; K[q + i * 4 + 3] = i < 2 ? A : B; }); this.n++; }
  rect(x0, x1, z0, z1, C, A, B = A, y) { this.quad([x0, z0], [x0, z1], [x1, z1], [x1, z0], C, A, B, y); }
  // ふち（内側へ w の太さ）
  frame(x0, x1, z0, z1, w, C, A, y = .019) { const a = min(x0, x1), b = max(x0, x1); this.rect(a, b, z0, z0 + w, C, A, A, y); this.rect(a, b, z1 - w, z1, C, A, A, y); this.rect(a, a + w, z0 + w, z1 - w, C, A, A, y); this.rect(b - w, b, z0 + w, z1 - w, C, A, A, y); }
  // 矢印（く の字）：dir の向きへ
  chev(x, z, s, dir, w, C, A, y = .022) { const d = dir * s; this.quad([x - d, z - s], [x - d + dir * w, z - s], [x + dir * w, z], [x, z], C, A, A, y); this.quad([x, z], [x + dir * w, z], [x - d + dir * w, z + s], [x - d, z + s], C, A, A, y); }
  // 細い線
  line(x0, z0, x1, z1, w, C, A, y = .020) { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, a = -dz / l * w / 2, b = dx / l * w / 2; this.quad([x0 + a, z0 + b], [x0 - a, z0 - b], [x1 - a, z1 - b], [x1 + a, z1 + b], C, A, A, y); }
  // 立っているとげ：根もとの幅 b、高さ h、先のかたむき l
  spike(x, z, b, h, l, C, T, A) { if (this.n >= MAX) return; const o = this.n * 12, q = this.n * 16, P = this.p.array, K = this.c.array; [[x - b, .015, z], [x + b, .015, z], [x + l + .002, h, z], [x + l - .002, h, z]].forEach((v, i) => { P.set(v, o + i * 3); K.set([...(i < 2 ? C : T), A], q + i * 4); }); this.n++; }
  arc(x, z, r, a0, a1, w, C, A, n = 14) { for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n; this.line(x + cos(p) * r, z + sin(p) * r, x + cos(q) * r, z + sin(q) * r, w, C, A); } }
}
