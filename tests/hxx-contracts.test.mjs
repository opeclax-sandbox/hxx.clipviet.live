import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync("supabase/migrations/20261213133000_create_hxx_contracts.sql", "utf8");
const auditMigration = readFileSync("supabase/migrations/20261218100000_audit_hxx_contract_mutations.sql", "utf8");
const api = readFileSync("supabase/functions/hxx-contracts/index.ts", "utf8");
const ui = readFileSync("contracts.html", "utf8");

test("contract tables are protected by RLS and admin-only policies", () => {
  assert.match(migration, /alter table public\.hxx_contracts enable row level security/i);
  assert.match(migration, /alter table public\.hxx_contract_audit_events enable row level security/i);
  assert.match(migration, /private\.is_admin\(\)/i);
  assert.match(migration, /revoke all on public\.hxx_contracts from public, anon/i);
  assert.match(migration, /revoke all on public\.hxx_contract_audit_events from public, anon/i);
  assert.match(migration, /grant select on public\.hxx_contracts to authenticated/i);
  assert.doesNotMatch(migration, /grant select, insert, update, delete on public\.hxx_contracts to authenticated/i);
});

test("contract records cannot grant video publication or playback permission", () => {
  assert.match(migration, /publication_authorized boolean not null default false check \(publication_authorized = false\)/i);
  assert.match(migration, /playback_authorized boolean not null default false check \(playback_authorized = false\)/i);
  assert.match(api, /publication_authorized: false/);
  assert.match(api, /playback_authorized: false/);
  assert.match(api, /Hợp đồng này không tự cấp quyền đăng, phân phối, phát trực tuyến/i);
});

test("API requires admin app_metadata and rejects client-side signed transitions", () => {
  assert.match(api, /meta\.role === "admin"/);
  assert.match(api, /meta\.roles\.includes\("admin"\)/);
  assert.match(api, /next === "signed"/);
  assert.match(api, /not enabled in this MVP/i);
});

test("signature status reports remain unverified and auditable", () => {
  assert.match(api, /signature_status_source: "admin_reported"/);
  assert.match(api, /signature_verified_at: null/);
  assert.match(auditMigration, /signature_status_reported/);
  assert.match(api, /Contract remains unsigned/);
});

test("draft workflow validates required information and version conflicts", () => {
  assert.match(api, /requiredReadyFields/);
  assert.match(api, /Missing required information/);
  assert.match(api, /Version conflict/);
  assert.match(api, /validateTerm/);
});

test("admin interface supports create, edit, review, signature tracking and audit", () => {
  assert.match(ui, /Tạo hợp đồng/);
  assert.match(ui, /Lưu thay đổi/);
  assert.match(ui, /function renderWorkflow/);
  assert.match(ui, /Theo dõi chữ ký điện tử/);
  assert.match(ui, /Nhật ký kiểm toán/);
  assert.match(ui, /Lưu trạng thái được báo cáo/);
});

test("drafts may be incomplete, but review readiness checks required fields and calendar dates", () => {
  assert.doesNotMatch(ui, / required(?:[ >])/);
  assert.match(api, /toISOString\(\)\.slice\(0, 10\) !== date/);
  assert.match(api, /Mã tham chiếu tác phẩm/);
});
