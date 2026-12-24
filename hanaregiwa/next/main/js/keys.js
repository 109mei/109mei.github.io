// ポーズの項目（数値の並び）。位置は二人の真ん中を原点にした場所、角度は度
// wx,wy,wz=ぶつかった力で刀がずれた回り（ラジアン・体から見た向き） gr=右手が柄を握っているか qx,qy,qz=離した右手の場所 jR,jL=ひざの向く方（0なら自動） gs=長柄が前の手の中を滑った長さ（m・刃先の向きが正）
// gl=左手（1=いつもの所、0=lx,ly,lz の所）。両手の武器は 1 で柄を握る。片手の武器（one）は 1 で体のそばの楽な所へ自動で置く。左右二つの武器（dual）は 1 で右の刃を追いかけ、0 で左の刃を別に動かす（lx,ly,lz=左の鍔の場所、lp,lw,lt,lr=左の刃の角度。書き方は kp,kw,kt,kr と同じ。四つとも 0 なら、向きは自動）
// ex=刃の伸び（m）。光剣と蛇腹剣の刃が、ふだんの長さより長くなっている分 ec=のびた蛇腹剣の通り方（0=手に遅れてしなる -1=地面をはう 1=自分のまわりの渦 2=相手に巻きつく。lash.js）
export const KEYS = ['rx', 'rz', 'ry', 'hx', 'hy', 'hz', 'hp', 'hr', 'hw', 'sp', 'sr', 'sw', 'np', 'nw', 'fLx', 'fLz', 'fLw', 'fLp', 'fLy', 'fRx', 'fRz', 'fRw', 'fRp', 'fRy', 'kx', 'ky', 'kz', 'kp', 'kw', 'kt', 'kr', 'gl', 'lx', 'ly', 'lz', 'nr', 'wx', 'wy', 'wz', 'gr', 'qx', 'qy', 'qz', 'jRx', 'jRy', 'jRz', 'jLx', 'jLy', 'jLz', 'gs', 'lp', 'lw', 'lt', 'lr', 'ex', 'ec'];
export const K = Object.fromEntries(KEYS.map((k, i) => [k, i]));
