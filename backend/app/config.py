import os
from decimal import Decimal

from dotenv import dotenv_values

from .schemas.models import ROOT

LOCAL_MODEL = os.getenv("AI_MODEL") or "qwen3.5:4b"


def settings():
    # 명시적으로 실제 공급자를 선택했을 때만 로컬 설정을 읽는다.
    local = dotenv_values(ROOT / ".env", interpolate=False)
    def get(key, default=""):
        return os.getenv(key, local.get(key) or default)
    return dict(model=get("AI_MODEL"), key=get("OPENAI_API_KEY"),
                allow=get("ALLOW_EXTERNAL") == "true", limit=Decimal(get("MAX_COST_USD", "0")))
