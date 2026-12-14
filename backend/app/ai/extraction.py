from typing import Protocol

from ..schemas.models import Project, parse_output
from ..services.evidence_validator import validate_evidence


class Provider(Protocol):
    def request(self, task: str, data: dict, structured: bool = True) -> str: ...


def extraction_input(project: Project):
    if project.access != "allowed":
        raise PermissionError("access")
    return {"role": project.role, "excerpt": project.excerpt}


def extract_experiences(provider: Provider, project: Project):
    raw = provider.request("Extraction", extraction_input(project))
    return validate_evidence(project, parse_output("Extraction", raw))
