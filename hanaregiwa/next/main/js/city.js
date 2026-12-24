// 武器に映る街：まわりの景色を、立方体の6面の絵に描いておく。金属は、この絵を（ぼかして）本当の反射の向きで読むので、面の向きがちがえば、映る看板や空の色もちがう
// ふだんは、ここで組んだ「光る板」だけの街（撮影の照明のように、武器がきれいに見える場所へ置いた看板・窓・街灯・空）を写す。city(R, 舞台) と渡すと、舞台の本物の景色も一緒に写す
import * as THREE from 'three';
import { cubeTexture, mix, normalize, positionLocal, smoothstep, vec3, vec4 } from 'three/tsl';
import { mat, col } from './tsl.js?v=1224174809';
const rt = new THREE.CubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), D = Math.PI / 180;
export const CITY = rt.texture, seen = (R, blur) => cubeTexture(CITY, R, null, blur); // R=反射の向き（世界） blur=ぼけの段（0 でくっきり）
let set = null, done = false;
function build() {
  const S = new THREE.Scene(), y = normalize(positionLocal).y, sky = mat({ side: THREE.BackSide, depthWrite: false, frag: vec4(mix(mix(col('#04030f'), col('#3b2b84'), smoothstep(-.04, .01, y)), mix(col('#241c5c'), col('#0b0826'), smoothstep(.28, .85, y)), smoothstep(.02, .22, y)), 1) }); S.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 24), sky));
  const box = new THREE.PlaneGeometry(1, 1), made = {}, paint = (c, k) => made[c + k] ||= mat({ side: THREE.DoubleSide, frag: vec4(col(c).mul(k), 1) });
  // 光る板。az=正面（カメラの側 +z）から右（+x）への角 el=高さの角 w,h=見かけの幅と高さ（度） t=傾き。wet=下の、ぬれた路面にも映す
  const card = (az, el, w, h, c, k, t = 0, wet = true, r = 12) => { const m = new THREE.Mesh(box, paint(c, k)); m.position.set(Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), Math.cos(az * D) * Math.cos(el * D)).multiplyScalar(r); m.lookAt(0, 0, 0); m.rotateZ(t * D); m.scale.set(w * D * r, h * D * r, 1); S.add(m); if (wet && el > 0) card(az, -el * .8 - 3, w * .8, h * 1.5, c, k * .28, 0, false, r); };
  const rnd = (s => () => ((s = s * 16807 % 2147483647) - 1) / 2147483646)(4211);
  for (let az = -172; az < 180; az += 11) card(az + rnd() * 4, 8 + rnd() * 14, 9.5, 24 + rnd() * 22, '#0a0720', 1, 0, false, 20); // 建物の影
  for (let az = -170; az < 180; az += 6) for (let el = 7; el < 30; el += 6) if (rnd() < .30) card(az + rnd() * 2, el + rnd() * 2, 2.6, 2.2, rnd() < .6 ? '#ffcf90' : '#9cc6ff', .55, 0, false, 16); // 窓
  for (let az = -165; az < 180; az += 15) card(az, 4.5, 1.8, 1.3, '#ffe9c8', 1.7, 0, true, 14); // 街灯
  // カメラの側：主な光（上の左）と、看板
  card(-28, 52, 50, 13, '#fffaf2', 1.55, 16, false); card(-22, 35, 44, 2.6, '#f2f4ff', 1.25, 12, false); card(34, 58, 30, 6, '#cfe4ff', 1.0, -14, false);
  card(-58, 15, 8, 34, '#ff2f7d', 1.35); card(-44, 9, 15, 6.5, '#ff7fb4', 1.0); card(43, 19, 7, 40, '#19e3ff', 1.15); card(55, 12, 2.4, 30, '#8af2ff', 1.1); card(11, 15, 27, 5, '#ffb84a', 1.05);
  // 両わきと、舞台の側（左にゲームセンターの桃、右に夜どおしの店の水色、奥の路地、高架の電車）
  card(-92, 20, 9, 42, '#ff5fc8', 1.1); card(94, 22, 8, 46, '#38e0ff', 1.05); card(-140, 13, 38, 15, '#ff2f7d', .95); card(138, 13, 30, 17, '#19e3ff', .85); card(176, 8, 10, 14, '#ffc070', .9); card(180, 24, 70, 2.6, '#fff0d8', 1.0, 0, false);
  return S;
}
// 街を写す。描く準備ができたあと、武器を描く前に一度呼ぶ（fighter.js の flush が、初めてのときに自分で呼ぶ）。stage=一緒に写す舞台の場面 at=写す場所
export function city(R, stage = null, at = [0, 1.15, 0]) {
  if (done && !stage) return; done = true; set ||= build(); const cam = new THREE.CubeCamera(.05, 120, rt), was = R.getRenderTarget(), bg = R.toneMapping, ac = R.autoClear; R.autoClear = true; if (stage) { stage.updateMatrixWorld(); stage.add(set); cam.position.set(...at); set.position.set(...at); } cam.updateMatrixWorld(); set.updateMatrixWorld(true); cam.update(R, stage || set); if (stage) { stage.remove(set); set.position.set(0, 0, 0); } R.setRenderTarget(was); R.toneMapping = bg; R.autoClear = ac;
}
