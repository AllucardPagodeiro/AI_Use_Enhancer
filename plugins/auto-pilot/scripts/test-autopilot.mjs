#!/usr/bin/env node
// Automated self-test for plugins/auto-pilot/scripts/autopilot.mjs (Claude Code + Antigravity).

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTOPILOT = path.join(__dirname, "autopilot.mjs");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ai-autopilot-test-"));

function runHook(payload, extraEnv = {}) {
  const res = spawnSync(process.execPath, [AUTOPILOT], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    env: { ...process.env, ...extraEnv },
  });
  assert.equal(res.status, 0, `autopilot exited ${res.status}: ${res.stderr}`);
  return JSON.parse(res.stdout.trim());
}

try {
  // 1. Bare code repo -> offers harness on BOTH Claude Code and Antigravity
  const bareRepo = path.join(tmp, "bare-repo");
  fs.mkdirSync(bareRepo, { recursive: true });
  fs.writeFileSync(path.join(bareRepo, "package.json"), "{}");

  const ccStart = runHook({ hook_event_name: "SessionStart", cwd: bareRepo });
  assert.ok(ccStart.hookSpecificOutput.additionalContext.includes("starter harness"));

  const agyStart = runHook({ hookEventName: "SessionStart", workspacePaths: [bareRepo] });
  assert.ok(agyStart.injectSteps[0].systemMessage.systemMessage.includes("starter harness"));

  // 2. Repo with CLAUDE.md -> silent; repo with .codegraph/graph.json -> surfaces Local Code Graph hint
  const configuredRepo = path.join(tmp, "configured-repo");
  fs.mkdirSync(configuredRepo, { recursive: true });
  fs.writeFileSync(path.join(configuredRepo, "package.json"), "{}");
  fs.writeFileSync(path.join(configuredRepo, "CLAUDE.md"), "# Rules\n");
  assert.deepEqual(runHook({ hook_event_name: "SessionStart", cwd: configuredRepo }), {});

  fs.mkdirSync(path.join(configuredRepo, ".codegraph"), { recursive: true });
  fs.writeFileSync(path.join(configuredRepo, ".codegraph", "graph.json"), "{}");
  const cgStart = runHook({ hookEventName: "SessionStart", workspacePaths: [configuredRepo] });
  assert.ok(cgStart.injectSteps[0].systemMessage.systemMessage.includes("Local Code Graph detected"));

  // 3. Claude Code transcript bloat -> reminds once, stays silent on repeat, re-arms after /compact shrink
  const ccTranscript = path.join(tmp, "cc.jsonl");
  const ccId = `test-cc-${Date.now()}`;
  fs.writeFileSync(ccTranscript, "x".repeat(200_000));
  const firstNotice = runHook({ hook_event_name: "UserPromptSubmit", session_id: ccId, transcript_path: ccTranscript });
  assert.ok(firstNotice.systemMessage.includes("/compact"));
  const secondSilent = runHook({ hook_event_name: "UserPromptSubmit", session_id: ccId, transcript_path: ccTranscript });
  assert.deepEqual(secondSilent, {});
  // Simulate /compact shrinking transcript
  fs.writeFileSync(ccTranscript, "x".repeat(20_000));
  assert.deepEqual(runHook({ hook_event_name: "UserPromptSubmit", session_id: ccId, transcript_path: ccTranscript }), {});
  // Grow again -> should fire again
  fs.writeFileSync(ccTranscript, "x".repeat(200_000));
  const rearmedNotice = runHook({ hook_event_name: "UserPromptSubmit", session_id: ccId, transcript_path: ccTranscript });
  assert.ok(rearmedNotice.systemMessage.includes("/compact"));

  // 4. Antigravity PreInvocation -> empty systemMessage + user_markdown (0 model tokens) at tightened 35+ steps
  const agyTranscript = path.join(tmp, "agy.jsonl");
  const agyId = `test-agy-${Date.now()}`;
  fs.writeFileSync(agyTranscript, "x".repeat(130_000));
  const agyNotice = runHook({
    hookEventName: "PreInvocation",
    conversationId: agyId,
    initialNumSteps: 36,
    transcriptPath: agyTranscript,
  });
  assert.equal(agyNotice.injectSteps[0].systemMessage.systemMessage, "");
  assert.ok(agyNotice.injectSteps[0].systemMessage.metadata.user_markdown.includes("/compact"));

  // 5. Heavy active-token intensity triggers early /compact even under step/byte floor
  const heavyTranscript = path.join(tmp, "heavy.jsonl");
  const heavyId = `test-heavy-${Date.now()}`;
  const heavyLines = Array.from({ length: 5 }, () =>
    JSON.stringify({ model: "gemini-4-neon-xhigh", input_tokens: 34_000, output_tokens: 2_500 })
  ).join("\n");
  fs.writeFileSync(heavyTranscript, heavyLines + "\n");
  const heavyNotice = runHook({
    hookEventName: "PreInvocation",
    conversationId: heavyId,
    initialNumSteps: 10,
    transcriptPath: heavyTranscript,
  });
  assert.ok(heavyNotice.injectSteps[0].systemMessage.metadata.user_markdown.includes("active tok/call"));

  // 6. Selective offload drift nudge: silent on small cohesive low-context Frontier runs, fires on heavy-context loops
  const smallCohesiveTranscript = path.join(tmp, "cohesive.jsonl");
  const cohesiveId = `test-cohesive-${Date.now()}`;
  const smallFrontierLines = Array.from({ length: 10 }, () =>
    JSON.stringify({ model: "gemini-4-neon-xhigh", input_tokens: 5_000, output_tokens: 700 })
  ).join("\n");
  fs.writeFileSync(smallCohesiveTranscript, smallFrontierLines + "\n");
  assert.deepEqual(
    runHook({ hookEventName: "PreInvocation", conversationId: cohesiveId, initialNumSteps: 10, transcriptPath: smallCohesiveTranscript }),
    {}
  );

  const driftTranscript = path.join(tmp, "drift.jsonl");
  const driftId = `test-drift-${Date.now()}`;
  const frontierLines = Array.from({ length: 11 }, () =>
    JSON.stringify({ model: "gemini-4-neon-xhigh", input_tokens: 18_500, output_tokens: 1_500 })
  ).join("\n");
  fs.writeFileSync(driftTranscript, frontierLines + "\n");
  const driftNotice = runHook({
    hookEventName: "PreInvocation",
    conversationId: driftId,
    initialNumSteps: 12,
    transcriptPath: driftTranscript,
  });
  assert.ok(driftNotice.injectSteps[0].systemMessage.metadata.user_markdown.includes("delegate selectively"));
  // Repeat call must stay silent (nudge once per session)
  assert.deepEqual(
    runHook({ hookEventName: "PreInvocation", conversationId: driftId, initialNumSteps: 13, transcriptPath: driftTranscript }),
    {}
  );

  const balancedTranscript = path.join(tmp, "balanced.jsonl");
  const balId = `test-bal-${Date.now()}`;
  fs.writeFileSync(
    balancedTranscript,
    frontierLines + "\n" + JSON.stringify({ model: "gemini-4-neon-xhigh", input_tokens: 4_000, output_tokens: 500, tool_calls: [{ name: "invoke_subagent" }] }) + "\n"
  );
  assert.deepEqual(
    runHook({ hookEventName: "PreInvocation", conversationId: balId, initialNumSteps: 12, transcriptPath: balancedTranscript }),
    {}
  );

  // 7. JIT Slash-Skill Router on Antigravity (PT-BR without accents, invocationNum === 0 only, debounced per session)
  const fakeHome = path.join(tmp, "fake-home");
  const agyChromeSkill = path.join(fakeHome, ".gemini", "config", "plugins", "modern-web-guidance-plugin", "skills", "chrome-extensions", "SKILL.md");
  const ccSecSkill = path.join(fakeHome, ".claude", "skills", "security-audit", "SKILL.md");
  const ccHumSkill = path.join(fakeHome, ".claude", "skills", "humanizer", "SKILL.md");
  for (const f of [agyChromeSkill, ccSecSkill, ccHumSkill]) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, "---\nname: test\ndisable-model-invocation: true\n---\n");
  }

  const skillTranscript = path.join(tmp, "agy-skill.jsonl");
  const agySkillId = `test-agyskill-${Date.now()}`;
  fs.writeFileSync(
    skillTranscript,
    JSON.stringify({
      step_index: 1,
      type: "USER_INPUT",
      source: "USER_EXPLICIT",
      content: "<USER_REQUEST>\npreciso criar uma extensao do chrome usando manifest v3\n</USER_REQUEST>\n<ADDITIONAL_METADATA>now</ADDITIONAL_METADATA>",
    }) + "\n"
  );
  // invocationNum > 0 (follow-up after tool call) must NOT fire skill router
  assert.deepEqual(
    runHook(
      { hookEventName: "PreInvocation", conversationId: agySkillId, invocationNum: 2, initialNumSteps: 3, transcriptPath: skillTranscript },
      { AI_ENHANCER_HOME: fakeHome }
    ),
    {}
  );
  // invocationNum === 0 fires once with exact verified SKILL.md path + user_markdown badge
  const agySkillHit = runHook(
    { hookEventName: "PreInvocation", conversationId: agySkillId, invocationNum: 0, initialNumSteps: 1, transcriptPath: skillTranscript },
    { AI_ENHANCER_HOME: fakeHome }
  );
  assert.ok(agySkillHit.injectSteps[0].systemMessage.systemMessage.includes("/chrome-extensions"));
  assert.ok(agySkillHit.injectSteps[0].systemMessage.systemMessage.includes("chrome-extensions"));
  assert.ok(agySkillHit.injectSteps[0].systemMessage.metadata.user_markdown.includes("/chrome-extensions"));
  // Repeat on same prompt or same skill later in session stays silent (debounced)
  fs.appendFileSync(
    skillTranscript,
    JSON.stringify({ step_index: 5, type: "USER_INPUT", source: "USER_EXPLICIT", content: "<USER_REQUEST>\najusta o manifest v3 da extensao do chrome\n</USER_REQUEST>" }) + "\n"
  );
  assert.deepEqual(
    runHook(
      { hookEventName: "PreInvocation", conversationId: agySkillId, invocationNum: 0, initialNumSteps: 5, transcriptPath: skillTranscript },
      { AI_ENHANCER_HOME: fakeHome }
    ),
    {}
  );

  // 8. JIT Slash-Skill Router on Claude Code: bilingual multi-hit, explicit /slash skip, uninstalled skip, zero false-positives
  const ccSkillId = `test-ccskill-${Date.now()}`;
  // Explicit /slash command -> skip (user already invoked it)
  assert.deepEqual(
    runHook(
      { hook_event_name: "UserPromptSubmit", session_id: ccSkillId, prompt: "/security-audit check auth" },
      { AI_ENHANCER_HOME: fakeHome }
    ),
    {}
  );
  // Unrelated ordinary prompt -> silent (0 tokens)
  assert.deepEqual(
    runHook(
      { hook_event_name: "UserPromptSubmit", session_id: ccSkillId, prompt: "corrige o bug no botao de login que nao salva o token" },
      { AI_ENHANCER_HOME: fakeHome }
    ),
    {}
  );
  // Matching prompt for uninstalled skill (/release not created in fakeHome) -> silent
  assert.deepEqual(
    runHook(
      { hook_event_name: "UserPromptSubmit", session_id: ccSkillId, prompt: "vamos preparar uma release nova e gerar changelog" },
      { AI_ENHANCER_HOME: fakeHome }
    ),
    {}
  );
  // PT-BR accented multi-skill match (security-audit + humanizer installed in fakeHome)
  const ccMultiHit = runHook(
    { hook_event_name: "UserPromptSubmit", session_id: ccSkillId, prompt: "faz uma auditoria de segurança no auth e humaniza o texto com cara de IA" },
    { AI_ENHANCER_HOME: fakeHome }
  );
  assert.ok(ccMultiHit.hookSpecificOutput.additionalContext.includes("/security-audit"));
  assert.ok(ccMultiHit.hookSpecificOutput.additionalContext.includes("/humanizer"));
  assert.ok(ccMultiHit.hookSpecificOutput.additionalContext.includes("SKILL.md"));

  // 9. Combined /compact + JIT skill match coexist cleanly without shadowing each other
  const comboTranscript = path.join(tmp, "combo.jsonl");
  const comboId = `test-combo-${Date.now()}`;
  fs.writeFileSync(
    comboTranscript,
    "x".repeat(135_000) +
      "\n" +
      JSON.stringify({
        step_index: 40,
        type: "USER_INPUT",
        source: "USER_EXPLICIT",
        content: "<USER_REQUEST>\npreciso criar uma extensão do Chrome MV3\n</USER_REQUEST>",
      }) +
      "\n"
  );
  const comboOut = runHook(
    { hookEventName: "PreInvocation", conversationId: comboId, invocationNum: 0, initialNumSteps: 40, transcriptPath: comboTranscript },
    { AI_ENHANCER_HOME: fakeHome }
  );
  assert.equal(comboOut.injectSteps.length, 2);
  assert.ok(comboOut.injectSteps[0].systemMessage.systemMessage.includes("/chrome-extensions"));
  assert.ok(comboOut.injectSteps[1].systemMessage.metadata.user_markdown.includes("/compact"));

  // 10. Indexed workspace (.codegraph/graph.json) auto-activates /code-graph on natural PT-BR exploration prompts, silent on trivial turns
  const agyCgSkill = path.join(fakeHome, ".gemini", "config", "plugins", "maintainer-ops", "skills", "code-graph", "SKILL.md");
  const agyCgBin = path.join(fakeHome, ".gemini", "config", "scripts", "code-graph.mjs");
  for (const f of [agyCgSkill, agyCgBin]) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, "// stub\n");
  }
  const cgAutoId = `test-cgauto-${Date.now()}`;
  const cgAutoHit = runHook(
    {
      hookEventName: "PreInvocation",
      conversationId: cgAutoId,
      invocationNum: 0,
      initialNumSteps: 1,
      workspacePaths: [configuredRepo],
      prompt: "como funciona o fluxo de pagamento nesse projeto?",
    },
    { AI_ENHANCER_HOME: fakeHome }
  );
  assert.ok(cgAutoHit.injectSteps[0].systemMessage.systemMessage.includes("/code-graph"));
  assert.ok(cgAutoHit.injectSteps[0].systemMessage.systemMessage.includes("code-graph.mjs"));
  // Trivial prompt inside indexed repo stays silent (0 tokens)
  const cgTrivId = `test-cgtriv-${Date.now()}`;
  assert.deepEqual(
    runHook(
      {
        hookEventName: "PreInvocation",
        conversationId: cgTrivId,
        invocationNum: 0,
        initialNumSteps: 1,
        workspacePaths: [configuredRepo],
        prompt: "arruma esse erro de digitacao no titulo",
      },
      { AI_ENHANCER_HOME: fakeHome }
    ),
    {}
  );

  // Cleanup temp state files created by test IDs
  for (const id of [ccId, agyId, heavyId, cohesiveId, driftId, balId, agySkillId, ccSkillId, comboId, cgAutoId, cgTrivId]) {
    fs.rmSync(path.join(os.tmpdir(), `ai-autopilot-${id}.json`), { force: true });
  }

  console.log("ALL 16/16 AUTO-PILOT TESTS PASSED (Claude Code + Antigravity + JIT Skill Router).");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
