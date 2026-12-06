"""Build an offline planning workspace from this view's already eligible rows."""
import csv
from datetime import date, timedelta
from html import escape
import json
import os
from pathlib import Path
import tempfile


def write_page(path, text):
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, encoding="utf-8", delete=False) as out:
        out.write(text)
    os.replace(out.name, path)


def build_planning(root, view, data, assets):
    stem = "Catch-ups" if view == "ordinary" else "Catch-ups-" + view
    main = "index.html" if view == "ordinary" else view + ".html"
    source_urls = {s["name"]: s["url"] for s in data["sources"]}
    suggestions = []
    for row in data["items"]:
        if row["kind"] != "Catch-up":
            continue
        start, end = row["window_start"], row["through"]
        suggestions.append(dict(id=row["id"], title=row["title"], reason=row["context"],
                                goal="", mode="window" if start else "deadline" if end else "none",
                                start=start, end=end, importance=row["importance"], minutes=row["minutes"],
                                sourceLabel=row["source"], sourceUrl=source_urls[row["source"]]))
    def render(name):
        html = (assets/name).read_text(encoding="utf-8")
        for marker, filename, tag in [("chart-style","priority-chart.css","style"),("chart-script","priority-chart.js","script"),("feed-script","catch-up-feed.js","script")]:
            html = html.replace("<!-- "+marker+" -->","<"+tag+">"+(assets/filename).read_text(encoding="utf-8")+"</"+tag+">")
        return html
    feed = render("catch-up-feed.html")
    feed = feed.replace('href="Goals.html">← Goals','href="'+main+'">← My Network')
    feed = feed.replace("design/Catch-up%20studio.html",stem+"-designs.html")
    feed = feed.replace('id="feed-data">[]','id="feed-data">'+json.dumps(suggestions).replace("<",r"\u003c"))
    feed = feed.replace('my-network.catch-up-feed.v1',escape("network.catchups."+data["workspace"]+"."+view, quote=True))
    write_page(root/(stem+".html"),feed)
    studio = render("catch-up-studio.html").replace("../Catch-ups.html",stem+".html").replace('../Goals.html">Goals',main+'">My Network')
    write_page(root/(stem+"-designs.html"),studio)
    return stem+".html"


def demo_rows(root):
    """Use only invented people, messages, locations and introductions."""
    path = root/"people.csv"
    with path.open(newline="", encoding="utf-8") as stream:
        reader = csv.DictReader(stream)
        fields = reader.fieldnames + ["window_start","importance","minutes"]
        rows = list(reader)
    group = "WhatsApp/Park night.txt"
    transcript = root/"transcripts"/group
    line = len(transcript.read_text().splitlines())
    def add(person, kind, note, quote, **extra):
        nonlocal line
        with transcript.open("a",encoding="utf-8") as out:
            out.write(person+": "+quote+"\n")
        line += 1
        rows.append(dict(person=person,kind=kind,note=note,source=group,line=line,**extra))
    roles = [
        ("Sol Reed","Maps the imaginary night garden"),("Mira Quill","Designs cloud instruments"),
        ("Asha Fenn","Leads the paper planetarium"),("Luis Wren","Builds museum dioramas"),
        ("Tavi Brook","Coordinates the lantern walk"),("Nori Finch","Illustrates field guides"),
        ("Kit Lumen","Runs a model railway club"),("Pia Fern","Catalogs the seed library"),
        ("Eli Moss","Designs toy telescopes"),("Cleo Frost","Composes music for puppet shows"),
        ("Ira Vale","Restores mechanical clocks")]
    for name,role in roles:
        add(name,"Professional detail",role+".","My role: "+role+".",brief_rank="1")
    add("Sol Reed","Introduced by","Mira Quill introduced us at the paper planetarium.",
        "Mira introduced us at the paper planetarium.")
    add("Mira Quill","Professional base","Cloud Harbor, a fictional region.","My studio is in Cloud Harbor.")
    add("Asha Fenn","Early connection","We worked on the cardboard dome.","We built the cardboard dome together.")
    add("Sol Reed","Introductions they made","Connected you with Ira for the clock exhibit.","I introduced you to Ira for the clock exhibit.")
    now=date.today()
    def when(n):return (now+timedelta(days=n)).isoformat()
    add("Mira Quill","Catch-up","Mira · plan the cloud exhibit","Let's plan the cloud exhibit this week.",
        window_start=when(-2),through=when(4),importance="3",minutes="15")
    add("Luis Wren","Catch-up","Luis · send the model plans","Please send the model plans by the agreed review date.",
        through=when(2),importance="2",minutes="5")
    add("Asha Fenn","Catch-up","Asha · coffee after the show","Coffee after the show would be lovely sometime.",importance="2")
    add("Sol Reed","Catch-up","Sol · walk the night garden","Let's walk through the night garden toward the end of the month.",
        window_start=when(14),through=when(21),importance="3",minutes="30")
    with path.open("w",newline="",encoding="utf-8") as stream:
        writer=csv.DictWriter(stream,fieldnames=fields);writer.writeheader();writer.writerows(rows)
