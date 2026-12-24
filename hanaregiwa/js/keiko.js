// 練習：決まりを一つずつ、やって覚える。相手は決まった手だけを出し、できたら次へ進む。技は人ごとに違うので、その人の技から、教えるのに合うものを選ぶ
// say・sub=言葉 it=相手の手 want=押してほしい札（光る） ok=できたか go=前の一合の続きから sp=必殺ゲージ at=場所（room=背中の空き d=間）
import { SLOT, ORDER, MOVES, RULE, start, judge, why, lifeOf } from './fight.js?v=12250159';
export function course(w) {
  const M = MOVES[w[0]], F = MOVES[w[1]], find = (L, f) => L.find(k => f(M[k])), at = { room: [RULE.cells / 2 - 1, RULE.cells / 2], d: 1 }, st = (o = {}) => ({ ...start(w, [3, 3], at), ...o }), wins = (m, it) => judge(st(), [m, it]).how[0] === 'hit', name = k => `<b>${M[k].n}</b>`;
  const hit = find(['k', 't', 'f'], m => /[LH]/.test(m.ty)) || 'k', grab = find(['f', 't', 'k'], m => m.ty === 'N') || 'f', big = ['k', 't', 'f', 'g'].find(k => /[HDJ]/.test(F[k].ty)) || 'k', hold = ['f', 't', 'k'].find(k => F[k].ty === 'N') || 'f', chase = ['t', 'k', 'f'].find(k => wins(k, 'b')), tec = find(['g', 's'], m => m.c && /[LHDSNJ]/.test(m.ty)), back = ['k', 't'].find(k => judge(st(), ['b', k]).how[0] === 'away');
  const L = [
    { say: `相手が、崩しにくる。${name(hit)}。`, sub: '二人は、同時に動く。', it: hold, want: SLOT[hit], ok: r => r.dmg[1] > 0 && r.ids[0] !== 'z', done: '崩しは、攻撃を当てれば<em>止まる</em>。' },
    { say: '相手が、強攻撃を出す。<b>弾く</b>。', sub: '攻撃は、弾くか、かわすで防げる。', it: big, want: SLOT.h, ok: r => r.fall[1], done: '弾かれた相手は、<em>崩れる</em>。' },
    { say: `相手が<em>崩れた</em>。${name(hit)}。`, sub: '崩れた相手には、必ず当たる。', it: '_', go: 1, want: SLOT[hit], ok: r => r.dmg[1] >= 2, done: '<em>崩してから、大きく当てる</em>。' },
    { say: `相手は、弾こうと待っている。${name(grab)}。`, sub: '崩しは、弾いたり、かわしたりできない。', it: 'h', want: SLOT[grab], ok: r => r.how[0] === 'hit' && r.ids[0] === grab, done: '守ってばかりの相手には、<em>崩し</em>。' },
  ];
  if (back) L.push({ say: '相手が攻めてくる。<b>下がる</b>。', sub: '届かなければ、相手は空振りする。', it: back, at, want: SLOT.b, ok: r => r.ids[0] === 'b', done: '空振りさせると、<em>必殺ゲージ</em>がたまる。' });
  if (chase) L.push({ say: `相手が下がる。${name(chase)}。`, sub: '逃げる相手に、追いつける。', it: 'b', at, want: SLOT[chase], ok: r => r.how[0] === 'hit', done: '下がる相手には、<em>遠くまで届く技</em>。' });
  if (tec) L.push({ say: `ゲージを使って、${name(tec)}。`, sub: '札を長押しすると、届く所と刃の通り道が見える。', it: '_', at, sp: 1, want: SLOT[tec], ok: r => r.ids[0] === tec, done: '必殺技は、<em>全員ちがう</em>。' });
  // 立つ所：お手本どおりに押せば必ずできる間合いを、決まりに当てて選ぶ（書いていない段が遠い間合いから始まり、技が届かず先へ進めなかった）
  const can = (l, p) => { const s = { ...start(w, [l.sp || 0, 0], p), life: w.map(lifeOf) }, m = ORDER[l.want]; return !why(s, 0, m) && l.ok(judge(s, [m, l.it])); };
  for (const l of L) if (!l.go && !l.at) l.at = [1, 0, 2, 3].map(d => ({ room: [RULE.cells / 2 - (d >> 1) - (d & 1), RULE.cells / 2 - (d >> 1)], d })).find(p => can(l, p)) || at;
  return L;
}
// 決まった手だけを出す相手（ai.js の Foe と同じ形）
export const dummy = () => ({ move: '_', pick() { return this.move; }, new() { }, watch() { } });
