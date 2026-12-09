"""Build linked, offline browsing views entirely from the supplied fictional fixture."""
import json
from collections import Counter
from html import escape
from urllib.parse import quote

from project_views import PAGES, navigation


def build_browse(root, data):
    assert data['synthetic'] is True
    assets = root / 'src/browse'
    sources = {row['source_id']: row for row in data['sources']}
    findings = {row['canonical_id']: row for row in data['items']}
    # These source timestamps belong to the fictional direct threads.
    chats = {c['conversation_id']: c for c in data['conversations'] if c.get('type') == 'direct' and c.get('is_group') is False}
    latest_by_chat = {}
    for finding in data['items']:
        for event in finding.get('evidence_events', []):
            cid = event.get('conversation_id')
            if cid in chats:
                stamp = sources[event['source_id']].get('date', '')
                latest_by_chat[cid] = max(stamp, latest_by_chat.get(cid, ''))
    people = []
    for person in data['people']:
        pid = person['person_id']
        rows = [findings[key] for key in person['finding_ids']]
        refs = {sid for row in rows for sid in row['source_ids']}
        roles = {kind.replace('_', ' ') for row in rows for kind, actors in row['roles'].items()
                 if any(actor['actor_id'] == pid for actor in actors)}
        if any(event['author']['actor_id'] == pid for row in rows for event in row['evidence_events']):
            roles.add('source author')
        channels = {'whatsapp': 'WhatsApp', 'imessage': 'iMessage'}
        people.append(dict(person_id=pid, name=person['name'], findings=len(rows), sources=len(refs),
                           conversations=len({cid for row in rows for cid in row['conversation_ids']}),
                           channels=sorted({channels[sources[sid]['service']] for sid in refs}),
                           latest=max((sources[sid]['date'][:10] for sid in refs), default=''),
                           roles=sorted(roles), profile_href='wiki/' + quote(pid) + '.html'))
        direct = [(latest_by_chat.get(cid, ''), c['channel']) for cid, c in chats.items()
                  if cid == c['channel']+'-'+pid]
        if direct and max(direct)[0]:
            at, channel = max(direct)
            people[-1]['contact_at'] = at
            people[-1]['contact_label'] = at[:10] + ' · ' + channels.get(channel, channel)
        if person.get('relationship_strength') in ('close', 'weak'):
            people[-1]['relationship_strength'] = person['relationship_strength']
            people[-1]['relationship_as_of'] = person.get('relationship_as_of', '')

    def write_page(title, intro, body, payload=None, script=None):
        nav = navigation(title)
        js = ''
        if script:
            packed = json.dumps(payload, ensure_ascii=False).replace('<', r'\u003c')
            js = f'<script id="browse-data" type="application/json">{packed}</script>' + '<script>' + (assets / script).read_text() + '</script>'
        page = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>{escape(title)} · My Network demo</title><style>{(assets / "browse.css").read_text()}</style></head><body>
<header><a href="index.html">Project index</a><h1>{escape(title)}</h1><p>{escape(intro)}</p><nav class="browse-nav" aria-label="Browse network">{nav}</nav></header>
<main id="main">{body}</main><footer>Fictional demonstration · <a href="design.html">Data boundaries</a></footer>{js}</body></html>'''
        if title == 'People':
            from incremental_network.vip_owner import decorate_people
            page = decorate_people(page)
        (root / 'site' / dict(PAGES)[title]).write_text(page)

    write_page('People', 'Explore six fictional people and the findings attributed to them.',
               (assets / 'people.html').read_text(),
               {'people': people, 'channels': sorted({c for person in people for c in person['channels']})}, 'people.js')

    names = {p['person_id']: p['name'] for p in people}
    datasets = []
    for roster in data['rosters']:
        members = [{'person_id': pid, 'name': names[pid]} for pid in roster['members']]
        datasets.append({**roster, 'members': members, 'rows': len(members), 'viewer': 'Lists.html#list=' + quote(roster['id'])})
    networks = [{'name': name, 'datasets': sum(name in d['networks'] for d in datasets),
                 'observations': sum(d['rows'] for d in datasets if name in d['networks'])}
                for name in sorted({n for d in datasets for n in d['networks']})]
    write_page('Lists and networks', 'Browse fictional rosters, their memberships, and the networks they describe.',
               '<style>'+(assets / 'collection-folders.css').read_text()+'</style><script>'+(assets / 'collection-folders.js').read_text()+'</script>'+(assets / 'lists.html').read_text(), {'datasets': datasets, 'networks': networks}, 'lists.js')

    definitions = [
        ('introductions', 'Follow up on introductions', 'connection', 'Review an offered introduction and check its recorded stage.', 'introductions'),
        ('reconnect', 'Reconnect with a collaborator', None, 'Read the evidence for one fictional reconnect candidate.', None),
        ('workshops', 'Organize the workshop', 'task', 'Choose one task and check who accepted it.', 'actions'),
        ('resources', 'Collect project resources', 'resource', 'Choose a resource and check when it was shared.', 'reference'),
        ('offers', 'Review available help', 'offer', 'Check whether anyone accepted an offer.', 'offers'),
        ('questions', 'Answer an open request', 'ask', 'Check who made the request and who can respond.', 'actions')
    ]
    counts = Counter(row['kind'] for row in findings.values())
    goals = []
    for key, title, kind, next_step, category in definitions:
        count = counts[kind] if kind else len(data['relationships'])
        evidence = f'{count} fictional {kind} findings' if kind else f'{count} fictional reconnect candidates'
        goals.append({'id': key, 'title': title, 'outcome': next_step, 'coverage': evidence + ' are available for review.',
                      'next_step': 'Record the next action you choose after reviewing its evidence.',
                      'links': [{'label': 'Review evidence', 'href': 'Review.html#' + ('category=' + category if category else 'view=relationships')},
                                {'label': 'Browse people', 'href': 'People.html'}]})
    studio = root / 'tools/design_history/catch-up-studio.html'
    if studio.is_file():
        target = root / 'site/design/Catch-up studio.html'
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(studio.read_bytes())
    controls = '''<p id="goal-summary" aria-live="polite"></p><div class="goal-tools"><button id="download-goals">Download goals</button>
<button id="load-goals">Load saved goals</button><input type="file" id="goal-file" accept="application/json,.json" hidden>
<p id="goal-storage" class="muted" aria-live="polite"></p></div><div id="goals" class="goals-grid"></div>'''
    if studio.is_file():
        controls = '<p><a href="design/Catch-up%20studio.html">Catch-up prompts</a> <small>Prototype</small></p>' + controls
    controls = '<p><a href="Catch-ups.html">Catch-ups</a></p>' + controls
    controls = controls.replace('class="goals-grid"', 'class="goals-grid shortlist-page"')
    from goal_queues import review_queues
    controls = review_queues(data['relationships']) + controls
    controls += '<style>' + (assets / 'goal-shortlists.css').read_text() + '</style>'
    controls += '<script>' + (assets / 'goal-shortlists.js').read_text() + '</script>'
    write_page('Goals', 'Review example goals and your next steps.', controls, {'goals': goals}, 'goals.js')

    staged = data['staged_batches']
    status = {key: sum(r['observations'] for r in staged if r['state'] == key) for key in ['ready', 'identity review', 'privacy hold']}
    body = f'''<h2>Published snapshot</h2><p>{len(sources)} fictional source events support {len(findings)} published findings across {len(people)} people and {len(data["conversations"])} conversations.</p>
<p><a href="Review.html">Browse published findings</a></p><h2>Staged batches</h2><p>These separate, invented batches demonstrate how import decisions appear before publication. No import worker runs in this demo.</p>
<table><caption>Fictional observations awaiting a publication decision</caption><thead><tr><th>Batch</th><th>Observations</th><th>Validation state</th></tr></thead><tbody>'''
    for row in staged:
        body += f'<tr><td>{escape(row["id"])}</td><td>{row["observations"]}</td><td>{escape(row["state"])}</td></tr>'
    body += f'''</tbody></table><p><a href="Project.html">Project phases</a> · <a href="Tickets.html">Task queue</a></p><h2>Publication decisions</h2><p>{status["ready"]} observations passed this fixture’s validation. {status["identity review"]} need identity review. {status["privacy hold"]} are held from publication.</p>
<details><summary>How an import would proceed</summary><ol><li>Identify a completed batch and its source references.</li><li>Check identity, duplicates and confidentiality.</li><li>Record eligible changes with a reversible import receipt.</li><li>Refresh the published views.</li></ol></details>'''
    write_page('Integration', 'Inspect the published sample and a separate fictional staging queue.', body)

    from project_catalog import project
    from demo_project_workflow import sample_catalog
    catalog, rejected = project(data, sample_catalog(data), lambda value: False)
    assert not rejected
    from group_preview_fixture import fictional_previews
    catalog['group_previews'] = fictional_previews(data, catalog['rows'])
    body = (assets / 'projects.html').read_text() + '<style>' + (assets / 'group-preview.css').read_text() + '</style>'
    body += '<script>' + (assets / 'group-preview.js').read_text() + '</script>'
    write_page('Projects & ideas', 'Fictional projects and their dated work evidence.', body, catalog, 'projects.js')
