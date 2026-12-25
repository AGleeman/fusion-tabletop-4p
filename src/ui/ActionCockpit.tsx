import React, { useEffect, useMemo, useState } from 'react';
import {
  GameAction,
  GameState,
  PIECE_META,
  SEAT_SHORT,
  Seat,
  SgsCard,
  UnoActiveColor,
  formatSeatLabel,
  isEnemy,
} from '../engine/types';
import { analyzeCombo, canBeatCombo, findAllProactiveCombos } from '../engine/doudizhu';
import { canPlayAsUno, getReversedTrickHint, UNO_COLOR_HEX, UNO_COLOR_LABEL } from '../engine/uno';
import { getCardRankOrder, rankLabel, suitSymbol } from '../engine/junzhengDeck';
import {
  SUIT_LABEL,
  formatTile,
  formatTileKey,
  getSelfActions,
  getTingTiles,
} from '../engine/mahjong';
import {
  canCardBeWuxie,
  canUseShaThisTurn,
  getBeatingCombosForPrompt,
  getEffectiveHandLimit,
  getFlagRescueOptions,
  getPendingActorSeat,
  getRemainingChessMoves,
  getRevivablePieceKinds,
  getValidEndTurnStatus,
  hasAwakened,
  hasGeneral,
  hasPendingGeneral,
  hasUsedLimited,
  hasZhangbaSha,
  isCardUsableAsSha,
  isGuicaiCard,
  isPlayableUnoReverse,
} from '../engine/gameEngine';
import { MarkerBar } from './MarkerBar';
import { ACTIVE_SKILL_UI_DEFS } from '../engine/generalSkillsMeta';
import { canExpansionCardAs } from '../engine/expansionRunner';
import {
  getMobileNonFlagNodes,
  getNonFlagNodes,
  getSeatPieceCount,
  getTrickEligibleTargets,
} from '../engine/boardTopology';
import { GENERALS } from '../engine/generals';
import { CardVisual, UnoMiniCard } from './CardVisual';
import { GeneralPortrait } from './GeneralPortrait';
import { InspectInfo, PlayerTargetSession } from './PlayerPanels';

export interface BoardTargetSession {
  cardId: string;
  trickName: '决斗' | '火攻' | '借刀杀人';
  step: 'pick_mine' | 'pick_enemy' | 'pick_armed_enemy_piece' | 'pick_victim_piece';
  sourceNodeId?: string;
  sourceSeat?: Seat;
}

interface Props {
  state: GameState;
  mySeat?: Seat;
  onDispatch: (action: GameAction) => void;
  onSelectShaCards?: (cardIds: string[]) => void;
  onArmDdzSha?: (armed: boolean) => void;
  boardTargetSession: BoardTargetSession | null;
  onStartBoardTargeting: (session: BoardTargetSession) => void;
  onCancelBoardTargeting: () => void;
  playerTargetSession: PlayerTargetSession | null;
  onStartPlayerTargeting: (session: PlayerTargetSession) => void;
  onSelectTargetSeat: (seat: Seat) => void;
  onConfirmPlayerTarget: () => void;
  onCancelPlayerTargeting: () => void;
  onInspect?: (info: InspectInfo) => void;
  officeMode: boolean;
}

function HeroEquipSlot({
  icon,
  label,
  card,
  abolished,
  onInspect,
}: {
  icon: string;
  label: string;
  card: SgsCard | null;
  abolished?: boolean;
  onInspect?: (info: InspectInfo) => void;
}) {
  return (
    <div
      className={`equip-slot ${abolished ? 'abolished' : card ? 'filled tappable' : 'empty'} hover-tip-wrap`}
      onClick={
        !abolished && card && onInspect
          ? () =>
              onInspect({
                title: `${suitSymbol(card.suit)}${rankLabel(card.rank)} ${card.name}`,
                subtitle: `装备 · ${label}`,
                description: card.description,
              })
          : undefined
      }
    >
      <span className="es-label">{icon} {label}</span>
      <span className="es-value">
        {abolished ? '🚫 已废除' : card ? `${suitSymbol(card.suit)}${rankLabel(card.rank)} ${card.name}` : '空位'}
      </span>
      {card && (
        <div className="hover-tip-card tip-above">
          <div className="ht-title">
            {suitSymbol(card.suit)}{rankLabel(card.rank)} {card.name}
          </div>
          <div className="ht-desc">{card.description}</div>
        </div>
      )}
    </div>
  );
}

export const ActionCockpit: React.FC<Props> = ({
  state,
  mySeat = 0,
  onDispatch,
  onSelectShaCards,
  onArmDdzSha,
  boardTargetSession,
  onStartBoardTargeting,
  onCancelBoardTargeting,
  playerTargetSession,
  onStartPlayerTargeting,
  onSelectTargetSeat,
  onConfirmPlayerTarget,
  onCancelPlayerTargeting,
  onInspect,
  officeMode,
}) => {
  const me = state.players[mySeat];
  const effHandLimit = getEffectiveHandLimit(me);
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [sortMode, setSortMode] = useState<'category' | 'rank'>('category');
  const [needColorPickerFor, setNeedColorPickerFor] = useState<string | null>(null);
  const [guanshiEquipSlots, setGuanshiEquipSlots] = useState<Array<'armor' | 'horsePlus' | 'horseMinus'>>([]);
  const [tuxiPickedCards, setTuxiPickedCards] = useState<Partial<Record<Seat, number>>>({});
  const [gxTopIds, setGxTopIds] = useState<string[]>([]);
  const [gxBottomIds, setGxBottomIds] = useState<string[]>([]);
  const [activeSkill, setActiveSkill] = useState<'longdan' | 'wusheng' | 'zhiheng' | 'rende' | 'zhangba' | 'ddz_sha' | null>(null);
  const [autoPickIdx, setAutoPickIdx] = useState(0);
  const [showJudgeToast, setShowJudgeToast] = useState(false);

  // Judge Flip Toast auto-hide (~2.1s)
  useEffect(() => {
    if (!state.lastJudge) {
      setShowJudgeToast(false);
      return;
    }
    setShowJudgeToast(true);
    const t = window.setTimeout(() => setShowJudgeToast(false), 2100);
    return () => window.clearTimeout(t);
  }, [state.lastJudge?.id]);

  // Reset tuxi selections when prompt appears
  useEffect(() => {
    if (state.pendingPrompt?.kind === 'TUXI_CHOICE') {
      setTuxiPickedCards({});
    }
    if (state.pendingPrompt?.kind === 'GUANXING_PICK') {
      setGxTopIds(state.pendingPrompt.cards.map((c) => c.id));
      setGxBottomIds([]);
    }
  }, [state.pendingPrompt?.kind]);

  // Auto-cancel active skill mode when turn or prompt changes
  useEffect(() => {
    setActiveSkill(null);
    onArmDdzSha?.(false);
  }, [state.currentSeat, state.pendingPrompt?.kind, onArmDdzSha]);

  // Prune stale selectedCardIds if hand cards were stolen/discarded
  useEffect(() => {
    const idSet = new Set(me.mainHand.map((c) => c.id));
    setSelectedCardIds((prev) => {
      const filtered = prev.filter((id) => idSet.has(id));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [me.mainHand]);

  const displayHand = useMemo(() => {
    const arr = [...me.mainHand];
    if (sortMode === 'category') {
      const catRank = (c: SgsCard) => {
        if (c.category === 'uno') return 2;
        if (c.category === 'poker' || c.category === 'joker') return 1;
        return 0;
      };
      arr.sort((a, b) => {
        const ca = catRank(a);
        const cb = catRank(b);
        if (ca !== cb) return ca - cb;
        return getCardRankOrder(a) - getCardRankOrder(b);
      });
    } else {
      arr.sort((a, b) => getCardRankOrder(b) - getCardRankOrder(a));
    }
    return arr;
  }, [me.mainHand, sortMode]);

  const selectedCards = useMemo(
    () => selectedCardIds.map((id) => me.mainHand.find((c) => c.id === id)).filter((c): c is SgsCard => Boolean(c)),
    [selectedCardIds, me.mainHand]
  );

  const activeCombo = useMemo(() => analyzeCombo(selectedCards), [selectedCards]);
  const endStatus = useMemo(() => getValidEndTurnStatus(state, mySeat), [state, mySeat]);
  const selfMj = useMemo(
    () =>
      getSelfActions(
        me,
        state.turnFlags.gangKaiPending ||
          (state.pendingPrompt?.kind === 'MAHJONG_GANG_DISCARD' && state.pendingPrompt.seat === mySeat)
      ),
    [me, state.turnFlags.gangKaiPending, state.pendingPrompt, mySeat]
  );
  const tingList = useMemo(
    () => (me.mahjongHand.length % 3 === 1 ? getTingTiles(me.mahjongHand, me.mahjongMelds, me.dingque) : []),
    [me.mahjongHand, me.mahjongMelds, me.dingque]
  );
  const beatingCombos = useMemo(() => getBeatingCombosForPrompt(state, mySeat), [state, mySeat]);
  const proactiveCombos = useMemo(() => findAllProactiveCombos(me.mainHand), [me.mainHand]);

  const isCardAllowedForSkill = (card: SgsCard, skill: typeof activeSkill): boolean => {
    if (!skill) return true;
    if (skill === 'longdan') {
      if (state.pendingPrompt?.kind === 'SGS_RESPONSE' && state.pendingPrompt.targetSeat === mySeat && state.pendingPrompt.reason === 'shan') {
        return card.name === '杀' || card.name === '火杀' || card.name === '雷杀';
      }
      return card.name === '闪';
    }
    if (skill === 'wusheng') {
      return card.suit === 'heart' || card.suit === 'diamond';
    }
    return true; // zhiheng / rende / zhangba accept any mainHand card
  };

  const toggleCard = (card: SgsCard) => {
    if (activeSkill && !isCardAllowedForSkill(card, activeSkill)) return;
    setSelectedCardIds((prev) => {
      let next: string[];
      if (prev.includes(card.id)) {
        next = prev.filter((x) => x !== card.id);
      } else if (activeSkill === 'longdan' || activeSkill === 'wusheng') {
        next = [card.id];
      } else if ((activeSkill === 'rende' || activeSkill === 'zhangba') && prev.length >= 2) {
        next = [prev[1], card.id];
      } else {
        next = [...prev, card.id];
      }
      if (onSelectShaCards) {
        if ((activeSkill === 'longdan' || activeSkill === 'wusheng') && next.length === 1) {
          onSelectShaCards([next[0]]);
        } else if (activeSkill === 'zhangba' && next.length === 2) {
          onSelectShaCards([next[0], next[1]]);
        } else if (!activeSkill && next.length === 1) {
          const picked = me.mainHand.find((c) => c.id === next[0]);
          onSelectShaCards(picked && isCardUsableAsSha(state, mySeat, picked) ? [picked.id] : []);
        } else if (!activeSkill && next.length === 2 && me.equipment.weapon?.name === '丈八蛇矛') {
          onSelectShaCards([next[0], next[1]]);
        } else {
          onSelectShaCards([]);
        }
      }
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedCardIds([]);
    setNeedColorPickerFor(null);
    setGuanshiEquipSlots([]);
    setActiveSkill(null);
    onArmDdzSha?.(false);
    setAutoPickIdx(0);
    onSelectShaCards?.([]);
  };

  const activateSkillMode = (mode: NonNullable<typeof activeSkill>) => {
    if (activeSkill === mode) {
      setActiveSkill(null);
      onArmDdzSha?.(false);
      setSelectedCardIds([]);
      onSelectShaCards?.([]);
      return;
    }
    setActiveSkill(mode);
    onArmDdzSha?.(mode === 'ddz_sha');
    setSelectedCardIds([]);
    onSelectShaCards?.([]);
    setNeedColorPickerFor(null);
    onCancelPlayerTargeting();
  };

  const handleAutoSelectCombo = (combos: SgsCard[][]) => {
    if (combos.length === 0) return;
    const pick = combos[autoPickIdx % combos.length];
    setSelectedCardIds(pick.map((c) => c.id));
    onSelectShaCards?.([]);
    setAutoPickIdx((idx) => (idx + 1) % combos.length);
  };

  const enemies = state.players.filter((p) => !p.eliminated && isEnemy(mySeat, p.seat));
  const ally = state.players.find((p) => !p.eliminated && !isEnemy(mySeat, p.seat) && p.seat !== mySeat);
  const singleCard = selectedCards.length === 1 ? selectedCards[0] : null;
  const aliveSeats = state.players.filter((p) => !p.eliminated).map((p) => p.seat);

  const isMyMainTurn = !state.pendingPrompt && state.currentSeat === mySeat && state.turnPhase === 'action';
  const isMyEndMahjong = !state.pendingPrompt && state.currentSeat === mySeat && state.turnPhase === 'end_mahjong';
  const prompt = state.pendingPrompt;
  const isMyDdzChain = prompt?.kind === 'DDZ_CHAIN' && prompt.chain.pendingSeat === mySeat;
  const isMyPengDiscard = prompt?.kind === 'MAHJONG_PENG_DISCARD' && prompt.seat === mySeat;
  const isMyMoqieDiscard = prompt?.kind === 'MAHJONG_MOQIE_DISCARD' && prompt.seat === mySeat;
  const isMyGangDiscard = prompt?.kind === 'MAHJONG_GANG_DISCARD' && prompt.seat === mySeat;
  const isMyFlagDying = prompt?.kind === 'FLAG_DYING_RESCUE' && prompt.queue[0] === mySeat;
  const isMyDiscardHand = prompt?.kind === 'DISCARD_HAND' && prompt.seat === mySeat;
  const myMjClaimOpt =
    prompt?.kind === 'MAHJONG_CLAIM' && !prompt.decidedSeats.includes(mySeat)
      ? prompt.options.find((o) => o.seat === mySeat) ?? null
      : null;
  const isMyMjClaim = prompt?.kind === 'MAHJONG_CLAIM' && myMjClaimOpt !== null;
  const isMySgsResp = prompt?.kind === 'SGS_RESPONSE' && prompt.targetSeat === mySeat;
  const isMyTrickReverse = prompt?.kind === 'SGS_TRICK_REVERSE' && prompt.targetSeat === mySeat;
  const isMyMissile = prompt?.kind === 'MISSILE_TARGET' && prompt.queue[0] === mySeat;
  const isMyPickOutside = prompt?.kind === 'PICK_OUTSIDE_PIECE' && prompt.pickerSeat === mySeat;
  const isMyScout = prompt?.kind === 'SCOUT_PIECE_PICK' && prompt.pickerSeat === mySeat;
  const isMyHuogongShow = prompt?.kind === 'HUOGONG_SHOW' && prompt.targetSeat === mySeat;
  const isMyHuogong = prompt?.kind === 'HUOGONG_DISCARD' && prompt.casterSeat === mySeat;
  const isWuguVisible = prompt?.kind === 'WUGU_PICK';
  const isMyWugu = prompt?.kind === 'WUGU_PICK' && prompt.queue[0] === mySeat;
  const isMyZonePick = prompt?.kind === 'TRICK_ZONE_PICK' && prompt.casterSeat === mySeat;
  const isMyGuanshi = prompt?.kind === 'GUANSHI_AXE' && prompt.attackerSeat === mySeat;
  const isMyCixiong = prompt?.kind === 'CIXIONG_CHOICE' && prompt.targetSeat === mySeat;
  const isMyQilin = prompt?.kind === 'QILIN_HORSE_PICK' && prompt.attackerSeat === mySeat;
  const isMyRevivePick = prompt?.kind === 'REVIVE_PIECE_PICK' && prompt.pickerSeat === mySeat;
  const isMyReviveNode = prompt?.kind === 'REVIVE_NODE_PICK' && prompt.pickerSeat === mySeat;
  const isMySacrificePiece = prompt?.kind === 'SACRIFICE_PIECE_PICK' && prompt.seat === mySeat;
  const isMyPindianPick =
    prompt?.kind === 'PINDIAN_PICK' &&
    (prompt.step === 'initiator' ? prompt.initiatorSeat : prompt.targetSeat) === mySeat;
  const isMyGuicai = prompt?.kind === 'SIMAYI_GUICAI' && prompt.simayiSeat === mySeat;
  const isMyGuanxing = prompt?.kind === 'GUANXING_PICK' && prompt.seat === mySeat;
  const isMyTuxi = prompt?.kind === 'TUXI_CHOICE' && prompt.seat === mySeat;

  const hasDuelTarget =
    getNonFlagNodes(state.board, mySeat).length > 0 &&
    enemies.some(
      (e) =>
        !(state.enableGenerals && e.generalId === 'zhugeliang' && e.mainHand.length === 0) &&
        getTrickEligibleTargets(state.board, e.seat).length > 0
    );
  const hasHuogongTarget = enemies.some(
    (e) => e.mainHand.length > 0 && getTrickEligibleTargets(state.board, e.seat).length > 0
  );
  const hasJiedaoTarget = enemies.some(
    (e) =>
      e.equipment.weapon !== null &&
      getMobileNonFlagNodes(state.board, e.seat).length > 0 &&
      state.players.some((y) => !y.eliminated && y.seat !== e.seat && getTrickEligibleTargets(state.board, y.seat).length > 0)
  );
  const isSingleSha = Boolean(singleCard && (singleCard.name === '杀' || singleCard.name === '火杀' || singleCard.name === '雷杀'));
  const isSinglePeach = Boolean(singleCard && singleCard.name === '桃');
  const isSingleWine = Boolean(singleCard && singleCard.name === '酒');
  const hasRevivableTarget =
    getRevivablePieceKinds(state, mySeat).length > 0 ||
    Boolean(ally && getRevivablePieceKinds(state, ally.seat).length > 0);

  const canSingleSgs =
    isMyMainTurn &&
    !me.leBuSiShuActive &&
    singleCard !== null &&
    singleCard.category !== 'uno' &&
    singleCard.category !== 'joker' &&
    singleCard.category !== 'poker' &&
    !isSingleSha &&
    (!isSinglePeach || hasRevivableTarget) &&
    (!isSingleWine || !state.turnFlags.usedWineThisTurn || me.extraBasicBonus > 0);

  const canSingleUno =
    isMyMainTurn &&
    !me.leBuSiShuActive &&
    singleCard !== null &&
    canPlayAsUno(singleCard, state.unoTopCard, state.unoActiveColor);

  const canPlayDdz =
    selectedCards.length > 0 &&
    activeCombo !== null &&
    (
      (isMyMainTurn && !me.leBuSiShuActive) ||
      (isMyDdzChain && canBeatCombo(prompt.chain.activeCombo, activeCombo))
    );

  const handleUnoPlayClick = (card: SgsCard) => {
    if (card.unoColor === 'wild') {
      setNeedColorPickerFor(card.id);
      return;
    }
    onDispatch({ type: 'PLAY_UNO_CARD', seat: mySeat, cardId: card.id });
    clearSelection();
  };

  const handleConfirmUnoColor = (color: UnoActiveColor) => {
    if (!needColorPickerFor) return;
    onDispatch({ type: 'PLAY_UNO_CARD', seat: mySeat, cardId: needColorPickerFor, chosenColor: color });
    clearSelection();
  };

  const genDef = GENERALS[me.generalId];
  const unlimitedSha =
    me.equipment.weapon?.name === '诸葛连弩' ||
    (state.enableGenerals && me.generalId === 'zhangfei');
  const myPieceCount = getSeatPieceCount(state.board, mySeat);

  const canUseZhiheng = isMyMainTurn && !me.leBuSiShuActive && state.enableGenerals && me.generalId === 'sunquan' && !me.usedSkillThisTurn && me.mainHand.length > 0;
  const canUseRende = isMyMainTurn && !me.leBuSiShuActive && state.enableGenerals && me.generalId === 'liubei' && !me.usedSkillThisTurn && me.mainHand.length > 0;
  const canBtnLongdan =
    state.enableGenerals &&
    me.generalId === 'zhaoyun' &&
    ((isMyMainTurn && !me.leBuSiShuActive && canUseShaThisTurn(state, mySeat) && me.mainHand.some((c) => c.name === '闪')) ||
      (isMySgsResp && prompt.reason === 'shan' && me.mainHand.some((c) => c.name === '杀' || c.name === '火杀' || c.name === '雷杀')) ||
      (isMySgsResp && prompt.reason === 'sha' && me.mainHand.some((c) => c.name === '闪')));
  const canBtnWusheng =
    state.enableGenerals &&
    me.generalId === 'guanyu' &&
    ((isMyMainTurn && !me.leBuSiShuActive && canUseShaThisTurn(state, mySeat) && me.mainHand.some((c) => c.suit === 'heart' || c.suit === 'diamond')) ||
      (isMySgsResp && prompt.reason === 'sha' && me.mainHand.some((c) => c.suit === 'heart' || c.suit === 'diamond')));
  const canBtnZhangba =
    me.equipment.weapon?.name === '丈八蛇矛' &&
    me.mainHand.length >= 2 &&
    ((isMyMainTurn && !me.leBuSiShuActive && canUseShaThisTurn(state, mySeat)) ||
      (isMySgsResp && prompt.reason === 'sha'));

  const pendingActor = getPendingActorSeat(state);

  return (
    <div className="cockpit">
      {state.turn > 0 && state.phase === 'playing' && (
        <div
          className={`turn-banner-strip ${
            pendingActor === mySeat
              ? 'is-my-resp'
              : pendingActor !== null
                ? 'is-waiting'
                : state.currentSeat === mySeat
                  ? 'is-my-turn'
                  : 'is-waiting'
          }`}
        >
          {pendingActor === mySeat
            ? `⚡ 请你立即响应当前结算（${SEAT_SHORT[mySeat]}军）`
            : pendingActor !== null
              ? `⏳ 等待 ${formatSeatLabel(pendingActor, mySeat, state.players[pendingActor].isBot, state.players[pendingActor].name)} 响应中…`
              : state.currentSeat === mySeat
                ? `🟢 轮到你行动（第 ${state.turn} 回合 · ${SEAT_SHORT[mySeat]}军 · ${state.turnPhase === 'end_mahjong' ? '结束阶段：必打 1 张麻将' : '出牌与移棋阶段'}）`
                : `⏳ 当前为 ${formatSeatLabel(state.currentSeat, mySeat, state.players[state.currentSeat].isBot, state.players[state.currentSeat].name)} 的回合（第 ${state.turn} 回合），请等待对方行动…`}
        </div>
      )}

      {/* Status & Turn Checklist Strip */}
      <div className="status-strip">
        <div className="status-left">
          <span className="dir-badge">
            {state.turnDirection === 1 ? '↻ 顺时针' : '↺ 逆时针'}
          </span>
          <span className="mult-badge">倍率 ×{state.multiplier}</span>
          <div
            className="uno-last-card"
            style={{ borderColor: officeMode ? '#64748b' : UNO_COLOR_HEX[state.unoActiveColor] }}
            title="上次打出的 UNO 牌（仅数字牌 2-9 及 UNO 牌可按 UNO 出牌）"
          >
            <span className="uno-last-label">上次UNO牌</span>
            {state.unoTopCard ? (
              <UnoMiniCard card={state.unoTopCard} officeMode={officeMode} />
            ) : (
              <span className="uno-mini-txt">无</span>
            )}
            <span className="uno-last-meta">
              <strong style={{ color: officeMode ? '#334155' : UNO_COLOR_HEX[state.unoActiveColor] }}>
                {UNO_COLOR_LABEL[state.unoActiveColor]}
              </strong>
              {' · '}
              {state.unoLastPlayedBy !== null ? `由${SEAT_SHORT[state.unoLastPlayedBy]}军出` : '开局翻牌'}
            </span>
          </div>
          {me.extraBasicBonus > 0 && (
            <span className="next-turn-badge" title="斗地主无人能接奖励可跨回合叠加，每消耗 1 层可自由选择：杀/闪/酒/桃/额外移动/麻将摸切！">
              ✨ 斗地主叠层 ×{me.extraBasicBonus}
            </span>
          )}
          {me.unoStack > 0 && (
            <span className="uno-ok-badge" title="每喊一次 UNO 获得 1 层：手牌上限 +1，且可自由当作 🍑桃 或 🍶酒 使用！">
              🎴 UNO叠层 ×{me.unoStack} (+{me.unoStack}上限)
            </span>
          )}
          {isMyMainTurn && (state.turnFlags.caocaoExtraFreeSha ?? 0) > 0 && (
            <span className="next-turn-badge" title="曹操【奸雄】受无牌之杀受损，本回合可额外出杀进攻！">
              👑 奸雄额外杀 ×{state.turnFlags.caocaoExtraFreeSha}
            </span>
          )}
          {(me.caocaoBonusSha ?? 0) > 0 && (
            <span className="next-turn-badge" title="曹操【奸雄】蓄杀：到己方回合时可额外出杀进攻！">
              👑 奸雄蓄杀 ×{me.caocaoBonusSha}（下回合生效）
            </span>
          )}
          {me.engineerBuffRounds > 0 && (
            <span className="buff-badge">
              {me.engineerBuffRounds >= 999 ? '✈️ 全军永久工兵化' : `✈️ 全体工兵化 (${me.engineerBuffRounds}回)`}
            </span>
          )}
          {state.currentSeat === mySeat && me.leBuSiShuActive && (
            <span className="skip-badge">🎭 乐不思蜀：禁出牌/禁移棋</span>
          )}
          {state.currentSeat === mySeat && me.bingLiangActive && (
            <span className="skip-badge">🌾 兵粮寸断：禁摸牌/禁摸弃麻将</span>
          )}
          {me.chained && <span className="chain-badge">⛓ 我方连环</span>}
          {me.wineActive && <span className="wine-badge">🍶 酒强化(师长以下+1级)</span>}
        </div>

        <div className="checklist-row">
          {(() => {
            const remMoves = state.currentSeat === mySeat ? getRemainingChessMoves(state, mySeat) : 0;
            const leLocked = state.currentSeat === mySeat && me.leBuSiShuActive;
            return (
              <span className={`check-pill ${leLocked || state.turnFlags.movedPiece ? 'done' : ''}`}>
                {leLocked ? '🎭 禁移棋(乐)' : `${state.turnFlags.movedPiece ? '✓' : '○'} 军棋移动${remMoves > 0 ? ` (可移${remMoves}次)` : ''}`}
              </span>
            );
          })()}
          <span className={`check-pill ${canUseShaThisTurn(state, mySeat) ? 'free' : ''}`}>
            ⚔ 杀:{unlimitedSha ? '∞' : `${Math.max(0, 1 - state.turnFlags.playedShaCount)}/1`}
          </span>
          <span className={`check-pill ${!state.turnFlags.usedWineThisTurn ? 'free' : ''}`}>
            🍶 酒:{state.turnFlags.usedWineThisTurn ? '0/1' : '1/1'}
          </span>
          <span className={`check-pill ${(state.currentSeat === mySeat && me.bingLiangActive) || state.turnFlags.discardedMahjong ? 'done' : ''}`}>
            {state.currentSeat === mySeat && me.bingLiangActive
              ? '🌾 免麻将(兵)'
              : `${state.turnFlags.discardedMahjong ? '✓' : '○'} 麻将出牌`}
          </span>
          <button
            className={`btn btn-sm ${endStatus.canEnd ? 'btn-primary' : ''}`}
            disabled={!endStatus.canEnd}
            onClick={() => {
              onDispatch({ type: 'END_TURN', seat: mySeat });
              clearSelection();
            }}
            title={
              isMyDiscardHand
                ? '请先在下方主手牌中选择需要弃置的多余手牌'
                : endStatus.inEndMahjong
                  ? '请在下方打出 1 张麻将牌以结束回合'
                  : endStatus.missingChess
                    ? '请先移动 1 枚军棋'
                    : me.bingLiangActive
                      ? '结束出牌阶段 → 自选弃牌（兵粮寸断跳过麻将摸弃）'
                      : '结束出牌阶段 → 自选弃牌（按武将上限）→ 回合结束阶段打 1 张麻将'
            }
          >
            {isMyDiscardHand
              ? '弃牌阶段…'
              : endStatus.inEndMahjong
                ? '等待打麻将…'
                : me.bingLiangActive
                  ? '结束出牌 → 弃牌/过回合'
                  : '结束出牌 → 弃牌/打麻将'}
          </button>
        </div>
      </div>

      {/* Judge Flip Toast (animated in normal mode, flat in officeMode) */}
      {showJudgeToast && state.lastJudge && (() => {
        const j = state.lastJudge;
        const shown = j.replacedCard ?? j.judgeCard;
        return (
          <div className={`judge-flip-toast ${j.hit ? 'ok' : 'bad'} ${officeMode ? 'flat' : 'flip-in'}`}>
            <div className="judge-card-badge">
              <span className={`judge-suit ${shown.suit === 'heart' || shown.suit === 'diamond' ? 'red' : 'blk'}`}>
                {suitSymbol(shown.suit)}{rankLabel(shown.rank)}
              </span>
              <strong>{shown.name}</strong>
            </div>
            <div className="judge-meta">
              <span className="judge-title">
                ⚖ {SEAT_SHORT[j.targetSeat]}军【{j.trickName}】判定
                {j.replacedCard && j.replacedBySeat !== undefined && (
                  <em className="guicai-tag"> · {SEAT_SHORT[j.replacedBySeat]}军司马懿改判</em>
                )}
              </span>
              <span className="judge-result">{j.resultText}</span>
            </div>
          </div>
        );
      })()}

      {/* 司马懿【鬼才】 / 张角【鬼道】 Judge Replace Prompt */}
      {isMyGuicai && (() => {
        const isGuidao = prompt.modifierKind === 'guidao';
        const isBlackCard = (c: SgsCard) =>
          c.suit === 'spade' || c.suit === 'club' || (c.suit === 'uno' && (c.unoColor === 'blue' || c.unoColor === 'green'));
        const guicaiCards = me.mainHand.filter((c) => isGuicaiCard(c) && (!isGuidao || isBlackCard(c)));
        return (
          <div className="prompt-banner sgs guicai-banner">
            <div>
              <strong>{isGuidao ? '⚡ 张角【鬼道】改判：' : '👑 司马懿【鬼才】改判：'}</strong>
              {SEAT_SHORT[prompt.judgeTargetSeat]}军【{prompt.trickName}】翻出判定牌{' '}
              <strong className="judge-inline-card">
                {suitSymbol(prompt.judgeCard.suit)}{rankLabel(prompt.judgeCard.rank)} {prompt.judgeCard.name}
              </strong>
              （{isGuidao ? `须选黑色牌替换并收回原判定牌` : `可用任意三国杀牌或扑克牌替换`}，共 {guicaiCards.length} 张可用）：
            </div>
            <div className="prompt-actions">
              {guicaiCards.map((c) => (
                <button
                  key={c.id}
                  className="btn btn-sm btn-gold"
                  onClick={() => onDispatch({ type: 'RESPOND_GUICAI', seat: mySeat, cardId: c.id })}
                >
                  {suitSymbol(c.suit)}{rankLabel(c.rank)} {c.name}
                  {c.category === 'poker' ? '(扑克)' : ''}
                </button>
              ))}
              <button
                className="btn btn-sm"
                onClick={() => onDispatch({ type: 'RESPOND_GUICAI', seat: mySeat })}
              >
                不改判
              </button>
            </div>
          </div>
        );
      })()}

      {/* 太阳神三国杀 5-Card 【观星】 Modal */}
      {isMyGuanxing && (() => {
        const byId = new Map(prompt.cards.map((c) => [c.id, c]));
        const moveToBottom = (id: string) => {
          setGxTopIds((prev) => prev.filter((x) => x !== id));
          setGxBottomIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
        };
        const moveToTop = (id: string) => {
          setGxBottomIds((prev) => prev.filter((x) => x !== id));
          setGxTopIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
        };
        const shiftTop = (idx: number, delta: -1 | 1) => {
          setGxTopIds((prev) => {
            const j = idx + delta;
            if (j < 0 || j >= prev.length) return prev;
            const next = [...prev];
            [next[idx], next[j]] = [next[j], next[idx]];
            return next;
          });
        };
        const shiftBottom = (idx: number, delta: -1 | 1) => {
          setGxBottomIds((prev) => {
            const j = idx + delta;
            if (j < 0 || j >= prev.length) return prev;
            const next = [...prev];
            [next[idx], next[j]] = [next[j], next[idx]];
            return next;
          });
        };
        const isRedS = (c: SgsCard) =>
          c.suit === 'heart' || c.suit === 'diamond' || (c.suit === 'uno' && (c.unoColor === 'red' || c.unoColor === 'yellow'));
        return (
          <div className="modal-backdrop">
            <div className="modal-card guanxing-panel">
              <div className="modal-head">
                <h2>🌟 诸葛亮【观星】（牌堆顶 {prompt.cards.length} 张）</h2>
              </div>
              <p className="dice-note">
                参考太阳神三国杀规则：调整牌堆顶顺序（从左到右依次判定/摸取），点击箭头左右排序，点击 <strong>⬇置底 / ⬆置顶</strong> 分配到底部！
                {prompt.pendingDelays.length > 0 && ` 当前判定区有：${prompt.pendingDelays.map((d) => `【${d.name}】`).join('、')}，最左侧第1张将率先用于判定。`}
              </p>
              <div className="guanxing-section">
                <div className="guanxing-label">⬆ 牌堆顶（{gxTopIds.length} 张 · 左起先摸/先判）</div>
                <div className="guanxing-row">
                  {gxTopIds.length === 0 && <span className="gx-empty">（空 — 所有牌将置于牌堆底）</span>}
                  {gxTopIds.map((id, idx) => {
                    const c = byId.get(id);
                    if (!c) return null;
                    return (
                      <div key={id} className={`gx-card ${isRedS(c) ? 'red' : 'black'}`}>
                        <div className="gx-card-idx">顶#{idx + 1}</div>
                        <div className="gx-card-face">{suitSymbol(c.suit)}{rankLabel(c.rank)}</div>
                        <div className="gx-card-name">{c.name}</div>
                        <div className="gx-card-actions">
                          <button type="button" className="btn btn-xs" disabled={idx === 0} onClick={() => shiftTop(idx, -1)}>◀</button>
                          <button type="button" className="btn btn-xs btn-gold" onClick={() => moveToBottom(id)}>⬇底</button>
                          <button type="button" className="btn btn-xs" disabled={idx === gxTopIds.length - 1} onClick={() => shiftTop(idx, 1)}>▶</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="guanxing-section">
                <div className="guanxing-label">⬇ 牌堆底（{gxBottomIds.length} 张）</div>
                <div className="guanxing-row bottom">
                  {gxBottomIds.length === 0 && <span className="gx-empty">（未置底任何牌）</span>}
                  {gxBottomIds.map((id, idx) => {
                    const c = byId.get(id);
                    if (!c) return null;
                    return (
                      <div key={id} className={`gx-card ${isRedS(c) ? 'red' : 'black'}`}>
                        <div className="gx-card-idx">底#{idx + 1}</div>
                        <div className="gx-card-face">{suitSymbol(c.suit)}{rankLabel(c.rank)}</div>
                        <div className="gx-card-name">{c.name}</div>
                        <div className="gx-card-actions">
                          <button type="button" className="btn btn-xs" disabled={idx === 0} onClick={() => shiftBottom(idx, -1)}>◀</button>
                          <button type="button" className="btn btn-xs btn-primary" onClick={() => moveToTop(id)}>⬆顶</button>
                          <button type="button" className="btn btn-xs" disabled={idx === gxBottomIds.length - 1} onClick={() => shiftBottom(idx, 1)}>▶</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="prompt-actions" style={{ marginTop: 12, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-gold"
                  onClick={() => {
                    onDispatch({
                      type: 'RESPOND_GUANXING',
                      seat: mySeat,
                      topCardIds: gxTopIds,
                      bottomCardIds: gxBottomIds,
                    });
                  }}
                >
                  ✨ 确认观星顺序
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 张辽【突袭】Draw-Phase Animated Card-Back Steal Modal */}
      {isMyTuxi && (() => {
        const pickedSeats = Object.keys(tuxiPickedCards).map((k) => Number(k) as Seat);
        const drawCount = Math.max(0, 4 - pickedSeats.length);
        const toggleEnemyCard = (es: Seat, idx: number) => {
          setTuxiPickedCards((prev) => {
            if (prev[es] === idx) {
              const next = { ...prev };
              delete next[es];
              return next;
            }
            const next = { ...prev };
            if (!(es in next) && Object.keys(next).length >= prompt.maxTargets) {
              const firstKey = Object.keys(next)[0];
              if (firstKey !== undefined) delete next[Number(firstKey) as Seat];
            }
            next[es] = idx;
            return next;
          });
        };
        return (
          <div className="modal-backdrop">
            <div className="modal-card tuxi-pick-modal">
              <div className="modal-head">
                <h2>👑 张辽【突袭】— 自选抽取暗牌</h2>
                <span className="modal-pill">
                  已选 {pickedSeats.length}/{prompt.maxTargets} · 另摸 {drawCount} 张
                </span>
              </div>
              <p className="dice-note">
                点击对手手牌中的任意一张<strong>牌背</strong>即可锁定要抽取的位置（最多从 {prompt.maxTargets} 名对手各抽 1 张）：
              </p>
              <div className="tuxi-targets-list">
                {prompt.eligibleTargets.map((es) => {
                  const ep = state.players[es];
                  const chosenIdx = tuxiPickedCards[es];
                  return (
                    <div key={es} className={`tuxi-target-row ${chosenIdx !== undefined ? 'has-pick' : ''}`}>
                      <div className="tuxi-target-meta">
                        <strong>{SEAT_SHORT[es]}军</strong>
                        <span className="zone-count">手牌 {ep.mainHand.length}</span>
                        {chosenIdx !== undefined && (
                          <span className="tuxi-picked-badge">已选 #{chosenIdx + 1}</span>
                        )}
                      </div>
                      <div className="facedown-pick-row sm">
                        {ep.mainHand.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            className={`facedown-pick-card sm ${chosenIdx === idx ? 'picked' : ''}`}
                            style={{ animationDelay: `${idx * 40}ms` }}
                            onClick={() => toggleEnemyCard(es, idx)}
                            title={`抽取 ${SEAT_SHORT[es]}军第 ${idx + 1} 张手牌`}
                          >
                            <span className="fd-seal">{officeMode ? '牌' : '突'}</span>
                            <span className="fd-idx">#{idx + 1}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="prompt-actions modal-footer-actions">
                <button
                  className="btn btn-sm btn-gold"
                  disabled={pickedSeats.length === 0}
                  onClick={() => {
                    onDispatch({
                      type: 'RESPOND_TUXI',
                      seat: mySeat,
                      targetSeats: pickedSeats,
                      handIndices: tuxiPickedCards,
                    });
                    setTuxiPickedCards({});
                  }}
                >
                  确认突袭 (偷{pickedSeats.length}·摸{drawCount})
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    onDispatch({ type: 'RESPOND_TUXI', seat: mySeat, targetSeats: [] });
                    setTuxiPickedCards({});
                  }}
                >
                  放弃突袭，正常摸4张
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Flexible 1-Stack Dou Dizhu Choice Bar (额外移棋已默认赠送，叠层可当 杀/闪/酒/桃/摸切) */}
      {isMyMainTurn && !me.leBuSiShuActive && me.extraBasicBonus > 0 && (
        <div className="ddz-stack-bar">
          <span className="ddz-stack-label">✨ 斗地主叠层 ×{me.extraBasicBonus}（已默认+1额外移棋，每层可当）：</span>
          <button
            className={`btn btn-xs ${activeSkill === 'ddz_sha' ? 'btn-danger' : 'btn-gold'}`}
            onClick={() => activateSkillMode('ddz_sha')}
            title="消耗 1 层虚拟【杀】：点击棋盘我方棋子 → 敌方棋子进攻吃子"
          >
            ⚔ 当杀进攻 (-1)
          </button>
          <span className="check-pill free" title="受到杀/万箭/借刀响应时，直接点击【耗1叠层当闪】抵消">
            🛡 可当闪 (-1)
          </span>
          <button
            className="btn btn-xs"
            onClick={() => onDispatch({ type: 'USE_DDZ_STACK', seat: mySeat, effect: 'wine' })}
            title="消耗 1 层视为使用【酒】（下次杀师长以下+1级）"
          >
            🍶 当酒 (-1)
          </button>
          <button
            className="btn btn-xs"
            disabled={!hasRevivableTarget}
            onClick={() => onDispatch({ type: 'USE_DDZ_STACK', seat: mySeat, effect: 'peach' })}
            title="消耗 1 层视为使用【桃】复活 1 枚阵亡棋子"
          >
            🍑 当桃复活 (-1)
          </button>
          <button
            className="btn btn-xs"
            disabled={me.bingLiangActive}
            onClick={() => onDispatch({ type: 'USE_DDZ_STACK', seat: mySeat, effect: 'moqie' })}
            title={me.bingLiangActive ? '兵粮寸断生效期间不可摸弃麻将' : '消耗 1 层进行额外麻将换牌（先打 1 张再摸 1 张，保持 14/11 张可自摸胡！）'}
          >
            🀄 换牌摸切 (-1)
          </button>
        </div>
      )}

      {/* UNO Stack Bar (每喊一次 UNO +1 层，手牌上限 +1 且可当 桃 或 酒 使用) */}
      {isMyMainTurn && !me.leBuSiShuActive && me.unoStack > 0 && (
        <div className="uno-stack-bar">
          <span className="uno-stack-label">🎴 UNO叠层 ×{me.unoStack}（手牌上限 +{me.unoStack}，每层可当）：</span>
          <button
            className="btn btn-xs btn-uno"
            disabled={!hasRevivableTarget}
            onClick={() => onDispatch({ type: 'USE_UNO_STACK', seat: mySeat, effect: 'peach' })}
            title="消耗 1 层 UNO 叠层视为使用【桃】复活阵亡棋子（可自选）"
          >
            🍑 当桃复活 (-1)
          </button>
          <button
            className="btn btn-xs"
            onClick={() => onDispatch({ type: 'USE_UNO_STACK', seat: mySeat, effect: 'wine' })}
            title="消耗 1 层 UNO 叠层视为使用【酒】（下次杀师长以下+1级）"
          >
            🍶 当酒 (-1)
          </button>
        </div>
      )}

      {/* Contextual Interactive Prompt Banners */}
      {isMyDiscardHand && (
        <div className="prompt-banner sgs">
          <div>
            <strong>🃏 弃牌阶段：</strong>
            请点击下方主手牌选择 <strong>{prompt.requiredCount}</strong> 张弃置（已选{' '}
            <strong>{selectedCardIds.length}/{prompt.requiredCount}</strong>，手牌上限 {effHandLimit}
            {me.unoStack > 0 ? ` = 基础${me.handLimit}+UNO叠层${me.unoStack}` : ''}）
          </div>
          <div className="prompt-actions">
            <button
              className="btn btn-sm btn-danger"
              disabled={selectedCardIds.length !== prompt.requiredCount}
              onClick={() => {
                onDispatch({ type: 'DISCARD_MAIN_CARDS', seat: mySeat, cardIds: selectedCardIds });
                clearSelection();
              }}
            >
              确认弃置 ({selectedCardIds.length}/{prompt.requiredCount})
            </button>
            <button
              className="btn btn-sm"
              onClick={() => {
                const tail = displayHand.slice(-prompt.requiredCount).map((c) => c.id);
                setSelectedCardIds(tail);
              }}
            >
              自动选末 {prompt.requiredCount} 张
            </button>
          </div>
        </div>
      )}

      {isMyEndMahjong && (
        <div className="prompt-banner mj">
          <strong>🀄 回合结束阶段（任何技能不可跳过）：请直接点击下方 1 张麻将牌打出以结束本回合！</strong>
        </div>
      )}

      {isMyMissile && (
        <div className="prompt-banner missile">
          <strong>🚀 {prompt.sourceReason}！请点击上方棋盘任意 1 枚敌方棋子发射导弹（剩余 {prompt.queue.filter((s) => s === mySeat).length} 发）！</strong>
        </div>
      )}

      {boardTargetSession && (
        <div className="prompt-banner sgs">
          <div>
            <strong>
              🎯 【{boardTargetSession.trickName}】选子中：
            </strong>
            {boardTargetSession.step === 'pick_mine' && '第 1 步：请点击棋盘上 1 枚我方参战棋子（营内棋子也可出战，败者阵亡）'}
            {boardTargetSession.step === 'pick_enemy' &&
              (boardTargetSession.trickName === '决斗'
                ? '第 2 步：请点击棋盘上 1 枚敌方营外棋子作为决斗对手！'
                : '请点击棋盘上 1 枚【有手牌敌方】的营外棋子发动火攻（不翻开暗棋）！')}
            {boardTargetSession.step === 'pick_armed_enemy_piece' && '第 1 步：请点击棋盘上【装备了武器敌方】的 1 枚可移动棋子（借他的刀）'}
            {boardTargetSession.step === 'pick_victim_piece' && '第 2 步：请点击棋盘上另一方 1 枚营外棋子（令其原地对碰）！'}
          </div>
          <div className="prompt-actions">
            <button className="btn btn-sm" onClick={onCancelBoardTargeting}>取消选子</button>
          </div>
        </div>
      )}

      {isMyPickOutside && (
        <div className="prompt-banner missile">
          <strong>
            🎯 {prompt.reason}：请点击上方棋盘{' '}
            {prompt.targetSeat === 'any_enemy' ? '任意敌军' : `${SEAT_SHORT[prompt.targetSeat]}军`}
            高亮的前线营外棋子予以消灭（行营与后两排受保护，剩余 {prompt.remainingCount} 枚）！
          </strong>
        </div>
      )}

      {isMyScout && (
        <div className="prompt-banner ddz">
          <strong>
            🔍 【{prompt.reason}】侦察暗棋：请点击上方棋盘高亮的敌方暗棋自选翻开查看（剩余 {prompt.remainingCount} 枚）！
          </strong>
        </div>
      )}

      {isMyHuogongShow && (
        <div className="modal-backdrop">
          <div className="modal-card huogong-show-modal">
            <div className="modal-head">
              <h2>🔥 火攻 — 自选展示 1 张手牌</h2>
              <span className="modal-pill">{SEAT_SHORT[prompt.casterSeat]}军发起</span>
            </div>
            <p className="dice-note">
              请选择你要展示给 <strong>{SEAT_SHORT[prompt.casterSeat]}军</strong> 的 1 张手牌（若对方弃置同花色主牌将点燃消灭你被锁定的棋子）：
            </p>
            <div className="wugu-card-grid">
              {me.mainHand.map((c, idx) => (
                <div
                  key={c.id}
                  className="wugu-deal-slot"
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  <CardVisual
                    card={c}
                    officeMode={officeMode}
                    onClick={() => onDispatch({ type: 'SHOW_HUOGONG_CARD', seat: mySeat, cardId: c.id })}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {isMyHuogong && (() => {
        const shown = prompt.shownCard;
        const matchCards = me.mainHand.filter((c) =>
          shown.suit === 'uno'
            ? c.unoColor === shown.unoColor && shown.unoColor !== 'wild'
            : c.suit === shown.suit
        );
        const matchLabel = shown.suit === 'uno' ? UNO_COLOR_LABEL[shown.unoColor] : suitSymbol(shown.suit);
        return (
          <div className="prompt-banner sgs huogong-banner">
            <div className="huogong-reveal-visual">
              <div className="huogong-shown-card">
                <CardVisual card={shown} officeMode={officeMode} />
              </div>
              <div className="huogong-reveal-box">
                <strong>🔥 火攻展示：</strong>
                {SEAT_SHORT[prompt.targetSeat]}军展示了 <strong>{suitSymbol(shown.suit)}{rankLabel(shown.rank)} {shown.name}</strong>
                （须弃置同花色 <strong>{matchLabel}</strong> 主牌才能点燃消灭目标棋子！）
              </div>
            </div>
            <div className="prompt-actions">
              {matchCards.slice(0, 4).map((c) => (
                <button
                  key={c.id}
                  className="btn btn-sm btn-danger"
                  onClick={() => onDispatch({ type: 'RESPOND_HUOGONG', seat: mySeat, discardCardId: c.id })}
                >
                  弃置 {suitSymbol(c.suit)}{rankLabel(c.rank)} {c.name} 点燃！
                </button>
              ))}
              <button
                className="btn btn-sm"
                onClick={() => onDispatch({ type: 'RESPOND_HUOGONG', seat: mySeat })}
              >
                {matchCards.length === 0 ? '无同花色，放弃' : '放弃火攻'}
              </button>
            </div>
          </div>
        );
      })()}

      {isWuguVisible && (
        <div className="modal-backdrop">
          <div className="modal-card wugu-pick-modal">
            <div className="modal-head">
              <h2>🌾 五谷丰登 — 轮流挑选</h2>
              <span className={`modal-pill ${isMyWugu ? 'active' : ''}`}>
                {isMyWugu ? '轮到你选牌！' : `正在等待 ${SEAT_SHORT[prompt.queue[0]]}军选牌`}
              </span>
            </div>
            <div className="wugu-queue-bar">
              {prompt.queue.map((s, idx) => (
                <span key={`${s}_${idx}`} className={`wugu-q-pill ${idx === 0 ? 'now' : ''}`}>
                  {idx === 0 ? '▶ ' : ''}{SEAT_SHORT[s]}军
                </span>
              ))}
            </div>
            <div className="wugu-card-grid">
              {prompt.cards.map((c, idx) => (
                <div
                  key={c.id}
                  className="wugu-deal-slot"
                  style={{ animationDelay: `${idx * 85}ms` }}
                >
                  <CardVisual
                    card={c}
                    officeMode={officeMode}
                    dimmed={!isMyWugu}
                    onClick={
                      isMyWugu
                        ? () => onDispatch({ type: 'PICK_WUGU_CARD', seat: mySeat, cardId: c.id })
                        : undefined
                    }
                  />
                </div>
              ))}
            </div>
            {prompt.takenLog && prompt.takenLog.length > 0 && (
              <div className="wugu-taken-bar">
                {prompt.takenLog.map((item, i) => (
                  <span key={i} className="wugu-taken-pill">
                    {SEAT_SHORT[item.seat]}军 取走 {item.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {isMyZonePick && (() => {
        const tgt = state.players[prompt.targetSeat];
        const verb =
          prompt.trickName === '过河拆桥'
            ? '拆弃'
            : prompt.trickName === '寒冰剑'
              ? '弃置'
              : prompt.trickName === '反馈'
                ? '夺取'
                : '顺走';
        const icon =
          prompt.trickName === '过河拆桥'
            ? '🌉'
            : prompt.trickName === '寒冰剑'
              ? '❄'
              : prompt.trickName === '反馈'
                ? '👑'
                : '🐑';
        const equipEntries: Array<{ slot: 'weapon' | 'armor' | 'horsePlus' | 'horseMinus'; label: string; card: SgsCard }> = [];
        if (!prompt.handOnly) {
          if (tgt.equipment.weapon) equipEntries.push({ slot: 'weapon', label: '武器', card: tgt.equipment.weapon });
          if (tgt.equipment.armor) equipEntries.push({ slot: 'armor', label: '防具', card: tgt.equipment.armor });
          if (tgt.equipment.horsePlus) equipEntries.push({ slot: 'horsePlus', label: '防御马', card: tgt.equipment.horsePlus });
          if (tgt.equipment.horseMinus) equipEntries.push({ slot: 'horseMinus', label: '进攻马', card: tgt.equipment.horseMinus });
        }
        return (
          <div className="modal-backdrop">
            <div className="modal-card trick-pick-modal">
              <div className="modal-head">
                <h2>
                  {icon} {prompt.trickName} — {verb} {SEAT_SHORT[prompt.targetSeat]}军
                  {prompt.reversed ? '（UNO反转！）' : ''}
                </h2>
                <span className="modal-pill active">点击目标牌</span>
              </div>

              {tgt.mainHand.length > 0 && (
                <div className="zone-section">
                  <div className="zone-section-title">
                    🃏 手牌区（点击任意一张牌背{verb} · 共 {tgt.mainHand.length} 张）
                  </div>
                  <div className="facedown-pick-row">
                    {tgt.mainHand.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="facedown-pick-card"
                        style={{ animationDelay: `${idx * 50}ms` }}
                        onClick={() =>
                          onDispatch({ type: 'PICK_TRICK_ZONE', seat: mySeat, zone: 'hand', handIndex: idx })
                        }
                        title={`${verb}第 ${idx + 1} 张手牌`}
                      >
                        <span className="fd-seal">
                          {officeMode ? '牌' : prompt.trickName === '寒冰剑' ? '冰' : prompt.trickName === '反馈' ? '魏' : '秘'}
                        </span>
                        <span className="fd-idx">#{idx + 1}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {equipEntries.length > 0 && (
                <div className="zone-section">
                  <div className="zone-section-title">🛡 装备区</div>
                  <div className="zone-card-grid">
                    {equipEntries.map((entry, idx) => (
                      <div
                        key={entry.slot}
                        className="zone-card-slot"
                        style={{ animationDelay: `${idx * 65}ms` }}
                      >
                        <span className="zone-card-label">{entry.label}</span>
                        <CardVisual
                          card={entry.card}
                          officeMode={officeMode}
                          onClick={() =>
                            onDispatch({ type: 'PICK_TRICK_ZONE', seat: mySeat, zone: entry.slot })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!prompt.handOnly && tgt.delayTricks.length > 0 && (
                <div className="zone-section">
                  <div className="zone-section-title">⏳ 判定区</div>
                  <div className="zone-card-grid">
                    {tgt.delayTricks.map((dt, idx) => (
                      <div
                        key={dt.id}
                        className="zone-card-slot"
                        style={{ animationDelay: `${idx * 65}ms` }}
                      >
                        <span className="zone-card-label">判定</span>
                        <CardVisual
                          card={dt}
                          officeMode={officeMode}
                          onClick={() =>
                            onDispatch({
                              type: 'PICK_TRICK_ZONE',
                              seat: mySeat,
                              zone: 'delay',
                              delayCardId: dt.id,
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {isMyDdzChain && (
        <div className="prompt-banner ddz">
          <div>
            <strong>🃏 斗地主接龙：</strong>
            {SEAT_SHORT[prompt.chain.lastPlayerSeat]}军打出【{prompt.chain.activeCombo.label}】！可自动选牌后自行决定是否管上：
          </div>
          <div className="prompt-actions">
            {beatingCombos.length > 0 && (
              <button
                className="btn btn-sm btn-gold"
                onClick={() => handleAutoSelectCombo(beatingCombos)}
              >
                ✨ 自动选跟牌 ({beatingCombos.length}组)
              </button>
            )}
            <button
              className="btn btn-sm"
              onClick={() => {
                onDispatch({ type: 'PASS_DDZ', seat: mySeat });
                clearSelection();
              }}
            >
              不要 / 过
            </button>
          </div>
        </div>
      )}

      {isMyPengDiscard && (
        <div className="prompt-banner mj">
          <strong>🀄 你已【碰】牌：请点击下方 1 张麻将牌打出以保持手牌数（不改变回合顺序）！</strong>
        </div>
      )}

      {isMyMoqieDiscard && (
        <div className="prompt-banner mj">
          <strong>🀄 额外麻将换牌（先打后摸）：请先点击下方 1 张麻将牌打出，随后立即摸入 1 张新牌（保持可自摸胡张数）！</strong>
          {selfMj.canZimoHu && (
            <button
              className="btn btn-sm btn-danger"
              onClick={() => onDispatch({ type: 'SELF_MAHJONG_ACTION', seat: mySeat, action: 'zimo_hu' })}
            >
              自摸胡！（打出胡牌并展示再摸1张 · 🚀{selfMj.huResult.fan >= 4 ? '2枚' : '1枚'}导弹）
            </button>
          )}
        </div>
      )}

      {isMyGangDiscard && (
        <div className="prompt-banner mj">
          <strong>🀄 明杠补牌：已补摸 1 张麻将，可立即【杠上开花】或点击下方 1 张麻将牌打出（保持手牌数，不改回合顺序）！</strong>
          {selfMj.canZimoHu && (
            <button
              className="btn btn-sm btn-danger"
              onClick={() => onDispatch({ type: 'SELF_MAHJONG_ACTION', seat: mySeat, action: 'zimo_hu' })}
            >
              杠上开花！🚀发射{selfMj.huResult.fan >= 4 ? '2枚' : '1枚'}导弹 ({selfMj.huResult.fan}番)
            </button>
          )}
        </div>
      )}

      {isMyMjClaim && myMjClaimOpt && (
        <div className="prompt-banner mj">
          <div>
            <strong>🀄 麻将响应：</strong>
            {SEAT_SHORT[prompt.fromSeat]}军打出 <strong>{formatTile(prompt.tile)}</strong>
            {myMjClaimOpt.canHu && ` · 可胡（${myMjClaimOpt.huResult?.patterns.join('·')} ${myMjClaimOpt.huResult?.fan}番，发射${(myMjClaimOpt.huResult?.fan ?? 1) >= 4 ? 2 : 1}枚导弹！）`}
          </div>
          <div className="prompt-actions">
            {myMjClaimOpt.canHu && (
              <button className="btn btn-sm btn-danger" onClick={() => onDispatch({ type: 'CLAIM_MAHJONG', seat: mySeat, decision: 'hu' })}>
                胡！🚀发射导弹
              </button>
            )}
            {myMjClaimOpt.canGang && (
              <button className="btn btn-sm btn-primary" onClick={() => onDispatch({ type: 'CLAIM_MAHJONG', seat: mySeat, decision: 'gang' })}>
                明杠 (补牌+2主牌)
              </button>
            )}
            {myMjClaimOpt.canPeng && (
              <button className="btn btn-sm btn-primary" onClick={() => onDispatch({ type: 'CLAIM_MAHJONG', seat: mySeat, decision: 'peng' })}>
                碰
              </button>
            )}
            <button className="btn btn-sm" onClick={() => onDispatch({ type: 'CLAIM_MAHJONG', seat: mySeat, decision: 'pass' })}>
              过
            </button>
          </div>
        </div>
      )}

      {!isMyMainTurn &&
        !prompt &&
        state.turnPhase === 'action' &&
        !me.eliminated &&
        (() => {
          const offRevs = me.mainHand.filter((c) => isPlayableUnoReverse(state, c));
          if (offRevs.length === 0) return null;
          return (
            <div className="prompt-banner uno off-turn-uno-bar">
              <div>
                <strong>⇄ 回合外可插打【UNO反转】：</strong>
                当前 UNO 色/牌面匹配，可像【无懈可击】一样在他人回合随时打出！
              </div>
              <div className="prompt-actions">
                {offRevs.slice(0, 2).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="btn btn-sm btn-uno"
                    onClick={() => onDispatch({ type: 'PLAY_UNO_CARD', seat: mySeat, cardId: c.id })}
                  >
                    ⇄ 打出 {c.name}
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

      {isMyTrickReverse && (
        <div className="prompt-banner uno">
          <div>
            <strong>{prompt.canUnoReverse ? '⇄ 锦囊反制响应：' : '🛡 无懈可击响应：'}</strong>
            {SEAT_SHORT[prompt.sourceSeat]}军打出【{prompt.trickCard.name}】
            {prompt.isUnoSkip
              ? prompt.canUnoReverse
                ? '（将跳过你的回合 — 可用匹配的【UNO反转】反弹或【无懈可击】抵消！）'
                : '（将跳过你的回合）'
              : prompt.canUnoReverse
                ? ` — 反转效果：${getReversedTrickHint(prompt.trickCard.name)}`
                : '（群体/自身锦囊不可反转，仅可无懈可击抵消）'}
          </div>
          <div className="prompt-actions">
            {prompt.canUnoReverse &&
              me.mainHand
                .filter((c) => isPlayableUnoReverse(state, c))
                .slice(0, 2)
                .map((c) => (
                  <button
                    key={c.id}
                    className="btn btn-sm btn-uno"
                    onClick={() => onDispatch({ type: 'RESPOND_TRICK_REVERSE', seat: mySeat, reverseCardId: c.id })}
                  >
                    ⇄ 打出 {c.name}（{prompt.isUnoSkip ? '反弹跳过' : '效果相反'}）
                  </button>
                ))}
            {prompt.canWuxie &&
              me.mainHand
                .filter((c) => canCardBeWuxie(state, me, c))
                .slice(0, 2)
                .map((c) => (
                  <button
                    key={c.id}
                    className="btn btn-sm btn-primary"
                    onClick={() => onDispatch({ type: 'RESPOND_TRICK_REVERSE', seat: mySeat, wuxieCardId: c.id })}
                  >
                    🛡 {c.name === '无懈可击' ? '打出 无懈可击（抵消）' : `看破·${c.name}（抵消）`}
                  </button>
                ))}
            <button
              className="btn btn-sm"
              onClick={() => onDispatch({ type: 'RESPOND_TRICK_REVERSE', seat: mySeat })}
            >
              放弃响应
            </button>
          </div>
        </div>
      )}

      {isMyGuanshi && (
        <div className="prompt-banner sgs">
          <div>
            <strong>🪓 贯石斧强命：</strong>
            你的【{prompt.cardName}】被抵消！请在下方选中手牌或勾选非武器装备凑满 <strong>2 张</strong> 强制命中（当前 {selectedCardIds.length + guanshiEquipSlots.length}/2）：
          </div>
          <div className="prompt-actions">
            {(['armor', 'horsePlus', 'horseMinus'] as const).map((sl) => {
              const eq = me.equipment[sl];
              if (!eq) return null;
              const picked = guanshiEquipSlots.includes(sl);
              return (
                <button
                  key={sl}
                  className={`btn btn-sm ${picked ? 'btn-primary' : ''}`}
                  onClick={() =>
                    setGuanshiEquipSlots((prev) =>
                      prev.includes(sl) ? prev.filter((x) => x !== sl) : [...prev, sl]
                    )
                  }
                >
                  {picked ? '✓ ' : ''}弃装备：{eq.name}
                </button>
              );
            })}
            <button
              className="btn btn-sm btn-danger"
              disabled={selectedCardIds.length + guanshiEquipSlots.length !== 2}
              onClick={() => {
                onDispatch({
                  type: 'RESPOND_GUANSHI',
                  seat: mySeat,
                  cardIds: selectedCardIds,
                  equipSlots: guanshiEquipSlots,
                });
                clearSelection();
              }}
            >
              🪓 弃 2 张强制命中
            </button>
            <button
              className="btn btn-sm"
              onClick={() => {
                onDispatch({ type: 'RESPOND_GUANSHI', seat: mySeat });
                clearSelection();
              }}
            >
              放弃强命
            </button>
          </div>
        </div>
      )}

      {isMyCixiong && (
        <div className="prompt-banner sgs">
          <div>
            <strong>⚔ 雌雄双股剑：</strong>
            {SEAT_SHORT[prompt.attackerSeat]}军触发【雌雄双股剑】，请点选下方 <strong>1 张</strong>主牌弃置（已选 {selectedCardIds.length}/1），或让对方摸 1 张！
          </div>
          <div className="prompt-actions">
            <button
              className="btn btn-sm btn-primary"
              disabled={selectedCardIds.length !== 1}
              onClick={() => {
                onDispatch({
                  type: 'RESPOND_CIXIONG',
                  seat: mySeat,
                  choice: 'discard',
                  cardId: selectedCardIds[0],
                });
                clearSelection();
              }}
            >
              弃置 1 张主牌
            </button>
            <button
              className="btn btn-sm btn-gold"
              onClick={() => {
                onDispatch({ type: 'RESPOND_CIXIONG', seat: mySeat, choice: 'draw' });
                clearSelection();
              }}
            >
              让{SEAT_SHORT[prompt.attackerSeat]}军摸 1 张
            </button>
          </div>
        </div>
      )}

      {isMyQilin && (() => {
        const def = state.players[prompt.targetSeat];
        return (
          <div className="prompt-banner sgs">
            <div>
              <strong>🏹 麒麟弓：</strong>【杀】命中！请选择射落 {SEAT_SHORT[prompt.targetSeat]}军哪一匹坐骑：
            </div>
            <div className="prompt-actions">
              {def.equipment.horsePlus && (
                <button className="btn btn-sm btn-danger" onClick={() => onDispatch({ type: 'PICK_QILIN_HORSE', seat: mySeat, slot: 'horsePlus' })}>
                  弃防御马：{def.equipment.horsePlus.name}
                </button>
              )}
              {def.equipment.horseMinus && (
                <button className="btn btn-sm btn-danger" onClick={() => onDispatch({ type: 'PICK_QILIN_HORSE', seat: mySeat, slot: 'horseMinus' })}>
                  弃进攻马：{def.equipment.horseMinus.name}
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {isMyRevivePick && (() => {
        const target = state.players[prompt.targetSeat];
        return (
          <div className="modal-backdrop">
            <div className="modal-card revive-pick-modal">
              <div className="modal-head">
                <h2>✨ {prompt.reason} — 选择复活棋子</h2>
              </div>
              <p className="dice-note">
                请选择要复活{' '}
                <strong>{prompt.targetSeat === mySeat ? '我方' : `${SEAT_SHORT[prompt.targetSeat]}军（队友）`}</strong>
                的哪一枚阵亡棋子（下一步将在本方棋盘范围内自选复活位置，行营也可以复活）：
              </p>
              <div className="revive-pick-grid">
                {prompt.options.map((kind) => {
                  const meta = PIECE_META[kind];
                  const cnt = target.fallenPieces.filter((k) => k === kind).length;
                  const metaHint =
                    meta.rank > 0 ? `战力 ${meta.rank}` : kind === 'bomb' ? '同归于尽' : '仅后两排';
                  return (
                    <button
                      key={kind}
                      className="revive-piece-btn"
                      onClick={() => onDispatch({ type: 'PICK_REVIVE_PIECE', seat: mySeat, pieceKind: kind })}
                    >
                      <span className="rp-badge">{meta.short}</span>
                      <span className="rp-name">
                        {meta.label}
                        {cnt > 1 ? ` ×${cnt}` : ''}
                      </span>
                      <span className="rp-meta">{metaHint}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {isMyReviveNode && (
        <div className="prompt-banner mj">
          <strong>
            ✨ {prompt.reason}：请在上方棋盘{' '}
            {prompt.targetSeat === mySeat ? '我方' : `${SEAT_SHORT[prompt.targetSeat]}军`}
            高亮的本方空位（{prompt.pieceKind === 'mine' ? '地雷仅限本方最后两排' : '含行营，不可越界'}）点击放置复活棋子【{PIECE_META[prompt.pieceKind].label}】！
          </strong>
        </div>
      )}

      {isMySacrificePiece && (
        <div className="prompt-banner danger">
          <strong>
            🩸 {prompt.reason}：请在上方棋盘点击 {prompt.remainingCount} 枚己方非军旗棋子进行自损牺牲（行营内棋子亦可选择）！
          </strong>
        </div>
      )}

      {isMyPindianPick && (
        <div className="modal-backdrop">
          <div className="modal-card pindian-modal">
            <div className="modal-head">
              <h2>⚔ 【{prompt.skillName}】拼点对决</h2>
            </div>
            <p className="dice-note">
              {prompt.step === 'initiator'
                ? `请从手牌中选择 1 张牌发起与 ${SEAT_SHORT[prompt.targetSeat]}军 的拼点（点数大者胜出）：`
                : `${SEAT_SHORT[prompt.initiatorSeat]}军已亮出拼点牌，请从手牌中选择 1 张牌回应拼点！`}
            </p>
            <div className="pindian-card-grid">
              {me.mainHand.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="btn btn-sm btn-primary pindian-card-btn"
                  onClick={() => onDispatch({ type: 'RESPOND_PINDIAN', seat: mySeat, cardId: c.id })}
                >
                  {suitSymbol(c.suit)}{rankLabel(c.rank)} {c.name}
                  <small>点数:{c.rank || 0}</small>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {isMyFlagDying && (() => {
        const opts = getFlagRescueOptions(state, mySeat, prompt.dyingSeat);
        const isSelf = prompt.dyingSeat === mySeat;
        const atkLabel = prompt.sourceType === 'chess_attack' ? '反杀扛旗敌子' : '拦截来袭导弹';
        return (
          <div className="modal-backdrop">
            <div className="modal-card dying-rescue-modal">
              <div className="modal-head">
                <h2>🆘 军旗濒死求桃 — {isSelf ? '我方军旗危急' : `队友(${SEAT_SHORT[prompt.dyingSeat]}军)军旗危急`}</h2>
              </div>
              <p className="dice-note">
                {isSelf
                  ? `敌方即将摧毁你的军旗！你可以打出【桃】、【酒】或消耗叠层自救并${atkLabel}！`
                  : `队友 ${SEAT_SHORT[prompt.dyingSeat]}军军旗濒死！你可以打出【桃】或消耗叠层救援并${atkLabel}（【酒】仅限本人濒死自救）。`}
              </p>
              <div className="prompt-actions">
                {opts.peachCards.length > 0 && (
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => onDispatch({ type: 'RESPOND_FLAG_DYING', seat: mySeat, save: true, cardId: opts.peachCards[0].id })}
                  >
                    🍑 出【桃】救旗（{atkLabel}）
                  </button>
                )}
                {isSelf && opts.wineCards.length > 0 && (
                  <button
                    className="btn btn-sm btn-gold"
                    onClick={() => onDispatch({ type: 'RESPOND_FLAG_DYING', seat: mySeat, save: true, cardId: opts.wineCards[0].id })}
                  >
                    🍶 自救【酒】（{atkLabel}）
                  </button>
                )}
                {opts.canDdzStack && (
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => onDispatch({ type: 'RESPOND_FLAG_DYING', seat: mySeat, save: true, useDdzStack: true })}
                  >
                    ✨ 耗 1 斗地主叠层救旗
                  </button>
                )}
                {opts.canUnoStack && (
                  <button
                    className="btn btn-sm btn-uno"
                    onClick={() => onDispatch({ type: 'RESPOND_FLAG_DYING', seat: mySeat, save: true, useUnoStack: true })}
                  >
                    🎴 耗 1 UNO 叠层救旗
                  </button>
                )}
                <button
                  className="btn btn-sm"
                  onClick={() => onDispatch({ type: 'RESPOND_FLAG_DYING', seat: mySeat, save: false })}
                >
                  放弃救援
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {isMySgsResp && (
        <div className="prompt-banner sgs">
          <div>
            <strong>⚔ 三国杀响应：</strong>
            {prompt.onResolve === 'chess_combat'
              ? `${SEAT_SHORT[prompt.sourceSeat]}军出【${prompt.cardName}】向你的军棋发起进攻！可打出【闪】躲避此击，或接受碰子结算！`
              : prompt.onResolve === 'duel_hit'
                ? `${SEAT_SHORT[prompt.sourceSeat]}军发起【决斗】！请出【杀】反击，否则你的参战棋子直接阵亡！`
                : prompt.onResolve === 'jiedao_clash'
                  ? `${SEAT_SHORT[prompt.sourceSeat]}军对你发动【借刀杀人】！请出【杀】令指定棋子原地对碰，否则武器归对方！`
                  : prompt.onResolve === 'jiedao_clash_shan'
                    ? `${SEAT_SHORT[prompt.sourceSeat]}军受借刀驱使对你出【杀】！可出【闪】躲开此次对碰，否则亮牌拼大小！`
                    : `${SEAT_SHORT[prompt.sourceSeat]}军打出【${prompt.cardName}】，需打出【${prompt.reason === 'shan' ? '闪' : '杀'}】${(prompt.requiredResponses ?? 1) > 1 ? `（无双：共需 ${prompt.requiredResponses} 张！）` : ''}，否则由对方点选消灭你 1 枚营外棋子！`}
          </div>
          <div className="prompt-actions">
            {me.mainHand
              .filter((c) => {
                const isZy = state.enableGenerals && hasGeneral(state, me, 'zhaoyun');
                const isZj = state.enableGenerals && hasGeneral(state, me, 'zhenji');
                const isSzy = state.enableGenerals && hasGeneral(state, me, 'shengzhaoyun');
                const isBlk = c.suit === 'spade' || c.suit === 'club' || (c.suit === 'uno' && (c.unoColor === 'blue' || c.unoColor === 'green'));
                if (prompt.reason === 'shan') {
                  return c.name === '闪' || (isZy && (c.name === '杀' || c.name === '火杀' || c.name === '雷杀')) || (isZj && isBlk) || (isSzy && c.suit === 'club') || canExpansionCardAs(state, me, c, 'shan', hasGeneral);
                }
                return isCardUsableAsSha(state, mySeat, c) || (isZy && c.name === '闪') || (isSzy && c.suit === 'diamond') || canExpansionCardAs(state, me, c, 'sha', hasGeneral);
              })
              .slice(0, 6)
              .map((c) => (
                <button
                  key={c.id}
                  className="btn btn-sm btn-primary"
                  onClick={() => onDispatch({ type: 'RESPOND_SGS', seat: mySeat, cardId: c.id, accept: false })}
                >
                  出 {c.name}{c.name !== '杀' && prompt.reason === 'sha' ? '(当杀)' : ''}{c.name !== '闪' && prompt.reason === 'shan' ? '(当闪)' : ''}
                </button>
              ))}
            {prompt.reason === 'shan' &&
              hasGeneral(state, me, 'caocao') &&
              state.players.some((x) => !x.eliminated && x.seat !== mySeat && !isEnemy(mySeat, x.seat) && x.mainHand.some((c) => c.name === '闪')) && (
                <button
                  className="btn btn-sm btn-gold"
                  onClick={() => onDispatch({ type: 'RESPOND_SGS', seat: mySeat, accept: false, useHujia: true })}
                >
                  🤝 护驾（请队友代出【闪】）
                </button>
              )}
            {prompt.reason === 'sha' && hasZhangbaSha(state, mySeat) && (
              <button
                className="btn btn-sm btn-gold"
                onClick={() => {
                  const pair = selectedCardIds.length === 2
                    ? selectedCardIds
                    : [me.mainHand[0].id, me.mainHand[1].id];
                  onDispatch({ type: 'RESPOND_SGS', seat: mySeat, cardId: pair[0], extraCardId: pair[1], accept: false });
                  clearSelection();
                }}
              >
                🔱 丈八蛇矛（{selectedCardIds.length === 2 ? '用所选2张' : '弃前2张'}当杀）
              </button>
            )}
            {me.extraBasicBonus > 0 && (prompt.reason === 'sha' || prompt.reason === 'shan') && (
              <button
                className="btn btn-sm btn-gold"
                onClick={() => {
                  onDispatch({ type: 'RESPOND_SGS', seat: mySeat, useDdzStack: true, accept: false });
                  clearSelection();
                }}
              >
                ✨ 耗 1 叠层当【{prompt.reason === 'shan' ? '闪' : '杀'}】(余{me.extraBasicBonus})
              </button>
            )}
            <button
              className="btn btn-sm btn-danger"
              onClick={() => onDispatch({ type: 'RESPOND_SGS', seat: mySeat, accept: true })}
            >
              {prompt.onResolve === 'chess_combat'
                ? '不闪，碰子结算'
                : prompt.onResolve === 'duel_hit'
                  ? '放弃，参战棋子阵亡'
                  : prompt.onResolve === 'jiedao_clash'
                    ? '不出杀，交出武器'
                    : prompt.onResolve === 'jiedao_clash_shan'
                      ? '不闪，原地对碰'
                      : '放弃响应'}
            </button>
          </div>
        </div>
      )}

      {needColorPickerFor && (
        <div className="prompt-banner uno">
          <strong>请选择 UNO 变色目标：</strong>
          <div className="prompt-actions">
            {(['red', 'yellow', 'green', 'blue'] as UnoActiveColor[]).map((c) => (
              <button
                key={c}
                className="btn btn-sm"
                style={{ borderColor: UNO_COLOR_HEX[c], color: officeMode ? '#1e293b' : UNO_COLOR_HEX[c] }}
                onClick={() => handleConfirmUnoColor(c)}
              >
                {UNO_COLOR_LABEL[c]}
              </button>
            ))}
            <button className="btn btn-sm" onClick={() => setNeedColorPickerFor(null)}>取消</button>
          </div>
        </div>
      )}

      {playerTargetSession && (
        <div className="prompt-banner skill-active">
          <div>
            <strong>🎯 【{playerTargetSession.label}】点选目标：</strong>
            {playerTargetSession.kind === 'tiesuo'
              ? `请直接点击上方高亮玩家框（或下方我方主将框）选择 1～2 人；谁都不选直接点确认即重铸摸 1 张！（已选 ${playerTargetSession.selectedSeats.length}/2）`
              : '请直接点击上方高亮的玩家框指定目标！'}
          </div>
          <div className="prompt-actions">
            {playerTargetSession.kind === 'tiesuo' && (
              <button
                className={`btn btn-sm ${playerTargetSession.selectedSeats.length === 0 ? 'btn-gold' : 'btn-primary'}`}
                onClick={onConfirmPlayerTarget}
              >
                {playerTargetSession.selectedSeats.length === 0
                  ? '♻ 确认重铸（未选目标，摸1张）'
                  : `⛓ 确认连环/解链 (${playerTargetSession.selectedSeats.length}/2)`}
              </button>
            )}
            <button className="btn btn-xs" onClick={onCancelPlayerTargeting}>取消</button>
          </div>
        </div>
      )}

      {/* QSanguosha (太阳神三国杀) Skill Activation Banner */}
      {activeSkill && (
        <div className="prompt-banner skill-active">
          <div>
            <strong>
              {activeSkill === 'longdan' && '🐉 技能激活【龙胆】'}
              {activeSkill === 'wusheng' && '⚔ 技能激活【武圣】'}
              {activeSkill === 'zhangba' && '🔱 武器技能【丈八蛇矛】'}
              {activeSkill === 'ddz_sha' && '✨ 叠层虚拟【杀】'}
              {activeSkill === 'zhiheng' && '⚖ 技能激活【制衡】'}
              {activeSkill === 'rende' && '🤝 技能激活【仁德】'}
              ：
            </strong>
            {activeSkill === 'ddz_sha' &&
              '点击棋盘我方棋子 → 敌方棋子即可耗 1 叠层当【杀】进攻吃子！'}
            {(activeSkill === 'longdan' || activeSkill === 'wusheng') &&
              (isMySgsResp
                ? `请点选 1 张高亮手牌作为【${prompt.reason === 'shan' ? '闪' : '杀'}】响应！（已选 ${selectedCardIds.length}/1）`
                : `请点选 1 张高亮手牌（已选 ${selectedCardIds.length}/1），再点击棋盘我方棋子 → 敌方棋子即可当【杀】进攻！`)}
            {activeSkill === 'zhangba' &&
              (isMySgsResp
                ? `请点选任意 2 张手牌合当【杀】响应！（已选 ${selectedCardIds.length}/2）`
                : `请点选任意 2 张手牌（已选 ${selectedCardIds.length}/2），再点击棋盘进攻！`)}
            {activeSkill === 'zhiheng' && `请勾选任意张手牌弃置并摸等量主牌！（已选 ${selectedCardIds.length} 张）`}
            {activeSkill === 'rende' && `请勾选 1～2 张手牌交给队友北军，给满 2 张立即复活 1 枚阵亡棋子！（已选 ${selectedCardIds.length}/2）`}
          </div>
          <div className="prompt-actions">
            {(activeSkill === 'longdan' || activeSkill === 'wusheng') && isMySgsResp && (
              <button
                className="btn btn-sm btn-primary"
                disabled={selectedCardIds.length !== 1}
                onClick={() => {
                  onDispatch({ type: 'RESPOND_SGS', seat: mySeat, cardId: selectedCardIds[0], accept: false });
                  clearSelection();
                }}
              >
                确认发动【{activeSkill === 'longdan' ? '龙胆' : '武圣'}】
              </button>
            )}
            {activeSkill === 'zhangba' && isMySgsResp && (
              <button
                className="btn btn-sm btn-primary"
                disabled={selectedCardIds.length !== 2}
                onClick={() => {
                  onDispatch({
                    type: 'RESPOND_SGS',
                    seat: mySeat,
                    cardId: selectedCardIds[0],
                    extraCardId: selectedCardIds[1],
                    accept: false,
                  });
                  clearSelection();
                }}
              >
                确认【丈八蛇矛】弃 2 张当杀
              </button>
            )}
            {activeSkill === 'zhiheng' && (
              <button
                className="btn btn-sm btn-primary"
                disabled={selectedCardIds.length === 0}
                onClick={() => {
                  onDispatch({ type: 'USE_GENERAL_SKILL', seat: mySeat, skill: 'zhiheng', cardIds: selectedCardIds });
                  clearSelection();
                }}
              >
                确认制衡 (弃{selectedCardIds.length}摸{selectedCardIds.length})
              </button>
            )}
            {activeSkill === 'rende' && (
              <button
                className="btn btn-sm btn-primary"
                disabled={selectedCardIds.length === 0}
                onClick={() => {
                  onDispatch({ type: 'USE_GENERAL_SKILL', seat: mySeat, skill: 'rende', cardIds: selectedCardIds });
                  clearSelection();
                }}
              >
                确认仁德 ({selectedCardIds.length}{selectedCardIds.length >= 2 ? '·复活' : ''})
              </button>
            )}
            <button
              className="btn btn-xs"
              onClick={() => {
                setActiveSkill(null);
                setSelectedCardIds([]);
                onSelectShaCards?.([]);
              }}
            >
              取消技能
            </button>
          </div>
        </div>
      )}

      {/* 国风主将框 + 独立装备区(4格) + 独立判定区 */}
      <div className="hero-zone-bar">
        {(() => {
          const secGen = state.dualGenerals && me.secondaryGeneralId && me.secondaryGeneralId !== 'none'
            ? GENERALS[me.secondaryGeneralId]
            : null;
          const displayGenName = state.enableGenerals
            ? (secGen ? `${genDef.name} + ${secGen.name}` : genDef.name)
            : `${SEAT_SHORT[mySeat]}军主帅`;
          const displaySkills = secGen
            ? `${genDef.skillNames.join('·')} / ${secGen.skillNames.join('·')}`
            : genDef.skillNames.join(' · ');
          const displaySummary = secGen
            ? `【主】${genDef.name}：${genDef.summary}\n【副】${secGen.name}：${secGen.summary}`
            : genDef.summary;
          const selfEligible = Boolean(playerTargetSession?.eligibleSeats.includes(mySeat));
          const selfIdx = playerTargetSession ? playerTargetSession.selectedSeats.indexOf(mySeat) : -1;
          const selfPicked = selfIdx !== -1;
          return (
            <div
              onClick={
                selfEligible
                  ? () => onSelectTargetSeat(mySeat)
                  : onInspect
                    ? () =>
                        onInspect({
                          title: `${displayGenName} · [${genDef.kingdom}${secGen && secGen.kingdom !== genDef.kingdom ? `/${secGen.kingdom}` : ''}]`,
                          subtitle: `手牌上限 ${effHandLimit}（基础${me.handLimit}${me.unoStack > 0 ? `+UNO叠层${me.unoStack}` : ''}） · ${displaySkills}`,
                          description: displaySummary,
                        })
                    : undefined
              }
              className={`hero-frame hover-tip-wrap tappable ${selfEligible ? 'targetable' : ''} ${selfPicked ? 'picked-target' : ''}`}
            >
              {selfEligible && (
                <div className={`target-pick-pill ${selfPicked ? 'picked' : ''}`}>
                  {selfPicked
                    ? `✓ 已选${playerTargetSession!.maxTargets > 1 ? ` ${selfIdx + 1}` : ''}`
                    : '🎯 点击选自己'}
                </div>
              )}
              <div className={secGen ? 'dual-portrait-stack' : ''}>
                <GeneralPortrait generalId={me.generalId} size="md" officeMode={officeMode} />
                {secGen && <GeneralPortrait generalId={me.secondaryGeneralId!} size="sm" officeMode={officeMode} />}
              </div>
          <div className="hero-meta">
            <div className="hero-title-row">
              <strong>{displayGenName}</strong>
              <span className={`gender-tag g-${genDef.gender}`}>{genDef.gender === 'female' ? '♀' : '♂'}</span>
              <span className={`kingdom k-${genDef.kingdom}`}>{genDef.kingdom}</span>
            </div>
            <div className="hero-sub">
              <span>棋:{myPieceCount} · 亡:{me.fallenPieces.length}</span>
              <span>上限:{effHandLimit}</span>
            </div>
            <div className="hero-skill-tags">{displaySkills}</div>
          </div>
          <div className="hover-tip-card tip-above">
            <div className="ht-title">
              {displayGenName} · 手牌上限 {effHandLimit}
              {me.unoStack > 0 ? `（含UNO叠层+${me.unoStack}）` : ''}
            </div>
            <div className="ht-skill">{displaySkills}</div>
            <div className="ht-desc">{displaySummary}</div>
          </div>
        </div>
        );
        })()}

        {/* 太阳神三国杀风格武将技能按钮栏 */}
        <div className="hero-skill-bar">
          {state.enableGenerals && me.generalId === 'zhaoyun' && (
            <button
              className={`skill-btn ${activeSkill === 'longdan' ? 'active' : ''}`}
              disabled={!canBtnLongdan}
              onClick={() => activateSkillMode('longdan')}
              title="点击激活【龙胆】：闪当杀使用或打出，杀当闪打出"
            >
              龙胆
            </button>
          )}
          {state.enableGenerals && me.generalId === 'guanyu' && (
            <button
              className={`skill-btn ${activeSkill === 'wusheng' ? 'active' : ''}`}
              disabled={!canBtnWusheng}
              onClick={() => activateSkillMode('wusheng')}
              title="点击激活【武圣】：任意红色(♥/♦)牌当【杀】使用或打出"
            >
              武圣
            </button>
          )}
          {state.enableGenerals && me.generalId === 'sunquan' && (
            <button
              className={`skill-btn ${activeSkill === 'zhiheng' ? 'active' : ''}`}
              disabled={!canUseZhiheng}
              onClick={() => activateSkillMode('zhiheng')}
              title="点击激活【制衡】：每回合限1次，弃任意张主牌并摸等量"
            >
              制衡
            </button>
          )}
          {state.enableGenerals && me.generalId === 'liubei' && (
            <button
              className={`skill-btn ${activeSkill === 'rende' ? 'active' : ''}`}
              disabled={!canUseRende}
              onClick={() => activateSkillMode('rende')}
              title="点击激活【仁德】：交1~2张牌给队友，满2张复活1枚阵亡棋子"
            >
              仁德
            </button>
          )}
          {state.enableGenerals && me.generalId === 'zhangliao' && (
            <span className="skill-passive-chip" title={genDef.summary}>
              突袭(摸牌阶段)
            </span>
          )}
          {me.equipment.weapon?.name === '丈八蛇矛' && (
            <button
              className={`skill-btn weapon-skill ${activeSkill === 'zhangba' ? 'active' : ''}`}
              disabled={!canBtnZhangba}
              onClick={() => activateSkillMode('zhangba')}
              title="武器转化技【丈八蛇矛】：点击后任选2张手牌合当【杀】使用或打出"
            >
              丈八蛇矛
            </button>
          )}
          {state.enableGenerals &&
            !['zhaoyun', 'guanyu', 'sunquan', 'liubei', 'zhangliao', 'none'].includes(me.generalId) &&
            genDef.skillNames.map((sn) => (
              <span key={sn} className="skill-passive-chip" title={genDef.summary}>
                {sn}
              </span>
            ))}
          {/* 扩展包主动技能快捷按钮栏（主将/副将均可触发，统一源自 generalSkillsMeta） */}
          {(() => {
            if (!state.enableGenerals) return null;
            const usedArr = me.usedSkillsThisTurn ?? [];
            return ACTIVE_SKILL_UI_DEFS
              .filter((d) => hasGeneral(state, me, d.gid) || hasPendingGeneral(state, me, d.gid))
              .map((d) => {
                const isPend = !hasGeneral(state, me, d.gid) && hasPendingGeneral(state, me, d.gid);
                const condDisabled = d.checkDisabled ? d.checkDisabled(me) : false;
                return (
                  <button
                    key={d.skill}
                    type="button"
                    className={`skill-btn ${d.isLimited ? 'limited-skill' : ''} ${d.isConversion ? 'conversion-skill' : ''} ${isPend ? 'pending-skill' : ''}`}
                    disabled={!isMyMainTurn || me.leBuSiShuActive || usedArr.includes(d.skill) || condDisabled}
                    title={`${isPend ? '【预备武将技能·点击立即切将发动】' : ''}${d.tip}`}
                    onClick={() => {
                      onDispatch({
                        type: 'USE_GENERAL_SKILL',
                        seat: mySeat,
                        skill: d.skill,
                        cardIds: selectedCardIds.length > 0 ? selectedCardIds : undefined,
                        targetSeat: d.allowsSelfTarget && selectedCardIds.length === 0 ? mySeat : undefined,
                      });
                      clearSelection();
                    }}
                  >
                    {isPend ? '⚡' : d.isConversion ? '☯' : ''}
                    {d.label}
                  </button>
                );
              });
          })()}
        </div>

        <MarkerBar player={me} enableGenerals={state.enableGenerals} />

        <div className="equip-zone">
          <div className="zone-header">⚔ 装备区（悬浮/点击查看）</div>
          <div className="equip-grid">
            <HeroEquipSlot icon="⚔" label="武器" card={me.equipment.weapon} abolished={me.abolishedEquipSlots?.includes('weapon')} onInspect={onInspect} />
            <HeroEquipSlot icon="🛡" label="防具" card={me.equipment.armor} abolished={me.abolishedEquipSlots?.includes('armor')} onInspect={onInspect} />
            <HeroEquipSlot icon="🐎" label="+1马" card={me.equipment.horsePlus} abolished={me.abolishedEquipSlots?.includes('horsePlus')} onInspect={onInspect} />
            <HeroEquipSlot icon="🏇" label="-1马" card={me.equipment.horseMinus} abolished={me.abolishedEquipSlots?.includes('horseMinus')} onInspect={onInspect} />
          </div>
        </div>

        <div className="judge-zone">
          <div className="zone-header">⏳ 判定区{me.abolishedJudgeZone ? '（🚫已废除）' : ''}</div>
          <div className="judge-list">
            {me.delayTricks.length === 0 ? (
              <span className="judge-empty">清静无事</span>
            ) : (
              me.delayTricks.map((d) => (
                <span
                  key={d.id}
                  className="judge-chip hover-tip-wrap tappable"
                  onClick={
                    onInspect
                      ? () =>
                          onInspect({
                            title: `⏳ ${d.name}`,
                            subtitle: `延时锦囊（我方判定区）`,
                            description: d.description,
                          })
                      : undefined
                  }
                >
                  ⏳{d.name}
                  <div className="hover-tip-card tip-above">
                    <div className="ht-title">{d.name}</div>
                    <div className="ht-desc">{d.description}</div>
                  </div>
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Dual Hand Tray */}
      <div className="hand-tray">
        <div className="hand-section main-hand-section">
          <div className="hand-header">
            <div className="me-summary">
              <strong>主手牌</strong>
              <span className="count-chip">{me.mainHand.length}/{effHandLimit}</span>
              <button
                className="btn btn-xs"
                onClick={() => setSortMode((m) => (m === 'category' ? 'rank' : 'category'))}
                title="切换手牌排序方式"
              >
                {sortMode === 'category' ? '分组：军争/扑克/UNO' : '排序：按点数'}
              </button>
              {isMyMainTurn && !me.leBuSiShuActive && (
                <button
                  className="btn btn-xs btn-gold"
                  disabled={proactiveCombos.length === 0}
                  onClick={() => handleAutoSelectCombo(proactiveCombos)}
                  title="自动选中一组可打出的斗地主牌型，由你决定是否打出"
                >
                  ✨ 自动选牌{proactiveCombos.length > 0 ? ` (${proactiveCombos.length}组)` : ''}
                </button>
              )}
            </div>

            <div className="hand-actions">
              {isMyMainTurn && me.equipment.weapon?.name === '丈八蛇矛' && selectedCardIds.length === 2 && (
                <span className="sha-hint">🔱 丈八蛇矛已选2张当【杀】，点击棋盘进攻吃子</span>
              )}

              {isSingleSha && isMyMainTurn && (
                <span className="sha-hint">
                  {canUseShaThisTurn(state, mySeat)
                    ? '⚔ 请点棋盘我方棋子→敌方棋子出【杀】进攻（不可远程狙杀）'
                    : '本回合【杀】次数已用完'}
                </span>
              )}

              {canSingleSgs && singleCard && singleCard.name === '铁索连环' && (
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    onStartPlayerTargeting({
                      kind: 'tiesuo',
                      label: '铁索连环',
                      cardId: singleCard.id,
                      minTargets: 0,
                      maxTargets: 2,
                      eligibleSeats: aliveSeats,
                      selectedSeats: [],
                    });
                    clearSelection();
                  }}
                >
                  ⛓ 使用【铁索连环】（点选0~2人）
                </button>
              )}

              {canSingleSgs && singleCard && singleCard.name !== '铁索连环' && (() => {
                const isBoardTrick = singleCard.name === '决斗' || singleCard.name === '火攻' || singleCard.name === '借刀杀人';
                const isPlayerTrick =
                  singleCard.name === '过河拆桥' ||
                  singleCard.name === '顺手牵羊' ||
                  singleCard.name === '乐不思蜀' ||
                  singleCard.name === '兵粮寸断';
                const playerEligible = isPlayerTrick
                  ? state.players
                      .filter((pl) => {
                        if (pl.eliminated || pl.seat === mySeat) return false;
                        if (singleCard.name === '过河拆桥' || singleCard.name === '顺手牵羊') {
                          const hasAnyZoneItem =
                            pl.mainHand.length > 0 ||
                            pl.delayTricks.length > 0 ||
                            Object.values(pl.equipment).some(Boolean);
                          return hasAnyZoneItem && (isEnemy(mySeat, pl.seat) || pl.delayTricks.length > 0);
                        }
                        return isEnemy(mySeat, pl.seat) && !pl.delayTricks.some((d) => d.name === singleCard.name);
                      })
                      .map((pl) => pl.seat)
                  : [];
                const boardDisabled =
                  (singleCard.name === '决斗' && !hasDuelTarget) ||
                  (singleCard.name === '火攻' && !hasHuogongTarget) ||
                  (singleCard.name === '借刀杀人' && !hasJiedaoTarget) ||
                  (isPlayerTrick && playerEligible.length === 0);
                const disabledHint =
                  singleCard.name === '决斗'
                    ? '需我方有非旗子且敌方有前线营外非旗棋子（不含后两排）'
                    : singleCard.name === '火攻'
                      ? '需敌方有手牌且有前线营外非旗棋子（不含后两排）'
                      : singleCard.name === '借刀杀人'
                        ? '需有装备了武器的敌方及另一方前线营外棋子（不含后两排）'
                        : isPlayerTrick
                          ? '暂无合法目标'
                          : undefined;
                return (
                  <button
                    className="btn btn-sm btn-primary"
                    disabled={boardDisabled}
                    title={boardDisabled ? disabledHint : undefined}
                    onClick={() => {
                      if (isBoardTrick) {
                        onStartBoardTargeting({
                          cardId: singleCard.id,
                          trickName: singleCard.name as '决斗' | '火攻' | '借刀杀人',
                          step:
                            singleCard.name === '决斗'
                              ? 'pick_mine'
                              : singleCard.name === '火攻'
                                ? 'pick_enemy'
                                : 'pick_armed_enemy_piece',
                        });
                        clearSelection();
                        return;
                      }
                      if (isPlayerTrick) {
                        onStartPlayerTargeting({
                          kind: 'single_trick',
                          label: singleCard.name,
                          cardId: singleCard.id,
                          minTargets: 1,
                          maxTargets: 1,
                          eligibleSeats: playerEligible,
                          selectedSeats: [],
                        });
                        clearSelection();
                        return;
                      }
                      onDispatch({ type: 'PLAY_SGS_CARD', seat: mySeat, cardId: singleCard.id });
                      clearSelection();
                    }}
                  >
                    {isSinglePeach
                      ? '桃·复活棋子'
                      : isBoardTrick
                        ? `${singleCard.name}（棋盘选子）`
                        : isPlayerTrick
                          ? `${singleCard.name}（点选目标）`
                          : `三国杀打出 [${singleCard.name}]`}
                  </button>
                );
              })()}

              {canPlayDdz && (
                <button
                  className="btn btn-sm btn-gold"
                  onClick={() => {
                    onDispatch({ type: 'PLAY_DDZ_COMBO', seat: mySeat, cardIds: selectedCardIds });
                    clearSelection();
                  }}
                >
                  斗地主 [{activeCombo!.label}]
                </button>
              )}

              {canSingleUno && singleCard && (
                <button
                  className="btn btn-sm btn-uno"
                  onClick={() => handleUnoPlayClick(singleCard)}
                >
                  按 UNO 出牌
                </button>
              )}

              {me.mainHand.length === 1 && !me.unoCalled && (
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => onDispatch({ type: 'CALL_UNO', seat: mySeat })}
                >
                  📢 喊 UNO! (+1叠层)
                </button>
              )}

              {selectedCardIds.length > 0 && (
                <button className="btn btn-xs" onClick={clearSelection}>清空</button>
              )}
            </div>
          </div>

          <div className="cards-strip">
            {displayHand.map((card) => {
              const sel = selectedCardIds.includes(card.id);
              const unoPlayable =
                isMyMainTurn &&
                !me.leBuSiShuActive &&
                canPlayAsUno(card, state.unoTopCard, state.unoActiveColor);
              return (
                <CardVisual
                  key={card.id}
                  card={card}
                  selected={sel}
                  unoReady={unoPlayable}
                  dimmed={activeSkill !== null && !isCardAllowedForSkill(card, activeSkill)}
                  skillLit={activeSkill !== null && isCardAllowedForSkill(card, activeSkill)}
                  officeMode={officeMode}
                  onClick={() => toggleCard(card)}
                />
              );
            })}
            {me.mainHand.length === 0 && <div className="empty-hand">主手牌已空</div>}
          </div>
        </div>

        {/* Sichuan 血流 Mahjong Tray */}
        <div className="hand-section mj-section">
          <div className="hand-header">
            <div className="me-summary">
              <strong>四川血流麻将</strong>
              <span className="dq-tag">缺{SUIT_LABEL[me.dingque]}</span>
              {me.huCount > 0 && <span className="hu-badge">已胡×{me.huCount} ({me.totalFan}番)</span>}
              {me.huTiles && me.huTiles.length > 0 && (
                <span className="hu-badge" title="已打出并公开展示给对手的胡牌">
                  已亮胡牌：{me.huTiles.map(formatTile).join(' ')}
                </span>
              )}
              {tingList.length > 0 && (
                <span className="ting-chip">
                  听牌：{tingList.slice(0, 6).map(formatTileKey).join(' ')}
                  {tingList.length > 6 && '…'}
                </span>
              )}
            </div>

            <div className="hand-actions">
              {!me.bingLiangActive && (isMyMainTurn || isMyEndMahjong) && selfMj.canZimoHu && (
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => onDispatch({ type: 'SELF_MAHJONG_ACTION', seat: mySeat, action: 'zimo_hu' })}
                >
                  自摸胡！（亮出胡牌 · 🚀{selfMj.huResult.fan >= 4 ? '2枚' : '1枚'}导弹 · {selfMj.huResult.fan}番）
                </button>
              )}
              {!me.bingLiangActive && isMyMainTurn &&
                selfMj.anGangKeys.map((k) => (
                  <button
                    key={k}
                    className="btn btn-sm btn-primary"
                    onClick={() => onDispatch({ type: 'SELF_MAHJONG_ACTION', seat: mySeat, action: 'an_gang', tileKey: k })}
                  >
                    暗杠 {formatTileKey(k)} (+2主牌)
                  </button>
                ))}
              {!me.bingLiangActive && isMyMainTurn &&
                selfMj.buGangKeys.map((k) => (
                  <button
                    key={k}
                    className="btn btn-sm btn-primary"
                    onClick={() => onDispatch({ type: 'SELF_MAHJONG_ACTION', seat: mySeat, action: 'bu_gang', tileKey: k })}
                  >
                    补杠 {formatTileKey(k)} (+2主牌)
                  </button>
                ))}
            </div>
          </div>

          <div className="mj-strip">
            {me.mahjongMelds.length > 0 && (
              <>
                <div className="mj-melds-tray">
                  {me.mahjongMelds.map((m, idx) => {
                    const meldLabel =
                      m.type === 'peng'
                        ? '碰'
                        : m.type === 'an_gang'
                          ? '暗杠'
                          : m.type === 'bu_gang'
                            ? '补杠'
                            : '明杠';
                    return (
                      <div key={idx} className={`mj-meld-set type-${m.type}`} title={`${meldLabel}：${formatTile(m.tiles[0])}`}>
                        <span className="mj-meld-label">{meldLabel}</span>
                        <div className="mj-meld-tiles">
                          {m.tiles.map((mt, ti) => {
                            const isFaceDown = m.type === 'an_gang' && (ti === 0 || ti === m.tiles.length - 1);
                            const isClaimed =
                              (m.type === 'peng' && ti === 1) ||
                              (m.type === 'ming_gang' && ti === 1) ||
                              (m.type === 'bu_gang' && ti === 3);
                            return (
                              <div
                                key={mt.id || ti}
                                className={`mj-meld-tile suit-${mt.suit} ${isFaceDown ? 'facedown' : ''} ${isClaimed ? 'claimed' : ''}`}
                              >
                                {isFaceDown ? (
                                  <span className="mj-back-mark">❖</span>
                                ) : (
                                  <>
                                    <span className="mj-val">{mt.value}</span>
                                    <span className="mj-suit">{SUIT_LABEL[mt.suit]}</span>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mj-hand-divider" />
              </>
            )}
            {me.mahjongHand.map((tile) => {
              const isDq = tile.suit === me.dingque;
              const isJustDrawn =
                tile.id === me.lastDrawnMahjongTileId &&
                (isMyMainTurn || isMyEndMahjong || isMyMoqieDiscard || isMyGangDiscard);
              const canClick =
                isMyPengDiscard ||
                isMyGangDiscard ||
                isMyMoqieDiscard ||
                (isMyEndMahjong && !state.turnFlags.discardedMahjong);
              return (
                <button
                  key={tile.id}
                  disabled={!canClick}
                  onClick={() => onDispatch({ type: 'DISCARD_MAHJONG', seat: mySeat, tileId: tile.id })}
                  className={`mj-tile suit-${tile.suit} ${isDq ? 'dingque' : ''} ${canClick ? 'clickable' : ''} ${isJustDrawn ? 'just-drawn' : ''}`}
                  title={isDq ? '定缺牌（优先打出）' : canClick ? '点击打出此麻将牌' : '请先结束出牌阶段进入回合结束阶段再打麻将'}
                >
                  <span className="mj-val">{tile.value}</span>
                  <span className="mj-suit">{SUIT_LABEL[tile.suit]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
