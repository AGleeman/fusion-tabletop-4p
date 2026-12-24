import React, { useEffect, useMemo, useState } from 'react';
import { getCachedRelayMode } from '../net/relayTransport';
import {
  detectPushEnvironment,
  disableWebPushForRoom,
  enableWebPushForRoom,
  getSavedPushPrefs,
  savePushPrefs,
  sendTestPush,
  syncExistingPushSubscription,
} from '../net/pushClient';

interface Props {
  roomCode: string | null;
  desktopNotify: boolean;
  onToggleDesktopNotify: () => void;
  onPushEnabledChange?: (enabled: boolean) => void;
  onClose: () => void;
}

export const PushNotifyModal: React.FC<Props> = ({
  roomCode,
  desktopNotify,
  onToggleDesktopNotify,
  onPushEnabledChange,
  onClose,
}) => {
  const env = useMemo(() => detectPushEnvironment(), []);
  const relayMode = getCachedRelayMode();
  const [pushEnabled, setPushEnabled] = useState(() => getSavedPushPrefs().enabled);
  const [disguised, setDisguised] = useState(() => getSavedPushPrefs().disguised);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setPushEnabled(getSavedPushPrefs().enabled);
    setDisguised(getSavedPushPrefs().disguised);
  }, []);

  const handleEnable = async () => {
    setBusy(true);
    setStatusMsg(null);
    const res = await enableWebPushForRoom(roomCode, disguised);
    setBusy(false);
    if (res.ok) {
      setPushEnabled(true);
      onPushEnabledChange?.(true);
      setStatusMsg({ kind: 'ok', text: '✅ 锁屏推送已开启！你可以点下方「发送测试提醒」锁屏验证一下。' });
    } else {
      setStatusMsg({ kind: 'err', text: `⚠ ${res.error}` });
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    await disableWebPushForRoom(roomCode);
    setBusy(false);
    setPushEnabled(false);
    onPushEnabledChange?.(false);
    setStatusMsg({ kind: 'ok', text: '已关闭本机锁屏推送提醒' });
  };

  const handleToggleDisguise = async () => {
    const next = !disguised;
    setDisguised(next);
    savePushPrefs({ enabled: pushEnabled, disguised: next });
    if (pushEnabled && roomCode) {
      await syncExistingPushSubscription(roomCode);
    }
  };

  const handleTest = async () => {
    setBusy(true);
    setStatusMsg(null);
    const res = await sendTestPush(disguised);
    setBusy(false);
    if (res.ok) {
      setStatusMsg({ kind: 'ok', text: '📨 测试推送已发出！可立即按锁屏键查看弹窗效果。' });
    } else {
      setStatusMsg({ kind: 'err', text: `⚠ ${res.error}` });
    }
  };

  const previewTitle = disguised ? '日程状态更新' : '对局已恢复';
  const previewBody = disguised ? '待办流程已恢复，请查收' : '对方已解除暂停，请继续对局';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card push-guide-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>📱 锁屏推送 & 添加到主屏幕指南</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            关闭
          </button>
        </div>

        <p className="push-privacy-note">
          🔒 <strong>零个人信息暴露</strong>：无需手机号、微信或 Apple ID，完全免装 App！仅使用苹果/安卓系统原生匿名推送通道，对局结束后自动清除。
        </p>

        {/* Smart environment banner */}
        {env.isWeChat ? (
          <div className="push-env-banner warn">
            <strong>⚠ 当前在微信内置浏览器中</strong>
            <span>请先点击右上角「···」→ 选择「在 Safari / 默认浏览器打开」，再按下方步骤添加到主屏幕。</span>
          </div>
        ) : env.isIOS && !env.isStandalone ? (
          <div className="push-env-banner warn">
            <strong>🍎 iPhone 需先「添加到主屏幕」才能收锁屏推送</strong>
            <span>这是 iOS 16.4+ 的系统要求：按下方 3 步添加到桌面后，从桌面【日程备忘】图标打开本页面再点开启即可。</span>
          </div>
        ) : relayMode === 'emqx-cn' ? (
          <div className="push-env-banner warn">
            <strong>ℹ 当前为静态演示网址（GitHub Pages）</strong>
            <span>原生锁屏推送需要自建 Linux HTTPS 服务器配合。用你家的 Linux 网址打开时，此处即可一键开启并测试锁屏推送。</span>
          </div>
        ) : (
          <div className={`push-env-banner ${pushEnabled ? 'ok' : ''}`}>
            <strong>
              {pushEnabled ? '✅ 当前设备已开启锁屏推送' : '✨ 当前环境支持开启匿名锁屏推送'}
            </strong>
            <span>
              {env.isStandalone ? '已从桌面主屏幕启动（最佳全屏体验）' : '解除暂停、暂停或暂离轮到你行动时，对方将自动收到锁屏弹窗'}
            </span>
          </div>
        )}

        {/* Controls */}
        <div className="push-actions-box">
          <div className="push-btn-row">
            {!pushEnabled ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void handleEnable()}
              >
                🔔 开启锁屏推送提醒
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-gold"
                  disabled={busy}
                  onClick={() => void handleTest()}
                >
                  🧪 发送测试提醒
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={() => void handleDisable()}
                >
                  关闭锁屏推送
                </button>
              </>
            )}
            <button
              type="button"
              className={`btn btn-sm ${desktopNotify ? 'btn-primary' : ''}`}
              onClick={onToggleDesktopNotify}
            >
              {desktopNotify ? '💻 后台页签提醒：开' : '💻 后台页签提醒：关'}
            </button>
          </div>

          <label className="push-disguise-row">
            <input
              type="checkbox"
              checked={disguised}
              onChange={() => void handleToggleDisguise()}
            />
            <span>低调办公伪装文案（推荐开启，锁屏不显示游戏相关字眼）</span>
          </label>

          {/* Simulated lock-screen preview */}
          <div className="push-preview-card">
            <div className="ppc-icon">备</div>
            <div className="ppc-text">
              <div className="ppc-top">
                <strong>{previewTitle}</strong>
                <span>刚刚</span>
              </div>
              <div className="ppc-body">{previewBody}</div>
            </div>
          </div>

          {statusMsg && (
            <div className={`push-status-msg ${statusMsg.kind}`}>{statusMsg.text}</div>
          )}
        </div>

        {/* Step-by-step setup guides */}
        <div className="push-guide-grid">
          <section className="push-guide-card">
            <h3>🍎 iPhone / iPad 添加桌面与设置提醒（3 步）</h3>
            <ol>
              <li>
                用自带 <strong>Safari 浏览器</strong> 打开自建 <code>https://</code> 游戏网址（微信里先点右上角「··· → 在浏览器打开」）。
              </li>
              <li>
                点击屏幕底部中间的 <strong>「分享」按钮（方框带向上箭头 ⬆️）</strong>，向下滑找到并点击 <strong>「添加到主屏幕」</strong> → 右上角 <strong>「添加」</strong>。
              </li>
              <li>
                回到手机桌面，点击新出现的 <strong>「日程备忘」</strong> 图标打开 → 点顶部 <strong>「🔔 锁屏提醒」</strong> → 点 <strong>「开启锁屏推送提醒」</strong> 并点弹窗中的 <strong>「允许」</strong>，最后点「发送测试提醒」验证锁屏效果！
              </li>
            </ol>
          </section>

          <section className="push-guide-card">
            <h3>🤖 安卓手机添加桌面与设置提醒（3 步）</h3>
            <ol>
              <li>
                用 <strong>Chrome / Edge</strong> 打开自建 <code>https://</code> 网址。
              </li>
              <li>
                点击右上角 <strong>「⋮ 菜单」→「添加到主屏幕 / 安装应用」</strong>，将「日程备忘」放到桌面。
              </li>
              <li>
                从桌面打开后点 <strong>「🔔 锁屏提醒 → 开启锁屏推送提醒」</strong> 并允许通知权限。
              </li>
            </ol>
          </section>
        </div>

        <div className="push-faq-box">
          <strong>常见问题排查：</strong>
          <span>① iPhone 需升级至 <strong>iOS 16.4 及以上</strong>，且必须<strong>从桌面图标打开</strong>才支持弹窗权限；</span>
          <span>② 若误点了「不允许」，可前往手机 <strong>设置 → 通知 → 日程备忘</strong> 重新打开「允许通知」；</span>
          <span>③ 手机开启了「勿扰 / 专注模式」时，请将「日程备忘」加入允许通知的应用列表。</span>
        </div>
      </div>
    </div>
  );
};
