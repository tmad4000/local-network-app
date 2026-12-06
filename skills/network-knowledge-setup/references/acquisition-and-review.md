# Capture, review and publication

[Skill](../SKILL.md)

## Workspace boundary

Keep a private archive root separate from the shareable repository. Suggested owner-local areas: `raw/`, `manifests/`, `normalized/`, `review-packets/`, `reviewed/`, `holds/`, `publication/`, `backups/`. These are roles, not mandatory fixed names. No raw files or secrets should be needed to build the fictional demo.

## Capture

Use immutable original exports with timestamp, account/channel/chat identity, byte length and checksum. For SQLite, use a consistent readonly snapshot/backup mechanism that includes committed WAL content; validate integrity. Record attachments separately from message rows and distinguish missing binaries from unread text.

Beeper pagination should checkpoint cursor, page count, message IDs and errors. A repeated cursor, empty page with a nonterminal flag, or non-growing ID set is a stop condition requiring diagnosis, not an infinite retry loop. Use a bounded known-positive date query to check whether search works. Do not remove/reconnect an account to chase history without explicit authorization. Freeze a manifest for review; treat later arrivals as a separate delta.

For phone comparisons, verify the exact chat and account. A phone’s one-chat ZIP can exceed desktop/API history. A full-device backup can be large and is broader than a tiny test. Preserve the export and parse dates with documented locale/timezone rules; retain ambiguity instead of silently guessing.

## Normalize and match

- Use stable message GUIDs across Apple snapshots when available; keep each database locator.
- Keep the actual service (iMessage, SMS, RCS) rather than naming all Apple messages iMessage.
- Qualify native row IDs with snapshot/database identity. A bare row number is not globally unique.
- Exact duplicate evidence can share a canonical record while retaining all locators. Text/time resemblance alone is a candidate match; preserve uncertainty and group scope.
- Resolve WhatsApp group authors through participant IDs/foreign keys, not the group ID or title. A themed two-person group stays a group.
- In JSONL, split on physical LF for line locators. Unicode line-separator characters inside valid JSON strings must not shift records.

## Contextual processing

Partition chronological review into bounded packets with overlap. Each primary record gets one disposition: finding evidence, reviewed/no additional finding, confidential hold, or nontext/unreadable not semantically reviewed. Record overlap holds too. Keyword triage can prioritize inspection but cannot establish completed contextual review.

When parallel review is authorized, assign disjoint primary ranges, common schemas and a single integration owner. Workers produce candidate findings, ledgers and receipts; they do not concurrently overwrite the live viewer. Check exact primary coverage and duplicate IDs before merging.

Confidentiality includes contextual health disclosures, credentials/access details, nondisclosure, and relevant private financial/legal/personnel context. Public scientific discussion is not automatically a personal healthcare disclosure. Store a reviewable chat list with reasons and safe pointers, not diagnostic details. Use owner-configured exclusions; never ship the original project’s named exclusions in a reusable skill.

Propagate holds across source aliases, quoted/replied context and derived profile/relationship references. A new hold can remove an old visible finding. Keep the original archive and a dated pre-change viewer backup; do not silently erase raw history.

## Findings and publication

Represent requests, tasks, resources, offers, introductions and durable knowledge separately. Keep requester, recipient, assignee, acceptance, provider, beneficiary and actual source author distinct. Reconcile later completion/decline/supersession before calling an old ask open. Where held evidence could change a state, flag private status review instead of fabricating current actionability.

A publication gate should verify:

- Every source ID resolves to an original record and exact physical locator.
- Every person membership, conversation edge and evidence event resolves.
- No held source or alias is reachable through findings, profiles, relationships or excerpts.
- Coverage and scopes come from review receipts, not inferred message counts.
- The current viewer contains the intended finding IDs after the build.
- Person and channel filters work; a multi-channel finding matches either source channel.
- Current-obligation flags are explicit and not inferred from age or a missed date.

Write an integration receipt with input manifests/checksums, added/removed IDs, excluded reasons, reconciliation decisions and output hash. Document attachment and lifetime-history gaps. A safe unpublished payload remains pending integration until the built artifact is checked.
