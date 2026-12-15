# Part 3-Plus 증빙 색인

Windows · Chrome 158.0.8127.108 · 1440×960, 모바일 390×844 · 합성 독서 기록 API. before는 a64dfd5, after는 Part 3-Plus 0.3.0이다. 등록 전 화면은 추론 전이며 결과는 실제 로컬 qwen3.5:4b 기반이다. 손상 ZIP은 모델 호출 전 거절, offline만 HTTP 모의다. comparison은 실화면을 발췌한 비교본이다.

|파일|시각 KST|용도|
|---|---|---|
|[before/01-home.png](../../screenshots/part3-plus/before/01-home.png)|2026-12-15 10:38:49|홈|
|[before/02-entry.png](../../screenshots/part3-plus/before/02-entry.png)|2026-12-15 10:38:49|등록 진입|
|[before/03-empty.png](../../screenshots/part3-plus/before/03-empty.png)|2026-12-15 10:38:49|빈 폼|
|[before/04-filled.png](../../screenshots/part3-plus/before/04-filled.png)|2026-12-15 10:38:49|세부 정보 작성|
|[before/05-saved.png](../../screenshots/part3-plus/before/05-saved.png)|2026-12-15 10:38:49|등록 완료|
|[before/06-analysis.png](../../screenshots/part3-plus/before/06-analysis.png)|2026-12-15 10:38:55|경험 분석|
|[before/07-confirm.png](../../screenshots/part3-plus/before/07-confirm.png)|2026-12-15 10:38:55|본인 확인|
|[before/08-tree.png](../../screenshots/part3-plus/before/08-tree.png)|2026-12-15 10:38:55|기술 트리|
|[after/01-home.png](../../screenshots/part3-plus/after/01-home.png)|2026-12-15 10:49:39|홈|
|[after/02-choice.png](../../screenshots/part3-plus/after/02-choice.png)|2026-12-15 10:49:39|방식 선택|
|[after/03-progress.png](../../screenshots/part3-plus/after/03-progress.png)|2026-12-15 10:49:39|분석 대기|
|[after/03-selected.png](../../screenshots/part3-plus/after/03-selected.png)|2026-12-15 10:49:39|업로드 전|
|[after/04-draft.png](../../screenshots/part3-plus/after/04-draft.png)|2026-12-15 10:49:41|자동 입력과 기술 분류|
|[after/04-reviewed.png](../../screenshots/part3-plus/after/04-reviewed.png)|2026-12-15 10:49:41|담당 업무·기능 수정|
|[after/04-sources.png](../../screenshots/part3-plus/after/04-sources.png)|2026-12-15 10:49:41|파일 근거|
|[after/05-mobile-saved.png](../../screenshots/part3-plus/after/05-mobile-saved.png)|2026-12-15 10:49:41|모바일 저장 결과|
|[after/05-saved.png](../../screenshots/part3-plus/after/05-saved.png)|2026-12-15 10:49:41|저장 완료|
|[after/06-analysis.png](../../screenshots/part3-plus/after/06-analysis.png)|2026-12-15 10:49:43|경험 분석|
|[after/07-confirm.png](../../screenshots/part3-plus/after/07-confirm.png)|2026-12-15 10:49:43|본인 확인|
|[after/08-tree.png](../../screenshots/part3-plus/after/08-tree.png)|2026-12-15 10:49:44|기술 트리|
|[after/09-growth.png](../../screenshots/part3-plus/after/09-growth.png)|2026-12-15 10:49:51|추천|
|[after/10-simulator.png](../../screenshots/part3-plus/after/10-simulator.png)|2026-12-15 10:49:51|시뮬레이터|
|[after/11-mobile.png](../../screenshots/part3-plus/after/11-mobile.png)|2026-12-15 10:49:51|모바일 파일 선택|
|[after/12-invalid.png](../../screenshots/part3-plus/after/12-invalid.png)|2026-12-15 10:49:51|손상된 ZIP|
|[after/13-mobile-review.png](../../screenshots/part3-plus/after/13-mobile-review.png)|2026-12-15 10:49:53|모바일 README 초안|
|[after/14-offline-http-mock.png](../../screenshots/part3-plus/after/14-offline-http-mock.png)|2026-12-15 10:50:05|Ollama 연결 실패|
|[comparison/01-choice.png](../../screenshots/part3-plus/comparison/01-choice.png)|2026-12-15 10:52:07|등록 선택|
|[comparison/02-draft.png](../../screenshots/part3-plus/comparison/02-draft.png)|2026-12-15 10:52:07|초안|
|[comparison/03-steps.png](../../screenshots/part3-plus/comparison/03-steps.png)|2026-12-15 10:52:08|등록 단계|
|[comparison/04-tech.png](../../screenshots/part3-plus/comparison/04-tech.png)|2026-12-15 10:52:08|기술 입력|
|[comparison/05-actions.png](../../screenshots/part3-plus/comparison/05-actions.png)|2026-12-15 10:52:08|행동 비교|

[기준 사례](test_case_manifest.json) · [전](before.json) · [후](after.json) · [비교 원표](comparison_metrics.csv) · [그래프](charts/workflow.svg) · [품질](charts/quality.svg) · [기존 흐름](user_flow_before.svg) · [개선 흐름](user_flow_after.svg) · [처리 구조](architecture.svg)
