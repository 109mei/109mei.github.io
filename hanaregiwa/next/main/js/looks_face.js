// 顔と髪の塗りの、人ごとの違い（形は build/style.py）。書かなければ、ふつうの値。長さは頭の座標（m）、色は明るさのまま（リニア）の三つ組か '#…'
import * as THREE from 'three';
const lin = c => typeof c === 'string' ? new THREE.Color(c).toArray() : c, hsl = (c, f) => { const o = new THREE.Color(...lin(c)), h = {}; o.getHSL(h, THREE.SRGBColorSpace); f(h); return new THREE.Color().setHSL((h.h + 1) % 1, Math.min(1, Math.max(0, h.s)), Math.min(1, Math.max(0, h.l)), THREE.SRGBColorSpace).toArray(); };
/* eye：z まんなか y 高さ w 半分の幅 up 上の高さ lo 下の高さ slope 目じりの上がり（＋つり目 −たれ目） ku/kl 山の位置 pu/pl 丸み（大きいほど四角い）
        lash まつげの太さ thin 目頭側の細さ fat 太くなりきる所 wing はねの長さ flick はねの向き curl そり low/lowIn/lowA 下まぶたの線 crease 二重 spike 毛先のとげ[[位置,長さ,太さ,向きz,向きy]]
   iris：z y 場所 rx ry 大きさ deep 奥行き rays 筋の数 pupil 瞳の形 hl 光の大きさ half 下半分の色 */
const E0 = { z: .0362, y: 1.5735, w: .0222, up: .0160, lo: .0098, slope: .0012, ku: .02, kl: .18, pu: 2.3, pl: 2.1, lash: .0030, thin: .42, fat: .35, wing: .24, flick: .0040, curl: 0, low: .00075, lowIn: .10, lowA: .8, crease: .0062, spike: [], white: '#fbfaff', whiteS: '#b9b4dc' };
const I0 = { z: .0342, y: -.0002, rx: .0106, ry: .0148, deep: .0042, rays: 9, pupil: 'round', hl: .0029, half: null }, B0 = { y: 1.6030, z0: .0150, z1: .0580, slope: .0050, arch: .0030, th: .0022, round: .18, cut: .3, split: 0 }, M0 = { y: 1.5262, w: .0128, corner: .0010, skew: 0, wave: 0, turn: .0016, th: .00115, big: .0130, jaw: 2.2, lip: null, fang: 0 }, H0 = { ring: .105, shift: .02, gloss: .92, dim: .30, cells: 2.2, edge: .05, fine: 4, tip: null, tip0: .55, line: [.80, .70, .82] };
// 男の人の下じき：目はやや細く、まつげはひかえめ、まゆは太い
const MAN = { eye: { up: .0138, lo: .0078, w: .0220, slope: .0024, pu: 2.1, lash: .0029, thin: .55, wing: .13, flick: .0045, crease: .0056, low: .0007, lowIn: .3, lowA: .7 }, iris: { rx: .0100, ry: .0138, hl: .0026 }, brow: { th: .0030, y: 1.5985, slope: .0060, arch: .0016, round: .10, cut: .8 }, mouth: { w: .0128, corner: .0004, th: .00115, big: .0135 }, nose: { w: .0027 } };
const man = (o = {}) => { const r = { ...o }; for (const k in MAN) r[k] = { ...MAN[k], ...o[k] }; return r; };
export const FACE = {
  kuro: man({ eye: { up: .0130, lo: .0070, slope: .0038, pu: 1.95, w: .0224, lash: .0031, wing: .18, flick: .0060 }, iris: { rx: .0099, ry: .0140 }, brow: { th: .0027, y: 1.5975, slope: .0092, arch: .0008, z0: .0142, z1: .0590, c: '#11132a' }, mouth: { w: .0118, corner: -.0002 }, hair: { ring: .095, cells: 2.0, line: [.62, .62, .80], dim: .42 } }),
  rosa: { eye: { z: .0366, up: .0188, lo: .0113, w: .0238, slope: .0014, pu: 2.35, lash: .0036, wing: .26, flick: .0050, curl: .012, crease: .0062, spike: [[.74, .0078, .0017, .62, .78], [1.02, .0080, .0016, .95, .60]] }, iris: { z: .0344, rx: .0121, ry: .0175, hl: .0034, pupil: 'petal' }, brow: { th: .0021, slope: .0034, arch: .0034, y: 1.6070, c: '#a14f78' }, mouth: { w: .0128, corner: .0016 }, blush: [.30, '#ff6f7c', .55], hair: { ring: .115, tip: '#ff9cc4', shd: '#c98fd0' } },
};
/* 人ごとの数をそろえる。look=looks.js の一人ぶん（髪の色から、深い影・透ける色を作る） */
export function faceOf(id, look, mk = [M0.y, 1.5432]) { // mk=造形の、口と鼻先の高さ
  const f = FACE[id.replace('2', '')] || {}, g = { ...f, ...(FACE[id] || {}) }, h = { ...H0, ...g.hair }, hair = look.pal[4], sh = h.shd || look.shd[4], dark = (c => c[0] * .3 + c[1] * .59 + c[2] * .11)(lin(hair)) < .10;
  if (h.shd) { look = { ...look, shd: look.shd.map((c, i) => i === 4 ? h.shd : c) }; }
  const o = { shd: h.shd && lin(h.shd), eye: { ...E0, ...g.eye }, iris: { ...I0, ...g.iris }, brow: { ...B0, ...g.brow }, mouth: { ...M0, y: mk[0], ...g.mouth }, nose: { y: mk[1], w: .0024, h: .00075, ...g.nose }, blush: g.blush && [g.blush[0], lin(g.blush[1]), g.blush[2]], freckle: g.freckle, mole: g.mole, scar: g.scar, paint: g.paint?.map(p => [...p.slice(0, 5), lin(p[5])]), sway: g.sway ?? 1 };
  if (o.brow.c) o.brow.c = lin(o.brow.c); o.eye.white = lin(o.eye.white); o.eye.whiteS = lin(o.eye.whiteS); if (o.iris.half) o.iris.half = lin(o.iris.half); if (o.mouth.lip) o.mouth.lip = lin(o.mouth.lip);
  o.hair = { ...h, deep: h.deep ? lin(h.deep) : hsl(sh, q => { q.l *= dark ? .62 : .80; q.s = Math.min(1, q.s * 1.12 + .03); q.h -= dark ? 0 : .012; }), thin: h.thin ? lin(h.thin) : hsl(hair, q => { q.l += dark ? .13 : (1 - q.l) * .45; q.s = Math.min(1, q.s * 1.10 + (dark ? .10 : .03)); }), tip: h.tip ? lin(h.tip) : null, tipS: h.tip ? (h.tipS || [.62, .48, .72]) : null, dark };
  return o;
}
