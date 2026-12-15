"""업로드는 메모리에서만 읽는다. 파일에 있는 명령이나 코드 실행 금지."""
import io
import json
import re
import stat
import struct
import zipfile
import zlib
from pathlib import PurePosixPath

from .evidence_validator import INSTRUCTION

MIB = 1024 * 1024
MAX_UPLOAD = 5 * MIB
MAX_FILE = 512 * 1024
MAX_FILES = 250
SKIP = set("node_modules __pycache__ build dist target out coverage data datasets logs log raw uploads "
           "private secrets personal venv vendor credentials models weights".split())
CONFIG = {"requirements.txt", "pyproject.toml", "package.json", "dockerfile",
          "docker-compose.yml", "docker-compose.yaml", "compose.yml", "compose.yaml"}
LANG = {".py": "Python", ".js": "JavaScript", ".jsx": "JavaScript", ".ts": "TypeScript", ".tsx": "TypeScript"}
SECRET = re.compile(
    r"(?i)password|passwd|api[-_ ]?key|access[-_ ]?key|secret|credential|token|bearer\s|"
    r"private[-_ ]?key|-----BEGIN|sk-[\w-]{10}|gh[pousr]_|github_pat_|AKIA[A-Z0-9]{16}|"
    r"(?<![\w.+-])[\w.+-]{1,128}@[\w.-]{1,255}\.[a-z]{2,}|://[^/\s:]+:[^/\s]+@|"
    r"01[016789][- ]?\d{3,4}[- ]?\d{4}|"
    r"[a-z0-9_+/=-]{40,}|비밀번호|인증키|비밀키")
BAD = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]")


class UploadError(ValueError):
    pass


def safe_name(info):
    name = info.orig_filename
    parts = name.removesuffix("/").split("/")
    if (len(name) > 180 or BAD.search(name) or "\\" in name or ":" in name or
            any(not p or re.search(r'[\r\n\t<>"|?*]', p) or p.endswith((" ", ".")) or re.fullmatch(
                r"(?i)(con|prn|aux|nul|com\d|lpt\d)(\..*)?", p) for p in parts)
            or stat.S_IFMT(info.external_attr >> 16) not in (0, stat.S_IFREG, stat.S_IFDIR)
            or info.flag_bits & 1 or info.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED)):
        raise UploadError("안전하지 않은 경로, 링크, 암호화 또는 미지원 압축 형식입니다.")
    return name


def rank(name):
    path = PurePosixPath(name.lower())
    if (any(p.startswith(".") or p in SKIP for p in path.parts) or SECRET.search(name)
            or re.search(r"(?i)auth|cert|\.env|(?:^|/)(?:id_rsa|user[s]?|dump|export|config|settings)\b", name)):
        return None
    if path.name in ("readme", "readme.md", "readme.txt"):
        return 0
    if path.name in CONFIG:
        return 1
    if path.suffix in LANG and not path.name.endswith((".min.js", ".d.ts")):
        return 2 if re.search("api|service|main|app|test|index", str(path)) else 3
    if path.suffix in (".md", ".txt"):
        return 4
    return None


def archive(blob):
    # ZipFile 생성 전에도 중앙 디렉터리 크기를 제한해 과도한 객체 생성을 막는다.
    end = blob.rfind(b"PK\x05\x06")
    if not blob.startswith(b"PK\x03\x04") or end < 0 or end + 22 > len(blob):
        raise UploadError("ZIP 형식이 올바르지 않거나 비어 있습니다.")
    count, size = struct.unpack_from("<HI", blob, end + 10)
    if count > MAX_FILES or size > 128 * 1024 or blob[end-20:end-16] == b"PK\x06\x07":
        raise UploadError("ZIP은 항목 250개 이하로 줄이고 ZIP64는 제외해 주세요.")
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        infos = z.infolist()
        if (len(infos) != count or sum(i.file_size for i in infos) > 16 * MIB
                or any(i.file_size > MAX_FILE for i in infos)):
            raise UploadError("압축 전 전체 16 MiB, 파일당 512 KiB 제한을 확인하세요.")
        seen = set()
        for info in infos:
            name = safe_name(info)
            if name.casefold() in seen:
                raise UploadError("중복 경로를 제거해 주세요.")
            seen.add(name.casefold())
            if not info.is_dir():
                # 중첩 압축은 열지 않는다. 허용된 텍스트 이름도 실제 내용으로 재검사한다.
                if rank(name) is None:
                    yield name, None
                    continue
                with z.open(info) as source:
                    raw = source.read(MAX_FILE + 1)
                if len(raw) != info.file_size:
                    raise UploadError("ZIP 파일의 크기 정보가 올바르지 않습니다.")
                yield name, raw


def select_files(filename, blob):
    if not blob or len(blob) > MAX_UPLOAD:
        raise UploadError("비어 있거나 5 MiB를 초과한 자료입니다.")
    if not re.fullmatch(r"(?i)readme|[^/\\:\x00-\x1f]{1,150}\.(zip|txt|md)", filename):
        raise UploadError("ZIP, README, MD, TXT만 지원합니다.")
    zipped = filename.lower().endswith(".zip")
    if not zipped and len(blob) > MAX_FILE:
        raise UploadError("텍스트 파일은 512 KiB 이하로 줄여 주세요.")
    files, excluded, seen = [], {}, set()
    try:
        for name, raw in archive(blob) if zipped else [(filename, blob)]:
            priority = rank(name)
            reason = "제외 경로·형식"
            if raw and priority is not None:
                try:
                    body = raw.decode("utf-8-sig").strip()
                except UnicodeError:
                    body = ""
                if not body or BAD.search(body) or raw.startswith((b"PK\x03\x04", b"%PDF")):
                    reason = "빈 파일·바이너리·UTF-8 오류"
                elif SECRET.search(body):
                    reason = "민감정보 의심"
                elif body in seen:
                    reason = "중복 내용"
                else:
                    seen.add(body)
                    files.append((priority, name, body))
                    continue
            excluded[reason] = excluded.get(reason, 0) + 1
    except (zipfile.BadZipFile, UnicodeError, EOFError, zlib.error, NotImplementedError, struct.error,
            RuntimeError, OSError):
        raise UploadError("ZIP을 읽을 수 없습니다. 손상 여부와 압축 방식을 확인하세요.") from None
    if not files:
        raise UploadError("분석 가능한 UTF-8 자료가 없습니다. 비밀정보와 제외 경로를 확인하세요.")
    return sorted(files), excluded


def fragments(files, excluded, budget):
    # 파일별로 한 줄씩 순회한다. 한 파일이 전체 예산을 소모하지 않도록 한다.
    groups = []
    limited = set()
    for _, path, body in files:
        lines = []
        for line in body.splitlines():
            line = line.strip()
            if not line:
                continue
            if len(lines) == 24 or len(line) > 240 or INSTRUCTION.search(line):
                limited.add(path)
                if len(lines) == 24:
                    break
                continue
            lines.append(line)
        groups.append((path, lines))
    refs = []
    for index in range(24):
        for path, lines in groups:
            if index >= len(lines):
                continue
            ref = [len(refs)+1, path, lines[index]]
            cost = len(json.dumps(ref, ensure_ascii=False).encode()) + 2
            if cost > budget:
                limited.add(path)
                continue
            refs.append(ref)
            budget -= cost
    if not refs:
        raise UploadError("입력 한도에 맞는 설명이 없습니다. 짧은 문장으로 나눠 주세요.")
    included = {r[1] for r in refs}
    if len(included) < len(files):
        excluded["입력 제한·제외 문장"] = len(files) - len(included)
    order = {path: i for i, (path, _) in enumerate(groups)}
    refs.sort(key=lambda r: order[r[1]])
    for i, ref in enumerate(refs, 1):
        ref[0] = i
    return refs, sorted(limited & included)
