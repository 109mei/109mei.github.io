// 投げナイフ：三本ひと組で飛び、当たる・弾かれて回る・通り過ぎて壁に刺さる
import * as THREE from 'three';
import { solid, kd0, INK } from './blades.js?v=12240856';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), R = (a = 1, b = 0) => b + Math.random() * a;
function shape() { // 切先は +Y。菱形の刃・細い握り・輪
  const P = [], I = [], a = [[0, .150, 0], [.0230, .040, 0], [0, .040, .0075], [-.0230, .040, 0], [0, .040, -.0075], [0, .006, 0]]; for (const [i, j, k] of [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]]) for (const q of [i, k, j]) { I.push(P.length / 3); P.push(...a[q]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const h = new THREE.CylinderGeometry(.0058, .0058, .070, 8); h.translate(0, -.026, 0); const r = new THREE.TorusGeometry(.0135, .0042, 6, 14); r.translate(0, -.074, 0); return [kd0(g), kd0(h), kd0(r)];
}
export class Knives {
  constructor(scene) {
    this.scene = scene; const G = shape(), LN = solid(INK, INK, { line: true, w: .0016 }); this.sets = [0, 1, 2, 3].map(() => { const metal = solid('#eef3fb', '#7f8aa8', { metal: true }), trim = solid('#ff8a2a', '#a8501a'), glow = new THREE.MeshBasicMaterial({ color: '#ff9a3a', transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
      const tail = new THREE.BufferGeometry(); tail.setAttribute('position', new THREE.Float32BufferAttribute([-.013, -.03, 0, .013, -.03, 0, 0, -.62, 0], 3)); return { on: false, trim, glow, k: [0, 1, 2].map(() => { const g = new THREE.Group(); G.forEach((q, i) => { g.add(new THREE.Mesh(q, i ? trim : metal), new THREE.Mesh(q, LN)); }); const t = new THREE.Mesh(tail, glow); t.renderOrder = 16; g.add(t); g.tail = t; g.visible = false; g.scale.setScalar(1.25); scene.add(g); return { g, v: V(), ax: V(), w: 0 }; }) }; }); this.i = 0;
  }
  // e={from,to,t,t1,end,wall}
  go(e, hue, hit) { const s = this.sets[this.i = (this.i + 1) % this.sets.length]; Object.assign(s, { on: true, t: 0, T: Math.max(.04, e.t1 - e.t), a: V(...e.from), b: V(...e.to), end: e.end, wall: e.wall, hit }); s.glow.color.set(hue.tone[0]); s.trim.uniforms.a.value.set(hue.tone[0]); s.k.forEach((k, n) => { k.st = 'fly'; k.late = n * .010; k.dy = (n - 1) * .115; k.g.visible = true; k.g.tail.visible = true; k.g.scale.setScalar(1.25); }); }
  update(dt, cam) {
    if (dt <= 0) return; for (const s of this.sets) if (s.on) { s.t += dt; let live = 0; for (const k of s.k) { const g = k.g; if (k.st === 'off') continue; live++;
      if (k.st === 'fly') { const u = (s.t - k.late) / s.T, past = s.end === 'past'; if (u < 0) { g.visible = false; continue; } g.visible = true; g.position.lerpVectors(s.a, s.b, past ? u : Math.min(1, u)); g.position.y += k.dy * Math.min(1, u); const d = V().subVectors(s.b, s.a); d.y += k.dy; d.normalize(); g.quaternion.setFromUnitVectors(UP, d); g.tail.lookAt(cam.position); g.tail.quaternion.identity();
        if (past && (g.position.x - s.wall) * Math.sign(s.wall) >= -.10) { g.position.x = s.wall - Math.sign(s.wall) * .10; k.st = 'stick'; k.l = 1.3; g.tail.visible = false; s.hit?.('wall', g.position); }
        else if (!past && u >= 1) { if (s.end === 'off') { k.st = 'spin'; k.l = .75; k.v.set(-Math.sign(s.b.x - s.a.x) * R(2.0, .5), R(2.2, 1.8), R(2.6, -1.3)); k.ax.set(R(2, -1), R(2, -1), R(2, -1)).normalize(); k.w = R(16, 18); g.tail.visible = false; } else { k.st = 'off'; g.visible = false; } } }
      else if (k.st === 'spin') { k.l -= dt; k.v.y -= 9.5 * dt; g.position.addScaledVector(k.v, dt); g.rotateOnWorldAxis(k.ax, k.w * dt); if (g.position.y < .02) { g.position.y = .02; k.v.set(k.v.x * .4, Math.abs(k.v.y) * .3, k.v.z * .4); k.w *= .5; } if (k.l <= 0) { k.st = 'off'; g.visible = false; } else g.scale.setScalar(1.25 * Math.min(1, k.l * 5)); }
      else if (k.st === 'stick') { k.l -= dt; if (k.l <= 0) { k.st = 'off'; g.visible = false; } else g.scale.setScalar(1.25 * Math.min(1, k.l * 6)); } }
      if (!live) s.on = false; }
  }
  clear() { for (const s of this.sets) { s.on = false; for (const k of s.k) { k.st = 'off'; k.g.visible = false; } } }
}
