import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");

test("HXX homepage reads the approved Supabase catalog", () => {
  assert.match(html, /hxx_search_catalog/);
  assert.match(html, /hxx_catalog_categories/);
  assert.doesNotMatch(html, /fetch\(["']\/api\/videos\?/);
});

test("catalog uses bounded pages and server-side search", () => {
  assert.match(html, /CATALOG_PAGE_SIZE\s*=\s*24/);
  assert.match(html, /p_query:\s*catalogQuery/);
  assert.match(html, /p_category:\s*catalogCategory/);
  assert.match(html, /p_offset:\s*catalogPage\s*\*\s*CATALOG_PAGE_SIZE/);
  assert.match(html, /function renderPagination\(\)/);
});

test("catalog cards request protected playback only for approved streams", () => {
  assert.match(html, /rightsStatus\s*===\s*["']approved_stream["']/);
  assert.match(html, /hxx-playback-api\?id=/);
  assert.match(html, /Authorization:\s*["']Bearer ["']\s*\+\s*token/);
  assert.match(html, /sourceType\s*=\s*\/\\\.m3u8\$\/i\.test\(sourceUrl\.pathname\)\s*\?\s*["']hls["']\s*:\s*["']mp4["']/);
  assert.match(html, /playSource\(\{source_type:sourceType,source_url:sourceUrl\.href\}\)/);
  assert.match(html, /Nguồn phát chưa được duyệt hoặc chưa cấu hình/);
  assert.doesNotMatch(html, /playback\.startsWith\(["']https:\/\/["']\)/);
});
