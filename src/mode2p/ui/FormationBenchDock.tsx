import React, { useState } from 'react';
import { GameAction, GameState, GeneralId, SEAT_SHORT, Seat } from '../engine/types';
import { GENERAL_PACKS, GENERAL_PACK_COLOR, GeneralPackFilter, GENERALS, PLAYABLE_GENERAL_IDS } from '../engine/generals';
import { GeneralPortrait } from './GeneralPortrait';
import { MarkerBar } from '../../ui/MarkerBar';

interface Props {
  state: GameState;
  mySeat: Seat;
  isSolo: boolean;
  onDispatch: (action: GameAction) => void;
  onToggleHandInspector: () => void;
  showHandInspector: boolean;
  onToggleManualControl?: () => void;
}

export const FormationBenchDock: React.FC<Props> = ({
  state,
  mySeat,
  isSolo,
  onDispatch,
  onToggleHandInspector,
  showHandInspector,
  onToggleManualControl,
}) => {
  const [slot, setSlot] = useState<'primary' | 'secondary'>('primary');
  const [enemySlot, setEnemySlot] = useState<'primary' | 'secondary'>('primary');
  const [showEnemyTest, setShowEnemyTest] = useState(false);
  const [packFilter, setPackFilter] = useState<GeneralPackFilter>('全部');
  const [benchCollapsed, setBenchCollapsed] = useState(false);

  const me = state.players[mySeat];
  const isManualControl = !me.isBot;
  const enemySeat: Seat = mySeat === 0 ? 1 : 0;
  const enemy = state.players[enemySeat];

  const myBench: GeneralId[] =
    me.generalBench && me.generalBench.length > 0 ? me.generalBench : PLAYABLE_GENERAL_IDS;
  const enemyBench: GeneralId[] =
    enemy.generalBench && enemy.generalBench.length > 0 ? enemy.generalBench : PLAYABLE_GENERAL_IDS;

  const activePrimary = GENERALS[me.generalId];
  const activeSecondary =
    state.dualGenerals && me.secondaryGeneralId && me.secondaryGeneralId !== 'none'
      ? GENERALS[me.secondaryGeneralId]
      : null;

  const pendingPrimary =
    me.pendingGeneralId && me.pendingGeneralId !== me.generalId ? GENERALS[me.pendingGeneralId] : null;
  const pendingSecondary =
    state.dualGenerals &&
    me.pendingSecondaryGeneralId &&
    me.pendingSecondaryGeneralId !== me.secondaryGeneralId
      ? GENERALS[me.pendingSecondaryGeneralId]
      : null;

  const pickMyGeneral = (gid: GeneralId) => {
    onDispatch({
      type: 'QUEUE_GENERAL_SWAP',
      seat: mySeat,
      slot: state.dualGenerals ? slot : 'primary',
      generalId: gid,
    });
  };

  const pickEnemyGeneral = (gid: GeneralId) => {
    onDispatch({
      type: 'QUEUE_GENERAL_SWAP',
      seat: enemySeat,
      slot: state.dualGenerals ? enemySlot : 'primary',
      generalId: gid,
    });
  };

  return (
    <section className="formation-bench-dock">
      <div className="bench-header">
        <div className="bench-title-group">
          <strong>♟️ 排兵布阵 · 挂机换将台（{state.dualGenerals ? '双将测试模式' : '单将轮换模式'}）</strong>
          <span className="bench-sub">
            {isManualControl ? (
              <strong>✋ 当前已手动接管操作（可亲自走棋、出牌、打麻将；切后台或离席将自动恢复 AI 托管）</strong>
            ) : (
              <>
                双方操作由满级 AI 自动执行 · <strong>回合开始、回合结束，或触发预备武将技能时立即换将</strong>（回合外技能切将每轮限 1 次） · 离席自动托管
              </>
            )}
          </span>
        </div>
        <div className="bench-header-actions">
          {state.phase === 'playing' && onToggleManualControl && (
            <button
              type="button"
              className={`btn btn-sm ${isManualControl ? 'btn-danger' : 'btn-gold'}`}
              onClick={onToggleManualControl}
              title={
                isManualControl
                  ? '交还给满级 AI 自动执行走棋、出牌与打麻将'
                  : '暂停本方 AI 自动操作，改为你亲自走棋、出牌与打麻将（切后台/离席自动恢复托管）'
              }
            >
              {isManualControl ? '🤖 切回自动托管' : '✋ 手动接管'}
            </button>
          )}
          <span className={`marker-chip status ${me.offTurnSwapUsed ? 'black' : 'red'}`} title="自己回合外触发预备武将技能并立即换将的本轮次数限制">
            ⚡ 回合外切将：{me.offTurnSwapUsed ? '本轮已用' : '可用(1次)'}
          </span>
          <button
            type="button"
            className={`btn btn-sm ${me.autoSwapGenerals ? 'btn-gold' : ''}`}
            onClick={() =>
              onDispatch({
                type: 'TOGGLE_AUTO_SWAP_GENERALS',
                seat: mySeat,
                enabled: !me.autoSwapGenerals,
              })
            }
            title="开启后 AI 每回合自动为你挑选最优武将（你仍可手动点击覆盖本轮预约）"
          >
            {me.autoSwapGenerals ? '🤖 AI自动选将：开' : '🤖 AI自动选将：关'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              onDispatch({
                type: 'AI_PICK_BENCH_GENERAL',
                seat: mySeat,
              })
            }
            title="由 AI 根据当前手牌和局势立即为你预约最优武将"
          >
            ✨ AI推荐选将
          </button>
          <button
            type="button"
            className={`btn btn-sm ${benchCollapsed ? 'btn-primary' : ''}`}
            onClick={() => setBenchCollapsed((v) => !v)}
          >
            {benchCollapsed ? '🔽 展开选将池' : '🔼 收起选将池'}
          </button>
          {!isManualControl && (
            <button
              type="button"
              className={`btn btn-sm ${showHandInspector ? 'btn-gold' : ''}`}
              onClick={onToggleHandInspector}
            >
              {showHandInspector ? '隐藏手牌/麻将详情' : '👁 查看当前手牌与麻将'}
            </button>
          )}
          {isSolo && (
            <button
              type="button"
              className={`btn btn-sm ${showEnemyTest ? 'btn-primary' : ''}`}
              onClick={() => setShowEnemyTest((v) => !v)}
            >
              {showEnemyTest ? '收起敌方测试选将' : '🎯 测试：指定敌方武将'}
            </button>
          )}
        </div>
      </div>

      {/* Active Lineup Summary */}
      <div className="bench-active-row">
        <div className={`bench-active-card ${state.dualGenerals && slot === 'primary' ? 'editing' : ''}`}>
          <GeneralPortrait generalId={me.generalId} size="md" />
          <div className="bench-active-info">
            <div className="bench-active-top">
              <span className="bench-slot-badge primary">主将</span>
              <strong>{activePrimary.name}</strong>
              <span className="bench-skill-tags">{activePrimary.skillNames.join(' · ')}</span>
            </div>
            <div className="bench-active-desc">{activePrimary.summary}</div>
            {me.autoSwapGenerals && (
              <div className="bench-pending-pill">🤖 已开启 AI 自动选将（手动点击仍可覆盖本轮预约）</div>
            )}
            {pendingPrimary && (
              <div className="bench-pending-pill">⏳ 下回合切换为：{pendingPrimary.name}（{pendingPrimary.skillNames.join('·')}）</div>
            )}
            <MarkerBar player={me} enableGenerals={state.enableGenerals} compact />
          </div>
        </div>

        {state.dualGenerals && (
          <div className={`bench-active-card ${slot === 'secondary' ? 'editing' : ''}`}>
            <GeneralPortrait generalId={me.secondaryGeneralId ?? 'none'} size="md" />
            <div className="bench-active-info">
              <div className="bench-active-top">
                <span className="bench-slot-badge secondary">副将</span>
                <strong>{activeSecondary ? activeSecondary.name : '未设置'}</strong>
                {activeSecondary && (
                  <span className="bench-skill-tags">{activeSecondary.skillNames.join(' · ')}</span>
                )}
              </div>
              <div className="bench-active-desc">
                {activeSecondary ? activeSecondary.summary : '请在下方武将池选择副将'}
              </div>
              {pendingSecondary && (
                <div className="bench-pending-pill">
                  ⏳ 下回合切换为：{pendingSecondary.name}（{pendingSecondary.skillNames.join('·')}）
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {!benchCollapsed && (
      <>
      {/* Slot Toggle (Dual-General Mode) */}
      {state.dualGenerals && (
        <div className="bench-slot-tabs">
          <button
            type="button"
            className={`btn btn-sm ${slot === 'primary' ? 'btn-gold' : ''}`}
            onClick={() => setSlot('primary')}
          >
            👑 更换主将
          </button>
          <button
            type="button"
            className={`btn btn-sm ${slot === 'secondary' ? 'btn-primary' : ''}`}
            onClick={() => setSlot('secondary')}
          >
            ⚔ 更换副将
          </button>
          <span className="bench-hint-inline">
            点击已选中的另一个槽位武将时会自动对调主副将；双将手牌上限取两者最大值（当前上限 {me.handLimit + me.unoStack}）。
          </span>
        </div>
      )}

      {/* Expansion Pack Filter Tabs */}
      <div className="pack-filter-row">
        {GENERAL_PACKS.map((pk) => (
          <button
            key={pk}
            type="button"
            className={`pack-pill ${packFilter === pk ? 'active' : ''}`}
            onClick={() => setPackFilter(pk)}
          >
            {pk}
          </button>
        ))}
        <span className="pack-count-hint">共 {myBench.filter((id) => packFilter === '全部' || GENERALS[id].pack === packFilter).length} 将</span>
      </div>

      {/* Player's General Bench Grid */}
      <div className="bench-grid">
        {myBench
          .filter((gid) => packFilter === '全部' || GENERALS[gid].pack === packFilter)
          .map((gid) => {
          const g = GENERALS[gid];
          const isPrimary = me.generalId === gid;
          const isSecondary = Boolean(state.dualGenerals && me.secondaryGeneralId === gid);
          const isPendingP = me.pendingGeneralId === gid;
          const isPendingS = Boolean(state.dualGenerals && me.pendingSecondaryGeneralId === gid);
          return (
            <button
              key={gid}
              type="button"
              className={[
                'bench-card',
                isPrimary ? 'is-primary' : '',
                isSecondary ? 'is-secondary' : '',
                isPendingP || isPendingS ? 'is-pending' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => pickMyGeneral(gid)}
              title={`${g.name}（${g.skillNames.join('·')}）：${g.summary}`}
            >
              <GeneralPortrait generalId={gid} size="sm" />
              <div className="bench-card-meta">
                <div className="bench-card-name">
                  <strong>{g.name}</strong>
                  {g.pack !== '标准' && (
                    <span className="pack-badge" style={{ background: GENERAL_PACK_COLOR[g.pack] }}>{g.pack}</span>
                  )}
                  <span className="bench-card-limit">上{g.handLimit}</span>
                </div>
                <div className="bench-card-skills">{g.skillNames.join(' · ')}</div>
                <div className="bench-card-flags">
                  {isPrimary && <span className="bc-flag primary">当前主</span>}
                  {isSecondary && <span className="bc-flag secondary">当前副</span>}
                  {isPendingP && <span className="bc-flag pending">预约主</span>}
                  {isPendingS && <span className="bc-flag pending">预约副</span>}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Solo Sandbox Enemy General Selector */}
      {isSolo && showEnemyTest && (
        <div className="bench-enemy-box">
          <div className="bench-enemy-head">
            <strong>🎯 测试工具：手动指定 {SEAT_SHORT[enemySeat]}军（AI）下回合武将</strong>
            {state.dualGenerals && (
              <div className="preset-row">
                <button
                  type="button"
                  className={`btn btn-xs ${enemySlot === 'primary' ? 'btn-gold' : ''}`}
                  onClick={() => setEnemySlot('primary')}
                >
                  敌方主将
                </button>
                <button
                  type="button"
                  className={`btn btn-xs ${enemySlot === 'secondary' ? 'btn-primary' : ''}`}
                  onClick={() => setEnemySlot('secondary')}
                >
                  敌方副将
                </button>
              </div>
            )}
          </div>
          <div className="bench-grid compact">
            {enemyBench.map((gid) => {
              const g = GENERALS[gid];
              const isPrimary = enemy.generalId === gid;
              const isSecondary = Boolean(state.dualGenerals && enemy.secondaryGeneralId === gid);
              const isPending =
                enemy.pendingGeneralId === gid ||
                Boolean(state.dualGenerals && enemy.pendingSecondaryGeneralId === gid);
              return (
                <button
                  key={`en_${gid}`}
                  type="button"
                  className={`bench-card ${isPrimary ? 'is-primary' : ''} ${isSecondary ? 'is-secondary' : ''} ${isPending ? 'is-pending' : ''}`}
                  onClick={() => pickEnemyGeneral(gid)}
                >
                  <GeneralPortrait generalId={gid} size="sm" />
                  <div className="bench-card-meta">
                    <div className="bench-card-name">
                      <strong>{g.name}</strong>
                    </div>
                    <div className="bench-card-skills">{g.skillNames.join(' · ')}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
      </>
      )}
    </section>
  );
};
