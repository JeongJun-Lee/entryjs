# Antigravity → Claude Code 마이그레이션 인수인계 문서 (`entryjs_new`)

> 작성일: 2026-12-08  
> 이 문서는 Antigravity 에이전트가 `C:\dev\entryjs_new` 저장소에서 수행한 작업 이력과 컨텍스트를 Claude Code가 이어받아 작업할 수 있도록 정리한 인수인계 문서입니다.

---

## 1. 프로젝트 개요 & 기술 스택
- **프로젝트**: **EntryJS Fork** (우즈베키스탄/다국어 오프라인 AI·TTS/STT·커스텀 하드웨어 확장판)
- **로컬 경로**: `C:\dev\entryjs_new`
- **활성 브랜치**: `v2.1.13_uz` (`origin/v2.1.13_uz`)
- **연관 저장소**: `C:\dev\entry-offline` (Electron 호스트), `C:\dev\entry-hw` (하드웨어 브리지)
- **기술 스택**: JavaScript / TypeScript, Webpack, Grunt, Babel, LESS, CodeMirror(Vim 텍스트 코딩), Socket.IO, SoundJS

---

## 2. 빌드·실행 방법 (Windows / PowerShell)
```powershell
cd C:\dev\entryjs_new
yarn serve     # 로컬 개발 서버
yarn build     # 프로덕션 번들 (dist/)
yarn lint      # ESLint 검사
```
- `entryjs_new` 수정 후 `entry-offline`에 반영하려면 빌드 결과물(`dist/`) 연동/복사 절차를 따릅니다.

---

## 3. Antigravity 수행 작업 이력

### 2026-02-25 (대화 `d4ebc872`, `73b59702`, `556a9577`)
1. **함수 반환값(`function_create_value`) 블록-파이썬 양방향 변환 수정 (`d4ebc872`)**:
   - `src/textcoding/parser/core/block/blockToPy.js`: `getFuncInfo`/`makeFuncDef`에서 반환값 블록 추출 및 `return` 문 생성, `Code()`에서 `this.funcDefMap` 함수 정의부 출력 누락 수정.
   - `src/textcoding/parser/core/text/pyToBlock.js`: `createFunction`에서 함수 본문을 반환값보다 먼저 처리하여 지역 변수 참조 오류 해결.
   - `src/class/function.js`: `changeType` 초기화 수정.
2. **텍스트 코딩 창 줌(Zoom In/Out/Reset) UI 추가 (`73b59702`)**:
   - `src/playground/vim.js` (`createZoomController`, `zoomIn`/`zoomOut`/`zoomReset`) 및 `src/css/components/board.less` 스타일 추가.
3. **Raspberry Pi Pico 블록 및 `picozero` 파이썬 변환 지원 (`556a9577`)**:
   - `src/playground/blocks/hardware/block_pico.js` 추가.

### 2026-02-28 ~ 03-08 (대화 `a4f13fc5`, `1957b0fd`, `8e65ec61`, `aa793ebc`, `78f7bb4f`, `4a71861c`, `03ca4f60`)
4. **NanoBoard(Kashfiyotchi Nano) 블록 & Arduino C 코드 변환기(`blockToAr.js`) 개선 (`a4f13fc5`, `1957b0fd`, `78f7bb4f`)**:
   - `block_arduino_nano_ext.js`: MPU6050 GET 요청에 `port: '0'` 추가, 서보/사운드/아날로그/1핀 초음파(`a0`~`a2` 매핑) 블록 보강.
   - `blockToAr.js`: `if (...) {` 이중 들여쓰기 버그 수정, 표준 LED 토글 블록 복구, 1핀 초음파 `getDistance(pin)` 헬퍼 생성.
   - `src/class/hw.ts`: 블루투스 연결(`variation === 4`) 시 `ArduinoNanoExt`의 `uploadEnable = false` 처리.
5. **오프라인 STT/TTS 안정화 및 우즈베크어 TTS 구현 (`8e65ec61`, `aa793ebc`, `4a71861c`, `03ca4f60`)**:
   - `src/util/audioSocket.js`: `reconnect: false` → `reconnection: false`로 수정해 포트 4002 무한 재시도 로그 제거.
   - `src/util/audioUtils.js`: `_socketClient` null 체크 및 `disconnect`/`stopRecord` 시 `stopCallback()` 호출로 오프라인 STT 먹통(Promise 데드락) 해결. 우즈베크어(`uz`)/카라칼파크어(`kaa`)는 로컬 Vosk 강제 사용.
   - `src/playground/blocks/block_ai_utilize_tts.js`:
     - macOS는 항상 Naver Clova 서버 TTS 사용.
     - 우즈베크어 온라인 Google TTS 실패(400/403/오프라인) 시 `window.ipcInvoke('run-tts')`로 로컬 RHVoice(Female→Sevinch, Male→Islom, Kind→Dilnavoz) 즉시 fallback, `isHandled` 플래그로 이중 재생 방지.
   - `extern/lang/ko.js`, `en.js` 등 다국어 키 추가.

### 2026-11-25 (대화 `1e65eeb2`, 커밋 `2da89d58c`, `7a7036e96`)
6. **Nano/Uno 하드웨어 블록 및 `blockToAr` 리팩터링**:
   - `6c1b86639` 커밋의 초음파 사이드이펙트 분석 및 Uno/Nano 전체 센서·액추에이터 코드 점검.
   - Nano 노란색 LED PWM 제어 수정 및 센서 비교 복합 키 수정 (`2da89d58c`).
   - `blockToAr` 이진 비교식 파싱 단순화 (`7a7036e96`).

---

## 4. 주요 설계 결정·주의사항·알려진 이슈
- **하드웨어 모듈 연동**: `block_arduino_ext.js`(Uno, 구독형)와 `block_arduino_nano_ext.js`(Kashfiyotchi Nano, 폴링형)는 각각 `C:\dev\entry-hw`의 `arduinoExt.js`/`arduinoNanoExt.js`와 강하게 결합되어 있습니다. `sendQueue.GET`/`SET` 키 구조 변경 시 양쪽을 반드시 함께 검증하세요.
- **TTS/STT 브리지**: 렌더러에서 직접 `window.require('say')`를 호출하지 않고 `window.ipcInvoke('run-tts')` IPC를 통해 `entry-offline` 메인 프로세스를 호출합니다.
- **루트 `.instructions.md`**: 기존 프로젝트 지침 파일이 존재하므로 참고하세요.

---

## 5. 미완료 작업 / 다음 할 일
- 현재 작업 트리는 깨끗한 상태(`v2.1.13_uz`). 향후 하드웨어/AI 블록 수정 시 `entry-offline`과의 번들 동기화 확인 필요.

---

## 6. 사용자 선호 및 작업 규칙
- **즉시 적용**: Fast 모드에서는 확인을 묻지 말고 코드 변경을 즉시 적용.
- **최소 변경 원칙**: 꼭 필요한 범위만 수정하고 과도한 리팩터링을 지양.
- **근본적·통합적 해결**: `entryjs_new` ↔ `entry-hw` ↔ `entry-offline` 간의 프로토콜/IPC 관계를 고려한 근본 해결 선호.
