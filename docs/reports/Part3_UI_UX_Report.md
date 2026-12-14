# Part 3 · 화면 설계와 캡처

Part 1의 관리형 시안에서 캐릭터와 기술 관계가 눈에 띄지 않는 문제를 개선했다. A안의 캐릭터 중심 표현은 상태 파악에, B안의 문서형 구성은 긴 원문과 증빙 검토에 유리하다. C안을 선택해 성장 홈과 트리에는 별빛 배경과 직접 그린 SVG를, 검토와 비교에는 밝은 문서형 패널을 적용했다.

- [시작](../screenshots/part3/01-start.png) · [모바일](../screenshots/part3/01-mobile.png) · [성장 홈](../screenshots/part3/12-home.png). 새싹 개발자는 프로젝트가 생기면 노트북, 활동 중에는 별, 완료 후에는 꽃을 표시한다. 숫자는 기록 건수다.
- [프로젝트](../screenshots/part3/02-project.png) · [본인 경험](../screenshots/part3/03-analysis.png) · [팀 경험 구분](../screenshots/part3/14-team.png). AI 원본, 인용, 주체, 유형, 보류 사유와 검토 동작을 묶었다.
- [초기 트리](../screenshots/part3/04-tree.png) · [기술 스택](../screenshots/part3/15-skills.png) · [결과 반영](../screenshots/part3/11-after.png) · [모바일 트리](../screenshots/part3/11-mobile.png). 루트에서 분야, 기술 버튼, 프로젝트 상세로 탐색한다. 분야 필터와 키보드 선택을 지원한다. 선은 분류를 나타낸다. 선행 관계를 추정하지 않는다.
- [목표](../screenshots/part3/05-goal.png) · [추천](../screenshots/part3/06-suggestions.png) · [시간 부족](../screenshots/part3/07-hold.png) · [전후 미리보기와 비교](../screenshots/part3/08-compare.png). 시뮬레이션은 현재 기술과 완료 시 목표·증빙을 나란히 보여 준다.
- [증빙 입력](../screenshots/part3/09-proof.png) · [완료 이력](../screenshots/part3/10-history.png) · [HTTP 모의 장애](../screenshots/part3/13-error-http-mock.png) · [접근 보류](../screenshots/part3/16-access.png).

18장은 합성 입력을 실제 Chrome에서 실행한 세 번째 검증의 캡처다. 오류 화면은 모델 전송 단계만 HTTP 모의로 실패시켰다. 증빙은 합성 입력이다. 이후 검증에서 미리보기 이동, 파비콘과 테스트 범위를 개선했다.

[styles.css](../../frontend/src/styles.css)의 남색 배경과 민트 강조, 보라색 주 버튼, 분야별 표식과 상태 문구를 사용한다. 960px에서 내비게이션을 나누고 850px에서 상세 영역을 아래로, 680px부터 폼과 노드를 한 열로 표시한다. 1440×960과 390×844 브라우저 뷰포트를 사용했다. 실제 휴대전화와 스크린리더 전수 검증은 남았다. 계층이 단순해 SVG·CSS와 기본 버튼으로 구현했다. React Flow는 대형 그래프의 이동·확대에는 유리하나 현재 범위에는 추가하지 않았다. 장기적으로 기록이 많아질 때 필터와 페이지 분할을 우선 검토한다.
