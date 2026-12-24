// 練習：決まりを一つずつ、やって覚える。相手は決まった手だけを出し、できたら次へ進む
// say・sub=言葉 it=相手の手 want=押してほしい札（光る） ok=できたか go=前の一合の続きから sp=必殺ゲージ at=場所（room=背中の空き d=間）
import { SLOT } from './fight.js?v=1224174809';
export const lessons = [
  { say: '相手が崩しにくる。<b>斬る</b>。', sub: '二人は、同時に動く。', it: 'f', want: SLOT.k, ok: r => r.dmg[1] > 0 && r.ids[0] === 'k', done: '<em>斬る</em>は、突くと崩すに勝つ。' },
  { say: '斬ってくる。<b>弾く</b>。', sub: '刃は、弾くか、かわすで防げる。', it: 'k', want: SLOT.h, ok: r => r.fall[1], done: '弾かれた相手は、<em>崩れる</em>。' },
  { say: '相手が<em>崩れた</em>。<b>斬る</b>。', sub: '崩れた相手には、必ず当たる。', it: '_', go: 1, want: SLOT.k, ok: r => r.dmg[1] >= 2, done: '<em>崩して、斬る</em>。' },
  { say: '相手は、弾こうと待っている。<b>崩す</b>。', sub: '崩すは、弾く・かわすに勝つ。', it: 'h', want: SLOT.f, ok: r => r.ids[0] === 'f' && (r.fall[1] || r.dmg[1] || r.back[1]), done: '守ってばかりの相手には、<em>崩す</em>。' },
  { say: '斬ってくる。<b>下がる</b>。', sub: '届かなければ、相手は空振りする。', it: 'k', at: { room: [2, 3], d: 1 }, want: SLOT.b, ok: r => r.ids[0] === 'b', done: '空振りさせると、<em>必殺ゲージ</em>がたまる。' },
  { say: '相手が下がる。<b>突く</b>。', sub: '突くは、逃げる相手を追いかける。', it: 'b', at: { room: [2, 3], d: 1 }, want: SLOT.t, ok: r => r.ids[0] === 't' && r.dmg[1] > 0, done: '下がる相手には、<em>突く</em>。' },
  { say: 'ゲージを使って、<b>剛撃</b>。', sub: '斬られても、止まらない。', it: 'k', sp: 1, want: SLOT.g, ok: r => r.ids[0] === 'g' && r.dmg[1] > 0, done: '決まれば、<em>大きく動かせる</em>。' },
];
// 決まった手だけを出す相手（ai.js の Foe と同じ形）
export const dummy = () => ({ move: '_', pick() { return this.move; }, new() { }, watch() { } });
