# Life Skill Tree · Part 3-Plus

기존 프로젝트에서 직접 한 일을 원문으로 확인하고, 로컬 AI가 제안한 활동을 비교한 뒤 증빙과 함께 기록하는 Windows 웹 앱입니다. 경험과 목표를 구분하며 실력 점수는 계산하지 않습니다.

## 웹 앱 실행

이 PC에서는 Ollama를 실행한 상태에서 아래 두 PowerShell 창을 사용합니다. 각 창에서 Ctrl+C로 종료합니다. localhost와 IP 주소를 섞지 마세요.

```powershell
# 창 1
Set-Location C:\Projects\life-skill-tree
.\run.ps1 api

# 창 2
Set-Location C:\Projects\life-skill-tree
.\run.ps1 check
.\run.ps1 web
```

[웹 화면](http://127.0.0.1:5173) · [API 상태](http://127.0.0.1:8000/api/v1/health) · [실행 계약](http://127.0.0.1:8000/openapi.json)

check는 로컬 태그와 모델 준비 상태를 확인합니다. `qwen3.5:4b`가 있어야 합니다. AI 호출은 분석·추천 동작에서만 발생합니다. 연결 오류 시 Ollama 실행과 모델 목록을 확인하고 화면에서 재시도하세요. 자동 다운로드나 대체 응답은 없습니다.

| 루트 명령 | 용도 |
|---|---|
| `.\run.ps1 init` | 새 SQLite 스키마 준비. 서버 시작 때도 실행하며 기존 데이터를 지우지 않음 |
| `.\run.ps1 test` | pytest 전체. 임시 DB와 Mock/HTTP 모의 사용 |
| `.\run.ps1 build` | TypeScript 검사 후 Vite 빌드 |
| `.\run.ps1 e2e` | 두 개발 서버 종료 후 실행. Chrome 또는 Edge와 실제 Ollama 사용. 합성 전용 DB와 캡처는 .tools 아래에 저장 |
| `.\run.ps1 install` | 새 복제본에서 lockfile로 프론트엔드 설치 |

새 복제본은 먼저 아래 Part 2의 Python 가상환경 준비 절차를 따릅니다. [공식 Windows x64 압축본](https://nodejs.org/dist/v24.24.0/node-v24.24.0-win-x64.zip)을 [SHA-256 목록](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt)과 대조한 후 압축 안의 node.exe와 npm.cmd가 루트 `.tools\node\` 바로 아래에 오도록 풉니다. 시스템 PATH 설정은 필요 없습니다.

## 프로젝트 자료로 시작하기

첫 프로젝트 등록 → AI 자동 등록에서 사용 권한이 있는 ZIP 또는 UTF-8 README·MD·TXT를 선택합니다. 원본에서 개인정보와 비밀키를 먼저 제거하세요. ZIP은 5 MiB, 압축 전 합계 16 MiB, 최대 250개 항목, 각 파일과 단일 문서는 512 KiB까지입니다. 로컬 AI가 일부 내용을 선별해 정리합니다. 경로와 원문, 기술 분야, 누락된 내용을 확인하고 개인·팀과 발췌를 검토한 후 저장하세요. 경험 분석과 본인 확인은 별도입니다.

[결과 및 체험](docs/reports/Part3Plus_Result_Report.md) · [비교와 측정 양식](docs/reports/Part3Plus_Comparison_Report.md) · [실제 화면](docs/evidence/part3-plus/evidence_index.md) · [보안·API](docs/reports/Part3Plus_Implementation_Report.md)

서버 두 개를 종료한 뒤 frontend 폴더에서 `..\.tools\node\node.exe compare.mjs after`를 실행하면 [합성 사례](docs/evidence/part3-plus/test_case_manifest.json)를 루트 .tools의 books.zip, sales.zip, parking.zip으로 준비하고 실제 Chrome·Qwen 검증을 수행합니다. 재현 결과는 .tools/registration 아래에 저장합니다.

## 직접 확인

1. 첫 프로젝트 등록 → 직접 등록에서 접근 권한을 사용 가능으로 설정합니다. 합성 예시는 ‘독서 기록 API’, ‘개인 개발’, ‘저는 FastAPI로 독서 기록 조회 API를 만들었습니다.’입니다.
2. 저장 후 AI 경험 분석을 누르고 인용과 주체를 검토합니다. 잘못된 후보는 수정하거나 제외합니다. 팀 활동은 개인 기록에서 제외됩니다.
3. 본인 경험 확인 후 스킬 트리에서 FastAPI를 누릅니다. 새 성장 목표에 pytest, 180분, 여유율 25%를 넣고 ‘pytest로 빈 목록 검증과 검색 조건 검증을 별도의 두 가지 활동으로 비교하고 싶습니다. 로컬 무료 환경입니다.’를 입력합니다.
4. 변화 미리보기와 시간 및 조건 비교를 사용합니다. 1분에서 보류되는지, 300분과 20%로 바꿔도 AI 요청 수가 유지되는지 확인합니다. 목표 적합성, 준비, 중복 여부와 예상 증빙을 확인해 한 활동을 고릅니다. 모델에 따라 제안 수와 내용은 달라질 수 있습니다.
5. 직접 수행한 활동만 완료로 기록합니다. 조건별 위치, 검사 절차, 기대·관측, 통과와 본인 확인이 필요합니다. 서버가 링크나 명령을 실행하지 않습니다. 합성 시연에는 별도 프로필 또는 e2e를 사용하세요.
6. 새로고침 후 활동 기록과 스킬 트리를 다시 확인합니다. 프로젝트를 수정하면 이전 버전의 후보와 미완료 계획은 만료되고 완료 이력은 유지됩니다.

## 사용 범위

- 한 PC의 신뢰된 로컬 환경 전용입니다. 180일 고정 세션이며 같은 브라우저 프로필의 쿠키로 돌아옵니다. 다른 기기 이전, 쿠키 소실 및 만료 후 복구는 지원하지 않습니다. 공용 PC를 피하세요.
- 입력·근거·제출 내용은 로컬 `data/workspace.sqlite3`에 평문으로 보관합니다. 세션 만료와 데이터 보존은 별개입니다. 자동 삭제나 전체 초기화 API는 없습니다. 개인정보, 키, 비공개 코드는 입력하지 마세요.
- [Part 3 통합 결과와 실제 캡처](docs/reports/Part3_Result_Report.md) · [Part 4 인수](docs/reports/Part4_Handoff.md)

## Part 2 CLI 보존

아래 Python CLI는 웹 앱과 별개로 동작합니다. CLI 기본값은 규칙 기반 Mock입니다.

## 바로 실행하기

Windows PowerShell에서 새 셸을 열고 아래 명령을 사용합니다. 가상환경 활성화가 필요 없습니다.

```powershell
Set-Location C:\Projects\life-skill-tree
.\.venv\Scripts\python.exe -m backend.cli
.\.venv\Scripts\python.exe -m backend.cli --interactive
.\.venv\Scripts\python.exe -m pytest backend/tests -q -p no:cacheprovider
.\.venv\Scripts\python.exe -m eval.run_evaluation
```

가상환경이 없는 새 복제본에서만 다음 순서로 준비합니다.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pip check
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

후보별로 목표 관련성, 준비 여부, 중복 없음을 확인할 때만 y를 입력합니다. 경험 확인에서 n은 제외, Enter는 보류입니다. 직접 입력 모드는 비교까지 진행합니다. 결과 검증 시연은 기본 실행에 포함됩니다. 입력은 메모리에만 두며 종료 시 사라집니다. 파일이나 URL, 제출 명령을 실행하지 않습니다.

## 모델 실행 경계

- `--smoke`는 기본 Mock 한 건입니다. CLI의 제공자 선택은 명시적 플래그로만 변경됩니다. 환경변수만으로 외부 호출이 시작되지 않습니다.
- 이번에 검증한 로컬 모델은 qwen3.5:4b입니다. `ollama list`에 있는 지원 태그로만 `.\.venv\Scripts\python.exe -m backend.cli --local qwen3.5:4b --smoke`를 실행합니다. 실제 경험 확인은 `--smoke`를 `--interactive`로 바꿉니다. 합성 한 건의 출력과 속도를 확인한 후 `.\.venv\Scripts\python.exe -m eval.run_evaluation --local qwen3.5:4b`로 dev를 실행할 수 있습니다. 모델 다운로드나 서버 기동은 하지 않습니다.
- 상용 호출은 제공자·모델·합성 텍스트 전송·비용의 명시적 승인 후에만 `--openai-smoke`로 실행합니다. 설정은 OPENAI_API_KEY, ALLOW_EXTERNAL=true, MAX_COST_USD와 선택 사항 AI_MODEL입니다. 모델 ID는 gpt-5.4-mini-2026-03-17로 고정합니다. 이 플래그는 고정된 독서 기록 추출 1회 전용입니다. 실행할 때마다 새 요청이므로 누적 지출 한도는 별도 관리해야 합니다. 기본 외부 전송은 꺼져 있고 비용 한도는 0입니다. 키는 채팅·코드·명령 기록에 넣지 마세요.
- 실명, 민감정보, 비공개 코드, 자격 증명을 입력하지 마세요. 실험은 dev만 허용합니다. 기본 평가 출력은 집계만 표시합니다. `--save`는 eval/runs/의 Git 제외 설정이 갖춰져야 하며 합성 원시 출력을 로컬에 남깁니다. null은 미측정 또는 분모 없음입니다.

## 코드 지도

| 위치 | 책임 |
|---|---|
| backend/app/schemas/models.py | 원본 스키마 검증, 엄격한 입력과 반환 객체 |
| backend/app/ai | 입력 최소화, 프롬프트, 모델별 HTTP 및 Mock, 추천 필터 |
| backend/app/services | 인용과 주체, 경험 확인·분야별 집계, 비교와 결과 검증 |
| backend/cli.py, backend/tests | 실행 예시와 회귀 테스트 |
| eval | 고정 dev, 입력 조건 비교, 분모와 지연 집계 |
| docs/contracts | 설계 계약 원본과 사례 스키마 |
| docs/reports | [환경](docs/reports/Part2_Environment_Report.md) · [실험](docs/reports/Part2_AI_PoC_Report.md) · [결과](docs/reports/Part2_Result_Report.md) · [인수](docs/reports/Part3_Handoff.md) |

Git 제외 규칙을 확인했습니다. 사용자 계정에서 저장소 소유자 경고가 나오면 `git -c safe.directory=C:/Projects/life-skill-tree status --short --branch`로 지정 경로만 확인하세요. [개발 일지](PROGRESS.md)에 검증 이력을 남겼습니다.
