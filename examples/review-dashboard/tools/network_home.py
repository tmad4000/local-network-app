"""Bind another dataset to the deployed My Network Home document. Never copy its corpus."""
from functools import lru_cache
from pathlib import Path
import json
import re

DATA = '<script id="data" type="application/json">'
END = '</script>'


@lru_cache(maxsize=2)
def _shell(path, revision):
    # Skip the (potentially very large) private JSON before decoding the page.
    with path.open('rb') as f:
        before = bytearray()
        for line in f:
            if DATA.encode() in line:
                prefix, payload = line.split(DATA.encode(), 1)
                if END.encode() not in payload:
                    raise ValueError('Unexpected inline-data encoding')
                before.extend(prefix)
                after = payload.split(END.encode(), 1)[1] + f.read()
                break
            before.extend(line)
        else:
            raise ValueError('Missing Home data element')
    shell = before.decode() + DATA + '__DATA__' + END + after.decode()
    # Strip owner-specific operational notes, links and services. Keep the production
    # controls, application JS, header, styles, and palette without regenerating them.
    for pattern, replacement in [
        (r'(<div class="network-meta">).*?(</div><nav class="network-browse")', r'\1<p class="snapshot-summary">__SUMMARY__</p>\2'),
        (r'<footer>.*?</footer>', '<footer>My Network</footer>'),
        (r'<a [^>]*href="https?://[^"]+"[^>]*>.*?</a>', ''),
        (r'<!-- TASK STATUS UI -->.*?<!-- END TASK STATUS UI -->', ''),
        (r'<!-- app-update:start -->.*?<!-- app-update:end -->', ''),
    ]:
        shell = re.sub(pattern, replacement, shell, flags=re.S)
    shell = shell.replace('connect-src http://127.0.0.1:8769', "connect-src 'none'")
    return shell


def home_shell(path):
    path = Path(path)
    stat = path.stat()
    return _shell(path, (stat.st_ino, stat.st_mtime_ns, stat.st_size))


def bind(shell, data, summary):
    encoded = json.dumps(data, ensure_ascii=True).replace('<', r'\u003c')
    return shell.replace('__SUMMARY__', summary).replace('__DATA__', encoded)


def sections(template):
    """The production builder and standalone builds use the same controls and JS."""
    controls = template.split('<nav aria-label="Review views">', 1)[1].split('<footer>', 1)[0]
    script = template.split(DATA, 1)[1].split('</script>', 1)[1].split('<script>', 1)[1].split('</script>', 1)[0]
    return '<nav aria-label="Review views">' + controls, script


def install_sections(markup, template):
    controls, script = sections(template)
    start = markup.index('<nav aria-label="Review views">')
    end = markup.index('<footer>', start)
    markup = markup[:start] + controls + markup[end:]
    start = markup.index('<script>', markup.index('</script>', markup.index(DATA))) + len('<script>')
    return markup[:start] + script + markup[markup.index('</script>', start):]
