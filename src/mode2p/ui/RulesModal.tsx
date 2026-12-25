import React from 'react';

interface Props {
  onClose: () => void;
}

export const RulesModal: React.FC<Props> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>五合一终极牌桌（2人极速版）— 规则速查</h2>
          <button className="btn btn-sm" onClick={onClose}>关闭</button>
        </div>
        <div className="modal-body rules-grid">
          <section>
            <h3>1. 1v1 双人军棋（60 节点）</h3>
            <ul>
              <li>南军与北军正面交锋，2 处【山界】与 3 条开放战线；每人 25 枚标准军棋，<strong>无血量纯棋战</strong>。</li>
              <li><strong>每回合 1 次基础移动 + 1 次免费【杀】</strong>：免费【杀】攻击后消耗本回合移动力，不赠送额外走子；被【闪】/防具挡掉则退回前一格。</li>
              <li><strong>张飞【咆哮】/诸葛连弩</strong>：基础走空位仍限 1 次；额外打出【杀】牌可获得 <strong>仅限进攻吃子</strong> 的追击移动。</li>
              <li><strong>延时锦囊 &amp; UNO【跳过】</strong>：【UNO跳过】跳过整回合（延时锦囊留至下回合判定，主牌/军棋/麻将全跳过）；【乐不思蜀】可正常摸弃主牌与麻将，<strong>禁出牌与移棋</strong>；【兵粮寸断】可正常出牌与移棋，<strong>禁摸主牌与摸弃麻将</strong>。判定均支持司马懿/张角改判！</li>
              <li><strong>张辽【突袭】（摸牌阶段）</strong>：少摸 1 张牌，从对手处抽取 1 张主牌。</li>
              <li><strong>棋子复活（自选位置）</strong>：先选阵亡棋子，再在<strong>本方棋盘范围内点击任意空位（含行营；地雷仅限复活在本方最后两排）</strong>放置；若没有合法空位则无法复活。</li>
              <li><strong>手牌上限 = 武将血量×2（6/8 张） + UNO叠层</strong>（每喊 1 次 UNO 或<strong>打完手上所有 UNO 牌</strong>，均获得 +1 叠层，上限 +1 且可当桃/酒使用）。</li>
            </ul>
          </section>
          <section>
            <h3>2. 极速麻将（48 张，7 张起手，无定缺！）</h3>
            <ul>
              <li>仅保留 <strong>万 1–6 + 条 1–6（共 48 张，无筒子、无需定缺）</strong>，起手 <strong>7 张牌</strong>，8 张即可胡牌（2 副面子 + 1 对将）！</li>
              <li>牌墙摸空后触发 <strong>流局重开</strong>：全员重新洗牌发牌，右上角 <strong>摸牌计数自动重置</strong>（保留累计胡牌番数与战绩）。</li>
              <li>仍采用血流规则与回合结束必打 1 张麻将，胡牌发射 1~2 枚导弹（仅可摧毁敌方<strong>大本营与行营外</strong>的<strong>非军旗</strong>棋子——第1发及后续任意发、亮旗后均不可攻击军旗、两个大本营及行营内棋子）；<strong>侦察暗棋</strong>对两个大本营一视同仁（均不可侦察，不泄露旗位）。</li>
            </ul>
          </section>
          <section>
            <h3>3. 房间大厅 &amp; 1v1 联机</h3>
            <ul>
              <li>支持 <strong>1人 vs 1AI</strong> 单人挑战，或进入 <strong>「🌐 房间大厅 &amp; 建房」</strong> 创建公开/私密房邀请 1 位好友 <strong>2人联机 1v1</strong>！</li>
              <li>掉线时房主可一键点击 <strong>「🤖 AI 接管」</strong> 顺畅续玩。</li>
            </ul>
          </section>
          <section>
            <h3>4. 武将扩展包（全量收录：共 591 将 / 20 大包）与机制折算</h3>
            <ul>
              <li>100% 覆盖全部 15 章线下实体扩展包：<strong>标准(30) · 风(8) · 火(8) · 林(8) · 山(8) · 阴(7) · 雷(8) · 神(12) · 界(58) · 将(56) · 原(16) · SP(126) · 江山(44) · 始计(30) · 谋(27) · 势(9) · 封印(52) · 魔(36) · 海外(4) · 线上(44)</strong>，可按包自由开启/关闭并支持搜索。</li>
              <li><strong>自损体力</strong>：自选牺牲 1 枚己方非军旗棋子（行营内亦可）；<strong>回复体力</strong>：复活 1 枚阵亡棋子（地雷仅限最后两排）。</li>
              <li><strong>伤害+1 / 距离±1</strong>：折算为本回合战力加成；<strong>翻面</strong>：等价于【UNO 跳过】；<strong>完整拼点</strong>双方自选手牌亮牌比大小。</li>
              <li><strong>貂蝉【离间】</strong>支持指定自己作为决斗目标；支持 <strong>转换技（阳/阴）</strong>、<strong>使命技（成/败）</strong>、<strong>废除装备栏/判定区</strong> 与 <strong>额外回合</strong>。</li>
            </ul>
          </section>
          <section>
            <h3>5. 静音模式 &amp; 快捷键</h3>
            <ul>
              <li><strong>🔇 静音模式（Alt+M）</strong>：仅静音全部游戏音效，保留完整彩色画面与 UNO 花色，不改变台面配色。</li>
              <li><strong>📊 老板键（F2 或 Alt+B）</strong>：一键伪装看板并暂停 AI。</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
