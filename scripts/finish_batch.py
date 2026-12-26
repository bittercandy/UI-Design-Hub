#!/usr/bin/env python3
"""Host-side batch finalizer & deterministic guardrail (v2.0) for TASKS.md state machine.

1. Finds all tasks in TASKS.md with Status: READY_TO_COMMIT.
2. Parses Changed Files robustly (supports English commas, Chinese '、', brace expansion '{a,b}',
   and strips trailing Chinese/English parenthetical notes).
3. Enforces deterministic guardrails:
   - Blocks silent empty commits (aborts if READY_TO_COMMIT has no matched valid files).
   - Verifies [ADJACENT_PATCH] files <= 2 and cumulative diff lines <= 25 (unless --allow-adjacent-overflow).
4. Runs .agent-verify.json commands or detects Node, Cargo and Python checks. No tests blocks submission.
5. On pass, performs whitelist `git add` per task, creates per-task commits, flips
   READY_TO_COMMIT -> DONE in TASKS.md, commits TASKS.md, and warns if stray dirty files remain.
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import os
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

VISUAL_LOCK_CANDIDATES = (
    "design/hub-lock.json",
    "hub-lock.json",
    "design/ui-kit.lock.json",
    "ui-kit.lock.json",
)
VISUAL_FULL_SCAN_PREFIXES = ("design/", "registry/")
VISUAL_FULL_SCAN_BASENAMES = ("hub-lock.json", "ui-kit.lock.json", "tokens.css", "theme.css")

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
    """Count the net worktree delta including staged changes, never a clean tracked file."""
    has_head = git_run(["rev-parse", "--verify", "--quiet", "HEAD"], repo_root, check=False).returncode == 0
    base = "HEAD" if has_head else "--cached"
    diff = git_run(["diff", base, "--numstat", "--", rel_path], repo_root)
    if diff.stdout:
        total = 0
        for row in diff.stdout.splitlines():
            added, deleted, _ = row.split("\t", 2)
            if not added.isdigit() or not deleted.isdigit():
                raise ValueError(f"无法统计二进制文件的改动行数：{rel_path}")
            total += int(added) + int(deleted)
        return total
    path = repo_root / rel_path
    if path.is_file() and git_run(["ls-files", "--others", "--", rel_path], repo_root).stdout:
        with path.open("rb") as source:
            return sum(1 for _ in source)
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
            try:
                total_adj_lines = sum(count_file_diff_lines(repo_root, f) for f in card.adjacent_files)
            except (OSError, ValueError, subprocess.CalledProcessError) as exc:
                errors.append(f"{card.task_id}: [ADJACENT_PATCH] 无法核查改动行数：{exc}")
                continue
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
    for rel in (".venv-api/bin/python", ".venv/bin/python", "backend/.venv/bin/python"):
        cand = repo_root / rel
        if cand.is_file() and os.access(cand, os.X_OK):
            return str(cand)
    return sys.executable


def configured_commands(repo_root: Path, data: dict) -> list[tuple[list[str], Path]]:
    if not isinstance(data.get("commands"), list):
        raise ValueError("commands must be an array")
    result = []
    for i, item in enumerate(data["commands"]):
        cmd = item.get("cmd") if isinstance(item, dict) else None
        if not isinstance(cmd, list) or not cmd or not all(isinstance(arg, str) for arg in cmd) or not cmd[0].strip():
            raise ValueError(f"commands[{i}].cmd must be a non-empty array of strings")
        directory = item.get("cwd", ".")
        if not isinstance(directory, str) or Path(directory).is_absolute():
            raise ValueError(f"commands[{i}].cwd must be a relative directory")
        cwd = (repo_root / directory).resolve()
        if not cwd.is_relative_to(repo_root.resolve()) or not cwd.is_dir():
            raise ValueError(f"commands[{i}].cwd must be an existing directory inside the project")
        result.append((cmd, cwd))
    return result


def detect_test_commands(repo_root: Path, py: str) -> list[tuple[list[str], Path]]:
    cmds: list[tuple[list[str], Path]] = []
    workspace = (repo_root / "pnpm-workspace.yaml").is_file()
    for directory in (repo_root, repo_root / "frontend", repo_root / "showroom"):
        pkg_json = directory / "package.json"
        if not pkg_json.is_file():
            continue
        package = json.loads(pkg_json.read_text(encoding="utf-8"))
        if not isinstance(package, dict) or not isinstance(package.get("scripts", {}), dict):
            raise ValueError(f"{pkg_json}: expected a package object with an optional scripts object")
        scripts = package.get("scripts", {})
        runner = "pnpm" if workspace or (directory / "pnpm-lock.yaml").is_file() else "npm"
        if workspace and directory == repo_root:
            cmds.append((["pnpm", "-r", "typecheck"], directory))
        elif "typecheck" in scripts:
            cmds.append(([runner, "run", "typecheck"], directory))
        if "test" in scripts:
            cmds.append(([runner, "test"] if runner == "pnpm" else [runner, "run", "test"], directory))

    if (repo_root / "Cargo.toml").is_file():
        cmds.append((["cargo", "test"], repo_root))

    # Python smoke_test / pytest / unittest support
    if (repo_root / "tests" / "smoke_test.py").is_file():
        cmds.append(([py, "-B", "tests/smoke_test.py"], repo_root))
    elif (repo_root / "backend" / "smoke_test.py").is_file():
        cmds.append(([py, "-B", "smoke_test.py"], repo_root / "backend"))
    elif (repo_root / "smoke_test.py").is_file():
        cmds.append(([py, "-B", "smoke_test.py"], repo_root))

    has_py_project = any(
        (repo_root / marker).exists()
        for marker in ("pyproject.toml", "pytest.ini", "requirements.txt", "backend")
    ) or any((repo_root / "tests").rglob("*.py"))
    if has_py_project:
        has_pytest = subprocess.run([py, "-B", "-c", "import pytest"], cwd=repo_root, capture_output=True).returncode == 0
        if has_pytest:
            test_cwd = repo_root / "backend" if (repo_root / "backend").is_dir() else repo_root
            cmds.append(([py, "-m", "pytest", "--tb=short", "-q"], test_cwd))
        elif (repo_root / "backend" / "api_tests").is_dir():
            cmds.append(
                ([py, "-B", "-m", "unittest", "discover", "-s", "api_tests", "-t", "."], repo_root / "backend")
            )
    return cmds


def run_tests(cmds: list[tuple[list[str], Path]], ready_ids: list[str]) -> str:
    if not cmds:
        print(
            "NO_TESTS: no test commands detected. Configure .agent-verify.json or explicitly use --skip-tests.",
            file=sys.stderr,
        )
        return "NO_TESTS"
    for cmd, cwd in cmds:
        print(f"Running: {' '.join(cmd)} (cwd={cwd})")
        try:
            proc = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
        except (OSError, ValueError) as exc:
            print(f"Aborted: cannot run {cmd[0]}: {exc}", file=sys.stderr)
            return "FAIL"
        if proc.returncode == 5 and any(Path(arg).name in ("pytest", "py.test", "pytest.exe") for arg in cmd):
            print("NO_TESTS: pytest collected 0 tests (exit 5). Git history untouched.", file=sys.stderr)
            return "NO_TESTS"
        if proc.returncode != 0:
            combined = (proc.stdout + "\n" + proc.stderr).strip().splitlines()
            tail = "\n".join(combined[-50:])
            print("\n--- TEST FAILURE (truncated last 50 lines) ---", file=sys.stderr)
            print(tail, file=sys.stderr)
            print(
                f"\nAborted: command failed (exit {proc.returncode}) for READY_TO_COMMIT tasks: "
                f"{', '.join(ready_ids)}. Git history untouched.",
                file=sys.stderr,
            )
            return "FAIL"
    return "PASS"


def has_visual_lock(repo_root: Path) -> bool:
    """Return True if a Hub visual lock exists in working tree OR in HEAD (prevents deletion bypass)."""
    for cand in VISUAL_LOCK_CANDIDATES:
        if (repo_root / cand).is_file():
            return True
    if (repo_root / ".git").exists():
        for cand in VISUAL_LOCK_CANDIDATES:
            proc = git_run(["cat-file", "-e", f"HEAD:{cand}"], repo_root, check=False)
            if proc.returncode == 0:
                return True
    return False


def find_node_binary() -> str | None:
    found = shutil.which("node")
    if found:
        return found
    for cand in ("/opt/homebrew/bin/node", "/usr/local/bin/node"):
        if Path(cand).is_file() and os.access(cand, os.X_OK):
            return cand
    return None


def find_visual_verifier(repo_root: Path, explicit: str | None = None) -> Path | None:
    if explicit:
        p = Path(explicit).expanduser()
        return p if p.is_file() else None
    env_path = os.environ.get("UI_DESIGN_HUB_VERIFIER")
    if env_path:
        p = Path(env_path).expanduser()
        return p if p.is_file() else None
    candidates = [
        repo_root / "scripts" / "verify-invariants.mjs",
        repo_root.parent / "UI-Design-Hub" / "scripts" / "verify-invariants.mjs",
        Path.home() / "Projects" / "UI-Design-Hub" / "scripts" / "verify-invariants.mjs",
    ]
    for cand in candidates:
        if cand.is_file():
            return cand
    return None


def needs_full_visual_scan(cards: list[TaskCard]) -> bool:
    for card in cards:
        for rel in card.changed_files:
            norm = rel.replace("\\", "/").lstrip("./")
            if norm.startswith(VISUAL_FULL_SCAN_PREFIXES):
                return True
            if Path(norm).name in VISUAL_FULL_SCAN_BASENAMES:
                return True
    return False


def run_visual_gate(
    repo_root: Path,
    cards: list[TaskCard],
    mode: str,
    explicit_verifier: str | None = None,
) -> tuple[bool, list[str]]:
    """Run UI Design Hub verify-invariants.mjs gate when repo has a visual lock.

    Returns (passed, diagnostic_lines). In 'warn' mode, failures are reported as warnings and return True.
    """
    if not has_visual_lock(repo_root):
        return True, []

    if mode == "off":
        print("Warning: UI Design Hub visual gate bypassed (--visual-gate-mode=off).", file=sys.stderr)
        return True, []

    node_bin = find_node_binary()
    if not node_bin:
        msg = "UI Design Hub visual gate enabled, but `node` executable was not found in PATH."
        if mode == "warn":
            print(f"Warning: {msg}", file=sys.stderr)
            return True, [msg]
        return False, [msg]

    verifier = find_visual_verifier(repo_root, explicit_verifier)
    if not verifier:
        msg = (
            "UI Design Hub visual gate enabled (lock file detected), but verify-invariants.mjs was not found. "
            "Set UI_DESIGN_HUB_VERIFIER or pass --visual-verifier."
        )
        if mode == "warn":
            print(f"Warning: {msg}", file=sys.stderr)
            return True, [msg]
        return False, [msg]

    full_scan = needs_full_visual_scan(cards)
    cmd = [node_bin, str(verifier), "--target", str(repo_root), "--json"]
    stdin_payload: str | None = None
    if not full_scan:
        cmd.extend(["--files-from", "-"])
        grouped = {
            card.task_id: {
                "changed_files": card.changed_files,
                "adjacent_files": card.adjacent_files,
            }
            for card in cards
        }
        stdin_payload = json.dumps(grouped, ensure_ascii=False)

    scope_label = "full-repo" if full_scan else f"{sum(len(c.changed_files) for c in cards)} changed file(s)"
    print(f"Running visual invariant gate ({scope_label}, mode={mode}): {verifier.name}")
    try:
        proc = subprocess.run(
            cmd,
            cwd=repo_root,
            input=stdin_payload,
            capture_output=True,
            text=True,
            timeout=60,
        )
    except subprocess.TimeoutExpired:
        msg = "UI Design Hub visual gate timed out after 60s."
        return (True, [msg]) if mode == "warn" else (False, [msg])

    data: dict | None = None
    try:
        data = json.loads(proc.stdout) if proc.stdout.strip() else None
    except json.JSONDecodeError:
        data = None

    if proc.returncode == 0 and isinstance(data, dict) and data.get("ok") is True:
        summary = data.get("summary", {})
        print(
            f"Visual invariant gate PASS (files={summary.get('filesScanned', 0)}, "
            f"warnings={summary.get('warnings', 0)}, uncovered={summary.get('uncovered', 0)})."
        )
        return True, []

    diags: list[str] = []
    if isinstance(data, dict):
        if data.get("error"):
            diags.append(f"Verifier error (exit {proc.returncode}): {data['error']}")
        violations = data.get("violations") or []
        summary = data.get("summary") or {}
        if violations:
            diags.append(
                f"Visual invariant violations: {summary.get('errors', len(violations))} error(s) "
                f"(exit {proc.returncode}, tasks: {', '.join(c.task_id for c in cards)})"
            )
            for v in violations[:20]:
                sug = f" -> {v.get('suggestion')}" if v.get("suggestion") else ""
                diags.append(
                    f"  [{v.get('rule')}] {v.get('path')}:{v.get('line')}:{v.get('column')} "
                    f"{v.get('message')}{sug}"
                )
            if len(violations) > 20:
                diags.append(f"  ... and {len(violations) - 20} more violation(s)")
        elif not diags:
            diags.append(f"Visual invariant gate failed with exit {proc.returncode} (no violation list returned).")
    else:
        raw_err = (proc.stderr or proc.stdout).strip().splitlines()
        snippet = " | ".join(raw_err[-5:]) if raw_err else "empty output"
        diags.append(f"Visual invariant gate returned unparseable output (exit {proc.returncode}): {snippet}")

    if mode == "warn":
        print("\n--- VISUAL GATE WARNING (bypassed in warn mode) ---", file=sys.stderr)
        for line in diags:
            print(f"  ! {line}", file=sys.stderr)
        return True, diags
    return False, diags


def validate_evidence(path: Path) -> None:
    def reject_constant(value: str):
        raise ValueError(f"invalid JSON constant {value}")

    data = json.loads(path.read_text(encoding="utf-8"), parse_constant=reject_constant)
    if not isinstance(data, dict):
        raise ValueError("expected a JSON object")

    def require_int(obj: dict, key: str, expected: int, prefix: str = "") -> None:
        actual = obj.get(key)
        if type(actual) is not int or actual != expected:
            raise ValueError(f"{prefix}{key} must be {expected}, got {actual!r}")

    require_int(data, "schemaVersion", 1)
    require_int(data, "exitCode", 0)
    results = data.get("results")
    if not isinstance(results, list) or not results:
        raise ValueError("results must be a non-empty array")
    if "expected" in data:
        require_int(data, "expected", len(results))
    for index, item in enumerate(results):
        if not isinstance(item, dict):
            raise ValueError(f"results[{index}] must be an object")
        require_int(item, "exitCode", 0, f"results[{index}].")


def run_evidence_gate(repo_root: Path, evidence: object, mode: str, dry_run: bool) -> bool:
    try:
        if not isinstance(evidence, str) or not evidence.strip():
            raise ValueError("evidence must be a non-empty path string")
        path = repo_root / evidence
        if dry_run:
            print(f"[dry-run] evidence: {path}")
            return True
        validate_evidence(path)
    except (OSError, ValueError, RecursionError) as exc:
        label = "Warning" if mode == "warn" else "BLOCKED"
        print(f"{label}: browser evidence {evidence!r}: {exc}", file=sys.stderr)
        return mode == "warn"
    return True


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Verify READY_TO_COMMIT tasks and commit them cleanly (v2.1).")
    parser.add_argument("--repo", default=".", help="Path inside target repository (default: cwd)")
    parser.add_argument("--dry-run", action="store_true", help="Inspect cards, guardrails, and commands without committing")
    parser.add_argument("--skip-tests", action="store_true", help="Skip running host test suite")
    parser.add_argument(
        "--allow-adjacent-overflow",
        action="store_true",
        help="Bypass the 2-file / 25-line [ADJACENT_PATCH] guardrail (only with explicit user approval)",
    )
    parser.add_argument(
        "--visual-gate-mode",
        choices=("enforce", "warn", "off"),
        default="enforce",
        help="Visual invariant and browser evidence gate mode (default: enforce)",
    )
    parser.add_argument(
        "--visual-verifier",
        default=None,
        help="Explicit path to UI-Design-Hub scripts/verify-invariants.mjs",
    )
    parser.add_argument("--evidence", help="Browser evidence JSON path (relative to repo root or absolute)")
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

    visual_ok, visual_diags = run_visual_gate(
        repo_root,
        cards,
        mode=args.visual_gate_mode,
        explicit_verifier=args.visual_verifier,
    )
    if not visual_ok:
        print("\n--- VISUAL GATE BLOCKED ---", file=sys.stderr)
        for line in visual_diags:
            print(f"  ✗ {line}", file=sys.stderr)
        print(
            f"\nAborted: UI Design Hub visual invariant gate blocked READY_TO_COMMIT tasks: "
            f"{', '.join(ready_ids)}. Git history untouched.",
            file=sys.stderr,
        )
        return 2

    config = {}
    try:
        config_path = repo_root / ".agent-verify.json"
        need_evidence_config = args.evidence is None and args.visual_gate_mode != "off"
        if (not args.skip_tests or need_evidence_config) and config_path.exists():
            config = json.loads(config_path.read_text(encoding="utf-8"))
            if not isinstance(config, dict):
                raise ValueError("expected a configuration object")
            if not args.skip_tests and "commands" not in config and "evidence" not in config:
                raise ValueError("commands must be an array")
    except (OSError, ValueError) as exc:
        print(f"Aborted: invalid .agent-verify.json: {exc}", file=sys.stderr)
        return 1

    if args.visual_gate_mode != "off" and (args.evidence is not None or "evidence" in config):
        evidence = args.evidence if args.evidence is not None else config["evidence"]
        if not run_evidence_gate(repo_root, evidence, args.visual_gate_mode, args.dry_run):
            return 2

    if args.skip_tests:
        print("Test result: SKIPPED (--skip-tests)")
    else:
        try:
            if "commands" in config:
                cmds = configured_commands(repo_root, config)
            else:
                cmds = detect_test_commands(repo_root, pick_python(repo_root))
        except (OSError, ValueError) as exc:
            print(f"Aborted: invalid test configuration (.agent-verify.json or package.json): {exc}", file=sys.stderr)
            return 1
        if args.dry_run and cmds:
            for cmd, cwd in cmds:
                print(f"[dry-run] test: {' '.join(cmd)} (cwd={cwd})")
        else:
            result = run_tests(cmds, ready_ids)
            print(f"Test result: {result}")
            if result != "PASS":
                return 1

    if args.dry_run:
        for card in cards:
            print(f"[dry-run] commit {card.task_id}: {card.changed_files}")
        return 0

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
