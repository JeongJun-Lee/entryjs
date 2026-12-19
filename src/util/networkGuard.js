/**
 * 온라인 서버가 반드시 필요한 블록(서버 STT, Clova TTS, 번역 등)을 위한 네트워크 가드.
 *
 * 오프라인 대체 경로가 있는 경우(우즈베크어 STT=로컬 Vosk, Windows 우즈베크어 TTS=RHVoice)는
 * 호출하는 쪽에서 이 가드를 거치지 않아야 한다. 즉 "서버 경로로 갈 때만" 사용한다.
 */

const NOTIFY_THROTTLE_MS = 2000;
let lastNotifiedAt = 0;

/**
 * 네트워크 연결이 없다고 확실히 판단되는 경우 true.
 * (navigator.onLine === false 이거나, Electron에서 외부 네트워크 인터페이스가 하나도 없는 경우)
 */
export function isNetworkOffline() {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return true;
    }
    if (typeof window !== 'undefined' && window.require) {
        try {
            const os = window.require('os');
            const networkInterfaces = os.networkInterfaces();
            const hasNetwork = Object.values(networkInterfaces).some((interfaces) =>
                (interfaces || []).some((iface) => !iface.internal)
            );
            if (!hasNetwork) {
                return true;
            }
        } catch (e) {
            console.error('[networkGuard] network check failed:', e);
        }
    }
    return false;
}

/**
 * 경고 토스트를 띄우고 작품 실행을 중지한다.
 * 여러 스레드에서 동시에 호출되어도 토스트는 한 번만 띄운다.
 */
function alertAndStop(message) {
    const now = Date.now();
    if (now - lastNotifiedAt > NOTIFY_THROTTLE_MS) {
        lastNotifiedAt = now;
        const hasLang = typeof Lang !== 'undefined';
        if (typeof Entry !== 'undefined' && Entry.toast) {
            Entry.toast.alert((hasLang && Lang.Msgs && Lang.Msgs.warn) || '경고', message);
        }
    }
    if (typeof Entry !== 'undefined' && Entry.engine && Entry.engine.isState('run')) {
        Entry.engine.toggleStop();
    }
}

/**
 * "인터넷 연결이 필요합니다" 토스트 + 실행 중지.
 */
export function notifyInternetRequired() {
    const hasLang = typeof Lang !== 'undefined';
    alertAndStop(
        (hasLang && Lang.Msgs && Lang.Msgs.internet_required) ||
            '이 블록은 인터넷 연결이 필요합니다. 인터넷 연결을 확인한 후 다시 실행해 주세요.'
    );
}

/**
 * 인터넷은 연결되어 있으나 서버가 오류로 응답한 경우: 사유(상태 코드) 토스트 + 실행 중지.
 * @param {number|string} [status] HTTP 상태 코드 등 사유
 */
export function notifyServerError(status) {
    const hasLang = typeof Lang !== 'undefined';
    const base =
        (hasLang && Lang.Msgs && Lang.Msgs.server_error) ||
        '서버에서 오류가 발생해 이 블록을 실행할 수 없습니다. 잠시 후 다시 시도해 주세요.';
    alertAndStop(status ? `${base} (${status})` : base);
}

/**
 * 서버 요청 실패 후 원인을 가려 알린다: 인터넷 미연결이면 internet_required, 아니면 server_error.
 */
export async function notifyRequestFailure(status) {
    if (await checkInternetReachable()) {
        notifyServerError(status);
    } else {
        notifyInternetRequired();
    }
}

/**
 * 서버 경로로 가기 직전에 호출. 오프라인이면 알림 + 실행 중지 후 false를 반환한다.
 */
export function ensureOnline() {
    if (isNetworkOffline()) {
        notifyInternetRequired();
        return false;
    }
    return true;
}

/**
 * 실제 인터넷(엔트리 서버) 도달 가능 여부를 짧게 확인한다.
 * LAN은 연결됐지만 인터넷이 없는 경우처럼 isNetworkOffline()으로 판정되지 않는 상황에서,
 * 서버 요청이 실패한 뒤 원인이 인터넷 미연결인지 가리는 용도.
 */
export function checkInternetReachable(timeoutMs = 3000) {
    if (isNetworkOffline()) {
        return Promise.resolve(false);
    }
    const base = (typeof Entry !== 'undefined' && Entry.baseUrl) || 'https://playentry.org';
    const probe = fetch(base, { method: 'HEAD', mode: 'no-cors', cache: 'no-store' })
        .then(() => true)
        .catch(() => false);
    const timeout = new Promise((resolve) => setTimeout(() => resolve(false), timeoutMs));
    return Promise.race([probe, timeout]);
}

export default {
    isNetworkOffline,
    notifyInternetRequired,
    notifyServerError,
    notifyRequestFailure,
    ensureOnline,
    checkInternetReachable,
};
