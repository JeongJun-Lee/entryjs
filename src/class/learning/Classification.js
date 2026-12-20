import InputPopup from './InputPopup';

export const classes = ['ai_learning_speech'];

class Classification {
    #type = null;
    #url = '';
    #labels = [];
    #recordTime = 2000;
    #popup = null;

    constructor({ url, labels, type, recordTime }) {
        this.#type = type;
        this.#url = url;
        this.#labels = labels;
        this.#recordTime = recordTime;
        this.isLoaded = true;
    }

    isTrained() {
        return !!this.isLoaded;
    }

    getResult(indexOrName) {
        const result = this.#popup?.result || [];
        const defaultResult = { probability: 0, className: '' };
        if (indexOrName !== undefined && indexOrName !== null) {
            // 드롭다운은 라벨 이름을 넘김. 이름이 숫자('0','1' 등)일 때 인덱스로 오해하지 않도록 이름 일치를 먼저 확인
            const label = resolveLabel(this.#labels, indexOrName);
            return (
                result.find(({ className }) => String(className) === String(label)) || defaultResult
            );
        }
        return result[0] || defaultResult;
    }

    unbanBlocks(blockMenu) {
        blockMenu.unbanClass(`ai_learning_classification`);
        if (this.#type) {
            blockMenu.unbanClass(`ai_learning_${this.#type}`);
        }
    }

    openInputPopup() {
        this.#popup = new InputPopup({
            url: this.#url,
            labels: this.#labels,
            type: this.#type,
            recordTime: this.#recordTime,
        });
        this.#popup.open();
    }


}

export default Classification;

// 라벨 이름과 일치하면 그대로, 아니면 인덱스로 해석
function resolveLabel(labels, indexOrName) {
    const list = labels || [];
    if (list.some((name) => String(name) === String(indexOrName))) {
        return indexOrName;
    }
    return list[indexOrName] ?? indexOrName;
}
