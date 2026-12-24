// 全部の塗りで共有する値（光・霧・一枚絵・風・二人の奥行きの絵）。どれも TSL の値で、.value を書きかえると、その値を使う塗り全部に効く
import * as THREE from 'three';
import { uniform, texture, renderGroup } from 'three/tsl';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), U = (v, t) => uniform(v, t).setGroup(renderGroup); // renderGroup＝一回の描画に一度だけ送る
// 二人の奥行きだけを先に描いておく絵。縁の光と落ち影を、画面の上で同じ幅にするため
export const near = () => { const d = new THREE.DepthTexture(4, 4); d.minFilter = d.magFilter = THREE.NearestFilter; return new THREE.RenderTarget(4, 4, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); };
export const dep = near();
export const gpu = { on: false }; // WebGPU で動いているか（計算シェーダーが使えるか）。main.js が、描く準備のあとに決める
export const shared = { uTime: U(0), uWind: U(V(0, 0, .05)), uSun: U(V(-.2, .35, -1).normalize()), uKey: U(V(-.34, .80, .52).normalize()), uHaze: U(new THREE.Color('#ff5fa0')), uHaze2: U(new THREE.Color('#38e0ff')), uNight: U(new THREE.Color(1, 1, 1)), uFog: U(new THREE.Vector4(.93, .84, .80, .02)), uImp: U(0), uDim: U(0), uInk: U(new THREE.Color(.055, .03, .07)), uBg: U(new THREE.Color(1, .98, .94)), uBoil: U(0), uScr: U(new THREE.Vector4(1, 1, 1, 0)), uCam: U(new THREE.Vector2(.1, 120)), uDep: texture(dep.depthTexture), uBlast: U(new THREE.Vector4(.5, .5, 0, 0)) }; // uBlast=強い一撃のぶれ：xy=打点の画面の場所（左上が 0、右下が 1） z=外へのぶれの強さ（0＝計算を飛ばす。1 で強い） w=色のずれ（0〜1）。post.js が受ける
