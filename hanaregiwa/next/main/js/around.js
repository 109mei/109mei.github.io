// 武器に映る、まわりの景色：闘技場の空・かがり火・石の壁・垂れ幕を、立方体の6面の絵に描いておく。金属は、この絵を（ぼかして）本当の反射の向きで読むので、面の向きがちがえば、映る色もちがう
// 上から日の落ちた青い空、横から火の橙、下は暗い石。撮影の照明のように、武器がきれいに見える所へ「光る板」を置いてある。舞台の光を変えたら、ここの色も合わせる
import * as THREE from 'three';
import { cubeTexture, mix, normalize, positionLocal, smoothstep, vec4 } from 'three/tsl';
import { mat, col } from './tsl.js?v=1224205735';
const rt = new THREE.CubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), D = Math.PI / 180; let done = false;
export const seen = (R, blur) => cubeTexture(rt.texture, R, null, blur); // R=反射の向き（世界） blur=ぼけの段（0 でくっきり）
function build() {
  const S = new THREE.Scene(), y = normalize(positionLocal).y, sky = mix(col('#6f7fc4'), col('#22357e'), smoothstep(.30, .62, y)), wall = mix(col('#3a2a30'), col('#2a2030'), smoothstep(.0, .26, y)), land = mix(col('#0a0709'), col('#241a1c'), smoothstep(-.7, -.04, y));
  S.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 24), mat({ side: THREE.BackSide, depthWrite: false, frag: vec4(mix(mix(land, wall, smoothstep(-.02, .01, y)), mix(sky, col('#101c52'), smoothstep(.62, 1, y)), smoothstep(.27, .30, y)), 1) })));
  const box = new THREE.PlaneGeometry(1, 1), disc = new THREE.CircleGeometry(.5, 20), made = {}, paint = (c, k) => made[c + k] ||= mat({ side: THREE.DoubleSide, frag: vec4(col(c).mul(k), 1) });
  // 光る板。az=正面（カメラの側 +z）から右（+x）への角 el=高さの角 w,h=見かけの幅と高さ（度） t=傾き。floor=下の石の床にも、弱く映す
  const card = (az, el, w, h, c, k, { t = 0, floor = 0, r = 12, round = false } = {}) => { const m = new THREE.Mesh(round ? disc : box, paint(c, k)); m.position.set(Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), Math.cos(az * D) * Math.cos(el * D)).multiplyScalar(r); m.lookAt(0, 0, 0); m.rotateZ(t * D); m.scale.set(w * D * r, h * D * r, 1); S.add(m); if (floor) card(az, -el * .8 - 4, w * 1.3, h * 1.4, c, k * floor, { r }); };
  for (let az = -174; az < 180; az += 12) card(az, 8, 5.2, 11, '#120b10', 1, { r: 20 }); // 客席の下の、アーチの暗がり
  for (let az = -168; az < 180; az += 24) card(az, 15.5, 1.7, 2.6, '#ffb050', 1.7, { r: 15, round: true }); // たいまつ
  for (const s of [-1, 1]) { // 左右のかがり火（手前と奥）と、赤い垂れ幕
    for (const [az, k, w] of [[62, 1, 1], [122, .8, .8]]) { card(s * az, 9, 17 * w, 24 * w, '#ff6a18', 1.25 * k, { floor: .30, round: true }); card(s * az, 7, 9 * w, 14 * w, '#ffc05a', 2.4 * k, { r: 11.5, round: true }); }
    card(s * 33, 14, 8, 19, '#a3151c', .62, { r: 14 }); card(s * 96, 14, 8, 20, '#a3151c', .55, { r: 14 }); }
  card(-28, 52, 50, 13, '#eef4ff', 1.5, { t: 16 }); card(-22, 35, 44, 2.6, '#dfe8ff', 1.2, { t: 12 }); card(34, 58, 30, 6, '#a9c2ff', 1.0, { t: -14 }); // 主な光（上の左の、明るい空）
  card(-100, 24, 70, 7, '#ff8f52', .55, { r: 18 }); // 日の沈んだ側の、空のなごり
  return S;
}
// 景色を写す。描く準備ができたあと、武器を描く前に一度だけ（fighter.js の flush が、初めてのときに自分で呼ぶ）
export function around(R) { if (done) return; done = true; const S = build(), cam = new THREE.CubeCamera(.05, 60, rt), was = R.getRenderTarget(), ac = R.autoClear; R.autoClear = true; cam.updateMatrixWorld(); S.updateMatrixWorld(true); cam.update(R, S); R.setRenderTarget(was); R.autoClear = ac; }
