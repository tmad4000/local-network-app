# Local Network App

Build a personal network app on your own computer. Search people and notes, then open the conversation behind an ask, offer, or introduction. The starter includes a fictional demo and a skill for adding your own Apple Messages history or exported WhatsApp chats.

## Start with a coding agent

[Download the ZIP](https://github.com/tmad4000/local-network-app/archive/refs/heads/main.zip), unzip it, and open the folder in Codex or Claude Code. Paste this prompt:

> Read SKILL.md and build my local network app. Show me the fictional demo first, then help me add my iMessage history.

## Run the demo yourself

From the unzipped folder, run this with Python 3.8 or newer:

```sh
python3 scripts/build.py --demo "$HOME/MyNetwork-Demo"
```

Open `MyNetwork-Demo/index.html` in your home folder. Search for **telescope** and follow the Messages link to see who made the offer. The demo runs offline using Python's standard library and a browser.

To use your own history, follow the [export and import guide](SKILL.md). A live Messages export runs on the Mac where the messages are stored. Keep the generated workspace, including its transcripts and notes, in a private folder outside the repository.
