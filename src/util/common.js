import fetch from 'isomorphic-fetch';
import _isNaN from 'lodash/isNaN';
import _toNumber from 'lodash/toNumber';
import _isNumber from 'lodash/isNumber';
import _cuid from 'cuid';
import _uid from 'uid';

const _memoize = require('lodash/memoize');
const _assign = require('lodash/assign');
const { isNetworkOffline, notifyInternetRequired, notifyServerError } = require('./networkGuard');

/**
 * 실제 서버 요청 (같은 key는 memoize).
 * 실패한 Promise가 캐시에 남으면 재연결 후에도 계속 실패하므로 callApi에서 캐시를 비운다.
 */
const fetchApi = _memoize(async (key, opt) => {
    const options = _assign(
        {
            method: 'GET',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
        },
        opt
    );
    if (typeof options.data !== 'string') {
        options.body = JSON.stringify(options.data);
    }
    const queryString = options.params ? `?${Common.toQueryString(options.params)}` : '';
    const response = await fetch(`${Entry.baseUrl || ''}${options.url}${queryString}`, options);
    if (response.status >= 400) {
        const error = new Error(`API error: ${response.status}`);
        error.status = response.status;
        throw error;
    }
    const data = await response.json();
    return { data };
});

const Common = {
    toQueryString: (obj) =>
        encodeURI(
            Object.keys(obj)
                .map((k) => `${k}=${obj[k]}`)
                .join('&')
        ),
    /**
     * 온라인 서버 API 호출 (번역, 날씨, 축제, 행동수칙 등 온라인 전용 블록에서만 사용).
     * 인터넷이 없으면 '인터넷 연결이 필요합니다' 토스트 + 실행 중지 후 reject 한다.
     */
    callApi: async (key, opt) => {
        if (isNetworkOffline()) {
            notifyInternetRequired();
            throw new Error('Network offline');
        }
        try {
            return await fetchApi(key, opt);
        } catch (e) {
            fetchApi.cache = new _memoize.Cache();
            if (e instanceof TypeError) {
                // fetch 네트워크 실패(TypeError) = 인터넷 미연결 (LAN만 연결된 경우 포함)
                notifyInternetRequired();
            } else {
                // 인터넷은 되지만 서버가 오류 응답(4xx/5xx) 또는 잘못된 응답(JSON 파싱 실패)
                notifyServerError(e.status);
            }
            throw e;
        }
    },
    toNumber: (str) => {
        if (typeof str === 'number') {
            return str;
        }
        if (Array.isArray(str)) {
            return str.map((x) => Common.toNumber(x));
        }
        if (!_isNaN(parseInt(str, 10)) && !_isNaN(_toNumber(str))) {
            return _toNumber(str);
        }
        return str;
    },
    generateId() {
        return _uid(8) + _cuid();
    },
};

module.exports = Common;
