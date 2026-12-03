"""수리 기록 화면 비밀번호.

- 처음에는 기본 비밀번호(1234)이고, 화면에서 바꾸면 해시(PBKDF2)로 서버의 data 폴더에만 저장한다(Git에 올라가지 않음).
- 기본값 1234는 공개 저장소 코드에 적혀 있어 누구나 알 수 있다. 배포 직후 바꾸는 것을 전제로 하며, 기본 상태일 때 화면이 변경을 요구한다.
- 서버 환경변수 REPAIR_LOG_TOKEN(16자 이상)이 있으면 그 값도 계속 통과한다(기존 방식 유지).
- 시도 횟수 제한은 app.py의 `_require_repair_token`이 맡는다(IP당 1시간 10회 실패).
"""
import hashlib
import hmac
import json
import os
import secrets
from pathlib import Path

DEFAULT_PASSWORD = "1234"
MIN_LENGTH = 4
MAX_LENGTH = 64
_ITERATIONS = 200_000


def _path() -> Path:
    return Path(os.environ.get("REPAIR_PASSWORD_PATH", Path(__file__).resolve().parent / "data" / "repair-password.json"))


def _hash(password: str, salt: bytes) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, _ITERATIONS).hex()


def _stored():
    try:
        data = json.loads(_path().read_text(encoding="utf-8"))
        return bytes.fromhex(data["salt"]), data["hash"]
    except (OSError, ValueError, KeyError, TypeError):
        return None


def is_default() -> bool:
    """아직 한 번도 바꾸지 않았으면 True."""
    return _stored() is None


def verify(given: str) -> bool:
    given = given or ""
    env = os.environ.get("REPAIR_LOG_TOKEN", "")
    if len(env) >= 16 and hmac.compare_digest(given.encode("utf-8"), env.encode("utf-8")):
        return True
    stored = _stored()
    if stored is None:
        return hmac.compare_digest(given.encode("utf-8"), DEFAULT_PASSWORD.encode("utf-8"))
    salt, expected = stored
    return hmac.compare_digest(_hash(given, salt), expected)


def change(new_password: str) -> None:
    """새 비밀번호를 저장한다. 길이 조건에 어긋나면 ValueError."""
    if not isinstance(new_password, str) or not (MIN_LENGTH <= len(new_password) <= MAX_LENGTH):
        raise ValueError(f"비밀번호는 {MIN_LENGTH}~{MAX_LENGTH}자로 정해 주세요.")
    if new_password == DEFAULT_PASSWORD:
        raise ValueError("기본 비밀번호와 다른 비밀번호로 정해 주세요.")
    salt = secrets.token_bytes(16)
    path = _path()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps({"salt": salt.hex(), "hash": _hash(new_password, salt)}), encoding="utf-8")
    os.chmod(tmp, 0o600)
    tmp.replace(path)
