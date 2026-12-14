# Life Skill Tree · Part 3 결과

**COMPLETE · 로컬 웹 MVP 범위**

2026-12-14 KST · `C:\Projects\life-skill-tree` · main

실제 사용자가 자신의 프로젝트에서 직접 수행한 일을 확인하고, 같은 프로젝트에 추가할 활동을 비교해 증빙까지 기록하는 흐름을 구현했다. FastAPI, SQLite, React, 로컬 Qwen을 실제 Chrome에서 연결했다. 합성 결과 등록으로 상태 갱신을 확인했으며 예시 프로젝트 개선 작업을 수행한 사실을 의미하지 않는다. 공개 배포, 실제 사용자 검증과 최종 독립 평가는 이번 판정에서 제외했다.

## 실행과 확인

PowerShell 두 창에서 프로젝트 루트로 이동해 첫 창에서 `.\run.ps1 api`, 다른 창에서 `.\run.ps1 check` 후 `.\run.ps1 web`을 실행한다. 기존 서버가 실행 중이면 [웹 앱](http://127.0.0.1:5173)으로 바로 접속한다. [직접 상태](http://127.0.0.1:8000/api/v1/health)와 프록시 모두 qwen3.5:4b 준비 상태를 확인했다. DB는 자동 준비되며 초기화 명령 init은 기존 기록을 지우지 않는다. [README](../../README.md)에 재현 입력과 명령을 기록했다.

첫 프로젝트로 독서 기록 API를 등록하고 접근을 허용한다. ‘저는 FastAPI로 독서 기록 조회 API를 만들었습니다.’를 입력하면 분석 결과의 주체, 경험 유형, 원문을 검토할 수 있다. 본인 확인 후 스킬 트리 노드를 선택한다. 목표 pytest에 빈 목록과 검색 조건을 각각 검증하고 싶다고 적어 활동을 요청한다. 준비 여부와 목표 적합성을 확인하고 시간·여유율을 비교한 후 하나를 선택한다. 수행 내역, 조건별 검사와 관측, 실제 시간과 본인 확인을 제출한다. 새로고침 후 이력과 증빙 연결을 확인한다.

## 구현과 선택

| 구분 | 구현 |
|---|---|
| 서버 | Python 3.12.7, FastAPI 0.168.0, Uvicorn 0.56.0. backend/app/main.py, schemas/web.py에 요청 경계와 웹 계약 0.2.0 추가. docs/contracts 0.1.0 보존 |
| 모델 | Ollama qwen3.5:4b, httpx 0.29.0, Pydantic 2.14.4와 JSON Schema. config.py와 ai/providers/http.py에서 로컬 모델 및 요청별 허용 ID 설정. 기존 추출·추천·근거 검사 유지 |
| 데이터 | SQLite 3.45.3과 database.py. 토큰 해시, 소유권, revision, 외래 키와 원자적 쓰기. services/web_plans.py에서 기존 비교 및 결과 검증기 재사용 |
| 프론트 | 전용 Node 24.24.0, npm 11.21.3, React 19.3.1, TypeScript 6.0.3, Vite 8.4.2. frontend/src의 Projects, Growth, Tree, Avatar, main, api와 CSS. lockfile 보존 |
| 검증 | run.ps1, backend/tests/test_web.py, frontend/e2e.mjs, docs/screenshots/part3. 실제 브라우저와 API 모의 실험을 분리 |

관리 화면 중심 시안에서 캐릭터와 기술 관계가 약했던 점을 보완해 RPG와 정보형 화면을 결합했다. 새싹 개발자와 분야별 SVG 연결을 사용하고, 상태는 텍스트와 아이콘으로 구분한다. 노드를 누르면 근거, 연결 프로젝트, 결과와 관련 목표를 확인한다. 트리에서 현재와 목표를 분리하고 비교 화면에서는 예상 활동과 증빙을 병렬로 보여 준다. 레벨·숙련도·임의 점수는 표시하지 않는다.

[시작 화면](../screenshots/part3/01-start.png) · [성장 홈](../screenshots/part3/12-home.png) · [기술 트리](../screenshots/part3/15-skills.png) · [실제 계획 비교](../screenshots/part3/08-compare.png) · [모바일](../screenshots/part3/11-mobile.png) · [전체 18장 안내](Part3_UI_UX_Report.md)

## 검증 결과와 제약

- 기존 87건과 신규 18건, 총 105건 통과·실패 0건. TypeScript, 프로덕션 빌드, pip check 통과. Starlette 테스트 클라이언트 경고 1건과 아이콘 번들 경고 2건이 남았다.
- Chrome 158에서 4회 실행했다. 첫 2회는 유효 후보 부재와 비활성 팀 버튼을 선택한 자동화 문제로 중단됐다. 입력을 구체화하고 대상 버튼을 고친 뒤 2회 완주했다. 재시작 시 상태 조회 경합도 마지막에는 재현되지 않았다.
- 실제 모델 추론 11회, 별도 HTTP 모의 연결 실패 3회. 캡처 회차의 독서 API 분석 1.561초, 추천 6.151초, 팀·개인 분석 2.345초였다. pytest 빈 목록과 검색 조건 두 후보는 각각 15분에서 여유 20% 적용 후 18분이었다. 시간 조정 추가 호출 0회. 최종 회차는 추정 표현을 걸러 1건만 표시했다.
- 결과 제출까지 진행한 2~4회차 DB에서 각각 활동 이력 1건을 확인했다. 재제출 409, 새 브라우저 프로젝트 0개, 서버 재시작 후 이력 유지, AWS 팀·CSS 본인 분리, 접근 불가·개인 근거 부족 보류를 검증했다. 빈 증빙과 부분 저장을 차단했다. 링크·명령의 실제 성공은 본인 진술이다.
- 같은 브라우저의 HttpOnly 쿠키로 발급 후 180일간 재접속한다. 만료 후에도 평문 DB는 남는다. 복구·삭제 UI, 암호화, 외부 계정, 장기 부하와 실제 사용자 검증은 남았다. 외부 AI와 유료 서비스는 호출하지 않았다.

## Git과 후속 작업

Part 2 기준 커밋은 `2e3152426dc4341cc553188e1a9c91e526125f75`다. 초기 자동 승인 검토에서 보류된 뒤 사용자가 Part 3 로컬 커밋을 명시적으로 승인했다. 기존 PROGRESS.md, Part2_Result_Report.md, Part3_Handoff.md의 기준점 기록을 보존해 구현과 함께 포함했다. 원격 게시 없음.

승인한 /.tools/ 규칙과 기존 .venv, node_modules, dist, DB, 환경 파일, 원시 응답 제외를 확인했다. 구현 및 잠금 파일에서 검사한 키 패턴은 발견되지 않았다. Git 전체 이력의 비밀정보 감사를 수행한 것은 아니다.

[환경과 버전](Part3_Environment_Report.md) · [서비스·계약과 면접 코드](Part3_Implementation_Report.md) · [회차별 시험과 오류](Part3_Test_Report.md) · [Part 4 인수](Part4_Handoff.md)
