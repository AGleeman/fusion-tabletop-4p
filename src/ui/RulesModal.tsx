import React from 'react';

interface Props {
  onClose: () => void;
}

export const RulesModal: React.FC<Props> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>五合一终极牌桌 — 规则速查</h2>
          <button className="btn btn-sm" onClick={onClose}>关闭</button>
        </div>
        <div className="modal-body rules-grid">
          <section>
            <h3>1. 无血量纯棋战（四角军棋 129 节点）</h3>
            <ul>
              <li><strong>军旗濒死求桃</strong>：己方军旗即将被敌子扛走时，先向<strong>本人与队友</strong>弹窗求桃——<strong>本人</strong>可用【桃】/【酒】/叠层自救，<strong>队友仅可用【桃】/叠层救援（不可用【酒】）</strong>；救活军旗后立即<strong>反杀扛旗敌子</strong>！</li>
              <li><strong>每回合 1 次基础移动 + 1 次免费【杀】</strong>：类似标准军棋吃子，<strong>免费【杀】攻击后立即消耗本回合移动力，不再赠送多余走子</strong>；若被【闪】/防具/空城挡掉则退回前一格。</li>
              <li><strong>张飞【咆哮】/诸葛连弩</strong>：基础走空位仍严格限 <strong>1 次</strong>；额外打出【杀】牌可获得 <strong>仅限进攻吃子</strong> 的追击移动（不会膨胀空位移动力！）。</li>
              <li><strong>延时锦囊 &amp; UNO【跳过】</strong>：【UNO跳过】跳过整回合（延时锦囊保留至下回合判定，主牌/军棋/麻将均跳过）；【乐不思蜀】可正常摸弃主牌与麻将，但<strong>禁出牌、禁移动/吃子军棋</strong>；【兵粮寸断】可正常出牌与移动军棋，但<strong>禁摸主牌、禁摸弃麻将</strong>。判定均带翻牌动画并支持司马懿/张角改判！</li>
              <li><strong>张辽【突袭】（摸牌阶段）</strong>：摸牌阶段触发，可放弃摸 1~2 张牌，从对应 1~2 名敌方处各抽取 1 张主牌（也可放弃突袭正常摸 4 张）。</li>
              <li><strong>棋子复活（自选位置）</strong>：使用【桃】/叠层/【仁德】复活阵亡棋子时，玩家需先选择棋子，再在<strong>本方棋盘范围内点击任意空位（含行营；地雷仅限复活在本方最后两排）</strong>放置；若没有合法空位，则无法复活。</li>
              <li><strong>手牌上限 = 武将血量×2（6/8 张） + UNO叠层数</strong>（每喊 1 次 UNO 或<strong>打完手上所有 UNO 牌</strong>，均获得 +1 叠层，上限 +1 且可当【桃】/【酒】使用）。</li>
              <li><strong>完整回合节奏</strong>：判定 → 摸牌(4主牌+1麻将，兵粮寸断均跳过) → 出牌(军棋+三国杀/斗地主/UNO，乐不思蜀均禁止) → 弃牌(按武将+UNO叠层上限，吕蒙【克己】可跳过) → <strong>回合结束阶段(必打 1 张麻将，仅兵粮寸断可跳过)</strong> → 下回合。</li>
            </ul>
          </section>

          <section>
            <h3>2. 主牌堆（376 张混洗融合牌）</h3>
            <ul>
              <li><strong>160 张三国杀军争篇</strong>（含火杀、雷杀、酒、铁索连环、火攻、兵粮寸断、藤甲、白银狮子、古锭刀、朱雀羽扇等）。</li>
              <li><strong>108 张四人斗地主扑克</strong>（2 副完整扑克：104 张花色牌 + 2 小王 + 2 大王，可与三国杀牌混搭出牌型，也可供司马懿改判）。</li>
              <li><strong>108 张标准 UNO 牌</strong>（76 张数字牌 0–9 + 32 张功能牌）；其中 <strong>UNO 2–9 可作扑克牌混搭打斗地主牌型</strong>（0、1 仅限按 UNO 出牌）。</li>
            </ul>
          </section>

          <section>
            <h3>3. 四人斗地主 &amp; 四川血流麻将</h3>
            <ul>
              <li><strong>飞机</strong>：所有可移动棋子<strong>永久工兵化</strong>（铁路任意拐弯 + 可排雷）；<strong>炸弹/王炸</strong>：倍率 ×2 + 空袭敌子（王炸另清延时锦囊）；<strong>顺子（≥5张）</strong>：点选消灭敌方 1 枚前线营外棋子（≥7 张大顺子再摸 2 张）；<strong>三张/三带</strong>：本回合战力临时 +1；<strong>对子/连对</strong>：侦察 1/2 枚暗棋；<strong>单张</strong>：仅获 +1 叠层（不加移动）；其他牌型无人能接另获 +1 额外移动与 +1 叠层（可当 杀/闪/酒/桃/麻将摸切）。</li>
              <li><strong>四川血流麻将（108 张）</strong>：开局定缺，回合结束必打 1 张；每次胡牌发射 <strong>1~2 枚导弹</strong>（仅可摧毁敌方<strong>大本营与行营外</strong>的<strong>非军旗</strong>棋子——第1发及后续任意发、亮旗后均不可攻击军旗、两个大本营及行营内棋子）；<strong>侦察暗棋</strong>对两个大本营一视同仁（均不可侦察，不泄露旗位）；碰完先打 1 张手牌；明/暗/补杠补摸 1 张（支持杠上开花 ×2番）+ 2 张主牌；<strong>牌墙摸空后触发流局，全员重新摸牌并重置右上角摸牌计数</strong>。</li>
            </ul>
          </section>

          <section>
            <h3>4. 房间大厅 &amp; 自由人机组合</h3>
            <ul>
              <li>支持<strong>双模联机大厅</strong>：部署在自建 Linux 服务器 / Sakura Frp 时自动走同源 WebSocket 直连；部署在 GitHub Pages 等静态平台时自动切换国内 WSS 中继（无需 P2P 打洞，支持 4G/5G 直连）。点击 <strong>「➕ 建房」</strong> 创建房间并复制 <code>?room=房间号</code> 分享好友。</li>
              <li>一键支持全部人机组合：<strong>1人+3AI</strong>、<strong>2人同队 vs 2AI</strong>、<strong>2人各带1AI</strong>、<strong>3人+1AI</strong>、<strong>4人全真人</strong>；也可点击空位自由换座或将任意非房主席位切换为 AI。</li>
              <li>对局中若有好友掉线，房主可一键点击 <strong>「🤖 AI 接管」</strong> 顺畅续玩。</li>
            </ul>
          </section>

          <section>
            <h3>5. 武将扩展包（全量收录：共 591 将 / 20 大包）与机制折算</h3>
            <ul>
              <li>100% 覆盖全部 15 章线下实体扩展包：<strong>标准(30) · 风(8) · 火(8) · 林(8) · 山(8) · 阴(7) · 雷(8) · 神(12) · 界(58) · 将(56) · 原(16) · SP(126) · 江山(44) · 始计(30) · 谋(27) · 势(9) · 封印(52) · 魔(36) · 海外(4) · 线上(44)</strong>，开局可按包自由开启/关闭并支持关键词搜索。</li>
              <li><strong>自损体力</strong>：自选牺牲 1 枚己方非军旗棋子（行营内亦可）；<strong>回复体力</strong>：复活 1 枚阵亡棋子（地雷仅限本方后两排）。</li>
              <li><strong>伤害+1 / 距离±1</strong>：统一折算为本回合战力加成；<strong>翻面</strong>：等价于【UNO 跳过】（延时锦囊保留）。</li>
              <li><strong>主公技</strong>：2v2 下改为队友联动（护驾/激将/救援/伪帝）；<strong>貂蝉【离间】</strong>支持指定自己作为决斗目标。</li>
              <li><strong>完整拼点</strong>：双方自选手牌亮牌比大小；支持 <strong>转换技（阳/阴）</strong>、<strong>使命技（成/败）</strong>、<strong>废除装备栏/判定区</strong> 与 <strong>额外回合（连破）</strong>。</li>
            </ul>
          </section>

          <section>
            <h3>6. 静音模式 &amp; 快捷键</h3>
            <ul>
              <li><strong>🔇 静音模式（Alt+M）</strong>：仅静音全部游戏音效，保留完整彩色画面与 UNO 花色，不改变台面配色。</li>
              <li><strong>📊 老板键（F2 或 Alt+B）</strong>：一键切换为 Q4 研发进度看板并暂停 AI，再按 F2/Esc 恢复。</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
