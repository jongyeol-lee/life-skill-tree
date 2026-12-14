# Part 3 · 서비스 구현과 실행 계약

원본 docs/contracts v0.1.0과 CLI를 유지했다. 웹은 0.2.0으로 분리했다. [실행 OpenAPI](http://127.0.0.1:8000/openapi.json), [웹 입출력](../../backend/app/schemas/web.py), [TS 확장](../../frontend/src/api.ts)을 함께 확인한다. TypeScript는 원본 타입을 import하고 실제 화면에 필요한 정보를 추가한다.

| /api/v1 아래 경로 | 책임과 확장 |
|---|---|
| GET /health, POST 및 DELETE /session, GET /me | 모델 태그 준비 여부, 세션 생성·재사용·폐기, 익명 프로필. 폐기해도 DB 기록은 보존 |
| POST 및 GET /projects, PATCH /projects/{id} | 기본 계약에 팀 여부와 선택 설명·스택·기능·구조·테스트 메모 추가. 수정 시 revision 검사 |
| POST /projects/{id}/analysis, PATCH /records/{id} | 로컬 추출 또는 명시적 수동 입력과 검토. UI는 로컬 추출과 후보 수정 지원. 원본 후보와 최종 확인 구분 |
| GET /skills, /tree, /workspace | 기록, 관계 그래프, 화면용 통합 조회. 한 읽기 트랜잭션에서 원문·상태·그룹·목표·이력·호출 정보를 복원 |
| POST /goals, POST 및 GET /plans | 한 목표에 한 프로젝트. context에 목적과 제약을 추가. 이미 생성된 후보는 재조회 |
| POST /compare, /plans/{id}/select | Check에 goal_fit 추가. 최신 비교 snapshot, 후보 버전, 시간, 접근, 중복과 선행 조건을 서버에서 재검사 |
| POST /plans/{id}/results | 조건별 Proof와 Submit 검사. 보완은 422로 안내하고 미완료 결과는 저장하지 않음. 재제출은 409 |

웹 브라우저의 모든 변경 요청은 X-Life-Tree 헤더가 필요하다. 프론트엔드는 동일 출처 프록시를 쓴다. 쿠키 lst_sid의 난수 32바이트는 브라우저에만 발급하고 DB에는 SHA-256 지문을 저장한다. HttpOnly, SameSite=Strict, /api/v1 경로, 180일 고정 만료를 사용한다. 로컬 HTTP이므로 Secure는 적용하지 않았다. 다른 기기 복구와 자동 파기는 없다. 원문, 증빙 및 AI 후보는 평문 DB에 남으므로 공유 PC에 적합하지 않다. 세션 종료는 복구 수단도 잃게 하므로 UI에 삭제 버튼을 두지 않았다.

## 면접에서 따라갈 코드

1. [main.py](../../backend/app/main.py)에서 요청 세션으로 소유자를 정하고 SQL 매개변수로 조회한다. 프로젝트당 역할 120자, 발췌 4,000자, 제약 800자까지다. 원문 줄바꿈을 정규화해 인용을 찾는다. 저장용 메타데이터는 자동 전송하지 않는다.
2. [HTTP 어댑터](../../backend/app/ai/providers/http.py)는 허용된 로컬 모델만 사용한다. 원본과 분리된 전송 스키마에서 가능한 경우 인용 문장과 참조 ID를 한정한다. 원본 스키마와 Pydantic을 다시 통과해야 한다. 원문은 데이터로만 다루며 임의 코드·URL은 실행하지 않는다. GPU 잠금은 프로세스당 1건이다. 대기 중에 DB 쓰기 잠금을 잡지 않는다. 자동 재시도는 0회다.
3. [검증기](../../backend/app/services/evidence_validator.py)와 [Skills](../../backend/app/services/skill_manager.py)에서 주체와 행동을 다시 확인한다. 검토 완료 후 해당 행은 불변이다. 팀과 타인은 개인 확인으로 승격하지 않는다. 새 근거는 프로젝트 수정과 재분석으로 추가한다.
4. [database.py](../../backend/app/database.py)는 원본 설계의 시드를 넣지 않는다. users, projects, records, goals, plans, history, calls를 사용한다. 활동은 plans에, 제출 증빙은 history에 JSON으로 묶는다. 기술명과 분야는 원문 기록에서 집계한다. 프로젝트 수정 시 과거 추출 행은 현재 집계에서 제외하고 완료 기록은 유지한다. 원본 문서 전체의 수정 이력 조회는 제공하지 않는다.
5. [web_plans.py](../../backend/app/services/web_plans.py)는 [기존 계산기](../../backend/app/services/growth_simulator.py)로 기본 분 × (100 + 여유율) ÷ 100을 올림한다. 여러 후보의 동등성을 가정하지 않는다. 사용자가 시간·조건을 바꾸고 비교를 누르면 마지막 입력과 새 스냅샷만 저장한다. 이전 스냅샷으로 선택할 수 없다.
6. [결과 검증기](../../backend/app/services/result_validator.py)를 통과해야 목표 기술에 본인 검증 기록이 추가된다. BEGIN IMMEDIATE, 외래 키, 계획별 고유 결과와 소유자별 증빙 지문으로 경합과 부분 저장을 방지한다. 제출 진술은 원문 인용과 분리하므로 재추천에는 프로젝트에서 확인한 원문만 전달한다.

React는 요청이 끝난 뒤 서버 작업 공간을 다시 조회한다. 목표·이력·후보는 보존하고 열어 둔 탭, 작성 중인 폼과 마지막 비교 출력은 보존하지 않는다. HTTP 실패 시 내부 예외 대신 안내를 표시한다. 서버는 모델 호출 시도별 작업 종류와 시간, 호출 성공 여부를 남긴다. 형식 검사를 통과한 뒤 후보가 모두 필터링된 경우에도 호출 자체는 성공으로 집계한다.
