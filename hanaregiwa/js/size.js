// 体格の決まり。武器（＝人）ごとに一つ。1=大柄 -1=小柄（書いていなければ、ふつう）
// 造形の伸び縮みは build.js、当たる・当たらないは rules.js、届く高さ合わせは fight.js が、ここを見る
export const SZ = { axe: 1, cleaver: 1, shinobi: -1 };
export const SCALE = { 1: 1.12, 0: 1, '-1': .87 }, LEGS = { 1: .070, 0: .124, '-1': .044 }; // SCALE=体全体の大きさ LEGS=脚が長くなって、腰から上が持ち上がる割合（build.js の frame の k と同じ値）
export const sz = w => SZ[w] || 0, scale = w => SCALE[sz(w)];
// 姿勢 p の中の点 q（ふつうの体で計算した場所）を、その人の体での場所へ
export const fitTo = (w, p, q, K) => { const s = sz(w), k = SCALE[s], u = p[K.hy] * LEGS[s]; q[0] = p[K.rx] + (q[0] - p[K.rx]) * k; q[1] = (q[1] + u) * k; q[2] = p[K.rz] + (q[2] - p[K.rz]) * k; return q; };
