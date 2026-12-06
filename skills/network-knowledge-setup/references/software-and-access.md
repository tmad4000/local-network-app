# Software and access checklist

[Skill](../SKILL.md)

## Minimum demo

Python 3.8+ and a browser are sufficient for the starter. From the repository root choose a new fictional demo folder and run the built-in checks.

```sh
python3 scripts/build.py --demo /path/to/new-demo
python3 -m unittest discover -s tests
```

Open the generated index.html or use the local server described in the starter guide.

## Optional tools, selected by source

- Codex: use [official setup](https://learn.chatgpt.com/docs/cli). An existing desktop session is enough for agent-assisted work; no separate API key is needed merely to run the static demo.
- Beeper: [API/MCP documentation](https://developers.beeper.com/desktop-api/). Discover server/version/account identity; store credentials in a secret store or protected owner-local file. Use supported token lifetime controls rather than promising never-expiring access. Save opaque cursors without modifying them.
- WhatsApp phone export: useful for an exact older-history comparison. App or account-info export mechanisms are not interchangeable with message-content exports. Check current vendor documentation for the requested route.
- iMazing: [Data Access Only vs full backup](https://imazing.com/guides/data-access-only-vs-full-backup-in-imazing). Check existing encrypted backups, USB connectivity, destination and measured space. Ask the owner to handle device Trust and backup-password prompts. Initial USB capture is a practical default; Wi-Fi scheduling is a separate optional setup, not automatically enabled.
- Mac Messages/Contacts: readonly source access may need OS permission. Use supported APIs where available; database schema and filesystem layouts vary. Never edit live application databases to extract history.
- GitHub CLI: `gh auth status`, authorized `gh auth login`, then `gh auth setup-git`. OS credential storage and browser login are distinct. Verify the active account before repo creation, then private visibility and invite status afterward. [Official auth guide](https://cli.github.com/manual/gh_auth_login).
- Claude Code: [official setup](https://code.claude.com/docs/en/setup). Verify actual model availability and cost. “Fable” was a requested alias in this project, not a portable dependency. Send a fictional design brief by default; a text critique is not a screenshot review.
- Ideaflow connector: discover tools and permissions at runtime. Read/write scope is app-specific. Access to Social does not establish OpenChat write access or a shared physical data store.

## Failure distinctions

| Symptom | First useful check |
|---|---|
| Browser signed in, CLI signed out | Complete CLI’s own device authorization; do not scrape browser credentials. |
| Read calls work, writes fail | Inspect app-specific scopes and target ownership; do not repeatedly resubmit mutations. |
| Keychain prompt | Owner handles system authentication; avoid duplicating permanent credentials. |
| Local file opens manually but automation denies it | Record policy limitation. Do not bypass by a second browser or loopback server serving the denied content. |
| Export older than API | Compare exact chat/account IDs, date filters, cursor progression and phone evidence. Preserve the larger export before processing. |
| Missing app database in an old backup | Confirm backup contents; do not conclude encryption prevents future backups. |
| Tool says queued | Report queued, not visibly opened or completed. |

Do not install every optional application simply because it appears here. Install what the requested phase needs, using the vendor’s current instructions.
