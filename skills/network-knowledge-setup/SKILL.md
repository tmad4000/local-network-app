---
name: network-knowledge-setup
description: Set up and validate an offline personal-network viewer, then plan or run an authorized message-history pilot with source coverage and confidentiality controls. Use for replicating this workspace, not routine message sending.
---

# Set up a network-knowledge workspace

Start with the [starter guide](../../SKILL.md). From the repository root run `python3 scripts/build.py --demo /path/to/new-demo`, then open `index.html` in that directory. Run `python3 -m unittest discover -s tests` to check the importer and viewer. For a real workspace use the owner's chosen directory, then rebuild without `--demo`.

For a real-history pilot read [acquisition and review](references/acquisition-and-review.md). For a connector outside this starter, use [software and access](references/software-and-access.md) to establish the actual capabilities. The starter's Apple and WhatsApp import formats are documented in the root guide.
