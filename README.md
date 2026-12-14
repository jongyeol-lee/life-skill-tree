# Life Skill Tree · Part 2

직접 한 일을 원문에서 찾고, 확인한 프로젝트를 다시 활용해 성장 활동을 비교하는 Python CLI입니다. 화면·DB·회원가입 없이 동작합니다. 기본값은 규칙 기반 Mock입니다.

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
