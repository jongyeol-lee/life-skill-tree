# Part 3 · 로컬 실행 환경

2026-12-14 KST · Windows · `C:\Projects\life-skill-tree`

| 기술 | 확인한 버전과 쓰임 |
|---|---|
| Python, SQLite | 3.12.7 루트 .venv, 표준 sqlite3 3.45.3. ORM 없이 명시적 트랜잭션 |
| FastAPI, Uvicorn | 0.168.0, 0.56.0. Pydantic 입력·출력 검사와 동기 모델 호출, 단일 워커 |
| Part 2 재사용 | Pydantic 2.14.4, jsonschema 4.26.0, httpx 0.29.0, pytest 9.2.0 |
| 모델 | Ollama 127.0.0.1:11434의 기존 qwen3.5:4b. 추론 단계 timeout 90초, num_ctx 4096, num_predict 1600, temperature 0 |
| Node.js, npm | 24.24.0 LTS, 11.21.3. 루트 .tools/node, .tools/npm-cache |
| UI | React와 react-dom 19.3.1, TypeScript 6.0.3, Vite 8.4.2, lucide-react 1.91.0 |
| 실제 화면 검증 | playwright-core 1.66.0, 설치된 Chrome 158.0.8127.108. 브라우저 별도 다운로드 없음 |

[Node.js 지원 표](https://nodejs.org/en/about/previous-releases)에서 24 LTS를 확인하고 [Vite 요구 범위](https://vite.dev/guide/)와 실제 설치·빌드를 대조했다. [공식 SHA-256 목록](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt)의 Windows x64 ZIP 해시 `97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc`와 일치했다. 처음에는 제외된 node_modules를 사용했다. 승인 후 .gitignore에 /.tools/ 한 줄을 추가하고 도구와 캐시를 옮겼다. 전역 설치, 다른 프로젝트 참조, 영구 PATH 변경 없음.

루트 가상환경에 FastAPI, Uvicorn과 전이 의존성 4개를 추가했다. 설치 전후 기존 핀은 유지됐다. pip check 정상. 프론트엔드는 package-lock.json을 사용한다. 소스 정리는 프로젝트 캐시에서 Prettier 3을 한 번 실행했다. 런타임 의존성에 추가하지 않았다.

## 실행

[README](../../README.md)의 두 PowerShell 창과 run.ps1을 사용한다. 최초 DB 준비는 init 또는 api로 한다. 서버는 127.0.0.1에만 바인딩한다. check는 태그와 health를 조회하며 추론은 하지 않는다. e2e는 기존 서버가 정지한 상태에서 사용한다. 브라우저 재현용 DB는 .tools/browser-*.sqlite3에 매번 새로 만든다. 기본 테스트 캡처는 .tools/browser-shots, 발표용 캡처를 갱신할 때만 frontend에서 전용 node.exe로 `e2e.mjs --capture`를 실행한다. 기존 발표용 PNG가 교체되므로 먼저 보존 필요 여부를 확인한다.

PowerShell 샌드박스가 setup refresh 오류로 시작되지 않아 승인 검토를 거친 프로젝트 한정 명령을 사용했다. Git 소유자 경고에는 명령마다 `git -c safe.directory=C:/Projects/life-skill-tree`를 썼다. 전역 Git 설정은 변경하지 않았다.
