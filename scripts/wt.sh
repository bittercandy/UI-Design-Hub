#!/usr/bin/env bash
# Lightweight Git Worktree helper for conflict-free parallel multi-agent execution (agent-dev-kit v2.0)
set -euo pipefail

CMD="${1:-}"
TASK_ID="${2:-}"

if [[ -z "${CMD}" ]]; then
  cat <<'EOF'
Usage:
  scripts/wt.sh new <TASK-ID> [base-branch]   # Create isolated .worktrees/<TASK-ID> & branch wt/<TASK-ID>
  scripts/wt.sh list                          # List active worktrees
  scripts/wt.sh merge <TASK-ID>               # Merge wt/<TASK-ID> into clean main/master & remove worktree
  scripts/wt.sh clean <TASK-ID>               # Remove worktree (and delete branch if already merged)
EOF
  exit 1
fi

REPO_ROOT="$(git rev-parse --show-toplevel)"
WT_ROOT="${REPO_ROOT}/.worktrees"

case "${CMD}" in
  new)
    if [[ -z "${TASK_ID}" ]]; then
      echo "Error: missing <TASK-ID>" >&2
      exit 1
    fi
    BASE="${3:-HEAD}"
    BRANCH="wt/${TASK_ID}"
    TARGET="${WT_ROOT}/${TASK_ID}"
    mkdir -p "${WT_ROOT}"
    if [[ -d "${TARGET}" ]]; then
      echo "Worktree already exists: ${TARGET}"
      exit 0
    fi
    git worktree add -b "${BRANCH}" "${TARGET}" "${BASE}"
    echo "Ready: ${TARGET} (branch: ${BRANCH})"
    echo "Reminder: install deps inside worktree if needed (e.g., pnpm install --offline) and never edit main TASKS.md concurrently."
    ;;
  list)
    git worktree list
    ;;
  merge)
    if [[ -z "${TASK_ID}" ]]; then
      echo "Error: missing <TASK-ID>" >&2
      exit 1
    fi
    BRANCH="wt/${TASK_ID}"
    TARGET="${WT_ROOT}/${TASK_ID}"
    CURRENT="$(git branch --show-current)"
    if [[ "${CURRENT}" != main && "${CURRENT}" != master ]]; then
      echo "Aborted: merge requires main or master (current: ${CURRENT:-detached HEAD})." >&2
      exit 2
    fi
    DIRTY="$(git status --porcelain)"
    if [[ -n "${DIRTY}" ]]; then
      echo "Aborted: main workspace has uncommitted changes. Commit or clean first." >&2
      exit 2
    fi
    if [[ -e "${TARGET}" || -L "${TARGET}" ]]; then
      if [[ ! -e "${TARGET}/.git" ]] ||
         ! CHECKED_OUT="$(git -C "${TARGET}" branch --show-current)" ||
         [[ "${CHECKED_OUT}" != "${BRANCH}" ]]; then
        echo "Aborted: ${TARGET} must have branch ${BRANCH} checked out (found: ${CHECKED_OUT:-no branch})." >&2
        exit 2
      fi
      DIRTY="$(git -C "${TARGET}" status --porcelain)"
      if [[ -n "${DIRTY}" ]]; then
        echo "Aborted: worktree ${TARGET} has uncommitted changes. Commit or clean first." >&2
        exit 2
      fi
    fi
    git merge --no-ff "${BRANCH}" -m "merge(${TASK_ID}): integrate worktree ${BRANCH}"
    if [[ -d "${TARGET}" ]]; then
      git worktree remove "${TARGET}"
    fi
    git branch -d "${BRANCH}"
    echo "Merged and cleaned up ${TASK_ID}."
    ;;
  clean)
    if [[ -z "${TASK_ID}" ]]; then
      echo "Error: missing <TASK-ID>" >&2
      exit 1
    fi
    BRANCH="wt/${TASK_ID}"
    TARGET="${WT_ROOT}/${TASK_ID}"
    if [[ -d "${TARGET}" ]]; then
      git worktree remove "${TARGET}"
    fi
    git branch -d "${BRANCH}" 2>/dev/null || echo "Branch ${BRANCH} kept (not merged yet; use git branch -D manually if discarding)."
    echo "Cleaned worktree for ${TASK_ID}."
    ;;
  *)
    echo "Unknown command: ${CMD}" >&2
    exit 1
    ;;
esac
