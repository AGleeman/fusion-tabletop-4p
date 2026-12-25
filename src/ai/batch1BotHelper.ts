import type { BoardState, GeneralId, GeneralSkillId, SgsCard } from '../engine/types';
import { getOwnSacrificeEligibleNodes, getSkillFlag, markerCount, getConversion, isBlackCardB1, isRedCardB1, type B1Player } from '../engine/batch1Generals';

const SACRIFICE_VALUE: Record<string, number> = {
  platoon: 1,
  company: 2,
  mine: 3,
  engineer: 4,
  battalion: 5,
  regiment: 6,
  brigade: 7,
  division: 8,
  bomb: 9,
  corps: 10,
  commander: 11,
};

export function pickWeakestSacrificeNode(board: BoardState, seat: number): string | null {
  const nodes = getOwnSacrificeEligibleNodes(board, seat);
  if (nodes.length === 0) return null;
  let best = nodes[0];
  let bestVal = SACRIFICE_VALUE[board[best]?.kind ?? 'commander'] ?? 99;
  for (const nid of nodes) {
    const v = SACRIFICE_VALUE[board[nid]?.kind ?? 'commander'] ?? 99;
    if (v < bestVal) {
      bestVal = v;
      best = nid;
    }
  }
  return best;
}

export function pickBestPindianCardId(hand: SgsCard[]): string | null {
  if (hand.length === 0) return null;
  let best = hand[0];
  for (const c of hand) {
    if ((c.rank || 0) > (best.rank || 0)) best = c;
  }
  return best.id;
}

export interface B1BotPlayer {
  seat: number;
  eliminated: boolean;
  generalId: GeneralId;
  secondaryGeneralId?: GeneralId;
  zuociAvatarGeneralId?: GeneralId;
  mainHand: SgsCard[];
  fallenPieces: unknown[];
  markerPiles?: Record<string, SgsCard[]>;
  usedLimitedSkills?: string[];
  awakenedSkills?: string[];
  conversionState?: Record<string, 'yang' | 'yin'>;
  abolishedEquipSlots?: Array<'weapon' | 'armor' | 'horsePlus' | 'horseMinus'>;
  equipment: {
    weapon: SgsCard | null;
    armor: SgsCard | null;
    horsePlus: SgsCard | null;
    horseMinus: SgsCard | null;
  };
  delayTricks: SgsCard[];
  chained: boolean;
  skillState?: Record<string, unknown>;
}

export function pickBatch1ActiveSkill(
  board: BoardState,
  p: B1Player,
  players: B1Player[],
  usedSkills: string[],
  hasGeneralFn: (id: GeneralId) => boolean,
  isEnemyFn: (a: number, b: number) => boolean,
  hasOutsideFn: (targetSeat: number) => boolean,
  scoreCardFn: (c: SgsCard) => number,
  turn = 0
): { skill: GeneralSkillId; cardIds?: string[]; targetSeat?: number; secondTargetSeat?: number } | null {
  if (getSkillFlag<number>(p, 'duoruiSilencedUntilTurn', -1) > turn) return null;
  const seat = p.seat;
  const enemies = players.filter((x) => !x.eliminated && isEnemyFn(seat, x.seat));
  if (enemies.length === 0) return null;
  const targetEnemy = enemies.find((x) => hasOutsideFn(x.seat)) ?? enemies[0];
  const hasEnemyOutside = hasOutsideFn(targetEnemy.seat);
  const worst = [...p.mainHand].sort((a, b) => scoreCardFn(a) - scoreCardFn(b))[0];
  const unused = (s: GeneralSkillId) => !usedSkills.includes(s);
  const hasLim = (k: string) => Boolean(p.usedLimitedSkills?.includes(k));
  const hasAwk = (k: string) => Boolean(p.awakenedSkills?.includes(k));
  const ownNonFlagCount = getOwnSacrificeEligibleNodes(board, seat).length;

  // 神将主动技优先
  if (hasGeneralFn('shenglvbu') && unused('shenfen') && markerCount(p, '暴怒') >= 6) {
    return { skill: 'shenfen' };
  }
  if (hasGeneralFn('shenglvbu') && unused('wuqian') && markerCount(p, '暴怒') >= 2 && hasEnemyOutside) {
    return { skill: 'wuqian' };
  }
  if (hasGeneralFn('shengzhouyu') && unused('yeyan') && !hasLim('yeyan') && hasEnemyOutside) {
    return { skill: 'yeyan', targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('shengluxun') && unused('zhanhuo') && !hasLim('zhanhuo') && markerCount(p, '军略') >= 2 && enemies.some((e) => e.chained && hasOutsideFn(e.seat))) {
    return { skill: 'zhanhuo' };
  }
  if (hasGeneralFn('shengluxun') && unused('cuike') && markerCount(p, '军略') > 0) {
    return { skill: 'cuike', targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('shengsimayi') && unused('jilue') && hasAwk('baiyin') && markerCount(p, '忍') > 0) {
    return { skill: 'jilue', targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('shenglumeng') && unused('gongxin') && targetEnemy.mainHand.length > 0) {
    return { skill: 'gongxin', targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('shengganning') && unused('poxi') && targetEnemy.mainHand.length >= 2) {
    return { skill: 'poxi', targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('shengganning') && unused('jieying') && markerCount(p, '营') > 0 && enemies[0].mainHand.length >= 3) {
    return { skill: 'jieying', targetSeat: enemies[0].seat };
  }
  if (hasGeneralFn('shengzhugeliang') && unused('dawu') && markerCount(p, '星') >= 2) {
    return { skill: 'dawu' };
  }
  if (hasGeneralFn('shengzhugeliang') && unused('kuangfeng') && markerCount(p, '星') >= 1 && hasEnemyOutside) {
    return { skill: 'kuangfeng', targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('shengliubei') && unused('longnu') && (getConversion(p, 'longnu') === 'yin' || ownNonFlagCount >= 10)) {
    return { skill: 'longnu' };
  }
  if (hasGeneralFn('shengzhangliao') && unused('duorui') && (p.abolishedEquipSlots?.length ?? 0) < 3 && p.mainHand.length <= 5) {
    return { skill: 'duorui', targetSeat: targetEnemy.seat };
  }

  // 雷包主动技
  if (hasGeneralFn('zhangxiu') && unused('xiongluan') && !hasLim('xiongluan') && hasEnemyOutside && p.mainHand.length >= 3) {
    return { skill: 'xiongluan', targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('guanqiujian') && unused('qingce') && hasAwk('hongju') && markerCount(p, '荣') > 0 && targetEnemy.mainHand.length > 0) {
    return { skill: 'qingce', targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('chendao') && unused('wanglie') && hasEnemyOutside) {
    return { skill: 'wanglie' };
  }
  if (hasGeneralFn('zhugezhan') && unused('zuilun') && targetEnemy.mainHand.length > 0) {
    return { skill: 'zuilun', targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('lukang') && unused('jueyan') && (p.abolishedEquipSlots?.length ?? 0) < 2) {
    return { skill: 'jueyan' };
  }
  if (hasGeneralFn('lukang') && unused('huairou') && hasAwk('poshi')) {
    const eq = p.mainHand.find((c) => c.category === 'weapon' || c.category === 'armor' || c.category === 'horse_plus' || c.category === 'horse_minus');
    if (eq) return { skill: 'huairou', cardIds: [eq.id] };
  }

  // 阴包主动技
  if (hasGeneralFn('kuailiangkuaiyue') && unused('shenshi') && getConversion(p, 'shenshi') === 'yang' && worst && hasEnemyOutside) {
    return { skill: 'shenshi', cardIds: [worst.id], targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('wangping') && unused('feijun') && worst && targetEnemy.mainHand.length > p.mainHand.length) {
    return { skill: 'feijun', cardIds: [worst.id], targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('xuyou') && unused('chenglue') && p.mainHand.length >= 2) {
    return { skill: 'chenglue' };
  }
  if (hasGeneralFn('luzhi') && unused('zhenliang') && getConversion(p, 'zhenliang') === 'yang' && hasEnemyOutside) {
    const ren = p.markerPiles?.['任']?.[0];
    const needRed = ren ? isRedCardB1(ren) : true;
    const match = p.mainHand.find((c) => (needRed ? isRedCardB1(c) : isBlackCardB1(c)) && scoreCardFn(c) < 82);
    if (match) return { skill: 'zhenliang', cardIds: [match.id], targetSeat: targetEnemy.seat };
  }

  // 标准补全主动技
  if (hasGeneralFn('xuchu') && unused('luoyi') && worst && scoreCardFn(worst) < 70 && hasEnemyOutside) {
    return { skill: 'luoyi', cardIds: [worst.id] };
  }
  if (hasGeneralFn('ganning') && unused('qixi') && getSkillFlag<number>(p, 'qixiCount', 0) < 2) {
    const blk = p.mainHand.find((c) => isBlackCardB1(c) && scoreCardFn(c) < 72);
    if (blk && targetEnemy.mainHand.length > 0) return { skill: 'qixi', cardIds: [blk.id], targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('huanggai') && unused('kurou') && ownNonFlagCount >= 9 && p.mainHand.length < 5) {
    return { skill: 'kurou' };
  }
  if (hasGeneralFn('zhouyu') && unused('fanjian') && worst && scoreCardFn(worst) < 68 && hasEnemyOutside) {
    return { skill: 'fanjian', cardIds: [worst.id], targetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('daqiao') && unused('guose')) {
    const dia = p.mainHand.find((c) => c.suit === 'diamond' && scoreCardFn(c) < 80);
    const tgt = enemies.find(
      (x) =>
        !x.abolishedJudgeZone &&
        x.generalId !== 'luxun' &&
        x.generalId !== 'lukang' &&
        !x.delayTricks.some((d) => d.name === '乐不思蜀')
    );
    if (dia && tgt) return { skill: 'guose', cardIds: [dia.id], targetSeat: tgt.seat };
  }
  if (hasGeneralFn('sunshangxiang') && unused('jieyin') && p.fallenPieces.length > 0 && p.mainHand.length >= 3) {
    const sorted = [...p.mainHand].sort((a, b) => scoreCardFn(a) - scoreCardFn(b));
    return { skill: 'jieyin', cardIds: [sorted[0].id, sorted[1].id] };
  }
  if (hasGeneralFn('huatuo') && unused('qingnang') && p.fallenPieces.length > 0 && worst && scoreCardFn(worst) < 78) {
    return { skill: 'qingnang', cardIds: [worst.id] };
  }
  if (hasGeneralFn('diaochan') && unused('lijian') && worst && scoreCardFn(worst) < 75 && hasEnemyOutside) {
    if (enemies.length >= 2) {
      return { skill: 'lijian', cardIds: [worst.id], targetSeat: enemies[0].seat, secondTargetSeat: enemies[1].seat };
    }
    return { skill: 'lijian', cardIds: [worst.id], targetSeat: p.seat, secondTargetSeat: targetEnemy.seat };
  }
  if (hasGeneralFn('liubei') && unused('jijiang')) {
    const ally = players.find((x) => !x.eliminated && x.seat !== seat && !isEnemyFn(seat, x.seat));
    if (ally && ally.mainHand.some((c) => c.name === '杀' || c.name === '火杀' || c.name === '雷杀')) {
      return { skill: 'jijiang' };
    }
  }
  return null;
}
