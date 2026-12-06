import csv
import json
import plistlib
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from build import make_demo
from entries import project
from contact_names import lookup
from resources import preview_titles


class PortableRules(unittest.TestCase):
    def test_tasks_and_resource_citations(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)/'demo'
            make_demo(root)
            items=project(root,'ordinary')['items']
            task,=[r for r in items if r['status']=='Open Gestalt']
            self.assertEqual((task['kind'],task['assigned_to']),('To-do',''))
            url='https://example.org/night-sky'
            resource,=[r for r in items if r['kind']=='Resource']
            self.assertEqual(resource['resources'],[dict(url=url,title='Night sky observing guide')])
            self.assertTrue(any(url in e['text'] and e['cited'] for e in resource['evidence']))
            with (root/'people.csv').open('w',newline='') as f:
                w=csv.writer(f);w.writerow(['person','kind','note','source','line','assigned_to'])
                w.writerow(['Remy Vale','Knowledge','Bring Remy the chart','Messages/Remy Vale.txt',2,'You'])
            task,=[r for r in project(root,'ordinary')['items'] if r['status']=='Open Gestalt']
            self.assertEqual((task['kind'],task['assigned_to']),('To-do','You'))

    def test_exact_local_url_preview(self):
        url='https://example.org/short';u=plistlib.UID
        blob=plistlib.dumps({'$objects':['',{'originalURL':u(2),'title':u(4)},{'NS.relative':u(3)},url,'Night Sky · Calendar']},fmt=plistlib.FMT_BINARY)
        self.assertEqual(preview_titles(blob,[url]),{url:'Night Sky · Calendar'})
        self.assertEqual(preview_titles(blob,[url+'/other']),{})

    def test_exact_contact_agreement_and_ambiguity(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            with sqlite3.connect(root/'AddressBook-v22.abcddb') as db:
                db.executescript("""
                create table ZABCDRECORD(Z_PK,ZFIRSTNAME,ZLASTNAME,ZORGANIZATION,ZME);
                create table ZABCDPHONENUMBER(ZOWNER,ZFULLNUMBER);
                insert into ZABCDRECORD values(1,'Remy','Vale','',0),(2,'Remy','Vale','',0);
                insert into ZABCDPHONENUMBER values(1,'+1 202-555-0100'),(2,'+12025550100');
                """)
                self.assertEqual(lookup('+12025550100',root),'Remy Vale')
                self.assertEqual(lookup('5550100',root),'')
                db.execute("update ZABCDRECORD set ZFIRSTNAME='Sol' where Z_PK=2")
                db.commit()
                self.assertEqual(lookup('+12025550100',root),'')
