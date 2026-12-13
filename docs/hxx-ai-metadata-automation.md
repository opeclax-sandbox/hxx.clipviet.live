# HXX AI metadata automation

## Current source-contract finding

The importer is configured for 15 video sitemap URLs under `https://3lg7zcu3.garymorgan3490.icu/sitemaps/videos-N.xml`. Live inspection confirmed the sitemap index lists those 15 video sitemaps plus `pages.xml`; the inspected first video sitemap uses plain `<url><loc>…</loc></url>` entries and does not carry the rights evidence fields. A representative page (`/videos/324.html`) also had none of the expected HXX rights-holder, license-reference, HTTPS evidence, age-verification, or consent-verification metadata. The page's site-wide keyword cloud includes multiple risk terms relating to minors and non-consensual/hidden-camera content. This does not prove every listed video is unlawful, but it means this source is **not eligible for automatic publication**. Do not add `external-sitemap-3lg7zcu3` to `HXX_AUTO_PUBLISH_SOURCE_IDS`.

The importer expects explicit rights-holder, license-reference, HTTPS evidence URL, age-verification, and consent-verification fields. A source-level attestation is not independently verified merely because the XML contains those strings; evidence must be reviewed and the source's process independently validated.

## Automatic labels and AI enrichment function

`hxx-ai-enrich` is an admin-only metadata enrichment endpoint. It accepts title, description and existing tags, then returns bounded Vietnamese labels, a neutral summary, a metadata risk classification, and a reversible workflow template. It does not process media bytes, inspect video frames, extract stream URLs, or create playback links.

Required server secrets:
- `OPENAI_API_KEY`
- `HXX_AI_MODEL` (choose a model enabled for the connected API project)

The function fails closed when either secret is missing. Never place these values in frontend code or commit them to Git.

## Automated pipeline

1. Sitemap importer reads and normalizes metadata.
2. Deterministic keyword rules add bounded category labels and normalized source tags directly during import; this works without an AI key.
3. Deterministic checks reject invalid source URLs, duplicates and known prohibited-risk indicators.
4. The admin-only AI endpoint can propose a category, tags, a neutral summary, a metadata risk review and a workflow template when its server secrets are configured. It is currently a separate endpoint and is not yet invoked automatically by the sitemap importer.
5. Low-risk AI output can improve metadata only. Ambiguous or flagged output remains hidden for safety review.
6. Rights evidence is evaluated by a separate source-trust contract; AI cannot mark rights, age or consent as verified.
7. Publication requires the trusted source allowlist plus complete evidence.
8. Playback remains a separate authorization path; metadata enrichment cannot create a playback URL or approve a stream.
9. CI runs regression tests on pull requests and the feature branch.

## AI code-review / code-generation boundary

AI-generated code must be a proposed patch on a dedicated branch, with tests and a pull request. No generated code is auto-merged or deployed. The new enrichment endpoint intentionally returns workflow templates, not executable code. A separate code-generation integration requires a configured code-review provider and explicit CI policy; it must not be allowed to modify secrets, auth, rights checks, playback authorization, or production settings.

## Activation checklist

- Obtain and inspect the actual sitemap index and representative video XML.
- Confirm the source publishes the documented evidence fields and independently verify the rights/age/consent evidence process.
- Configure `HXX_AUTO_PUBLISH_SOURCE_IDS` only after source verification.
- Configure `OPENAI_API_KEY` and `HXX_AI_MODEL` as Supabase Edge Function secrets.
- Deploy and test `hxx-ai-enrich` in a non-production environment before wiring it into the importer.
- Keep production import disabled until the source contract and CI checks pass.
