// 18人の、技ごとの専用の動き。ACTS[武器][手](c) が、動きを返す。書いていない技は、duel.js・pole.js の共通の振りになる（fight.js の motion）
import { ACTS_A } from './acts_a.js?v=1224114316';
import { ACTS_B } from './acts_b.js?v=1224114316';
import { ACTS_C } from './acts_c.js?v=1224114316';
import { ACTS_D } from './acts_d.js?v=1224114316';
export const ACTS = { ...ACTS_A, ...ACTS_B, ...ACTS_C, ...ACTS_D };
