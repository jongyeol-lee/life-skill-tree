"""자동 정리용 제안과 브라우저에 전달할 검증된 초안."""
from typing import Annotated

from pydantic import Field

from .models import Category, Strict

Line = Annotated[int, Field(ge=0)]


class Outline(Strict):
    title: Line
    purpose: Line
    problem: Line
    features: list[str] = Field(max_length=6)
    experience: list[Line] = Field(max_length=6)
    ai: Line
    database: Line
    deployment: Line


class Technology(Strict):
    name: str
    category: Category
    line: int
    basis: str


class Draft(Strict):
    title: str
    description: str
    features: str
    structure: str
    tests: str
    technologies: list[Technology]
    candidates: list[int]
    facts: dict[str, list[int]]
    refs: list[list[int | str]]
    excluded: dict[str, int]
    partial: list[str]
    warnings: list[str]
    input_tokens: int | None
    output_tokens: int | None
