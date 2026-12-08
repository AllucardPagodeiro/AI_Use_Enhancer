# Friendly Guide for Claude Code & Claude Cowork Users

> **Not a software engineer? Start here.** You do not need to learn terminal syntax or software architecture to get 10× cleaner, safer, and cheaper results from Claude Code or Claude Cowork.

---

## 1. The 30-Second Setup (Let Claude Set Everything Up for You)

Paste this message directly into **Claude Code** or **Claude Cowork**:

```text
Inspect https://github.com/AllucardPagodeiro/AI_Use_Enhancer and follow AGENT_INSTALL.md.
I am using Claude Code / Cowork. Explain each option in plain language, ask what I prefer
before editing any files, back up my existing ~/.claude configs first, and run the tests
at the end to confirm everything works.
```

---

## 2. What Changes After Setup (In Plain English)

| What Used to Happen | What Happens Now | Why It Saves Money & Time |
| :--- | :--- | :--- |
| You type a rough idea → Claude guesses wrong and writes hundreds of lines you have to throw away. | **Pre-Flight Triage** (`rules/CLAUDE.md`): Claude asks 2–4 short questions *first*, confirms the plan, and then builds the right thing once. | Cuts rework by 60–80%. |
| Claude uses your most expensive model (**Opus / Sonnet**) just to search folders or summarize old logs. | **Smart Model Routing**: Claude delegates heavy searching, boilerplate, and summaries to fast **Haiku** subagents, reserving **Opus / Sonnet** for hard reasoning. | Lower quota burn + cleaner main chat. |
| Long chats silently get slower, forget earlier instructions, and burn huge tokens every message. | **`plugins/auto-pilot`** watches your transcript size locally (0 AI tokens) and nudges you to type **`/compact`** at the right moment. | Prevents *context rot* automatically. |
| Worry that AI might read private keys, credentials, or edit files outside your chosen folder. | **`plugins/ai-jail-guard`** intercepts every tool call in ~40 ms before it executes — blocking secret paths and asking permission outside your project folder. | Safety enforced by code, not promises. |

---

## 3. Daily Habits That Pay Off Immediately (Even for Non-Coders)

1. **Use `/compact` when switching topics or when Auto-Pilot warns you:** Every message in a long chat resends the entire conversation history. `/compact` condenses the chat while keeping your decisions intact.
2. **Keep one folder per project:** Open Claude Code / Cowork inside the specific folder for that project. `ai-jail-guard` then protects all your other personal folders automatically.
3. **Drop `templates/project-harness/` into any new project:** Even for simple web apps, automations, or Python scripts, having `CLAUDE.md` + `AGENTS.md` + `verify-edit.mjs` means syntax bugs get caught locally in milliseconds instead of wasting 3 back-and-forth AI turns.
4. **Never store passwords or recovery codes in working folders:** Keep GitHub recovery codes, SSH keys, and API tokens in a password manager — never in `.txt` files inside `Documents/` or a repo.

---

## 4. How Claude Code Hooks Fit Together (`~/.claude/settings.json`)

When you (or Claude via `AGENT_INSTALL.md`) install `ai-jail-guard` and `auto-pilot`, Claude Code runs two tiny local Node.js scripts automatically:

- **`PreToolUse` → `guard.mjs`:** runs *before* Bash/Read/Write/Edit. Returns `deny` for sensitive secret paths/catastrophic wipes, or `ask` when writing outside your project or running destructive Git commands.
- **`SessionStart` & `UserPromptSubmit` → `autopilot.mjs`:** checks if your code folder has a starter `CLAUDE.md`/`AGENTS.md`, and checks if the current session transcript grew past 180 KB so it can remind you to run `/compact`.

Both scripts have **zero external dependencies**, send **zero network traffic**, and run in **~40 milliseconds**.
