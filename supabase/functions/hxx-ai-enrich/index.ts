import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") ?? "";
const AI_MODEL = Deno.env.get("HXX_AI_MODEL") ?? "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: cors });

async function adminUser(req: Request) {
  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ") || !SUPABASE_URL || !ANON_KEY) return null;
  const response = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: ANON_KEY, Authorization: authorization },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) return null;
  const user = await response.json();
  const meta = user.app_metadata || {};
  return meta.role === "admin" || (Array.isArray(meta.roles) && meta.roles.includes("admin")) ? user : null;
}

const CATEGORIES = ["Phim ngắn", "Giải trí", "Âm nhạc", "Phỏng vấn", "Khác"] as const;
const MAX_TEXT = 6000;

function cleanText(value: unknown, max = 1200) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function validateResult(value: any) {
  const category = CATEGORIES.includes(value?.category) ? value.category : "Khác";
  const tags = Array.isArray(value?.tags)
    ? [...new Set(value.tags.map((tag: unknown) => cleanText(tag, 48)).filter(Boolean))].slice(0, 12)
    : [];
  const summary = cleanText(value?.summary, 320);
  const validRiskFlags = Array.isArray(value?.risk_flags) &&
    value.risk_flags.every((flag: unknown) => Boolean(cleanText(flag, 64)));
  const riskFlags = Array.isArray(value?.risk_flags)
    ? [...new Set(value.risk_flags.map((flag: unknown) => cleanText(flag, 64)).filter(Boolean))].slice(0, 8)
    : [];
  const requestedReview = ["metadata_ok", "needs_review", "block_metadata"].includes(value?.review)
    ? value.review : "needs_review";
  const review = (!validRiskFlags || riskFlags.length > 0) && requestedReview === "metadata_ok" ? "needs_review" : requestedReview;
  const confidence = Number(value?.confidence);
  const workflowTemplate = {
    name: cleanText(value?.workflow_template?.name, 80) || "HXX metadata enrichment",
    trigger: "video_metadata_imported",
    steps: Array.isArray(value?.workflow_template?.steps)
      ? value.workflow_template.steps.map((step: unknown) => cleanText(step, 120)).filter(Boolean).slice(0, 6)
      : ["Normalize metadata", "Apply labels", "Run safety checks", "Record audit result"],
    requiresHumanApproval: true
  };
  return {
    category, tags, summary, review, risk_flags: riskFlags,
    confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0,
    workflow_template: workflowTemplate,
    rights_decision: "not_evaluated",
    publication_decision: "not_authorized"
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!await adminUser(req)) return json({ error: "Admin authentication required" }, 401);
  if (!OPENAI_API_KEY || !AI_MODEL) return json({ error: "AI is not configured. Set OPENAI_API_KEY and HXX_AI_MODEL as server secrets." }, 503);

  try {
    const body = await req.json();
    const title = cleanText(body?.title, 300);
    const description = cleanText(body?.description, MAX_TEXT);
    const sourceTags = Array.isArray(body?.tags) ? body.tags.map((tag: unknown) => cleanText(tag, 48)).filter(Boolean).slice(0, 30) : [];
    if (!title) return json({ error: "title is required" }, 400);

    const systemPrompt = [
      "You are HXX's metadata classifier. Process metadata only; do not infer facts that are not stated.",
      "Return one JSON object with category, tags, summary, review, risk_flags, confidence, workflow_template.",
      "Allowed categories: Phim ngắn, Giải trí, Âm nhạc, Phỏng vấn, Khác.",
      "Write neutral, non-graphic Vietnamese metadata. Do not generate sexualized copy.",
      "If text suggests a minor, uncertain age, coercion, non-consent, hidden-camera abuse, trafficking, or exploitation, set review=block_metadata and add a concise risk flag.",
      "If uncertain or ambiguous, set review=needs_review. Only metadata_ok is a low-risk metadata classification, never a legal or publication approval.",
      "Do not decide copyright, license validity, performer age, consent validity, or stream authorization.",
      "Workflow template steps must be safe, reversible metadata operations only. Never generate executable code or deployment commands."
    ].join(" ");
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer " + OPENAI_API_KEY, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        model: AI_MODEL,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: JSON.stringify({ title, description, source_tags: sourceTags }) }
        ]
      })
    });
    if (!response.ok) return json({ error: "AI provider request failed", provider_status: response.status }, 502);
    const result = await response.json();
    const content = result?.choices?.[0]?.message?.content;
    if (typeof content !== "string") return json({ error: "AI returned no structured result" }, 502);
    let parsed: unknown;
    try { parsed = JSON.parse(content); } catch { return json({ error: "AI returned invalid JSON" }, 502); }
    return json({ ok: true, enrichment: validateResult(parsed), model: AI_MODEL, generated_at: new Date().toISOString() });
  } catch {
    return json({ error: "AI enrichment failed safely" }, 500);
  }
});
