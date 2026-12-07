"""Build an offline people and conversation index using only the standard library."""
import argparse
import csv
import json
import os
from pathlib import Path
import tempfile
from string import Template
from entries import project
from catchups import build_planning, demo_rows

TEMPLATE = Path(__file__).resolve().parent.parent / "assets" / "index.html"
COLUMNS = ["person", "kind", "note", "source"]

def make_demo(root):
    root.mkdir(mode=0o700, parents=True, exist_ok=False)
    for channel, filename, content in [
        ("Messages", "Remy Vale.txt", "Remy: I can bring a telescope to the park on Friday."),
        ("WhatsApp", "Park night.txt", "Sol: Shall we meet at dusk?\nRemy: I'll bring the telescope."),
    ]:
        folder = root / "transcripts" / channel
        folder.mkdir(parents=True)
        (folder / filename).write_text(content + "\n", encoding="utf-8")
    with (root / "people.csv").open("w", newline="", encoding="utf-8") as stream:
        writer = csv.writer(stream)
        writer.writerow(COLUMNS + ["id","asked_by","asked_of","line","coordination","through","context","brief_rank","observed_on"])
        writer.writerows(row + ["", ""] for row in [
            ["Remy Vale", "Conversation", "Direct conversation", "Messages/Remy Vale.txt","direct","","","","","",""],
            ["Remy Vale", "Offer", "Bring a telescope on Friday", "Messages/Remy Vale.txt","telescope","","","1","","",""],
            ["Sol Reed", "Ask", "Sol asked about meeting at dusk.", "WhatsApp/Park night.txt","dusk","Sol Reed","","1","true","2025-06-01",""],
            ["Remy Vale", "Group conversation", "", "WhatsApp/Park night.txt","park","","","","","",""],
        ])

        writer.writerows([
            ["Remy Vale", "Professional detail", "Builds exhibits at the fictional Lantern Lab.", "Messages/Remy Vale.txt", "exhibits", "", "", "6", "", "", "", "1", ""],
            ["Remy Vale", "Personal update", "Started a neighborhood stargazing club.", "Messages/Remy Vale.txt", "stargazing", "", "", "7", "", "", "", "", "2025-06-03"],
        ])
    transcript = root / "transcripts" / "Messages" / "Remy Vale.txt"
    with transcript.open("a") as f:
        f.write("Remy: Bring the star chart too.\nSol: #to-do #astronomy\nRemy: The north gate is the observing entrance. #fieldnote\nRemy: https://example.org/night-sky\n")
        f.write("Remy: I build exhibits at Lantern Lab.\nRemy: I started a neighborhood stargazing club today.\n")
    demo_rows(root)
    messages = [
        ("r1","Remy Vale","I can bring a telescope to the park on Friday.",None),
        ("r2","Remy Vale","Bring the star chart too.",None),
        ("s1","Sol Reed","#to-do #astronomy","r2"),
        ("r3","Remy Vale","The north gate is the observing entrance. #fieldnote",None),
        ("r4","Remy Vale","https://example.org/night-sky",None),
        ("r5","Remy Vale","I build exhibits at Lantern Lab.",None),
        ("r6","Remy Vale","I started a neighborhood stargazing club today.",None),
    ]
    with (root/"messages.jsonl").open("w") as f:
        for i,(mid,author,text,parent) in enumerate(messages,1):
            event=dict(sent_at=f"2025-06-03T18:{i:02}:00+00:00",source="Messages/Remy Vale.txt",id=mid,author=author,text=text,line=i,reply_to=parent)
            if mid=="r4":
                event["resource_titles"]={text:"Night sky observing guide"}
            f.write(json.dumps(event)+"\n")

def build(root, view="ordinary"):
    data = project(root, view)
    # Keep this installation's browser preferences stable across rebuilds.
    identity = root / ".network-id"
    if not identity.exists():
        import uuid
        try:
            with identity.open("x") as f:
                f.write(uuid.uuid4().hex)
        except FileExistsError:
            pass
    data["workspace"] = identity.read_text().strip()
    assets = TEMPLATE.parent
    payload = json.dumps(data, ensure_ascii=True).replace("<", r"\u003c")
    feed_link = build_planning(root, view, data, assets)
    page = Template(TEMPLATE.read_text(encoding="utf-8")).substitute(
        data=payload, feed_link=feed_link, styles=(assets/"styles.css").read_text(), script=(assets/"app.js").read_text())
    filename = "index.html" if view == "ordinary" else view + ".html"
    with tempfile.NamedTemporaryFile(mode="w", dir=root, encoding="utf-8",delete=False) as tmp:
        tmp.write(page)
    os.replace(tmp.name, root / filename)
    print(f"Built {filename}: {len(data['items'])} entries and {len(data['sources'])} conversations.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workspace", type=Path)
    parser.add_argument("--demo", action="store_true", help="Create fictional data in a new directory")
    parser.add_argument("--view", choices=("ordinary","dating","all"), default="ordinary")
    args = parser.parse_args()
    os.umask(0o077)
    try:
        if args.demo:
            make_demo(args.workspace)
        build(args.workspace,args.view)
    except (ValueError, OSError, csv.Error) as error:
        parser.exit(1, f"{error}\n")
