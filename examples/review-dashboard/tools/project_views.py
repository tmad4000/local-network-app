"""Project navigation and phase/issue projections for the fictional site."""
from html import escape
from urllib.parse import quote
import json
from beads_viewer.build import render

PAGES = [('Findings','Review.html'),('People','People.html'),('Lists and networks','Lists.html'),
         ('Goals','Goals.html'),('Projects & ideas','Projects.html'),('Integration','Integration.html')]


def navigation(current):
    return ''.join(f'<a href="{url}"' + (' aria-current="page"' if label == current else '') +
                   f'>{escape(label)}</a>' for label, url in PAGES)


def project_pages(root):
    project = json.loads((root/'sample/project.json').read_text())
    tickets = json.loads((root/'sample/tickets.json').read_text())
    if project.get('synthetic') is not True or tickets.get('synthetic') is not True:
        raise ValueError('The demo accepts only its fictional project and issue fixtures.')
    ids = {issue['id'] for issue in tickets['issues']}
    nav = '<nav aria-label="Project navigation"><a href="index.html">Project index</a><a href="Project.html">Project phases</a><a href="Tickets.html">Task queue</a></nav>'
    (root/'site/Tickets.html').write_text(render(tickets, 'tickets.json', nav))
    rows = []
    for phase in project['phases']:
        if phase['ticket'] not in ids:
            raise ValueError('Every phase must point to an existing issue.')
        text = {key: escape(str(value)) for key, value in phase.items()}
        rows.append(f'''<section><h2>{text['title']}</h2><p><strong>{text['status']}</strong> · {text['owner']}</p>
<p>{text['evidence']}</p><p>Next step · {text['next']}</p><a href="Tickets.html?issue={quote(phase['ticket'],safe='')}">View ticket {text['ticket']}</a></section>''')
    css = (root/'src/documents.css').read_text()
    (root/'site/Project.html').write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none'"><title>Project phases · My Network demo</title><style>{css}</style></head><body><header>{nav}</header><main><h1>Project phases</h1><p>Fictional project evidence as of {escape(project["as_of"])}.</p>{''.join(rows)}</main></body></html>''')
