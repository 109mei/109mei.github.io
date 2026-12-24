// 新しい人の見た目（双斧・チャクラム・大鉈・光剣の使い手）。形は build/wear_c.py が書き出す
import { LOOKS, look, twin } from './looks.js?v=1224110249';
// 影の色は look() が自動で作るが、金は茶色に、光は暗く濁るので、そこだけ手で決める
const shade = (id, o) => Object.assign(LOOKS[id].shd, o);
// ラセット：さび色の破れ上着・毛皮のえり・黄土の腰布。11番は、上着の裏と、鼻すじの塗り
LOOKS.russet = look({ pat: 14, legs: [.110, .096, .098, .084], wear: 'wear_russet', hair: 'hair_russet', knot: [-.108, 1.700, 0], axis: [-.76, .65, 0], hn: 17, mon: '#ff8a3c', skin: '#c97a5c', pal: ['#f6c39a', '#a63c22', '#3f3542', '#8a5630', '#e2512a', '#d5dbe8', '#f0e4d0', '#5b3422', '#54301f', '#2a1a1c', '#dc8c2c', '#a82c22', '#f0dcb4', '#ecd5ae', '#180a0c', '#e8a868'], iris: ['#5a2408', '#ffb03a'], brow: '#8a2a14', shine: '#ffc08a', line: '#180a0c', ghost: ['#5a1a10', '#ff8a3c'] });
shade('russet', { 11: '#7e1e1e' });
// ミント：白と薄緑の踊り子。金の輪と、赤い石。7番は素手の色
LOOKS.mint = look({ fem: 1, pat: 15, legs: [.112, .104, .104, .080], wear: 'wear_mint', hair: 'hair_mint', knot: [-.112, 1.565, 0], axis: [-.97, -.24, 0], hn: 19, mon: '#ff8a73', skin: '#c98468', pal: ['#f6c7a0', '#fbfffc', '#a9efd8', '#17a08a', '#63dcb8', '#ffd06a', '#e2fdf3', '#f6c7a0', '#17a08a', '#ffe4ae', '#ff8a73', '#0f6b5e', '#ffd06a', '#ff6f61', '#0a2925', '#ffdb8a'], iris: ['#0a5c50', '#5dffd8'], brow: '#2f8f7a', shine: '#ffffff', line: '#0a2925', ghost: ['#17a08a', '#d8fff4'] });
shade('mint', { 5: '#c98534', 7: LOOKS.mint.skin, 12: '#d2913c', 13: '#c23a55', 15: '#dd9f48' });
// グリス：灰色の料理人。差し色は赤だけ（口もとの布は、黄や茶だと、遠目にひげに見える）。12番は刈り上げた頭、13番は口もとの布、11番は前掛けの裏としみ
LOOKS.gris = look({ pat: 16, legs: [.114, .100, .100, .092], wear: 'wear_gris', hair: 'hair_gris', knot: [-.118, 1.660, 0], axis: [-.95, .30, 0], hn: 13, mon: '#d8423e', skin: '#b5745c', pal: ['#e6b48e', '#495064', '#3d4354', '#adb5c1', '#b4bdca', '#d9e0ea', '#f6f5f0', '#2c2f3b', '#2d303c', '#8f98a6', '#d8423e', '#8e96a4', '#8b7a78', '#c4363a', '#0d0f16', '#5a6070'], iris: ['#5a3c08', '#ffd45a'], brow: '#6a7382', shine: '#ffffff', line: '#0d0f16', ghost: ['#454a5a', '#e6edf5'] });
// シアン：白い装甲と濃紺の体。9〜11番は光る所（影でも暗くしない）、12番は髪の内側
LOOKS.cyan = look({ fem: 1, pat: 17, wear: 'wear_cyan', hair: 'hair_cyan', knot: [-.030, 1.724, .012], axis: [-.10, .995, 0], hn: 19, mon: '#3ff0ff', skin: '#dd9fb0', pal: ['#ffe8de', '#7fdaf6', '#24336a', '#3f5394', '#e4f6ff', '#ccd9ea', '#1f2d5e', '#1b2650', '#2f4286', '#46e4ff', '#3ff0ff', '#49f2ff', '#4fd6ff', '#f5fbff', '#0a0f2c', '#d3f5ff'], iris: ['#0b3f8a', '#5cf2ff'], brow: '#93a9d0', shine: '#ffffff', line: '#0d1333', ghost: ['#1f6fd0', '#c8fbff'] });
shade('cyan', { 1: '#4a86d6', 4: '#a3b3ea', 9: '#2cc4f4', 10: '#3ff0ff', 11: '#49f2ff', 12: '#2a94e2', 13: '#a2b0e4' });
// 同じ人どうしの、二人目
twin('russet', { 1: '#37455c', 2: '#5a4536', 3: '#7a5a3a', 4: '#e6b04a', 6: '#e6ecf4', 8: '#2e3040', 7: '#2e3040', 10: '#e8c24a', 11: '#e0b03a', 12: '#dfe8f4', 13: '#6a6f86', 15: '#a9bad6' }, { mon: '#ffd23e', brow: '#8a5a18', shine: '#fff0c0', iris: ['#12365a', '#7fd0ff'] });
shade('russet2', { 11: '#b07a24' });
twin('mint', { 1: '#fffaf2', 2: '#ffe3b4', 3: '#cf4f4a', 4: '#ff9f6a', 6: '#fff3e0', 8: '#cf4f4a', 10: '#2fd0b0', 11: '#8a2c34', 13: '#22c4ae', 14: '#2c100e' }, { mon: '#2fd0b0', brow: '#b05a34', iris: ['#7a3208', '#ffc04a'], line: '#2c100e' });
shade('mint2', { 5: '#c98534', 7: LOOKS.mint.skin, 12: '#d2913c', 13: '#14837e', 15: '#dd9f48' });
twin('gris', { 1: '#eef1f5', 2: '#5a4a44', 3: '#4a4650', 4: '#4c4652', 6: '#ffe6a4', 8: '#4a3630', 9: '#c9a04a', 10: '#ffc83e', 11: '#37343e', 12: '#7d6a66', 13: '#3f74b8', 15: '#c9a86a' }, { mon: '#ffc83e', brow: '#38323c', iris: ['#123a6a', '#8ad0ff'] });
twin('cyan', { 1: '#fff6e2', 2: '#4a3a62', 3: '#6d5a90', 4: '#5c4a78', 6: '#41335a', 7: '#352a4c', 8: '#57466f', 9: '#ffcf3e', 10: '#ffd84e', 11: '#ffd84e', 12: '#ffb42e', 13: '#fffdf4', 15: '#ffe9a8', 14: '#1a0f28' }, { mon: '#ffd84e', brow: '#6a5688', shine: '#e8d8ff', iris: ['#7a3c00', '#ffd84e'], line: '#1a0f28' });
shade('cyan2', { 9: '#f0b02a', 10: '#ffd84e', 11: '#ffd84e', 12: '#e08a1e', 13: '#c4b4dc' });
