"""Serve one workspace projection and persist status edits on this computer."""
import argparse
import json
import os
from pathlib import Path
import sqlite3
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit
from build import build
from entries import project, STATES


def serve(root, view, port):
    build(root, view)
    data = project(root,view)
    allowed = {s['name'] for s in data['sources']}
    ids = {r['id'] for r in data['items']}
    page = (root/('index.html' if view=='ordinary' else view+'.html')).read_text().replace('</head>','<meta name="local-status"></head>',1).encode()
    dbpath = root/'entry-status.sqlite'
    with closing(sqlite3.connect(dbpath)) as db:
        db.execute('create table if not exists decision(id text primary key,status text,revision integer)')
        db.commit()
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):
            pass
        def send(self,code,body,ctype='application/json'):
            if not isinstance(body,bytes):
                body=json.dumps(body).encode()
            self.send_response(code)
            for k,v in {'Content-Type':ctype,'Content-Length':str(len(body)),'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}.items():
                self.send_header(k,v)
            self.end_headers()
            self.wfile.write(body)
        def local(self):
            return self.headers.get('Host')==f'127.0.0.1:{self.server.server_port}'
        def do_GET(self):
            if not self.local():return self.send(404,{})
            path=unquote(urlsplit(self.path).path)
            if path in ('/','/index.html', '/'+view+'.html' if view!='ordinary' else '/index.html'):return self.send(200,page,'text/html; charset=utf-8')
            stem = "Catch-ups" if view=="ordinary" else "Catch-ups-"+view
            for name in (stem+".html", stem+"-designs.html"):
                if path == "/"+name:
                    return self.send(200,(root/name).read_bytes(),'text/html; charset=utf-8')
            if path=='/status':
                with closing(sqlite3.connect(dbpath)) as db:
                    return self.send(200,{i:dict(status=s,revision=v) for i,s,v in db.execute('select * from decision') if i in ids})
            name=path[len('/transcripts/'):]
            if path.startswith('/transcripts/') and name in allowed:
                file=root/'transcripts'/name
                if file.resolve()!=file or not file.is_file():return self.send(404,{})
                return self.send(200,file.read_bytes(),'text/plain; charset=utf-8')
            self.send(404,{})
        def do_POST(self):
            if not self.local() or self.path!='/status' or self.headers.get('Origin')!='http://'+self.headers['Host']:return self.send(403,{})
            try:
                n=int(self.headers.get('Content-Length','0'))
                if not 0<n<=2048:raise ValueError()
                change=json.loads(self.rfile.read(n));i=change['id'];s=change['status'];v=change['revision']
                if i not in ids:return self.send(404,{})
                if s not in ('',*STATES) or type(v)!=int:raise ValueError()
            except (KeyError,ValueError,TypeError):return self.send(400,{})
            with closing(sqlite3.connect(dbpath)) as db, db:
                db.execute('begin immediate')
                current=db.execute('select revision from decision where id=?',(i,)).fetchone()
                if v!=(current[0] if current else 0):return self.send(409,{})
                db.execute('insert or replace into decision values(?,?,?)',(i,s,v+1));db.commit()
            self.send(200,dict(status=s,revision=v+1))
    with ThreadingHTTPServer(('127.0.0.1',port),Handler) as server:
        print(f'Open http://127.0.0.1:{server.server_port}/',flush=True)
        server.serve_forever()


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('workspace',type=Path);p.add_argument('--port',type=int,default=0)
    p.add_argument('--view',choices=('ordinary','dating','all'),default='ordinary')
    args=p.parse_args();os.umask(0o077)
    serve(args.workspace.resolve(),args.view,args.port)
