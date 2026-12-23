// 稽古：決まりを一つずつ、やって覚える。相手は決まった手だけを出し、できたら次へ進む
// say・sub=言葉（{0}〜{4}は、その向きにいま並んでいる手の名。向きも必ず言う） it=相手の手 first=相手から動き出す（時が止まって待つ） want=押してほしい向き ok=できたか go=前の一合の続きから
// d=間合い（なければ、自分の斬りがちょうど届く所） bind=鍔ぜり合いから foe=相手の構え k=気力 skill=技を使える
const hit = r => r.dmg[1] > 0, parry = r => r.log.includes('parry0');
const BASE = [
  { say: '上の<b>{0}</b>で、斬りかかる。', sub: '足もとの線の先まで、一歩で届く。', it: '_', want: 0, ok: hit, done: '命が二つ散った。五つ散ると一本。' },
  { say: '墨色の筋は、弾ける。下の<b>{2}</b>。', sub: '返す手を選ぶあいだ、時は止まる。', it: 'k', first: 1, want: 2, ok: parry, done: '弾くと<em>先</em>の印。相手より早く動ける。' },
  { say: '<em>先</em>のうちに、上の<b>{0}</b>。', sub: '攻め合いは、先に届いた方が当たる。', it: 'm', go: 1, want: 0, ok: hit, done: '先に届いた。相手の刃は、そこで止まる。' },
  { say: '朱色の筋は、弾けない。左の<b>{3}</b>。', sub: '突く・押す・断つは、朱色の手。', it: 't', first: 1, want: 3, ok: r => r.log.includes('evade0'), done: 'かわしても先手。続けて二度はできない。' },
  { say: '横に広い筋は、かわせない。下の<b>{2}</b>。', sub: '低い刀からは、横に払ってくる。', it: 'u', foe: 'ge', first: 1, want: 2, ok: parry, done: '横の払いは、いつも弾く。' },
  { say: '右上の<mark>光る札</mark>が、相手の狙い。<br>弾く気なら、右の<b>{1}</b>。', sub: '突きは弾けない。弾こうとした所には、深く入る。', it: 'h', want: 1, ok: hit, done: '命が二つ散った。狙いを読めば、先回りできる。' },
  { say: '鍔が合ったら、右の<b>{1}</b>。', sub: '手を出すと、札の粒だけ気力が減る。押されると、四つ減る。', it: 'h', bind: 1, k: [1, .3], want: 1, ok: r => r.log.includes('shove0'), done: '気力が尽きると<u>息切れ</u>。攻められない。' },
  { say: '<u>息切れ</u>の相手に、上の<b>{0}</b>。', sub: '傷が、ひとつ深くなる。', it: '_', go: 1, want: 0, ok: hit, done: '命が三つ散った。' },
];
const LAST = { kata: { sub: '斬りも突きも弾いて、そのまま返す。', it: 'k', first: 1 }, odachi: { sub: '受けた刀ごと、上から斬る。', it: 'h' }, yari: { sub: 'かわした相手を、二の突きが追う。', it: 'x', pole: 1 }, nagi: { sub: '足もとを払う。弾けず、かわせない。', it: 'x', pole: 1 } };
// 長い武器は、懐では振りにくい。詰められたら、突くか押して返す
const POLE = { say: '<em>先</em>のうちに、右の<b>{1}</b>。', sub: '長い武器は、懐では振りが遅れる。', want: 1, ok: r => hit(r) || r.log.includes('shove0'), done: '先に届いた。攻め合いは、早い方が当たる。' };
export const lessons = arm => [...BASE.map(o => !o.go || !LAST[arm].pole ? o : o.it === 'm' ? { ...o, ...POLE } : { ...o, go: 0, out: 1 }), /* 長柄は、懐では柄で打つだけになる。離れてから斬る */ { say: '真ん中は、一本に一度だけの技。<b>{4}</b>。', skill: 1, want: 4, ok: hit, done: 'これで全部。あとは、相手の狙いを読む。', ...LAST[arm] }];
// 決まった手だけを出す相手（ai.js の Foe と同じ形）
export const dummy = () => ({ guide: 1, move: '_', think() { }, plot() { }, step(k) { return k; }, watch() { }, pick() { return this.move; }, strike() { return null; }, show() { return this.move; } });
/* ---- ひとこと ---- 勝負の中で、その場面にはじめて出会ったときだけ、一度ずつ言う。上から順に大事
   v={st, me=自分の手の並び, lead=先手, late=後手, aim=相手の狙い（見えているもの）, same=同じ手が続いている} */
export const HINTS = [
  ['tired', v => v.st.out[0], '<em>息切れ</em>。気力が三つ戻るまで、弾くか、かわす。'],
  ['foeout', v => v.st.out[1], '相手は<em>息切れ</em>。いま斬れば、傷がひとつ深い。'],
  ['late', v => v.late && /^[kujmtos]$/.test(v.aim), '相手が<em>先</em>。攻め返すと、先に斬られる。弾くか、かわす。'],
  ['lead', v => v.lead && v.aim !== 'h', '<em>先</em>を取った。いま攻めれば、先に届く。'],
  ['guard', v => v.aim === 'h' && v.me[1].m === 't', '相手は<em>弾く</em>気。右の<em>突く</em>なら、深く入る。'],
  ['bind', v => v.st.bound, '鍔ぜり合い。右上の<em>光る札</em>が、相手の狙い。'],
  ['same', v => v.same, '同じ手が続くと、相手に<em>読まれる</em>。'],
  ['push', v => !v.st.bound && v.me[1].m === 'o', '近いと、右は<em>押す</em>。相手の気力を、四つ削る。'],
  ['wide', v => !v.st.bound && /[um]/.test(v.me[0].m), '刀が低いと、上は<em>払う</em>。かわす相手にも当たる。'],
  ['high', v => v.me[0].m === 'j', '刀が高いと、上は<em>断つ</em>。弾かれないが、振りは遅い。'],
  ['low', v => v.st.k[0] < .31, '気力が残り少ない。弾くなら、ひとつで済む。'],
];
// 相手から仕掛けてきたとき（来た筋の種類ごとに、はじめの一度だけ）
export const COME = q => q.parry ? ['come', '相手から来た。墨色の筋は、下の<em>弾く</em>。'] : q.dodge ? ['comer', '相手から来た。朱色の筋は、左の<em>かわす</em>。'] : ['comex', '弾けず、かわせない。<em>弾く</em>で受けるか、速い手で先に当てる。'];
