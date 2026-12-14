"""Part 1 wire 계약은 원본 JSON Schema로 검사하고 내부 객체는 엄격하게 유지한다."""
import json
from pathlib import Path
from typing import Annotated, Literal

from jsonschema import Draft202012Validator
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

ROOT = Path(__file__).resolve().parents[3]
CONTRACTS = ROOT / "docs/contracts"
SCHEMAS = {n: json.loads((CONTRACTS / f"{n}.schema.json").read_text("utf-8"))
           for n in ("Extraction", "Proposal", "case")}
VALIDATORS = {k: Draft202012Validator(v) for k, v in SCHEMAS.items()}
Category = Literal["Language", "Frontend", "Backend", "AI_ML", "Database",
                   "DevOps", "Engineering", "Other"]
Text = Annotated[str, StringConstraints(pattern=r"\S")]
Id = Annotated[Text, Field(max_length=40)]
Minutes = Annotated[int, Field(ge=1, le=10080)]


class Strict(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", frozen=True)


class Project(Strict):
    owner: Id
    id: Id
    revision: int = Field(default=1, ge=1)
    title: Text = Field(max_length=80)
    role: Text = Field(default="미기재", max_length=120)
    excerpt: Text = Field(max_length=4000)
    access: Literal["allowed", "unknown", "blocked"]

    @field_validator("excerpt", mode="before")
    @classmethod
    def normalize(cls, v):
        return v.replace("\r\n", "\n").replace("\r", "\n") if isinstance(v, str) else v

    @property
    def scope(self):
        return self.owner, self.id, self.revision


class Goal(Strict):
    target: Text = Field(max_length=60)
    budget_min: Minutes
    buffer_pct: int = Field(default=25, ge=0, le=50)


class Claim(Strict):
    skill: Text = Field(max_length=60)
    category: Category
    actor: Literal["self", "team", "other", "unknown"]
    kind: Literal["mention", "study", "practice", "apply", "solve", "verify",
                  "improve", "planned", "negated", "conflict"]
    action: Text = Field(max_length=200)
    quote: Text = Field(max_length=300)
    question: Text | None = Field(max_length=180)


class Extraction(Strict):
    claims: list[Claim] = Field(max_length=20)


class Activity(Strict):
    title: Text = Field(max_length=100)
    base_min: Minutes
    cost: Literal["free", "paid", "unknown"]
    requirements: list[Text] = Field(max_length=4)
    steps: list[Text] = Field(min_length=1, max_length=5)
    test: Text = Field(max_length=240)
    proofs: list[Text] = Field(min_length=1, max_length=4)
    risk: Text = Field(max_length=180)
    reason: Text = Field(max_length=240)
    record_ids: list[Id] = Field(min_length=1, max_length=6)

    @field_validator("record_ids", "proofs")
    @classmethod
    def unique(cls, values):
        if len({v.strip().casefold() for v in values}) != len(values):
            raise ValueError("중복 항목")
        return values


class Proposal(Strict):
    activities: list[Activity] = Field(max_length=3)
    hold_reason: Text | None = Field(max_length=200)


def parse_output(name, raw):
    data = json.loads(raw)
    VALIDATORS[name].validate(data)
    return {"Extraction": Extraction, "Proposal": Proposal}[name].model_validate(data)
