"""Create a new private starter workspace from one selected direct Apple Messages thread."""
import argparse
import csv
import json
import os
import shutil
import sqlite3
import tempfile
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path


from contact_names import lookup
from resources import shared_urls, preview_titles


def export(db_path, guid, person, owner, dest):
    dest=dest.resolve()
    if dest.exists():
        raise ValueError("Choose a new workspace directory.")
    dest.parent.mkdir(parents=True,exist_ok=True)
    stage=Path(tempfile.mkdtemp(dir=dest.parent,prefix=".network-import-"))
    try:
        with closing(sqlite3.connect(db_path.resolve().as_uri()+"?mode=ro",uri=True)) as db:
            db.execute("pragma query_only=on")
            db.execute("begin")
            chats=db.execute("select rowid,style from chat where guid=?",(guid,)).fetchall()
            if len(chats)!=1 or chats[0][1]!=45:
                raise ValueError("Choose the exact GUID for one direct chat.")
            chat_columns={r[1] for r in db.execute('pragma table_info(chat)')}
            handle = db.execute('select chat_identifier from chat where rowid=?',(chats[0][0],)).fetchone()[0] if 'chat_identifier' in chat_columns else ''
            if not person and handle:
                person = lookup(handle) or handle
            if not person:
                raise ValueError("This chat has no identifier. Supply --person with a verified name.")
            columns={r[1] for r in db.execute('pragma table_info(message)')}
            # Only use verified plain-text bodies. Rich-text-only rows are counted and skipped.
            parent_cols=[f"nullif(m.{k},'')" for k in ('reply_to_guid','thread_originator_guid') if k in columns]
            parent='coalesce('+','.join([*parent_cols,'null'])+')' if parent_cols else 'null'
            conditions=['j.chat_id=?']
            for k in ('associated_message_type','is_spam','is_corrupt','date_retracted','is_forward','item_type'):
                if k in columns:
                    conditions.append('coalesce(m.'+k+',0)=0')
            payload = "m.payload_data" if "payload_data" in columns else "null"
            query=f"""select m.guid,m.is_from_me,m.text,{parent},{payload},m.date
                from message m join chat_message_join j on j.message_id=m.rowid
                where {' and '.join(conditions)} order by m.date,m.rowid"""
            folder=stage/'transcripts'/'Messages'
            folder.mkdir(parents=True)
            source='Messages/Conversation.txt'
            retained=skipped=0
            seen=set()
            with (stage/'messages.jsonl').open('w',encoding='utf-8') as meta, (stage/'transcripts'/source).open('w',encoding='utf-8') as text:
                line=1
                for mid,outbound,body,reply,blob,sent in db.execute(query,(chats[0][0],)):
                    if not mid or mid in seen or outbound not in (0,1) or not body or not body.strip(' \n\r\t\ufffc'):
                        skipped+=1
                        continue
                    seen.add(mid)
                    author=owner if outbound else person
                    body=body.replace('\ufffc','').strip()
                    output=f'{author}: {body}\n'
                    text.write(output)
                    event=dict(source=source,id=mid,author=author,text=body,line=line,reply_to=reply)
                    if sent and sent > 0:
                        seconds = sent / 1e9 if sent > 10**12 else sent
                        event["sent_at"] = (datetime(2001,1,1,tzinfo=timezone.utc) + timedelta(seconds=seconds)).isoformat()
                        event["direction"] = "out" if outbound else "in"
                    titles=preview_titles(blob, shared_urls(body))
                    if titles:
                        event['resource_titles']=titles
                    meta.write(json.dumps(event)+'\n')
                    line+=len(output.splitlines())
                    retained+=1
            if not retained:
                raise ValueError("This chat has no eligible plain-text messages.")
        with (stage/'people.csv').open('w',newline='',encoding='utf-8') as f:
            writer=csv.writer(f)
            writer.writerow(['person','kind','note','source','handle'])
            writer.writerow([person,'Conversation','Direct conversation',source,handle or ''])
        stage.rename(dest)
        return retained,skipped
    finally:
        if stage.exists():
            shutil.rmtree(stage)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('workspace',type=Path)
    p.add_argument('--chat-guid',required=True,help='Exact native GUID of the selected direct conversation')
    p.add_argument('--person',help='Owner-confirmed name, overriding the Contacts lookup or exact chat identifier')
    p.add_argument('--owner',default='You')
    p.add_argument('--database',type=Path,default=Path.home()/'Library/Messages/chat.db')
    args=p.parse_args();os.umask(0o077)
    try:
        retained,skipped=export(args.database,args.chat_guid,args.person,args.owner,args.workspace)
    except (ValueError,OSError,sqlite3.Error) as e:
        p.exit(1,str(e)+'\n')
    print(f'Imported {retained} text messages; skipped {skipped} unsupported rows. Run scripts/serve.py on the workspace.')
