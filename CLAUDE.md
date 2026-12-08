# CLAUDE.md — Antigravity → Claude Code 통합 인수인계 문서

- **작성/통합일**: 2026-12-09 (기존 macOS 기준 `CLAUDE.md` + Windows 측 `ANTIGRAVITY_MIGRATION.md` 통합)
- **Antigravity 대화 이력**:
  - **macOS 측**: 61개 대화 / 69,969 스텝 (최근 코드 작업일 `2026-11-25`, 대화 `f2f7f372`, 커밋 `7a7036e96`)
  - **Windows 측**: `2026-02-25` ~ `2026-11-25` 주요 대화 (`d4ebc872`, `73b59702`, `556a9577`, `a4f13fc5`, `1957b0fd`, `8e65ec61`, `aa793ebc`, `78f7bb4f`, `4a71861c`, `03ca4f60`, `1e65eeb2`), Windows 인수인계 원문 `ANTIGRAVITY_MIGRATION.md` 작성(`2026-12-08`, 커밋 `8a4984a50`)
- **현재 Git 브랜치**: `v2.1.13_uz` (추적 브랜치 `origin/v2.1.13_uz`, HEAD `8a4984a50` — `git pull`로 `ANTIGRAVITY_MIGRATION.md` 추가 반영됨)

---

## 1. 프로젝트 개요 및 양쪽 환경 정보

`entry-js_new`(Windows 로컬 폴더명 `entryjs_new`)는 **EntryJS**(HTML5 Canvas 기반 비주얼 블록코딩 라이브러리)의 우즈베키스탄/다국어 오프라인 AI·TTS/STT·커스텀 하드웨어 포크 레포지토리입니다.

- **Git 원격 저장소**:
  - `origin`: `https://github.com/JeongJun-Lee/entryjs.git`
  - `upstream`: `https://github.com/entrylabs/entryjs.git`
- **주요 목적**: 우즈베키스탄 현지화(언어 번역, 우즈베크어 TTS/STT), 커스텀 교육용 하드웨어(Arduino Ext, Arduino Nano Ext / Kashfiyotchi Nano, Raspberry Pi Pico 등) 블록 및 아두이노 C/파이썬 코드 변환 지원, 오프라인 AI 모델 학습(TensorFlow.js, libsvm, ml-cart, K-Means 등) 엔진 및 블록 연동.
- **핵심 기술 스택**:
  - **언어/번들러**: JavaScript (ES6+), TypeScript (`4.7.4`), Webpack (`^5.85.0`), Babel, Grunt, LESS
  - **그래픽/UI/에디터**: PIXI.js (`5.3.12`, resolutions `5.3.7`), CreateJS (EaselJS/PreloadJS/SoundJS), jQuery, CodeMirror (Vim 텍스트 코딩), Socket.IO, `@entrylabs/event`, `@entrylabs/legacy-video`
  - **AI/ML**: `@tensorflow/tfjs` (`^1.5.2`), `@mediapipe/tasks-vision` (`^0.10.3`), `face-api.js`, `libsvm-js`, `ml-cart`, `skmeans`, `mathjs`, `khaiii`
  - **테스트/품질**: Jest (`^24.9.0`), Karma/Mocha/Chai, ESLint (`7.32.0`), Prettier (`^1.18.2`)

### 개발 환경별 경로 및 연관 저장소

| 구분 | macOS 환경 (`zsh`) | Windows 환경 (`PowerShell`) |
| :--- | :--- | :--- |
| **본 저장소** | `/Users/comseong/dev/entry/entry-js_new` | `C:\dev\entryjs_new` |
| **멀티루트 워크스페이스** | `/Users/comseong/dev/entry/entry-offline_new.code-workspace` | - |
| **Electron 호스트 앱** | `entry-offline_new` | `C:\dev\entry-offline` |
| **하드웨어 브리지** | `entry-hw` | `C:\dev\entry-hw` |
| **UI 컴포넌트 라이브러리** | `entry-tool` (`@entrylabs/tool`) | - |

- **`entry-offline_new` / `entry-offline`**: Electron 기반 오프라인 데스크톱 앱. AI 학습 모달 HTML(`src/renderer/views/ai_learning_*.html`), 다국어 리소스(`uz.json`, `ko.json`, `en.json`, `ru.json`, `vn.json`, `kaa.json`), `AiLearningManager.ts`에서 `entry-js_new`의 학습 클래스 및 블록 API를 호출하며, TTS IPC(`run-tts`) 메인 프로세스 핸들러를 제공함.
- **`entry-hw`**: 하드웨어 브리지 (`arduinoExt.js`, `arduinoNanoExt.js`, `pico.js`, `SerialConnector.ts`, `SerialFlasher.ts`, `compiler.ts` 등). `entry-js_new`의 하드웨어 블록(`sendQueue.GET`/`SET`) 및 `blockToAr.js`와 프로토콜/핀 매핑을 1:1로 맞춰 연동함.
- **`entry-tool`**: UI 컴포넌트/SCSS 스타일 라이브러리 (`@entrylabs/tool`, 예: Decision Tree의 `Tree` 컴포넌트).

---

## 2. 디렉토리 구조 및 핵심 파일

```text
entry-js_new/ (Windows: C:\dev\entryjs_new)
├── package.json                # 스크립트 및 의존성 (webpack 5, tfjs, libsvm-js, ml-cart 등)
├── webpack.config.js           # NODE_ENV별 webpack_config 분기 진입점
├── webpack_config/             # common.js, dev.js, prod.js, serve.js, lint.js
├── scripts/
│   ├── build.sh                # 프로덕션 빌드 산출물(dist, extern, images, weights, blocks) 복사 스크립트
│   ├── build_action.sh / deploy.sh / deploy_action.sh
├── dist/                       # Webpack 빌드 결과물 (entry.js, entry.min.js, entry.css 등)
├── extern/
│   ├── lang/                   # 블록/엔진 언어팩 (ko.js, en.js, jp.js, vn.js, code.js, ebs.js)
│   └── util/                   # 외부 유틸 (filbert.js, bignumber.min.js 등)
├── images/                     # 블록/오브젝트 에셋 이미지
├── weights/                    # 오프라인 AI/비전 모델 가중치 파일
├── test/ / test_util/          # Jest / Karma 테스트 코드
├── .instructions.md            # 기존 Antigravity 세션 종료 요약 규정 문서
├── ANTIGRAVITY_MIGRATION.md    # Windows 측 Antigravity → Claude Code 인수인계 원문 (git pull로 추가)
└── src/
    ├── entry.js                # Entry 코어 진입점
    ├── class/
    │   ├── AILearning.js       # AI 학습 모델 로드/예측/블록 연결 매니저
    │   ├── function.js / hw.ts # 사용자 함수 / 하드웨어 연결 상태 관리
    │   └── learning/           # 오프라인/온라인 ML 학습·추론 구현체
    │       ├── LearningBase.ts, LearningView.js, Utils.ts, Chart.js, InputPopup.js
    │       ├── ImageLearning.js, SpeechClassification.js, TextLearning.js
    │       ├── Classification.js, NumberClassification.js (kNN)
    │       ├── LogisticRegression.js, Regression.js, Svm.js, DecisionTree.js, Cluster.js
    ├── playground/
    │   ├── block_entry.js / block_entry_mini.js / vim.js
    │   └── blocks/
    │       ├── block_ai_learning*.js     # AI 학습 블록 정의
    │       ├── block_ai_utilize_tts.js   # TTS 블록 및 로컬 RHVoice/Clova 분기
    │       └── hardware/                 # 하드웨어 블록 (block_arduino_ext.js, block_arduino_nano_ext.js, block_pico.js 등)
    ├── textcoding/parser/core/
    │   ├── block/
    │   │   ├── blockToAr.js    # 블록 → 아두이노 C/C++ 코드 변환기
    │   │   ├── blockToPy.js    # 블록 → 파이썬 코드 변환기
    │   │   └── blockToJs.js / blockToNeo.js
    │   └── text/
    │       └── pyToBlock.js    # 파이썬 → 블록 변환기
    ├── util/                   # videoUtils.ts, audioSocket.js, audioUtils.js 등 유틸리티
    └── command/, core/, css/, extensions/, graphicEngine/, log/, model/, parser-no/, theme/
```

---

## 3. Antigravity 주요 작업 이력 (macOS + Windows 통합)

> macOS(61개 대화)와 Windows 양쪽 환경에서 `entry-js_new`(`entryjs_new`)에 직접 반영된 코드 및 연관 레포 연동 작업을 기능별로 통합 정리합니다.

### 3.1 아두이노 확장 / Kashfiyotchi Nano / `blockToAr.js` / Raspberry Pi Pico
- **이진 비교 연산 파싱 단순화 (`7a7036e96`, 2026-11-25, macOS `f2f7f372` · Windows `1e65eeb2`)**:
  - `src/textcoding/parser/core/block/blockToAr.js`의 `boolean_basic_operator` 분기에서, 커밋 `8604f1d7a` 때 도입되었던 숫자/하드웨어 함수(`digitalRead(...)` 등)와 변수·파라미터(`__var`, `param0`) 혼합 비교 시 `"숫자"` 또는 `String(...)`으로 자동 감싸던 로직을 제거하고 `stat = value + operator + value2;`로 단순화(`int`/`double` 변수와 센서값 비교 시 `String(...)` 래핑으로 인한 C++ 컴파일 에러 방지).
- **Nano/Uno 블록 수정 및 사이드이펙트 점검 (`2da89d58c`, 2026-11-25, Windows `1e65eeb2` · macOS)**:
  - `6c1b86639` 커밋의 초음파 사이드이펙트 분석 및 Uno/Nano 전체 센서·액추에이터 코드 점검.
  - 황색 LED PWM 제어 수정 및 센서 비교 복합 키 수정(`2da89d58c`).
- **보드 브랜드 변경 및 핀/블록/텍스트코딩 정비 (`block_arduino_nano_ext.js`, `block_arduino_ext.js`, `src/class/hw.ts`)**:
  - 보드 명칭 순차 변경: `Rauf Nano` → `UzRobot Nano`(`277c0ed54`) → `Kashfiyotchi Nano`(`cb79c74c4`).
  - Windows 초기 NanoBoard & `blockToAr.js` 개선 (2026-02-28 ~ 03-08, 대화 `a4f13fc5`, `1957b0fd`, `78f7bb4f`):
    - `block_arduino_nano_ext.js`: MPU6050 GET 요청에 `port: '0'` 추가, 서보/사운드/아날로그/1핀 초음파(`a0`~`a2` 매핑) 블록 보강.
    - `blockToAr.js`: `if (...) {` 이중 들여쓰기 버그 수정, 표준 LED 토글 블록 복구, 1핀 초음파 `getDistance(pin)` 헬퍼 생성.
    - `src/class/hw.ts`: 블루투스 연결(`variation === 4`) 시 `ArduinoNanoExt`의 `uploadEnable = false` 처리.
  - 서보 모터 아두이노 코드 변환 누락 수정(`ef526d6da`), 초음파 핀 매핑 수정(`636929eb0`, `673d1ccc3`), `ArduExt` 디지털 핀 키 덮어쓰기 버그 수정(`7ef83d39d`), `ArduNanoExt` ↔ `ArduExt` 블록 동기화(`6c1b86639`), Auto-Poll(100ms) 지원(`880a02761`), BT 모드 펌웨어 업로드 비활성화(`1ecf25158`, `ec77fdb44`).
  - 사용자 정의 함수 파라미터/리턴값 및 로컬 변수 텍스트코딩 지원(`18b2360d8`, `8604f1d7a`).
- **Raspberry Pi Pico 지원**:
  - Windows(2026-02-25, 대화 `556a9577`): `src/playground/blocks/hardware/block_pico.js` 추가 및 `picozero` 파이썬 변환 지원.
  - macOS: `pico-support` / `pico_support` 브랜치에서 Raspberry Pi Pico 지원 작업(이후 `entry-hw/app/modules/pico.js` 안정화는 `entry-hw`에서 별도 진행).
- 참고: 2026-04-01 ~ 11-25 동안 `entry-hw`(`arduinoExt.js`, `arduinoNanoExt.js`, `compiler.ts`, `mainRouter.ts`) 및 `entry-js_new`에서 디지털 핀 구독/표시와 플래싱 행(Hang) 이슈를 다수 디버깅함.

### 3.2 오프라인 AI 학습 엔진 및 블록 연동 (`src/class/learning/*`)
- **이미지·음성·텍스트 분류**:
  - `ImageLearning.js`: MobileNet 특징 추출기 기반 오프라인 학습 모델 로드/예측(`a0cc33c74`), 테스트 데이터 입력 팝업(`4de92d550`), 기본 비디오 핸들링 블록 연동(`6b157715a`), `src/util/videoUtils.ts`에 모델 저장 기능 추가(`9bfff1891`).
  - `SpeechClassification.js` / `TextLearning.js`: 오프라인 음성·텍스트 분류 구현 및 보완(`0fa9cfa03`, `a70fd7e58`, `d32d4b626`).
- **테이블 기반 모델 (분류·회귀·군집)**:
  - `DecisionTree.js`: 학습 파라미터/시각화 개선 및 `@entrylabs/tool` `Tree` 컴포넌트 사용으로 리팩터링(`924c4211e`, `435ec4278`).
  - `LogisticRegression.js` (`349f45d0b`), `Svm.js` (`libsvm-js` 실제 학습 적용, `653699b09`, `6402c1aca`).
  - `NumberClassification.js` (kNN): `d3a017db0` 커밋 및 `getResult()` 반환값을 단일 객체에서 내림차순 배열로 수정해 `block_ai_learning_knn.js` 호환성 해결. `extern/lang/en.js`의 `get_number_learning_predict_param_3~6` 템플릿 placeholder 인덱스(`%7`~`%14`) 수정.
  - `Regression.js` / `Cluster.js`: `entry-offline_new`의 `ai_learning_regression.html`(TF.js) 및 `ai_learning_cluster.html`(K-Means `kmpp`·유클리드 거리 포팅)이 `entry-js_new`의 `init`/`predict`/`result` 스키마에 맞춰 연동됨.
- **빌드 설정 검증**: Webpack 4 다운그레이드를 시도했다가(`57aa2f4b9`) Webpack 5 환경으로 원복(`c6882e5ff`).

### 3.3 우즈베크어 TTS/STT 안정화 및 다국어
- **우즈베크어 오프라인 음성 커밋 이력**: Windows 우즈베크어 오프라인 TTS 지원(`ccd87100c`), macOS 오프라인 TTS 미지원 처리(`69e1d6d01`), 우즈베크어 STT 지원 및 오디오 모델 지연 로딩(`0653b6f65`, `8229927d8`).
- **오프라인 STT/TTS 안정화 상세 (Windows 2026-02-28 ~ 03-08, 대화 `8e65ec61`, `aa793ebc`, `4a71861c`, `03ca4f60`)**:
  - `src/util/audioSocket.js`: `reconnect: false` → `reconnection: false`로 수정해 포트 4002 무한 재시도 로그 제거.
  - `src/util/audioUtils.js`: `_socketClient` null 체크 및 `disconnect`/`stopRecord` 시 `stopCallback()` 호출로 오프라인 STT 먹통(Promise 데드락) 해결. 우즈베크어(`uz`)/카라칼파크어(`kaa`)는 로컬 Vosk 강제 사용.
  - `src/playground/blocks/block_ai_utilize_tts.js`:
    - macOS는 항상 Naver Clova 서버 TTS 사용.
    - 우즈베크어 온라인 Google TTS 실패(400/403/오프라인) 시 `window.ipcInvoke('run-tts')`로 로컬 RHVoice(Female→Sevinch, Male→Islom, Kind→Dilnavoz) 즉시 fallback, `isHandled` 플래그로 이중 재생 방지.
  - `extern/lang/ko.js`, `en.js` 등 다국어 키 추가.
- **기타 번역**: `develop` 브랜치에서 Turtle 블록 우즈베크어 번역(`a1fb169ce`).

### 3.4 텍스트 코딩 파서 및 에디터 UI (Windows 초기 작업, 2026-02-25)
- **함수 반환값(`function_create_value`) 블록-파이썬 양방향 변환 수정 (대화 `d4ebc872`)**:
  - `src/textcoding/parser/core/block/blockToPy.js`: `getFuncInfo`/`makeFuncDef`에서 반환값 블록 추출 및 `return` 문 생성, `Code()`에서 `this.funcDefMap` 함수 정의부 출력 누락 수정.
  - `src/textcoding/parser/core/text/pyToBlock.js`: `createFunction`에서 함수 본문을 반환값보다 먼저 처리하여 지역 변수 참조 오류 해결.
  - `src/class/function.js`: `changeType` 초기화 수정.
- **텍스트 코딩 창 줌(Zoom In/Out/Reset) UI 추가 (대화 `73b59702`)**:
  - `src/playground/vim.js` (`createZoomController`, `zoomIn`/`zoomOut`/`zoomReset`) 및 `src/css/components/board.less` 스타일 추가.

---

## 4. 현재 Git 상태 및 이어서 할 작업

- **현재 Git 상태**:
  - 브랜치: `v2.1.13_uz` (`origin/v2.1.13_uz` 추적)
  - 최신 커밋(`HEAD`): `8a4984a50` (`docs: add Antigravity to Claude Code migration guide` — `git pull`로 `ANTIGRAVITY_MIGRATION.md` 추가 반영됨)
  - 직전 코드 커밋: `7a7036e96` (`refactor: simplify binary comparison expression parsing in blockToAr`)
  - 워킹 트리 상태: 소스 코드 변경 없음 (2026-11-25 마지막 대화 `f2f7f372`에서 논의되던 `blockToAr.js` unstaged 수정사항은 `7a7036e96`으로 커밋 완료됨).
- **후속 확인 및 이어서 할 작업**:
  1. **`blockToAr.js` 비교 연산 회귀 검증**: `7a7036e96`에서 문자열·숫자 혼합 비교 자동 변환(`String(...)` / `"숫자"`)을 제거해 `int`/`double` 변수와 센서값(`digitalRead(...)` 등) 비교 시 C++ 컴파일 에러는 해결되었으나, 문자열 변수/파라미터와 숫자를 비교하는 블록 케이스가 실제 교육 시나리오에 필요한지 확인 및 테스트 필요.
  2. **하드웨어(`entry-hw`) 연동 잔여 이슈 확인**: 마지막 대화(`f2f7f372`)에서 이어지던 **아두이노 디지털 6번 핀만 연결했을 때 5번·6번 포트가 동시에 `1`로 표시되는 현상** 및 `entry-hw` `DevicePanel.tsx`의 `"011301"` → `"011302"`(Nano BT) 분기 수정 여부는 `entry-hw` 레포와 함께 점검 필요.
  3. **오프라인 AI 학습 E2E 검증**: `entry-offline_new`와 함께 선형 회귀(`Regression.js`), 군집(`Cluster.js`), kNN(`NumberClassification.js`), 모델 저장(`videoUtils.ts` `9bfff1891`)의 빌드 반영 및 앱 E2E 동작 확인.
  4. **브랜치 정합성 주의**: `ai_offline`, `ardu_nano_ext`, `pico-support`, `pico_support`, `uz_tts` 등 과거 기능 브랜치가 별도로 남아 있으므로, 특정 기능 작업 전 `v2.1.13_uz`에 반영되어 있는지 `git log`로 먼저 확인할 것.
  5. **호스트 앱 번들 동기화**: 향후 하드웨어/AI 블록 수정 시 `entry-offline_new` / `entry-offline`과의 `dist/` 번들 동기화 필수 확인.

---

## 5. 개발·빌드·테스트 명령어 (macOS / Windows 구분)

### 5.1 macOS (`zsh`, `/Users/comseong/dev/entry/entry-js_new`) — `package.json` 기준
- **프로덕션 빌드**: `yarn prod` (`cross-env NODE_ENV=production webpack`)
- **기본 빌드 / 감시 모드**: `yarn dist` (`webpack`) / `yarn dev` (`webpack -w`)
- **개발 서버**: `yarn serve` (일반), `yarn serve:webgl` (`--webgl=true`), `yarn serve:mini` (`serve-mini`)
- **린트**: `yarn lint` (`cross-env NODE_ENV=lint webpack -w`)
- **테스트**: `yarn test` (`jest --colors`)
- **빌드 산출물 정리**: `yarn clean` (`rimraf ./dist`)
- **배포/산출물 복사 스크립트**: `scripts/build.sh` (`dist`, `extern`, `images`, `weights`, `blocks` 복사), `scripts/build_action.sh`, `scripts/deploy.sh`, `scripts/deploy_action.sh`

### 5.2 Windows (`PowerShell`, `C:\dev\entryjs_new`)
```powershell
cd C:\dev\entryjs_new
yarn serve     # 로컬 개발 서버
yarn build     # 프로덕션 번들 (dist/)
yarn lint      # ESLint 검사
```
- `entryjs_new` 수정 후 `C:\dev\entry-offline`에 반영하려면 빌드 결과물(`dist/`) 연동/복사 절차를 따릅니다.

---

## 6. 주요 설계 주의사항, 연관 저장소 동기화 체크리스트 및 사용자 작업 규칙

### 6.1 설계 결정·주의사항
- **하드웨어 모듈 강결합 (`entry-js_new` ↔ `entry-hw`)**:
  - `block_arduino_ext.js`(Uno, 구독형)와 `block_arduino_nano_ext.js`(Kashfiyotchi Nano, 폴링형)는 각각 `entry-hw`(`entry-hw` / `C:\dev\entry-hw`)의 `arduinoExt.js`/`arduinoNanoExt.js` 및 시리얼 파서·펌웨어(`.ino`)와 1:1로 맞물려 있습니다.
  - `sendQueue.GET`/`SET` 키 구조 변경 시 양쪽 레포를 반드시 함께 검증하고, 통신 프로토콜 전체 변경보다 블록/파서 레이어의 최소 변경을 우선합니다.
- **TTS/STT IPC 브리지 (`entry-js_new` ↔ `entry-offline_new` / `entry-offline`)**:
  - 렌더러에서 직접 `window.require('say')`를 호출하지 않고 `window.ipcInvoke('run-tts')` IPC를 통해 Electron 호스트의 메인 프로세스를 호출합니다.
- **인수인계 문서 참고**:
  - 레포 루트에 과거 Antigravity 세션용 `.instructions.md`와 Windows 측 인수인계 원문 `ANTIGRAVITY_MIGRATION.md`가 존재하며, Claude Code 환경에서는 양쪽 내용을 통합한 본 `CLAUDE.md`를 기준으로 맥락을 파악합니다.
- **보안**:
  - 확인된 작업 이력 및 코드베이스 내 하드코딩된 API 키/비밀번호/토큰은 없으며, 민감 시크릿 원문은 절대 문서나 커밋에 포함하지 않습니다.

### 6.2 연관 저장소 동기화 체크리스트
1. **번들 재빌드**: `src/`, `extern/lang/` 등 수정 후 macOS에서는 `yarn dist` 또는 `yarn prod`(필요 시 `scripts/build.sh`), Windows에서는 `yarn build`로 `dist/`를 최신화했는가?
2. **호스트 앱 경로 반영**: `entry-offline_new`(macOS) 또는 `C:\dev\entry-offline`(Windows)가 참조하는 `entry-js` 빌드 산출물(`dist/`)이 최신 상태로 연동/복사되었는가?
3. **하드웨어 프로토콜 정합성**: 하드웨어 블록/`blockToAr.js` 변경 시 `entry-hw`의 `arduinoExt.js`, `arduinoNanoExt.js`, `pico.js`, `DevicePanel.tsx`, 펌웨어 파서와 키·핀 매핑이 일치하는가?
4. **AI/다국어 스키마 동기화**: AI 학습 클래스(`init`/`predict`/`result`)나 다국어 키 변경 시 `entry-offline_new`의 `ai_learning_*.html`, `AiLearningManager.ts`, `uz.json`/`kaa.json` 등과 충돌이 없는가?

### 6.3 사용자 선호 및 작업 규칙
- **즉시 적용**: Fast 모드에서는 확인을 묻지 말고 코드 변경을 즉시 적용합니다.
- **최소 변경 원칙**: 꼭 필요한 범위만 수정하고 과도한 리팩터링이나 대규모 변경을 지양합니다.
- **근본적·통합적 해결**: 로컬 임시방편보다 `entry-js_new`(`entryjs_new`) ↔ `entry-hw` ↔ `entry-offline_new`(`entry-offline`) 간의 프로토콜/IPC 관계를 고려한 근본적이고 통합적인 해결을 우선합니다.
