import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";

const source = await readFile(new URL("../supabase/functions/hxx-ai-enrich/index.ts", import.meta.url), "utf8");

test("AI enrichment is admin-only and fails closed without server-side credentials", () => {
  assert.match(source, /adminUser\(req\)/);
  assert.match(source, /OPENAI_API_KEY/);
  assert.match(source, /HXX_AI_MODEL/);
  assert.match(source, /AI is not configured/);
});

test("AI may label and review metadata but cannot authorize rights or playback", () => {
  assert.match(source, /rights_decision: "not_evaluated"/);
  assert.match(source, /publication_decision: "not_authorized"/);
  assert.match(source, /requiresHumanApproval: true/);
  assert.match(source, /Never generate executable code or deployment commands/);
});

test("AI output is bounded and restricted to the allowlisted category set", () => {
  assert.match(source, /CATEGORIES = \["Phim ngắn", "Giải trí", "Âm nhạc", "Phỏng vấn", "Khác"\]/);
  assert.match(source, /slice\(0, 12\)/);
  assert.match(source, /cleanText\(value\?\.summary, 320\)/);
  assert.match(source, /slice\(0, 8\)/);
});

test("AI fails closed on malformed or nonempty risk flags while preserving explicit blocks", async () => {
  let handler;
  let modelResult;
  const env = { SUPABASE_URL: "https://test.invalid", SUPABASE_ANON_KEY: "anon", OPENAI_API_KEY: "synthetic", HXX_AI_MODEL: "test-model" };
  runInNewContext(stripTypeScriptTypes(source.replace(/^import .*;$/gm, "")), {
    Deno: { env: { get: (key) => env[key] }, serve: (fn) => { handler = fn; } },
    AbortSignal, Response,
    fetch: async (url) => Response.json(url.endsWith("/auth/v1/user")
      ? { app_metadata: { role: "admin" } }
      : { choices: [{ message: { content: JSON.stringify(modelResult) } }] })
  });

  for (const [review, flags, expected] of [
    ["metadata_ok", [], "metadata_ok"],
    ["metadata_ok", ["risk"], "needs_review"],
    ["metadata_ok", "risk", "needs_review"],
    ["metadata_ok", [42], "needs_review"],
    ["block_metadata", "risk", "block_metadata"]
  ]) {
    modelResult = { review, risk_flags: flags };
    const response = await handler(new Request("https://test.invalid", {
      method: "POST", headers: { Authorization: "Bearer test" }, body: JSON.stringify({ title: "Example" })
    }));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).enrichment.review, expected);
  }
});
