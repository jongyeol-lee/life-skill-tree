import json

from ...services.evidence_validator import INSTRUCTION, TOKEN, actors, canonical, kind, sentences


def extract(data):
    claims = []
    for s in sentences(data["excerpt"]):
        if INSTRUCTION.search(s):
            continue
        who = actors(s)
        actor = next(iter(who)) if len(who) == 1 else "unknown"
        for word in dict.fromkeys(TOKEN.findall(s)):
            if word.upper() in {"API", "README", "AI", "HTTP", "UI", "URL"}:
                continue
            if len(s) > 300 or len(word) > 60:
                raise ValueError("인용 또는 기술명 길이 초과")
            label = kind(s)
            if label == "solve" and "사용" in s and not any(w in s for w in ("오류", "해결", "버그")):
                label = "apply"
            claims.append(dict(skill=word, category=canonical(word)[1], actor=actor,
                               kind=label, action=s[:200], quote=s,
                               question="담당한 행동은 무엇인가요?" if actor == "unknown" else None))
    return {"claims": claims}


def propose(data):
    if not data["record_ids"]:
        return {"activities": [], "hold_reason": "본인이 수행한 경험 확인 필요"}
    goal = data["target"]
    project = data.get("title", "연습 예제")
    evidence = data.get("records", [{}])[0].get("quote", "기본 기능")
    if "CSS" in goal.upper():
        cases = [("좁은 화면", "요소 겹침과 잘림이 없는지"), ("큰 글꼴", "줄바꿈과 순서가 유지되는지")]
    elif "조회" in evidence and ("테스트" in goal or "pytest" in goal.lower()):
        cases = [("빈 목록", "빈 응답이 명세와 일치하는지"), ("검색 조건", "필터 대상만 남는지")]
    elif "날짜" in goal:
        cases = [("윤년 경계", "유효 날짜가 보존되는지"), ("잘못된 날짜", "오류를 구별하는지")]
    elif "테스트" in goal or "test" in goal.lower():
        cases = [("경계 입력", "기대값과 일치하는지"), ("예외 입력", "실패 처리가 재현되는지")]
    else:
        cases = [("최소 예제", "목표 동작이 재현되는지"), ("조건 변경", "변경 전후 차이가 예상과 맞는지")]
    activities = []
    for minutes, (case, expected) in zip((60, 120), cases):
        activities.append(dict(
            title=f"{goal} · {case} 검사", base_min=minutes, cost="free",
            requirements=["실행 환경", "기존 작업 및 중복 확인"],
            steps=[f"{project}에서 {case} 적용 가능성과 기존 검사를 확인", "기대 동작을 먼저 기록",
                   f"{goal}로 {case} 재현 후 입력을 바꿔 재검사"],
            test=f"{case}에서 {expected} 기대값과 관측값을 대조",
            proofs=[f"{case} 변경 위치와 기대·실제 결과 비교 로그"],
            risk="기존 기능이 없으면 범위를 다시 정해야 함",
            reason=f"{project}의 ‘{evidence[:85]}’ 기록과 연결해 {case}에서 목표를 확인",
            record_ids=data["record_ids"][:1]))
    return {"activities": activities, "hold_reason": None}


class Mock:
    model = "rules-mock-v1"

    def __init__(self):
        self.calls = []

    def request(self, task, data, structured=True):
        self.calls.append((task, structured))
        self.usage = {"cost_usd": 0}
        result = (extract if task == "Extraction" else propose)(data)
        if not structured:
            return "\n".join(f"{c['skill']} ({c['actor']}, {c['kind']}) — {c['quote']}"
                             for c in result["claims"])
        return json.dumps(result, ensure_ascii=False)
