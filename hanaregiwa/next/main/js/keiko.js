// 練習：決まりを一つずつ、やって覚える。相手は決まった手だけを出し、できたら次へ進む
// say・sub=言葉 it=相手の手 want=押してほしい札（光る） ok=できたか go=前の一合の続きから sp=必殺ゲージ at=場所（room=背中の空き d=間）
import { SLOT } from './fight.js?v=1224183858';
export const lessons = [ // [k][t][f] は、本人の武器の呼び名（斬る・突く・蹴るなど）に置きかわる
  { say: '相手が体で当たりにくる。<b>[k]</b>。', sub: '二人は、同時に動く。', it: 'f', want: SLOT.k, ok: r => r.dmg[1] > 0 && r.ids[0] === 'k', done: '先に当てれば、相手の技は<em>止まる</em>。' },
  { say: '相手が斬ってくる。<b>弾く</b>。', sub: '刃は、弾くか、かわすで防げる。', it: 'k', want: SLOT.h, ok: r => r.fall[1], done: '弾かれた相手は、<em>崩れる</em>。' },
  { say: '相手が<em>崩れた</em>。<b>[k]</b>。', sub: '崩れた相手には、必ず当たる。', it: '_', go: 1, want: SLOT.k, ok: r => r.dmg[1] >= 2, done: '<em>崩してから、大きく当てる</em>。' },
  { say: '相手は、弾こうと待っている。<b>[f]</b>。', sub: '体ごとの攻めは、弾いたり、かわしたりできない。', it: 'h', want: SLOT.f, ok: r => r.ids[0] === 'f' && (r.fall[1] || r.dmg[1] || r.back[1]), done: '守ってばかりの相手には、<em>[f]</em>。' },
  { say: '相手が斬ってくる。<b>下がる</b>。', sub: '届かなければ、相手は空振りする。', it: 'k', at: { room: [2, 3], d: 1 }, want: SLOT.b, ok: r => r.ids[0] === 'b', done: '空振りさせると、<em>必殺ゲージ</em>がたまる。' },
  { say: '相手が下がる。<b>[t]</b>。', sub: '逃げる相手に、追いつける。', it: 'b', at: { room: [2, 3], d: 1 }, want: SLOT.t, ok: r => r.ids[0] === 't' && r.dmg[1] > 0, done: '下がる相手には、<em>[t]</em>。' },
  { say: 'ゲージを使って、<b>剛撃</b>。', sub: '斬られても、止まらない。', it: 'k', sp: 1, want: SLOT.g, ok: r => r.ids[0] === 'g' && r.dmg[1] > 0, done: '決まれば、<em>大きく動かせる</em>。' },
];
// 決まった手だけを出す相手（ai.js の Foe と同じ形）
export const dummy = () => ({ move: '_', pick() { return this.move; }, new() { }, watch() { } });
