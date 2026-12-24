#!/usr/bin/env python3
"""Build the GIF of Piggy upload package for Edge Add-ons / Chrome Web Store.

Usage:
    python store/pack.py

Output:
    dist/gif-of-piggy-v<version>.zip

The archive contains only files the extension actually loads at runtime
(everything referenced from manifest.json plus the local libraries), and
never includes store/ docs, README, or build scripts.
"""
from __future__ import annotations

import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Runtime directories / files that ship inside the extension package.
INCLUDE = [
    "manifest.json",
    "_locales",
    "background",
    "content",
    "offscreen",
    "editor",
    "lib",
    "popup",
    "settings",
    "icons",
    "assets",
]

IGNORE_NAMES = {".DS_Store", "Thumbs.db", "desktop.ini"}
IGNORE_SUFFIXES = {".miora"}  # WorkBuddy 画布缓存等非扩展文件


def collect_files() -> list[Path] | None:
    files: list[Path] = []
    ok = True
    for item in INCLUDE:
        p = ROOT / item
        if p.is_file():
            files.append(p)
        elif p.is_dir():
            for f in sorted(p.rglob("*")):
                if f.is_file() and f.name not in IGNORE_NAMES and f.suffix.lower() not in IGNORE_SUFFIXES and not f.name.startswith("."):
                    files.append(f)
        else:
            print(f"[error] missing path: {item}", file=sys.stderr)
            ok = False
    return files if ok else None


def validate(manifest: dict) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    if manifest.get("manifest_version") != 3:
        errors.append("manifest_version must be 3")

    name = manifest.get("name", "")
    desc = manifest.get("description", "")
    if not name:
        errors.append("name is empty")
    elif len(name) > 45:
        warnings.append(f"name is {len(name)} chars; Edge/Chrome recommend <= 45")
    if not desc:
        errors.append("description is empty")
    elif len(desc) > 132:
        errors.append(f"description is {len(desc)} chars; store short description limit is 132")

    version = manifest.get("version", "")
    if not re.fullmatch(r"\d+(\.\d+){0,3}", version):
        errors.append(f"version {version!r} is not a valid store version string")

    for size, rel in (manifest.get("icons") or {}).items():
        if not (ROOT / rel).is_file():
            errors.append(f"icon {size} missing: {rel}")
    action = manifest.get("action") or {}
    for size, rel in (action.get("default_icon") or {}).items():
        if not (ROOT / rel).is_file():
            errors.append(f"action icon {size} missing: {rel}")

    for key, rel in [
        ("action.default_popup", action.get("default_popup")),
        ("options_ui.page", (manifest.get("options_ui") or {}).get("page")),
        ("background.service_worker", (manifest.get("background") or {}).get("service_worker")),
    ]:
        if rel and not (ROOT / rel).is_file():
            errors.append(f"{key} missing: {rel}")

    # manifest 使用 __MSG_xxx__ 占位符时，必须带 default_locale 与对应的 _locales/<locale>/messages.json
    if "__MSG_" in name or "__MSG_" in desc:
        default_locale = manifest.get("default_locale")
        if not default_locale:
            errors.append("manifest uses __MSG_ placeholders but has no default_locale")
        else:
            msgs_path = ROOT / "_locales" / default_locale / "messages.json"
            if not msgs_path.is_file():
                errors.append(f"missing default locale messages: {msgs_path.relative_to(ROOT).as_posix()}")
            else:
                try:
                    msgs = json.loads(msgs_path.read_text(encoding="utf-8"))
                except Exception as exc:  # noqa: BLE001
                    errors.append(f"invalid JSON in {msgs_path.name}: {exc}")
                    msgs = {}
                for placeholder in re.findall(r"__MSG_(\w+)__", name + " " + desc):
                    if placeholder.lower() not in {k.lower() for k in msgs}:
                        errors.append(f"placeholder __MSG_{placeholder}__ missing from default locale messages")

    permissions = manifest.get("permissions") or []
    if "debugger" in permissions:
        warnings.append("manifest requests 'debugger' permission — make sure this is intentional")
    if "<all_urls>" in permissions or any(p in permissions for p in ("tabs", "history", "cookies")):
        warnings.append("manifest requests a broad permission — prepare a justification for the review")

    return errors, warnings


def main() -> int:
    manifest_path = ROOT / "manifest.json"
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001
        print(f"[error] cannot read manifest.json: {exc}", file=sys.stderr)
        return 1

    errors, warnings = validate(manifest)
    for w in warnings:
        print(f"[warn] {w}")
    if errors:
        for e in errors:
            print(f"[error] {e}", file=sys.stderr)
        return 1

    files = collect_files()
    if not files:
        return 1

    version = manifest["version"]
    out_dir = ROOT / "dist"
    out_dir.mkdir(exist_ok=True)
    out_path = out_dir / f"gif-of-piggy-v{version}.zip"

    with zipfile.ZipFile(out_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in files:
            zf.write(f, f.relative_to(ROOT).as_posix())

    size_kb = out_path.stat().st_size / 1024
    print(f"[ok] {out_path.relative_to(ROOT).as_posix()}  ({len(files)} files, {size_kb:.1f} KB, version {version})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
