---
name: worktrees
description: Manage parallel git worktrees cleanly for isolated branches, reviews, or experiments without disturbing the main working copy.
disable-model-invocation: true
---

# Git Worktrees Helper (`/worktrees`)

Work on multiple branches in parallel without stashing or corrupting your active checkout.

## Safe Commands

- **List active worktrees:** `git worktree list`
- **Create isolated branch worktree:** `git worktree add ../<repo>-<branch> -b <branch> main`
- **Inspect an existing PR/branch cleanly:** `git worktree add --detach ../<repo>-review <commit-or-ref>`
- **Remove when done (after verifying no uncommitted work):** `git worktree remove ../<repo>-<branch>` and `git worktree prune`

Never remove a worktree with uncommitted changes without explicit user approval.
