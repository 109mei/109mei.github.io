// 技ごとの専用の動きを組み立てる部品。acts_*.js が使う。画面のことは知らない（sin・cos は dm.js のものだけを使う）
//
// 向き：自分から見て +x=前  +y=上  +z=右手側。角度は度、長さは m、時間は秒
//   kx,ky,kz=鍔（右手のすぐ先）の場所。立った足もとが原点  kp=刃の上げ下げ（0=前 90=真上 180=後ろ -40=斜め下）
//   kt=その刃を右へ倒す角度  kw=刃を右へ向ける角度（-90=左 +90=右）  kr=刃の向きの回り（0=下向き 90=左向き＝右から左へ斬る -90=右向き＝左から右へ斬る）
//   hy=腰の高さ（立つ .845、低い .66、しゃがむ .52） hp・sp・np=腰・背・首の前かがみ（負なら反る） hw・sw・nw=右へひねる hr・sr・nr=右へ傾ける
//   gl=左手が柄を握る（1）・離す（0。そのとき lx,ly,lz が左手の場所） gr=右手が柄を握る・離す（qx,qy,qz） gs=長柄が前の手の中をすべる長さ
//   fl・fr=左足・右足 [前後, 左右, つま先の向き, かかとの上がり, 高さ]。書かなければ、着いたまま動かない
//   lx,ly,lz と lp,lw,lt,lr=左手の武器の場所と角度（二つ持ちだけ。gl:0 のとき。書き方は右の kx〜kr と同じ） ex=刃の伸び（m。光剣・蛇腹剣）
//   角度は360を超えて書いてよい（頭上で一周、風車のように回す）。次の動きへは、近い回りでつながる
//   x=体の芯が前へ出た長さ（相手までの足りない分は、走り込みとして自動で足される） y=体ごとの回転（360 で一回転） z=奥行き（手前が正）
//   e=その形までの行き方：hit=振り（腰→肩→手→刃の順に加速。当たる形に付ける。何度も斬る動きでは、その回数だけ付ける。1つめが、決まりの当たり） out=すぐ動いて、だんだん止まる in=だんだん速く
export const FEET = { fl: [-.36, -.10, -38, 16], fr: [.24, .09, 2, 0] }, FEETP = { fl: [-.40, -.08, -62, 8], fr: [.27, .07, -2, 0] };
export const REST = { hr: 0, sr: 0, nr: 0, hx: 0, hz: 0, hw: -14, gl: 1, kr: 0 }, RESTP = { hr: 0, sr: 0, nr: 0, hx: 0, hz: 0, hw: -42, sw: -8, nw: 44, gl: 1, kr: 0, kt: 0, gs: 0 };
/* ---- 形の見本 ---- どれも、腕の長さ・ひじ・手首に無理のない形。s=1 は右から、-1 は左から */
export const POSE = {
  guard: { ...REST, hy: .845, hp: 4, sp: 7, np: -8, nw: 0, sw: 9, kx: .41, ky: 1.07, kz: .01, kp: 33, kt: 3, kw: 0 },
  // 振りかぶり
  high: s => ({ ...REST, hw: -14 + 13 * s, hp: -3, sp: -10, np: 3, nw: -10 * s, hy: .885, kx: .10, ky: 1.73, kz: .07 * s, kp: 156, kt: 15 * s, kw: 0, sw: 20 * s }), // 肩の後ろまで担ぐ（斜めに斬り下ろす前）
  over: () => ({ ...REST, hw: -4, hp: -4, sp: -15, np: 6, hy: .915, kx: .06, ky: 1.84, kz: .05, kp: 170, kt: 10, kw: 0, sw: 16 }), // 頭の真上
  low: s => s > 0 ? { ...REST, hw: 10, hp: 12, sp: 16, np: -14, hy: .72, kx: .19, ky: .93, kz: .25, kp: -36, kt: 0, kw: 88, kr: 84, sw: 40, nw: -34 } : { ...REST, hw: -38, hp: 12, sp: 16, np: -14, hy: .72, kx: .26, ky: .92, kz: -.22, kp: -36, kt: 0, kw: -96, kr: -84, sw: -36, nw: 28 }, // 体の後ろ下（斬り上げる前）
  side: s => s > 0 ? { ...REST, hw: 12, hp: 3, sp: 3, np: -5, hy: .79, kx: .17, ky: 1.17, kz: .25, kp: 14, kt: 0, kw: 104, kr: 78, sw: 44, nw: -40 } : { ...REST, hw: -40, hp: 3, sp: 3, np: -5, hy: .79, kx: .27, ky: 1.13, kz: -.22, kp: 10, kt: 0, kw: -112, kr: -78, sw: -40, nw: 34 }, // 体の横うしろ（水平に払う前）
  draw: () => ({ ...REST, hw: 0, hp: 0, sp: 1, np: -6, hy: .79, kx: .30, ky: 1.06, kz: .10, kp: 6, kt: 0, kw: -3, kr: 34, sw: 26, nw: -18 }), // 腰に引く（突く前）
  // 当たる形
  down: s => ({ hw: -14 - 9 * s, nw: 7 * s, hp: 15, sp: 18, np: -18, hy: .765, sw: -10 * s, kx: .53, ky: 1.13, kz: 0, kp: 14, kt: 26 * s, kw: 0, kr: 0 }),
  rise: s => ({ hw: -14 - 10 * s, hp: 7, sp: 7, np: -8, hy: .80, sw: 0, nw: -3 * s, kx: .55, ky: 1.12, kz: .02, kp: 12, kt: 0, kw: -8 * s, kr: 100 * s }),
  flat: s => ({ hw: -14 - 10 * s, hp: 10, sp: 10, np: -9, hy: .755, sw: 2, nw: -4 * s, kx: .55, ky: 1.10, kz: .02, kp: 3, kt: 0, kw: -6 * s, kr: 81 * s }),
  stab: () => ({ hw: -24, hp: 16, sp: 12, np: -18, hy: .765, kx: .74, ky: 1.27, kz: .02, kp: 3, kt: 0, kw: 0, kr: 40, sw: -12, nw: 7 }), // 両手で突ききる
  stab1: () => ({ hw: -24, hp: 16, sp: 12, np: -18, hy: .765, kx: .84, ky: 1.27, kz: .02, kp: 3, kt: 0, kw: 0, kr: 40, sw: -30, nw: 22, gl: 0, lx: -.12, ly: 1.06, lz: -.32 }), // 片手を伸ばして突ききる
  // 振り抜き
  downOut: s => ({ hw: -14 - 20 * s, hp: 20, sp: 26, hy: .725, sw: -25 * s, kx: .37, ky: .80, kz: -.17 * s, kp: -60, kt: 44 * s }),
  riseOut: s => ({ hw: -14 - 24 * s, hp: 0, sp: -4, np: 2, hy: .86, sw: -35 * s, nw: 23 * s, kx: .38, ky: 1.46, kz: -.21 * s, kp: 40, kw: -88 * s, kr: 90 * s }),
  flatOut: s => ({ hw: -14 - 30 * s, hy: .735, sw: -44 * s, nw: 32 * s, kx: .33, ky: 1.06, kz: -.28 * s, kp: -3, kw: -112 * s, kr: 78 * s }),
};
// 長柄の見本。右手・右足が前の形で書く（持ち手の左右は、fight.js が自動で裏返す）。s=1 右から
export const POLE = {
  guard: { ...RESTP, hy: .83, hp: 2, sp: 5, np: -6, kx: .37, ky: 1.03, kz: -.15, kp: 11, kw: 5 },
  high: s => ({ ...RESTP, hw: -18, sw: 0, nw: 18, hy: .885, hp: -2, sp: -8, np: 0, kx: .14, ky: 1.58, kz: -.08, kp: 132, kt: 9 * s, kw: 0, gs: .10 }),
  over: () => ({ ...RESTP, hw: -20, sw: 0, nw: 20, hy: .86, hp: 1, sp: 0, np: -3, kx: .04, ky: 1.67, kz: .02, kp: 146, kt: 6, kw: 0 }),
  up: () => ({ ...RESTP, hw: -34, hy: .845, hp: 2, sp: 3, np: -4, kx: .26, ky: 1.36, kz: -.04, kp: 74, kt: 8, kw: 0 }), // 柄を立てる
  low: () => ({ ...RESTP, hy: .80, hp: 6, sp: 9, np: -11, kx: .43, ky: .89, kz: -.17, kp: -13, kw: 5 }),
  down: s => ({ hp: 12, sp: 15, np: -15, hy: .77, hw: -42, sw: -4, nw: 40, kx: .55, ky: 1.12, kz: -.16, kp: 3, kt: 10 * s, kw: 5, gs: -.04 }),
  downOut: s => ({ hp: 18, sp: 21, hy: .73, kx: .46, ky: .84, kp: -26, kt: 16 * s }),
};
/* ---- 組み立て ---- */
// 斬る：w=振りかぶりの形 h=当たる形 o=振り抜きの形 end=収めの形。tw=振りかぶるまでの秒 ts=振りの秒 x=踏み込み arc=手の通る弧のふくらみ
//   feet=[振りかぶりの足, 当たる足, 収めの足]（{fl,fr}） add=途中に足す形 [{t,…}]。返り値に、flat・rise・heavy・hop・more などを足して使う
export function cut(o) {
  const tw = o.tw ?? .30, ts = o.ts ?? .15, th = tw + ts, x = o.x ?? .30, F = o.feet || [{ fl: [-.32, -.11, -30, 16], fr: [.24, .09, 2, 0, .05] }, { fr: [.36, .09, 2, 0], fl: [-.46, -.11, -34, 34] }, FEET];
  return { kind: 'cut', s: o.s ?? 1, hit: th, tw, keys: [...(o.pre || []), { t: tw, x: x * .20, ...o.w, ...F[0] }, { t: th, e: 'hit', arc: o.arc || [.12, .08, .04 * (o.s ?? 1)], x, ...o.h, ...F[1] }, { t: th + .10, e: 'out', ...o.o }, { t: th + .24, ...(o.hold || {}) }, { t: th + .56, x: x + .02, ...(o.end || POSE.guard), ...F[2] }], ev: [[tw + .02, 'swing', o.v ?? 1], [th - .01, 'step', 1], ...(o.ev || [])] };
}
// 突く
export function stab(o = {}) { const th = o.th ?? .42, x = o.x ?? .40; return { kind: 'thrust', s: 0, hit: th, tw: th - .13, keys: [...(o.pre || []), { t: th - .14, x: x * .42, ...(o.w || POSE.draw()), fl: [-.34, -.11, -34, 8], fr: [.22, .09, 2, 0], ...o.f0 }, { t: th, e: 'hit', x, ...(o.h || POSE.stab()), fr: [.42, .08, 2, 0], fl: [-.50, -.10, -34, 44], ...o.f1 }, { t: th + .07, e: 'out', x: x + .03, ...(o.o || {}) }, { t: th + .20, kx: .56, ky: 1.20, kp: 10 }, { t: th + .50, x: x - .10, ...(o.end || POSE.guard), ...FEET }], ev: [[th - .12, 'swing', .9, 't'], [th - .01, 'step', 1], ...(o.ev || [])] }; }
// 体当たり・頭突き・ひざ・手のひらなど（kind:'body'）。part=体の芯から、当てる所までの長さ
export const ram = (o, keys) => ({ kind: 'body', part: o.part ?? .30, s: 1, hit: o.th ?? .46, tw: (o.th ?? .46) - .16, keys, ev: [[.05, 'cloth'], [(o.th ?? .46) - .12, 'swing', .8], [(o.th ?? .46) - .02, 'step', 1], ...(o.ev || [])] });
// 体ごと回る：keys に、t0 から t1 までの回転 turns（1=右回りに一回転）を足す。跳ばないときは、足も一緒に運ぶ
export function spin(m, turns, t0, t1, o = {}) {
  const Y = 360 * turns, n = Math.max(2, Math.ceil(Math.abs(turns) * 4)), at = t => Y * Math.min(1, Math.max(0, (t - t0) / (t1 - t0))), K = m.keys.map(k => ({ ...k, y: at(k.t) }));
  for (let i = 1; i < n; i++) { const t = t0 + (t1 - t0) * i / n; if (K.some(k => Math.abs(k.t - t) < .035)) continue; const j = K.findIndex(k => k.t > t); if (j > 0 && K[j].e === 'hit' && !o.over) continue; K.splice(j < 0 ? K.length : j, 0, { t, y: at(t), ...(i % 2 ? { fr: [.20, .10, 0, 0, o.air ? .12 : .03], fl: [-.18, -.12, -20, 20, o.air ? .16 : 0] } : { fl: [-.22, -.12, -20, 12, o.air ? .14 : .03], fr: [.20, .10, 0, 0, o.air ? .10 : 0] }) }); }
  return { ...m, keys: K };
}
export const leap = (m, t0, t1, h) => ({ ...m, hop: [t0, t1, h], ev: [...m.ev] }); // 跳ぶ：t0 で踏み切り、t1 で着地。h=高さ
// 二つの武器を、左右対称に振る：右の形から左の形を作る（右の武器は、いつも 10.5cm 右へ開いて持っている）。o=左だけ変える所
export const twin = (k, o) => { const { kw = 0, kt = 0, kr = 0 } = k; return { ...k, kw, kt, kr, gl: 0, lx: k.kx, ly: k.ky, lz: -(k.kz + .105), lp: k.kp, lw: -kw, lt: -kt, lr: -kr, ...(k.arc ? { arc2: [k.arc[0], k.arc[1], -k.arc[2]] } : {}), ...o }; };
export const add = (m, o) => ({ ...m, ...o, ev: [...m.ev, ...(o.ev || [])] });
/* ---- 刃を使わない技の基本形 ---- */
const HASSO = { ...REST, hy: .85, hp: 3, sp: 4, np: -6, nw: -8, sw: 16, kx: .205, ky: 1.46, kz: .165, kp: 100, kt: 14, kw: 0 }; // 武器を立てて、体のわきへ引いた形
export function kick(pole) { // 前蹴り：武器を引き、前の足で踏み込んで、後ろの足で胸のあたりを蹴る
  const hold = pole ? POLE.up() : HASSO, th = .50, w = pole ? -8 : 0;
  return { kind: 'kick', s: 1, hit: th, tw: .30, ev: [[.05, 'cloth'], [.25, 'step', .8], [.36, 'swing', .8]], keys: [
    { t: .13, ...hold, x: .04, hy: .78, hp: 10, sp: 10, np: -14 }, { t: .27, x: .40, hy: .80, hp: 5, sp: 7, np: -8, fr: [.24, .06, 8, 0] },
    { t: .38, x: .62, hy: .86, hp: -8, sp: 4, np: 0, hw: hold.hw + 8, fl: [.26, -.05, -6, 26, .50] }, { t: th, e: 'hit', x: .80, hy: .875, hp: -24, sp: -5, np: 12, hw: hold.hw + 20 + w, fl: [.80, -.01, 0, -66, .86] },
    { t: th + .09, e: 'out', x: .84, hp: -20, fl: [.76, -.02, -2, -52, .80] }, { t: th + .24, x: .80, hy: .84, hp: 2, sp: 8, np: -8, hw: hold.hw, fl: [.20, -.07, -20, 14, .30] }, { t: th + .40, x: .74, hy: .82, hp: 6, sp: 9, fl: [-.30, -.10, pole ? -58 : -38, 14] }] };
}
export function clutch() { // つかむ：武器を後ろに引き、左手を伸ばして、襟元をつかむ。このあとの投げは、fight.js が二人ぶん作る
  const th = .46; return { kind: 'grab', s: 1, hit: th, tw: .26, ev: [[.05, 'cloth'], [.24, 'step', .9]], keys: [
    { t: .14, x: .02, hy: .79, hp: 8, sp: 8, np: -10, hw: -20, sw: -6, kx: .26, ky: 1.00, kz: .28, kp: -20, kt: 0, kw: 30, kr: 0, gl: 0, lx: .20, ly: 1.12, lz: -.24 }, { t: .30, x: .36, hy: .79, hp: 10, sp: 10, np: -14, hw: -30, sw: -14, lx: .42, ly: 1.30, lz: -.16, fr: [.30, .08, 4, 0] },
    { t: th, e: 'hit', x: .66, hy: .80, hp: 14, sp: 12, np: -18, hw: -44, sw: -26, nw: 26, lx: .60, ly: 1.36, lz: -.06, fl: [-.40, -.12, -40, 30] }, { t: th + .12, e: 'out', x: .68, hp: 8, sp: 6, lx: .46, ly: 1.34, lz: -.10 }, { t: th + .34, x: .62, hy: .84, hp: 4, sp: 7, np: -8, hw: -14, sw: 9, nw: 0, lx: .30, ly: 1.06, lz: -.16 }] };
}
export function toss() { // 投げる：体をひねって左手を引き、投げ放つ。toss=手を離れる時刻
  const a = .30, th = a + .12; return { kind: 'thrust', toss: a, s: 1, hit: th, tw: .16, ev: [[.05, 'cloth'], [a - .03, 'step', .6]], keys: [
    { t: .09, x: -.02, hy: .80, hp: 4, sp: 2, np: -4, hw: -16, sw: -20, nw: 26, kx: .30, ky: 1.00, kz: .20, kp: 40, kt: 26, kw: 10, kr: 0, gl: 0, lx: .02, ly: 1.44, lz: -.34 }, { t: a - .055, x: .02, hy: .79, hp: -4, sp: -6, np: 2, hw: -24, sw: -34, nw: 44, gl: 0, lx: -.16, ly: 1.60, lz: -.30 },
    { t: a, e: 'hit', x: .16, hy: .78, hp: 14, sp: 14, np: -18, hw: 14, sw: 26, nw: -26, gl: 0, lx: .60, ly: 1.40, lz: -.10, fr: [.42, .08, 4, 0], fl: [-.34, -.10, -34, 26] }, { t: a + .10, e: 'out', x: .18, hp: 18, sp: 18, np: -22, hw: 22, sw: 34, nw: -36, gl: 0, lx: .56, ly: 1.10, lz: .12 }, { t: a + .34, x: .12, hy: .80, hp: 8, sp: 9, np: -10, hw: 4, sw: 10, nw: -8, gl: .4, lx: .34, ly: 1.02, lz: .02 }] };
}
