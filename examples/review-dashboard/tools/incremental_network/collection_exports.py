"""Downloadable projections of installed, screened My Network views."""
import csv
import hashlib
import html
import io
import json
import re
import runpy
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote, urlsplit


PREFIX = 'exports/collections/'
PEOPLE = 'person_id name relationship_strength relationship_as_of identity recorded_label findings sources conversations channels latest roles asks tasks offers introductions resources knowledge asks_tasks resources_knowledge snapshot_sections profile_href'.split()
CATALOG = 'id name kind description membership_known coverage member_count listing_count linked_people observed_at latest_observed_at valid_from valid_to snapshot_date_basis owner_memberships source_namespace source_key'.split()
MEMBERS = 'id name canonical_person_id identity_basis profile_href relation role basis status observed_at valid_from valid_to confidence is_owner evidence'.split()
REQUESTS = 'id decision_id title body kind direction state status reply_state reply_outcome date last_evidence_at chat_id chat source_author person_ids roles goal_tags accepted_by current_obligation_verified source_ids'.split()
PROJECTS = 'id type label summary status workflow subtype idea_kind source_count source_ids finding_ids findings origins people latest relations'.split()
GOALS = 'id title outcome coverage limit next_step links'.split()
FINDINGS = 'canonical_id kind category title body status_summary evidence_status source_created_at last_evidence_at source_date_basis source_author current_obligation_verified actionability_review_required conversation_ids roles source_ids'.split()


def packed(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def csv_cell(value):
    if value is None:
        return ''
    if not isinstance(value, str):
        value = packed(value)
    if re.match(r"^[\t\n\r]|^\s*[=+@＝＋＠－-]", value):
        return "'" + value
    return value


def published(site, filename):
    page = site / filename
    if not page.is_file():
        return None
    match = re.search(r'<script\b[^>]*\bid=["\']browse-data["\'][^>]*>(.*?)</script>', page.read_text(), re.S)
    if not match:
        return None
    return json.loads(match[1])


def has_hold(record, held):
    """Source IDs can also occur in nested project status or relationship evidence."""
    if isinstance(record, dict):
        for key, value in record.items():
            if key in ('source_ids', 'evidence') and isinstance(value, list) and any(
                isinstance(item, str) and item in held for item in value
            ):
                return True
            if key == 'source_id' and isinstance(value, str) and value in held:
                return True
            if isinstance(value, (dict, list)) and has_hold(value, held):
                return True
    if isinstance(record, list):
        return any(isinstance(v, (list, dict)) and has_hold(v, held) for v in record)
    return False


def roster_payload(site, collection):
    url = urlsplit(collection['shard'])
    slug = collection['id'].replace(':', '-')
    if not re.fullmatch(r'[A-Za-z0-9_-]+', slug) or url.scheme or url.netloc or url.path != f'membership-data/{slug}.js':
        raise ValueError('Unexpected published roster shard URL.')
    directory = (site / 'membership-data').resolve()
    path = (site / url.path).resolve()
    if path.parent != directory:
        raise ValueError('Roster shard outside the published catalog.')
    raw = path.read_bytes()
    version = parse_qs(url.query).get('v', [])
    if version and version != [hashlib.sha256(raw).hexdigest()[:16]]:
        raise ValueError(f'Published roster changed during export: {slug}')
    match = re.fullmatch(rb'\s*window\.NetworkMemberships\.register\((.*)\);\s*', raw, re.S)
    if not match:
        raise ValueError(f'Invalid published roster: {slug}')
    identifier, data = json.loads(b'[' + match[1] + b']')
    if identifier != collection['id']:
        raise ValueError('Catalog and roster identity disagree.')
    return slug, data


class SampleNames(HTMLParser):
    """Read the visible sample group, label and citation from the current sample page."""
    def __init__(self):
        super().__init__()
        self.in_main = self.in_heading = False
        self.heading = ''
        self.current = None
        self.samples = []

    def handle_starttag(self, tag, attrs):
        if tag == 'main':
            self.in_main = True
        if not self.in_main:
            return
        if tag == 'h2':
            self.in_heading, self.heading = True, ''
        if tag == 'li':
            self.current = {'sample_group':self.heading.strip(), 'sample_label':''}
        if self.current is not None and tag == 'a':
            href = dict(attrs).get('href', '')
            if re.fullmatch(r'[A-Za-z0-9_%.-]+\.html', href):
                self.current['person_id'] = unquote(href[:-5])
            elif '#source-' in href and href.split('#source-')[0] == self.current.get('person_id','') + '.html':
                self.current['sample_evidence_href'] = 'person-profiles/' + href

    def handle_data(self, data):
        if self.in_heading:
            self.heading += data
        if self.current is not None:
            self.current['sample_label'] += data

    def handle_endtag(self, tag):
        if tag == 'h2':
            self.in_heading = False
        if tag == 'li' and self.current is not None:
            if 'person_id' in self.current:
                self.samples.append(self.current)
            self.current = None
        if tag == 'main':
            self.in_main = False


def build_collection_exports(site, *, protected=(), findings=None, sample_page=None, interaction_rows=None, sample_coverage=()):
    site = Path(site)
    held = set(protected)
    output, datasets = {}, []

    def add(key, name, source_page, columns, records, *, roster=False, context=None):
        csv_file = io.StringIO(newline='')
        writer = csv.writer(csv_file, quoting=csv.QUOTE_ALL)
        collection = (context or {}).get('collection', {}) if roster else {}
        csv_context = [collection.get('id'), collection.get('name'), collection.get('kind')] if collection else []
        writer.writerow((['collection_id','collection_name','collection_kind'] if collection else []) +
                        columns + (['source_evidence'] if collection else []))
        rows = []
        for record in records:
            row = {column: record[column] for column in columns if column in record}
            rows.append(row)
            cells = csv_context + [row.get(column) for column in columns]
            if collection:
                cells.append([context.get('evidence', {}).get(ref, {'id':ref}) for ref in row.get('evidence', [])])
            writer.writerow(csv_cell(value) for value in cells)
        meta = dict(id=key, name=name, source_page=source_page, row_count=len(rows),
                    csv=key+'.csv', json=key+'.json', kind='roster' if roster else 'collection')
        datasets.append(meta)
        payload = dict(schema_version=1, id=key, name=name, source_page=source_page,
                       row_count=len(rows), columns=columns, records=rows)
        if context:
            payload['context'] = context
        output[PREFIX + meta['csv']] = '\ufeff' + csv_file.getvalue()
        output[PREFIX + meta['json']] = packed(payload) + '\n'

    people_data = published(site, 'People.html')
    if people_data is not None:
        people = people_data['people']
        add('people', 'People', 'People.html', PEOPLE, people)
        for strength, key, name in [('close','close-connections','Close connections'),
                                    ('weak','weak-ties','Weak ties'), ('unassessed','unassessed-people','Unassessed people')]:
            group = (p for p in people if (p.get('relationship_strength') or 'unassessed') == strength
                     and p['person_id'] != 'self')
            add(key, name, f'People.html#relationship={strength}', PEOPLE, group)
        saved = site / 'person-profiles/samples.html'
        if sample_page is not None or saved.is_file():
            sample = SampleNames()
            sample.feed(sample_page if sample_page is not None else saved.read_text())
            by_id = {p['person_id']:p for p in people}
            samples = [dict(by_id[s['person_id']], **s) for s in sample.samples if s['person_id'] in by_id]
            by_sample = {row['person_id']:row for row in sample_coverage}
            for row in samples:
                row.update(by_sample.get(row['person_id'], {}))
            add('sample-profiles', 'Sample profiles', 'person-profiles/samples.html',
                PEOPLE + ['sample_group','sample_label','sample_evidence_href','themes','professional_facts','photo','birthday','family_notes','history_channels','archived_messages'], samples)

    if interaction_rows is not None:
        add('interactions', 'Interaction history', 'person-profiles/interactions.html',
            ['person_id','name','has_profile','channels','observed_interaction'], interaction_rows)

    for key, title, filename, prop, columns in [
        ('goals','Goals','Goals.html','goals',GOALS),
        ('projects','Projects and ideas','Projects.html','rows',PROJECTS),
        ('requests','Requests','Requests.html','rows',REQUESTS),
    ]:
        data = published(site, filename)
        if data is None or prop not in data:
            continue
        records = (row for row in data[prop] if not held or not has_hold(row, held))
        context = {'scope':'Published goal definitions. Saved personal notes and progress can be downloaded in Goals.'} if key == 'goals' else None
        add(key, title, filename, columns, records, context=context)

    if findings is not None:
        add('findings', 'Reviewed findings', 'Review.html', FINDINGS,
            (row for row in findings if not held or not has_hold(row, held)))

    membership = published(site, 'Lists.html') or published(site, 'Networks.html')
    if membership and 'collections' in membership:
        collections = membership['collections']
        scope = {k:membership[k] for k in ('observed_at', 'limitations') if k in membership}
        add('rosters', 'Roster catalog', 'Lists.html', CATALOG, collections, context=scope)
        add('lists', 'Lists', 'Lists.html', CATALOG, (r for r in collections if r['kind'] != 'network'), context=scope)
        add('networks', 'Networks', 'Networks.html', CATALOG, (r for r in collections if r['kind'] == 'network'), context=scope)
        combined = {'network':[], 'list':[]}
        for item in collections:
            slug, payload = roster_payload(site, item)
            roster_rows = [r for r in payload['rows'] if not held.intersection(r['evidence'])]
            refs = {ref for row in roster_rows for ref in row['evidence']}
            group = 'network' if item['kind'] == 'network' else 'list'
            view = 'Networks.html' if group == 'network' else 'Lists.html'
            for row in roster_rows:
                combined[group].append(dict(row, collection_id=item['id'], collection_name=item['name'],
                    collection_kind=item['kind'], source_evidence=[payload['evidence'][ref] for ref in row['evidence']]))
            context = dict(scope, collection={k:item[k] for k in CATALOG if k in item},
                           evidence={ref:payload['evidence'][ref] for ref in sorted(refs)})
            add('rosters/' + slug, item['name'], view + '#collection=' + quote(item['id'], safe=''),
                MEMBERS, roster_rows, roster=True, context=context)
        columns = ['collection_id', 'collection_name', 'collection_kind', *MEMBERS, 'source_evidence']
        for group, title, view in [('network','All network roster entries','Networks.html'),
                                   ('list','All list roster entries','Lists.html')]:
            add(group+'-roster-rows', title, view, columns, combined.pop(group), context=scope)
        if 'inventory' in membership:
            add('roster-sources','Roster source inventory','Lists.html#source-catalog',
                'id name dataset_id source_rows projected_listings projection coverage_note'.split(), membership['inventory'])

    elif membership and 'datasets' in membership:
        # Earlier editions embed the published list rows in the page itself.
        lists = membership['datasets']
        columns = ['id','name','category','networks','rows','viewer']
        add('rosters','Roster catalog','Lists.html',columns,lists)
        add('lists','Lists','Lists.html',columns,lists)
        add('networks','Networks','Lists.html',['name','datasets','observations'],membership.get('networks', []))
        for item in lists:
            slug = str(item['id'])
            if not re.fullmatch(r'[A-Za-z0-9_-]+', slug):
                slug = hashlib.sha256(slug.encode()).hexdigest()[:24]
            add('rosters/'+slug,item['name'],'Lists.html#list='+quote(str(item['id']), safe=''),
                ['person_id','name','role','basis','source_ids'],item.get('members', []),roster=True)

    output[PREFIX+'manifest.json'] = packed({'schema_version':1, 'source_page_base':'../../../',
        'profiles':{'index':'../profiles.html','manifest':'../profiles.json'}, 'datasets':datasets}) + '\n'
    index = export_index(datasets)
    marker = site / 'assets/my-network-version/app-release.json'
    if marker.is_file():
        base = Path(__file__).resolve().parent.parent
        helper = next(p for p in [base/'app-updates/release.py', base/'app_updates/release.py'] if p.is_file())
        index = runpy.run_path(str(helper))['stamp_web_page'](
            index, json.loads(marker.read_text()), marker_url='../../../assets/my-network-version/release.css')
    output[PREFIX+'index.html'] = index
    return output


def export_index(datasets):
    def file_row(row):
        esc = html.escape
        return (f'<tr><th scope="row"><a href="../../../{esc(row["source_page"])}">{esc(row["name"])}</a></th>'
                f'<td>{row["row_count"]:,}</td><td><a download href="{esc(row["csv"])}" aria-label="Download {esc(row["name"])} CSV">CSV</a> · '
                f'<a download href="{esc(row["json"])}" aria-label="Download {esc(row["name"])} JSON">JSON</a></td></tr>')

    def table(rows):
        return ('<table><thead><tr><th>Collection</th><th>Records</th><th>Download</th></tr></thead><tbody>' +
                ''.join(file_row(row) for row in rows) + '</tbody></table>')

    groups = [r for r in datasets if r['kind']=='collection']
    rosters = sorted((r for r in datasets if r['kind']=='roster'), key=lambda r:r['name'].casefold())
    return ('''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Collection downloads · My Network</title><style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;max-width:800px;margin:auto;padding:16px}header{display:flex;align-items:center;justify-content:space-between}h1{font-size:1.8rem;margin:12px 0 4px}p{margin:0 0 14px}table{width:100%;border-collapse:collapse}th,td{padding:7px;text-align:left;border-bottom:1px solid GrayText}td:last-child{white-space:nowrap}td:nth-child(2){font-variant-numeric:tabular-nums}th[scope=row]{font-weight:500}a{text-underline-offset:3px}summary{cursor:pointer;font-weight:600;margin:16px 0}input{font:inherit;max-width:100%}header a:focus-visible,summary:focus-visible{outline:2px solid currentColor}</style></head>
<body><header><a href="../../index.html">← Profiles</a><span data-app-version-slot></span></header><main><h1>Collection downloads</h1>
<p><a href="../profiles.html">Individual profiles</a> · <a href="manifest.json" download>Download manifest</a></p>''' +
        table(groups) + f'<details><summary>Individual rosters ({len(rosters):,})</summary><label>Find a roster <input type="search" id="query"></label>' +
        table(rosters) + '''</details></main><script>
document.getElementById('query').addEventListener('input',event=>{
  const term=event.target.value.trim().toLocaleLowerCase();
  document.querySelectorAll('details tbody tr').forEach(row=>{row.hidden=!row.cells[0].textContent.toLocaleLowerCase().includes(term)});
});</script></body></html>''')
