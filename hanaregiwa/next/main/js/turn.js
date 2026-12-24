// オンラインで、あとから来た方の端末に見せる形へ直す。計算は二人とも同じ並び（0=先の人 1=あとの人）で行い、
// あとの人の画面では、二人を入れ替えて通りを裏返す。だれの画面でも、自分が左に立つ
import { KEYS, K } from './keys.js?v=1224183457';
const N = KEYS.length, XZ = ['rx', 'rz', 'fLx', 'fLz', 'fRx', 'fRz'].map(k => K[k]), YAW = ['ry', 'fLw', 'fRw'].map(k => K[k]);
const sw = a => a && [a[1], a[0]], half = p => { const o = Float64Array.from(p); for (const j of XZ) o[j] = -p[j]; for (const j of YAW) o[j] += 180; return o; }, vec = v => Array.isArray(v) && v.length === 3 ? [-v[0], v[1], -v[2]] : v, who = i => i === 0 || i === 1 ? 1 - i : i;
export function turnState(st) { return { ...st, p: sw(st.p).map(half), life: sw(st.life), fall: sw(st.fall), w: sw(st.w), sp: sw(st.sp), og: sw(st.og), back: sw(st.back), room: sw(st.room), off: -(st.off || 0) }; } // flip（左右が入れ替わった印）は、二人を入れ替えて裏返すと同じ値のまま
export function turnClip(r) {
  const rec = r.rec && sw(r.rec).map(R => { const o = Float32Array.from(R); for (let m = 0; m < o.length; m += N) { for (const j of XZ) o[m + j] = -o[m + j]; for (const j of YAW) o[m + j] += 180; } return o; });
  return { ...r, rec, ev: r.ev.map(e => ({ ...e, who: who(e.who), v: vec(e.v), pos: vec(e.pos), ...(e.from ? { from: vec(e.from), to: vec(e.to), wall: -e.wall } : {}) })), win: who(r.win), dead: sw(r.dead), blow: sw(r.blow).map(b => b && { ...b, pos: vec(b.pos), vel: vec(b.vel) }), log: r.log.map(s => s.replace(/[01]$/, c => 1 - c)), near: sw(r.near).map(([d, t, p]) => [d, t, vec(p)]),
    room: sw(r.room), back: sw(r.back), off: -(r.off || 0), was: { ...r.was, room: sw(r.was.room) }, how: sw(r.how), gain: sw(r.gain), adv: sw(r.adv), ret: sw(r.ret), push: sw(r.push), pas: sw(r.pas), drain: sw(r.drain), leap: who(r.leap), fly: who(r.fly), splat: who(r.splat), swap: who(r.swap), ids: sw(r.ids), w: sw(r.w), sp: sw(r.sp), og: sw(r.og), m: sw(r.m), k: sw(r.k), out: sw(r.out), b: sw(r.b), life: sw(r.life), dmg: sw(r.dmg), lag: sw(r.lag), fall: sw(r.fall), free: sw(r.free), share: sw(r.share), arm: sw(r.arm), clr: sw(r.clr), up: sw(r.up), p: r.p && sw(r.p).map(half), last: r.last && sw(r.last).map(half), q: null, v: null };
}
