// 遊び方。数は、決まり（rules.js の RULE）から書き出す
import { RULE, LIFE, TYPES } from './fight.js?v=12250159';
import { chips, mark } from './ui.js?v=12250159';
export function helpHTML() {
  const ga = `<i class="ef ga"><q>＋</q>${chips(1, 'ga')}</i>`, row = (y, more = '') => `<li>${mark(y)}<div><b>${TYPES[y].n}</b><p>${TYPES[y].t}${more}</p></div></li>`, gd = (n, ef, note) => `<li class="def"><i class="ty" data-y="X">守</i><div><b>${n}</b>${ef}<p>${note}</p></div></li>`;
  return `<h2 id="dh">遊び方</h2>
<section class="top"><p>二人が<em>同時に</em>、一手ずつ出す。考える時間は、いくらでもある。<br>体力（${LIFE}）がなくなったら負け。先に2本取れば勝ち。</p></section>
<section><h3>守る</h3><ul class="mv">${gd('弾く', ga, '強・突・跳・超の技を弾くと、相手が崩れる。崩しは弾けない。')}${gd('かわす', ga, '強・突・跳・超の技をかわすと、相手の背中を取る。崩しはかわせない。')}${gd('下がる', '', '間合いの外へ逃げて、空振りさせる。壁に着くまで、何度でも下がれる。')}</ul></section>
<section><h3>技の印</h3><p class="lead">技は、全員ちがう。左上の印が、その技の働きをあらわす。</p><ul class="mv">${'LHNSDJCUW'.split('').map(y => row(y)).join('')}${row('Z', `ゲージを${RULE.zcost}つ使う。体力が${RULE.last}以下なら、ゲージなしで出せる。`)}</ul></section>
<section><h3>覚えること</h3><ul class="li"><li><em>崩れた</em>：次の一手は動けない。どの攻撃も必ず当たる。</li><li><em>背中を取られた</em>：次の一手は、弾く・カウンターが出せず、攻撃も遅れる。</li><li><em>壁際</em>：下がれず、受けるダメージが1増える。崩されると、壁に当たって${RULE.crash}のダメージを受ける。</li><li><em>必殺ゲージ</em>：3つまで。攻撃を当てる、守りを決める、大きなダメージを受けるとたまる。</li><li><em>その人だけの力</em>：体力の下の名前に触れると、説明が出る。</li><li>札を長押しすると、その技の届く所と、刃の通り道が見える。</li></ul></section>`;
}
