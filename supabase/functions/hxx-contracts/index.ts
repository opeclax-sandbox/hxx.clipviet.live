import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { Ajv2020 } from "npm:ajv@8.20.0/dist/2020.js";
import intakeSchema from "../../../schemas/contract-draft.schema.json" with { type: "json" };

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json"
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: cors });
const now = () => new Date().toISOString();
const allowedStatuses = new Set(["draft","needs_information","ready_for_review","legal_review","awaiting_signatures","rejected","expired","revoked","blocked_safety_review"]);
const transitions: Record<string, string[]> = {
  draft: ["needs_information","ready_for_review","rejected","blocked_safety_review"],
  needs_information: ["draft","ready_for_review","rejected","blocked_safety_review"],
  ready_for_review: ["needs_information","legal_review","rejected","blocked_safety_review"],
  legal_review: ["needs_information","awaiting_signatures","rejected","blocked_safety_review"],
  awaiting_signatures: ["expired","revoked","rejected"],
  rejected: [],
  expired: [],
  revoked: [],
  blocked_safety_review: []
};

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

async function rest(path: string, init: RequestInit = {}) {
  if (!SERVICE_KEY || !SUPABASE_URL) throw new Error("Contract storage is not configured.");
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: "Bearer " + SERVICE_KEY,
      "Content-Type": "application/json",
      ...(init.headers || {})
    },
    signal: AbortSignal.timeout(12000)
  });
  const raw = await response.text();
  let data: any = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = { message: raw }; }
  if (!response.ok) throw new Error(data?.message || data?.hint || ("Database HTTP " + response.status));
  return data;
}

function clean(value: unknown, max = 4000): string {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max)
    : "";
}
function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function boundedObject(value: unknown, maxBytes = 24000): Record<string, unknown> {
  if (!isObject(value) || new TextEncoder().encode(JSON.stringify(value)).length > maxBytes) throw new Error("Contract section must be a JSON object under 24 KB.");
  return value;
}
function boundedArray(value: unknown, maxBytes = 24000): unknown[] {
  if (!Array.isArray(value) || new TextEncoder().encode(JSON.stringify(value)).length > maxBytes) throw new Error("Evidence must be a JSON array under 24 KB.");
  return value;
}
function dateValue(value: unknown): string {
  const date = clean(value, 40);
  if (!date) return "";
  const parsed = new Date(date + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new Error("Dates must be valid calendar dates in YYYY-MM-DD format.");
  return date;
}
function validateTerm(term: Record<string, unknown>) {
  const start = dateValue(term.start_date);
  const end = dateValue(term.end_date);
  if (start && end && Date.parse(end + "T00:00:00Z") <= Date.parse(start + "T00:00:00Z")) throw new Error("End date must be after start date.");
}
const intakeValidator = new Ajv2020({ allErrors: true, strictRequired: true })
  .addFormat("date", (value: string) => {
    try { return dateValue(value) === value && value !== ""; } catch { return false; }
  })
  .compile(intakeSchema);

function requiredReadyFields(row: any): string[] {
  const { termination_notice_days, takedown_deadline_hours, ...term } = row.term;
  const { amount, currency, revenue_share_percent, ...compensation } = row.compensation;
  // The editor has historically stored blank optional numeric fields as null.
  if (termination_notice_days != null) term.termination_notice_days = termination_notice_days;
  if (takedown_deadline_hours != null) term.takedown_deadline_hours = takedown_deadline_hours;
  if (amount != null) compensation.amount = amount;
  if (currency !== undefined && currency !== "") compensation.currency = currency;
  if (revenue_share_percent != null) compensation.revenue_share_percent = revenue_share_percent;

  const intake = {
    licensor: row.licensor, licensee: row.licensee, work: row.work, rights: row.rights,
    term, compensation, evidence: row.evidence,
    governing_law: row.clauses.governing_law, dispute_resolution: row.clauses.dispute_resolution,
    special_terms: row.clauses.special_terms
  };
  const missing: string[] = [];
  // Treat whitespace-only required strings as empty while preserving all other input.
  const normalized = JSON.parse(JSON.stringify(intake, (_key, value) =>
    typeof value === "string" && !clean(value) ? "" : value));
  if (!intakeValidator(normalized)) {
    for (const error of intakeValidator.errors ?? []) {
      const field = error.params.missingProperty ?? error.params.additionalProperty;
      const path = error.instancePath + (field ? "/" + field : "");
      const label = path === "/work/work_reference" ? "Mã tham chiếu tác phẩm" : path || "/";
      missing.push(label + " " + error.message);
    }
  }
  if (!row.evidence.length) missing.push("Bằng chứng quyền");
  for (const field of ["media", "territories"]) {
    if (Array.isArray(row.rights[field]) && row.rights[field].some((item: unknown) => !clean(item))) {
      missing.push("/rights/" + field + " must contain nonblank entries");
    }
  }
  try { validateTerm(term); } catch (error) {
    if (!missing.length && error instanceof Error) missing.push(error.message);
  }
  return missing;
}
function renderDraft(row: any): string {
  const missing = "[CẦN BỔ SUNG / XÁC MINH]";
  const unicodeText = (value: unknown, max: number) => Array.from(clean(value, max * 2)).slice(0, max).join("");
  const v = (value: unknown, unicode = false) => typeof value === "number" && Number.isFinite(value)
    ? String(value) : (unicode ? unicodeText(value, 1000) : clean(value, 1000)) || missing;
  const list = (value: unknown, format = (item: unknown) => clean(item, 200)) => (Array.isArray(value) ? value.map(format).filter(Boolean).join(", ") : "") || missing;
  return [
    "BẢN DỰ THẢO HỢP ĐỒNG CẤP PHÉP NỘI DUNG",
    "Mã hợp đồng: " + row.contract_number,
    "Trạng thái: DỰ THẢO — CHƯA CÓ HIỆU LỰC, CHƯA ĐƯỢC KÝ",
    "",
    "1. CÁC BÊN",
    "Bên cấp quyền: " + v(row.licensor?.legal_name) + "; loại chủ thể: " + v(row.licensor?.entity_type) + "; thẩm quyền: " + v(row.licensor?.authorized_signatory) + "; địa chỉ thông báo: " + v(row.licensor?.notice_address, true),
    "Bên nhận quyền: " + v(row.licensee?.legal_name) + "; loại chủ thể: " + v(row.licensee?.entity_type) + "; người ký dự kiến: " + v(row.licensee?.authorized_signatory) + "; địa chỉ thông báo: " + v(row.licensee?.notice_address, true),
    "",
    "2. TÁC PHẨM VÀ CĂN CỨ QUYỀN",
    "Tác phẩm: " + v(row.work?.title) + "; chủ thể quyền được khai báo: " + v(row.work?.rights_holder_name) + "; mã/tham chiếu tác phẩm: " + v(row.work?.work_reference, true),
    "Tài liệu chứng minh được khai báo: " + list((row.evidence || []).map((e: any) => e?.reference || e?.kind), item => unicodeText(item, 1000)),
    "",
    "3. PHẠM VI CẤP PHÉP",
    "Phương tiện: " + list(row.rights?.media) + "; nền tảng: " + list(row.rights?.platforms) + "; lãnh thổ: " + list(row.rights?.territories) + "; ngôn ngữ: " + list(row.rights?.languages),
    "Tính độc quyền: " + v(row.rights?.exclusivity) + "; chỉnh sửa/phái sinh: " + v(row.rights?.derivative_edits) + "; quảng bá: " + v(row.rights?.promotional_use) + "; cấp phép lại: " + v(row.rights?.sublicensing) + "; khai thác thương mại: " + v(row.rights?.monetization),
    "",
    "4. THỜI HẠN",
    "Từ " + v(row.term?.start_date) + " đến " + v(row.term?.end_date) + "; gia hạn: " + v(row.term?.renewal) + "; thông báo chấm dứt (ngày): " + v(row.term?.termination_notice_days) + "; thời hạn gỡ bỏ (giờ): " + v(row.term?.takedown_deadline_hours),
    "",
    "5. PHÍ VÀ THANH TOÁN",
    "Mô hình: " + v(row.compensation?.model) + "; số tiền: " + v(row.compensation?.amount) + " " + v(row.compensation?.currency) + "; chia sẻ doanh thu (%): " + v(row.compensation?.revenue_share_percent) + "; chu kỳ đối soát: " + v(row.compensation?.accounting_frequency),
    "",
    "6. CAM KẾT, BẢO MẬT VÀ TRÁCH NHIỆM",
    "Các bên cần được chuyên viên pháp lý bổ sung và rà soát cam kết về thẩm quyền cấp quyền, phạm vi quyền, khiếu nại của bên thứ ba, bồi thường, giới hạn trách nhiệm, bảo mật, dữ liệu cá nhân và nghĩa vụ tuân thủ pháp luật.",
    "",
    "7. CHẤM DỨT VÀ GIẢI QUYẾT TRANH CHẤP",
    "Luật điều chỉnh: " + v(row.clauses?.governing_law) + "; cơ chế giải quyết tranh chấp: " + v(row.clauses?.dispute_resolution, true) + ".",
    "",
    "8. ĐIỀU KHOẢN BỔ SUNG",
    (Array.isArray(row.clauses?.special_terms)
      ? row.clauses.special_terms.map((term: unknown) => unicodeText(term, 2000)).filter(Boolean).join(", ")
      : "") || missing,
    "",
    "9. KÝ KẾT",
    "ĐẠI DIỆN BÊN CẤP QUYỀN: ____________________    ĐẠI DIỆN BÊN NHẬN QUYỀN: ____________________",
    "",
    "CẢNH BÁO: Đây là bản nháp hỗ trợ soạn thảo, không phải tư vấn pháp lý hoặc bằng chứng xác nhận quyền sở hữu/cấp phép. Các thông tin và tài liệu do người dùng khai báo chưa được hệ thống xác minh độc lập. Chỉ sử dụng sau khi chuyên viên có thẩm quyền rà soát và các bên ký hợp lệ.",
    "Hợp đồng này không tự cấp quyền đăng, phân phối, phát trực tuyến hoặc truy cập nguồn video. Quyết định publication/playback nằm trong hệ thống quyền riêng biệt của HXX."
  ].join("\n");
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!["GET", "POST"].includes(req.method)) return json({ error: "Method not allowed" }, 405);
  const user = await adminUser(req);
  if (!user) return json({ error: "Admin authentication required" }, 401);

  try {
    if (req.method === "GET") {
      const url = new URL(req.url);
      const id = url.searchParams.get("id");
      if (id) {
        const rows = await rest("hxx_contracts?select=*&id=eq." + encodeURIComponent(id) + "&limit=1");
        if (!rows?.[0]) return json({ error: "Contract not found" }, 404);
        const events = await rest("hxx_contract_audit_events?select=id,event_type,from_status,to_status,contract_version,details,created_at&contract_id=eq." + encodeURIComponent(id) + "&order=created_at.desc&limit=100");
        return json({ contract: rows[0], audit: events || [] });
      }
      const status = url.searchParams.get("status");
      const query = "hxx_contracts?select=id,contract_number,status,version,licensor,licensee,work,term,signature_provider,signature_envelope_id,signature_status,signature_status_source,updated_at,created_at&order=updated_at.desc&limit=100" +
        (status && allowedStatuses.has(status) ? "&status=eq." + encodeURIComponent(status) : "");
      return json({ contracts: await rest(query) || [] });
    }

    const raw = await req.text();
    if (raw.length > 100_000) return json({ error: "Request too large" }, 413);
    const body = JSON.parse(raw || "{}");
    if (!isObject(body)) return json({ error: "Invalid request body" }, 400);
    const action = clean(body.action, 40);

    if (action === "create") {
      const id = crypto.randomUUID();
      const contractNumber = "HXX-" + new Date().toISOString().slice(0,10).replaceAll("-","") + "-" + id.slice(0,8).toUpperCase();
      const row: any = {
        id, contract_number: contractNumber, status: "draft", version: 1,
        licensor: boundedObject(body.licensor), licensee: boundedObject(body.licensee),
        work: boundedObject(body.work), rights: boundedObject(body.rights),
        term: boundedObject(body.term), compensation: boundedObject(body.compensation || {}),
        evidence: boundedArray(body.evidence || []), clauses: boundedObject(body.clauses || {}),
        notes: clean(body.notes, 5000), created_by: user.id, updated_by: user.id,
        publication_authorized: false, playback_authorized: false
      };
      validateTerm(row.term);
      row.draft_document = renderDraft(row);
      const created = await rest("hxx_contracts", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(row) });

      return json({ contract: created?.[0] || row }, 201);
    }

    const id = clean(body.id, 80);
    if (!id) return json({ error: "Contract id is required" }, 400);
    const currentRows = await rest("hxx_contracts?select=*&id=eq." + encodeURIComponent(id) + "&limit=1");
    const current = currentRows?.[0];
    if (!current) return json({ error: "Contract not found" }, 404);
    if (Number(body.expected_version) !== Number(current.version)) return json({ error: "Version conflict. Reload the contract before editing." }, 409);

    if (action === "update") {
      if (!["draft","needs_information"].includes(current.status)) return json({ error: "Only draft or needs_information contracts can be edited." }, 409);
      const row: any = {
        licensor: boundedObject(body.licensor), licensee: boundedObject(body.licensee),
        work: boundedObject(body.work), rights: boundedObject(body.rights),
        term: boundedObject(body.term), compensation: boundedObject(body.compensation || {}),
        evidence: boundedArray(body.evidence || []), clauses: boundedObject(body.clauses || {}),
        notes: clean(body.notes, 5000), updated_by: user.id, version: Number(current.version) + 1
      };
      validateTerm(row.term);
      row.draft_document = renderDraft({ ...current, ...row });
      const updated = await rest("hxx_contracts?id=eq." + encodeURIComponent(id) + "&version=eq." + encodeURIComponent(String(current.version)), {
        method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(row)
      });
      if (!updated?.[0]) return json({ error: "Version conflict. Reload the contract." }, 409);

      return json({ contract: updated[0] });
    }

    if (action === "transition") {
      const next = clean(body.status, 40);
      if (!allowedStatuses.has(next) || next === "signed") return json({ error: "Invalid status transition. Signed requires a verified e-signature provider callback and is not enabled in this MVP." }, 400);
      if (!(transitions[current.status] || []).includes(next)) return json({ error: "Transition not allowed: " + current.status + " → " + next }, 409);
      if (next === "ready_for_review") {
        const missing = requiredReadyFields(current);
        if (missing.length) return json({ error: "Missing required information", missing }, 422);
      }
      const update: any = { status: next, version: Number(current.version) + 1, updated_by: user.id };
      if (next === "legal_review") { update.reviewed_by = user.id; update.reviewed_at = now(); }
      const updated = await rest("hxx_contracts?id=eq." + encodeURIComponent(id) + "&version=eq." + encodeURIComponent(String(current.version)), {
        method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(update)
      });
      if (!updated?.[0]) return json({ error: "Version conflict. Reload the contract." }, 409);

      return json({ contract: updated[0] });
    }

    if (action === "signature_report") {
      const signatureStatus = clean(body.signature_status, 40);
      const allowed = new Set(["sent","partially_signed","completed_reported","declined","expired","voided"]);
      if (current.status !== "awaiting_signatures" || !allowed.has(signatureStatus)) return json({ error: "Signature status can only be reported for contracts awaiting signatures." }, 409);
      const update = {
        signature_provider: clean(body.signature_provider, 120),
        signature_envelope_id: clean(body.signature_envelope_id, 200),
        signature_status: signatureStatus,
        signature_status_source: "admin_reported",
        signature_verified_at: null,
        version: Number(current.version) + 1,
        updated_by: user.id
      };
      const updated = await rest("hxx_contracts?id=eq." + encodeURIComponent(id) + "&version=eq." + encodeURIComponent(String(current.version)), {
        method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(update)
      });
      if (!updated?.[0]) return json({ error: "Version conflict. Reload the contract." }, 409);

      return json({ contract: updated[0], warning: "Signature status is an admin-reported value, not a verified provider callback. Contract remains unsigned." });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Contract request failed safely" }, 400);
  }
});
