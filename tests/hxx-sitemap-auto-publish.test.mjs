import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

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
