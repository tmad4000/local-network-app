"""Offline renderer for an evidence-maintained project overview.

Usage: python project_status.py status.json output.html
Rendering does not refresh evidence dates, overwrite the input, or dispatch work.
"""
import html
import json
from pathlib import Path
import sys


def render(record):
    escape = lambda value: html.escape(str(value), quote=True)
    body = [
        '<main id="main"><h1>Knowledge system — project status</h1>',
        '<p>Capture → contextual review → publication checks → canonical knowledge → views.</p>',
        '<p><strong>Destination:</strong> ' + escape(record['intended_destination']) + '</p>',
        '<p>Evidence checked ' + escape(record['as_of']) + '. Dated snapshot, not live completion telemetry.</p>',
        '<p><a href="' + escape(record['hosted_url']) + '">Personal dashboard overview ↗</a> · '
        '<a href="Beads tickets.html">Project task queue</a> · <a href="Progress.html">Live processing</a></p>',
        '<nav aria-label="Project phases">' + ' · '.join(
            '<a href="#' + escape(phase['key']) + '">' + escape(phase['title']) + '</a>'
            for phase in record['phases']) + '</nav>',
    ]
    for phase in record['phases']:
        body += ['<section id="' + escape(phase['key']) + '"><h2>' + escape(phase['title']) + '</h2>',
                 '<p><strong>' + escape(phase['status']) + '</strong></p>',
                 '<p>' + escape(phase['evidence']) + '</p>']
        for field, label in [('blocker', 'Blocker / limitation'), ('next_actor', 'Next actor'),
                             ('next_action', 'Next step'), ('as_of', 'Checked'),
                             ('evidence_as_of', 'Source evidence date')]:
            if phase.get(field):
                body.append('<p><span class="label">' + label + ':</span> ' + escape(phase[field]) + '</p>')
        if phase.get('notes'):
            body.append('<p>' + escape(phase['notes']) + '</p>')
        body.append('</section>')
    body += ['<p>Suggested next review: ' + escape(record['next_review']) + '; not a deadline.</p>',
             '<p>Captured, returned, reviewed, held and integrated are separate stages. '
             'Counts across different stages must not be added together.</p></main>']
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>Knowledge system status</title><style>'
            'body{font:15px/1.5 system-ui;margin:0}main{max-width:960px;margin:auto;padding:24px}'
            'section{padding:14px 0;border-bottom:1px solid var(--ui-border,#bbb)}'
            'h2{font-size:19px;font-weight:600;margin-bottom:6px}p{margin:6px 0}'
            'nav{padding:12px 0}.label{font-weight:600}</style></head><body>'
            + ''.join(body) + '</body></html>')


if __name__ == '__main__':
    source, destination = map(Path, sys.argv[1:3])
    destination.write_text(render(json.loads(source.read_text())), encoding='utf-8')
