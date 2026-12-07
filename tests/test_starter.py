import csv
import json
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from build import build, make_demo
from entries import project
from import_apple import export


class Starter(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)/'demo'
        make_demo(self.root)

    def test_sourced_professional_and_personal_details(self):
        records = project(self.root, "ordinary")["items"]
        contact = project(self.root, "ordinary")["latest_contacts"]["Remy Vale"]
        self.assertEqual((contact["channel"], contact["direction"]), ("Messages", "in"))
        self.assertEqual(contact["excerpt"], "I started a neighborhood stargazing club today.")
        details = [row for row in records if row.get("profile_person") == "Remy Vale"]
        self.assertEqual(len(details), 2)
        career = next(row for row in details if row["brief_rank"])
        self.assertEqual(career["brief_rank"], 1)
        self.assertTrue(any(e["cited"] and "Lantern Lab" in e["text"] for e in career["evidence"]))
        update = next(row for row in details if row["observed_on"])
        self.assertEqual(update["observed_on"], "2025-06-03")
        (self.root / "visibility.json").write_text(json.dumps({"people": {"Remy Vale": "confidential"}}))
        self.assertFalse(project(self.root, "ordinary")["latest_contacts"])
        self.assertFalse(any(row.get("profile_person") == "Remy Vale" for row in project(self.root, "ordinary")["items"]))

    def test_catchups_and_profile_context_follow_the_projection(self):
        records = project(self.root, "ordinary")["items"]
        self.assertEqual(len({r["profile_person"] for r in records if r.get("brief_rank")}), 12)
        self.assertTrue(any(r.get("profile_kind") == "Introduced by" for r in records))
        build(self.root)
        from re import search
        def suggestions():
            page = (self.root/"Catch-ups.html").read_text()
            return json.loads(search(r'id="feed-data">(.*?)</script>',page)[1])
        self.assertEqual({r["mode"] for r in suggestions()}, {"window","deadline","none"})
        self.assertEqual(len(suggestions()), 4)
        (self.root/"visibility.json").write_text(json.dumps({"sources":{"WhatsApp/Park night.txt":"confidential"}}))
        build(self.root)
        self.assertEqual(suggestions(), [])
        self.assertNotIn("Mira Quill", (self.root/"Catch-ups.html").read_text())

    def test_tags_status_and_rebuild(self):
        first=project(self.root,'ordinary')
        task,=[r for r in first['items'] if r['status']=='Open Gestalt']
        self.assertEqual(task['title'],'Bring the star chart too.')
        self.assertEqual(task['tags'],['astronomy','to-do'])
        self.assertTrue(any('#to-do' in e['text'] for e in task['evidence']))
        build(self.root);before=(self.root/'index.html').read_bytes()
        build(self.root);self.assertEqual(before,(self.root/'index.html').read_bytes())

    def test_visibility_covers_whole_conversation(self):
        (self.root/'visibility.json').write_text(json.dumps({'people':{'Remy Vale':'romantic'},'sources':{'WhatsApp/Park night.txt':'confidential'}}))
        ordinary=project(self.root,'ordinary')
        self.assertEqual((ordinary['items'],ordinary['sources']),([],[]))
        dating=project(self.root,'dating')
        self.assertEqual([s['name'] for s in dating['sources']],['Messages/Remy Vale.txt'])
        self.assertEqual(len(project(self.root,'all')['sources']),2)

    def test_legacy_csv_and_plaintext(self):
        (self.root/'messages.jsonl').unlink()
        with (self.root/'people.csv').open('w',newline='') as f:
            writer=csv.writer(f);writer.writerow(['person','kind','note','source'])
            writer.writerow(['Remy Vale','Offer','Did you find it?','Messages/Remy Vale.txt'])
        rows=project(self.root,'ordinary')['items']
        self.assertTrue(rows[0]['brief'])
        tagged=next(r for r in rows if r['status']=='Open Gestalt')
        self.assertIn('#to-do',tagged['title'])
        self.assertNotEqual(tagged['title'],'Bring the star chart too.')

    def test_synthetic_apple_reply_import(self):
        source=Path(self.tmp.name)/'messages.db'
        with sqlite3.connect(source) as db:
            db.executescript("""
                create table chat(guid text,style integer);
                create table message(guid text,is_from_me integer,text text,thread_originator_guid text,date integer);
                create table chat_message_join(chat_id integer,message_id integer);
                insert into chat values('fixture',45);
                insert into message values('a',0,'Bring the chart.',null,1),('b',1,'#to-do','a',2),('c',0,null,null,3);
                insert into chat_message_join values(1,1),(1,2),(1,3);
            """)
        dest=Path(self.tmp.name)/'pilot'
        self.assertEqual(export(source,'fixture','Remy','You',dest),(2,1))
        task,=[r for r in project(dest,'ordinary')['items'] if r['status']=='Open Gestalt']
        self.assertEqual(task['title'],'Bring the chart.')
        self.assertIn('#to-do',task['evidence'][-1]['text'])

    def test_missing_reply_and_literal_markup(self):
        f=self.root/'messages.jsonl';rows=[json.loads(s) for s in f.read_text().splitlines()]
        rows[2]['reply_to']='absent';rows[3]['text']='</script> #idea'
        f.write_text(''.join(json.dumps(r)+'\n' for r in rows))
        self.assertFalse(any(r['status']=='Open Gestalt' for r in project(self.root,'ordinary')['items']))
        build(self.root);self.assertNotIn('</script> #idea',(self.root/'index.html').read_text())


if __name__=='__main__':
    unittest.main()
