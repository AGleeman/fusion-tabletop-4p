import { detectRelayMode, getOrCreateClientToken } from './relayTransport';

const PUSH_PREFS_KEY = 'ft_push_prefs';

export type PushEventType = 'resume' | 'pause' | 'your_turn' | 'urgent_prompt';

export interface PushPrefs {
  enabled: boolean;
  disguised: boolean;
}

export interface PushEnvironment {
  isIOS: boolean;
  isAndroid: boolean;
  isWeChat: boolean;
  isStandalone: boolean;
  isSecureContext: boolean;
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
}

export function getSavedPushPrefs(): PushPrefs {
  try {
    const raw = localStorage.getItem(PUSH_PREFS_KEY);
    if (!raw) return { enabled: false, disguised: true };
    const parsed = JSON.parse(raw) as Partial<PushPrefs>;
    return {
      enabled: Boolean(parsed.enabled),
      disguised: parsed.disguised !== false,
    };
  } catch {
    return { enabled: false, disguised: true };
  }
}

export function savePushPrefs(prefs: PushPrefs): void {
  try {
    localStorage.setItem(PUSH_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

export function detectPushEnvironment(): PushEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isWeChat: false,
      isStandalone: false,
      isSecureContext: false,
      supported: false,
      permission: 'unsupported',
    };
  }
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isWeChat = /MicroMessenger/i.test(ua);
  const isStandalone =
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  const secure = Boolean(window.isSecureContext);
  const hasApis =
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    typeof Notification !== 'undefined';
  return {
    isIOS,
    isAndroid,
    isWeChat,
    isStandalone,
    isSecureContext: secure,
    supported: secure && hasApis,
    permission: typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

async function getSwRegistration(): Promise<ServiceWorkerRegistration> {
  const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
  await navigator.serviceWorker.ready;
  return reg;
}

async function fetchVapidPublicKey(): Promise<string | null> {
  const mode = await detectRelayMode();
  if (mode !== 'self-host') return null;
  const res = await fetch('/api/push/vapid-key', { cache: 'no-store' });
  if (!res.ok) return null;
  const data = (await res.json()) as { ok?: boolean; enabled?: boolean; publicKey?: string | null };
  return data?.ok && data.enabled && data.publicKey ? data.publicKey : null;
}

export async function getActivePushSubscription(): Promise<PushSubscription | null> {
  try {
    if (!detectPushEnvironment().supported) return null;
    const reg = await navigator.serviceWorker.getRegistration('./');
    if (!reg) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function enableWebPushForRoom(
  roomCode: string | null,
  disguised: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
  const env = detectPushEnvironment();
  if (env.isWeChat) {
    return { ok: false, error: '请先点击右上角「···」选择「在 Safari / 默认浏览器打开」' };
  }
  if (env.isIOS && !env.isStandalone) {
    return { ok: false, error: 'iPhone 请先点底部分享按钮「添加到主屏幕」，再从桌面图标打开后开启！' };
  }
  if (!env.isSecureContext) {
    return { ok: false, error: '锁屏推送需要 HTTPS 加密网址（请使用自建服 https:// 链接访问）' };
  }
  if (!env.supported) {
    return { ok: false, error: '当前浏览器不支持原生 Web Push（iOS 需 16.4+ 且从桌面图标打开）' };
  }

  const mode = await detectRelayMode();
  if (mode !== 'self-host') {
    return { ok: false, error: '当前处于静态网页模式（如 GitHub Pages），请使用自建 Linux 服务器 HTTPS 网址开启锁屏推送' };
  }

  try {
    const publicKey = await fetchVapidPublicKey();
    if (!publicKey) {
      return { ok: false, error: '服务器尚未启用 Web Push 密钥，请先更新并重启服务器' };
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { ok: false, error: '通知权限未允许，请在系统「设置 → 通知 → 日程备忘」中打开通知权限' };
    }

    const reg = await getSwRegistration();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const appServerKey = urlBase64ToUint8Array(publicKey);
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey.buffer.slice(
          appServerKey.byteOffset,
          appServerKey.byteOffset + appServerKey.byteLength
        ) as ArrayBuffer,
      });
    }

    savePushPrefs({ enabled: true, disguised });

    if (roomCode) {
      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: roomCode.trim().toUpperCase(),
          clientToken: getOrCreateClientToken(),
          subscription: sub.toJSON(),
          disguised,
        }),
      });
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : '开启推送失败，请重试' };
  }
}

export async function syncExistingPushSubscription(roomCode: string): Promise<void> {
  try {
    const prefs = getSavedPushPrefs();
    if (!prefs.enabled || !roomCode) return;
    const mode = await detectRelayMode();
    if (mode !== 'self-host') return;
    const sub = await getActivePushSubscription();
    if (!sub) return;
    await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: roomCode.trim().toUpperCase(),
        clientToken: getOrCreateClientToken(),
        subscription: sub.toJSON(),
        disguised: prefs.disguised,
      }),
    });
  } catch {
    /* ignore */
  }
}

export async function disableWebPushForRoom(roomCode: string | null): Promise<void> {
  savePushPrefs({ ...getSavedPushPrefs(), enabled: false });
  try {
    const mode = await detectRelayMode();
    if (mode === 'self-host') {
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: roomCode ? roomCode.trim().toUpperCase() : '',
          clientToken: getOrCreateClientToken(),
        }),
      });
    }
    const sub = await getActivePushSubscription();
    if (sub) await sub.unsubscribe();
  } catch {
    /* ignore */
  }
}

export async function sendTestPush(
  disguised: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const sub = await getActivePushSubscription();
    if (!sub) return { ok: false, error: '尚未订阅推送，请先点击「开启锁屏推送提醒」' };
    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON(), disguised }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || '测试推送发送失败' };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : '网络异常，发送失败' };
  }
}

export async function notifyRoomPush(
  roomCode: string | null | undefined,
  eventType: PushEventType,
  targetClientTokens?: string[]
): Promise<void> {
  if (!roomCode) return;
  try {
    const mode = await detectRelayMode();
    if (mode !== 'self-host') return;
    await fetch('/api/push/notify-room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: roomCode.trim().toUpperCase(),
        senderClientToken: getOrCreateClientToken(),
        eventType,
        targetClientTokens: targetClientTokens && targetClientTokens.length > 0 ? targetClientTokens : undefined,
      }),
    });
  } catch {
    /* ignore */
  }
}
