"""Собрать релиз AI Action Panel.

Делает releases/v<ver>/:
  manifest.json, index.html, styles.css, index.js  — снимок исходников версии
  hermeditor-<ver>.ccx                              — пакет для ZXP UXP Installer
  hermeditor-<ver>.7z                               — архив (плагин + ccx + README/CHANGELOG + LICENSE)
  README.md, CHANGELOG.md                           — копии доков для комплекта

Старые релизы не трогает: каждая версия остаётся в releases/v<ver>/.
Ошибки: если файл версии уже существует — перезаписывает (выход 0).
"""
import json
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent  # корень проекта (работает и локально, и в CI)
SRC = ROOT / "plugin"
FILES = ["manifest.json", "index.html", "styles.css", "index.js"]
FILES += [p for p in ["strings.js", "png.js"] if (SRC / p).exists()]
FILES += sorted(p.relative_to(SRC).as_posix() for p in (SRC / "assets").rglob("*.png"))
DOCS = ["README.md", "README.ru.md", "CHANGELOG.md", "CHANGELOG.ru.md", "LICENSE"]
SEVENZ = Path(r"C:/Program Files/7-Zip/7z.exe")


def check_versions(version: str) -> list:
    """Сверяет версию во всех местах, где она продублирована. Возвращает список проблем."""
    import re as _re
    problems = []
    js = (SRC / "index.js").read_text(encoding="utf-8")
    m = _re.search(r"const VERSION = '([^']+)'", js)
    if not m or m.group(1) != version:
        problems.append(f"plugin/index.js: VERSION = {m.group(1) if m else '?'} (в манифесте {version})")
    readmes = [
        ("README.md", r"Version in this bundle — \*\*([0-9.]+)\*\*", "README.md: нет строки «Version in this bundle — **x.y.z**»"),
        ("README.ru.md", r"Версия в этом комплекте — \*\*([0-9.]+)\*\*", "README.ru.md: нет строки «Версия в этом комплекте — **x.y.z**»"),
    ]
    for name, pat, msg in readmes:
        f = ROOT / name
        if not f.exists():
            if name == "README.md":
                problems.append("нет README.md")
            continue
        m = _re.search(pat, f.read_text(encoding="utf-8"))
        if not m:
            problems.append(msg)
        elif m.group(1) != version:
            problems.append(f"{name}: версия {m.group(1)} (в манифесте {version})")
    changelog = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    m = _re.search(r"(?m)^## ([0-9.]+) — ", changelog)
    if not m:
        problems.append("CHANGELOG.md: не найден заголовок версии «## x.y.z — дата»")
    elif m.group(1) != version:
        problems.append(f"CHANGELOG.md: верхний раздел {m.group(1)} (в манифесте {version})")
    return problems


def main() -> int:
    version = json.loads((SRC / "manifest.json").read_text(encoding="utf-8"))["version"]
    problems = check_versions(version)
    if problems:
        print("ОШИБКА: версия в файлах разъехалась:")
        for x in problems:
            print("  -", x)
        return 1
    out = ROOT / "releases" / f"v{version}"
    out.mkdir(parents=True, exist_ok=True)

    for f in FILES:
        (out / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(SRC / f, out / f)
    for d in DOCS:
        if (ROOT / d).exists():
            shutil.copy2(ROOT / d, out / d)
    # картинки для README (docs/*.png: логотип, скриншот) — в архив в подпапке docs/
    docs_imgs = sorted((ROOT / "docs").glob("*.png")) if (ROOT / "docs").exists() else []
    for img in docs_imgs:
        (out / "docs").mkdir(parents=True, exist_ok=True)
        shutil.copy2(img, out / "docs" / img.name)
    # установщик (install.cmd + install.ps1) кладётся в комплект рядом с файлами плагина
    inst = ROOT / "tools" / "installer"
    for f in ("install.cmd", "install.ps1"):
        if (inst / f).exists():
            shutil.copy2(inst / f, out / f)

    ccx = out / f"hermeditor-{version}.ccx"
    with zipfile.ZipFile(ccx, "w", zipfile.ZIP_DEFLATED) as z:
        for f in FILES:
            z.write(SRC / f, f)

    arc = out / f"hermeditor-{version}.7z"
    if arc.exists():
        arc.unlink()
    names = FILES + [ccx.name] + [d for d in DOCS if (out / d).exists()] + [f for f in ("install.cmd", "install.ps1") if (out / f).exists()]
    for img in docs_imgs:
        if (out / "docs" / img.name).exists():
            names.append("docs/" + img.name)
    if SEVENZ.exists():
        names_win = [n.replace("/", "\\") for n in names]
        cmd = [str(SEVENZ), "a", "-t7z", "-mx=9", str(arc)] + names_win
        p = subprocess.run(cmd, cwd=str(out), capture_output=True, text=True)
        if p.returncode != 0:
            print("7z error:", p.stdout[-400:], p.stderr[-400:])
            return 1
        print("7z ok:", arc.name, arc.stat().st_size, "bytes")
    else:
        print("7z not found:", SEVENZ)

    print("release dir:", out)
    print("files:", sorted(x.name for x in out.iterdir()))
    print("ccx bytes:", ccx.stat().st_size)
    return 0


if __name__ == "__main__":
    sys.exit(main())
