// キャラの名簿。人が変わると、武器と、技の見た目・名前が変わる（速さと強さは、全員同じ）
export const CAST = {
  kuro: { name: 'クロウ', arm: 'kata', armName: '剣', crest: '0', tech: { g: 'クラッシュ', s: 'リターンエッジ', z: 'ライジングノヴァ' } },
  shiro: { name: 'ブラン', arm: 'odachi', armName: '大剣', crest: '1', tech: { g: 'グランドスイング', s: 'リターンエッジ', z: 'メテオフォール' } },
  sui: { name: 'ジェイド', arm: 'yari', armName: '長剣', crest: '2', tech: { g: 'アイアンドロップ', s: 'リターンエッジ', z: 'ツインスティング' } },
  fuji: { name: 'ヴィオラ', arm: 'nagi', armName: '双刃剣', crest: '3', tech: { g: 'ローサイクロン', s: 'リターンエッジ', z: 'テンペスト' } },
  rin: { name: 'リン', arm: 'shinobi', armName: '忍者刀・投げナイフ', short: '忍者刀', crest: '4', tech: { g: 'シャドウライズ', s: 'リターンエッジ', z: 'ムーンダイブ' } },
  rosa: { name: 'ローザ', arm: 'soken', armName: '双剣', crest: '5', tech: { g: 'ツインブルーム', s: 'リターンエッジ', z: 'クロスレイド' } },
};
// 武器の軌跡・衝撃・一枚絵の色
export const HUE = {
  kuro: { tone: ['#c4123a', '#ff7a6e', '#1a0711'], st: [.72, .02, .10], glow: [1, .20, .22], band: ['#3a0717', '#e0233f', '#12060c'], motif: 0 },
  shiro: { tone: ['#7fb2f0', '#eef6ff', '#16224a'], st: [.66, .84, 1], glow: [.62, .84, 1], band: ['#1d2f66', '#6fa4e8', '#0c1230'], motif: 1 },
  sui: { tone: ['#12a06a', '#c8ffb4', '#07231b'], st: [.18, .82, .46], glow: [.32, 1, .60], band: ['#0b3a2b', '#36c484', '#04190f'], motif: 2 },
  fuji: { tone: ['#7d3fe6', '#ecdbff', '#1c1040'], st: [.72, .48, 1], glow: [.80, .56, 1], band: ['#2f1863', '#a878f8', '#140a30'], motif: 3 },
  rin: { tone: ['#f0701a', '#ffe0a8', '#2a1006'], st: [1, .52, .14], glow: [1, .60, .18], band: ['#45200a', '#f58a2e', '#160a04'], motif: 4 },
  rosa: { tone: ['#f0407e', '#ffe2ee', '#2e0a1c'], st: [1, .34, .62], glow: [1, .46, .72], band: ['#4a0f2c', '#ff6aa2', '#1c0712'], motif: 5 },
};
for (const k in CAST) HUE[k + '2'] = { ...HUE[k], tone: ['#c8860d', '#ffe7a0', '#2a1703'], st: [1, .74, .22], glow: [1, .78, .30], band: ['#4a2c05', '#e0a02e', '#1c0f02'] }; // 同じキャラどうしの、二人目は金
Object.assign(HUE.rin2, { tone: ['#12a8a0', '#d0fff8', '#06201f'], st: [.20, .90, .84], glow: [.28, 1, .92], band: ['#073a3a', '#2cc8be', '#041615'] }); // リンはもともと橙なので、水色にする
export const IDS = Object.keys(CAST), looks = who => who.map((w, i) => w + (i && w === who[0] ? '2' : '')), crestOf = (who, i) => CAST[who[i]].crest + (i && who[0] === who[1] ? '2' : '');
