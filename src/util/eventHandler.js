/**
 * Add event listener
 * @param {!string} eventName
 * @param {function} fn
 */
Entry.addEventListener = function(eventName, fn) {
    if (!this.events_) {
        this.events_ = {};
    }

    if (!this.events_[eventName]) {
        this.events_[eventName] = [];
    }
    if (fn instanceof Function) {
        this.events_[eventName].push(fn);
    }

    return true;
};

/**
 * Entry.init()보다 오래 사는 모듈 싱글턴(audioUtils, videoUtils, mediaPipeUtils 등)의 리스너.
 * 이 모듈들은 무거운 초기화를 한 번만 하므로 리스너도 한 번만(중복 없이) 등록한다.
 * 그런데 Entry.init()은 events_를 비우므로(오프라인 앱은 새 작품/작품 열기마다 재호출),
 * 여기 보관해 두었다가 Entry.init() 직후 restorePersistentEventListeners()로 다시 붙인다.
 */
const persistentEvents_ = [];

/**
 * Add event listener that survives Entry.init()
 * @param {!string} eventName
 * @param {function} fn
 */
Entry.addPersistentEventListener = function(eventName, fn) {
    if (!persistentEvents_.some((e) => e.eventName === eventName && e.fn === fn)) {
        persistentEvents_.push({ eventName, fn });
    }
    return Entry.addEventListener(eventName, fn);
};

/**
 * Re-attach persistent listeners (no duplicates)
 */
Entry.restorePersistentEventListeners = function() {
    persistentEvents_.forEach(({ eventName, fn }) => {
        const listeners = Entry.events_ && Entry.events_[eventName];
        if (!listeners || !listeners.includes(fn)) {
            Entry.addEventListener(eventName, fn);
        }
    });
};

/**
 * Dispatch event
 * @param {!string} eventName
 * @param {*} args
 */
Entry.dispatchEvent = function(eventName, ...args) {
    if (!this.events_) {
        this.events_ = {};
        return;
    }

    const events = this.events_[eventName];
    if (_.isEmpty(events)) {
        return;
    }

    events.forEach((func) => func.apply(window, args));
};

/**
 * Remove event listener
 * @param {!string} eventName
 * @param {function} fn
 */
Entry.removeEventListener = function(eventName, fn) {
    const events = this.events_[eventName];
    if (_.isEmpty(events)) {
        return;
    }
    this.events_[eventName] = events.filter((a) => fn !== a);
};

/**
 * Remove event listener
 * @param {!string} eventName
 */
Entry.removeAllEventListener = function(eventName) {
    if (!this.events_ || !this.events_[eventName]) {
        return;
    }
    delete this.events_[eventName];
};
