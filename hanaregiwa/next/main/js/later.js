// 移し替えの途中だけの代わり：まだ TSL に直していない塗りを、ひとまず一色で出す（舞台・効果・割り込みの絵の担当の版が来たら消す）
import * as THREE from 'three';
import { vec4, vec3 } from 'three/tsl';
import { mat } from './tsl.js?v=1224183858';
export const later = (o = {}) => { const m = mat({ frag: vec4(vec3(.10, .07, .20), o.transparent ? .0 : 1), transparent: !!o.transparent, side: o.side ?? THREE.FrontSide, depthWrite: o.depthWrite ?? true, depthTest: o.depthTest ?? true }); m.uniforms = o.uniforms || {}; m.defines = o.defines || {}; return m; };
