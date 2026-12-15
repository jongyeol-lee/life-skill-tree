# Part 3-Plus · 등록 과정 기준선

2026-12-15 KST · Windows · main · `a64dfd59407dafb56cb974c0c8625e37e85da9f7`

원격 origin/main과 로컬 HEAD가 일치했다. 작업 트리는 깨끗했고 Ollama는 구동 중, 기존 API는 중지 상태였다. 기존 테스트 105건 통과 후 서비스 소스를 바꾸기 전에 [세 사례와 정답](../evidence/part3-plus/test_case_manifest.json)을 고정했다. 개발 전용 합성 자료다. files에 든 README와 소스만 ZIP에 넣었고 정답용 메타데이터를 업로드하지 않았다. 기능은 쉼표 단위, 기술명과 분류는 같은 순서로 대응한다. 첫 사례의 redis와 팀 사례의 axios는 의존성 선언만 있고 사용 근거가 없다.

## 화면에서 확인한 작업

[시작](../screenshots/part3-plus/before/01-home.png) → [등록](../screenshots/part3-plus/before/02-entry.png) → [전체 폼](../screenshots/part3-plus/before/03-empty.png) → [작성](../screenshots/part3-plus/before/04-filled.png) → [저장](../screenshots/part3-plus/before/05-saved.png). 폼 자체는 한 화면이다.

| 구분 | 항목 | 개수 |
|---|---|---:|
| 반드시 값이 있어야 하는 텍스트 | 프로젝트명, README 또는 개발 기록 발췌 | 2 |
| 선택 작성 | 역할, 소개, 기술 스택, 주요 기능, 구조와 구현 상태, 테스트·검증 | 6 |
| 기본값 있는 선택 | 개인/팀, 접근·활용 권한 | 2 |

직접 등록은 이름과 발췌만으로 저장할 수 있다. 분석에는 권한을 사용 가능으로 바꾸고 AI 경험 분석을 눌러야 한다. 역할과 발췌에서 찾은 [후보](../screenshots/part3-plus/before/06-analysis.png)의 인용, 주체와 유형을 보고 [본인 확인](../screenshots/part3-plus/before/07-confirm.png)하면 [트리](../screenshots/part3-plus/before/08-tree.png)에 반영된다. 스택 메모만으로 기술이 확정되지는 않는다.

최소 기록에 유리한 짧은 폼이지만, 소개·기술·기능까지 채우려면 여러 파일에서 필요한 정보를 찾아 다시 정리해야 한다. 개인과 팀의 주어를 구분해야 하고 권한 기본값은 미확인이다. 이 과정에서 사용자가 막힐 수 있다는 개발 가설을 세웠다. 이탈이나 불만을 관찰한 사용자 조사 자료는 없다.

## 실측

각각 새 Chrome 프로필과 분리된 합성 작업 공간에서 제목, 역할, 발췌, 소개, 스택, 기능 6개를 채웠다. 구조와 테스트를 강제하지 않았다. 공통 8개 값은 저장 결과에서 모두 일치했다. [측정 원본](../evidence/part3-plus/before.json)과 [산식 및 비교](Part3Plus_Comparison_Report.md)를 함께 본다.

| 사례 | 작성 글자 | 조작 | 저장까지 ms | 경험 분석 ms | 확인한 기술 |
|---|---:|---:|---:|---:|---|
| 독서 기록 API | 102 | 10 | 208 | 5,365 | FastAPI |
| 매출 분석 | 84 | 10 | 223 | 1,409 | pandas |
| 주차 안내 | 151 | 11 | 232 | 1,870 | React만 개인, FastAPI는 팀 |

파일 열람과 사람이 내용을 정리하는 시간은 미측정이다. [이전 흐름](../evidence/part3-plus/user_flow_before.svg)과 이전 Part 3 증빙은 분리했다.
