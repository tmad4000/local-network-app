"""Deterministic, wholly invented fixtures. Does not read any external dataset."""
from pathlib import Path
from datetime import datetime,timedelta,timezone
import json
ROOT=Path(__file__).resolve().parents[1]
NAMES=['Alex Example','Jordan Demo','Casey Sample','Morgan Fiction','Riley Placeholder','Taylor Test']
people=[{'person_id':f'demo-person-{i+1}','name':n,'finding_ids':[],'profile_sections':[]} for i,n in enumerate(NAMES)]
SELF={'actor_id':'self','label':'Demo Owner','kind':'self','confidence':'fictional_fixture','basis':'invented'}
def actor(p):return {'actor_id':p['person_id'],'label':p['name'],'kind':'other_person','confidence':'fictional_fixture','basis':'invented'}
convs=[]
for p in people:
 for service in ['whatsapp','imessage']:
  convs.append({'conversation_id':service+'-'+p['person_id'],'title':p['name'],'type':'direct','is_group':False,'channel':service})
convs.append({'conversation_id':'demo-garden-group','title':'Imaginary Community Garden','type':'group','is_group':True,'channel':'whatsapp'})
scenarios=[
 ('ask','Community room suggestions','Could you suggest a room for our fictional board-game evening?','asked_by','asked_of'),
 ('task','Send the workshop outline','I will send the imaginary pottery workshop outline on Friday.','assigned_to','assigned_by'),
 ('resource','Share a planting guide','Here is a fictional planting guide: https://example.com/garden-guide','resource_shared_by','resource_shared_with'),
 ('offer','Offer folding tables','I can lend three folding tables for the fictional event.','offer_made_by','offer_to'),
 ('connection','Introduce the mural team','I introduced two fictional volunteers for an imaginary mural project.','introduced_by','introduced_to'),
 ('knowledge','Preferred meeting format','For this fictional contact, a short agenda before a meeting is helpful.','reported_by','beneficiary'),
 ('task','Return borrowed easels','The fictional easels were returned; this task is reported complete.','completed_by','beneficiary'),
 ('ask','Find a chess facilitator','The imaginary group is looking for a volunteer chess facilitator.','asked_by','asked_of'),
 ('offer','Offer a workshop review','I can review the fictional workshop plan, but no acceptance is recorded.','offer_made_by','offer_to'),
 ('resource','Share a map template','A made-up event-map template is at https://example.org/map-template','resource_shared_by','resource_shared_with'),
 ('connection','Offer a volunteer introduction','I can introduce a fictional volunteer; delivery is not established.','introduced_by','introduced_to'),
 ('knowledge','Document a collaboration preference','This fictional collaborator prefers shared notes after each planning meeting.','reported_by','beneficiary')]
items=[];sources=[]
for i in range(240):
 p=people[(i//12)%6];a=actor(p);kind,title,text,by,to=scenarios[i%12];by_actor=SELF if (i//12)%2 else a;to_actor=a if by_actor==SELF else SELF
 channel='whatsapp' if i%3 else 'imessage';is_group=i%7==0;cid='demo-garden-group' if is_group else channel+'-'+p['person_id'];channel='whatsapp' if is_group else channel
 date=(datetime(2023,1,1,17,tzinfo=timezone.utc)+timedelta(days=i*4)).isoformat();sid=f'{channel}:synthetic:{i+1:04d}';fid=f'finding:synthetic:{i+1:04d}'
 source={'source_id':sid,'source_file':'sample/network.json','line':None,'source_record_id':f'synthetic-{i+1:04d}','date':date,'direction':'outbound' if by_actor==SELF else 'inbound','service':channel,'reviewed_excerpts':[{'text':text,'type':'fictional'}]};sources.append(source)
 author={**by_actor,'name':by_actor['label']};roles={by:[by_actor],to:[to_actor]};status='historical_outcome_unverified'
 if kind=='connection':roles['introduced_person']=[actor(people[((i//12)+1)%6])];status='introduction offered' if i%12==10 else 'introduction made meeting unverified'
 if i%12==6:status='reported_complete'
 row={'canonical_id':fid,'record_id':fid,'kind':kind,'category':'actions' if kind in ['task','ask'] else 'reference','title':title+f' · example {i//12+1}','body':text,'status_summary':status,'evidence_status':status,'source_created_at':date,'last_evidence_at':date,'current_obligation_verified':False,'actionability_review_required':kind in ['ask','task'] and status!='reported_complete','source_ids':[sid],'conversation_id':cid,'conversation_ids':[cid],'source_author':author,'source_author_bucket':by_actor['kind'],'primary_event_source_id':sid,'primary_selection_basis':'fictional_fixture','roles':roles,'resource_provider_bucket':by_actor['kind'] if kind=='resource' else None,'offer_provider_bucket':by_actor['kind'] if kind=='offer' else None,'provider_filter':by_actor['kind'] if kind in ['offer','resource'] else None,'evidence_events':[{'source_id':sid,'conversation_id':cid,'author':author,'event_role':'primary'}],'reviewed_variants':[]}
 # Two fabricated channel-specific share events for the same finding.
 if i%12==9:
  cid2='imessage-'+p['person_id'];sid2=f'imessage:synthetic:repeat-{i+1:04d}';sources.append({**source,'source_id':sid2,'source_record_id':'repeat-'+source['source_record_id'],'service':'imessage'});row['source_ids'].append(sid2);row['conversation_ids']=list(dict.fromkeys([cid,cid2]));row['evidence_events'].append({'source_id':sid2,'conversation_id':cid2,'author':author,'event_role':'supporting_evidence'})
 items.append(row);p['finding_ids'].append(fid)
for p in people:
 r=next(r for r in items if r['canonical_id'] in p['finding_ids'] and r['kind']=='knowledge');p['profile_sections']=[{'title':'Fictional collaboration style','body':r['body'],'source_ids':r['source_ids']}]
data={'schema_version':1,'synthetic':True,'description':'Entirely invented examples, not pseudonymized real conversations. No mapping to real people.','items':items,'people':people,'sources':sources,'conversations':convs,'relationships':[],'relationship_sections':{'revisit':'Fictional reconnect candidates'},'dormancy_cutoff':'2025-01-01'}
for i,p in enumerate(people[:3]):
 r=items[i*12];source=next(s for s in sources if s['source_id']==r['source_ids'][0])
 data['relationships'].append({'candidate_id':'demo-lead-'+str(i+1),'display_name':p['name'],'category_label':'Friendship','review_section':'revisit','last_available_contact_date':r['source_created_at'][:10],'why_revisit':'Fictional example: a community project conversation may be worth revisiting.','unfinished_step_to_verify':'Check whether the invented workshop invitation still matters.','next_review_step':'Review newer evidence before drafting a message.','suggested_review_date':'2027-01-15','historical_next_actor_if_still_relevant':'Demo Owner','confidence':{'observed_loop_status':'provisional fictional example'},'confidential_status_check_required':False,'last_contact_source':source,'evidence':[{**source,'local_date':source['date'][:10]}]})
data['rosters'] = [
    {'id':'workshop', 'name':'Imaginary workshop hosts', 'category':'Event roster', 'networks':['Demo Arts Circle'], 'members':['demo-person-1','demo-person-3']},
    {'id':'garden', 'name':'Imaginary garden volunteers', 'category':'Volunteer roster', 'networks':['Demo Garden Guild'], 'members':['demo-person-2','demo-person-3','demo-person-5']},
    {'id':'festival', 'name':'Imaginary festival planners', 'category':'Planning roster', 'networks':['Demo Arts Circle','Demo Garden Guild'], 'members':['demo-person-1','demo-person-4','demo-person-6']}
]
data['staged_batches'] = [
    {'id':'Example A', 'observations':5, 'state':'ready'},
    {'id':'Example B', 'observations':2, 'state':'identity review'},
    {'id':'Example C', 'observations':1, 'state':'privacy hold'}
]
(ROOT/'sample/network.json').write_text(json.dumps(data,indent=2)+'\n')
print('Generated',len(items),'fictional findings and',len(sources),'fictional sources.')
