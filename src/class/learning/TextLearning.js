import Bayes, { fromJson } from './bayes';
import * as Khaiii from 'khaiii';

export const classes = [
    'ai_learning_classification',
    'ai_learning_text'
];

const KhaiiModule = {
    isInitialized: false,
    module: undefined,
    async load(resourceRoot = `${Entry.Utils.getEntryjsPath()}/extern/khaiii`) {
        if (this.isInitialized) {
            return;
        }
        this.module = await Khaiii.initialize({
            resourceProvider: 'webfs',
            resourceRoot,
        });
        this.isInitialized = true;
    },
};

class TextNaiveBaye {
    _type = 'text';
    _url = '';
    _labels = [];
    _result = [];
    _loadModel;

    constructor({ url, labels, modelId, loadModel }) {
        this._url = url;
        this._labels = labels;
        this._loadModel = loadModel;
        this.classifier = new Bayes({
            tokenizer: this.tokenizer,
        });
        if (url || modelId) {
            this.load(url, modelId);
        }
    }

    get labels() {
        return this._labels;
    }

    unbanBlocks(blockMenu) {
        blockMenu.unbanClass(`ai_learning_classification`);
        blockMenu.unbanClass(`ai_learning_text`);
    }

    isAvailable() {
        if (!this.isLoaded) {
            throw new Error('ai learning text model load error');
        }
        return true;
    }

    getResult(indexOrName) {
        const result = this._result || [];
        const defaultResult = { probability: 0, className: '' };
        if (indexOrName !== undefined && indexOrName !== null) {
            // 드롭다운은 라벨 이름을 넘김. 이름이 숫자('0','1' 등)일 때 인덱스로 오해하지 않도록 이름 일치를 먼저 확인
            const label = resolveLabel(this._labels, indexOrName);
            return (
                result.find(({ className }) => String(className) === String(label)) || defaultResult
            );
        }
        return result[0] || defaultResult;
    }

    openInputPopup() {
        const isAvailable = this.isAvailable();
        if (!isAvailable) {
            return;
        }
        Entry.dispatchEvent('openMLInputPopup', {
            type: this._type,
            predict: async (data) => {
                this._result = await this.predict(data);
                return this._result;
            },
            url: this._url,
            labels: this._labels,
            setResult: (result) => {
                this._result = result;
            },
        });
    }

    tokenizer = async (text) => {
        if (!text) {
            return [];
        }
        try {
            if (!KhaiiModule.module) {
                await KhaiiModule.load();
            }
            const analized = KhaiiModule.module.analyze(text); // 형태소 분석 진행
            const filtered = analized
                .map((wordInfo) =>
                    wordInfo.morphs
                        .filter((morph) => {
                            const category = morph.tag.charAt(0);
                            return category === 'V' || category === 'N' || category === 'S';
                        })
                        .map((morph) => morph.lex)
                )
                .flat();
            return filtered;
        } catch (e) {
            // Fallback for non-Korean languages or if Khaiii fails to load/parse
            return text.split(/\s+/).filter(w => w.length > 0);
        }
    };

    async predict(textData) {
        if (!this.classifier) {
            return [];
        }
        this._result = await this.classifier.categorize(textData);
        return this._result;
    }

    async load(urlOrData, modelId) {
        let data;
        if (typeof urlOrData === 'object' && urlOrData !== null) {
            data = urlOrData;
        } else if (this._loadModel && typeof this._loadModel === 'function') {
            data = await this._loadModel({ url: urlOrData, modelId });
        }
        if (!data) {
            return;
        }
        const classifier = fromJson(typeof data === 'string' ? data : JSON.stringify(data));
        if (classifier) {
            this.classifier = classifier;
            // 오프라인 학습 창 모델은 학습 때와 같은 전처리로 토큰화해야 단어가 일치한다
            const isOfflineModel = classifier.options && classifier.options.preprocess === 'offline-v1';
            this.classifier.tokenizer = isOfflineModel ? offlineTokenizer : this.tokenizer;
            this.isLoaded = true;
        }
    }

    isTrained() {
        return !!this.isLoaded && !!this.classifier;
    }
}

export default TextNaiveBaye;

// ai_learning_text.html 의 preprocessText 와 동일해야 함 (options.preprocess === 'offline-v1')
const CYRILLIC_TO_LATIN = {
    А: 'A', Б: 'B', В: 'V', Г: 'G', Д: 'D', Е: 'E', Ё: 'Yo', Ж: 'J',
    З: 'Z', И: 'I', Й: 'Y', К: 'K', Л: 'L', М: 'M', Н: 'N', О: 'O',
    П: 'P', Р: 'R', С: 'S', Т: 'T', У: 'U', Ф: 'F', Х: 'X', Ц: 'Ts',
    Ч: 'Ch', Ш: 'Sh', Щ: 'Shq', Ъ: "'", Ы: 'I', Ь: '', Э: 'E', Ю: 'Yu', Я: 'Ya',
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j',
    з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
    п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts',
    ч: 'ch', ш: 'sh', щ: 'shq', ъ: "'", ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
    Ғ: "G'", ғ: "g'", Қ: 'Q', қ: 'q', Ў: "O'", ў: "o'", Ҳ: 'H', ҳ: 'h',
};
const UZBEK_SUFFIXES = ['ning', 'ning', 'ni', 'ga', 'da', 'dan', 'lar', 'miz', 'siz', 'lar', 'im', 'ing', 'si', 'i'];

function removeUzbekSuffixes(word) {
    let w = word.toLowerCase();
    let changed = true;
    while (changed) {
        changed = false;
        for (const s of UZBEK_SUFFIXES) {
            if (w.endsWith(s) && w.length > s.length + 2) {
                w = w.slice(0, -s.length);
                changed = true;
                break;
            }
        }
    }
    return w;
}

function offlineTokenizer(text) {
    if (!text) {
        return [];
    }
    const latin = String(text)
        .split('')
        .map((c) => CYRILLIC_TO_LATIN[c] ?? c)
        .join('')
        .replace(/[\u02BB\u02BC\u2018\u2019`]/g, "'");
    return latin
        .replace(/[^\p{L}\p{N}\s']/gu, ' ')
        .split(/\s+/)
        .filter((t) => t.length > 0)
        .map(removeUzbekSuffixes);
}

// 라벨 이름과 일치하면 그대로, 아니면 인덱스로 해석
function resolveLabel(labels, indexOrName) {
    const list = labels || [];
    if (list.some((name) => String(name) === String(indexOrName))) {
        return indexOrName;
    }
    return list[indexOrName] ?? indexOrName;
}
