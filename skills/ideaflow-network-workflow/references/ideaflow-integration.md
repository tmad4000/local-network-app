# Ideaflow integration and operating procedure

[Skill](../SKILL.md) · [Model](model-and-design.md) · [Prompts](prompt-library.md)

## Discover before mutation

Verify the connected account and intended workspace. Inspect live tool descriptions for supported app operations, node kinds, relation types, statuses, querying, visibility and effective grants. Prefer a sufficient connector/API over screen control. Browser fallback may be appropriate when the connector lacks a required capability, but uses its own login and permission boundaries.

In this project, Social/Dashboard writes and OpenChat writes had different availability. OS Keychain prompts, OAuth grants, Full Disk Access and browser extensions solved different problems. Do not create replacement credentials merely because the UI is confusing; inspect the current failure and ask for owner-handled authentication where needed. Do not publish tokens, device codes or login callback URLs in handoff documents.

## Snapshot and prepare

Export the current dashboard’s visible nodes, canonical parents, placements/references, links, statuses, query definitions and effective access when the API supports them. Store a dated private snapshot with schema/capability version and restore limitations. A local HTML copy is not a full hosted-graph backup. Do not claim completeness if attachment or hidden-object export is unavailable.

Stage payloads locally using stable import IDs and source lineage. An idempotent retry must find an existing object rather than duplicate it. After a timeout, read back before retrying a mutation. Preserve manual edits and review decisions when rebuilding derived content.

## Dashboard / Social

Create only the requested scope. An index entry can link to local work without copying private message content. For collaboration areas, use a clear project label such as “Work with [person]” and a relation to the verified person object. Verify parent placement and ordering when a featured index was requested.

Read effective visibility and inherited grants after writes. A private-looking child title is not proof of private access. Do not enable inheritance merely to make a local path convenient. Granting a collaborator repository access does not authorize granting them dashboard or archive access.

Keep source kind and semantic type distinct. The historical pilot represented some tasks as native notes with task metadata; an ask-only saved query therefore omitted them. Fix query/import semantics using supported fields, tags or relations. Do not “fix” coverage by indiscriminately including all notes, since notes also contain evidence and resources. Verify canonical record IDs across views before claiming transclusion.

## OpenChat

Verify the intended person/account and conversation. A shared context Note, stream entry/message capture, dashboard note and normal chat message need not be the same object. Read the actual object kind, audience and notification semantics. A quiet shared context is not an owner-private notebook. If a reference should appear in a stream, verify that view rather than assuming every object automatically appears everywhere.

A connector with only read scope cannot be made writable by naming a tool differently. If browser fallback is authorized, create/edit the requested reference and verify the visible result; capture an object ID/receipt when available. Avoid duplicate notes after ambiguous responses. Do not send extra announcements unless requested.

## Local paths and usable links

Store a local path as metadata and provide a human label, but test the actual rendered link. Markdown containing file URLs can be persisted yet sanitized or blocked by a web renderer/browser. A path on one Mac does not work on another person’s computer. Explicitly distinguish API persistence, clickability, file existence and collaborator availability.

For shared collaboration, link to a permitted repository or intentionally hosted artifact when available. Do not upload private archives or change browser security to repair a local-link limitation. Preserve a copy-path fallback. Raw JSON should have a readable metadata/preview surface with bounded size, not automatically load a private payload.

## Ecosystem research boundaries

During this chat, published ecosystem material described Noos as a graph layer and apps as lenses; some task/Gestalt concepts were described as planned. Local research recorded general node types and labels, not a first-class universal ask/acceptance lifecycle. These are historical documentation observations, not verified current architecture or proof that a Dashboard node is automatically available in Noos.

Recheck [Ideaflow ecosystem index](https://index.ideaflow.app/), [Noos API documentation](https://globalbr.ai/api), and current connector schemas for a new implementation. If documentation cannot be fetched, mark the model unverified and work with demonstrated capabilities. Never invent an endpoint, label or cross-app identity mapping.

## Recovery and feedback

On a transient service failure, preserve staged payloads and receipts. Retry reads cautiously; reconcile uncertain writes before resubmission. Record blocker, next actor and review target. Do not let a reminder continue after access is fixed; remove an explicitly requested obsolete reminder and confirm it.

For product feedback, separate bug reports from configuration mismatches and proposals. Record whether evidence is user report, API readback, browser observation, code inspection or model suggestion. Maintain the underlying usability problem even if the proposed name or schema changes. Publishing feedback externally is a separate user-authorized action; a request to save it in GitHub is not a request to post it to an issue tracker.
