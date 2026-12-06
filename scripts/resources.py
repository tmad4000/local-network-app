"""Read shared destinations and their local preview titles without fetching them."""
import plistlib
import re
from urllib.parse import urlsplit


def shared_urls(text):
    urls = []
    for match in re.finditer(r'https?://[^\s<>"\x00-\x1f]+', text, re.I):
        url = match.group().rstrip('.,;!')
        while url.endswith(')') and url.count(')') > url.count('('):
            url = url[:-1]
        try:
            parsed = urlsplit(url)
            if parsed.hostname and not parsed.username and not parsed.password and '\\' not in url and url not in urls:
                urls.append(url)
        except ValueError:
            continue
    return urls


def preview_titles(blob, urls):
    if not urls or not blob or len(blob) > 96000 or not blob.startswith(b'bplist00'):
        return {}
    try:
        objects = plistlib.loads(blob)['$objects']
        def resolve(ref):
            return objects[ref.data] if isinstance(ref, plistlib.UID) else None
        matches = {url: set() for url in urls}
        for item in objects:
            if not isinstance(item, dict):
                continue
            title = resolve(item.get('title'))
            if not isinstance(title, str) or not title.strip() or len(title)>240 or not title.isprintable():
                continue
            for field in ('originalURL','URL'):
                target = resolve(item.get(field))
                if isinstance(target, dict):
                    url = resolve(target.get('NS.relative'))
                    if isinstance(url, str) and url in matches:
                        matches[url].add(title.strip())
        return {url: next(iter(titles)) for url,titles in matches.items() if len(titles)==1}
    except (plistlib.InvalidFileException, KeyError, IndexError, ValueError, TypeError, OverflowError, RecursionError):
        return {}
