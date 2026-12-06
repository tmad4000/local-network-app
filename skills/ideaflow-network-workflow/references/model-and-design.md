# Model and interface decisions

[Skill](../SKILL.md) · [Integration](ideaflow-integration.md) · [Prompts](prompt-library.md)

## Stable concepts, flexible implementation

| Entity | Essential distinctions |
|---|---|
| Person | Stable ID, verified aliases, identity evidence, ambiguity and visibility. Account ownership and real-world identity are not identical. |
| Conversation | Channel/account-qualified ID, title, direct/group type, participants, time coverage. Preserve topic groups even when only two people participate. |
| Source event | Stable service ID or snapshot-qualified row, actual author, timestamp/timezone, conversation, exact file/line/page locator and aliases. |
| Finding | Canonical ID, type, date, summary, evidence references, roles, latest known outcome, confidentiality and current-actionability status. |
| Profile claim | Thematic statement with dated sources and attribution; contradiction and uncertainty remain visible. |
| Relationship | Endpoints, typed relation/event, direction, evidence and confidence. Group co-membership is a separate fact, not proof of a close connection. |
| Review decision | User choice with timestamp/history: keep, snooze, exclude, done, undo. Separate from source-confirmed completion. |
| Saved view | Query, person/group scope, kinds, roles, channels, dates, sort and privacy boundary. Query membership is not a second copy of the record. |

Suggested graph relations include AUTHORED, IN_CONVERSATION, SUPPORTED_BY, REQUESTED_BY, REQUESTED_OF, ASSIGNED_TO, ACCEPTED_BY, SHARED_BY, OFFERED_TO and INTRODUCED_TO. These are modeling examples, not claims that every Ideaflow API supports these exact labels. Discover and read back actual relation types.

## Asks, tasks and open loops

An ask is a request to someone or to a group. A task records work with explicit responsibility; it may still lack acceptance. A completed task requires later evidence or a user-confirmed state. Questions, decisions and unresolved commitments can share a broad open-loop view, but a resource by itself is not necessarily an open loop.

Historical state, displayed checkbox state and current obligation are separate. A past date does not prove an obligation is still open or late. Keep real due dates, suggested review dates and source timestamps distinct. Allow one request to spawn several tasks without losing its original canonical identity.

Resource shared-by/shared-with and offer made-by/made-to should answer direction immediately. Preserve offers by the owner as well as offers from others. “I can send it” is an offer; a later link/file is a delivery event. Do not infer acceptance from silence.

## Introductions

Represent connector, introduced person and other endpoint together. Source author may only report someone else’s introduction. An offer, delivered handoff, acknowledgment, scheduled call and actual meeting are separate stages. Unknown or partial identities stay unknown/partial. A person filter highlights the matched role without hiding other endpoints or reordering their meaning.

Prefer a compact sentence for ordinary cases. Keep role-slot and stage-first alternatives available when helpful. Avoid giant equal-height role panels, repeated “Viewing” labels and empty stage rows. Put secondary detail and source excerpts behind disclosures while keeping meaningful uncertainty visible.

## Persistent profiles / Farzapedia-style wiki

Use short thematic articles with sourced claims, dates, aliases, related people/topics and backlinks. Do not turn every historical task into a permanent personality fact. Claims about expertise or affiliation need their own source and date. Cross-reference the findings stream for operational follow-up rather than duplicating status into unsourced prose.

The original project used a small wiki pilot, not a completed all-contact pass. If reproducing Farza’s specific skill, locate/read the actual skill and honor its availability and license; this package preserves the observed thematic-profile approach and does not bundle or impersonate that third-party skill. A portrait may come from an authorized account avatar or an identity-verified public source; record provenance and avoid name-only face matching.

## Discovery and filters

Start with a searchable person picker and an Everyone reset, then search within the scope. Preserve keyboard access: search focus, list navigation, Enter apply, Escape close. Word/phrase behavior must be explained compactly near the search field.

Show category choices for all findings, actions, resources/knowledge, offers and introductions. Advanced controls cover channel, direct/group, conversation, role/provider, dates and review state. Assignee is not a synonym for resource provider. Active chips make scope visible; clear-all behavior should be consistent. Sort belongs beside result count. Only show introduction layout choices where relevant.

A multi-channel finding appears under either supporting channel. Filtering the stream should not pretend to filter every sentence of a profile or hide the other source evidence. Date comparisons need explicit timezone and inclusive boundary rules.

Numbered pages belong above and below results, with current page, previous/next, first/last access and shown range. Use bounded page windows, clamp the page when results shrink, reset on filters/sort, preserve keyboard focus, and do not append indefinitely. Handle zero, exact-page, partial-last-page and mixed-channel cases.

## Navigation and visual hierarchy

Local project index → viewer → people wiki → readable designs should have reciprocal navigation. Separate human-readable documents from raw machine artifacts. Use small per-folder indexes and metadata links for large JSON/JSONL; do not send readers into a multi-megabyte raw catalog that can freeze navigation.

Same-site HTML normally stays in the same tab. External destinations and raw source files may open in a new tab with a visible cue and safe relationship attributes. Text/Markdown can have readable HTML wrappers while original bytes remain intact. Keep stable heading IDs, breadcrumbs and related-document links.

For the wiki, a native details-based heading sidebar offers a keyboard-accessible collapsed state. Keep it sticky with bounded height on desktop and stacked above content on mobile. Include section targets, top/overview links and print rules. A highlight on the target heading helps after a jump.

Lighter, comfortably sized headings and restrained spacing improve orientation. Give primary destinations more visual weight than reference material. Avoid duplicated navigation at every layer of an index. A text-only model critique informs design; it is not visual QA. Verify padding/wrapping with permitted browser tools or user-provided screenshots, and label the evidence honestly.
