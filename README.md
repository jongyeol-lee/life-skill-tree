# Life Skill Tree

**이미 만든 프로젝트에서 다음에 연습할 일 하나를 찾는 AI 기반 개인 성장 시뮬레이터입니다.**

프로젝트를 마친 개발자 취업 준비생이 직접 구현한 기능을 돌아보고, 목표와 가용 시간에 맞는 활동을 고를 수 있습니다. 실습을 마치면 예상한 결과와 실제 결과를 함께 기록해 성장 지도에서 확인합니다.

> **예시** · FastAPI로 독서 기록 조회 기능을 만들었습니다. 오늘 30분 동안 무엇을 해 볼 수 있을까요?
>
> 독서 기록이 한 건도 없을 때 API가 빈 목록을 반환하는지 pytest로 확인해 봅니다. 기본 15분에 여유 25%를 더하고 올림하면 **19분**입니다. 준비물이 갖춰져 있다면 30분 안에 시도할 수 있고, 15분만 있다면 4분이 부족합니다.

![독서 기록 API에서 FastAPI 경험과 빈 목록 반환 검증 활동을 거쳐 pytest 증빙까지 연결된 성장 지도](docs/images/growth-map.png)

*합성 프로젝트와 예시 증빙을 사용한 로컬 시연 화면입니다. ‘증빙 연결’은 사용자가 확인한 활동 기록을 뜻합니다. 앱은 기술 숙련도를 채점하지 않습니다.*

## 처음 사용하기

[로컬 실행](#로컬-실행) 후 첫 화면에서 아래 두 가지 방법 중 하나를 선택합니다.

| 시작 방법 | 해 볼 수 있는 일 | AI 호출과 저장 |
| --- | --- | --- |
| **예시로 체험하기** | 자재 재고 알림판으로 시간 비교와 증빙 연결 연습 | 미리 준비한 예시를 사용하며 체험 결과는 저장하지 않습니다. |
| **내 프로젝트 등록** | 본인이 작성한 프로젝트 원문을 바탕으로 다음 실습 계획 수립 | 로컬 Qwen으로 분석하고 개인 작업 공간에 기록합니다. |

### 예시로 체험하기

1. **JavaScript 선택**을 누르고 가용 시간을 **30분**으로 바꿉니다.
2. **Jest로 자동 검사**는 50분이 필요합니다. **직접 비교 · 25분**을 선택하면 연습을 시작할 수 있습니다.
3. 안전재고가 3개일 때 수량이 2개, 3개, 4개인 품목 중 무엇을 부족 목록에 넣을지 예측합니다.
4. 예상과 모의 출력을 비교한 뒤 **체험용 지도에 반영**을 누릅니다. 상단 **튜토리얼**에서 언제든 다시 시작할 수 있습니다.

### 내 프로젝트로 연습하기

1. **등록** · 프로젝트명과 직접 맡은 일을 입력합니다. 파일이 있다면 **AI 자동 등록**에서 생성한 초안의 원문, 담당자, 기술 분야를 검토합니다.
2. **경험 확인** · **저장하고 경험 검토 → AI 경험 분석**을 누릅니다. 원문과 일치하는 본인의 작업만 **본인 경험 확인**으로 확정합니다. 팀원이 맡은 일과 향후 계획은 제외합니다.
3. **목표 설정** · 성장 지도에서 기술을 선택하고 새싹 코치의 안내를 따라 목표와 시간을 정합니다. 여러 프로젝트에서 같은 기술을 사용했다면 프로젝트별 근거를 전환해 확인할 수 있습니다.
4. **활동 선택** · 추천 이유, 실습 순서, 증빙 예시를 읽습니다. **시간 및 조건 비교**에서 준비물과 중복 여부를 확인합니다. 시간과 여유율만 바꿀 때는 AI를 다시 호출하지 않습니다.
5. **증빙 연결** · 본인 개발 환경에서 직접 실습합니다. 변경 위치와 검사 절차, 기대한 결과와 관측한 결과를 기록하고 완료 조건을 확인합니다. 성장 지도와 활동 기록에서 결과를 다시 볼 수 있습니다.

<details>
<summary>독서 기록 API 예시를 직접 등록하는 방법과 파일 제한</summary>

예시 기록이 개인 작업과 섞이지 않도록 별도 브라우저 프로필에서 **직접 등록**을 선택합니다.

| 항목 | 합성 입력 예시 |
| --- | --- |
| 프로젝트명 · 진행 방식 · 역할 | 독서 기록 API · 개인 프로젝트 · 개인 개발 |
| 접근 권한 | 사용 가능 |
| 원문 | 저는 FastAPI로 독서 기록 조회 API를 만들었습니다. |
| 확인할 경험 · 목표 기술 | FastAPI · pytest |
| 가용 시간 · 여유율 | 30분 · 25% |
| 조건 | 로컬 무료 환경에서 독서 기록이 없을 때 빈 목록이 반환되는지 pytest로 검증하고 싶습니다. |

응답에 따라 활동 수와 예상 시간은 달라집니다. 추천이 보류되면 선택한 원문과 목표, 접근 권한을 확인합니다. 예시 문장을 실제 수행 기록으로 제출하지 마세요.

자동 등록에는 사용 권한이 있는 ZIP 또는 UTF-8로 작성한 README·MD·TXT를 사용합니다. ZIP은 5 MiB, 압축 해제 후 총 16 MiB, 최대 250개 항목까지 허용합니다. 개별 파일과 단일 문서는 각각 512 KiB까지입니다. 분석에 사용할 내용은 일부만 선별합니다.

</details>

## 로컬 실행

Windows x64와 PowerShell 기준입니다. 처음에는 Git, Python 3.12, 프로젝트 전용 Node.js를 준비합니다. **튜토리얼은 웹과 API 서버만으로 실행할 수 있습니다.** 직접 분석과 추천을 받으려면 Ollama와 모델이 추가로 필요합니다.

### 1. 처음 설치할 때

기존 복제본이 있으면 해당 폴더에서 시작하고 이미 준비한 가상환경은 그대로 사용합니다.

```powershell
git clone https://github.com/jongyeol-lee/life-skill-tree.git
cd life-skill-tree
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pip check
```

[Node.js 공식 배포 목록](https://nodejs.org/dist/)에서 프로젝트가 사용하는 Node.js 24.24.0의 Windows x64 ZIP과 `SHASUMS256.txt`를 확인합니다. 압축 내부 폴더의 **내용 전체**를 저장소의 `.tools\node\`에 풉니다. [실행 스크립트](run.ps1)는 이 위치의 `npm.cmd`를 직접 실행합니다.

```powershell
.\.tools\node\node.exe --version
.\.tools\node\npm.cmd --version
.\run.ps1 install
```

### 2. 서버 두 개 실행하기

저장소 루트에서 PowerShell 창 두 개를 열고 각각 실행합니다. 처음 실행하면 API 서버가 로컬 SQLite 데이터베이스를 준비합니다.

**창 1 · FastAPI**

```powershell
.\run.ps1 api
```

**창 2 · React와 Vite**

```powershell
.\run.ps1 web
```

[http://127.0.0.1:5173](http://127.0.0.1:5173)에서 시작합니다. 같은 작업 공간으로 돌아오려면 같은 브라우저 프로필과 주소를 사용합니다. 종료할 때는 두 창에서 각각 `Ctrl+C`를 누릅니다.

### 3. 실제 AI 분석과 추천 사용하기

[Ollama](https://ollama.com/download/windows)를 실행하고 별도 PowerShell 창에서 `ollama list`로 [qwen3.5:4b](https://ollama.com/library/qwen3.5:4b) 설치 여부를 확인합니다. 모델이 없고 다운로드를 원하는 경우에만 `ollama pull qwen3.5:4b`를 실행합니다.

API 서버와 Ollama가 실행 중일 때 루트에서 `.\run.ps1 check`를 실행합니다. [API 상태](http://127.0.0.1:8000/api/v1/health)에서 `ai_ready`가 `true`인지 확인합니다. 연결에 실패하면 Ollama 실행 상태와 모델 이름을 확인한 뒤 재시도합니다. 앱에서 모델을 자동으로 설치하거나 모의 응답으로 대체하지 않습니다.

## 추천은 어떻게 검증하나요?

자유롭게 작성한 프로젝트 설명에서 경험 후보를 찾고 활동을 제안하는 일은 로컬 언어 모델이 맡습니다. 사용자가 선택한 근거가 실제로 포함됐는지, 시간 안에 가능한지 등은 Python 코드로 검사합니다.

| 문제 | 처리 방법 | 관련 코드 |
| --- | --- | --- |
| 경험이 많으면 사용자가 선택한 문장이 빠질 수 있습니다. | 확인한 원문을 최대 6건까지 전달합니다. 선택한 경험을 맨 앞에 넣고 추천이 그 경험을 근거로 삼았는지 검사합니다. | [추천 입력과 응답 검증](backend/app/ai/recommendation.py) |
| `Node.js` 같은 기술명이 파일명으로 잘못 인식될 수 있습니다. | ‘Node.js 환경’은 허용합니다. ‘Node.js로 src/stock.js를 실행’처럼 특정 파일이 있다고 가정하는 지시는 걸러냅니다. | [기술명과 파일 경로 회귀 테스트](backend/tests/test_part44_focus.py) |
| 추천된 활동을 이미 수행한 경험으로 오해할 수 있습니다. | 목표, 본인이 확인한 원문, 활동 후 제출한 증빙을 구분합니다. 다음 추천에는 확인한 원문 경험만 전달합니다. | [작업 공간과 근거 조회](backend/app/database.py) · [성장 지도](frontend/src/Tree.tsx) |

검사를 통과한 제안이 없으면 보류 이유를 표시합니다. 추천 내용과 예상 시간은 실제 프로젝트에서 다시 확인해야 합니다. 서버는 사용자가 제출한 명령이나 링크를 실행하지 않습니다.

## 테스트와 실행 범위

공개 코드 기준으로 백엔드 회귀 테스트 **149건**과 프론트엔드 빌드를 통과했습니다. 회귀 테스트는 임시 DB와 모의 응답으로 동작합니다. 실제 모델의 추천 품질은 별도로 확인해야 합니다.

| 루트 명령 | 확인 범위 |
| --- | --- |
| `.\run.ps1 test` | pytest로 API, 사용자 격리, 경험 확인, 추천 검증, 증빙 처리 검사 |
| `.\run.ps1 build` | TypeScript 타입 검사와 Vite 빌드 |
| `.\run.ps1 e2e` | 두 개발 서버를 종료한 뒤 실행합니다. Chrome 또는 Edge와 실제 로컬 Qwen을 사용하고 합성 DB와 캡처를 `.tools` 아래에 저장합니다. |

**개인 작업 환경에서만 실행하세요.** 개발 서버와 Ollama 포트를 외부에 공개하지 마세요. 개인정보, API 키, 비공개 코드는 등록 전에 제거합니다.

- 입력, 근거와 증빙은 `data/workspace.sqlite3`에 평문으로 저장됩니다. 브라우저 쿠키를 지우거나 180일 세션이 만료되면 기존 작업 공간으로 복귀할 수 없습니다. 세션 만료 시 DB 기록은 자동 삭제되지 않습니다.
- 프로젝트를 수정하면 이전 버전의 분석 후보와 미완료 계획이 만료되고 완료 이력은 유지됩니다.

## 구현과 실험 자료

- [React·TypeScript 화면](frontend/src) · [FastAPI 라우터](backend/app/main.py) · [모델 연결과 프롬프트](backend/app/ai) · [검증과 시간 계산](backend/app/services)
- [개발 일지](PROGRESS.md) · [웹 앱 통합 결과](docs/reports/Part3_Result_Report.md) · [자동 등록 비교](docs/reports/Part3Plus_Comparison_Report.md) · [자동 등록 화면](docs/evidence/part3-plus/evidence_index.md) · [보안과 API](docs/reports/Part3Plus_Implementation_Report.md)

<details>
<summary>프로젝트 자동 등록 실험 재현</summary>

두 개발 서버를 종료한 뒤 `frontend` 폴더에서 `..\.tools\node\node.exe compare.mjs after`를 실행합니다. [합성 사례](docs/evidence/part3-plus/test_case_manifest.json)로 `books.zip`, `sales.zip`, `parking.zip`을 준비하고 Chrome과 로컬 Qwen으로 검증합니다. 결과는 저장소의 `.tools/registration` 아래에 저장합니다.

[자동 등록 결과 보고서](docs/reports/Part3Plus_Result_Report.md) · [Part 4 인수 문서](docs/reports/Part4_Handoff.md)

</details>

<details>
<summary>초기 Python CLI와 평가 도구 실행 방법</summary>

웹 앱과 별도로 동작합니다. 위에서 Python 가상환경을 준비한 뒤 저장소 루트에서 실행합니다. CLI의 기본값은 규칙 기반 Mock입니다.

```powershell
.\.venv\Scripts\python.exe -m backend.cli
.\.venv\Scripts\python.exe -m backend.cli --interactive
.\.venv\Scripts\python.exe -m pytest backend/tests -q -p no:cacheprovider
.\.venv\Scripts\python.exe -m eval.run_evaluation
```

### 시연

기본 실행은 가상의 사용자 확인·제출을 포함합니다. 독서 기록에서 FastAPI 적용 후보를 찾고, 확인한 r1을 근거로 pytest 빈 목록 검사와 검색 조건 검사를 제안합니다. 각 60분과 120분에 25%를 더하면 75분과 150분입니다. 120분 선택 시 B는 30분 초과합니다. 150분에는 둘 다 가능해 증빙 범위를 비교합니다. 증빙 없이 제출하면 보완 상태가 됩니다. 화면의 pytest 관측값은 가상의 제출 자료입니다.

직접 입력 모드에서는 다음 예시를 한 줄씩 입력합니다.

```text
주차 앱
화면 담당
팀은 AWS에 배포했다. 나는 CSS로 주차 카드 정렬을 수정했다.
allowed
y
반응형 CSS
75 90 150
작은 화면에서 정렬 확인 필요
```

후보별로 목표 관련성, 준비 여부, 중복 없음을 확인할 때만 `y`를 입력합니다. 경험 확인에서 n은 제외, Enter는 보류입니다. 직접 입력 모드는 비교까지 진행합니다. 결과 검증 시연은 기본 실행에 포함됩니다. 입력은 메모리에만 두며 종료 시 사라집니다. 파일이나 URL, 제출 명령을 실행하지 않습니다.

### 모델 실행 경계

- `--smoke`는 기본 Mock 한 건입니다. CLI의 제공자 선택은 명시적 플래그로만 변경됩니다. 환경변수만으로 외부 호출이 시작되지 않습니다.
- 로컬 모델 예시는 `qwen3.5:4b`입니다. `ollama list`에 있는 지원 태그로만 `.\.venv\Scripts\python.exe -m backend.cli --local qwen3.5:4b --smoke`를 실행합니다. 실제 경험 확인은 `--smoke`를 `--interactive`로 바꿉니다. 합성 한 건의 출력과 속도를 확인한 후 `.\.venv\Scripts\python.exe -m eval.run_evaluation --local qwen3.5:4b`로 dev를 실행할 수 있습니다. 모델 다운로드나 서버 기동은 하지 않습니다.
- 상용 호출은 제공자·모델·합성 텍스트 전송·비용의 명시적 승인 후에만 `--openai-smoke`로 실행합니다. 설정은 OPENAI_API_KEY, ALLOW_EXTERNAL=true, MAX_COST_USD와 선택 사항 AI_MODEL입니다. 모델 ID는 gpt-5.4-mini-2026-03-17로 고정합니다. 이 플래그는 고정된 독서 기록 추출 1회 전용입니다. 실행할 때마다 새 요청이므로 누적 지출 한도는 별도 관리해야 합니다. 기본 외부 전송은 꺼져 있고 비용 한도는 0입니다. 키는 채팅·코드·명령 기록에 넣지 마세요.
- 실명, 민감정보, 비공개 코드, 자격 증명을 입력하지 마세요. 실험은 dev만 허용합니다. 기본 평가 출력은 집계만 표시합니다. `--save`는 eval/runs/의 Git 제외 설정이 갖춰져야 하며 합성 원시 출력을 로컬에 남깁니다. null은 미측정 또는 분모 없음입니다.

### 코드 지도

| 위치 | 책임 |
|---|---|
| backend/app/schemas/models.py | 원본 스키마 검증, 엄격한 입력과 반환 객체 |
| backend/app/ai | 입력 최소화, 프롬프트, 모델별 HTTP 및 Mock, 추천 필터 |
| backend/app/services | 인용과 주체, 경험 확인·분야별 집계, 비교와 결과 검증 |
| backend/cli.py, backend/tests | 실행 예시와 회귀 테스트 |
| eval | 고정 dev, 입력 조건 비교, 분모와 지연 집계 |
| docs/contracts | 설계 계약 원본과 사례 스키마 |
| docs/reports | [환경](docs/reports/Part2_Environment_Report.md) · [실험](docs/reports/Part2_AI_PoC_Report.md) · [결과](docs/reports/Part2_Result_Report.md) · [인수](docs/reports/Part3_Handoff.md) |

</details>
