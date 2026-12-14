# Part 3 인수 · 개발 우선순위

**2026-12-14 인수 판정** · 백엔드와 화면 설계에 착수할 수 있다. 실제 로컬 추론과 dev 비교까지 완료했다. qwen3.5:4b는 이 PC의 개발 기본 후보로 두고 서비스의 기본 설정은 계속 Mock으로 유지한다. 사용자 확인 없는 자동 등록은 허용하지 않는다.

## 1. 통합 담당이 먼저 고정할 항목

- [원본 OpenAPI](../contracts/openapi.json) v0.1.0, [타입](../contracts/types.ts), [SQLite](../contracts/schema.sql), [Extraction](../contracts/Extraction.schema.json), [Proposal](../contracts/Proposal.schema.json)을 기준으로 삼는다. 원본은 수정하지 않았다. 설계와 실행 중인 HTTP API를 구분한다.
- 내부 Project.owner, scope, Check.goal_fit, Plan.sources 및 Results.history는 서버 내부용이다. API에서 사용자 ID를 신뢰하지 말고 세션에서 결정한다. 목표 적합성·동등성 응답, 시간 외 보류 사유, 기존 테스트 현황 전달 방법을 계약에 추가할지 먼저 결정한다. 변경 시 원본을 유지하고 새 버전과 변환 테스트를 만든다.
- 단순 최단 우선의 설계 제안을 보완했다. 범위가 다르면 recommended_id는 비울 수 있다. Frontend에서 이 경우와 적격안이 전혀 없는 경우를 구분한다.
- 24시간 만료는 정책 검토 중이다. 안전한 재접속·삭제·보존 기간과 익명 데이터 이전 정책을 먼저 정한다. 원본 DDL의 시드와 임시 토큰을 실제 사용자로 사용하지 않는다.

## 2. 서버와 데이터

1. FastAPI /api/v1에서 ProjectInput과 GoalInput을 검증하고 owner·project_id·revision을 서버에서 조회한다. analysis → records 검토 → goals/plans → compare → select → results 순으로 연결한다. 요청 동의와 비용을 전달 직전 확인한다.
2. Skills와 Results의 메모리 자료를 SQLite 저장소로 교체한다. 연결마다 외래 키를 활성화하고 타 사용자 ID 혼합을 쿼리 단계에서 막는다. 활동과 근거 버전, 비교 스냅샷, 낙관적 잠금, 한 목표 한 활성안, 결과 중복을 트랜잭션으로 보장한다. 원본 DDL은 메모리 실행과 외래 키 검사까지만 검증했다.
3. 결과를 history·evidence·experiences에 원자적으로 연결한다. 현재 결과는 메모리 영수증이며 기술 집계에 영속 반영되지 않는다. Criterion별 기대·관측의 의미는 본인 확인임을 표시한다. 테스트 명령이나 링크를 자동 실행하지 않는다.
4. 소유자가 다른 두 세션, 변경된 권한, 거절한 근거, 재전송과 동시에 제출하는 경우를 API 통합 테스트에 추가한다. 현재의 check 값과 Record는 외부 요청에서 직접 역직렬화하지 않는다.

## 3. 독립적으로 진행 가능한 작업

| 영역 | 시작점 | 통합 전 확인 |
|---|---|---|
| AI | backend/app/ai/providers, prompts.py, eval | 개발 실험 완료. 긴 문서·복합 문장·권한 변경·주체 생략과 자유 응답을 추가 검수 |
| 서버 | schemas, services, docs/contracts | DB 마이그레이션, 요청·응답 변환, 오류 상태와 소유권 |
| 화면 | React·TypeScript·Vite, types.ts와 OpenAPI 예시 | 확인 전후, 보류 이유, 중복과 시간 부족, 증빙 누락, 키보드 접근성 |
| 시각화 | Skills.tree의 raw_skill·project_id·record_id와 결과 영수증 | SVG 노드와 목록 병행, 프로젝트 → 기술 → 경험 → 목표 → 증빙 연결. JS 인용은 Array.from으로 코드포인트 대조 |

화면은 모의 데이터로 시작할 수 있다. 실제 AI 기능을 공개하기 전 공급자 응답, 접근 차단, 호출 한도와 개인정보 처리를 재검증한다. Node·npm은 다른 프로젝트 전용 도구로만 확인됐다. [환경 보고서](Part2_Environment_Report.md)의 Vite 조건을 확인해 독립 도구 준비를 승인받고 React·TypeScript 개발을 시작한다.

## 4. 모델과 시뮬레이터 인수

- Ollama는 127.0.0.1:11434의 서버에서만 사용한다. 키와 원문을 브라우저에서 외부 제공자로 보내지 않는다. 모델 미가동·메모리 부족·시간 초과 시 수동 입력과 재시도 경로를 분리한다.
- HTTP 어댑터는 300자 이하 문장들로 구성된 발췌에서만 인용 후보를 한정한다. 긴 문장은 자유 인용 후 기존 원문 검사를 통과해야 한다. 4096 토큰 컨텍스트 초과와 프롬프트 잘림을 별도로 시험한다.
- 목표 적합성과 실행 조건은 모델의 텍스트만으로 확정하지 않는다. 대시보드에 원시 점수 대신 보류 질문, 원문 위치, 현재 선택 가능 여부와 검증할 증빙을 보여 준다. 검사 명령·경로는 표시용 텍스트로 취급한다.
- dev에서 발견된 분류 오류와 잘못된 ID를 [AI 실험 보고서](Part2_AI_PoC_Report.md)에 기록했다. 실험 로그는 eval/runs에만 두고 커밋하지 않는다. 사람 루브릭과 최종 평가는 별개다.

개발 기준점은 main 최초 로컬 커밋 2e31524이며 메시지는 `feat: implement Life Skill Tree PoC and validate local Qwen inference`다. 원격 저장소와 push는 이번 작업에 포함하지 않았다.
