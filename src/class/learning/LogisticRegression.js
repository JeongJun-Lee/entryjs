import * as tf from '@tensorflow/tfjs';
import _floor from 'lodash/floor';
import _max from 'lodash/max';
import _sum from 'lodash/sum';
import _mean from 'lodash/mean';
import _toNumber from 'lodash/toNumber';
import _isNaN from 'lodash/isNaN';
import LearningBase from './LearningBase';
import Utils from './Utils';

export const classes = [
    'ai_learning_train',
    'ai_learning_logistic_regression',
    'logistic_regression_attr_1',
    'logistic_regression_attr_2',
    'logistic_regression_attr_3',
    'logistic_regression_attr_4',
    'logistic_regression_attr_5',
    'logistic_regression_attr_6',
    'logistic_regression_attr_7',
    'logistic_regression_attr_8',
    'logistic_regression_attr_9',
    'logistic_regression_attr_10',
    'logistic_regression_attr_11',
    'logistic_regression_attr_12',
];

class LogisticRegression extends LearningBase {
    type = 'logistic_regression';

    init({ name, url, result, table, trainParam, model }) {
        this.name = name;
        this.trainParam = trainParam || {};
        // Preserve trained result across stop-event re-init.
        // The 'stop' event calls init() with stale constructor params;
        // if we already have a trained result, keep it intact.
        if (this.result?.fields) {
            // Keep current result
        } else {
            this.result = result || {};
        }
        this.table = table;
        this.trainCallback = (value) => {
            this.view.setValue(value);
        };
        this.trained = true;

        this.attrLength = table?.select?.[0]?.length || 0;
        if (this.attrLength === 1) {
            this.chartEnable = true;
        }
        if (this.model) {
            // Already loaded or trained
        } else if (model && typeof model === 'object') {
            this.load(model);
        } else if (this.url !== url) {
            this.load(url);
            this.url = url;
        }

        this.fields = table?.select?.[0]?.map((index) => table?.fields[index]);
        this.predictFields = table?.select?.[1]?.map((index) => table?.fields[index]);

        if (!Utils.isWebGlSupport()) {
            tf.setBackend('cpu');
        }
    }

    async load(url) {
        try {
            let model;
            if (typeof url === 'object' && url !== null) {
                model = await tf.loadLayersModel({ load: () => Promise.resolve(url) });
            } else {
                model = await tf.loadLayersModel(url);
            }
            const modelData = new Promise((resolve) =>
                model.save({
                    save: (data) => {
                        const layers = data?.modelTopology?.config?.layers;
                        if (Array.isArray(layers)) {
                            data.modelTopology.config.layers.forEach((layer) => {
                                if (layer?.config?.name) {
                                    layer.config.name = `${layer.config.name}_ws`;
                                }
                            });
                        }
                        if (Array.isArray(data.weightSpecs)) {
                            data.weightSpecs.forEach((spec) => {
                                const splits = spec.name.split('/');
                                splits[0] = `${splits[0]}_ws`;
                                spec.name = splits.join('/');
                            });
                        }
                        resolve(data);
                    },
                })
            );
            this.model = await tf.loadLayersModel({ load: () => modelData });
            this.attrValueMaps = this.result?.attrValueMaps || {};
            model.dispose();
        } catch (e) {
            console.error('LogisticRegression model load failed:', e);
            Entry.toast.alert(
                typeof Lang !== 'undefined' ? (Lang.Msgs?.warn || '경고') : '경고',
                typeof Lang !== 'undefined' && Lang.AiLearning?.load_error
                    ? Lang.AiLearning.load_error
                    : '모델을 불러오는 중 오류가 발생했습니다. 다시 학습시켜 주세요.'
            );
        }
    }

    async reload(url) {
        try {
            this.model = await tf.loadLayersModel(url || this.url);
            this.isLoaded = true;
        } catch (e) {
            console.error('LogisticRegression model reload failed:', e);
            Entry.toast.alert(
                typeof Lang !== 'undefined' ? (Lang.Msgs?.warn || '경고') : '경고',
                typeof Lang !== 'undefined' && Lang.AiLearning?.load_error
                    ? Lang.AiLearning.load_error
                    : '모델을 불러오는 중 오류가 발생했습니다. 다시 학습시켜 주세요.'
            );
        }
    }

    async train() {
        try {
            this.setTable();
        } catch (e) {
            return;
        }
        this.trained = false;
        this.model = null;
        let currentEpoch = 0;
        let percent = 0;
        this.trainCallback(1);

        const { validationRate = 0.25, testRate = 0.2 } = this.trainParam;
        const {
            trainData,
            validateData,
            testArr,
            select,
            fields,
            valueMap,
            dataLength,
            numClass,
            hasMissing,
            attrValueMaps,
            scaler,
        } = getData(validationRate, testRate, this.table, this.trainParam);

        if (hasMissing) {
            this.trainCallback(0);
            const msg = typeof Lang !== 'undefined' && Lang.AiLearning?.missing_value_error
                ? Lang.AiLearning.missing_value_error
                : '결측치가 존재하여 학습을 중단합니다. 결측치를 처리한 후에 재학습을 진행하세요.';
            Entry.toast.alert(
                typeof Lang !== 'undefined' ? (Lang.Msgs?.warn || '경고') : '경고',
                msg
            );
            throw new Error(msg);
        }

        this.valueMap = Object.fromEntries(
            Object.entries(valueMap).map(([key, value]) => [value, key])
        );
        this.model = createModel(dataLength, numClass);
        this.lastHistory = await trainModel(
            this.model,
            trainData,
            validateData,
            this.trainParam,
            () => {
                currentEpoch = currentEpoch + 1;
                percent = _floor((currentEpoch / this.trainParam.epochs) * 100);
                this.trainCallback(Math.min(percent, 100));
            }
        );
        // 이후의 평가와 예측은 원본 입력값을 그대로 사용한다
        applyScalerToWeights(this.model.getLayer('log_dense_ws'), scaler);
        const { score, confusionMatrix } = await this.evaluate(
            this.model,
            testArr,
            valueMap,
            numClass
        );
        const { accuracy, f1, precision, recall } = score;
        this.trained = true;
        this.result = {
            select,
            fields,
            confusionMatrix,
            accuracy,
            f1,
            valueMap: this.valueMap,
            attrValueMaps,
            precision,
            recall,
        };
        this.attrLength = select[0].length;
        this.updateFields();
        this.trainCallback(100);
    }

    updateFields() {
        this.fields = this.table?.select?.[0]?.map((index) => this.table?.fields[index]);
        this.predictFields = this.table?.select?.[1]?.map((index) => this.table?.fields[index]);
    }

    async predict(array) {
        if (!this.model) {
            throw new Error("can't predict: no model");
        }
        const attrFiltered = this.result?.select?.[0] || [];
        const encodedArray = array.map((val, index) => {
            const originalIndex = attrFiltered[index];
            const num = parseFloat(val);
            if (!_isNaN(num)) {
                return num;
            }
            const map = this.attrValueMaps?.[originalIndex];
            if (map) {
                const trimmedValue = typeof val === 'string' ? val.trim() : val;
                return map[trimmedValue] || 0;
            }
            return 0;
        });

        const xs = tf.tensor([encodedArray]);
        const preds = this.model.predict(xs);
        const resultArray = preds.arraySync();
        const valueMap = this.result?.valueMap || {};
        this.predictResult = resultArray
            .map((arr) =>
                arr.map((probability, index) => ({
                    probability: _floor(probability, 3),
                    className: valueMap[index + 1],
                }))
            )
            .flat();
    }

    async evaluate(model, validateData = [{ x: 0, y: 0 }], classMap, numClass) {
        const evalData = validateData;
        const xs = tf.tensor(Array.from(evalData, (evalData) => evalData.x));
        const ys = tf.tensor(Array.from(evalData, (evalData) => evalData.y)).argMax(-1);
        const preds = model.predict(xs);
        const pred = preds.argMax(-1);
        const confusionMatrixZip = await tf.math.confusionMatrix(ys, pred, numClass);
        const matrixArray = Array.from(confusionMatrixZip.dataSync());
        const confusionMatrix = Utils.arrayToMatrix(matrixArray, numClass);
        const score = Utils.getScores(confusionMatrix, numClass);
        return {
            score,
            confusionMatrix,
        };
    }
    isTrained() {
        return this.trained && !!this.model;
    }
}

export default LogisticRegression;

function createModel(inputShape, numClasses = 1) {
    const model = tf.sequential({
        layers: [
            tf.layers.dense({
                name: 'log_dense_ws',
                inputShape: [inputShape],
                units: numClasses,
                // 오프라인 학습 창(ai_learning_logistic.html)과 같은 구조. 편향은 표준화를 가중치에 합칠 때도 필요하다
                activation: 'softmax',
                useBias: true,
                kernelInitializer: tf.initializers.varianceScaling({}),
            }),
        ],
    });
    return model;
}

async function trainModel(model, inputs, outputs, trainParam, onEpochEnd) {
    const {
        batchSize = 0,
        epochs = 0,
        optimizer: optimizerStr = 'adam',
        learningRate = 0.1,
    } = trainParam;
    // 학습 창과 최적화 알고리즘 블록은 'adam', 예전 모델은 'adm'을 사용한다
    const optimizer =
        optimizerStr === 'sgd' ? tf.train.sgd(learningRate * 1) : tf.train.adam(learningRate * 1);
    model.compile({
        optimizer,
        loss: tf.losses.meanSquaredError,
        metrics: ['acc', 'ce'],
    });
    return await model.fitDataset(inputs.batch(batchSize * 1), {
        epochs: epochs * 1,
        validationData: outputs.batch(batchSize * 1),
        callbacks: {
            onEpochEnd,
        },
    });
}

function getData(validationRate, testRate, data, trainParam) {
    const tempMap = {};
    const tempMapCount = {};
    const ATTR_STR2NUM_MAP = {};
    const ATTR_STR2NUM_MAP_COUNT = {};

    let { select = [[0], [1]], data: table, fields, id: tableId } = data;

    // V23: Restore fallback for default sample data (test_table_1) if fields are lost
    if ((!fields || fields.length === 0) && tableId === 'test_table_1') {
        const def = typeof Lang !== 'undefined' && Lang.AiLearningTree ? Lang.AiLearningTree : null;
        fields = [
            (def && def.sample_field_1) || '꽃받침 길이',
            (def && def.sample_field_2) || '꽃받침 너비',
            (def && def.sample_field_3) || '꽃잎 길이',
            (def && def.sample_field_4) || '꽃잎 너비',
            (def && def.sample_field_5) || '품종'
        ];
    }

    const [attr, predict] = select;
    const filtered = table.filter((row) => {
        const label = row[predict[0]];
        const hasLabel = label !== undefined && label !== null && String(label).trim() !== '';
        const hasAttrs = attr.every((i) => {
            const val = row[i];
            return val !== undefined && val !== null && String(val).trim() !== '';
        });
        return hasLabel && hasAttrs;
    });

    const hasMissing = table.some((row) => {
        const label = row[predict[0]];
        const hasLabel = label !== undefined && label !== null && String(label).trim() !== '';
        const hasAttrs = attr.every((i) => {
            const val = row[i];
            return val !== undefined && val !== null && String(val).trim() !== '';
        });
        return !hasLabel || !hasAttrs;
    });

    const dataArray = filtered
        .map((row) => ({
            x: attr.map((i) => {
                const val = row[i];
                const num = parseFloat(val);
                if (!_isNaN(num)) {
                    return num;
                }
                return Utils.stringToNumber(i, val, ATTR_STR2NUM_MAP, ATTR_STR2NUM_MAP_COUNT);
            }),
            y: Utils.stringToNumber(predict[0], row[predict[0]], tempMap, tempMapCount),
        }))
        .map((row) => {
            const yRow = Array(tempMapCount[predict[0]]).fill(0);
            yRow[row.y - 1] = 1;
            return {
                x: row.x,
                y: yRow,
            };
        });
    const [train, validate, test] = sliceArray(dataArray, validationRate, testRate);

    // 학습 데이터 기준으로 표준화한 값으로 학습한다 (원본 값이 크면 출력이 포화되어 학습이 멈춤)
    const scaler = getStandardScaler(train.map(({ x }) => x));
    const scale = (rows) => rows.map(({ x, y }) => ({ x: scaler.transform(x), y }));

    return {
        trainData: arrayToZip(scale(train)),
        validateData: arrayToZip(scale(validate)),
        scaler,
        testArr: test,
        select,
        fields: attr.map((i) => fields && fields[i] ? fields[i] : `Col ${i}`),
        valueMap: { ...tempMap[predict[0]] },
        attrValueMaps: ATTR_STR2NUM_MAP,
        dataLength: attr.length,
        numClass: tempMapCount[predict[0]] || 1,
        hasMissing,
    };
}

// 열마다 평균 0, 표준편차 1로 바꾸는 기준을 구한다. 값이 모두 같은 열은 invStd를 0으로 두어 판정에 쓰지 않는다
function getStandardScaler(rows) {
    const mean = (rows[0] || []).map((_, i) => _mean(rows.map((row) => row[i])));
    const invStd = mean.map((m, i) => {
        const std = Math.sqrt(_mean(rows.map((row) => (row[i] - m) ** 2)));
        return std > 1e-9 ? 1 / std : 0;
    });
    return { mean, invStd, transform: (x) => x.map((v, i) => (v - mean[i]) * invStd[i]) };
}

// 표준화 계산을 가중치와 편향에 합쳐, 모델이 원본 입력값을 바로 받게 한다
// w·((x - mean) * invStd) + b  =  (w * invStd)·x + (b - Σ w * invStd * mean)
function applyScalerToWeights(layer, { mean, invStd }) {
    const [kernel, bias] = layer.getWeights().map((t) => t.arraySync());
    const newKernel = kernel.map((row, i) => row.map((w) => w * invStd[i]));
    const newBias = bias.map((b, c) => b - _sum(newKernel.map((row, i) => row[c] * mean[i])));
    const weights = [tf.tensor2d(newKernel), tf.tensor1d(newBias)];
    layer.setWeights(weights);
    weights.forEach((t) => t.dispose());
}

function sliceArray(dataArray, validationRate = 0.25, testRate = 0.2) {
    Utils.shuffle(dataArray);
    const testNum = dataArray.length - Math.floor(dataArray.length * testRate);
    const validateNum = Math.floor(testNum * validationRate);

    const validateArr = dataArray.slice(0, validateNum);
    const trainArr = dataArray.slice(validateNum, testNum);
    const testArr = dataArray.slice(testNum, dataArray.length);
    return [trainArr, validateArr, testArr];
}

function arrayToZip(array) {
    const xs = tf.data.array(array.map((v) => v.x));
    const ys = tf.data.array(array.map((v) => v.y));
    return tf.data.zip({ xs, ys });
}
