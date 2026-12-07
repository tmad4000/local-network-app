"""Project reviewed rows and explicit tags into one offline, visibility-scoped workspace."""
import csv
import hashlib
import json
import re
from datetime import date, datetime, timezone
from pathlib import Path
from urllib.parse import quote
from resources import shared_urls

BASE = ("person", "kind", "note", "source")
EXTRA = {"window_start", "importance", "minutes", "brief_rank", "observed_on", "id", "asked_by", "asked_of", "status", "through", "coordination", "line", "visibility", "context", "assigned_to", "handle"}
STATES = ("Open Gestalt", "In progress", "Done", "Deferred", "Knowledge", "Archived")
TAG = re.compile(r"(?<![\w/#&=])#([^\W\d_][\w]*(?:-[\w]+)*)")
BRIEF = re.compile(r"(?:did you find it|are you able to find it|did you get it|are you there|any update|what.s your eta)[?!. ]*", re.I)


def stable(*values):
    return hashlib.sha256(json.dumps(values, ensure_ascii=False).encode()).hexdigest()[:32]


def tags(text):
    clean = re.sub(r"(?:https?://|www\.)\S+", " ", text, flags=re.I)
    return sorted({m.group(1).casefold() for m in TAG.finditer(clean)})


def project(root, view):
    archive = root / "transcripts"
    if not archive.is_dir() or archive.is_symlink():
        raise ValueError("Expected a transcripts directory in the workspace.")
    paths = {p.relative_to(archive).as_posix(): p for folder in sorted(archive.iterdir())
             if folder.is_dir() and not folder.is_symlink() for p in sorted(folder.glob("*.txt"))
             if p.is_file() and not p.is_symlink() and p.stat().st_size}
    settings = root / "visibility.json"
    labels = json.loads(settings.read_text()) if settings.exists() else {}
    if not isinstance(labels, dict) or set(labels) - {"people", "sources"}:
        raise ValueError("visibility.json accepts people and sources maps.")
    for table in labels.values():
        if not isinstance(table, dict) or any(v not in ("ordinary", "romantic", "confidential") for v in table.values()):
            raise ValueError("Unknown visibility label.")
    scope = {source: {labels.get("sources", {}).get(source, "ordinary")} for source in paths}
    participants = {source: set() for source in paths}
    csv_file = root / "people.csv"
    rows = []
    reviewed_ids = set()
    if csv_file.exists():
        with csv_file.open(newline="", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            fields = reader.fieldnames or []
            if not set(BASE) <= set(fields) or set(fields) - set(BASE) - EXTRA or len(set(fields)) != len(fields):
                raise ValueError("Invalid people.csv header. See SKILL.md.")
            for row in reader:
                if None in row or any(v is None for v in row.values()) or not row["person"] or row["source"] not in paths:
                    raise ValueError(f"Invalid person or source on CSV line {reader.line_num}.")
                if row.get("id"):
                    if row["id"] in reviewed_ids:
                        raise ValueError(f"Duplicate reviewed ID on CSV line {reader.line_num}.")
                    reviewed_ids.add(row["id"])
                if row.get("status") and row["status"] not in STATES:
                    raise ValueError(f"Unknown status on CSV line {reader.line_num}.")
                if row.get("through"):
                    if date.fromisoformat(row["through"]).isoformat() != row["through"]:
                        raise ValueError(f"Use YYYY-MM-DD on CSV line {reader.line_num}.")
                visibility = row.get("visibility") or "ordinary"
                if visibility not in ("ordinary", "romantic", "confidential"):
                    raise ValueError(f"Unknown visibility on CSV line {reader.line_num}.")
                if row.get("coordination","").lower() not in ("","true","false"):
                    raise ValueError(f"Invalid coordination on CSV line {reader.line_num}.")
                scope[row["source"]].add(visibility)
                participants[row["source"]].update(n for n in (row["person"],row.get("asked_by"),row.get("asked_of"),row.get("assigned_to")) if n)
                rows.append(row)
    # Optional native-export supplement. IDs are unique within each conversation.
    events = {s: {} for s in paths}
    metadata = root / "messages.jsonl"
    if metadata.exists():
        with metadata.open(encoding="utf-8") as f:
            for number, raw in enumerate(f, 1):
                if not raw.strip():
                    continue
                e = json.loads(raw)
                if not isinstance(e,dict):
                    raise ValueError(f"Expected a message object on JSONL line {number}.")
                if "line" in e and (type(e["line"]) is not int or e["line"] < 1):
                    raise ValueError(f"Invalid source line on JSONL line {number}.")
                if e.get("reply_to") is not None and not isinstance(e["reply_to"],str):
                    raise ValueError(f"Invalid reply ID on JSONL line {number}.")
                titles=e.get("resource_titles", {})
                if not isinstance(titles, dict) or any(not isinstance(k,str) or not isinstance(v,str) or len(v)>240 for k,v in titles.items()):
                    raise ValueError(f"Invalid resource titles on JSONL line {number}.")
                source = e.get("source")
                if source not in paths or not all(isinstance(e.get(k),str) and e[k] for k in ("id","text","author")):
                    raise ValueError(f"Invalid message on JSONL line {number}.")
                if e["id"] in events[source]:
                    raise ValueError(f"Duplicate message ID on JSONL line {number}.")
                events[source][e["id"]] = e
                participants[source].add(e["author"])
    for source, members in participants.items():
        scope[source].update(labels.get("people", {}).get(n, "ordinary") for n in members)
    def visible(s):
        flags = scope[s]
        return view == "all" or (view == "ordinary" and flags <= {"ordinary"}) or (
            view == "dating" and "romantic" in flags and "confidential" not in flags)
    allowed = {s:p for s,p in paths.items() if visible(s)}
    items = {}
    cached = {}
    def lines(s):
        if s not in cached:
            cached[s] = allowed[s].read_text(encoding="utf-8-sig").splitlines()
        return cached[s]
    def line_context(s, pos):
        text = lines(s)
        if not 1 <= pos <= len(text):
            raise ValueError(f"Source line outside {s}.")
        return [dict(text=text[i-1], cited=i==pos) for i in range(max(1,pos-2),min(len(text),pos+2)+1)]
    def add(id, source, title, **fields):
        if id in items:
            raise ValueError("Duplicate entry. Give distinct reviewed rows unique IDs.")
        item = dict(id=id, source=source, title=title, people=[], kind="Knowledge", status="", through="",
                    coordination=False, brief=bool(BRIEF.fullmatch(title.strip())), tags=[], evidence=[], context="",
                    asked_by="", asked_of="", assigned_to="", handle="", resources=[])
        item.update(fields)
        items[id] = item
        return item
    by_line = {}
    for row in rows:
        s = row["source"]
        if s not in allowed:
            continue
        pos = int(row["line"]) if row.get("line") else None
        detail = {}
        if row["kind"] in ("Professional detail", "Personal update", "How you met", "Introduced by", "Early connection", "Professional base", "Lives in", "Grew up in", "Introductions they made"):
            if not pos or not 1 <= pos <= len(lines(s)):
                raise ValueError("Profile details need a valid evidence line.")
            rank = row.get("brief_rank") or ""
            if rank and (row["kind"] != "Professional detail" or rank not in ("1", "2", "3")):
                raise ValueError("A career highlight needs a brief_rank of 1, 2 or 3.")
            observed = row.get("observed_on") or ""
            if observed and date.fromisoformat(observed).isoformat() != observed:
                raise ValueError("Use YYYY-MM-DD for observed_on.")
            detail = dict(profile_person=row["person"], profile_kind=row["kind"],
                          brief_rank=int(rank) if rank else None, observed_on=observed)
        if row["kind"] == "Catch-up":
            if not pos or not 1 <= pos <= len(lines(s)):
                raise ValueError("Catch-ups need a valid evidence line.")
            start = row.get("window_start") or ""
            end = row.get("through") or ""
            if start and (date.fromisoformat(start).isoformat() != start or not end or end < start):
                raise ValueError("A review window needs ordered start and end dates.")
            importance = row.get("importance") or "2"
            minutes = row.get("minutes") or "15"
            if importance not in ("1","2","3") or minutes not in ("5","10","15","30","60"):
                raise ValueError("Choose a supported importance and time estimate.")
            detail = dict(window_start=start, importance=int(importance), minutes=int(minutes))
        id = stable("reviewed",row["id"]) if row.get("id") else stable("row",*(row[k] for k in BASE))
        item = add(id,s,row["note"] or row["kind"],people=sorted(set(filter(None,[row["person"],row.get("asked_by"),row.get("asked_of"),row.get("assigned_to")]))),
                   **detail, kind=row["kind"],status=row.get("status",""),through=row.get("through",""),
                   coordination=row.get("coordination","").lower()=="true",context=row.get("context",""),
                   asked_by=row.get("asked_by",""),asked_of=row.get("asked_of",""),
                   assigned_to=row.get("assigned_to",""),handle=row.get("handle",""),
                   evidence=line_context(s,pos) if pos else [])
        if pos:
            by_line.setdefault((s,pos),[]).append(item)
    direct_peers = {}
    for row in rows:
        if row["kind"] == "Conversation" and row["note"] == "Direct conversation":
            direct_peers.setdefault(row["source"], set()).add(row["person"])
    direct = {source: next(iter(peers)) for source, peers in direct_peers.items() if len(peers) == 1}
    contacts = {}
    for s in sorted(allowed):
        native = events[s]
        peer = direct.get(s)
        if peer:
            for event in native.values():
                if not event.get("sent_at"):
                    continue
                instant = datetime.fromisoformat(event["sent_at"].replace("Z", "+00:00"))
                if instant.utcoffset() is None:
                    raise ValueError("Native message timestamps need a time zone.")
                stamp = instant.astimezone(timezone.utc).isoformat(timespec="microseconds")
                if peer not in contacts or stamp > contacts[peer]["sent_at"]:
                    text = ' '.join(event['text'].split())
                    preview = text if len(text) <= 180 else text[:179].rstrip() + '…'
                    contacts[peer] = dict(excerpt=preview, sent_at=stamp, channel=s.split("/")[0],
                                          url="./transcripts/" + quote(s),
                                          direction=event.get("direction") or ("in" if event["author"] == peer else ""))
        # A supplied native stream owns tag extraction for its entire conversation.
        if native:
            stream = list(native.values())
        else:
            stream = [dict(id=str(i),text=t,line=i) for i,t in enumerate(lines(s),1) if "#" in t or "http" in t.lower()]
        for event in stream:
            found = tags(event["text"])
            urls = shared_urls(event["text"])
            if not found and not urls:
                continue
            parent = event.get("reply_to") if found else None
            target = native.get(parent) if parent else event
            if target is None:  # A quoted parent is missing from this export.
                continue
            pos = target.get("line")
            linked = by_line.get((s,pos),[]) if pos else []
            id = stable("message" if native else "line",s,target["id"])
            item = linked[0] if len(linked)==1 else items.get(id)
            if item is None:
                body = target["text"].strip()
                title = re.sub(r"\s+"," ",body)
                item = add(id,s,title if len(title)<=160 else title[:157]+"…",
                           people=sorted(participants[s]) if len(participants[s])==1 else [],
                           evidence=line_context(s,pos) if pos else [dict(text=body,cited=True)])
                if native:
                    item["people"] = sorted({n for n in (target["author"],event["author"],direct.get(s)) if n})
            destinations = shared_urls(target["text"])
            if destinations:
                titles = target.get("resource_titles", {})
                item["resources"] = [{"url":u,"title":titles.get(u) or u} for u in destinations]
                if not linked and item["kind"]=="Knowledge":
                    item["kind"]="Resource"
                    if len(destinations)==1 and (item["resources"][0]["title"] != destinations[0] or target["text"].strip()==destinations[0]):
                        item["title"]=item["resources"][0]["title"]
            if not found:
                continue
            item["tags"] = sorted(set(item["tags"]) | set(found))
            if (item["kind"].lower()=="knowledge" or not linked and item["kind"]=="Resource") and {"to-do","todo"} & set(item["tags"]):
                item["kind"]="To-do"
            if parent:
                reply = dict(text=event["author"]+": "+event["text"],cited=False)
                if reply not in item["evidence"]:
                    item["evidence"].append(reply)
            if not item["status"] or item.get("tag_status"):
                item["status"] = "Open Gestalt" if {"to-do","todo"} & set(item["tags"]) else "Knowledge"
                item["tag_status"] = True
    return dict(view=view, latest_contacts=contacts, items=list(items.values()), sources=[dict(name=s,url="./transcripts/"+quote(s)) for s in allowed])
