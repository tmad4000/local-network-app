"""Pure catalog projection with caller-supplied eligible records."""
from collections import Counter
def project(payload, catalog, forbidden):
    findings={r['canonical_id']:r for r in payload['items']}
    source_ids={r['source_id'] for r in payload['sources']}
    conversations={r['conversation_id']:r for r in payload.get('conversations',[]) if not forbidden(r)}
    people={p['person_id']:p['name'] for p in payload['people']}
    eligible={fid for fid,row in findings.items() if row['source_ids'] and set(row['source_ids'])<=source_ids and not forbidden(row)}
    members={fid:[] for fid in findings}
    for person in payload['people']:
        for fid in person['finding_ids']:
            if fid in members:members[fid].append(person['person_id'])
    def valid(row):
        refs=row.get('source_ids');fids=row.get('finding_ids')
        return (isinstance(refs,list) and bool(refs) and len(refs)==len(set(refs)) and set(refs)<=source_ids
                and isinstance(fids,list) and bool(fids) and set(fids)<=eligible
                and set(refs)<=set().union(*(set(findings[f]['source_ids']) for f in fids)) and not forbidden(row))
    def record(ident,kind,label,summary,status,refs,fids):
        return dict(id=ident,type=kind,label=label,summary=summary,status=status,
            source_count=len(set(refs)),source_ids=refs,finding_ids=fids,
            findings=[dict(id=f,title=findings[f]['title']) for f in fids],
            origins=[dict(id=cid,title=conversations[cid].get('title') or '',kind=('group' if conversations[cid].get('is_group') is True else 'direct' if conversations[cid].get('is_group') is False else 'conversation')) for cid in sorted({cid for f in fids for cid in findings[f].get('conversation_ids',[]) if cid in conversations})],
            people=[dict(id=p,name=people[p]) for p in sorted({p for f in fids for p in members[f]})],
            latest=max((findings[f].get('last_evidence_at') or findings[f].get('source_created_at') or '' for f in fids),default=''),relations=[])
    result=[];rejected=[];schema_ok=isinstance(catalog,dict) and catalog.get('schema_version')==1
    entity_ids=set()
    for row in catalog.get('entities',[]) if schema_ok else []:
        ident=row.get('id');status=row.get('status')
        if (not isinstance(ident,str) or not ident or ident in entity_ids or ident in people
            or row.get('type') not in ('project','idea','open_problem') or not isinstance(row.get('label'),str) or not row['label'].strip()
            or not isinstance(row.get('summary',''),str) or not valid(row)
            or not isinstance(status,dict) or not isinstance(status.get('value'),str) or not status['value'].strip()
            or not isinstance(status.get('source_ids'),list) or not set(status['source_ids'])<=set(row['source_ids'])
            or (status['value'].casefold()!='unknown' and (not status['source_ids'] or not status.get('as_of')))):
            rejected.append(ident or 'invalid-entity');continue
        entity_ids.add(ident)
        result.append(record(ident,row['type'],row['label'],row.get('summary',''),status,row['source_ids'],row['finding_ids']))
    names={'self':'Demo Owner',**people,**{r['id']:r['label'] for r in result}}
    relations=[]
    for row in catalog.get('relations',[]) if schema_ok else []:
        if (not valid(row) or row.get('from') not in names or row.get('to') not in names
            or not ({row.get('from'),row.get('to')}&entity_ids) or not row.get('type')):
            rejected.append(row.get('id','invalid-relation'));continue
        relations.append(dict(id=row['id'],left=row['from'],right=row['to'],left_label=names[row['from']],right_label=names[row['to']],type=row['type'],finding_ids=row['finding_ids'],source_ids=row['source_ids'],date=max((findings[f].get('last_evidence_at') or findings[f].get('source_created_at') or '' for f in row['finding_ids']),default=''),source_count=len(set(row['source_ids']))))
    for row in result:row['relations']=[r for r in relations if row['id'] in (r['left'],r['right'])]
    for fid,row in findings.items():
        if fid not in eligible or row['kind']!='knowledge':continue
        # These are evidence records, not newly inferred canonical projects/ideas.
        result.append(record(fid,'knowledge',row['title'],row.get('body',''),dict(value=row.get('status_summary') or row.get('evidence_status') or 'Unknown',as_of=row.get('last_evidence_at') or row.get('source_created_at') or '',source_ids=row['source_ids']),row['source_ids'],[fid]))
    from project_workflow import apply as apply_project_workflow
    apply_project_workflow(result, catalog.get('workflow_reviews', {}), payload['sources'], {'self':'Demo Owner', **people}, forbidden, {fid:findings[fid]['source_ids'] for fid in eligible})
    return dict(rows=result,catalog_present=schema_ok,catalog_generated_at=catalog.get('generated_at') if schema_ok else None,
                counts=dict(Counter(r['type'] for r in result)),relations=len(relations),rejected_count=len(rejected)),rejected
