"""Build an offline people and conversation index using only the standard library."""
import argparse
import csv
import html
import os
from pathlib import Path
import tempfile
from string import Template
from urllib.parse import quote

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
        writer.writerow(COLUMNS)
        writer.writerows([
            ["Remy Vale", "Offer", "Bring a telescope on Friday", "Messages/Remy Vale.txt"],
            ["Sol Reed", "Ask", "Meet at dusk?", "WhatsApp/Park night.txt"],
            ["Remy Vale", "Group conversation", "", "WhatsApp/Park night.txt"],
        ])

def build(root):
    archive = root / "transcripts"
    if not archive.is_dir() or archive.is_symlink():
        raise ValueError("Expected a local transcripts directory.")
    sources = {}
    for channel in sorted(archive.iterdir()):
        if channel.is_symlink() or not channel.is_dir():
            continue
        for path in sorted(channel.glob("*.txt")):
            if not path.is_symlink() and path.is_file() and path.stat().st_size:
                sources[path.relative_to(archive).as_posix()] = path
    def link(key):
        url = "./transcripts/" + quote(key)
        return f'<a href="{url}">{html.escape(key)}</a>'

    people = {}
    catalog = root / "people.csv"
    if catalog.exists():
        with catalog.open(newline="", encoding="utf-8-sig") as stream:
            reader = csv.DictReader(stream)
            if reader.fieldnames != COLUMNS:
                raise ValueError("people.csv needs the header " + ",".join(COLUMNS))
            for row in reader:
                if None in row or any(row[k] is None for k in COLUMNS):
                    raise ValueError(f"Expected four CSV fields on line {reader.line_num}.")
                name, kind, note, source = (row[k] for k in COLUMNS)
                if not name or source not in sources:
                    raise ValueError(f"Check person and transcript reference on CSV line {reader.line_num}.")
                details = " · ".join(html.escape(v) for v in [kind, note] if v)
                people.setdefault(name, []).append(f"<li>{details} {link(source)}</li>")

    cards = []
    for name in sorted(people, key=str.casefold):
        items = "".join(people[name])
        cards.append(f"<article><h3>{html.escape(name)}</h3><ul>{items}</ul></article>")
    conversations = "".join(f"<li>{link(key)}</li>" for key in sources)
    template = TEMPLATE.read_text(encoding="utf-8")
    # Single pass keeps placeholder-like text in user input literal.
    page = Template(template).substitute(
        people="".join(cards) or "<p>No reviewed people yet.</p>",
        conversations=conversations or "<li>No text transcripts yet.</li>",
        count=f"{len(people)} people · {len(sources)} transcripts",
    )
    with tempfile.NamedTemporaryFile(mode="w", dir=root, encoding="utf-8", delete=False) as tmp:
        tmp.write(page)
    os.replace(tmp.name, root / "index.html")
    print(f"Built index.html with {len(people)} people and {len(sources)} transcripts.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workspace", type=Path)
    parser.add_argument("--demo", action="store_true", help="Create fictional data in a new directory")
    args = parser.parse_args()
    os.umask(0o077)
    try:
        if args.demo:
            make_demo(args.workspace)
        build(args.workspace)
    except (ValueError, OSError, csv.Error) as error:
        parser.exit(1, f"{error}\n")
