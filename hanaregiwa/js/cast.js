// 剣士の名簿。人が変われば、武器も、固有の技も、散るものも変わる（技の名はこのゲームだけのもの）
export const CAST = {
  kuro: { name: '黒', arm: 'kata', armName: '打刀', trait: '速く、よくつながる', strong: 'いちばん速く、かわすと懐へ入れる。', skill: '返し', does: '斬りも突きも弾いて、そのまま斬り返す。刃が来なければ、次も使える', skill2: '兜割り', does2: '上段から、受けた刀ごと斬る。<em>かわす</em>で外せる', crest: 'camellia',
    waza: { k: '一輪', j: '椿落とし', u: '返り咲き', m: '寒椿', t: '紅一点', e: '花隠れ', r: '花流し', s: '八重返し' } },
  shiro: { name: '白', arm: 'odachi', armName: '大太刀', trait: '弾かれても、崩れない', strong: '斬りを弾かれても、崩れきらない。押すと、体勢を三つ削る。振りは遅い。', skill: '落とし', does: '受けた刀ごと、上から斬る。斬られても止まらない', skill2: '大薙ぎ', does2: '広く薙ぐ。弾けず、かわせない。<em>下がる</em>で外せる', crest: 'crane',
    waza: { k: '鶴の一声', j: '舞い降り', u: '立つ鳥', m: '羽風', t: '鶴の嘴', e: '羽隠れ', r: '水鏡', s: '千歳落とし' } },
  sui: { name: '翠', arm: 'yari', armName: '十文字槍', trait: '遠くから突く', strong: 'いちばん遠くまで突ける。払うかわりに、枝で刀を引っ掛けて、体勢も削る。懐に入られると遅い。', skill: '二段突き', does: 'かわした相手を、二の突きが追う', skill2: '叩き割り', does2: '上段から、受けた刀ごと叩く。<em>かわす</em>で外せる', crest: 'bamboo',
    waza: { k: '竹落葉', j: '雪折れ', u: '若竹', m: '笹波', t: '一節', e: '籬', r: '竹の露', s: '二節貫き' } },
  fuji: { name: '藤', arm: 'nagi', armName: '薙刀', trait: '広く払う', strong: '遠くから、深く払える。近づかれたら、石突で押し返す。', skill: '裾払い', does: '足もとを払う。弾けず、かわせない', skill2: '風車', does2: '頭の上で回して、上から斬る。<em>かわす</em>で外せる', crest: 'wisteria',
    waza: { k: '紫雲', j: '花の滝', u: '昇り藤', m: '藤浪', t: '花すじ', e: '藤戸', r: '下がり藤', s: '裾の嵐' } },
};
// 太刀筋・衝撃・一枚絵の色と、散るもの（0椿の花びら 1鶴の羽 2笹の葉 3藤の花）
export const HUE = {
  kuro: { tone: ['#b5142e', '#ff6a5e', '#1a0711'], st: [.62, .02, .06], glow: [1, .20, .13], band: ['#3a0713', '#c81f33', '#12060c'], motif: 0 },
  shiro: { tone: ['#8fb6e4', '#eef6ff', '#16224a'], st: [.72, .86, 1], glow: [.72, .86, 1], band: ['#1d2f66', '#7fa6dc', '#0c1230'], motif: 1 },
  sui: { tone: ['#1c8f62', '#c8f5ae', '#07231b'], st: [.22, .74, .44], glow: [.36, .96, .58], band: ['#0b3a2b', '#3fb07c', '#04190f'], motif: 2 },
  fuji: { tone: ['#7443cf', '#ecdbff', '#1c1040'], st: [.72, .52, 1], glow: [.80, .60, 1], band: ['#2f1863', '#aa86ea', '#140a30'], motif: 3 },
};
for (const k in CAST) HUE[k + '2'] = { ...HUE[k], tone: ['#c8860d', '#ffe7a0', '#2a1703'], st: [1, .74, .22], glow: [1, .78, .30], band: ['#4a2c05', '#e0a02e', '#1c0f02'] }; // 同じ剣士どうしの、二人目は金
export const IDS = Object.keys(CAST), looks = who => who.map((w, i) => w + (i && w === who[0] ? '2' : '')), crestOf = (who, i) => CAST[who[i]].crest + (i && who[0] === who[1] ? '2' : '');
