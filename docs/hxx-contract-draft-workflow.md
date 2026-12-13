# HXX Contract Draft Workflow

## Purpose

Create a reviewable draft of a content-rights/license agreement from structured party, work, rights, and term data. This workflow is separate from video metadata enrichment and never grants publication or playback permission.

## Workflow states

1. `draft` — an admin starts a draft; required fields may be incomplete.
2. `needs_information` — required party, work, rights, territory, term, or evidence fields are missing.
3. `ready_for_review` — schema validation passes; the document is still unsigned and non-binding.
4. `legal_review` — a qualified reviewer checks governing law, enforceability, privacy, consumer, labor, and platform requirements.
5. `awaiting_signatures` — parties receive the approved final version through a trusted e-signature process.
6. `signed` — only after independently verified signatures and a complete audit trail.
7. `rejected`, `expired`, or `revoked` — terminal or suspended states; never silently reactivate.

## Required intake

- Licensor and licensee legal names, entity type, registration/jurisdiction, notice addresses, and authorized signatories.
- Work identification: title, creator/rights holder, source URL or asset ID, version, and supporting chain-of-title evidence.
- Rights granted: media/platforms, hosting/streaming, territory, language, exclusivity, permitted edits/derivatives, promotional use, sublicensing, and monetization.
- Term: start, end, renewal, termination, and takedown deadlines.
- Compensation: amount/currency, revenue share if any, accounting cadence, taxes, payment method, and late-payment terms.
- Representations and warranties, indemnity/liability allocation, confidentiality, privacy/data processing, dispute resolution, governing law, notices, and force majeure.
- Evidence attachments: signed authority/mandate, license documents, and any required releases/consents. Record issuer, date, expiry, and verification method; an uploaded file alone is not proof of validity.

## Automated checks

- Validate required fields, date order, allowed enumerations, and internal consistency.
- Detect missing or expired evidence and conflicting rights scopes.
- Compare the requested platform, territory, term, exclusivity, and sublicensing scope against the submitted evidence metadata.
- Generate a neutral checklist of missing items and clause options; do not fabricate party details, evidence, signatures, legal citations, or jurisdiction-specific terms.
- Keep a versioned audit record of creator, reviewer, timestamps, source evidence references, and every change.

## Hard safety and publication gates

- AI may prepare a draft and flag inconsistencies only. It cannot determine legal ownership, license validity, performer age/consent, or whether content is lawful.
- Do not create a contract for content involving suspected minors, coercion, non-consent, hidden-camera abuse, trafficking, or exploitation. Set `blocked_safety_review` and require a separate qualified safeguarding/legal process.
- No auto-signing, click-through acceptance, impersonation, or signature image generation.
- No contract status automatically publishes a video or authorizes playback. HXX publication and playback authorization remain separate, explicit checks.
- Do not enable a source-wide auto-publish allowlist based on a generated contract or AI score.
- Keep secrets server-side. Do not send identity documents, signatures, or sensitive evidence to an AI provider by default.

## MVP implementation boundary

This branch adds the workflow specification and a machine-readable draft schema only. It does not deploy an Edge Function, create database tables, send emails, call an e-signature provider, store uploaded evidence, or change production permissions. Those require separate implementation, security review, migrations, and explicit approval.

## Suggested API contract (future implementation)

- `POST /hxx-contract-draft`: admin-only; validate intake; return a draft and missing-fields checklist.
- `GET /hxx-contract-draft/:id`: admin-only; retrieve a versioned draft.
- `POST /hxx-contract-draft/:id/submit-review`: admin-only; transition to legal review.
- `POST /hxx-contract-draft/:id/record-signature-status`: service-only callback from a verified e-signature provider; never accept an arbitrary client assertion of "signed".

All endpoints must enforce least privilege, audit changes, use idempotency keys for state transitions, and reject unknown fields.
