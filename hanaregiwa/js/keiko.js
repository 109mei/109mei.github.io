// 稽古：決まりを一つずつ、やって覚える。相手は決まった手だけを出し、できたら次へ進む
// say・sub=言葉（{0}〜{9}は、その札にいま書いてある手の名） it=相手の手 first=相手から動き出す（時が止まって待つ） want=押してほしい札（光る） ok=できたか go=前の一合の続きから
// d=間合い（なければ、自分の斬りがちょうど届く所） bind=鍔ぜり合いから foe=相手の構え k=体勢 lv=技の目盛り
const hit = r => r.dmg[1] > 0, parry = r => r.log.includes('parry0');
const BASE = [
  { say: '<b>{0}</b>で、斬りかかる。', sub: '二人は、同時に動く。', it: '_', want: 0, ok: hit, done: '命が散った。五つ散ると一本。' },
  { say: '斬りが来る。<b>{3}</b>。', sub: '斬りも突きも止まる。', it: 'k', first: 1, want: 3, ok: r => r.log.includes('guard0') && !r.dmg[0], done: '体勢を一つ使って、<em>技の目盛り</em>を一つためた。' },
  { say: 'また斬りが来る。今度は<b>{4}</b>。', sub: '墨色の筋は、弾ける。', it: 'k', first: 1, want: 4, ok: parry, done: '弾くと、相手は<em>崩れる</em>。' },
  { say: '相手が<em>崩れた</em>。<b>{0}</b>。', sub: '崩れた相手には、必ず当たる。傷も深い。', it: '_', go: 1, want: 0, ok: hit, done: '<em>崩して、斬る</em>。これが基本。' },
  { say: '突きが来る。<b>{5}</b>。', sub: '朱色の筋は、弾けない。横へ逃げる。', it: 't', first: 1, want: 5, ok: r => r.log.includes('evade0'), done: 'かわされた相手は、次、守ることしかできない。' },
  { say: '相手は、弾く気。<b>{1}</b>。', sub: '突きは、弾けない。', it: 'h', want: 1, ok: hit, done: '弾く相手には<em>突く</em>。かわす相手には<em>斬る</em>。' },
  { say: '相手は、受ける気。<b>{2}</b>。', sub: '体勢を二つ使う。受けも、弾きも、打ち砕く。', it: 'v', want: 2, ok: r => r.fall[1], done: '防げるのは、<em>かわす</em>だけ。' },
  { say: '体勢が減った。斬りが来る。<b>{6}</b>。', sub: '斬りを空振りさせて、体勢を二つ戻す。', it: 'k', first: 1, k: [.4, 1], want: 6, ok: r => r.ids[0] === 'b' && !r.dmg[0], done: '体勢を戻せるのは、<em>下がる</em>だけ。突きは、下がっても届く。' },
];
const LAST = { kata: { sub: '斬りも突きも弾いて、そのまま返す。', it: 'k', first: 1 }, odachi: { sub: '受けた刀ごと、上から斬る。', it: 'h' }, yari: { sub: 'かわした相手を、二の突きが追う。', it: 'x' }, nagi: { sub: '足もとを払う。弾けず、かわせない。', it: 'x' } };
export const lessons = arm => [...BASE, { say: '技がたまった。<b>{7}</b>。', lv: 1, want: 7, ok: hit, done: '二つたまると、もっと強い技を選べる。', ...LAST[arm] }];
// 決まった手だけを出す相手（ai.js の Foe と同じ形）
export const dummy = () => ({ guide: 1, move: '_', pick() { return this.move; }, show(st, m) { return m; }, think() { }, plot() { }, step() { }, watch() { }, strike() { return null; } });
