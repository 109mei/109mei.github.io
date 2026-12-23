// 全部の塗りで共有する値（光・霧・一枚絵・風）
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const shared = { uTime: { value: 0 }, uWind: { value: V(.0, 0, .05) }, uSun: { value: V(-.2, .35, -1).normalize() }, uKey: { value: V(-.34, .80, .52).normalize() }, uHaze: { value: new THREE.Color('#ff5fa0') }, uHaze2: { value: new THREE.Color('#38e0ff') }, uNight: { value: new THREE.Color(1, 1, 1) }, uFog: { value: new THREE.Vector4(.93, .84, .80, .02) }, uImp: { value: 0 }, uDim: { value: 0 }, uInk: { value: new THREE.Color(.055, .03, .07) }, uBg: { value: new THREE.Color(1, .98, .94) }, uBoil: { value: 0 }, uDep: { value: null }, uScr: { value: new THREE.Vector4(1, 1, 1, 0) }, uCam: { value: new THREE.Vector2(.1, 120) } };
