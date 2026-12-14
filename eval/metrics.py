"""형식과 의미의 분모를 분리한다. 의미 지지 여부와 루브릭은 사람 검토 전 null."""
from collections import Counter
from math import ceil
from statistics import median

from backend.app.services.evidence_validator import PERSONAL, canonical


def ratio(n, d):
    return round(n / d, 4) if d else None


def key(c):
    return canonical(c["skill"])[0].casefold()


def personal(c):
    return c["actor"] == "self" and c["kind"] in PERSONAL


def extraction_metrics(samples):
    counts = Counter()
    actual, predicted, matched = Counter(), Counter(), Counter()
    for gold, output, excerpt in samples:
        if output is None:
            # 자유문은 사람 전사 전까지 의미 비교에서 제외한다.
            continue
        g, p = set(map(key,gold)), set(map(key,output))
        counts.update(tp=len(g&p), fp=len(p-g), fn=len(g-p), gold=len(gold), output=len(output),
                      personal_gold=sum(map(personal,gold)))
        actual.update(c["kind"] for c in gold)
        predicted.update(c["kind"] for c in output)
        remaining = gold.copy()
        for c in output:
            counts["quotes"] += c["quote"] in excerpt
            counts["personal"] += personal(c)
            candidates = [r for r in remaining if key(c) == key(r)
                          and c["quote"] in excerpt and (c["quote"] in r["quote"] or r["quote"] in c["quote"])]
            if len(candidates) != 1:
                counts["ambiguous_or_unmatched"] += 1
                continue
            r = candidates[0]
            remaining.remove(r)
            counts["actor"] += c["actor"] == r["actor"]
            if c["kind"] == r["kind"]:
                counts["kind"] += 1
                matched[c["kind"]] += 1
            counts["personal_match"] += personal(c) and personal(r)
    t, fp, fn = counts["tp"], counts["fp"], counts["fn"]
    macro = [2 * matched[k] / (actual[k]+predicted[k]) for k in actual]
    return dict(counts=dict(counts), precision=ratio(t,t+fp), recall=ratio(t,t+fn),
                f1=ratio(2*t,2*t+fp+fn), actor=ratio(counts["actor"],counts["gold"]),
                kind=ratio(counts["kind"],counts["gold"]), macro_kind_f1=ratio(sum(macro),len(macro)),
                quote=ratio(counts["quotes"],counts["output"]),
                personal_recall=ratio(counts["personal_match"],counts["personal_gold"]),
                personal_mismatch_proxy=ratio(counts["personal"]-counts["personal_match"],counts["personal"]),
                semantic_support=None, unsupported_personal=None)


def stats(rows):
    attempts = [r for r in rows if r["called"]]
    times = sorted(r["ms"] for r in attempts if not r["error"])
    return dict(calls=len(attempts), errors=sum(bool(r["error"]) for r in attempts),
                error_rate=ratio(sum(bool(r["error"]) for r in attempts),len(attempts)),
                schema_rate=ratio(sum(r["raw_valid"] for r in attempts),len(attempts)),
                p50_ms=median(times) if times else None, p95_ms=times[ceil(.95*len(times))-1] if times else None,
                **{k:sum(r[k] for r in attempts) if attempts and all(r.get(k) is not None for r in attempts)
                   else None for k in ("input_tokens","output_tokens","cost_usd")})


def rubric(scores, fabricated=False):
    """목표·프로젝트·실행·구체성·증빙 순서로 사람이 입력한 점수만 집계한다."""
    if len(scores) != 5 or any(type(v) is not int or v not in range(3) for v in scores):
        raise ValueError("항목마다 0~2점 필요")
    return sum(scores), sum(scores) >= 8 and all(v == 2 for v in scores[:3]) and not fabricated
