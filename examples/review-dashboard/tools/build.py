"""Build an offline demo from an explicitly synthetic fixture only."""
from pathlib import Path
import sys,json,html,re,hashlib,base64
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'src'))
from introduction import introduction_fields
from build_browse import build_browse
from project_views import project_pages, navigation
D=ROOT/'site';D.mkdir(exist_ok=True);(D/'wiki').mkdir(exist_ok=True)
data=json.loads((ROOT/'sample/network.json').read_text());assert data.get('synthetic') is True
for row in data['items']:
 intro=introduction_fields(row)
 if intro:row['introduction']=intro
from network_home import bind
from urllib.parse import unquote
template = (ROOT/'src/viewer.template.html').read_text()
summary = f'{len(data["people"])} fictional people · {len(data["items"])} findings · {len(data["sources"])} sources · {len(data["conversations"])} conversations'
def demo_link(match):
    attrs, href, title = match.groups()
    href = {'INDEX.html':'index.html','Networks.html':'Lists.html',
            'design/START HERE.html':'design.html'}.get(href,href)
    if href in {'Review.html','index.html','People.html','Integration.html','Projects.html','Project.html','Goals.html','Lists.html','design.html'}:
        return '<a '+attrs+'href="'+href+'">'+title+'</a>'
    return '<span aria-disabled="true">'+title+'</span>'
template = re.sub(r'<a\b([^>]*?)href="([^"]*)"[^>]*>(.*?)</a>',demo_link,template,flags=re.S)
status_css = (ROOT/'src/task-status.css').read_text()
status_js = (ROOT/'src/task-status.js').read_text()
status_config = "globalThis.NetworkTaskStatusConfig={storageKey:'my-network-fictional-follow-up-v1'};"
template = template.replace('</body>', f'<style>{status_css}</style><script>{status_config}{status_js}</script></body>', 1)
(D/'Review.html').write_text(bind(template,data,summary))
css=(ROOT/'src/documents.css').read_text();esc=html.escape

def page(name,title,body,wiki=False,detail_script=''):
 prefix='../' if name.startswith('wiki/') else ''
 nav=f'<nav aria-label="Project navigation"><a href="{prefix}index.html">Project index</a><a href="{prefix}Review.html">My Network</a><a href="{prefix}wiki/index.html">People wiki</a><a href="{prefix}design.html">Design notes</a></nav>'
 content=f'<main id="main" class="person-page">{body}</main>' if detail_script else f'<main id="main">{body}</main>'
 if wiki:
  headings=re.findall(r'<h2 id="([^"]+)">(.*?)</h2>',body)
  sidebar='<details class="wiki-sidebar" open><summary>On this page</summary><nav aria-label="Article headings">'+''.join(f'<a href="#{anchor}">{label}</a>' for anchor,label in headings)+'</nav><a class="wiki-home" href="index.html">All people</a><a href="#main">Back to top ↑</a></details>'
  content='<div class="wiki-layout">'+sidebar+content+'</div>'
 detail_policy = ''
 if detail_script:
  digest = base64.b64encode(hashlib.sha256(detail_script.encode()).digest()).decode()
  detail_policy = "script-src 'sha256-"+digest+"'; "
  content += '<script>'+detail_script+'</script>'
 (D/name).write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; {detail_policy}style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'"><title>{esc(title)}</title><style>{css}</style></head><body class="{'index-page' if name=='index.html' else 'document-page'}"><a class="skip" href="#main">Skip to content</a><header>{nav}</header>{content}<footer><p>Entirely fictional demo · No real messages or contacts</p>{nav}</footer></body></html>''')
page('index.html','My Network demo','<h1>My Network</h1><p class="lead">Explore people, shared ideas, and follow-ups using an entirely fictional dataset.</p><div class="grid"><section class="card"><h2><a href="Review.html">Browse findings</a></h2><p>240 invented findings, source evidence, channel filters, and numbered pages.</p></section><section class="card"><h2><a href="wiki/index.html">People wiki</a></h2><p>Six fictional profiles with collapsible heading navigation.</p></section></div><nav aria-label="Browse the network"><a href="People.html">People</a><a href="Lists.html">Lists and networks</a><a href="Goals.html">Goals</a><a href="Integration.html">Integration</a></nav><p><a href="Project.html">Project phases</a> · <a href="Tickets.html">Task queue</a></p><h2>Cloud services</h2><nav aria-label="Cloud services"></nav><p><a href="design.html">Design principles and data boundaries</a></p>')
page('design.html','Design principles','<h1>Design principles</h1><h2>Findings and responsibilities</h2><p>Asks express a request; tasks have explicit responsibility. Keep the speaker, requester, recipient, assignee, resource provider and beneficiary separate. A historical request is not automatically a current obligation.</p><h2>Evidence and channels</h2><p>Preserve each source identity, author, timestamp, channel and conversation. Group membership does not prove authorship. A multi-channel finding remains visible under either supporting channel.</p><h2>Navigation</h2><p>Person-first search, category and advanced filters, top and bottom numbered pagination, and accessible article contents. Filters reset pagination; snippets display as text.</p><h2>Privacy</h2><p>This distribution reads only the synthetic sample file. No real profiles, snapshots, credentials, contacts, or conversation-derived prose are included. This is an interface demonstration, not an archive downloader or AI extraction service.</p><h2>Coverage</h2><p>Attachments, historical completeness and present-day obligations require separate review in real deployments. Confidential records should be withheld before rendering.</p>')
page('wiki/index.html','Fictional people','<h1>People wiki</h1><h2 id="people">People</h2><ul>'+''.join(f'<li><a href="{p["person_id"]}.html">{esc(p["name"])}</a></li>' for p in data['people'])+'</ul><h2 id="coverage">Coverage</h2><p>Every identity and source is invented. These articles demonstrate navigation and provenance, not real-world claims.</p>',True)
from incremental_network.dossiers import field_details
profile_details = json.loads((ROOT/'sample/profile-details.json').read_text())
for p in data['people']:
 sec=p['profile_sections'][0];src=next(s for s in data['sources'] if s['source_id']==sec['source_ids'][0]);body=f'<h1>{esc(p["name"])}</h1><h2 id="overview">Overview</h2><p>A fictional contact used to exercise the network viewer. No real person is represented.</p><h2 id="preferences">Collaboration preferences</h2><p>{esc(sec["body"])}</p><h2 id="findings">Findings</h2><p>{len(p["finding_ids"])} invented findings. Select this name in <a href="../Review.html">My Network</a>.</p><h2 id="sources">Sources</h2><p>{esc(src["source_id"])} — {esc(src["date"])}</p><blockquote>{esc(src["reviewed_excerpts"][0]["text"])}</blockquote>'
 details = profile_details.get(p['person_id'])
 detail_script = ''
 if details:
  selection = details.get('conversation_brief_roles', [])
  tagline = next((f for f in details.get('structured_fields', []) if selection and
                  [f.get('organization'), f.get('role')] == selection[0]), None)
  if tagline:
   identity = '<p>'+esc(tagline['value'])+' · <a href="'+esc(tagline['url'])+'">Source</a></p>'
   body = body.replace('</h1>', '</h1>'+identity, 1)
  brief = field_details(details)
  body = body.replace('<h2 id="preferences">', brief+'<h2 id="preferences">', 1)
  detail_script = (ROOT/'tools/incremental_network/fact-density.js').read_text()
 page('wiki/'+p['person_id']+'.html',p['name'],body,True,detail_script)
build_browse(ROOT,data)
project_pages(ROOT)
from incremental_network.collection_exports import build_collection_exports
for relative, content in build_collection_exports(D).items():
 if relative.startswith('exports/collections/rosters/') or relative in ('exports/collections/projects.csv','exports/collections/projects.json'):
  target = D / 'person-profiles' / relative
  target.parent.mkdir(parents=True, exist_ok=True)
  target.write_text(content, encoding='utf-8')
from data_surfaces import VIEWS, install as install_surfaces
surface_css = (ROOT/'src/browse/data-surfaces.css').read_text()
for destination in VIEWS:
    view = D/destination
    if view.is_file():
        view.write_text(install_surfaces(view.read_text(), destination, surface_css))
from app_updates.release import install_web_release
# Project and fixture records are content. A software change gets its own release.
version_inputs = sorted((ROOT / 'src').rglob('*'))
version_inputs.extend(sorted((ROOT / 'tools').glob('*.py')))
version_inputs.extend(ROOT/'tools/incremental_network'/name for name in
                      ('dossiers.py', 'professional-history.css', 'conversation-brief.css', 'fact-density.js'))
version_inputs.extend(ROOT / 'tools/beads_viewer' / name for name in ('build.py', 'model.js', 'template.html'))
install_web_release(D, sorted(D.rglob('*.html')), app='My Network', channel='development', asset_dir='assets/my-network-version',
                    version_inputs=[path for path in version_inputs if path.is_file()])
from design_history.catch_up import install as install_catch_up
install_catch_up(D, ROOT/'tools/app_updates/release.py')
print('Built offline demo:',D/'index.html')

# The bundled dashboard runs solely on explicit fictional planning fixtures.
feed = D/'Catch-ups.html'
leads = json.loads((ROOT/'sample/catch-ups.json').read_text())
feed.write_text(feed.read_text().replace('id="feed-data">[]','id="feed-data">'+json.dumps(leads).replace('<',r'\u003c')).replace('my-network.catch-up-feed.v1','network.review-fixture.catchups.v1'))
from intentions.demo import install as install_intentions
install_intentions(ROOT,data)
