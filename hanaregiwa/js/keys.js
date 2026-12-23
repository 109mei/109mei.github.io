// ポーズの項目（数値の並び）。位置は二人の真ん中を原点にした場所、角度は度
// wx,wy,wz=ぶつかった力で刀がずれた回り（ラジアン・体から見た向き） gr=右手が柄を握っているか qx,qy,qz=離した右手の場所 jR,jL=ひざの向く方（0なら自動） gs=長柄が前の手の中を滑った長さ（m・刃先の向きが正）
export const KEYS = ['rx', 'rz', 'ry', 'hx', 'hy', 'hz', 'hp', 'hr', 'hw', 'sp', 'sr', 'sw', 'np', 'nw', 'fLx', 'fLz', 'fLw', 'fLp', 'fLy', 'fRx', 'fRz', 'fRw', 'fRp', 'fRy', 'kx', 'ky', 'kz', 'kp', 'kw', 'kt', 'kr', 'gl', 'lx', 'ly', 'lz', 'nr', 'wx', 'wy', 'wz', 'gr', 'qx', 'qy', 'qz', 'jRx', 'jRy', 'jRz', 'jLx', 'jLy', 'jLz', 'gs'];
export const K = Object.fromEntries(KEYS.map((k, i) => [k, i]));
