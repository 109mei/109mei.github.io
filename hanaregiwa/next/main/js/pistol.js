// 短銃：左手で握る、火打ち石式の片手銃。撃つ技のあいだだけ、手の中に見える（pose の lo が 4 の形のとき）
import * as THREE from 'three';
import { solid, INK } from './blades.js?v=1224220010';
let G = null; const shape = () => { // 原点は握りの真ん中。+X=銃口 +Y=親指の側（上）
  const at = (g, x, y, z = 0, rz = 0, rx = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; }, H = Math.PI / 2;
  const wood = [at(new THREE.CylinderGeometry(.0150, .0190, .100, 12), -.004, -.012, 0, -.28), at(new THREE.SphereGeometry(.0215, 14, 10), -.020, -.062), at(new THREE.CapsuleGeometry(.0155, .120, 6, 12), .084, .046, 0, H)];
  const steel = [at(new THREE.CylinderGeometry(.0118, .0140, .215, 14), .132, .066, 0, -H), at(new THREE.CylinderGeometry(.0170, .0150, .018, 14), .236, .066, 0, -H), at(new THREE.BoxGeometry(.052, .020, .010), .040, .062, .013), at(new THREE.BoxGeometry(.010, .034, .008), .008, .086, 0, .45), at(new THREE.BoxGeometry(.016, .008, .008), .000, .102, 0, .1)];
  const gold = [at(new THREE.TorusGeometry(.0165, .0030, 8, 18), .040, .024), at(new THREE.CylinderGeometry(.0165, .0165, .010, 14), .150, .058, 0, -H), at(new THREE.CylinderGeometry(.0225, .0205, .010, 14), -.021, -.076, 0, -.28)]; return { wood, steel, gold };
};
export function pistol(scene) {
  G ||= shape(); const g = new THREE.Group(), ink = solid(INK, INK, { line: true, w: .0018 }), M = { wood: solid('#7a4a2a', '#3a2013'), steel: solid('#e6ecf6', '#7682a0', { metal: true }), gold: solid('#f2cf6a', '#a06a1c', { metal: true }) };
  for (const k in G) for (const q of G[k]) g.add(new THREE.Mesh(q, M[k]), new THREE.Mesh(q, ink)); g.traverse(o => { o.frustumCulled = false; if (o.isMesh) o.castShadow = o.material !== ink; }); g.matrixAutoUpdate = false; g.visible = false; g.scale.setScalar(1.18); scene.add(g); return g;
}
