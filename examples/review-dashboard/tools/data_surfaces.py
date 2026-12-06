"""Attach reading surfaces to active data views without touching their embedded records."""
from pathlib import Path
import re

VIEWS = {'Networks.html','Lists.html','People.html','Projects.html','Requests.html','Integration.html',
         'person-profiles/index.html','person-profiles/pages.html','person-profiles/samples.html','person-profiles/interactions.html'}
STYLE = re.compile(r'<style id="data-reading-surfaces">.*?</style>', re.S)

def install(markup, relative, css):
    if relative not in VIEWS:
        return markup
    if relative == 'person-profiles/samples.html':
        markup = markup.replace('<main class="person-page">', '<main class="person-page sample-directory">', 1)
    style = '<style id="data-reading-surfaces">'+css+'</style>'
    if STYLE.search(markup):
        return STYLE.sub(lambda _: style, markup, count=1)
    return markup.replace('</head>', style+'</head>', 1)
