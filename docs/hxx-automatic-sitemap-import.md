# HXX automatic sitemap import

## Import and publication behavior

The importer reads all 15 configured video sitemaps in batches of 250, validates the HTTPS source host, deduplicates on `source_id + external_id`, and stores metadata only. It never extracts a video element's `src`, creates a playback URL, downloads media, or bypasses provider restrictions.

Eligible metadata is published automatically only when the source ID has first been placed in the explicit `HXX_AUTO_PUBLISH_SOURCE_IDS` allowlist (empty by default) and the sitemap XML or source-page metadata provides all of the following machine-readable attestations:

- rights holder
- license reference
- HTTPS rights-evidence URL
- explicit `performer_age_verified=true`
- explicit `performer_consent_verified=true`
- if an expiry is supplied, it must be a valid future timestamp

When the source page is fetched as a fallback to fill missing title or poster metadata, the expected metadata names are `hxx:rights-holder`, `hxx:license-reference`, `hxx:rights-evidence-url`, `hxx:performer-age-verified`, `hxx:performer-consent-verified`, and optionally `hxx:rights-expires-at`. Sitemap XML may supply equivalent `rights_holder`, `license_reference`, `rights_evidence_url`, `performer_age_verified`, `performer_consent_verified`, and `rights_expires_at` elements.

Rows without a trusted source-level allowlist entry and complete evidence remain hidden and cannot be played. This removes per-video admin approval for an allowlisted source with the required evidence contract; the allowlist is a one-time source-level trust decision, not a per-video approval. HXX checks the supplied fields and evidence URL format/expiry, but does not independently authenticate the legal document or prove the source's assertions. Do not allowlist a source unless its rights, age-verification, and consent evidence process has been independently validated.

## Playback boundary

Automatic metadata publication is not stream approval. The existing `hxx-playback-api` remains unchanged and continues to require `approved_stream`, a separately validated playback URL, and a signed-in user. The importer always writes `playback_url: null`. MP4/HLS playback is not enabled by sitemap discovery alone.

The importer remains admin-JWT protected. Do not deploy this function to the live Supabase project as part of this branch-only change.
