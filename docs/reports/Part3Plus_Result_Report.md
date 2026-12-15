# Life Skill Tree · Part 3-Plus 결과

**COMPLETE · 로컬 웹 기능 및 합성 개발 검증 범위**

2026-12-15 KST · Windows · main · 기준 `a64dfd5` → 구현 `83808b8` · 웹 0.3.0

기존 프로젝트 자료를 이용하면 소개와 기술을 다시 쓰는 양이 줄었다. 검토 단계와 모델 대기는 늘었다. 짧은 발췌만 있는 사람을 위해 직접 등록도 유지했다. 이 결과는 실제 사용자 편의성이나 취업 효과를 입증하지 않는다.

![등록 방식 비교](../screenshots/part3-plus/comparison/01-choice.png)

## 작업일지·발표용 요약

Part 3 화면을 직접 실행해 보니 프로젝트를 충분히 설명하려면 자료를 읽고 기능과 스택을 먼저 정리해야 했다. 사용자가 제안한 자료 업로드 방식으로 이 작업 일부를 자동화하고, 개인 기여 판단과 최종 저장은 사용자에게 남겼다. Python으로 안전하게 읽을 파일과 기술 단서를 고르고, 기존 Qwen에 제한된 원문에서 소개와 기능을 고르게 했다. 예상과 달리 기능명 표현은 세 사례 모두 편집이 필요했다. 자동화 범위를 넓히기 전에 짧은 기능명 생성과 확인 단계의 효용을 더 검증할 필요가 있다.

| 항목 | 기존 | 개선 후 |
|---|---|---|
| 등록 | 직접 작성 | AI 자동 등록 또는 직접 등록 |
| 기술 | 선택식 세부 폼에서 문자열 작성 | 근거 번호와 분야를 확인하고 추가·삭제·수정 |
| 소개 | 직접 정리 | 원문에서 선택한 초안을 편집 |
| 개인 경험 | 주체가 있는 발췌를 작성하고 분석 후보 확인 | 발췌를 선택하거나 쓰고 동일한 본인 확인 절차 진행 |
| AI 역할 | 경험 분석과 성장 추천 | 등록 전에 자료 정리 1회 추가 |
| 사용자 부담 | 세 사례 18항목, 337자, 조작 31회 | 6항목, 50자, 조작 37회 |

## 수치와 판정 근거

- [기준선](Part3Plus_Baseline_Report.md)과 [정량 비교·사용자 측정 양식](Part3Plus_Comparison_Report.md)에서 동일한 합성 3건을 비교했다. 직접 작성 항목 66.7%, 문자 85.2% 감소. 건당 화면 2→4, 자동화 등록 평균 221→1,968ms, 자동 정리 평균 1,406ms 추가. 경험 분석까지 모델 3→6회다.
- 기술 8/8로 정밀도·재현율·F1 모두 1.00, 분류 8/8, 주체 4/4. 기능명 정확 일치 1/4, 의미 대응 3/4. 주차 카드 누락이 있었다. 자동 입력 공통 항목 12개 중 기능 3개를 고쳤고, 수정 후 양쪽 모두 비교 값 24개 중 오류·누락 0건이다.
- [구현과 보안 경계](Part3Plus_Implementation_Report.md) · [검증 상세](Part3Plus_Test_Report.md). 회귀 105 + 신규 35 = 140건 통과. TypeScript·Vite 통과. 실험 전체 실제 로컬 추론 29회와 브라우저 HTTP 모의 장애 2회. 기존 추천 실험에서 3회 보류 후 완주했다. 합성 증빙만 사용했다.
- 안전성 검사는 알려진 사례 범위다. 민감정보 완전 탐지, 장기 운영, 실기기, 사용자 테스트, 외부 배포, 모델 비교, 독립 평가는 남아 있다. [Part 4 인수](Part4_Handoff.md)에 정리했다.

## 직접 체험

실행 확인 시점에 [웹](http://127.0.0.1:5173)과 [API](http://127.0.0.1:8000/api/v1/health)가 정상 응답했다. 꺼져 있다면 루트의 PowerShell 두 창에서 `.\run.ps1 api`, `.\run.ps1 web`을 실행한다. `.\run.ps1 check`로 확인한다.

1. 별도 브라우저 프로필에서 첫 프로젝트 등록 → AI 자동 등록 → `.tools/books.zip` 선택 → 권한·분석 동의 → 분석 시작.
2. 전송 근거를 열고 소개·기능·기술을 수정한다. 개인 진행을 고르고 본인 문장을 선택한다. 역할과 발췌를 확인한 뒤 저장한다.
3. AI 경험 분석 → 인용 확인 → 본인 경험 확인 → 스킬 트리에서 FastAPI → 새 성장 목표 pytest → 활동 추천과 변화 미리보기. 팀 사례는 `.tools/parking.zip`, 매출은 `.tools/sales.zip`이다. ZIP은 Git에서 제외하며 [합성 기준표](../evidence/part3-plus/test_case_manifest.json)와 비교 스크립트로 재생성한다.

## 증빙과 버전

[촬영 시각과 31개 이미지 전체 목록](../evidence/part3-plus/evidence_index.md) · [빈 폼과 초안](../screenshots/part3-plus/comparison/02-draft.png) · [단계](../screenshots/part3-plus/comparison/03-steps.png) · [기술](../screenshots/part3-plus/comparison/04-tech.png) · [조작](../screenshots/part3-plus/comparison/05-actions.png) · [이전 흐름](../evidence/part3-plus/user_flow_before.svg) · [개선 흐름](../evidence/part3-plus/user_flow_after.svg) · [시스템 구조](../evidence/part3-plus/architecture.svg) · [과정 그래프](../evidence/part3-plus/charts/workflow.svg) · [품질 그래프](../evidence/part3-plus/charts/quality.svg) · [측정 CSV](../evidence/part3-plus/comparison_metrics.csv). 영상은 연속 실화면 캡처로 대체했다.

면접에서는 project_files.py의 메모리 제한, project_import.py의 발췌 번호 대조, Projects.tsx의 검토와 기존 main.py의 개인 경험 검증이 각각 어떤 오류를 막는지 설명할 수 있다. 최초 수정 필드명은 참고 정보이며 원본 증빙의 독립 인증이 아니다.

기존 비공개 origin/main을 사용한다. 구현 커밋과 문서·증빙 커밋을 분리했다. 문서 자체를 포함한 최종 해시와 원격 동기화는 전달 시점의 Git 결과를 참조한다. .env 계열, .gitignore, 기존 계약과 Part 3 캡처는 보존했다.
