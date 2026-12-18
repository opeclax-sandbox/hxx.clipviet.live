import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";

const importer = await readFile(new URL("../supabase/functions/hxx-sitemap-import/index.ts", import.meta.url), "utf8");

test("sitemap importer only auto-publishes metadata with explicit rights evidence", () => {
  assert.match(importer, /AUTO_PUBLISH_SOURCE_IDS\.has\(SOURCE_ID\)/);
  assert.match(importer, /HXX_AUTO_PUBLISH_SOURCE_IDS/);
  assert.match(importer, /rightsHolder\.trim\(\)/);
  assert.match(importer, /licenseReference\.trim\(\)/);
  assert.match(importer, /rightsEvidenceUrl\.trim\(\)/);
  assert.match(importer, /performerAgeVerified\.toLowerCase\(\) === "true"/);
  assert.match(importer, /performerConsentVerified\.toLowerCase\(\) === "true"/);
  assert.match(importer, /metadataRightsVerified \? "approved_metadata" : "pending_review"/);
  assert.match(importer, /metadataRightsVerified \? "published" : "hidden"/);
});

test("sitemap importer never extracts or stores third-party video src as a playback URL", () => {
  assert.match(importer, /playback_url: null/);
  assert.match(importer, /never read\/store the video element's src/);
  assert.doesNotMatch(importer, /querySelector\(["']video[^"']*\)\?\.getAttribute\(["']src/);
});

test("rights evidence expiry must be in the future when supplied", () => {
  assert.match(importer, /expiresAt > Date\.now\(\)/);
});

test("importer publishes metadata automatically only when the source supplies complete rights evidence", () => {
  assert.match(importer, /readRightsEvidence\(node\)/);
  assert.match(importer, /rights_status: metadataRightsVerified \? "approved_metadata" : "pending_review"/);
  assert.match(importer, /publication_status: metadataRightsVerified \? "published" : "hidden"/);
  assert.match(importer, /auto_published_count: autoPublishedCount/);
});

test("sitemap importer generates deterministic labels and category metadata", () => {
  assert.match(importer, /function inferMetadataLabels/);
  assert.match(importer, /category: labels\.category/);
  assert.match(importer, /auto_labels: labels\.tags/);
  assert.match(importer, /auto_label_method: labels\.method/);
  assert.match(importer, /ai_enrichment_status: "not_requested"/);
});

const sourceId = "external-sitemap-3lg7zcu3";
const pageUrl = "https://3lg7zcu3.garymorgan3490.icu/test-entry";
const clock = Date.parse("2030-06-01T00:00:00Z");
const rights = {
  rights_holder: "Example Studio",
  license_reference: "LIC-123",
  rights_evidence_url: "https://rights.example/license",
  performer_age_verified: "TRUE",
  performer_consent_verified: "true"
};
const importerScript = stripTypeScriptTypes(importer.replace(/^import "jsr:[^"]+";\r?\n/, ""));

function loadImporter({ allowlist, fetch, DOMParser } = {}) {
  let handler;
  const env = {
    HXX_AUTO_PUBLISH_SOURCE_IDS: allowlist,
    SUPABASE_URL: "https://supabase.example",
    SUPABASE_ANON_KEY: "test-anon",
    SUPABASE_SERVICE_ROLE_KEY: "test-service"
  };
  const units = runInNewContext(importerScript + "\n({ parseEntry, inferMetadataLabels })", {
    Deno: { env: { get: (key) => env[key] }, serve: (fn) => { handler = fn; } },
    URL, Response, AbortSignal, DOMParser,
    fetch: fetch ?? (() => assert.fail("Unexpected network request")),
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [clock])); }
      static now() { return clock; }
    }
  });
  return { ...units, handler };
}

// Only the DOM methods used by parseEntry/localText are needed for these fixtures.
function xmlElement(fields) {
  return {
    getElementsByTagNameNS(namespace, name) {
      assert.equal(namespace, "*");
      const value = fields[name];
      return value == null ? [] : [typeof value === "string" ? { textContent: value } : value];
    }
  };
}

function entry(evidence, { poster = "https://images.example/poster.jpg" } = {}) {
  return xmlElement({
    loc: pageUrl,
    video: xmlElement({ title: "Studio interview", thumbnail_loc: poster }),
    ...evidence
  });
}

test("a configured source with complete evidence publishes metadata only", async () => {
  const { parseEntry } = loadImporter({ allowlist: "other-source, " + sourceId + " , " });
  const row = await parseEntry(entry({ ...rights, rights_expires_at: "2030-06-01T01:00:01+01:00" }), pageUrl);
  assert.equal(row.rights_status, "approved_metadata");
  assert.equal(row.publication_status, "published");
  assert.equal(row.playback_url, null);
  assert.equal(row.rights_holder, rights.rights_holder);
  assert.equal(row.license_reference, rights.license_reference);
  assert.equal(row.rights_evidence_url, rights.rights_evidence_url);
  assert.equal(row.rights_expires_at, "2030-06-01T00:00:01.000Z");
  assert.equal(row.performer_age_verified, true);
  assert.equal(row.performer_consent_verified, true);
  assert.equal(row.category, "Phỏng vấn");
  assert.equal(row.metadata.publication_mode, "automatic_machine_evidence");
  assert.equal(row.metadata.ai_enrichment_status, "not_requested");
});

test("untrusted sources and incomplete or invalid evidence keep metadata hidden", async (t) => {
  for (const [name, allowlist, overrides] of [
    ["empty allowlist", undefined, {}],
    ["different source", sourceId + "-other", {}],
    ["blank rights holder", sourceId, { rights_holder: "   " }],
    ["missing license", sourceId, { license_reference: undefined }],
    ["insecure evidence URL", sourceId, { rights_evidence_url: "http://rights.example/license" }],
    ["missing age verification", sourceId, { performer_age_verified: undefined }],
    ["denied consent", sourceId, { performer_consent_verified: "false" }],
    ["malformed expiry", sourceId, { rights_expires_at: "not a timestamp" }],
    ["expiry equal to now", sourceId, { rights_expires_at: new Date(clock).toISOString() }],
    ["past expiry", sourceId, { rights_expires_at: new Date(clock - 1).toISOString() }]
  ]) {
    await t.test(name, async () => {
      const { parseEntry } = loadImporter({ allowlist });
      const row = await parseEntry(entry({ ...rights, ...overrides }), pageUrl);
      assert.equal(row.rights_status, "pending_review");
      assert.equal(row.publication_status, "hidden");
      assert.equal(row.playback_url, null);
      assert.equal(row.rights_evidence_url, null);
      assert.equal(row.rights_expires_at, null);
      assert.equal(row.performer_age_verified, false);
      assert.equal(row.performer_consent_verified, false);
    });
  }
});

test("page fallback can supply complete evidence but does not replace complete sitemap evidence", async () => {
  const pageMetadata = {
    "og:image": "https://images.example/fallback.jpg",
    "hxx:rights-holder": "Fallback Studio",
    "hxx:license-reference": "PAGE-123",
    "hxx:rights-evidence-url": "https://rights.example/page",
    "hxx:performer-age-verified": "true",
    "hxx:performer-consent-verified": "true"
  };
  const { parseEntry } = loadImporter({
    allowlist: sourceId,
    fetch: async (url) => {
      assert.equal(url, pageUrl);
      return new Response("<html></html>");
    },
    DOMParser: class {
      parseFromString() {
        return {
          querySelector(selector) {
            const key = /^meta\[(?:name|property)="([^"]+)"\]$/.exec(selector)?.[1];
            return key in pageMetadata ? { getAttribute: () => pageMetadata[key] } : null;
          },
          querySelectorAll: () => []
        };
      }
    }
  });
  const missingPoster = { poster: "" };
  const pageEvidence = await parseEntry(entry({ rights_holder: "Partial XML" }, missingPoster), pageUrl);
  assert.equal(pageEvidence.publication_status, "published");
  assert.equal(pageEvidence.rights_holder, "Fallback Studio");
  assert.equal(pageEvidence.license_reference, "PAGE-123");
  assert.equal(pageEvidence.rights_expires_at, null);

  const sitemapEvidence = await parseEntry(entry(rights, missingPoster), pageUrl);
  assert.equal(sitemapEvidence.publication_status, "published");
  assert.equal(sitemapEvidence.rights_holder, rights.rights_holder);
  assert.equal(sitemapEvidence.license_reference, rights.license_reference);
});

test("labels use deterministic category priority and preserve unique normalized source tags", () => {
  const { inferMetadataLabels } = loadImporter();
  const labels = inferMetadataLabels("SHORT FILM", "Music", ["interview", " Âm nhạc ", " behind   the scenes ", "behind the scenes", " "]);
  assert.equal(labels.category, "Âm nhạc");
  assert.deepEqual([...labels.tags], ["interview", "Âm nhạc", "behind the scenes", "Phỏng vấn", "Phim ngắn"]);

  const manyTags = Array.from({ length: 31 }, (_, i) => "topic " + i);
  const uncategorized = inferMetadataLabels("Untitled", "", manyTags);
  assert.equal(uncategorized.category, "Khác");
  assert.deepEqual([...uncategorized.tags], manyTags.slice(0, 30));
});

test("the import summary counts only this source's published, approved metadata", async () => {
  const { handler } = loadImporter({
    fetch: async (url) => {
      const { pathname, searchParams } = new URL(url);
      if (pathname === "/auth/v1/user") return Response.json({ app_metadata: { role: "admin" } });
      assert.equal(searchParams.get("source_id"), "eq." + sourceId);
      if (pathname === "/rest/v1/hxx_import_jobs") return Response.json([]);
      assert.equal(pathname, "/rest/v1/hxx_source_catalog");
      const rightsStatus = searchParams.get("rights_status");
      const publicationStatus = searchParams.get("publication_status");
      const count = rightsStatus === "eq.approved_metadata" && publicationStatus === "eq.published" ? 4
        : rightsStatus === "eq.pending_review" ? 3 : 9;
      return Response.json([], { headers: { "content-range": "0-0/" + count } });
    }
  });
  const response = await handler(new Request("https://edge.example/import", {
    headers: { Authorization: "Bearer test-session" }
  }));
  assert.equal(response.status, 200);
  const summary = await response.json();
  assert.equal(summary.catalog_count, 9);
  assert.equal(summary.pending_review, 3);
  assert.equal(summary.auto_published_count, 4);
});
