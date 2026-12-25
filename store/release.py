#!/usr/bin/env python3
"""One-command release for GIF of Piggy (Edge Add-ons).

Steps: bump manifest version -> pack zip -> git commit/tag/push ->
upload to Microsoft Edge Add-ons via the Update REST API (Publish API v1.1) ->
poll upload -> publish submit -> poll submit status.

Usage:
    python store/release.py --notes "v0.6.2: bug fixes"
    python store/release.py --bump minor --notes "new feature" --skip-git
    python store/release.py --dry-run
    python store/release.py --skip-edge --skip-git

Credentials (for Edge API) come from environment variables, or a local
`store/publish.env` file (git-ignored), containing:
    EDGE_CLIENT_ID=...   # Partner Center -> Microsoft Edge -> Publish API -> Client ID
    EDGE_API_KEY=...     # API key created there (expires ~72 days)
    EDGE_PRODUCT_ID=...  # Extension overview -> Extension identity -> Product ID (GUID)

Notes:
- The Update REST API can only upload a package & publish an existing product;
  it cannot edit store metadata (titles, descriptions, screenshots). Edit those
  in Partner Center when needed.
- Every release MUST have a version higher than the one in the store.
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "manifest.json"
ENV_FILE = Path(__file__).resolve().parent / "publish.env"
API = "https://api.addons.microsoftedge.microsoft.com"


# --------------------------------------------------------------------------- #
# helpers
# --------------------------------------------------------------------------- #
def read_env() -> dict[str, str]:
    env = {
        "EDGE_CLIENT_ID": os.environ.get("EDGE_CLIENT_ID", ""),
        "EDGE_API_KEY": os.environ.get("EDGE_API_KEY", ""),
        "EDGE_PRODUCT_ID": os.environ.get("EDGE_PRODUCT_ID", ""),
    }
    if ENV_FILE.is_file():
        for raw in ENV_FILE.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            if k in env and not env[k]:
                env[k] = v.strip().strip('"').strip("'")
    return env


def bump_version(version: str, kind: str) -> str:
    parts = [int(x) for x in version.split(".")]
    while len(parts) < 3:
        parts.append(0)
    if kind == "major":
        parts = [parts[0] + 1, 0, 0]
    elif kind == "minor":
        parts = [parts[0], parts[1] + 1, 0]
    else:
        parts = [parts[0], parts[1], parts[2] + 1]
    return ".".join(str(p) for p in parts)


def run(cmd: list[str], cwd: Path = ROOT, check: bool = True) -> subprocess.CompletedProcess:
    print("  $ " + " ".join(cmd))
    return subprocess.run(cmd, cwd=str(cwd), text=True, check=check)


def header_get(headers, name: str) -> str:
    """Case-insensitive header lookup over an email.message.Message or dict."""
    for k, v in headers.items():
        if k.lower() == name.lower():
            return v
    return ""


def http(method: str, url: str, headers: dict[str, str] | None = None, data: bytes | None = None):
    req = urllib.request.Request(url, method=method, data=data, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            return resp.status, resp.headers, resp.read()
    except urllib.error.HTTPError as exc:
        return exc.code, exc.headers, exc.read()


# --------------------------------------------------------------------------- #
# Edge Add-ons REST API (Publish API v1.1, API key auth)
# --------------------------------------------------------------------------- #
def edge_headers(env: dict[str, str], extra: dict[str, str] | None = None) -> dict[str, str]:
    h = {
        "Authorization": f"ApiKey {env['EDGE_API_KEY']}",
        "X-ClientID": env["EDGE_CLIENT_ID"],
    }
    if extra:
        h.update(extra)
    return h


def poll_operation(env: dict[str, str], url: str, label: str, timeout_s: int = 600) -> tuple[bool, dict]:
    deadline = time.time() + timeout_s
    last_status = ""
    while time.time() < deadline:
        code, _, body = http("GET", url, edge_headers(env))
        try:
            payload = json.loads(body.decode("utf-8") or "{}")
        except Exception:  # noqa: BLE001
            payload = {}
        status = str(payload.get("status", "")).lower()
        if status and status != last_status:
            print(f"    [{label}] status: {payload.get('status')}")
            last_status = status
        if status in ("succeeded", "success", "completed", "completedwithwarnings"):
            return True, payload
        if status in ("failed", "failedwithwarnings", "error", "canceled", "cancelled"):
            return False, payload
        if code not in (200, 202):
            print(f"    [{label}] HTTP {code}: {body.decode('utf-8', 'replace')[:400]}")
            return False, payload
        time.sleep(5)
    print(f"    [{label}] timed out waiting for operation")
    return False, {}


def edge_release(env: dict[str, str], zip_path: Path, notes: str) -> bool:
    pid = env["EDGE_PRODUCT_ID"]
    hdr = edge_headers(env)

    # 1) upload package
    print(f"[edge] uploading {zip_path.name} ...")
    with open(zip_path, "rb") as f:
        data = f.read()
    code, headers, body = http(
        "POST",
        f"{API}/v1/products/{pid}/submissions/draft/package",
        {**hdr, "Content-Type": "application/zip"},
        data,
    )
    if code != 202:
        print(f"[error] upload failed: HTTP {code} {body.decode('utf-8', 'replace')[:500]}")
        return False
    loc = header_get(headers, "Location")
    op_id = loc.rstrip("/").split("/")[-1]
    print(f"[edge] upload accepted, operation: {op_id}")
    ok, payload = poll_operation(env, f"{API}/v1/products/{pid}/submissions/draft/package/operations/{op_id}", "upload")
    if not ok:
        print(f"[error] package upload validation failed: {json.dumps(payload)[:500]}")
        return False

    # 2) publish submission with certification notes
    print("[edge] publishing submission ...")
    code, headers, body = http(
        "POST",
        f"{API}/v1/products/{pid}/submissions",
        {**hdr, "Content-Type": "application/json"},
        json.dumps({"notes": notes}).encode("utf-8"),
    )
    if code != 202:
        print(f"[error] publish failed: HTTP {code} {body.decode('utf-8', 'replace')[:500]}")
        return False
    loc = header_get(headers, "Location")
    op_id = loc.rstrip("/").split("/")[-1]
    print(f"[edge] publish accepted, operation: {op_id}")
    ok, payload = poll_operation(env, f"{API}/v1/products/{pid}/submissions/operations/{op_id}", "publish")
    if not ok:
        print(f"[error] publish operation failed: {json.dumps(payload)[:500]}")
        return False
    print("[edge] submission published (now In review). Check Partner Center for certification status.")
    return True


# --------------------------------------------------------------------------- #
# git helpers
# --------------------------------------------------------------------------- #
def current_branch() -> str:
    p = subprocess.run(["git", "rev-parse", "--abbrev-ref", "HEAD"], cwd=str(ROOT), capture_output=True, text=True)
    return p.stdout.strip() or "main"


def git_push(branch: str) -> bool:
    """Push via GCM-cached GitHub token (never stored in remote URL)."""
    try:
        p = subprocess.run(["git", "credential", "fill"], input="protocol=https\nhost=github.com\n\n",
                           capture_output=True, text=True)
        token = ""
        for line in p.stdout.splitlines():
            if line.startswith("password="):
                token = line.split("=", 1)[1].strip()
        if token:
            basic = base64.b64encode(f"x-access-token:{token}".encode()).decode()
            r = subprocess.run(
                ["git", "-c", f"http.extraheader=AUTHORIZATION: basic {basic}", "push", "origin", branch, "--tags"],
                cwd=str(ROOT), capture_output=True, text=True,
            )
            if r.returncode == 0:
                print("  push ok")
                return True
            print("  push failed:", (r.stderr or r.stdout).strip()[:400])
    except Exception as exc:  # noqa: BLE001
        print("  push error:", exc)
    r = subprocess.run(["git", "push", "origin", branch, "--tags"], cwd=str(ROOT))
    return r.returncode == 0


# --------------------------------------------------------------------------- #
# main
# --------------------------------------------------------------------------- #
def main() -> int:
    parser = argparse.ArgumentParser(description="Release GIF of Piggy (bump -> pack -> git -> Edge Add-ons publish)")
    parser.add_argument("--bump", choices=["patch", "minor", "major"], default="patch", help="version bump kind (default: patch)")
    parser.add_argument("--version", help="explicit new version, e.g. 0.6.2 (overrides --bump)")
    parser.add_argument("--notes", default="", help="Notes for certification shown to reviewers (English recommended)")
    parser.add_argument("--dry-run", action="store_true", help="print the plan and exit without changing anything")
    parser.add_argument("--skip-git", action="store_true", help="do not commit/tag/push")
    parser.add_argument("--no-push", action="store_true", help="commit & tag locally but do not push")
    parser.add_argument("--skip-edge", action="store_true", help="do not call the Edge Add-ons API")
    parser.add_argument("--publish-only", action="store_true", help="do not bump/pack/git; only upload existing dist zip and publish to Edge")
    args = parser.parse_args()

    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    old_ver = manifest["version"]

    if args.publish_only:
        zip_path = ROOT / "dist" / f"gif-of-piggy-v{old_ver}.zip"
        notes = args.notes.strip() or f"Version {old_ver} update"
        print(f"[publish-only] version {old_ver}, package dist/{zip_path.name}, notes: {notes}")
        if not zip_path.is_file():
            print(f"[error] zip not found: {zip_path} (run pack first)")
            return 1
        env = read_env()
        missing = [k for k in ("EDGE_CLIENT_ID", "EDGE_API_KEY", "EDGE_PRODUCT_ID") if not env[k]]
        if missing:
            print("[error] missing Edge API credentials: " + ", ".join(missing))
            return 1
        if not edge_release(env, zip_path, notes):
            return 1
        print(f"[done] v{old_ver} published to Edge Add-ons (In review).")
        return 0
    if args.version:
        if not re.fullmatch(r"\d+(\.\d+){1,3}", args.version):
            print(f"[error] invalid version: {args.version}")
            return 1
        new_ver = args.version
    else:
        new_ver = bump_version(old_ver, args.bump)
    notes = args.notes.strip() or f"Version {new_ver} update"
    zip_path = ROOT / "dist" / f"gif-of-piggy-v{new_ver}.zip"

    print(f"[plan] version: {old_ver} -> {new_ver}")
    print(f"[plan] package: dist/{zip_path.name}")
    print(f"[plan] notes  : {notes}")
    print(f"[plan] git    : {'skip' if args.skip_git else ('commit+tag, no push' if args.no_push else 'commit+tag+push')}")
    print(f"[plan] edge   : {'skip' if args.skip_edge else 'upload + publish via Update REST API'}")

    if args.dry_run:
        print("[dry-run] nothing changed.")
        return 0

    # 1) bump manifest version
    manifest["version"] = new_ver
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[ok] manifest.json version = {new_ver}")

    # 2) pack
    print("[pack] building zip ...")
    if run([sys.executable, "store/pack.py"]).returncode != 0:
        return 1
    if not zip_path.is_file():
        print(f"[error] zip not produced: {zip_path}")
        return 1
    print(f"[ok] {zip_path.relative_to(ROOT).as_posix()} ({zip_path.stat().st_size / 1024:.1f} KB)")

    # 3) git commit / tag / push
    if not args.skip_git:
        branch = current_branch()
        run(["git", "add", "-A"])
        # may be nothing to commit on a pure re-release; allow failure
        subprocess.run(["git", "commit", "-q", "-m", f"release: v{new_ver} - {notes}"], cwd=str(ROOT))
        tag = f"v{new_ver}"
        subprocess.run(["git", "tag", "-f", tag], cwd=str(ROOT), capture_output=True)
        print(f"[ok] committed & tagged {tag}")
        if not args.no_push:
            print("[git] pushing ...")
            if not git_push(branch):
                print("[warn] push failed; do it manually: git push origin " + branch + " --tags")

    # 4) Edge API upload + publish
    if not args.skip_edge:
        env = read_env()
        missing = [k for k in ("EDGE_CLIENT_ID", "EDGE_API_KEY", "EDGE_PRODUCT_ID") if not env[k]]
        if missing:
            print("[error] missing Edge API credentials: " + ", ".join(missing))
            print("        fill them in store/publish.env (see store/CHECKLIST.md) or set environment variables,")
            print("        or re-run with --skip-edge to only build the package.")
            return 1
        if not edge_release(env, zip_path, notes):
            return 1

    print(f"[done] v{new_ver} released.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
