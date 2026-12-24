import { MOVES } from './moves.js?v=1224183858';
// キャラの名簿。人が変わると、武器・構え・技・特徴が全部変わる（中身は moves.js と acts_*.js）
// easy=使いやすさ（3がやさしい） range=得意な間合い say=戦い方 good=得意 bad=苦手
export const CAST = {
  kuro: { name: 'クロウ', arm: 'kata', armName: '剣', crest: '0', easy: 3, range: '近い', say: 'どの間合いでも戦える、まっすぐな剣士。弾いてからの切り返しが鋭い。はじめの一人に。', good: '守ってからの反撃', bad: '遠くから一方的に攻められること' },
  shiro: { name: 'ブラン', arm: 'odachi', armName: '大剣', crest: '1', easy: 2, range: '中くらい', say: '重い一振りで、壁まで押しこむ。遅いが、斬り始めたら軽い攻めでは止まらない。', good: '壁ぎわの押しこみ', bad: '速い突き' },
  sui: { name: 'ジェイド', arm: 'yari', armName: '長剣', crest: '2', easy: 2, range: '遠い', say: '遠くから突いて、近づかせない。相手が飛びこむ瞬間をねらう。', good: '2歩離れた間合い', bad: 'ふところに入られること' },
  fuji: { name: 'ヴィオラ', arm: 'nagi', armName: '双刃剣', crest: '3', easy: 2, range: '中くらい', say: '回りながら攻め続ける。かわすだけで相手に傷を返せるので、横へのかわしが主役になる。', good: 'かわしてからの連続攻撃', bad: '遠くから投げられること' },
  rin: { name: 'リン', arm: 'shinobi', armName: '忍者刀', crest: '4', easy: 1, range: 'どこでも', say: 'ナイフを投げ、すれ違い、背中を取る。壁ぎわに追いこまれても、跳び越えて逃げられる。', good: '背中を取ること', bad: '正面からの打ち合い' },
  rosa: { name: 'ローザ', arm: 'soken', armName: '双剣', crest: '5', easy: 3, range: '近い', say: '相手に張りついて、手数で押す。弾かれても崩れずに、そのまま斬り続ける。', good: 'くっついた間合い', bad: '長い武器の突き' },
  azul: { name: 'アズール', arm: 'rapier', armName: 'レイピア', crest: '6', easy: 3, range: '中くらい', say: 'だれよりも速い突きで、先手を取る。同時に攻めたときに強い。', good: '攻め合い', bad: '弾かれること' },
  cora: { name: 'コーラル', arm: 'sabre', armName: 'サーベル', crest: '7', easy: 2, range: '中くらい', say: '走って斬り、下がりながら斬る。空振りを誘って、出入りの速さで差をつける。', good: '下がって空振りさせること', bad: '追いかけてくる相手' },
  terra: { name: 'テラ', arm: 'axe', armName: '大斧', crest: '8', easy: 2, range: '近い', say: '当たれば大きい。壁ぎわに追いつめたときが、いちばん強い。', good: '壁ぎわ', bad: '間合いの出入り' },
  noir: { name: 'ノワール', arm: 'scythe', armName: '大鎌', crest: '9', easy: 1, range: '中くらい', say: '相手を引き寄せて、背中を刈る。相手の体力が減るほど、一撃が重くなる。', good: 'とどめ', bad: 'すばやい相手' },
  olive: { name: 'オリーブ', arm: 'halberd', armName: 'ハルバード', crest: 'a', easy: 2, range: '遠い', say: '守りの長柄。弾いて押し返し、自分の間合いに何度でも戻す。', good: '守って間合いを戻すこと', bad: 'くっつかれること' },
  mage: { name: 'マゼンタ', arm: 'whip', armName: '蛇腹剣', crest: 'b', easy: 1, range: 'とても遠い', say: 'いちばん遠くまで届く。離れて当てるほど傷が深い。近づかれる前に、からめ取る。', good: '2歩以上離れた間合い', bad: 'くっつかれること' },
  sepia: { name: 'セピア', arm: 'dagger', armName: 'ダガー', crest: 'c', easy: 2, range: 'とても近い', say: '一瞬でふところへ入る。崩れた相手や背中を、深く刺す。', good: '崩してからの一刺し', bad: '長い武器に近づくまで' },
  amber: { name: 'アンバー', arm: 'claw', armName: 'クロー', crest: 'd', easy: 2, range: '近い', say: 'どこまでも追いかける。相手が下がるほど、捕まえやすい。', good: '下がる相手', bad: '待ちかまえる相手' },
  russet: { name: 'ラセット', arm: 'hatchet', armName: '双斧', crest: 'e', easy: 2, range: '中くらい', say: '斧を投げて、飛びこむ。体力が減ってからが本番。', good: '追いこまれてからの逆転', bad: '体力が多いうちの打ち合い' },
  mint: { name: 'ミント', arm: 'chakram', armName: 'チャクラム', crest: 'f', easy: 2, range: 'とても遠い', say: '離れて輪を投げ、近づかれたら風のように逃げる。', good: '逃げながらの投げ', bad: '壁ぎわ' },
  gris: { name: 'グリス', arm: 'cleaver', armName: '大鉈', crest: 'g', easy: 2, range: '近い', say: '打たれ強い大男。多少の傷はかまわず前に出て、つかんで放り投げる。', good: 'つかみ', bad: '遠くから削られること' },
  cyan: { name: 'シアン', arm: 'beam', armName: '光剣', crest: 'h', easy: 1, range: '中くらい', say: '必殺ゲージをためるほど、刃が鋭くなる。ためてから勝負をかける。', good: 'ゲージが満ちたとき', bad: 'ゲージがないとき' },
};
for (const c of Object.values(CAST)) { const m = MOVES[c.arm]; c.tech = { g: m.g.n, s: m.s.n, z: m.z.n }; } // 技の名は、技の表（moves.js）から
// 武器の軌跡・衝撃・一枚絵の色
export const HUE = {
  kuro: { tone: ['#c4123a', '#ff7a6e', '#1a0711'], st: [.72, .02, .10], glow: [1, .20, .22], band: ['#3a0717', '#e0233f', '#12060c'], motif: 0 },
  shiro: { tone: ['#7fb2f0', '#eef6ff', '#16224a'], st: [.66, .84, 1], glow: [.62, .84, 1], band: ['#1d2f66', '#6fa4e8', '#0c1230'], motif: 1 },
  sui: { tone: ['#12a06a', '#c8ffb4', '#07231b'], st: [.18, .82, .46], glow: [.32, 1, .60], band: ['#0b3a2b', '#36c484', '#04190f'], motif: 2 },
  fuji: { tone: ['#7d3fe6', '#ecdbff', '#1c1040'], st: [.72, .48, 1], glow: [.80, .56, 1], band: ['#2f1863', '#a878f8', '#140a30'], motif: 3 },
  rin: { tone: ['#f0701a', '#ffe0a8', '#2a1006'], st: [1, .52, .14], glow: [1, .60, .18], band: ['#45200a', '#f58a2e', '#160a04'], motif: 4 },
  rosa: { tone: ['#f0407e', '#ffe2ee', '#2e0a1c'], st: [1, .34, .62], glow: [1, .46, .72], band: ['#4a0f2c', '#ff6aa2', '#1c0712'], motif: 5 },
  azul: { tone: ['#2f62f0', '#d6e6ff', '#0a1540'], st: [.24, .44, 1], glow: [.42, .62, 1], band: ['#12225e', '#5a8cff', '#070e2c'], motif: 6 },
  cora: { tone: ['#f2604a', '#ffe2d2', '#34100a'], st: [1, .42, .30], glow: [1, .56, .44], band: ['#54180e', '#ff8468', '#200a06'], motif: 7 },
  terra: { tone: ['#b8622e', '#ffe0bc', '#2a1408'], st: [.86, .46, .18], glow: [1, .62, .30], band: ['#46220c', '#d88844', '#1a0c05'], motif: 8 },
  noir: { tone: ['#5a5f86', '#e6e8ff', '#0c0c1c'], st: [.52, .54, .86], glow: [.70, .72, 1], band: ['#1e1f3c', '#8a8fc8', '#0a0a18'], motif: 9 },
  olive: { tone: ['#8c9a34', '#f4f8c8', '#1c200a'], st: [.66, .76, .22], glow: [.82, .92, .34], band: ['#31380f', '#b4c44a', '#141806'], motif: 10 },
  mage: { tone: ['#e0209c', '#ffd6f2', '#2e0622'], st: [.96, .16, .70], glow: [1, .36, .84], band: ['#4c0a38', '#ff52c0', '#1e0416'], motif: 11 },
  sepia: { tone: ['#9a7446', '#f6e6cc', '#221608'], st: [.74, .56, .32], glow: [.94, .76, .48], band: ['#3a2812', '#c8a068', '#181006'], motif: 12 },
  amber: { tone: ['#f0b41c', '#fff2c0', '#2e2004'], st: [1, .78, .16], glow: [1, .86, .32], band: ['#4a3506', '#ffd04a', '#1e1503'], motif: 13 },
  russet: { tone: ['#d0522a', '#ffdcc8', '#2c0e06'], st: [.96, .36, .14], glow: [1, .52, .26], band: ['#481808', '#f07a48', '#1c0804'], motif: 14 },
  mint: { tone: ['#22c4a4', '#d8fff4', '#06281f'], st: [.24, .92, .74], glow: [.42, 1, .86], band: ['#0a4a3c', '#5ae8c8', '#041c16'], motif: 15 },
  gris: { tone: ['#7c8894', '#f0f6fa', '#12161c'], st: [.62, .70, .78], glow: [.80, .88, .96], band: ['#262e38', '#a8b6c4', '#0c1014'], motif: 16 },
  cyan: { tone: ['#10b4e0', '#d4f8ff', '#04202c'], st: [.12, .80, 1], glow: [.34, .90, 1], band: ['#063e50', '#4ad8ff', '#03161e'], motif: 17 },
};
for (const k in CAST) HUE[k + '2'] = { ...HUE[k], tone: ['#c8860d', '#ffe7a0', '#2a1703'], st: [1, .74, .22], glow: [1, .78, .30], band: ['#4a2c05', '#e0a02e', '#1c0f02'] }; // 同じキャラどうしの、二人目は金
Object.assign(HUE.rin2, { tone: ['#12a8a0', '#d0fff8', '#06201f'], st: [.20, .90, .84], glow: [.28, 1, .92], band: ['#073a3a', '#2cc8be', '#041615'] }); // リンはもともと橙なので、水色にする
const READY = ['kuro', 'shiro', 'sui', 'fuji', 'rin', 'rosa', 'azul', 'cora', 'terra', 'noir', 'olive', 'mage', 'sepia', 'amber', 'russet', 'mint', 'gris', 'cyan']; // 選べる人。形・動き・技がそろったら足す
export const IDS = READY.filter(k => CAST[k]), looks = who => who.map((w, i) => w + (i && w === who[0] ? '2' : '')), crestOf = (who, i) => CAST[who[i]].crest + (i && who[0] === who[1] ? '2' : '');
