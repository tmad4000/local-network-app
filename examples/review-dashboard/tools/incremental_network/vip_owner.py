"""Install the private browser store only when the owner has configured VIP selections."""
import json
import os
import tempfile
from pathlib import Path

def install(site):
    controls=Path(site)/'private-controls'
    source=controls/'vip-selections.json'
    if not source.is_file():return
    rows=json.loads(source.read_text())['people']
    ids={r['person_id'] for r in rows if r.get('selected') is True}
    seed=json.dumps(sorted(ids),ensure_ascii=True).replace('<','\\u003c')
    text=Path(__file__).with_name('vip-store.html').read_text().replace('__VIP_SEED__',seed)
    path=controls/'vip-store.html'
    if path.is_file() and path.read_text()==text:return
    with tempfile.NamedTemporaryFile('w',dir=controls,delete=False) as out:out.write(text)
    os.replace(out.name,path)

def decorate_people(page):
    from pathlib import Path
    controls = '<div data-vip-store="private-controls/vip-store.html" hidden><label>Owner tag <select data-vip-filter><option value="">All tags</option><option value="vip">VIP</option></select></label> <span data-vip-downloads hidden>Download VIP list <button type="button" data-vip-format="csv">CSV</button> <button type="button" data-vip-format="json">JSON</button></span><details data-vip-manager><summary>Edit VIP list</summary><label>Find a person <input type="search" data-vip-query autocomplete="off"></label><ul data-vip-results></ul><small>Selections are saved in this browser.</small></details><span role="status" data-vip-notice></span></div>'
    return (page.replace('<p class="muted" id="count"',controls+'<p class="muted" id="count"',1)
            .replace("default-src 'none';","default-src 'none'; frame-src file:;",1)
            .replace('</body>','<script>'+Path(__file__).with_name('vip-owner.js').read_text()+'</script></body>',1))
