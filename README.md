# Local Network App

A private, offline starter for turning conversations into source-linked profiles, asks, open Gestalts and knowledge. Python 3.8+ and a browser are enough. The demo uses fictional people and works without accounts or API keys.

## Set it up with a friend

[Download the starter ZIP](https://github.com/tmad4000/local-network-app/archive/refs/heads/main.zip), extract it, and open that folder in Codex or Claude Code. Use this prompt:

> Read SKILL.md and show me the fictional My Network demo. Open Remy's profile, find the star-chart to-do, and show me the message that tagged it. Then help me choose which of my conversations to import.

Or run this from the extracted folder:

```sh
python3 scripts/build.py --demo "$HOME/MyNetwork-Demo"
python3 scripts/serve.py "$HOME/MyNetwork-Demo"
```

Open the local URL printed by the second command. Search for **telescope** or **#to-do**, follow **View source**, and try changing the star-chart to-do to **Done**. The **Night sky observing guide** card demonstrates a titled resource with its original link. The server saves decisions on this computer. You can also open the generated `index.html` directly for a fully offline, browser-local version.

## Catch-ups and sample profiles

Open **Catch-ups** in the app header. Triage groups near-term and deferrable follow-ups. The priority matrix labels each item with its full text. Dates set horizontal position, importance sets height, and undated items sit alongside the plot. Timeline shows windows and firm dates. Plan a session lets you assemble a time budget. Your planning choices stay in the browser and can be downloaded as CSV or JSON.

The starter demo has twelve invented people with sourced conversation briefs. Sol Reed’s profile shows who introduced you and an introduction Sol made for you. Mira Quill has a professional base. Open a source on either profile to inspect the fictional conversation.

The [fictional review dashboard](examples/review-dashboard/index.html) is also included in the ZIP. Open its index locally for the findings browser with ask status and directions, goal shortlists, projects, lists, profile evidence and exports.

## Your data

The [skill and import guide](SKILL.md) covers Apple Messages exports, WhatsApp text chats, reviewed people/asks, source privacy labels, and native hashtag replies. Build from an existing workspace with `python3 scripts/build.py /path/to/workspace`. Keep transcripts, generated pages and the status database outside the starter repository.

The public starter is independently runnable. It includes a collapsible directory, directional asks, knowledge and Gestalt views, independent history filters, explicit tags and inline source context. Imports come from files you choose. This distribution has no hosted CRM sync or background message capture.

Open **Remy Vale → All findings** to see one identifying tagline, the date and channel of the latest direct message, and the conversation brief. Expand the full details for career history. The [reusable workflows](skills/ideaflow-network-workflow/references/profile-workflows.md) cover profile review, identity matching, introductions, catch-ups and design checks.

Additional agent skills cover [network setup](skills/network-knowledge-setup/SKILL.md) and [evidence-backed network review](skills/ideaflow-network-workflow/SKILL.md), including the [curated prompt library](skills/ideaflow-network-workflow/references/prompt-library.md).
