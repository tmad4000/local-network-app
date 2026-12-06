"""Publish dated offline web releases. Only the small CSS marker is polled by clients."""
import base64
import contextlib
import datetime as dt
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.parse import quote

HERE = Path(__file__).resolve().parent
BLOCK = re.compile(r"<!-- app-update:start -->.*?<!-- app-update:end -->", re.S)
CSP = re.compile(r"""<meta\b[^>]*\bhttp-equiv=["']Content-Security-Policy["'][^>]*>""", re.I)
STYLE = re.compile(r"""(?<![\w-])(style-src(?:-elem)?)(\s+)([^";]+)""", re.I)


def _style_policy(markup):
    def permit(match):
        values = match[3].split()
        if "'self'" not in values:
            values = [v for v in values if v != "'none'"] + ["'self'"]
        return match[1] + match[2] + ' '.join(values)
    return CSP.sub(lambda m: STYLE.sub(permit, m[0]), markup)


def stamp_web_page(markup, stamp, *, marker_url):
    old_block = BLOCK.search(markup)
    markup = _style_policy(BLOCK.sub('', markup))
    config = {k: stamp[k] for k in ('id', 'builtAt', 'app')}
    config['channel'] = stamp.get('channel', 'stable')
    config['marker'] = marker_url
    encoded = json.dumps(config, ensure_ascii=True).replace('<', r'\u003c')
    script = (HERE / 'app-update.js').read_text()
    runtime = '(' + script.rstrip() + ')(' + encoded + ');'
    def script_hash(code):
        digest = base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()
        return "'sha256-" + digest + "'"
    old_hash = None
    if old_block:
        previous = re.search(r'<script>(.*?)</script>', old_block[0], re.S)
        if previous:
            old_hash = script_hash(previous[1])
    def authorize_runtime(match):
        tag = match[0]
        def permit(rule):
            values = rule[2].split()
            if "'unsafe-inline'" in values:
                return rule[0]
            keep = [v for v in values if v not in (old_hash, "'none'")]
            return rule[1] + ' ' + ' '.join(dict.fromkeys([*keep, script_hash(runtime)]))
        if re.search(r'\bscript-src\b', tag, re.I):
            return re.sub(r"""\b(script-src(?:-elem)?)\s+([^";]+)""", permit, tag, flags=re.I)
        return re.sub(r'\bdefault-src\s+', 'script-src ' + script_hash(runtime) + '; default-src ', tag, count=1, flags=re.I)
    markup = CSP.sub(authorize_runtime, markup)
    block = '<!-- app-update:start --><script>' + runtime + '</script><!-- app-update:end -->'
    # Generated pages may include literal HTML strings inside their own scripts.
    end = re.search(r'(?:</body\s*>\s*)?(?:</html\s*>\s*)?\Z', markup, re.I)
    at = end.start()
    return markup[:at] + block + markup[at:]


def release_stylesheet(stamp):
    value = json.dumps(stamp['id'] + '|' + stamp['builtAt'])
    return '[data-app-release-probe]{--app-release-marker:' + value + '}\n'


def _write(path, data):
    if path.exists() and path.read_bytes() == data:
        return
    mode = path.stat().st_mode & 0o777 if path.exists() else 0o644
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        name = f.name
        try:
            os.chmod(name, mode)
            f.write(data)
            f.flush()
            os.replace(name, path)
        finally:
            if os.path.exists(name):
                os.unlink(name)


@contextlib.contextmanager
def web_release(root, *, app, asset_dir='.app-updates', version_inputs, channel=None):
    root = Path(root).resolve()
    target = (root / asset_dir).resolve()
    target.relative_to(root)
    target.mkdir(parents=True, exist_ok=True)
    channel = os.environ.get('APP_RELEASE_CHANNEL') or channel or 'stable'
    if channel not in ('development', 'stable'):
        raise ValueError('Unknown app release channel')
    h = hashlib.sha256(channel.encode())
    for p in [*map(Path, version_inputs), HERE/'release.py', HERE/'app-update.js']:
        content = p.read_bytes()
        h.update(len(content).to_bytes(8, 'big'))
        h.update(content)
    identifier = h.hexdigest()
    manifest = target/'app-release.json'
    with (target/'release.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        prior = json.loads(manifest.read_text()) if manifest.exists() else {}
        if prior.get('id') == identifier and prior.get('app') == app:
            stamp = prior
        else:
            now = dt.datetime.now(dt.timezone.utc)
            if prior.get('builtAt'):
                now = max(now, dt.datetime.fromisoformat(prior['builtAt'].replace('Z','+00:00')) + dt.timedelta(milliseconds=1))
            stamp = dict(app=app, channel=channel, id=identifier, builtAt=now.isoformat(timespec='milliseconds').replace('+00:00','Z'))
        yield stamp
        _write(manifest, (json.dumps(stamp, indent=2)+'\n').encode())
        _write(target/'release.css', release_stylesheet(stamp).encode())


def install_web_release(root, pages, *, app, asset_dir='.app-updates', version_inputs=(), channel=None):
    root = Path(root).resolve()
    pages = [(root/p).resolve() for p in pages]
    for p in pages:
        p.relative_to(root)
    # A data refresh must never advertise a new executable build.
    with web_release(root, app=app, asset_dir=asset_dir, version_inputs=version_inputs, channel=channel) as stamp:
        for p in pages:
            url = quote(os.path.relpath(root/asset_dir/'release.css', p.parent), safe='/.-_')
            _write(p, stamp_web_page(p.read_text(), stamp, marker_url=url).encode())
    return stamp
