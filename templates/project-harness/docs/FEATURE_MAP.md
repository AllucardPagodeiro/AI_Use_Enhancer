# Feature Map (User-Facing Vocabulary & Proof)

> Keep this table short and updated as features ship. It gives humans and AI agents a shared vocabulary ("what exists → how users reach it → what proves it works") so agents verify real user behavior instead of guessing.

| Feature | User Entrypoint / Route | Verification Command / Selector | Proof of Working |
| :--- | :--- | :--- | :--- |
| Example: Settings modal | Sidebar → `Settings` button (`[aria-label="Settings"]`) | `pnpm verify:ui --feature settings` | Modal opens, theme toggle persists after reload, screenshot `proof.png` |
| Example: Login API | `POST /api/auth/login` | `uv run pytest tests/test_auth.py` | Returns `200` with token on valid creds; `429` after rate-limit threshold |
