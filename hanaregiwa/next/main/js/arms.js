// 武器の諸元。長さは m、重さは kg。原点は鍔（長柄は前の手のすぐ上）で、刃先の向きを正とする
// tight=ふところでの遅れ [いちばん詰まったときの秒, 遅れ始める間合い, そこから詰まりきるまで]。長い武器ほど、近いと振りにくい
// R・L=手を置く場所 m=重さ com=重心 I=重心まわりの回りにくさ grd=弾き返しやすさ（長い柄は受け止めるのは得意だが、弾き返すには取り回しが利かない）
// 武器ごとの違い：cost=振るだけで、自分の体勢がどれだけ崩れるか（g=剛撃は、だれでも三つ） push=押したとき（ki=削る体勢 far=下がらせる長さ lead=先手）dodge=かわし方（in=斜め前へ入る up=担ぐ back=斜め後ろへ引く round=回り込む）verb=この武器だけの手の名 hook=払いで、刀を引っ掛ける deep=この武器だけの深さ
// 重さと持ち方から、振りの速さ・当たり負けのしにくさ・立て直しの早さが決まる（数字を直に書かない）
import { p2_, pow_ } from './dm.js?v=1224224332';
const ARM = 3.2, { abs, sqrt } = Math; // 腕二本ぶんの、手先で感じる重さ
const make = o => {
  const yh = (o.R + o.L) / 2, h = abs(o.R - o.L) / 2, M = o.m + ARM, c = (o.m * o.com + ARM * yh) / M, I = o.I + o.m * p2_(o.com - c) + ARM * (p2_(yh - c) + h * h * .6) + .02; // 腕と武器をひとつの棒とみなしたときの、重さ・重心・回りにくさ
  const tq = 22 * (o.might || 1) * pow_(h / .0735, o.pole ? .95 : .92); // 両手の間が広いほど、ひねる力は強い
  return { lo: o.pole ? Math.min(o.R, o.L) + .06 : 0, edge: o.pole ? o.len - o.blade : .24, blade: o.len, ...o, M, c, Ic: I, tq, wr: sqrt(tq * 1.25 / I), we: sqrt(900 / M) };
};
const A = { kata: make({ name: '打刀', skill: 'kaeshi', len: .715, butt: -.262, R: -.058, L: -.205, m: 1.15, com: .10, I: .060, dodge: 'in',
    cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  // 忍者刀：短く軽い。突くかわりに、投げナイフを飛ばす（toss）
  shinobi: make({ name: '忍者刀', skill: 'kaeshi', toss: true, len: .56, butt: -.225, R: -.056, L: -.174, m: .80, com: .08, I: .034, dodge: 'in',
    cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  // 双剣：反りのある短い刃を、両手に一本ずつ。左の刃は、右の刃を追いかける（動きは fighter.js の second）
  soken: make({ name: '双剣', skill: 'kaeshi', dual: true, len: .60, tipx: .030, butt: -.142, R: -.056, L: -.190, m: .95, com: .09, I: .044, dodge: 'in',
    cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  odachi: make({ name: '大太刀', skill: 'otoshi', len: 1.32, tipx: -.052, butt: -.355, tight: [.10, 1.62, .40], R: -.060, L: -.290, m: 1.95, com: .17, I: .165, might: 1.58, dodge: 'up',
    cost: { g: 3, u: 1, m: 1, j: 1, h: 1, s: 1 }, push: { ki: 3, far: .9, lead: .18 }, verb: { u: '薙ぐ', m: '薙ぐ', o: '押し潰す' } }),
  // 長柄。左手と左足が前（mir）。刃（blade）より手前は木の柄なので斬れないが、両手の間でも刀を受けられる（lo）
  yari: make({ name: '槍', skill: 'nidan', pole: true, mir: true, len: 1.35, tight: [.16, 1.90, .50], butt: -.80, L: -.06, R: -.58, blade: .28, m: 1.75, com: .26, I: .62, might: 1.64, grd: .58, dodge: 'back', hook: true, deep: { t: 2 },
    cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 1, far: 1.5, lead: .18 }, verb: { u: '掛ける', m: '掛ける', j: '突き下ろす', o: '突き放す' } }),
  nagi: make({ name: '薙刀', skill: 'suso', pole: true, mir: true, back: true, len: 1.25, tipx: -.079, tight: [.07, 1.80, .50], butt: -.85, L: -.06, R: -.56, blade: .46, m: 1.95, com: .26, I: .72, might: 2.18, grd: .62, dodge: 'round',
    cost: { g: 3, j: 1, h: 1 }, push: { ki: 2, far: .7, lead: .22, butt: .74 }, verb: { o: '石突' } }) };
/* ---- 足した12種 ---- one=片手で持つ（左手は空いている） fam=動きの仲間：kata（両手の剣）heavy（大物）pole（長柄）dual（両手に一つずつ）one（片手） punch=こぶしで握る：にぎる棒が刃の向きと直角で、手に固定される（fighter.js） */
Object.assign(A, {
  rapier: make({ name: 'レイピア', fam: 'one', one: true, skill: 'kaeshi', len: .92, butt: -.128, R: -.052, L: -.105, m: .85, com: .06, I: .055, dodge: 'in', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  sabre: make({ name: 'サーベル', fam: 'one', one: true, skill: 'kaeshi', len: .76, tipx: -.068, butt: -.125, R: -.055, L: -.108, m: .95, com: .10, I: .055, dodge: 'in', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  axe: make({ name: '大斧', fam: 'heavy', skill: 'otoshi', len: .72, tipx: .06, butt: -.420, tight: [.10, 1.62, .40], R: -.060, L: -.340, m: 2.40, com: .34, I: .190, might: 1.70, dodge: 'up', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  scythe: make({ name: '大鎌', fam: 'pole', skill: 'suso', pole: true, mir: true, back: true, len: 1.10, tipx: .56, tight: [.07, 1.80, .50], butt: -.85, L: -.06, R: -.56, blade: .30, m: 2.10, com: .34, I: .76, might: 2.18, grd: .62, dodge: 'round', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  halberd: make({ name: 'ハルバード', fam: 'pole', skill: 'nidan', pole: true, mir: true, len: 1.32, tight: [.12, 1.85, .50], butt: -.80, L: -.06, R: -.57, blade: .42, m: 2.05, com: .32, I: .70, might: 1.95, grd: .60, dodge: 'back', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  whip: make({ name: '蛇腹剣', fam: 'one', one: true, skill: 'kaeshi', len: .80, butt: -.150, R: -.058, L: -.118, m: 1.05, com: .12, I: .070, dodge: 'in', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  dagger: make({ name: 'ダガー', fam: 'one', one: true, skill: 'kaeshi', len: .33, butt: -.105, R: -.050, L: -.095, m: .42, com: .03, I: .012, dodge: 'in', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  claw: make({ name: 'クロー', fam: 'dual', dual: true, punch: true, skill: 'kaeshi', len: .36, butt: -.050, R: -.030, L: -.130, m: .55, com: .06, I: .018, dodge: 'in', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  hatchet: make({ name: '双斧', fam: 'dual', dual: true, skill: 'kaeshi', len: .44, tipx: .05, butt: -.190, R: -.056, L: -.150, m: 1.10, com: .20, I: .060, dodge: 'in', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  chakram: make({ name: 'チャクラム', fam: 'dual', dual: true, punch: true, toss: true, skill: 'kaeshi', len: .37, butt: -.020, R: 0, L: -.10, m: .60, com: .17, I: .020, dodge: 'in', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  cleaver: make({ name: '大鉈', fam: 'heavy', skill: 'otoshi', len: .70, tipx: .05, butt: -.270, R: -.060, L: -.205, m: 2.20, com: .26, I: .140, might: 1.50, dodge: 'up', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
  beam: make({ name: '光剣', fam: 'kata', skill: 'kaeshi', len: .88, butt: -.215, R: -.058, L: -.158, m: .62, com: .0, I: .030, dodge: 'in', cost: { g: 3, j: 1, h: 1, s: 1 }, push: { ki: 2, far: 1, lead: .18 } }),
});
for (const k of ['kata', 'shinobi']) A[k].fam = 'kata'; A.odachi.fam = 'heavy'; A.yari.fam = A.nagi.fam = 'pole'; A.soken.fam = 'dual';
for (const k in A) { const a = A[k], b = A.kata; a.id = k; a.ex = a.len - b.len; a.slow = sqrt((a.Ic / a.tq) / (b.Ic / b.tq)); a.bs = sqrt(a.M / b.M); } // 振りにかかる時間（打刀を 1 とする）
// 振ったときの重さの感じ（0〜1）。出だしの遅さ・止まりにくさ・体が引っぱられる大きさを、これで決める（duel.js の flow、force.js）。見た目の大きさにも合わせてある
const HV = { dagger: 0, claw: .02, rapier: .04, chakram: .06, beam: .05, shinobi: .08, soken: .10, sabre: .14, whip: .18, kata: .24, hatchet: .38, yari: .48, nagi: .62, halberd: .78, scythe: .80, cleaver: .86, odachi: .92, axe: 1 }; for (const k in A) A[k].hv = HV[k] ?? .25;
export const ARMS = A;
