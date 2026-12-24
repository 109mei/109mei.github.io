// 新しい人の見た目（ハルバード・蛇腹剣・ダガー・クローの使い手）
import { LOOKS, look, twin } from './looks.js?v=1224113722';
// 素材の番号は looks.js の先頭と同じ。形は build/wear_b.py が書き出す
const tone = (o, s = {}) => { const l = look(o); for (const i in s) l.shd[i] = s[i]; return l; }; // s=影の色を手で決める素材（金や草色は、式のままだと茶色く濁るため）
Object.assign(LOOKS, {
  // オリーブ：草色の外套の衛兵隊長。黒い長靴に、金のすね当てと金具。差し色は若草の線
  olive: tone({ pat: 10, legs: [.094, .074, .078, .062], wear: 'wear_olive', hair: 'hairOlive', knot: [-.030, 1.722, 0], axis: [-.10, 1, 0], hn: 17, mon: '#d9f26a', skin: '#d98d78', pal: ['#ffd9c0', '#8da648', '#3a4530', '#5a3a26', '#2b2e33', '#f2d27c', '#f4f2e2', '#4a3226', '#352a26', '#15110f', '#dcf27a', '#2c3820', '#f2d27c', '#5f7436', '#0f120a', '#f4dc98'], iris: ['#2c3a08', '#c8e04a'], brow: '#1c1e1f', shine: '#7f8c78', line: '#10130b', ghost: ['#4d5c1c', '#dcf27a'] }, { 1: '#4a5d3e', 5: '#a9743c', 13: '#33432f', 15: '#b5854a', 10: '#93b04e' }),
});
Object.assign(LOOKS, {
  // マゼンタ：赤紫の舞い手。右だけ袖のある服と、左うしろへ流れる長い布。髪は波うつ長い一つ結び
  mage: tone({ fem: 1, pat: 11, legs: [.092, .070, .066, .050], wear: 'wear_mage', hair: 'hairMage', knot: [-.080, 1.722, 0], axis: [-.62, .78, 0], hn: 21, mon: '#ff5ac4', skin: '#e79c9a', pal: ['#ffe4d8', '#c41f82', '#3a1746', '#2a0f33', '#e8439f', '#f8d480', '#f6e8f2', '#33143e', '#33143e', '#1a0820', '#ff6ac8', '#ff86cc', '#f8d480', '#33143e', '#17061c', '#ffd98a'], iris: ['#6a2c06', '#ffd257'], brow: '#8a2464', shine: '#ffa2da', line: '#1d0820', ghost: ['#7a1458', '#ff8ad4'] }, { 1: '#6e1465', 5: '#b8743e', 15: '#c08546', 4: '#9a2a86', 11: '#c43f9c' }),
});
Object.assign(LOOKS, {
  // セピア：こげ茶の大きなフードをかぶった情報屋。生成りのえり巻きと、灯りの色の縁。目と無線機の光だけが青緑
  sepia: tone({ pat: 12, legs: [.090, .070, .064, .050], wear: 'wear_sepia', hair: 'hairSepia', knot: [-.040, 1.722, 0], axis: [-.20, 1, 0], hn: 15, mon: '#e8c07a', skin: '#c98670', pal: ['#ffd8bc', '#85593a', '#40384a', '#a8683a', '#d8b98e', '#e6c27a', '#f3e8cf', '#3a2a24', '#94603a', '#efe0bf', '#f0bd62', '#3a2030', '#62f0dc', '#eedcb4', '#150c10', '#f0c877'], iris: ['#07484e', '#66f2e2'], brow: '#5a4028', shine: '#fff0d0', line: '#170d12', ghost: ['#5a3a24', '#f0c877'] }, { 1: '#573641', 5: '#a5703c', 15: '#b5804c', 13: '#bda497', 3: '#6e3c40', 2: '#241d38' }),
});
Object.assign(LOOKS, {
  // アンバー：琥珀色の短い上着に、生成りの毛皮。左右で長さの違う靴下と、尾のような飾りひも。差し色は朱
  amber: tone({ fem: 1, pat: 13, legs: [.088, .064, .060, .046], wear: 'wear_amber', hair: 'hairAmber', knot: [-.030, 1.724, 0], axis: [-.10, 1, 0], hn: 17, mon: '#ff5a36', skin: '#d98a68', pal: ['#ffd9b6', '#f2a01e', '#39334a', '#7a3a22', '#ffd77e', '#ffe9b0', '#2c2734', '#2c2734', '#fbf3e2', '#f2a01e', '#ff5a36', '#8a3220', '#ff5a36', '#ff5a36', '#1a0d10', '#fff2d6'], iris: ['#6e2606', '#ffb63a'], brow: '#a8642a', shine: '#fff6d8', line: '#26120f', ghost: ['#a85a10', '#ffe08a'] }, { 1: '#a9512f', 4: '#c47a46', 5: '#c08a4a', 9: '#a9512f', 10: '#a32c40', 15: '#c4a19c' }),
});
// 同じキャラどうしの、二人目。遠目にも一人目と取りちがえないよう、面積の大きい上着・布・髪の色相ごと替える
const twin2 = (id, c, o = {}, s = {}) => { twin(id, c, o); const l = LOOKS[id + '2']; for (const i in s) l.shd[i] = s[i]; };
twin2('olive', { 1: '#c23a3e', 2: '#2c2a38', 8: '#26232c', 7: '#3a2626', 10: '#ffd45e', 11: '#43182a', 13: '#32303e' }, { mon: '#ffd45e', iris: ['#5a2606', '#ffc04a'] }, { 1: '#6a2146', 5: '#a9743c', 10: '#b5803e', 15: '#b5854a' });
twin2('mage', { 1: '#1c9aa8', 2: '#23304a', 3: '#17233a', 4: '#5c3f9c', 7: '#1e2a42', 8: '#1e2a42', 9: '#121a2c', 10: '#6ff0e4', 11: '#8af4e8', 13: '#1e2a42' }, { mon: '#6ff0e4', brow: '#3a2a6a', shine: '#b8a8f0', line: '#0c1424' }, { 1: '#17586e', 4: '#37276e', 5: '#b8743e', 11: '#3aa8b0', 15: '#c08546' });
twin2('sepia', { 1: '#4d6a86', 2: '#33303c', 3: '#7a4a34', 4: '#8a4a34', 8: '#5a6a7c', 10: '#ff9a4a', 11: '#1c2440', 12: '#ffb04a', 13: '#e2e6ee', 15: '#ffc48a' }, { mon: '#ff9a4a', brow: '#4a2418', shine: '#e8a888', iris: ['#6a2a06', '#ffb04a'] }, { 1: '#2f3b62', 13: '#a2a6c4', 5: '#a5703c', 15: '#b5774c' });
twin2('amber', { 1: '#3a3550', 2: '#8c2f4a', 4: '#f4e9f0', 7: '#2a2438', 8: '#3a3550', 9: '#ff7ab0', 10: '#ff7ab0', 11: '#5a1f4a', 12: '#ff7ab0', 13: '#ff7ab0', 15: '#ffe6ee' }, { mon: '#ff7ab0', brow: '#9a7a94', shine: '#ffffff', iris: ['#5a1040', '#ff8ac0'] }, { 1: '#221c3e', 4: '#a898cc', 15: '#b89cc4', 10: '#a83a78', 9: '#a83a78', 13: '#a83a78' });
