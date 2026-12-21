import * as tf from '@tensorflow/tfjs';
export const classes = ['ai_learning_speech'];
const BACKGROUND_NOISE = '_background_noise_';

class Classification {
    _type = null;
    _url = '';
    _labels = [];
    _recordTime = 2000;
    _result = [];
    _isPredicting = false;
    _audioCtx = null;
    _recognizer = null;

    constructor({ url, labels, type, recordTime, modelArtifacts }) {
        this._type = type;
        this._url = url;
        this._labels = labels;
        this._recordTime = recordTime;
        // 모델 출력 순서대로의 라벨(학습 창 transferRecognizer.wordLabels() 기준, 배경 소음 포함)
        this._outputLabels = (modelArtifacts && modelArtifacts.outputLabels) || null;
        // Store the load promise so predict() can await it if called before loading completes
        this._loadPromise = this.load(url, modelArtifacts);
    }

    get labels() {
        return this._labels;
    }

    getResult(index) {
        const result = this._result || [];
        const defaultResult = { probability: 0, className: '' };
        if (index !== undefined && index !== null) {
            // 드롭다운은 라벨 이름을 넘김. 이름이 숫자('0','1' 등)일 때 인덱스로 오해하지 않도록 이름 일치를 먼저 확인
            const label = resolveLabel(this._labels, index);
            return (
                result.find(({ className }) => String(className) === String(label)) ||
                defaultResult
            );
        }
        return result[0] || defaultResult;
    }

    unbanBlocks(blockMenu) {
        blockMenu.unbanClass(`ai_learning_classification`);
        if (this._type) {
            blockMenu.unbanClass(`ai_learning_${this._type}`);
        }
    }

    isTrained() {
        // load()는 모델이 없어도 isLoaded를 true로 두므로, 실제 모델이 복원됐는지까지 확인
        // (다른 학습 모듈들과 동일: 모델 없으면 블록이 no_model_error 토스트 후 실행 중지)
        return this.isLoaded === true && !!this.model;
    }

    openInputPopup() {
        Entry.dispatchEvent('openMLInputPopup', {
            type: this._type,
            recordTime: this._recordTime,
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

    async namePredictions(logits) {
        if (!logits) return [];
        const values = Array.from(await logits.data());
        
        // transferRecognizer의 출력 순서는 wordLabels()의 정렬 순서이며 '_background_noise_'를 포함한다.
        // 학습 창의 클래스 id는 숫자(Date.now 기반)라 정렬 시 배경 소음이 맨 뒤에 온다.
        // 저장된 outputLabels가 있으면 그 순서로, 없으면(이전 .entm) 앞에서부터 라벨 수만큼 대응시킨다.
        const outputLabels =
            this._outputLabels && this._outputLabels.length === values.length
                ? this._outputLabels
                : values.map((_, index) => this._labels[index] ?? null);

        return values
            .map((probability, index) => ({ className: outputLabels[index], probability }))
            .filter(({ className }) => className !== null && className !== undefined && className !== BACKGROUND_NOISE)
            .sort((a, b) => b.probability - a.probability);
    }

    async startPredict() {
        if (this._isPredicting || !this.isLoaded) return;
        this._isPredicting = true;

        const speechCommands = window.speechCommands;
        if (!speechCommands || !speechCommands.create) {
            console.warn('SpeechClassification: speechCommands not found on window');
            this._isPredicting = false;
            return;
        }

        // Robust offline model loading for workspace blocks
        // Since this part of the app can use file:// directly, we point to the absolute path
        const basePath = Entry.isOffline 
            ? `${window.remote.app.getAppPath()}/src/renderer/resources/lib/tensorflow/models/speech-commands/`
            : '../../renderer/resources/lib/tensorflow/models/speech-commands/';
        
        // Clean up base path for absolute resolution
        let absoluteBasePath = basePath;
        if (Entry.isOffline) {
            if (process.platform === 'win32' && absoluteBasePath.startsWith('/')) {
                absoluteBasePath = absoluteBasePath.substring(1);
            }
        }

        // Use dummy http://localhost URLs to force BROWSER mode (fetch)
        const modelUrl = 'http://localhost/model.json';
        const metadataUrl = 'http://localhost/metadata.json';

        // Shim fetch for the workspace context
        if (!window.__originalFetch) {
            window.__originalFetch = window.fetch;
            window.fetch = async function(url, options) {
                const urlStr = typeof url === 'string' ? url : (url.url || '');
                if (urlStr.includes('http://localhost/')) {
                    const fileName = urlStr.split('/').pop();
                    try {
                        const fs = window.remote ? window.remote.require('fs') : window.__require('fs');
                        const path = window.remote ? window.remote.require('path') : window.__require('path');
                        
                        let filePath = `${absoluteBasePath}${fileName}`;
                        // Ensure path is absolute and clean
                        if (Entry.isOffline && !path.isAbsolute(filePath)) {
                            filePath = path.join(absoluteBasePath, fileName);
                        }

                        const buffer = fs.readFileSync(filePath);
                        const isJson = fileName.endsWith('.json');
                        return new Response(buffer, {
                            status: 200,
                            headers: { 'Content-Type': isJson ? 'application/json' : 'application/octet-stream' }
                        });
                    } catch (e) {
                        console.error('Workspace Fetch shim failed:', e);
                    }
                }
                return window.__originalFetch(url, options);
            };
        }

        console.log('SpeechClassification: Initializing recognizer with', modelUrl);
        
        const recognizer = speechCommands.create(
            'BROWSER_FFT',
            null,
            modelUrl,
            metadataUrl
        );

        try {
            await recognizer.ensureModelLoaded();
            this._recognizer = recognizer;
        } catch (e) {
            console.error('SpeechClassification: Failed to handle model loading', e);
            this._isPredicting = false;
            return;
        }

        const predictLoop = async () => {
            if (!this._isPredicting) return;
                try {
                const { spectrogram } = await recognizer.recognize({ includeHead: false, includeSpectrogram: true });
                if (!spectrogram) return;

                const tensor = tf.tidy(() => {
                    return tf.tensor(spectrogram.data).reshape([1, 43, 232, 1]);
                });
                
                const logits = this.model.predict(tensor);
                this._result = await this.namePredictions(logits);
                console.log('Workspace prediction result:', this._result);
                
                tensor.dispose();
                logits.dispose();
            } catch (e) {
                console.error('SpeechClassification predict loop error:', e);
            }
            if (this._isPredicting) {
                requestAnimationFrame(predictLoop);
            }
        };
        predictLoop();
    }

    stopPredict() {
        this._isPredicting = false;
        this._result = [];
        if (this._recognizer) {
            this._recognizer.stopListening().catch(() => {});
            this._recognizer = null;
        }
    }

    async predict(input) {
        if (!input) {
            return [];
        }
        // Wait for model loading if still in progress (constructor calls load() without await)
        if (!this.model && this._loadPromise) {
            await this._loadPromise;
        }
        if (!this.model) {
            console.warn('SpeechClassification.predict: model not loaded yet.');
            return [];
        }
        // Accept either a raw spectrogram object { data: Float32Array, frameSize: number }
        // (sent from the Data Input popup) or a pre-built TF tensor.
        let tensor = input;
        let createdTensor = false;
        if (input.data && input.frameSize) {
            tensor = toModelInput(input.data, input.frameSize, this.model.inputs[0].shape[1]);
            createdTensor = true;
        }
        const logits = this.model.predict(tensor);
        const result = await this.namePredictions(logits);
        if (createdTensor) tensor.dispose();
        logits.dispose();
        return result;
    }


    async load(url, modelArtifacts) {
        if (modelArtifacts && modelArtifacts.modelTopology && modelArtifacts.weightDataBase64) {
            try {
                const binaryString = atob(modelArtifacts.weightDataBase64);
                const bytes = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) {
                    bytes[i] = binaryString.charCodeAt(i);
                }
                const weightData = bytes.buffer;

                this.model = await tf.loadLayersModel(tf.io.fromMemory({
                    modelTopology: modelArtifacts.modelTopology,
                    weightSpecs: modelArtifacts.weightSpecs,
                    weightData: weightData
                }));
                this.isLoaded = true;
                return;
            } catch (e) {
                console.error('SpeechClassification: Failed to load from memory artifacts', e);
            }
        }

        if (!url) {
            console.warn('SpeechClassification: No model URL provided.');
            this.isLoaded = true;
            return;
        }

        try {
            this.model = await tf.loadLayersModel(url);
            this.isLoaded = true;
        } catch (e) {
            console.error('SpeechClassification: Failed to load model from URL', e);
            this.isLoaded = true;
        }
    }

    async reload(url) {
        try {
            this.model = await tf.loadLayersModel(url || this._url);
            this.isLoaded = true;
        } catch (e) {
            console.error('SpeechClassification: Failed to reload model', e);
        }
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

// 학습(speech-commands transfer)과 같은 입력으로 맞춤:
// 1) 모델 입력 길이(43프레임≈1초)만큼, 가장 소리가 큰 프레임을 가운데로 하는 구간을 고르고
//    (짧으면 가장 조용한 값으로 채움) 2) 스펙트로그램 단위로 z-score 정규화
function toModelInput(data, frameSize, modelFrames) {
    const totalFrames = Math.floor(data.length / frameSize);
    const numFrames = modelFrames || totalFrames;
    let loudest = 0;
    let loudestSum = -Infinity;
    let minValue = Infinity;
    for (let i = 0; i < totalFrames; i++) {
        let sum = 0;
        for (let j = 0; j < frameSize; j++) {
            const v = data[i * frameSize + j];
            sum += v;
            if (v < minValue) minValue = v;
        }
        if (sum > loudestSum) {
            loudestSum = sum;
            loudest = i;
        }
    }
    const start = Math.max(0, Math.min(loudest - Math.floor(numFrames / 2), totalFrames - numFrames));
    const out = new Float32Array(numFrames * frameSize).fill(Number.isFinite(minValue) ? minValue : 0);
    out.set(data.subarray(start * frameSize, Math.min(totalFrames, start + numFrames) * frameSize));
    return tf.tidy(() => {
        const x = tf.tensor4d(out, [1, numFrames, frameSize, 1]);
        const { mean, variance } = tf.moments(x);
        return x.sub(mean).div(variance.sqrt().add(1e-7));
    });
}
