// 練習：決まりを一つずつ、やって覚える。相手は決まった手だけを出し、できたら次へ進む
// say・sub=言葉 it=相手の手 want=押してほしい札（光る） ok=できたか go=前の一合の続きから sp=必殺ゲージ pos=場所（0〜4）
import { SLOT } from './fight.js?v=12240420';
export const lessons = [
  { say: '相手が蹴りにくる。<b>斬る</b>。', sub: '二人は、同時に動く。', it: 'f', want: SLOT.k, ok: r => r.ids[0] === 'k', done: '<em>攻める手</em>は、蹴りより先に当たる。' },
  { say: '斬ってくる。<b>弾く</b>。', sub: '斬る・突く・必殺は、弾くか、かわすで防げる。', it: 'k', want: SLOT.h, ok: r => r.fall[1], done: '弾かれた相手は、<em>崩れる</em>。' },
  { say: '相手が<em>崩れた</em>。<b>斬る</b>。', sub: '崩れた相手には、必ず当たる。', it: '_', go: 1, want: SLOT.k, ok: r => r.dmg[1] >= 3, done: '<em>崩して、斬る</em>。' },
  { say: '相手は、弾こうと待っている。<b>崩す</b>。', sub: '弾く・かわすには、蹴りが当たる。', it: 'h', want: SLOT.f, ok: r => r.fall[1], done: '攻める＜守る＜<em>崩す</em>＜攻める。' },
  { say: '相手は、様子見。<b>下がる</b>。', sub: '当たらなければ、必殺ゲージが1つたまる。', it: 'h', want: SLOT.b, ok: r => r.ids[0] === 'b', done: 'ゲージは、<em>かわす</em>でもたまる。' },
  { say: 'ゲージを使って、<b>剛撃</b>。', sub: '斬られても、止まらない。', it: 'k', sp: 1, want: SLOT.g, ok: r => r.fly === 1, done: '<em>端まで</em>飛ばして、崩す。' },
];
// 決まった手だけを出す相手（ai.js の Foe と同じ形）
export const dummy = () => ({ move: '_', pick() { return this.move; }, new() { }, watch() { } });
