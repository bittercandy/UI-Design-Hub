#!/usr/bin/env python3
"""Host-side batch finalizer & deterministic guardrail (v2.0) for TASKS.md state machine.

1. Finds all tasks in TASKS.md with Status: READY_TO_COMMIT.
2. Parses Changed Files robustly (supports English commas, Chinese '、', brace expansion '{a,b}',
   and strips trailing Chinese/English parenthetical notes).
3. Enforces deterministic guardrails:
   - Blocks silent empty commits (aborts if READY_TO_COMMIT has no matched valid files).
   - Verifies [ADJACENT_PATCH] files <= 2 and cumulative diff lines <= 25 (unless --allow-adjacent-overflow).
4. Runs host-side full tests (pnpm/npm typecheck + test, smoke_test.py, pytest/unittest).
5. On pass, performs whitelist `git add` per task, creates per-task commits, flips
   READY_TO_COMMIT -> DONE in TASKS.md, commits TASKS.md, and warns if stray dirty files remain.
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

TASK_HEADER_RE = re.compile(r"^### \[(TASK-[A-Za-z0-9_-]+)\]\s*(.+?)\s*$", re.MULTILINE)
STATUS_RE = re.compile(r"^(-\s*\*\*Status:\*\*\s*)(.+?)\s*$", re.MULTILINE)
CHANGED_RE = re.compile(r"^-\s*\*\*Changed Files:\*\*\s*(.+?)\s*$", re.MULTILINE)
ALLOWED_RE = re.compile(r"^-\s*\*\*Package & Allowed Paths:\*\*\s*(.+?)\s*$", re.MULTILINE)
ADJACENT_TAG_RE = re.compile(r"\[ADJACENT_PATCH[^\]]*\]", re.IGNORECASE)
PAREN_NOTE_RE = re.compile(r"（[^）]*）|\([^)]*\)")
BRACE_RE = re.compile(r"^(.*?)\{([^{}]+)\}(.*)$")


@dataclass
class TaskCard:
    task_id: str
    title: str
    status: str
    changed_files: list[str]
    adjacent_files: list[str]
    allowed_patterns: list[str]
    start: int
    end: int


def find_repo_root(start: Path) -> Path:
    cur = start.resolve()
    for candidate in (cur, *cur.parents):
        if (candidate / "TASKS.md").is_file() and (candidate / ".git").exists():
            return candidate
    if (cur / "TASKS.md").is_file():
        return cur
    raise FileNotFoundError(f"Could not find TASKS.md in {start} or its parent directories.")


def expand_braces(path_expr: str) -> list[str]:
    m = BRACE_RE.match(path_expr)
    if not m:
        return [path_expr]
    prefix, body, suffix = m.group(1), m.group(2), m.group(3)
    expanded: list[str] = []
    for item in body.split(","):
        item = item.strip()
        if not item:
            continue
        expanded.extend(expand_braces(f"{prefix}{item}{suffix}"))
    return expanded


def split_top_level(raw: str) -> list[str]:
    """Split on ',' or '、' outside of '{...}' braces."""
    parts: list[str] = []
    buf: list[str] = []
    depth = 0
    for ch in raw:
        if ch == "{":
            depth += 1
            buf.append(ch)
        elif ch == "}":
            depth = max(0, depth - 1)
            buf.append(ch)
        elif ch in (",", "、") and depth == 0:
            parts.append("".join(buf))
            buf = []
        else:
            buf.append(ch)
    if buf:
        parts.append("".join(buf))
    return parts


def parse_changed_files(raw: str) -> tuple[list[str], list[str]]:
    files: list[str] = []
    adjacent: list[str] = []
    for part in split_top_level(raw):
        is_adj = bool(ADJACENT_TAG_RE.search(part))
        cleaned = ADJACENT_TAG_RE.sub("", part)
        cleaned = PAREN_NOTE_RE.sub("", cleaned).strip().strip("`").strip()
        if not cleaned or cleaned == "TASKS.md":
            continue
        for path in expand_braces(cleaned):
            path = path.strip().strip("`").strip()
            if not path or path == "TASKS.md":
                continue
            if path not in files:
                files.append(path)
            if is_adj and path not in adjacent:
                adjacent.append(path)
    return files, adjacent


def parse_allowed_patterns(raw: str) -> list[str]:
    if "|" in raw:
        raw = raw.split("|", 1)[1]
    patterns: list[str] = []
    for part in split_top_level(raw):
        cleaned = PAREN_NOTE_RE.sub("", part).strip().strip("`").strip()
        if cleaned:
            patterns.append(cleaned)
    return patterns


def parse_ready_tasks(tasks_text: str) -> list[TaskCard]:
    matches = list(TASK_HEADER_RE.finditer(tasks_text))
    cards: list[TaskCard] = []
    for idx, m in enumerate(matches):
        start = m.start()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(tasks_text)
        block = tasks_text[start:end]
        sm = STATUS_RE.search(block)
        status = sm.group(2).strip() if sm else ""
        if status != "READY_TO_COMMIT":
            continue
        cm = CHANGED_RE.search(block)
        changed, adjacent = parse_changed_files(cm.group(1)) if cm else ([], [])
        am = ALLOWED_RE.search(block)
        allowed = parse_allowed_patterns(am.group(1)) if am else []
        cards.append(
            TaskCard(
                task_id=m.group(1),
                title=m.group(2),
                status=status,
                changed_files=changed,
                adjacent_files=adjacent,
                allowed_patterns=allowed,
                start=start,
                end=end,
            )
        )
    return cards


def git_run(args: list[str], cwd: Path, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, check=check)


def count_file_diff_lines(repo_root: Path, rel_path: str) -> int:
    """Count added + deleted lines for tracked or untracked file."""
    p = repo_root / rel_path
    proc = git_run(["diff", "--numstat", "--", rel_path], repo_root, check=False)
    lines = [ln for ln in proc.stdout.splitlines() if ln.strip()]
    if lines:
        parts = lines[0].split("\t")
        if len(parts) >= 2 and parts[0].isdigit() and parts[1].isdigit():
            return int(parts[0]) + int(parts[1])
    if p.is_file():
        try:
            return len(p.read_text(encoding="utf-8", errors="ignore").splitlines())
        except OSError:
            return 0
    return 0


def check_guardrails(repo_root: Path, cards: list[TaskCard], allow_adj_overflow: bool) -> list[str]:
    errors: list[str] = []
    for card in cards:
        if not card.changed_files:
            errors.append(
                f"{card.task_id}: Changed Files 为空或无法解析（请使用英文逗号列出完整相对路径），已阻断防漏提交。"
            )
            continue

        missing = [
            f
            for f in card.changed_files
            if not (repo_root / f).exists()
            and not git_run(["status", "--porcelain", "--", f], repo_root, check=False).stdout.strip()
        ]
        if missing:
            errors.append(f"{card.task_id}: 以下 Changed Files 在工作区不存在：{', '.join(missing)}")

        if card.adjacent_files and not allow_adj_overflow:
            if len(card.adjacent_files) > 2:
                errors.append(
                    f"{card.task_id}: [ADJACENT_PATCH] 文件数超限（{len(card.adjacent_files)} > 2）："
                    f"{', '.join(card.adjacent_files)}"
                )
            total_adj_lines = sum(count_file_diff_lines(repo_root, f) for f in card.adjacent_files)
            if total_adj_lines > 25:
                errors.append(
                    f"{card.task_id}: [ADJACENT_PATCH] 累计改动行数超限（{total_adj_lines} > 25 行）："
                    f"{', '.join(card.adjacent_files)}"
                )

        if card.allowed_patterns:
            always_ok = {"BACKLOG.md", "TASKS.md", "HANDOFF.md"}
            for f in card.changed_files:
                if f in always_ok or f in card.adjacent_files:
                    continue
                matched = any(
                    fnmatch.fnmatch(f, pat)
                    or (pat.endswith("/**") and f.startswith(pat[:-3] + "/"))
                    for pat in card.allowed_patterns
                )
                if not matched:
                    print(
                        f"Warning [{card.task_id}]: '{f}' 未直接匹配 Allowed Paths（若为邻近兼容修补请标 [ADJACENT_PATCH]）。",
                        file=sys.stderr,
                    )
    return errors


def pick_python(repo_root: Path) -> str:
    for rel in (".venv-api/bin/python", ".venv/bin/python"):
        cand = repo_root / rel
        if cand.is_file() and os.access(cand, os.X_OK):
            return str(cand)
    return sys.executable


def detect_test_commands(repo_root: Path, py: str) -> list[tuple[list[str], Path]]:
    cmds: list[tuple[list[str], Path]] = []

    # 1. Node / pnpm TypeScript Monorepo support
    pkg_json = repo_root / "package.json"
    if pkg_json.is_file():
        try:
            scripts = json.loads(pkg_json.read_text(encoding="utf-8")).get("scripts", {})
        except Exception:
            scripts = {}
        is_pnpm = (repo_root / "pnpm-workspace.yaml").is_file() or (repo_root / "pnpm-lock.yaml").is_file()
        runner = "pnpm" if is_pnpm else "npm"
        if (repo_root / "pnpm-workspace.yaml").is_file():
            cmds.append((["pnpm", "-r", "typecheck"], repo_root))
        elif "typecheck" in scripts:
            cmds.append(([runner, "run", "typecheck"], repo_root))
        if "test" in scripts:
            cmds.append(([runner, "test"] if is_pnpm else [runner, "run", "test"], repo_root))

    # 2. Python smoke_test / pytest / unittest support
    if (repo_root / "tests" / "smoke_test.py").is_file():
        cmds.append(([py, "-B", "tests/smoke_test.py"], repo_root))
    elif (repo_root / "backend" / "smoke_test.py").is_file():
        cmds.append(([py, "-B", "smoke_test.py"], repo_root / "backend"))
    elif (repo_root / "smoke_test.py").is_file():
        cmds.append(([py, "-B", "smoke_test.py"], repo_root))

    has_py_project = any(
        (repo_root / marker).exists()
        for marker in ("pyproject.toml", "pytest.ini", "requirements.txt", "backend", "tests")
    )
    if has_py_project:
        has_pytest = subprocess.run([py, "-c", "import pytest"], capture_output=True, text=True).returncode == 0
        if has_pytest:
            test_cwd = repo_root / "backend" if (repo_root / "backend").is_dir() else repo_root
            cmds.append(([py, "-m", "pytest", "--tb=short", "-q"], test_cwd))
        elif (repo_root / "backend" / "api_tests").is_dir():
            cmds.append(
                ([py, "-B", "-m", "unittest", "discover", "-s", "api_tests", "-t", "."], repo_root / "backend")
            )
    return cmds


def run_tests(cmds: list[tuple[list[str], Path]], ready_ids: list[str]) -> bool:
    if not cmds:
        print("Warning: no test suite detected; skipping tests.")
        return True
    for cmd, cwd in cmds:
        print(f"Running: {' '.join(cmd)} (cwd={cwd})")
        proc = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
        if proc.returncode != 0 and not ("pytest" in cmd and proc.returncode == 5):
            combined = (proc.stdout + "\n" + proc.stderr).strip().splitlines()
            tail = "\n".join(combined[-50:])
            print("\n--- TEST FAILURE (truncated last 50 lines) ---", file=sys.stderr)
            print(tail, file=sys.stderr)
            print(
                f"\nAborted: command failed (exit {proc.returncode}) for READY_TO_COMMIT tasks: "
                f"{', '.join(ready_ids)}. Git history untouched.",
                file=sys.stderr,
            )
            return False
    print("All host tests passed.")
    return True


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Verify READY_TO_COMMIT tasks and commit them cleanly (v2.0).")
    parser.add_argument("--repo", default=".", help="Path inside target repository (default: cwd)")
    parser.add_argument("--dry-run", action="store_true", help="Inspect cards, guardrails, and commands without committing")
    parser.add_argument("--skip-tests", action="store_true", help="Skip running host test suite")
    parser.add_argument(
        "--allow-adjacent-overflow",
        action="store_true",
        help="Bypass the 2-file / 25-line [ADJACENT_PATCH] guardrail (only with explicit user approval)",
    )
    args = parser.parse_args(argv)

    repo_root = find_repo_root(Path(args.repo))
    tasks_path = repo_root / "TASKS.md"
    tasks_text = tasks_path.read_text(encoding="utf-8")
    cards = parse_ready_tasks(tasks_text)

    if not cards:
        print("No READY_TO_COMMIT tasks found in TASKS.md.")
        return 0

    ready_ids = [c.task_id for c in cards]
    print(f"Found {len(cards)} READY_TO_COMMIT task(s): {', '.join(ready_ids)}")

    guardrail_errors = check_guardrails(repo_root, cards, args.allow_adjacent_overflow)
    if guardrail_errors:
        print("\n--- GUARDRAIL BLOCKED ---", file=sys.stderr)
        for err in guardrail_errors:
            print(f"  ✗ {err}", file=sys.stderr)
        return 2

    py = pick_python(repo_root)
    cmds = [] if args.skip_tests else detect_test_commands(repo_root, py)
    if args.dry_run:
        for cmd, cwd in cmds:
            print(f"[dry-run] test: {' '.join(cmd)} (cwd={cwd})")
        for card in cards:
            print(f"[dry-run] commit {card.task_id}: {card.changed_files}")
        return 0

    if not run_tests(cmds, ready_ids):
        return 1

    committed_ids: list[str] = []
    for card in cards:
        git_run(["add", "--", *card.changed_files], repo_root)
        diff_check = git_run(["diff", "--cached", "--quiet"], repo_root, check=False)
        if diff_check.returncode != 0:
            msg = f"feat({card.task_id}): {card.title[:72]}"
            git_run(["commit", "-m", msg], repo_root)
            print(f"Committed {card.task_id}: {', '.join(card.changed_files)}")
            committed_ids.append(card.task_id)
        else:
            print(f"No staged diff for {card.task_id}; marking DONE in TASKS.md.")
            committed_ids.append(card.task_id)

    updated = tasks_text
    for card in reversed(cards):
        block = updated[card.start:card.end]
        new_block = STATUS_RE.sub(r"\1DONE", block, count=1)
        updated = updated[:card.start] + new_block + updated[card.end:]

    tasks_path.write_text(updated, encoding="utf-8")
    git_run(["add", "--", "TASKS.md"], repo_root)
    if git_run(["diff", "--cached", "--quiet"], repo_root, check=False).returncode != 0:
        git_run(["commit", "-m", f"chore(tasks): mark {', '.join(committed_ids)} DONE"], repo_root)
        print(f"Updated TASKS.md to DONE for: {', '.join(committed_ids)}")

    stray = git_run(["status", "--short"], repo_root, check=False).stdout.strip()
    if stray:
        print("\nWarning: uncommitted stray files remain in working tree:", file=sys.stderr)
        print(stray, file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
