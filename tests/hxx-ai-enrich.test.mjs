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

async function enrichmentRequest({
  user = { app_metadata: { roles: ["admin"] } },
  credentials = { OPENAI_API_KEY: "test-key", HXX_AI_MODEL: "test-model" },
  input = { title: "Studio interview" },
  provider = Response.json({ choices: [{ message: { content: "{}" } }] })
} = {}) {
  const env = {
    SUPABASE_URL: "https://supabase.example",
    SUPABASE_ANON_KEY: "test-anon",
    ...credentials
  };
  let handler;
  const providerRequests = [];
  // Evaluate the Edge Function with only its Deno entry point and network replaced.
  runInNewContext(stripTypeScriptTypes(source.replace(/^import "jsr:[^"]+";\r?\n/, "")), {
    Deno: { env: { get: (key) => env[key] }, serve: (fn) => { handler = fn; } },
    Response, AbortSignal,
    async fetch(url, options) {
      if (url === "https://supabase.example/auth/v1/user") return Response.json(user);
      assert.equal(url, "https://api.openai.com/v1/chat/completions");
      providerRequests.push(JSON.parse(options.body));
      return provider;
    }
  });
  const response = await handler(new Request("https://edge.example/enrich", {
    method: "POST",
    headers: { Authorization: "Bearer test-session" },
    body: JSON.stringify(input)
  }));
  return { status: response.status, body: await response.json(), providerRequests };
}

test("AI does not contact the provider for nonadmins, missing configuration or blank titles", async (t) => {
  for (const [name, options, status] of [
    ["user metadata does not grant admin access", { user: { user_metadata: { role: "admin" } } }, 401],
    ["model missing", { credentials: { OPENAI_API_KEY: "test-key" } }, 503],
    ["title blank after cleanup", { input: { title: " \u0000\n " } }, 400]
  ]) {
    await t.test(name, async () => {
      const result = await enrichmentRequest(options);
      assert.equal(result.status, status);
      assert.deepEqual(result.providerRequests, []);
    });
  }
});

test("AI enrichment bounds input and normalizes model output without granting approval", async () => {
  const tags = Array.from({ length: 15 }, (_, i) => "label " + i);
  const flags = Array.from({ length: 10 }, (_, i) => "flag " + i);
  const content = JSON.stringify({
    category: "unlisted", tags: [" label  0 ", null, "", ...tags],
    summary: "  " + "s".repeat(321), review: "metadata_ok",
    risk_flags: [" flag  0 ", ...flags], confidence: 1.2,
    workflow_template: { name: " Suggested workflow ", trigger: "publish", steps: Array(8).fill(" Review "), requiresHumanApproval: false },
    rights_decision: "approved", publication_decision: "authorized"
  });
  const { status, body, providerRequests } = await enrichmentRequest({
    input: { title: " Studio\u0000 interview ", description: "d".repeat(6001), tags: ["", "  source ", ...Array(30).fill("extra")] },
    provider: Response.json({ choices: [{ message: { content } }] })
  });

  assert.equal(status, 200);
  assert.equal(providerRequests.length, 1);
  assert.deepEqual(JSON.parse(providerRequests[0].messages.find(({ role }) => role === "user").content), {
    title: "Studio interview", description: "d".repeat(6000), source_tags: ["source", ...Array(29).fill("extra")]
  });
  assert.deepEqual(body.enrichment, {
    category: "Khác", tags: tags.slice(0, 12), summary: "s".repeat(320),
    review: "needs_review", risk_flags: flags.slice(0, 8), confidence: 1,
    workflow_template: {
      name: "Suggested workflow", trigger: "video_metadata_imported",
      steps: Array(6).fill("Review"), requiresHumanApproval: true
    },
    rights_decision: "not_evaluated", publication_decision: "not_authorized"
  });
});

test("AI preserves a block decision even if the provider omits risk flags", async () => {
  const content = JSON.stringify({ category: "Phỏng vấn", review: "block_metadata", confidence: -0.1 });
  const { status, body } = await enrichmentRequest({
    provider: Response.json({ choices: [{ message: { content } }] })
  });
  assert.equal(status, 200);
  assert.equal(body.enrichment.category, "Phỏng vấn");
  assert.equal(body.enrichment.review, "block_metadata");
  assert.equal(body.enrichment.confidence, 0);
});

test("AI returns a gateway error instead of enrichment when the provider fails", async (t) => {
  for (const [name, provider] of [
    ["rate limited", new Response("provider internals", { status: 429 })],
    ["no content", Response.json({ choices: [] })],
    ["invalid JSON", Response.json({ choices: [{ message: { content: "plain text" } }] })]
  ]) {
    await t.test(name, async () => {
      const { status, body } = await enrichmentRequest({ provider });
      assert.equal(status, 502);
      assert.equal(typeof body.error, "string");
      assert.equal(body.enrichment, undefined);
      assert.doesNotMatch(body.error, /provider internals/);
    });
  }
});
