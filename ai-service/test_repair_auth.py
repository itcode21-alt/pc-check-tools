"""수리 기록 비밀번호: 기본값·변경·기존 토큰 호환."""
import os
import tempfile

import repair_auth as A


def _isolated(fn):
    def run():
        with tempfile.TemporaryDirectory() as tmp:
            os.environ["REPAIR_PASSWORD_PATH"] = os.path.join(tmp, "pw.json")
            os.environ.pop("REPAIR_LOG_TOKEN", None)
            fn(tmp)
    run.__name__ = fn.__name__
    return run


@_isolated
def test_default_password_until_changed(tmp):
    assert A.is_default() and A.verify("1234") and not A.verify("0000") and not A.verify("")


@_isolated
def test_change_replaces_default_and_stores_only_a_hash(tmp):
    A.change("새비번-5678")
    assert not A.is_default() and A.verify("새비번-5678") and not A.verify("1234")
    raw = open(os.path.join(tmp, "pw.json"), encoding="utf-8").read()
    assert "새비번" not in raw and oct(os.stat(os.path.join(tmp, "pw.json")).st_mode & 0o777) == "0o600"


@_isolated
def test_rejects_weak_or_default_new_password(tmp):
    for bad in ("123", "1234", "x" * 65, "", None):
        try:
            A.change(bad)
            raise AssertionError("거부되지 않음: %r" % (bad,))
        except ValueError:
            pass
    assert A.is_default()


@_isolated
def test_env_token_still_works_and_short_env_is_ignored(tmp):
    os.environ["REPAIR_LOG_TOKEN"] = "x" * 20
    try:
        assert A.verify("x" * 20) and A.verify("1234")
        os.environ["REPAIR_LOG_TOKEN"] = "short"
        assert not A.verify("short")
    finally:
        os.environ.pop("REPAIR_LOG_TOKEN", None)


if __name__ == "__main__":
    import traceback
    fails = 0
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            try:
                fn(); print("ok  ", name)
            except Exception:
                fails += 1; print("FAIL", name); traceback.print_exc()
    raise SystemExit(1 if fails else 0)
