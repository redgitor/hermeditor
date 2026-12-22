"""Быстрый линтер hermeditor (без сети и зависимостей): node --check, запрещённые конструкции,
порядок <script> в index.html, сверка версий. Запуск: python3 tools/lint.py"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "plugin"
JS_FILES = ["strings.js", "png.js", "index.js"]

problems = []


def check_syntax() -> None:
    for name in JS_FILES:
        f = SRC / name
        if not f.exists():
            problems.append(f"нет файла plugin/{name}")
            continue
        r = subprocess.run(["node", "--check", str(f)], capture_output=True, text=True)
        if r.returncode != 0:
            problems.append(f"node --check plugin/{name}: {(r.stderr or '').strip().splitlines()[:2]}")


def check_forbidden() -> None:
    bad = [
        (r"\bconsole\.(log|debug|info|warn|error)\s*\(", "console.* в коде (журнал — через logLine)"),
        (r"\bdebugger\b", "debugger"),
        (r"\beval\s*\(", "eval("),
        (r"new\s+Function\s*\(", "new Function"),
        (r"\bdocument\.write\s*\(", "document.write"),
    ]
    for name in JS_FILES:
        f = SRC / name
        if not f.exists():
            continue
        for ln, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            for pat, why in bad:
                if re.search(pat, line):
                    problems.append(f"plugin/{name}:{ln}: {why}")


def check_scripts() -> None:
    html = (SRC / "index.html").read_text(encoding="utf-8")
    order = [m.group(1) for m in re.finditer(r'<script src="([^"]+)"', html)]
    want = ["strings.js", "png.js", "index.js"]
    if order != want:
        problems.append(f"порядок <script> в index.html: {order}, ожидалось {want}")


def check_versions() -> None:
    sys.path.insert(0, str(ROOT / "tools"))
    try:
        import release  # noqa: E402
    except Exception as e:  # pragma: no cover
        problems.append(f"не импортируется tools/release.py: {e}")
        return
    version = json.loads((SRC / "manifest.json").read_text(encoding="utf-8"))["version"]
    for p in release.check_versions(version):
        problems.append(p)


def _js_decode(t: str) -> str:
    out = []
    i = 0
    while i < len(t):
        c = t[i]
        if c == "\\" and i + 1 < len(t):
            n = t[i + 1]
            out.append({"n": "\n", "t": "\t", "\\": "\\", "'": "'"}.get(n, n))
            i += 2
            continue
        out.append(c)
        i += 1
    return "".join(out)


def check_i18n() -> None:
    """Все русские строки интерфейса должны иметь перевод в HERMEDITOR_STRINGS.en (по умолчанию — английский)."""
    import html as _html
    js = (SRC / "index.js").read_text(encoding="utf-8")
    html = (SRC / "index.html").read_text(encoding="utf-8")
    strings = (SRC / "strings.js").read_text(encoding="utf-8")
    cyr = re.compile(r"[А-Яа-яЁё]")
    keys = set()
    for m in re.finditer(r"T\('((?:[^'\\]|\\.)*)'\)", js):
        keys.add(_js_decode(m.group(1)))
    for m in re.finditer(r">([^<>]*[А-Яа-яЁё][^<>]*)<", html):
        k = _html.unescape(m.group(1)).strip()
        if k:
            keys.add(k)
    for m in re.finditer(r'(placeholder|title)="([^"]*)"', html):
        k = _html.unescape(m.group(2))
        if cyr.search(k):
            keys.add(k)
    m = re.search(r"var HERMEDITOR_STRINGS = (\{.*?\});\nvar I18N_LANG = '([a-z]+)';", strings, re.S)
    if not m:
        problems.append("strings.js: не найден HERMEDITOR_STRINGS / I18N_LANG")
        return
    data = json.loads(m.group(1))
    if m.group(2) != "en":
        problems.append(f"strings.js: язык по умолчанию {m.group(2)!r}, ожидался 'en'")
    en = data.get("en") or {}
    miss = sorted(k for k in keys if cyr.search(k) and not (isinstance(en.get(k), str) and en.get(k).strip()))
    if miss:
        problems.append(f"i18n: нет английского перевода для {len(miss)} строк: {miss[:5]}")
    empty = [k for k, v in en.items() if not isinstance(v, str) or not v.strip()]
    if empty:
        problems.append(f"i18n: пустые переводы: {empty[:5]}")


def main() -> int:
    check_syntax()
    check_forbidden()
    check_scripts()
    check_versions()
    check_i18n()
    if problems:
        print("ЛИНТЕР: проблемы:")
        for p in problems:
            print("  -", p)
        return 1
    print("ЛИНТЕР: чисто (" + ", ".join(JS_FILES) + ")")
    return 0


if __name__ == "__main__":
    sys.exit(main())
