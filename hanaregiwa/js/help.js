// 遊び方。数は、決まり（fight.js の RULE）から書き出す
import { RULE, LIFE } from './fight.js?v=12240904';
import { icon, hearts, chips } from './ui.js?v=12240904';
const D = RULE.dmg;
export function helpHTML(arm) {
  const mv = (r, m, name, ef, a, b) => `<li class="${r}">${icon(m, '', arm)}<div><b>${name}</b>${ef}<p>${a}</p><p class="ng">${b}</p></div></li>`, down = '<i class="ef fall"><em>崩す</em></i>', ga = `<i class="ef ga"><q>＋</q>${chips(1, 'ga')}</i>`, use = `<i class="ef use">${chips(1, 'ga')}<q>使う</q></i>`;
  return `<h2 id="dh">遊び方</h2>
<section class="top"><p>二人が<em>同時に</em>、一手ずつ出す。考える時間は、いくらでもある。<br>体力（${LIFE}）がなくなったら負け。先に2本取れば勝ち。</p>
<div class="tri" role="img" aria-label="攻めるは崩すに勝つ。崩すは守るに勝つ。守るは攻めるに勝つ"><span class="atk"><b>攻める</b>斬る・突く</span><i></i><span class="brk"><b>崩す</b>蹴る</span><i></i><span class="def"><b>守る</b>弾く・かわす</span><i></i><span class="atk"><b>攻める</b>斬る・突く</span></div><p class="cp">矢印の先に勝つ</p></section>
<section><h3>攻める</h3><ul class="mv">${mv('atk', 'k', '斬る', hearts(D.k), '崩す・下がるに勝つ。', '弾かれると、自分が崩れる。')}${mv('atk', 't', '突く', hearts(D.t), `いちばん速い。斬る・崩すより先に当たり、下がる相手には${RULE.chase}。`, '軽いので、弾かれても崩れない。')}${mv('atk', 'f', '崩す', down, `弾く相手を崩す。かわす相手には、傷${D.f}。`, '遅い。斬る・突くには負ける。')}</ul>
<h3>守る</h3><ul class="mv">${mv('def', 'h', '弾く', down, '崩す以外の攻めを弾いて、相手を崩す。', '崩すには負ける。')}${mv('def', 'x', 'かわす', ga, '崩す以外の攻めをかわす。壁際なら、跳び越えて抜ける。', '崩すには負ける。')}${mv('def', 'b', '下がる', ga, '一歩下がる。攻められなければ、ゲージがたまる。', '斬る・突く・剛撃は当たる。')}</ul></section>
<section><h3>必殺</h3><ul class="mv">${mv('tec', 'g', '剛撃', use, `斬られても止まらず、<em>端まで飛ばして崩す</em>。傷${D.g}。`, '弾く・かわすには負ける。')}${mv('tec', 's', 'カウンター', use, `どの攻めも受け止めて、傷${D.s}で返す。`, '攻めてこなければ、ゲージのむだ。')}${mv('tec', 'z', '超必殺', hearts(D.z), `体力${RULE.last}以下で、1ラウンドに1回。端まで飛ばす。崩れていても出せる。`, '弾く・かわすには負ける。')}</ul>
<h3>覚えること</h3><ul class="li"><li><em>崩れた相手</em>は、次の一手は動けない。必ず当たる。</li><li><em>壁際</em>では下がれず、受ける傷も1つ増える。</li><li>必殺ゲージは3つまで。次のラウンドへ持ち越せる。</li><li>キャラの速さと強さは、全員同じ。リンの<em>投げる</em>は、突くと同じ強さ。</li></ul></section>`;
}
