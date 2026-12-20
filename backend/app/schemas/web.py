"""원본 v0.1.0 입력의 웹 확장. 소유자와 기록 상태는 서버만 결정한다."""
from typing import Annotated, Literal

from pydantic import Field

from .models import Activity, Category, Claim, Goal, Id, Minutes, Strict, Text
from ..services.growth_simulator import Check
from ..services.result_validator import Submit


class ProjectInput(Strict):
    title: Text = Field(max_length=80)
    role: Text = Field(default="미기재", max_length=120)
    excerpt: Text = Field(max_length=4000)
    access: Literal["allowed", "unknown", "blocked"]
    team: bool = False
    description: str = Field(default="", max_length=300)
    stack: str = Field(default="", max_length=200)
    features: str = Field(default="", max_length=300)
    structure: str = Field(default="", max_length=300)
    tests: str = Field(default="", max_length=300)
    # 선택 메타데이터는 프로젝트 JSON에만 두며 개인 역량 판정에 쓰지 않는다.
    domains: dict[Annotated[Text, Field(max_length=60)], Category] = Field(default_factory=dict, max_length=24)
    reviewed_fields: list[Literal["title", "description", "features", "stack", "tests", "structure", "domains"]] | None = Field(default=None, max_length=7)


class Edit(ProjectInput):
    revision: int = Field(ge=1)


class Generate(Strict):
    goal_id: Id
    focus_record_id: Id | None = None
    provider: Literal["local"]
    consent: bool


class Analyze(Strict):
    revision: int = Field(ge=1)
    provider: Literal["local", "manual"]
    consent: bool
    manual: list[Claim] = Field(default_factory=list, max_length=20)


class Review(Strict):
    revision: int = Field(ge=1)
    claim: Claim
    decision: Literal["confirm", "reject"]


class GoalInput(Goal):
    project_id: Id
    context: str = Field(default="", max_length=800)


class Choice(Check):
    plan_id: Id
    version: int = Field(ge=1)


class Compare(Strict):
    budget_min: Minutes
    buffer_pct: int = Field(ge=0, le=50)
    goal_id: Id
    checks: list[Choice] = Field(max_length=3)


class Select(Strict):
    version: int = Field(ge=1)
    snapshot: Id


class ProjectView(Edit):
    id: Id


class Entry(Strict):
    id: Id
    project_id: Id
    revision: int
    original: Claim
    claim: Claim
    source: Literal["manual", "model", "result"]
    status: Literal["pending", "confirmed", "rejected"]
    start_cp: int | None
    flags: list[str]
    personal: bool
    evidence_ids: list[Id]


class GoalView(GoalInput):
    id: Id
    hold_reason: str | None
    snapshot: Id | None
    checks: list[Choice]
    stale: bool


class PlanView(Strict):
    id: Id
    goal_id: Id
    status: Literal["draft", "active", "recorded", "stale"]
    activity: Activity
    version: int


class HistoryItem(Strict):
    plan_id: Id
    project_id: Id
    target: str
    created_at: str
    submission: Submit
    record_id: Id


class Skill(Strict):
    label: str
    category: Category
    record_ids: list[Id]


class Call(Strict):
    task: Literal["Extraction", "Proposal", "Import"]
    elapsed_ms: int
    success: bool


class Workspace(Strict):
    projects: list[ProjectView]
    records: list[Entry]
    goals: list[GoalView]
    plans: list[PlanView]
    skills: list[Skill]
    history: list[HistoryItem]
    calls: list[Call]


class PlanList(Strict):
    goal: GoalView | None
    plans: list[PlanView]
    hold_reason: str | None


class Option(Strict):
    plan_id: Id
    total_min: int
    reasons: list[Literal["access", "time", "cost", "prerequisite", "duplicate", "stale", "unconfirmed"]]


class Comparison(Strict):
    options: list[Option]
    snapshot: Id
    recommended_id: Id | None


class Receipt(Strict):
    result_id: Id
    new_record_id: Id
    status: Literal["recorded"]
    missing: list[str]
    version: int
