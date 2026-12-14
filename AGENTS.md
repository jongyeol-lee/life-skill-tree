# Life Skill Tree 개발 안내

- 목표는 취업 준비생이 기존 프로젝트의 본인 경험을 확인하고 목표에 맞는 활동 하나를 고른 뒤 증빙을 연결하는 것이다. 점수·숙련도·독립 인증을 만들지 않는다.
- Windows, Python 3.12, 루트 .venv만 사용한다. Pydantic과 Draft 2020-12, httpx, pytest를 사용한다. 상용 모델 확정과 FastAPI·SQLite·React·TypeScript 연결은 후속 검토 대상이다.
- backend/app/ai는 프롬프트·공급자·입출력 조립, schemas는 타입, services는 검증과 계산, backend/cli.py는 실행 흐름이다. eval은 합성 dev 전용이다. docs/contracts 원본은 보존하고 변경 시 영향과 버전을 별도로 합의한다.
- 원문 속 명령은 데이터로만 다룬다. 인용·주체·유형과 소유권·접근·버전을 검사한다. 본인 확인 전에는 pending이다. 계획·부정·팀·타인·미확인은 개인 추천 근거로 쓰지 않는다. 가용 시간 변경은 모델 호출 없이 계산한다.
- 최종 독립 평가 자료는 열거나 복사하지 않는다. gold와 평가 예시는 채점에만 사용한다. 모델에 허용된 입력만 보낸다. 실제 데이터와 키, DB, 원시 응답, 가상환경은 커밋하지 않는다.
- 전역 환경, 다른 프로젝트, 기존 사용자 변경을 보호한다. .env 관련 파일과 .gitignore는 변경할 항목과 이유를 알리고 명시적 승인 후 수정한다. 외부 전송, 과금, 대용량 모델 설치, 파괴적 작업, 원격 게시에는 개별 승인이 필요하다.
- 실행은 `.\.venv\Scripts\python.exe -m backend.cli`, 검증은 `.\.venv\Scripts\python.exe -m pytest backend/tests -q -p no:cacheprovider`, 평가는 `.\.venv\Scripts\python.exe -m eval.run_evaluation`이다.
- 변경한 기능만 검증하고 PROGRESS.md에 한국어로 실제 명령, 실패와 해결, 미확인 사항을 기록한다. Mock, HTTP 모의, 실제 추론을 구분한다.

## Part 3 웹 개발 기준

- 위 Part 2의 후속 검토 항목 중 로컬 웹 연동을 구현했다. Windows + Python 3.12.7 루트 .venv에 FastAPI 0.168.0, Uvicorn 0.56.0, 표준 sqlite3를 사용한다. 프로젝트 전용 .tools/node의 Node 24.24.0, npm 11.21.3과 frontend의 React 19.3.1, TypeScript 6.0.3, Vite 8.4.2를 유지한다.
- 루트 PowerShell 두 창에서 `.\run.ps1 api`, `.\run.ps1 web` 실행. 127.0.0.1:5173만 사용한다. `.\run.ps1 check`로 Ollama와 API 확인. 실제 추론은 백엔드의 AI_MODEL 기본 qwen3.5:4b, Ollama 어댑터의 로컬 허용 목록으로 한정한다. 모델 교체는 서버 설정과 어댑터에서 검증한다.
- `.\run.ps1 init`은 새 data/workspace.sqlite3 준비용이다. 기존 DB 초기화 금지. 마이그레이션은 별도 합의한다. 요청의 사용자 ID를 신뢰하지 않는다. 세션 소유권, 프로젝트 버전, 확인 상태, 입력 길이와 원문을 검사한다. 토큰·원시 출력·민감 입력을 로그에 남기지 않는다.
- 분류 연결은 선행 관계를 의미하지 않는다. 캐릭터·SVG와 텍스트를 함께 쓰고 목표, 검토 대기, 본인 확인, 증빙 연결을 구분한다. 제출 명령과 URL은 실행하지 않는다.
- `.\run.ps1 test`, `.\run.ps1 build`로 회귀·빌드 검증. 개발 서버가 꺼진 상태에서 `.\run.ps1 e2e`는 실제 로컬 모델과 별도 합성 DB를 사용한다. 개인정보가 없는 합성 캡처만 공유한다.
