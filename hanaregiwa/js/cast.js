// 剣士の名簿。人が変われば、武器も、固有の技も、散るものも変わる（技の名はこのゲームだけのもの）
export const CAST = {
  kuro: { name: '黒', arm: 'kata', armName: '打刀', trait: '来た刃を弾いて返す', skill: '返し', does: '斬りも突きも弾いて、そのまま返す。刃が来なければ、技は残る', crest: 'camellia',
    waza: { k: '一輪', j: '椿落とし', u: '返り咲き', m: '寒椿', t: '紅一点', e: '花隠れ', r: '花流し', s: '八重返し' } },
  shiro: { name: '白', arm: 'odachi', armName: '大太刀', trait: '弾かれない、重い刃', skill: '落とし', does: '受けた刀ごと、上から斬る。斬られても止まらない', crest: 'crane',
    waza: { k: '鶴の一声', j: '舞い降り', u: '立つ鳥', m: '羽風', t: '鶴の嘴', e: '羽隠れ', r: '水鏡', s: '千歳落とし' } },
  sui: { name: '翠', arm: 'yari', armName: '十文字槍', trait: '遠くから突く', skill: '二段突き', does: 'かわした相手を、二の突きが追う', crest: 'bamboo',
    waza: { k: '竹落葉', j: '雪折れ', u: '若竹', m: '笹波', t: '一節', e: '籬', r: '竹の露', s: '二節貫き' } },
  fuji: { name: '藤', arm: 'nagi', armName: '薙刀', trait: '広く払う', skill: '裾払い', does: '足もとを払う。弾けず、かわせない', crest: 'wisteria',
    waza: { k: '紫雲', j: '花の滝', u: '昇り藤', m: '藤浪', t: '花すじ', e: '藤戸', r: '下がり藤', s: '裾の嵐' } },
};
// 太刀筋・衝撃・一枚絵の色と、散るもの（0椿の花びら 1鶴の羽 2笹の葉 3藤の花）
export const HUE = {
  kuro: { tone: ['#b5142e', '#ff6a5e', '#1a0711'], st: [.62, .02, .06], glow: [1, .20, .13], band: ['#3a0713', '#c81f33', '#12060c'], motif: 0 },
  shiro: { tone: ['#8fb6e4', '#eef6ff', '#16224a'], st: [.72, .86, 1], glow: [.72, .86, 1], band: ['#1d2f66', '#7fa6dc', '#0c1230'], motif: 1 },
  sui: { tone: ['#1c8f62', '#c8f5ae', '#07231b'], st: [.22, .74, .44], glow: [.36, .96, .58], band: ['#0b3a2b', '#3fb07c', '#04190f'], motif: 2 },
  fuji: { tone: ['#7443cf', '#ecdbff', '#1c1040'], st: [.72, .52, 1], glow: [.80, .60, 1], band: ['#2f1863', '#aa86ea', '#140a30'], motif: 3 },
};
export const IDS = Object.keys(CAST);
