# Part 2 환경 점검 · 2026-12-14 KST

| 항목 | 관측 |
|---|---|
| 루트 | C:\Projects\life-skill-tree. 시작 시 이미 빈 일반 디렉터리, 수정 권한 확인. 상위 저장소·기존 파일·AGENTS.md 없음 |
| Git | 2.56.0.windows.2, git init -b main. 기존 커밋 없음. 원격 생성·push 없음 |
| Python | 사용자 py -0p에서 3.15, 3.14, 3.12 확인. C:\Users\mbc\AppData\Local\Programs\Python\Python312\python.exe의 3.12.7 선택 |
| 가상환경 | C:\Projects\life-skill-tree\.venv\Scripts\python.exe, sys.prefix != sys.base_prefix 확인 |
| Node / npm | 사용자·시스템 PATH에서 미발견. 다른 프로젝트 두 곳에서 전용 실행 파일 확인. 아래 참조 |
| GPU | RTX 3060 Ti 8192 MiB, 드라이버 581.15, 초기 1197 MiB 사용. nvidia-smi의 CUDA 표시 13.0. nvcc 미발견, Toolkit 설치 여부 미확정 |
| 디스크 | C 드라이브 시작 시 약 159.7 GiB 여유 |
| Ollama | 0.40.21 실행 중. ollama ps에서 적재 모델 없음. qwen3.5:4b, qwen3:1.7b 등 설치. qwen3:4b, gemma3:4b 없음 |
| 상용 키 | 실행 환경에서 OpenAI·Gemini 키 미설정. 값과 비공개 파일은 출력하지 않음 |

## 재현과 선택 근거

`py -3.12 -m venv .venv` 실행 후 가상환경 pip로만 설치했다. import 및 `pip check` 통과, `pip freeze`로 [의존성](../../requirements.txt)을 고정했다. Python 3.12에서 필요한 휠 설치와 테스트가 성공했다.

| 직접 의존성 | 용도 |
|---|---|
| pydantic 2.14.4 | 엄격한 자료형, 허용 필드·공백·시간 범위 |
| jsonschema 4.26.0 | Part 1 스키마 원본 검증 |
| httpx 0.29.0 | 두 제공자의 HTTP 요청, 타임아웃과 MockTransport 테스트 |
| python-dotenv 1.2.4 | 명시적 상용 실행에서만 설정 파일 지원 |
| pytest 9.2.0 | 단위·통합·오류 회귀 검증 |

SDK를 추가하지 않고 HTTP 형식을 어댑터 안에 격리했다. SDK 버전 호환성은 검증 대상에서 제외했고 서버 응답 변화에 따라 직접 수정해야 한다. FastAPI, React, DB ORM, GPU 런타임, RAG, 학습 도구는 이번 로직에 필요하지 않아 설치하지 않았다. SQLite DDL만 표준 라이브러리 메모리 DB에서 실행했다.

## Part 3 준비 점검

사용자·시스템·프로세스 PATH, Get-Command, 설치 프로그램 레지스트리와 C 드라이브에서 접근 가능한 실행 파일을 확인했다. 일반 설치본의 등록은 확인되지 않았다. 다른 프로젝트의 전용 도구는 실행하지 않고 node.exe 제품 버전과 npm 패키지 버전 정보만 확인했다.

| 전용 도구 경로 | Node.js | npm |
|---|---|---|
| C:\Projects\dahaesseo\.tools\node-v22.24.0-win-x64 | 22.24.0 | 10.9.9 |
| C:\Projects\dashcam-road-anomaly\outputs\frontend_tooling\node-v26.13.1-win-x64 | 26.13.1 | 11.20.0 |

현재 프로젝트에는 Node·npm 실행 경로가 없다. 다른 앱에 내장된 Node도 확인됐지만 공유 도구로 사용하지 않았다. 다른 프로젝트 폴더를 PATH에 추가하면 해당 프로젝트의 이동·버전 변경에 종속되므로 피한다. 시스템 변경·설치는 하지 않았다.

[Vite 공식 가이드](https://vite.dev/guide/)는 Node 20.19+ 또는 22.12+를 요구하며 템플릿별 추가 조건이 있을 수 있다. [Node.js 공식 배포판](https://nodejs.org/en/download) 중 지원 중인 LTS와 함께 제공되는 npm을 승인 후 이 프로젝트 전용으로 준비하고 node --version, npm.cmd --version을 확인한다. [React 가이드](https://react.dev/learn/build-a-react-app-from-scratch)의 react-ts 템플릿을 사용하고 실제 빌드까지 검증한다.

## 문제와 대응

- 샌드박스의 `py` 등은 CommandNotFoundException, 프로그램 경로는 접근 거부였다. 사용자 환경에서 읽기 전용으로 다시 점검해 Python 런처와 Ollama를 확인했다. 이후 `helper_unknown_error: setup refresh had errors` 발생 시 승인 검토를 거친 명령으로 지정 루트만 작업했다.
- Git의 `detected dubious ownership`은 새 .git과 사용자 루트 소유자가 달라 발생했다. 폴더 소유자 변경은 권한이 없어 실패했다. 전역 예외 설정을 추가하지 않고 `git -c safe.directory=C:/Projects/life-skill-tree status --short --branch`로 이 경로에서만 검사했다. 사용자 셸에서도 같은 오류가 나면 이 명령의 -c 옵션을 사용한다.
## Part 1 기준본 확인

사용자가 최종 지정한 C:\Users\mbc\Downloads\LifeSkillTree_Part1_Design.zip은 기존에 사용한 경로와 같다. 별도의 두 번째 사본은 없다. ZIP을 통째로 풀지 않고 01~09 문서와 허용한 계약·dev만 읽었다. 이전 사본과 대조한 계약 5개(Extraction·Proposal·OpenAPI·SQL·TypeScript), case.schema.json, dev.jsonl 모두 바이트가 일치한다. API v0.1.0, dev 6건을 유지했다. 개발 입력 SHA-256은 bc71f00e84a209c464eb99774363eaa7dce7c948903782ca9ac6ef8a404ca54d이다.

문서 과거 원본은 별도 보관하지 않아 문서 전체의 동일성은 입증할 수 없다. 기존 작업에서 길이를 기록한 핵심 6개는 모두 같았다. 아래 값은 다음 비교를 위한 현재 지문이다. 독립 평가 데이터는 읽지 않았다.

| 문서 | 글자 수 | SHA-256 앞 12자 | 이전 길이 대조 |
|---|---:|---|---|
| 01 | 3259 | 4f893a74d7ba | 일치 |
| 02 | 6989 | 4ef6fc04fc9e | 일치 |
| 03 | 2535 | 6758af3de441 | 기록 없음 |
| 04 | 10244 | 7cd853b962bf | 일치 |
| 05 | 6513 | 667e778c82cf | 일치 |
| 06 | 5222 | 41c7a03fbb1d | 일치 |
| 07 | 2605 | 6abb1201f293 | 기록 없음 |
| 08 | 3548 | 3661f500db3e | 기록 없음 |
| 09 | 4617 | a0fbb879821c | 일치 |
