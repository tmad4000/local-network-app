# Curated prompt and intent library

[Skill](../SKILL.md) · [Model](model-and-design.md) · [Integration](ideaflow-integration.md)

These are reusable paraphrases of this chat’s requests, not verbatim transcripts. They omit account credentials, actual contacts, private situations and machine paths. Substitute placeholders with owner-authorized values. Not every prompt is an instruction to run now.

## Acquisition and coverage

**P01 — Programmatic access.** “Inspect connected messaging tools and prefer a supported API for reading/exporting. Verify account identity and scopes. Demonstrate a bounded read; send a message only when I explicitly specify that action and destination.”

**P02 — Pilot scope.** “Review a small set of contacts. Extract sourced profiles, asks, resources, offers and explicitly assigned tasks. Stage locally and show coverage before integrating.”

**P03 — Deeper history.** “For this contact, compare cached data, API history, Mac Messages and phone exports. Explain why the earliest dates differ. Test pagination/date queries with a positive control; do not treat an empty nonterminal page as lifetime completion.”

**P04 — All available export.** “Back up every available message in the authorized source scope, including group conversations. Checkpoint pagination, preserve raw bytes and hashes, inventory unreadable/media data, and distinguish capture from semantic review.”

**P05 — Small phone test.** “Try one chat or an existing backup first. If the tool needs a much larger device backup, explain its size and scope rather than silently starting it.”

**P06 — Overnight plan.** “Prepare instructions for a full encrypted phone backup: connectivity, Trust/password handling, destination/space checks, power and success verification. Do not claim it has started. Send the instructions only to the explicitly authorized recipient.”

**P07 — Cross-channel pilot.** “Choose one verified person with WhatsApp and Apple Messages history; review available direct and group context. Show both sources in one timeline and allow filtering either channel without duplicating mixed-source findings.”

## Extraction and privacy

**P08 — Persistent knowledge.** “Find to-dos, resources, durable knowledge and evidenced connections. Keep author, recipient, assignee and beneficiary separate. Cite exact source records.”

**P09 — Confidentiality queue.** “Flag chats with private healthcare or other confidential context in a separate local list. Preserve the raw backup, exclude held material from ordinary findings and uploads, and propagate holds across replies and duplicate aliases.”

**P10 — Resource direction.** “Distinguish what I shared from what another person shared, and an offer from an actual delivery. Record who offered it, to whom, and any later acceptance or fulfillment.”

**P11 — Group attribution.** “Include groups and themed two-person groups. Keep the group’s title and scope, identify the actual sender from source identity, and show who the ask targets. Do not attribute everyone’s messages to the selected contact.”

**P12 — Forgotten relationships.** “Find source-supported dropped introductions, unanswered follow-ups and dormant friendships, family ties, entrepreneurs, professional/scientific contacts, spiritual-community activities, mentors or mentees. Use explicit evidence of activities rather than inferred sensitive beliefs. Show last available contact, reason to revisit, missing coverage and later counterevidence.”

**P13 — Private personal follow-up.** “In an owner-only review, surface my explicitly expressed interest and unclosed invitations. Do not infer another person’s current relationship status, availability or interest. Respect declines, boundaries and excluded people; keep this material out of shared demos.”

**P14 — Research and invitations.** “Find research collaborators with evidenced next steps, and prior social invitations or shared activities worth revisiting. Separate an existing commitment from a new suggestion for me to consider.”

**P15 — Farzapedia baseline.** “Write a small thematic profile pilot with sources, dated claims, related topics and backlinks. Compare its usefulness with the structured findings view before expanding to every contact.”

**P16 — Identity and portraits.** “Use authorized contact records and stable aliases to corroborate identities. For an avatar, verify the person and retain provenance. Do not merge same-name people or infer identity from a portrait alone.”

## Graph and product design

**P17 — Asks versus tasks.** “Investigate how requests, assigned actions and accepted commitments should fit existing Ideaflow concepts. Could a unified open-loop view fit planned Gestalt functionality? Treat the proposal lightly enough to revise, but preserve the observed problems and source semantics.”

**P18 — Saved views.** “Show a date-ordered stream of actions and resources, then filter by person, group, channel, role and category. Consider saved searches tied to a person. Explain query scope and why an item is excluded.”

**P19 — Introduction layout.** “Give two or three compact variants showing connector and both endpoints together. Keep reporter distinct, highlight the selected person without hiding others, and distinguish offer, delivery and follow-up.”

**P20 — Filter review.** “Put search at the top of the person picker. Reduce unnecessary rows, combine helper/reset controls sensibly, show active scopes and preserve keyboard behavior. Explain current-actionability flags instead of guessing.”

**P21 — Pagination.** “Replace append-more with numbered pages at top and bottom, previous/next and a shown range. Reset on filters and clamp after shrinking results. Test empty and partial last pages.”

**P22 — Index and wiki navigation.** “Link viewer, wiki, project index and readable designs in both directions. Add collapsible article headings. Improve hierarchy, lighter headings and spacing; move the long file list into a disclosure.”

**P23 — Safe file viewing.** “Avoid navigating into huge raw catalogs. Provide bounded folder indexes and readable text wrappers. Decide which external/raw links should open a new tab; preserve back-navigation.”

## Integration and maintenance

**P24 — Collaboration index.** “Feature the project index on my private dashboard, add a ‘Work with [person]’ area, and place the explicitly requested shared reference in the intended OpenChat conversation. Verify object type, effective audience and stream placement.”

**P25 — Dashboard feedback.** “Record the cross-view checkbox report, missing tasks in ask-only views, person-role display and local-link behavior. Separate reproduction from user report and proposals from shipped features. Use a harmless disposable example for testing.”

**P26 — Parallel progress.** “Keep existing authorized work alive when I ask a new question. If delegating, give workers disjoint ranges and a shared output contract. One integrator checks coverage, privacy and publication. Report whether work is running, stalled, staged or actually visible.”

**P27 — Snapshots and Git.** “Save a restorable snapshot before UI/schema changes. Commit reusable code and wholly invented samples to the authorized private repository; keep real data and old private history out. Invite only the named collaborator, then verify invitation versus acceptance.”

**P28 — Replication package.** “Summarize what was built, distinguish done/pending, list required versus optional software, create setup and broader integration skills, and maintain separate provisional feedback. Use the available chat and artifacts; do not claim to have inspected every other conversation.”

## Design-second-opinion template

“Review this fictional UI description for [specific user goal]. Identify the main usability issue and propose the smallest useful change plus two alternatives if warranted. Preserve source author, role direction and uncertainty. Consider responsive spacing, keyboard focus and empty states. State whether you reviewed an actual screenshot or only a text/code description. Do not access private workspace files or connected accounts.”

The original Fable critiques addressed role placement, introduction variants, person search, index hierarchy, raw-file navigation and the collapsible wiki sidebar. Model selection/login/billing were checked independently; no account or model alias should be assumed portable.


## Runtime continuity and incremental integration

Use these as templates and supply the current workspace’s coordinator, destination and authorization.

**P29 — Provider authorization versus publication.** “Apply the owner’s current explicit processing authorization. Keep AI-provider processing permissions distinct from the controls for ordinary views, uploads and sharing. Do not repeatedly request approval for already authorized batches, and never bypass a system safety block.”

**P30 — Honest live progress.** “Show matching per-source working calls, available capacity, last successful response, growth since polling and measured messages per minute. Distinguish provider returns, saved review coverage and integrated findings. Expand progress bars initially, preserve later choices, and show the real build/status/age.”

**P31 — Resume the existing owner.** “Use an hourly continuation in the original processing chat. Preserve active locks, disjoint assignments and durable receipts; recover only verified abandoned work and reconcile uncertain sends. Verify login recovery without pretending an untested reboot succeeded.”

**P32 — Incremental local integration.** “Merge source-verified, semantically accepted findings into the existing network automatically at safe checkpoints. Replace fixed manual admission lists with a pinned acceptance contract. Keep roles, dates, links, group provenance and uncertainty intact; preserve held records separately and never turn raw model observations directly into current tasks.”

**P33 — No-op and performance checks.** “Fingerprint eligible inputs and controls, skip unchanged publication, retain backups, and measure integration duration, backlog, representative query latency, payload size and disk space. Investigate regression or a growing eligible queue without repeatedly rebuilding the whole archive.”

**P34 — Identity continuity.** “Consolidate cross-channel people only from exact corroborating identifiers, preserve old profile routes as aliases and retain every existing finding ID. Unknown actors remain explicit.”

**P35 — Visible blocked work.** “Surface coordinator and provider blocks with their reason, age and session ID while keeping independently live calls visible. Clear a block only from matching, verified resolution evidence. On an explicit retry request, use the same supported route and normal safeguards once; report rejection instead of bypassing it.”

**P36 — Portable prompts and code.** “Commit and push the latest reusable code, user-request record and continuation prompts to their agreed remotes. Keep credentials, message archives, private provider outputs and real network databases local. Verify the remote branch rather than assuming a push succeeded.”

For dossier coverage, conversation briefs, mutuals, goals, project status and design review, use the [profile workflow prompts](profile-workflows.md).
