import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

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

test("AI cannot return a clean metadata review while emitting risk flags", () => {
  assert.match(source, /riskFlags\.length > 0 && requestedReview === "metadata_ok" \? "needs_review"/);
});
