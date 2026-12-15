# Part 2 개발 일지

## 2026-12-14 · 환경과 계약
- 지정 루트는 비어 있었고 상위 저장소가 없었다. git init -b main 실행.
- 기본 셸에 py가 없어 사용자 계정 py -0p로 3.12를 확인했다. py -3.12 -m venv .venv, 가상환경 pip install, pip freeze 및 pip check 성공. import 확인.
- Downloads의 LifeSkillTree_Part1_Design.zip을 확인했다. 이름에 (1)이 없어 동일본 여부는 미확인이다. v0.1.0 계약, 사례 스키마, dev 6건을 선별 복사했다.
- 상용 키 미설정. 외부 호출 및 자동 전환 금지. 우선 Mock 구현과 검증으로 진행했다.

## 2026-12-14 · 구현과 측정
- 원본 계약을 JSON Schema와 Pydantic으로 검사한다. 사용자·프로젝트·버전별 근거와 확인 상태, 활동 추천, 정수 시간 계산, 선택과 결과 중복 검사를 구현했다.
- .venv의 python -m backend.cli, --smoke, --interactive를 실행했다. FastAPI 사례에서 여유 적용 후 75/150분과 재호출 0회를 확인했다. 주차 앱에서는 팀 AWS와 확인한 개인 CSS를 분리했다.
- python -m pytest backend/tests -q -p no:cacheprovider 실행. 44 → 60건 통과. 추가 검사 74건 중 행동 과장과 과거 부정 표현 2건 실패. 인용 안의 행동과 명사, 부정 단서를 검사하도록 수정해 74건 통과했다.
- python -m eval.run_evaluation 실행. dev 6건 중 C05 접근 차단, 5건에서 Mock 25회. EA와 EB는 동일 출력에 대해 기술 8개를 회수했다. 각 추천 조건에서 8안 중 시간 충족 3안. C06은 실행 가능한 안이 없었다. 사람 품질 평가는 미실시다.
- 메모리 SQLite DDL 및 외래 키 검사, 계약·사례 파일 7개의 ZIP 원본 바이트 대조, pip check와 import가 통과했다. 환경·AI·결과·인수 문서는 docs/reports에 있다.

## 초기 작업 종료 시점 · 아래 후속 기록에서 갱신
- 상용 키와 과금·외부 전송 승인이 없다. Ollama에 원래 후보 qwen3:4b가 없고 설치된 다른 태그 선택은 승인 대기다. 실제 추론 0회, 외부 전송 0회. 공급자 연결과 사람 검수 전까지 CONDITIONAL COMPLETE다.
- 사용자 셸과 Git 메타데이터의 소유자가 달라 git -c safe.directory=C:/Projects/life-skill-tree status --short --branch 와 diff --stat를 사용했다. main 최초 커밋 전이며 변경은 미추적 파일이다.
- 자동 승인 검토가 AGENTS.md의 사전 확인 요건으로 .gitignore와 .env.example 생성 요청을 차단했다. 승인 전 일괄 스테이징 금지. .venv와 캐시가 미추적 상태다. 승인 시 키·원문·로그·DB·평가 원시 응답·대용량 파일 제외 후 git check-ignore 검증이 필요하다. 실제 .env 파일은 만들지 않았다.
## 2026-12-14 · 승인 후 실모델 검증

- 기준 ZIP은 사용자가 재지정한 기존 Downloads 경로다. 계약과 dev 등 7개 사본이 바이트 단위로 일치했다. 주요 6개 문서 길이는 이전 기록과 같고 전체 문서 9개의 현재 지문을 남겼다. 별도 과거 문서 사본은 없다.
- .gitignore, 빈 키의 .env.example을 생성했다. git check-ignore로 가상환경, 환경변수, 로그, DB, 개인 자료, 키, 캐시와 실제 eval/runs 결과 제외를 확인했다. 실제 .env와 전역 설정은 변경하지 않았다.
- ollama list, show qwen3.5:4b, ps와 nvidia-smi 확인. 최초 추출 공백 변형 → 프롬프트만으로 재실패 → Ollama 전송 스키마에서 문장 후보 제한 후 원문 대조 통과. 합성 확인 후 실제 추천과 시뮬레이터 연결 성공.
- python -m eval.run_evaluation --local qwen3.5:4b --save 절차를 part2.2~2.4에서 수행했다. dev 6건 중 접근 불명 1건을 제외해 각 25회, 연결 확인 6회를 포함한 전체 로컬 추론 81회다. 클라우드 호출·추가 모델 설치 없음. 최종 p95 5.798초, 구조화 20/20, EB F1 0.9333, 개인 회수 4/4다. 미검수 dev 진단으로 한정한다.
- 언어 분류, 인용 제약, 오탐, 가정한 코드 경로, 실패 분모를 보완했다. 마지막 필터는 같은 모델 응답을 재사용해 검증했다. 주차 앱을 별도 재실행해 팀 AWS와 개인 CSS 분리, r2 확인 후 38분 활동과 추가 호출 0회를 확인했다. 미해결 사항은 생략 주체와 가정한 테스트 조건이다.
- python -m pytest backend/tests -q -p no:cacheprovider 전체 87건 통과. Mock 평가 25회 요청 오류 0건. Node와 npm은 다른 프로젝트에만 별도 설치되어 있어 독립 도구 준비가 필요하다. Part 3 서버와 화면 개발 착수 가능.
- git diff --cached --check에서 CRLF 차이를 확인하고 대상 파일의 인덱스만 기존 Git 설정으로 정규화했다. 재검증 성공, 제외 대상 추적 0개.
- main 최초 로컬 커밋 2e3152426dc4341cc553188e1a9c91e526125f75 성공. 메시지는 feat: implement Life Skill Tree PoC and validate local Qwen inference다. 35개 파일, 5,888줄. 직후 git status --short --branch 결과는 ## main이었다. 전역 Git 설정 변경·원격 생성·push 없음. 이후 이 일지와 결과·인수 문서에 해시를 추가해 후속 커밋 대상 3개가 남는다.

## 2026-12-14 · Part 3 로컬 웹 MVP

- 목적은 기존 근거 검증과 성장 계획을 FastAPI, SQLite, React 및 실제 Ollama로 연결하는 것이다. 지정 루트 main 2e31524에서 시작했다. 기존 미커밋 문서 3개의 변경을 보존했다. 샌드박스 setup refresh 오류로 승인 검토를 거쳐 실행했고 Git 소유권 경고는 명령별 `git -c safe.directory=C:/Projects/life-skill-tree status --short --branch`로 제한했다.
- 시작 전 `.\.venv\Scripts\python.exe -m pytest backend/tests -q -p no:cacheprovider` 87건 통과. 루트 .venv에서 `python.exe -m pip install --disable-pip-version-check --no-cache-dir fastapi uvicorn` 실행, requirements.txt에 6개 핀 추가, pip check 통과. 기존 Python 3.12.7 유지.
- Node.js 공식 24.24.0 Windows ZIP을 Invoke-WebRequest로 받고 Get-FileHash의 SHA-256을 대조한 뒤 tar -xf로 풀었다. 초기 node_modules 임시 경로에서 사용자 승인 후 /.tools/ 한 줄을 .gitignore에 추가하고 .tools/node와 .tools/npm-cache로 옮겼다. node.exe -v 및 npm.cmd -v 확인. 전역 설치와 영구 PATH 수정 없음.
- frontend에서 `npm.cmd install --save-exact --no-fund --no-audit react@19 react-dom@19 lucide-react`, `npm.cmd install --save-dev --save-exact --no-fund --no-audit vite@8 typescript@6 @types/react@19 @types/react-dom@19 playwright-core` 실행. 잠금 파일 보존. npm.cmd exec의 일회성 prettier@3으로 웹 코드 서식을 정리했다.
- backend/app의 main.py, database.py, schemas/web.py, services/web_plans.py를 추가했다. config.py와 ai/providers/http.py에서 로컬 모델과 요청별 ID 열거를 처리했다. 기존 검증기, 계산기, 계약은 유지했다. 180일 세션, 소유권, 프로젝트 버전, 원문과 수정본, 비교 스냅샷과 증빙 원자 저장을 연결했다.
- frontend/src의 main, Projects, Growth, Tree, Avatar, shared, api, styles로 온보딩, 프로젝트, 개인 확인, 분야별 스택, 트리, 목표와 비교, 제출 및 이력을 연결했다. RPG 캐릭터와 읽기 쉬운 문서형 정보를 결합했다. run.ps1, README.md, AGENTS.md 및 docs/reports의 Part 3 보고서 5개와 Part 4 인수를 작성했다.
- 중간 회귀 87건 통과. backend/tests/test_web.py의 Mock 및 HTTP 모의 테스트 추가 후 101건, 응답 모델 보강 후 101건, 최종 `.\run.ps1 test` 105건 통과·0건 실패. Starlette TestClient의 httpx 사용 중단 예정 경고 1건. `npm.cmd run build`, 최종 `.\run.ps1 build` TypeScript와 Vite 통과, lucide-react use client 경고 2건. `.\.venv\Scripts\python.exe -m pip check` 정상.
- frontend에서 `node.exe e2e.mjs`와 루트 `.\run.ps1 e2e`로 Chrome 실제 모델 검증 4회. 1회차 목표 연결 부족으로 후보 0건 → 제약 입력 구체화. 2회차 장애 복구 후 자동화가 팀 AWS 비활성 버튼을 선택해 시간 초과 → CSS 범위 선택. 3회차 pytest 두 후보 각 15분, 여유 20% 시 18분. 재시작 중 health 한 번 실패 → 상태 확인과 대기 추가. 4회차 추정 필터로 유효 1안, 수정·미리보기·빈 증빙·접근 차단·근거 부족·재접속과 사용자 분리까지 통과. 예기치 않은 콘솔 오류 0건. docs/screenshots/part3에는 3회차 실제 캡처 18장을 보존했다.
- 합성 전용 파일 DB 4개의 calls 집계에서 실제 로컬 Qwen 11회, HTTP 모의 연결 실패 3회, 시간 재계산 추가 추론 0회. 합성 제출은 실제 기능 개선으로 간주하지 않는다. 외부 모델·추가 모델·독립 평가·배포 미실행. 긴 문서, 모바일 실기기, 장기 세션, 외부 사용자 검증은 남았다.
- `.\run.ps1 init`, `.\run.ps1 api`, `.\run.ps1 web`, `.\run.ps1 check` 실행. 127.0.0.1:5173 응답 200, 직접 및 프록시 /api/v1/health 정상. 개발 DB는 합성 검증 DB와 분리했다.
- git check-ignore, diff --check, status -uall 및 구현 파일 키 패턴 확인. 자동 승인 검토가 명시적 승인 근거 부족을 이유로 기존 문서 커밋과 신규 구현 커밋을 거절했다. 스테이징 및 신규 커밋 없음. 원격 변경 없음. [실행별 결과](docs/reports/Part3_Test_Report.md)와 [인수](docs/reports/Part4_Handoff.md)를 참조한다.

## 2026-12-14 · Part 3 로컬 커밋 승인

- 사용자가 Part 3 구현 및 개발 기록의 로컬 커밋을 명시적으로 승인했다. 기존 3개 문서의 기준점 기록도 보존했다. 프로젝트 한정 Git 옵션으로 status --short --branch -uall, diff --cached --stat, check-ignore, ls-files -ci --exclude-standard를 확인했다. 기존 스테이징과 제외 대상 추적 파일은 없었다.
- 커밋 메시지는 `feat: complete Life Skill Tree web MVP and integration tests`다. 원격 저장소 생성과 push는 제외했다.

## 2026-12-15 · Part 3-Plus

- `git status --short --branch`, `git rev-parse HEAD`, `git remote -v`, `git ls-remote origin refs/heads/main`으로 main과 origin/main의 a64dfd5와 깨끗한 작업 트리를 확인했다. GitHub 플러그인은 404, 로컬 Git 인증 조회는 성공, 인증 없는 조회는 차단됐다. 기본 샌드박스 초기화 실패 후 승인 절차로 프로젝트 명령을 실행했다.
- 최초 `.\run.ps1 check`에서 Ollama 준비, API 중지 확인. `.\run.ps1 test` 기존 105건 통과. [합성 기준표](docs/evidence/part3-plus/test_case_manifest.json) 작성 후 frontend에서 `..\.tools\node\node.exe compare.mjs before`로 서비스 수정 전에 8장·3사례 실측을 확보했다.
- 구현 83808b8. 메모리 ZIP 전처리, 문서·코드 단서, Ollama Import, 구조화 검증, 편집 가능한 초안·근거와 기존 등록 흐름을 연결했다. 웹 0.3.0, 새 의존성·DDL 변경 없음. `.\run.ps1 test` 중간 105건 통과, 역슬래시 ZIP 테스트 실패 후 작성기 정규화를 보완해 136→137→최종 140건 통과. `.\run.ps1 build` 통과. Starlette 경고 1건, lucide-react 경고 2건.
- `.\run.ps1 e2e` 4회 중 추천 근거·목표 필터로 3회 보류 후 기존 입력으로 직접 등록·증빙까지 통과했다. `..\.tools\node\node.exe compare.mjs after`에서 아이콘 import 누락, Chrome 응답 계측 오류를 수정했다. 첫 완주 후 제목·소개 누락과 문제 오분류를 보완했다. 최종 `..\.tools\node\node.exe compare.mjs after --capture` 성공. 자동 등록·개인 확인·트리·추천·모바일·오류 포함 18장을 확보했다. 실제 추론 29회와 브라우저 HTTP 모의 장애 2회를 분리했다. pytest는 Mock·HTTP 모의다.
- `.\.tools\node\node.exe .tools/part3plus.mjs`로 합성 캡처 비교본과 CSV·SVG를 만들고 확인했다. 일회성 편집 도구는 로컬에만 두었다. [보고서](docs/reports/Part3Plus_Result_Report.md)와 [색인](docs/evidence/part3-plus/evidence_index.md)에 산식, 실패 및 사용 범위를 기록했다. 실제 사용자·실기기·독립 평가·외부 배포는 미실행이다.
- `.\run.ps1 api`, `.\run.ps1 web`, `.\run.ps1 check` 실행. 웹 200과 health 정상. 기존 DB 초기화 없이 로컬 개발 서버를 실행했다. `git diff --cached --check`, `git check-ignore`, `git ls-files -ci --exclude-standard` 및 키 패턴을 검사했다. 이번 지시서 12절이 지정한 로컬 커밋과 기존 비공개 origin/main 일반 push 범위만 사용한다.
