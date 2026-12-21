import LearningView from './LearningView';
import DataTable from '../DataTable';

type Table = {
    id: string;
    fieldsInfo: Array<any>;
    fields: Array<string>;
    data: Array<any>;
    select: [Array<number>, Array<number>];
};
class LearningBase {
    type = 'base';
    attrLength = 0;
    name: string = '';
    view?: LearningView = null;
    trained: boolean = false;
    chartEnable: boolean = false;
    fields: Array<String> = [];
    predictFields: Array<String> = [];
    result = {};
    table: Table;
    trainParam: any = null;
    trainCallback: (value: any) => void;

    chart: any = null;
    predictResult: any = null;
    onStop: (() => void) | null = null;

    constructor(params: any = {}) {
        this.view = new LearningView({ name: params.name || '', status: 0 });
        // 정지시 data 초기화.
        // destroy()에서 해제해야 교체된(이전) 모듈이 정지 때마다 다시 init/load 되지 않음
        this.onStop = () => {
            this.init({ ...params });
        };
        Entry.addEventListener('stop', this.onStop);
        this.init({ ...params });
    }

    init({ name, result, table, trainParam }: any) {
        this.name = name;
        this.trainParam = trainParam || {};
        // Preserve trained result across stop-event re-init.
        // The 'stop' event calls init() with stale constructor params;
        // if we already have a trained result, keep it intact.
        if (!this.result || Object.keys(this.result).length === 0) {
            this.result = result || {};
        }
        this.table = table;
        this.trainCallback = (value: any) => {
            this.view.setValue(value);
        };
        this.trained = true;
        this.attrLength = table?.select?.[0]?.length || 0;
        if (this.attrLength === 2) {
            this.chartEnable = true;
        }
        this.fields = table?.select?.[0]?.map((index: number) => table?.fields[index]);
    }

    isTrained() {
        return this.trained;
    }

    setTable() {
        // table 자체가 없으면 오류
        if (!this.table) {
            Entry.toast.alert(Lang.Msgs.warn, Lang.AiLearning.train_param_error);
            throw Error(Lang.AiLearning.train_param_error);
        }
        // table.id가 없는 경우 = iris 샘플 데이터처럼 DataTable을 거치지 않는 내장 데이터
        // table.data가 이미 있으면 그대로 사용
        if (!this.table.id) {
            if (!this.table.data) {
                Entry.toast.alert(Lang.Msgs.warn, Lang.AiLearning.train_param_error);
                throw Error(Lang.AiLearning.train_param_error);
            }
            return; // 기존 데이터를 그대로 사용
        }
        // DataTable에서 최신 데이터 refresh
        const tableSource = DataTable.getSource(this.table.id);
        if (!tableSource) {
            // DataTable에서 찾지 못한 경우, 기존 table.data 사용
            if (!this.table.data) {
                Entry.toast.alert(Lang.Msgs.warn, Lang.AiLearning.train_param_error);
                throw Error(Lang.AiLearning.train_param_error);
            }
            return;
        }
        if (this.table.fieldsInfo && this.table.fieldsInfo.length !== tableSource.fields.length) {
            Entry.toast.alert(Lang.Msgs.warn, Lang.AiLearning.train_param_error);
            throw Error(Lang.AiLearning.train_param_error);
        }
        this.table.data = tableSource.rows;
        this.table.fields = tableSource.fields;
    }

    destroy() {
        if (this.onStop) {
            Entry.removeEventListener('stop', this.onStop);
            this.onStop = null;
        }
        this.view.destroy();
        if (this.chart) {
            this.chart.destroy();
            this.chart = null;
        }
    }

    setVisible(visible: boolean) {
        this.view.setVisible(visible);
    }

    unbanBlocks(blockMenu: any) {
        blockMenu.unbanClass(`ai_learning_train`);
        blockMenu.unbanClass(`ai_learning_${this.type}`);
        blockMenu.unbanClass(`${this.type}_attr_${this.attrLength}`);
        blockMenu.unbanClass(`core_attr_${this.attrLength}`);
        if (this.chartEnable) {
            blockMenu.unbanClass('ai_learning_train_chart');
        }
    }

    openChart() {
        if (!this.chartEnable) {
            return;
        }
        if (!this.chart) {
            this.generateChart();
        } else {
            this.chart.load({
                type: this.chartType,
                title: this.getChartTitle(),
                source: this.getTrainResult(),
            });
            this.chart.show();
        }
    }

    closeChart() {
        this.chart?.hide();
    }

    setTrainOption(type: string, value: any) {
        this.trainParam = {
            ...this.trainParam,
            [type]: value,
        };
    }

    getTrainOption() {
        return this.trainParam;
    }

    getTrainResult() {
        return this.result;
    }

    getResult() {
        return this.predictResult;
    }

    generateChart() {
        throw new Error('Method not implemented.');
    }

    train() {
        throw new Error('Method not implemented.');
    }

    load() {
        throw new Error('Method not implemented.');
    }

    predict() {
        throw new Error('Method not implemented.');
    }
}

export default LearningBase;
