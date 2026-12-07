"""Build the fictional intentions example alongside the sample network dashboard."""
import json
import runpy
from pathlib import Path
from urllib.parse import quote

def install(root,data):
    if data.get('synthetic') is not True:
        raise ValueError('Expected the fictional demonstration dataset')
    here=Path(__file__).resolve().parent
    site=root/'site'
    release=runpy.run_path(str(root/'tools/app_updates/release.py'))
    write=release['_write']
    items={r['canonical_id']:r for r in data['items']}
    examples=[
        (1,'asked_by','Gatherings','Project idea','Organize a board-game evening','Venue being sought','board games'),
        (1,'asked_by','Gatherings','Goal','Find a venue for the board-game evening','Inferred from request','venue'),
        (2,'assigned_to','Learning','Intention','Send the pottery workshop outline','Promised','pottery'),
        (13,'asked_by','Gatherings','Project idea','Plan a second board-game evening','Venue requested','board games'),
        (4,'offer_made_by','Gatherings','Offer','Lend folding tables for the event','Offered','equipment'),
    ]
    rows=[]
    for n,role,topic,kind,label,state,tag in examples:
        f=items[f'finding:synthetic:{n:04}']
        actor=(f.get('roles',{}).get(role) or [{}])[0]
        pid=actor.get('actor_id','')
        rows.append(dict(id='demo-intent-'+str(len(rows)+1),finding=f['canonical_id'],person=pid,
            name=actor.get('label','Source discussion'),topic=topic,kind=kind,label=label,
            basis='inferred' if kind=='Goal' else 'direct',state=state,tags=[tag,topic.lower()],links=[],
            date=f['source_created_at'][:10],source_ids=f['source_ids'],summary=f['body'],
            evidence='Review.html#search='+quote(f['canonical_id'],safe=''),profile_url='wiki/'+quote(pid)+'.html'))
    sources={s['source_id']:s for s in data['sources']}
    conversations={c['conversation_id']:c for c in data['conversations']}
    for row in rows:
        fact=items[row['finding']]
        row.update(speaker_id=row['person'],speaker_name=row['name'],scope='',owner_role='',owner_role_source='',
                   group_chats=[{'id':cid,'name':conversations[cid]['title']} for cid in fact['conversation_ids'] if conversations[cid].get('is_group') is True])
        row['source_chats']=[conversations[cid]['title'] for cid in fact['conversation_ids']]
        row.update(idea_base=row['kind']=='Project idea',detail=fact['body'],context=[
            dict(source_id=sid,date=sources[sid]['date'][:10],text=e['text'],form='Fictional message excerpt')
            for sid in row['source_ids'] for e in sources[sid].get('reviewed_excerpts',[])])
        if row['person']=='self' or row['kind']=='Intention':
            row['owner_role']='Requested a venue' if row['person']=='self' else 'Assigned the workshop outline'
            row['owner_role_source']=row['source_ids'][0]
    rows[0]['links']=[['requires','demo-intent-2']]
    encoded=json.dumps(dict(owner_name='Demo Owner',rows=rows,reviewed_count=len(rows),findings_scanned=len(items)),ensure_ascii=True).replace('<',r'\u003c')
    runpy.run_path(str(here/'export_data.py'))['export'](site,rows,encoded,write)
    write(site/'assets/intentions/force.js',(here/'force.js').read_bytes())
    with release['web_release'](site,app='Network intentions',asset_dir='assets/intentions/version',version_inputs=list(here.glob('*.py'))+[here/'map.html',here/'force.js'],channel='development') as stamp:
        write(site/'Intentions.html',release['stamp_web_page']((here/'map.html').read_text().replace('__MAP_DATA__',encoded),stamp,marker_url='assets/intentions/version/release.css').encode())
    page=site/'Projects.html';markup=page.read_text()
    if 'href="Intentions.html"' not in markup:
        markup=markup.replace('<h1>Projects &amp; ideas</h1>', '<h1>Projects &amp; ideas</h1><p><a href="Intentions.html">Network intentions map</a></p>',1)
        if 'href="Intentions.html"' not in markup:
            markup=markup.replace('</h1>', '</h1><p><a href="Intentions.html">Network intentions map</a></p>',1)
        write(page,markup.encode())
