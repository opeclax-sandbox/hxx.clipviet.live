import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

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

function element() {
  const classes = new Set();
  return {
    get value() { return this.inputValue ?? ""; },
    set value(value) { this.inputValue = String(value); },
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
      toggle: (name, force) => force ? classes.add(name) : classes.delete(name)
    },
    children: [],
    append(...children) { this.children.push(...children); },
    replaceChildren() { this.children = []; },
    reset() {},
    addEventListener(event, listener) { this["on" + event] = listener; }
  };
}

async function contractPage({
  row,
  listRows = row ? [row] : [],
  session = { access_token: "test-session", user: { app_metadata: { roles: ["admin"] } } },
  respondToDetail = () => Response.json({ contract: row, audit: [] }),
  respondToPost = () => assert.fail("Unexpected contract write")
} = {}) {
  const elements = Object.fromEntries([...ui.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, element()]));
  const signatureSelect = ui.match(/<select\b[^>]*\bid="sig_status"[^>]*>([\s\S]*?)<\/select>/)[1];
  elements.sig_status.options = Array.from(signatureSelect.matchAll(/<option\b[^>]*\bvalue="([^"]+)"/g), ([, value]) => ({ value }));
  const writes = [];
  let reads = 0;
  const script = ui.match(/<script>([\s\S]*?)<\/script>/)[1];
  await runInNewContext(script, {
    document: { getElementById: (id) => elements[id], createElement: element, querySelector: () => null },
    window: { supabase: { createClient: () => ({ auth: { getSession: async () => ({ data: { session } }) } }) } },
    confirm: () => true,
    async fetch(url, options) {
      assert.equal(options.headers.Authorization, "Bearer test-session");
      if (options.method === "POST") {
        const body = JSON.parse(options.body);
        writes.push(body);
        return respondToPost(body);
      }
      assert.equal(options.method, "GET");
      reads++;
      return new URL(url).searchParams.has("id")
        ? respondToDetail(new URL(url).searchParams.get("id"))
        : Response.json({ contracts: listRows });
    }
  });
  return { elements, writes, reads: () => reads };
}

const draft = {
  id: "test-contract", contract_number: "HXX-TEST", status: "draft", version: 3,
  work: { title: "Sample film" }, draft_document: "Unsigned draft"
};

test("contract page does not fetch data for a nonadmin session", async () => {
  const { elements, reads } = await contractPage({
    session: { access_token: "test-session", user: { user_metadata: { role: "admin" } } }
  });
  assert.equal(reads(), 0);
  assert.equal(elements.list.children.length, 0);
  assert.match(elements.list.textContent, /bị khóa/);
});

test("contract form rejects malformed or non-array evidence before writing", async (t) => {
  for (const [value, message] of [
    ["[", /JSON chứng cứ không hợp lệ/],
    ['{"reference":"LIC-123"}', /phải là JSON array/]
  ]) {
    await t.test(value, async () => {
      const { elements, writes } = await contractPage();
      elements.evidence.value = value;
      await elements.contractForm.onsubmit({ preventDefault() {} });
      assert.deepEqual(writes, []);
      assert.match(elements.message.textContent, message);
      assert.equal(elements.save.disabled, false);
    });
  }
});

test("contract edits send the loaded version and preserve unsaved inputs after a conflict", async () => {
  const { elements, writes, reads } = await contractPage({
    row: {
      ...draft,
      work: { ...draft.work, version_or_cut: "Directors’ cut", creator_names: ["Nguyễn, An"] },
      rights: { media: ["Film, short"], platforms: ["Site, app"], languages: ["Việt, Anh"] },
      clauses: { special_terms: ["First line\nSecond line, same clause"] }
    },
    respondToPost: () => Response.json({ error: "Reload the contract." }, { status: 409 })
  });
  await elements.list.children[0].onclick();
  assert.equal(elements.message.textContent, "Đã tải " + draft.contract_number);
  elements.w_title.value = "  Revised title ";
  elements.r_territories.value = '["VN, TH", "SG"]';
  elements.c_amount.value = "0";
  elements.c_currency.value = "usd";
  elements.evidence.value = '[{"reference":"LIC-123"}]';
  await elements.contractForm.onsubmit({ preventDefault() {} });

  assert.equal(writes.length, 1);
  const [update] = writes;
  assert.equal(update.action, "update");
  assert.equal(update.id, draft.id);
  assert.equal(update.expected_version, 3);
  assert.equal(update.work.title, "Revised title");
  assert.equal(update.work.version_or_cut, "Directors’ cut");
  assert.deepEqual(update.work.creator_names, ["Nguyễn, An"]);
  assert.deepEqual(update.rights.territories, ["VN, TH", "SG"]);
  assert.deepEqual(update.rights.media, ["Film, short"]);
  assert.deepEqual(update.rights.platforms, ["Site, app"]);
  assert.deepEqual(update.rights.languages, ["Việt, Anh"]);
  assert.deepEqual(update.clauses.special_terms, ["First line\nSecond line, same clause"]);
  assert.equal(update.compensation.amount, 0);
  assert.equal(update.compensation.currency, "USD");
  assert.equal(update.term.termination_notice_days, null);
  assert.deepEqual(update.evidence, [{ reference: "LIC-123" }]);
  assert.equal(elements.w_title.value, "  Revised title ");
  assert.equal(elements.message.textContent, "Reload the contract.");
  assert.equal(elements.save.disabled, false);
  assert.equal(reads(), 2);
});

test("signature reporting is shown only while awaiting signatures and surfaces the unverified warning", async () => {
  const warning = "Contract remains unsigned.";
  const initial = await contractPage({ row: draft });
  await initial.elements.list.children[0].onclick();
  assert.equal(initial.elements.message.textContent, "Đã tải " + draft.contract_number);
  assert.equal(initial.elements.signature.classList.contains("hidden"), true);

  let stored = { ...draft, status: "awaiting_signatures" };
  const { elements, writes, reads } = await contractPage({
    row: stored,
    respondToDetail: () => Response.json({ contract: stored, audit: [] }),
    respondToPost: () => {
      stored = { ...stored, version: 4 };
      return Response.json({ warning, contract: stored });
    }
  });
  await elements.list.children[0].onclick();
  assert.equal(elements.message.textContent, "Đã tải " + draft.contract_number);
  assert.equal(elements.signature.classList.contains("hidden"), false);
  assert.equal(elements.document.textContent, "Unsigned draft");
  elements.sig_provider.value = " Example Sign ";
  elements.sig_envelope.value = " ENVELOPE-1 ";
  elements.sig_status.value = "completed_reported";
  await elements.saveSignature.onclick();

  assert.deepEqual(writes, [{
    action: "signature_report", id: draft.id, expected_version: 3,
    signature_provider: "Example Sign", signature_envelope_id: "ENVELOPE-1",
    signature_status: "completed_reported"
  }]);
  assert.equal(reads(), 4);
  assert.equal(elements.message.textContent, warning);
});

test("contract edits retain the committed version when audit refresh fails and display the next refreshed audit", async () => {
  let stored = draft;
  let failRefresh = false;
  const { elements, writes } = await contractPage({
    row: draft,
    respondToDetail: () => failRefresh
      ? Response.json({ error: "Detail temporarily unavailable" }, { status: 503 })
      : Response.json({ contract: stored, audit: [{ event_type: "updated", contract_version: stored.version }] }),
    respondToPost: (body) => {
      assert.equal(body.expected_version, stored.version);
      stored = { ...stored, work: body.work, version: stored.version + 1 };
      return Response.json({ contract: stored });
    }
  });
  await elements.list.children[0].onclick();
  assert.equal(elements.message.textContent, "Đã tải " + draft.contract_number);
  failRefresh = true;
  await elements.contractForm.onsubmit({ preventDefault() {} });
  assert.match(elements.editorTitle.textContent, / · v4$/);
  assert.match(elements.message.textContent, /^Đã lưu phiên bản 4.*Chưa làm mới/);
  failRefresh = false;
  await elements.contractForm.onsubmit({ preventDefault() {} });
  assert.deepEqual(writes.map(({ expected_version }) => expected_version), [3, 4]);
  assert.equal(elements.message.textContent, "Đã lưu phiên bản 5");
  assert.match(elements.audit.children[0].children[1].textContent, / · v5 · /);
});

test("a pending save cannot replace a reset editor or a newly opened contract", async (t) => {
  for (const action of ["reset", "open"]) await t.test(action, async () => {
    const other = { ...draft, id: "other", contract_number: "HXX-OTHER", audit: [] };
    let finish;
    const response = new Promise(resolve => { finish = resolve; });
    const { elements, reads } = await contractPage({
      row: draft, listRows: [draft, other],
      respondToDetail: id => Response.json({ contract: id === draft.id ? draft : other, audit: [] }),
      respondToPost: () => response
    });
    await elements.list.children[0].onclick();
    const open = elements.list.children[1].onclick;
    const save = elements.contractForm.onsubmit({ preventDefault() {} });
    if (action === "reset") elements.reset.onclick();
    else await open();
    finish(Response.json({ contract: { ...draft, version: 4 } }));
    await save;
    assert.match(elements.editorTitle.textContent, action === "reset" ? /Tạo dự thảo/ : /^HXX-OTHER/);
    assert.equal(reads(), action === "reset" ? 2 : 3);
  });
});

test("a pending save keeps its committed version when opening another contract fails", async (t) => {
  for (const failBeforeSave of [true, false]) await t.test(failBeforeSave ? "navigation fails first" : "save completes first", async () => {
    const other = { ...draft, id: "other", contract_number: "HXX-OTHER" };
    let finishSave;
    let finishOpen;
    let stored = draft;
    const response = new Promise(resolve => { finishSave = resolve; });
    const navigation = new Promise(resolve => { finishOpen = resolve; });
    const { elements, writes } = await contractPage({
      row: draft, listRows: [draft, other],
      respondToDetail: id => id === draft.id ? Response.json({ contract: stored, audit: [] }) : navigation,
      respondToPost: () => writes.length === 1 ? response : Response.json({ contract: stored })
    });
    await elements.list.children[0].onclick();
    const save = elements.contractForm.onsubmit({ preventDefault() {} });
    const open = elements.list.children[1].onclick();
    const rejectOpen = () => finishOpen(Response.json({ error: "Other contract unavailable" }, { status: 503 }));
    if (failBeforeSave) {
      rejectOpen();
      await open;
      assert.equal(elements.message.textContent, "Other contract unavailable");
    }
    stored = { ...draft, version: 4 };
    finishSave(Response.json({ contract: stored }));
    await save;
    if (!failBeforeSave) {
      rejectOpen();
      await open;
      assert.equal(elements.message.textContent, "Other contract unavailable");
    }
    assert.match(elements.editorTitle.textContent, /^HXX-TEST .* · v4$/);
    await elements.contractForm.onsubmit({ preventDefault() {} });
    assert.deepEqual(writes.map(({ id, expected_version }) => [id, expected_version]), [[draft.id, 3], [draft.id, 4]]);
  });
});

test("malformed stored list values stay visible and must be corrected before saving", async () => {
  const row = { ...draft, work: { ...draft.work, creator_names: '["legacy string"]' },
    rights: { media: null, platforms: { source: "legacy value" } } };
  const { elements, writes } = await contractPage({ row });
  await elements.list.children[0].onclick();
  assert.equal(elements.w_creator.value, JSON.stringify(row.work.creator_names));
  assert.equal(elements.r_platforms.value, JSON.stringify(row.rights.platforms));
  assert.equal(elements.r_media.value, "[]");
  assert.equal(elements.r_languages.value, "[]");
  await elements.contractForm.onsubmit({ preventDefault() {} });
  assert.match(elements.message.textContent, /w_creator: nhập mảng chuỗi JSON/);
  elements.w_creator.value = '["Corrected author"]';
  await elements.contractForm.onsubmit({ preventDefault() {} });
  assert.match(elements.message.textContent, /r_platforms: nhập mảng chuỗi JSON/);
  assert.deepEqual(writes, []);
});

test("signature reports and transitions retain the new version after a failed detail refresh", async () => {
  const row = { ...draft, status: "awaiting_signatures" };
  let version = row.version;
  const { elements, writes } = await contractPage({
    row,
    respondToDetail: () => version === row.version
      ? Response.json({ contract: row, audit: [] })
      : Response.json({ error: "Detail temporarily unavailable" }, { status: 503 }),
    respondToPost: ({ action }) => Response.json({
      contract: { ...row, version: ++version, status: action === "transition" ? "expired" : row.status },
      warning: "Contract remains unsigned."
    })
  });
  await elements.list.children[0].onclick();
  await elements.saveSignature.onclick();
  assert.match(elements.message.textContent, /^Contract remains unsigned.*Chưa làm mới/);
  await elements.workflowButtons.children[0].onclick();
  assert.match(elements.message.textContent, /^Đã cập nhật trạng thái: Hết hạn.*Chưa làm mới/);
  assert.match(elements.editorTitle.textContent, / · v5$/);
  assert.deepEqual(writes.map(({ expected_version }) => expected_version), [3, 4]);
});

test("a save never applies a stale response over a newer contract version", async (t) => {
  for (const stale of ["POST", "detail after reload", "detail after POST"]) await t.test(stale, async () => {
    const committed = { ...draft, version: 4, work: { title: "Saved title" } };
    const latest = { ...draft, version: 5, work: { title: "Newer title" } };
    let finishPost;
    let finishDetail;
    let markRefreshing;
    const post = new Promise(resolve => { finishPost = resolve; });
    const detail = new Promise(resolve => { finishDetail = resolve; });
    const refreshing = new Promise(resolve => { markRefreshing = resolve; });
    const newerDetail = () => Response.json({ contract: latest, audit: [{ event_type: "updated", contract_version: 5 }] });
    let detailReads = 0;
    const { elements, writes } = await contractPage({
      row: draft,
      respondToDetail: () => {
        if (++detailReads === 1) return Response.json({ contract: draft, audit: [] });
        if (stale === "POST" && detailReads === 2) return newerDetail();
        if (stale !== "POST" && detailReads === 2) {
          markRefreshing();
          return detail;
        }
        if (stale === "detail after reload" && detailReads === 3) return newerDetail();
        return Response.json({ contract: committed, audit: [] });
      },
      respondToPost: () => writes.length === 1 ? post : Response.json({ error: "Stop after checking the next version" }, { status: 409 })
    });
    await elements.list.children[0].onclick();
    const save = elements.contractForm.onsubmit({ preventDefault() {} });
    if (stale === "POST") await elements.list.children[0].onclick();
    finishPost(Response.json({ contract: committed }));
    if (stale !== "POST") {
      await refreshing;
      if (stale === "detail after reload") await elements.list.children[0].onclick();
      finishDetail(Response.json({ contract: stale === "detail after reload" ? committed : draft, audit: [] }));
    }
    await save;

    const expected = stale === "detail after POST" ? committed : latest;
    assert.match(elements.editorTitle.textContent, new RegExp(" · v" + expected.version + "$"));
    assert.equal(elements.w_title.value, expected.work.title);
    if (expected === latest) assert.match(elements.audit.children[0].children[1].textContent, / · v5 · /);
    else assert.match(elements.message.textContent, /Chưa làm mới/);
    await elements.contractForm.onsubmit({ preventDefault() {} });
    assert.deepEqual(writes.map(({ expected_version }) => expected_version), [3, expected.version]);
  });
});
